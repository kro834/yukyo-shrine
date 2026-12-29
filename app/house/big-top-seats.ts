import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {Garden} from '../corridor-plans.ts';
import {hangingCanvas} from '../circus-cloth.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {dyed,limb,turned,type V3} from './court-shapes.ts';

/** 観客席: eight wedges of benches that climb from the fence of the ring walk to over the tops of the walls. They stand on
 * poles; the dark under them is as deep as the pocket. Nobody sits there. */
const SEATS_STREAM=0x51ea7d,ROWS=12,PITCH=1.14,FIRST=1.1,LOW=.62,RISE=.315,HALF=3.86,STAIR=.52;
/** The wedge in which the dolls sit, and their row. */
export function dollsAt(seed:number,wedges:number){const random=seededRandom(seed^SEATS_STREAM);return {wedge:Math.floor(random()*wedges),row:4+Math.floor(random()*3)};}
const rowAt=(r:number)=>({u:FIRST+r*PITCH,y:LOW+r*RISE});

export function* raiseSeats(kit:Kit,seed:number,wedges:readonly Garden[]):Generator<void>{
  const dolls=dollsAt(seed,wedges.length);
  for(const [i,g] of wedges.entries()){
    const f=frameOf(kit,g),random=seededRandom(seed^SEATS_STREAM^(i+1)*0x6d2b);
    benches(f,random,dolls.wedge===i);yield;yield* scaffold(f,kit,!kit.mobile);yield;
    leftThings(f,kit,random,dolls.wedge===i?dolls.row:-1);if(dolls.wedge===i)sitDolls(f,kit,dolls.row,random);yield;
  }
}
/** t runs along the benches, u from the fence outwards, both from the middle of the wedge's open side. */
function frameOf(kit:Kit,g:Garden):EdgeFrame{
  const xs=g.cells.map(c=>c[0]),zs=g.cells.map(c=>c[1]),x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,deep=Math.abs(z)>Math.abs(x);
  // The open side lies 12 m from the middle; a frame has its edge 2 m from its cell.
  return deep?edgeFrame(kit,x,Math.sign(z)*3,z>0?2:3):edgeFrame(kit,Math.sign(x)*3,z,x>0?0:1);
}
/** Two halves with the stair between them. The first two rows are the dear ones: a red cloth, and a rail before it. */
function benches(f:EdgeFrame,random:()=>number,dolls:boolean){
  const {IN,OUT}=f,w=HALF-STAIR,missing=dolls?-1:Math.floor(random()*(ROWS-3))*2+Math.floor(random()*2)+4;
  for(let r=0;r<ROWS;r++){
    const {u,y}=rowAt(r);
    for(const s of [-1,1]){
      const t=s*(STAIR+w/2),n=r*2+(s>0?1:0);
      // The step for the feet, its riser, and the board one sits on.
      f.box(t,y-.36,2+u-.22,w,.05,.52,'wood',PY|IN);
      if(r)f.box(t,y-.36-RISE/2-.02,2+u-.46,w,RISE,.03,r%2?'circusPaint':'circusIvoryPaint',IN);
      if(n===missing){f.box(t-s*.5,y-.02,2+u+.1,w-1,.055,.3,'wood',ALL&~OUT);continue;}
      f.box(t,y,2+u+.1,w,.055,.32,r<2?'circusPaint':'wood',ALL&~OUT);
    }
    // The stair: two steps to a row.
    f.box(0,y-.36,2+u-.2,STAIR*2,.06,.56,'circusIvoryPaint',PY|IN);f.box(0,y-.36+RISE/2,2+u+.36,STAIR*2,.06,.56,'wood',PY|IN);
  }
  const {u,y}=rowAt(0);
  for(const s of [-1,1]){const g=hangingCanvas(w,.42,random()*6,.02,true).rotateY(Math.atan2(-f.dx,-f.dz)),[x,z]=f.point(s*(STAIR+w/2),2+u-.03);g.translate(x,y-.45,z);f.kit.add(g,'circusRed');}
}
/** What carries them: posts, long stretchers, one brace a bay. Seen from below, from behind and through the missing board. */
function* scaffold(f:EdgeFrame,kit:Kit,fine:boolean):Generator<void>{
  const p=(t:number,u:number,y:number):V3=>{const [x,z]=f.point(t,2+u);return [x,y,z];},beam=(a:V3,b:V3,r=.045)=>kit.add(limb([a,b],()=>r,fine?5:3,{coat:'metre'}),'dark');
  const top=(u:number)=>LOW-.08+(u-FIRST)/PITCH*RISE,last=rowAt(ROWS-1).u,sides=[-3.7,-STAIR-.08,STAIR+.08,3.7];
  for(const t of sides){const run=[.55,last/2,last+.3];for(const k of [0,1])beam(p(t,run[k],top(run[k])-.34),p(t,run[k+1],top(run[k+1])-.34),.06);for(let u=2.6;u<=last+.3;u+=PITCH*2.5)beam(p(t,u,-.4),p(t,u,top(u)-.34),.05);}
  for(let u=5.45;u<=last+.3;u+=PITCH*2.5)beam(p(-3.7,u,.7),p(3.7,u,.7),.035);
  for(const s of [-1,1]){beam(p(s*3.7,2.6,-.3),p(s*3.7,8.3,2.0),.03);beam(p(s*3.7,8.3,-.3),p(s*3.7,14,3.3),.03);}
  yield;
  // A rail behind the last row, against falling out of the tent.
  const back=rowAt(ROWS-1);for(const t of [...sides,-2.1,2.1])beam(p(t,back.u+.36,back.y-.3),p(t,back.u+.36,back.y+.95),.035);for(const h of [.5,.95])beam(p(-3.8,back.u+.36,back.y+h),p(3.8,back.u+.36,back.y+h),.03);
}
/** A hat, a fan, a shoe, a programme; and somewhere a balloon that has come down to a hand's breadth above its seat. */
function leftThings(f:EdgeFrame,kit:Kit,random:()=>number,taken:number){
  const n=kit.mobile?6:10,used=new Set([taken]),place=(low:number,high:number)=>{
    // Six things can take all five rows of a short stretch: whoever finds none free lies down beside another, but never among the dolls.
    const rows=Array.from({length:high-low},(_,i)=>low+i),free=rows.filter(r=>!used.has(r)),from=free.length?free:rows.filter(r=>r!==taken),r=from[Math.floor(random()*from.length)];used.add(r);const s=random()<.5?-1:1,t=s*(STAIR+.4+random()*(HALF-STAIR-.9)),{u,y}=rowAt(r),[x,z]=f.point(t,2+u+.1);return {x,y:y+.028,z,t,u};};
  const down=(g:THREE.BufferGeometry,a:{x:number;y:number;z:number})=>g.rotateY(random()*6).translate(a.x,a.y,a.z);
  if(random()<.75){const a=place(1,8);f.kit.add(down(turned([[.25,0],[.25,.02],[.14,.025],[.145,.25],[0,.255]],n),a),'circusDark');}
  if(random()<.75){const a=place(0,5);for(let k=0;k<6;k++){const q=(i:number,r:number)=>[Math.cos(i/6*2.4)*r,.012+(i&1)*.02,Math.sin(i/6*2.4)*r],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...q(k,.05),...q(k+1,.3),...q(k,.3)],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,1,0,1],2));g.computeVertexNormals();f.kit.add(g.translate(a.x,a.y,a.z),k&1?'circusIvoryPaint':'circusPaint');}}
  if(random()<.6){const a=place(2,9);f.kit.add(down(limb([[0,.05,-.12],[0,.055,.0],[0,.035,.14]],i=>[.04,.05,.032][i],6,{coat:'metre'},true),a),'circusDark');}
  for(let k=0;k<2;k++){const a=place(0,8);f.kit.add(down(new THREE.BoxGeometry(.21,.008,.3),a),'circusIvoryPaint');}
  if(random()<.7){const a=place(4,9);f.kit.add(new THREE.SphereGeometry(.17,n,7).scale(1,1.15,1).translate(a.x,a.y+.31,a.z),'circusPaint');f.kit.add(limb([[a.x,a.y+.12,a.z],[a.x+.05,a.y+.04,a.z],[a.x+.16,a.y+.005,a.z+.1]],()=>.004,3,{coat:'metre'}),'rope');}
}
const WOOD:readonly [number,number,number]=[.44,.32,.20],RED=[.33,.045,.035] as const,GREEN=[.06,.13,.10] as const,INK=[.018,.014,.013] as const,PALE_WOOD=[.55,.43,.30] as const;
/** Turned wooden dolls, not a hand taller than the back of a chair: one row, all heads towards the ring. One place is free. */
function sitDolls(f:EdgeFrame,kit:Kit,row:number,random:()=>number){
  const {u,y}=rowAt(row),n=kit.mobile?8:12,empty=1+Math.floor(random()*8),yaw=Math.atan2(-f.dx,-f.dz);
  for(let k=0;k<10;k++){
    if(k===empty)continue;
    const s=k<5?-1:1,t=s*(STAIR+.42+(k%5)*.62)+(random()-.5)*.06,[x,z]=f.point(t,2+u+.09),h=.88+random()*.2,coat=k%3?RED:GREEN;
    const body=dyed(turned([[.10,0],[.115,.03],[.105,.20],[.088,.33],[.055,.365],[0,.37]],n),(v)=>v<.03?WOOD:v>.13&&v<.165||v>.30&&v<.34?INK:v<.30?coat:WOOD);
    const head=dyed(turned([[0,0],[.075,.02],[.118,.085],[.122,.14],[.095,.205],[.04,.235],[0,.24]],n).translate(0,.355,0),v=>v>.53?INK:PALE_WOOD);
    const put=(g:THREE.BufferGeometry,key:'outdoorTimber'|'circusDark'|'circusPaint')=>f.kit.add(g.scale(h,h,h).rotateY(yaw).translate(x,y+.028,z),key);put(body,'outdoorTimber');put(head,'outdoorTimber');
    // Two strokes for the eyes and a dot of red: more than that a turner does not paint.
    for(const e of [-1,1])put(new THREE.BoxGeometry(.036,.007,.012).rotateZ(e*-.12).translate(e*.045,.475,.113),'circusDark');put(new THREE.BoxGeometry(.018,.012,.01).translate(0,.425,.116),'circusPaint');
  }
}
export const SEATS={ROWS,row:rowAt} as const;

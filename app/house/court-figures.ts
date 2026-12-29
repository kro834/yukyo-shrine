import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {boulder,limb,set,turned,type Paint,type V3} from './court-shapes.ts';
import {STANDS,rolling,floor,swell,type Court,type Spot,type Swell} from './court-ground.ts';
/** 地蔵: twenty-one stone children, three rows of seven. Every one looks at the nearest open rail: whoever stands there is
 * looked at by all that are near. One wears a new bib. */
export const FIGURES=21,TALLEST=.9;
export type Placed=Spot&{yaw:number;tall:number};
/** From this many cells on, one block of three rows would be ninepins in the corner of a lawn: there they stand in groups. */
const BROAD=14,COMPANY=0x1d2c07;
/** The groups of a broad court: the twenty-one in three of them, and one more for every six cells beyond. */
const SIZES=[9,7,5,8,7,6,5] as const;
/** Groups over the whole court, each in one or two bent rows turned to the rail from which it is seen best; the first stands
 * nearest to a visitor, every next one where the lawn is emptiest, and none with its back against the house. Dealt from a stream of its own: whoever asks twice gets the same answer. */
export function companyOf(court:Court):Placed[]{
  const {kit,garden,cells,spots,clear,watcher}=court,random=seededRandom(kit.seed^COMPANY^Math.imul(garden.id+1,0x9e3779b1)),wave=(k:number)=>(random()-.5)*k,placed:Spot[]=[],hearts:Spot[]=[];
  const more=Math.min(SIZES.length-3,Math.floor((cells.length-BROAD)/6)),sizes=SIZES.slice(0,3+(kit.mobile?Math.min(1,more):more)),spare=(p:Spot,far:number)=>placed.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>=far);
  for(const size of sizes){
    const rows=size>4?2:1,front=Math.ceil(size/rows),turn=wave(.5),loose=Array.from({length:size},()=>[wave(.16),wave(.16)] as const);let best:Spot[]|undefined,heart:Spot|undefined,most=-Infinity;
    for(const step of [.86,.70]){
      for(const s of spots){
        const w=watcher(s.x,s.z),far=Math.hypot(w.x-s.x,w.z-s.z),worth=(hearts.length?Math.min(12,...hearts.map(o=>Math.hypot(o.x-s.x,o.z-s.z)))-.08*far:-far)+Math.min(clear(s.x,s.z),4);if(worth<=most+1e-6||clear(s.x,s.z)<1)continue;
        const yaw=Math.atan2(w.x-s.x,w.z-s.z)+turn,c=Math.cos(yaw),n=Math.sin(yaw);
        const group=loose.map(([u,v],i)=>{const row=i<front?0:1,m=row?size-front:front,a=((row?i-front:i)-(m-1)/2)*step+u,b=-row*step*1.12-.07*a*a+v;return {x:s.x+a*c+b*n,z:s.z-a*n+b*c};});
        if(group.every(p=>clear(p.x,p.z)>=.45&&spare(p,.9))){most=worth;best=group;heart=s;}
      }
      if(best)break;
    }
    if(best&&heart){placed.push(...best);hearts.push(heart);}
  }
  // A court of nothing but corners has no room for a whole group: who is left over stands alone.
  for(let i=0;placed.length<FIGURES&&i<2400;i++){const s=spots[(i*7)%spots.length],p={x:s.x+wave(1.6),z:s.z+wave(1.6)};if(clear(p.x,p.z)>=.42&&spare(p,i<900?.62:.3))placed.push(p);}
  return placed.map(p=>{const w=watcher(p.x,p.z);return {...p,yaw:Math.atan2(w.x-p.x,w.z-p.z)+wave(.10),tall:.66+random()*(TALLEST-.68)};});
}
const broad=({kit,cells}:Court)=>!kit.circus&&cells.length>=BROAD;
/** Three rows of seven, as loose as the court allows; in a broad court the first three groups. */
export function rowsOf(court:Court):Placed[]{
  if(broad(court))return companyOf(court).slice(0,FIGURES);
  const {spots,clear,random,watcher}=court,wave=(k:number)=>(random()-.5)*k;let best:{s:Spot;alongX:boolean}|undefined,step=1.3,deep=1.45;
  find:for([step,deep] of [[1.45,1.6],[1.25,1.4],[1.05,1.1],[.95,.95],[.8,.85]] as const){
    let most=-9;for(const s of spots)for(const alongX of [true,false]){
      let free=9;for(const i of [-3,3,0])for(const j of [-1,1])if(free>=.65){const a=i*step,b=j*deep;free=Math.min(free,clear(s.x+(alongX?a:b),s.z+(alongX?b:a)));}
      if(free<.65)continue;
      // In a large court they do not hide in the middle: whoever comes to a rail has them before him.
      const w=watcher(s.x,s.z),worth=Math.min(free,2.8)-.05*Math.hypot(w.x-s.x,w.z-s.z);if(worth>most+1e-6){most=worth;best={s,alongX};}
    }
    if(best)break find;
  }
  const places:Spot[]=[];
  if(best)for(let j=-1;j<=1;j++)for(let i=-3;i<=3;i++){const a=i*step+wave(.16),b=j*deep+wave(.16);places.push({x:best.s.x+(best.alongX?a:b),z:best.s.z+(best.alongX?b:a)});}
  else for(let i=0;places.length<FIGURES;i++){const s=spots[(i*7)%spots.length],p={x:s.x+wave(1.6),z:s.z+wave(1.6)},far=i<900?.62:.3;if(clear(p.x,p.z)>=Math.min(.5,far)&&places.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>=far))places.push(p);}
  return places.map(p=>{const w=watcher(p.x,p.z);return {...p,yaw:Math.atan2(w.x-p.x,w.z-p.z)+wave(.10),tall:.66+random()*(TALLEST-.68)};});
}
/** Robe and head, turned and flattened, with folded hands: the face looks along +z. `fine` is for those that somebody can stand close to. */
function child(fine:boolean,sides:number){
  const body=turned(fine?[[.185,.10],[.150,.36],[.158,.50],[.110,.60],[.045,.645]]:[[.185,.10],[.152,.44],[.125,.58],[.045,.645]],sides,.82),head=turned(fine?[[.045,.62],[.098,.69],[.103,.78],[.066,.86],[0,.885]]:[[.08,.63],[.108,.74],[.074,.855],[0,.885]],sides,.96).translate(0,0,.012),hands=new THREE.BoxGeometry(.13,.085,.07).translate(0,.44,.125);
  return fine?[body,head,hands]:[body,head];
}
/** A bib: a flap that lies on the chest and stands off a little at its lower edge. */
function bib(fine:boolean){
  const cols=fine?4:2,p:number[]=[],uv:number[]=[],index:number[]=[];
  for(let j=0;j<=2;j++)for(let i=0;i<=cols;i++){const u=-1+2*i/cols,a=u*(.95+.10*j),r=[.100,.150,.178][j],y=[.655,.545,.415][j]-(j===2?.045*(1-u*u):0)+.02*Math.abs(u)*(j?0:1);p.push(Math.sin(a)*r,y,Math.cos(a)*r*.86+.012);uv.push(i/cols*.3,j*.12);}
  for(let j=0;j<2;j++)for(let i=0;i<cols;i++){const o=j*(cols+1)+i;index.push(o,o+cols+1,o+1,o+1,o+cols+1,o+cols+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;
}
export function* jizo(court:Court):Generator<void>{
  const {kit,random,fine,watcher,clear}=court,rise=swell(court,.10),figures=broad(court)?companyOf(court):rowsOf(court),HIGH=.885;yield* rolling(court,'moss',rise,fine?2:1);kit.air='garden';
  const far=figures.map(f=>Math.hypot(watcher(f.x,f.z).x-f.x,watcher(f.x,f.z).z-f.z)),near=figures.map((_,i)=>i).sort((a,b)=>far[a]-far[b]||a-b),close=new Set(fine?near.slice(0,6):[]);
  // Taken off a plinth of its own, so that nobody has to look for its feet in the moss.
  const models=[child(false,fine?6:5),...fine?[child(true,7)]:[]],plinth=new THREE.BoxGeometry(.44,.14,.38).translate(0,.04,0),cloth=[bib(false),...fine?[bib(true)]:[]];
  // The new bib hangs on one of the first three groups that somebody can stand close to.
  const fresh=near.filter(i=>i<FIGURES)[Math.floor(random()*4)];
  // In one row somebody is missing, and the neighbour lies on his back behind his plinth.
  const [gone,fell]=broad(court)?[13,14]:[16,17],lies=(f:Placed)=>clear(f.x-Math.sin(f.yaw)*.9,f.z-Math.cos(f.yaw)*.9)>.3;
  for(const [i,f] of figures.entries()){
    const k=f.tall/HIGH,y=rise(f.x,f.z)-.02,rank=close.has(i)?1:0,back=i===fell&&i!==fresh&&lies(f),missing=i===gone&&i!==fresh,down=(g:THREE.BufferGeometry)=>{const q=g.clone().scale(k*1.04,k,k*1.04);if(back)q.translate(0,-.10,0).rotateX(-Math.PI/2+.12).rotateY(.3).translate(0,.10,-.12);return set(q,f.x,y,f.z,f.yaw);};
    kit.add(set(plinth.clone().scale(k*1.04,k,k*1.04),f.x,y,f.z,f.yaw+(back||missing?.24:0)),'rock');const worn=random()<.55;if(missing)continue;
    for(const g of models[rank])kit.add(down(g),'stone');
    if(i===fresh)kit.add(down(cloth[rank]),'candyRed');else if(worn)kit.add(down(cloth[rank]),'linen');
    // Somebody has lit it a candle.
    if(i===fresh){const x=f.x+Math.sin(f.yaw)*.34,z=f.z+Math.cos(f.yaw)*.34;kit.add(new THREE.CylinderGeometry(.018,.022,.07,6).translate(x,y+.05,z),'linen');kit.add(new THREE.ConeGeometry(.013,.05,5).translate(x,y+.115,z),'light');kit.fixture(x+Math.sin(f.yaw)*.12,.34,z+Math.cos(f.yaw)*.12,'#ff9a4a',0,0,.55);}
    if(i%3===2)yield;
  }
  for(const g of [...models.flat(),plinth,...cloth])g.dispose();
  if(broad(court))yield* beyond(court,figures,rise);
  kit.air=null;yield;
}
/** The far part of a broad court: one great thing that was there before the figures came, and the small piles of stones that children leave. */
function* beyond(court:Court,figures:readonly Placed[],rise:Swell):Generator<void>{
  const {kit,random,fine,spots,clear,watcher}=court,apart=(s:Spot)=>figures.reduce((d,f)=>Math.min(d,Math.hypot(f.x-s.x,f.z-s.z)),9);
  let at:Spot|undefined,most=0;for(const s of spots){const free=clear(s.x,s.z),d=apart(s);if(free<1.5||d<1.7)continue;const w=watcher(s.x,s.z),v=Math.min(d,5)+.35*Math.min(9,Math.hypot(w.x-s.x,w.z-s.z))+Math.min(free,2.5);if(v>most+1e-6){most=v;at=s;}}
  if(at){
    yield* [sacred,stump,basin][Math.floor(random()*3)](court,at,rise(at.x,at.z)-.04);yield;
    // Flat stones lead there from the rail; the moss has taken every one that a figure stands near.
    const w=watcher(at.x,at.z),long=Math.hypot(at.x-w.x,at.z-w.z)||1,n=Math.floor((long-1.6)/.82),[ux,uz]=[(at.x-w.x)/long,(at.z-w.z)/long];
    for(let i=0;i<n;i++){
      const d=.9+i*.82,o=Math.sin(i*.7)*.45+(random()-.5)*.22,x=w.x+ux*d-uz*o,z=w.z+uz*d+ux*o,size=.27+random()*.13;if(clear(x,z)<size+.1||apart({x,z})<.55)continue;
      const y=rise(x,z)+.022,turn=random()*6,disc=(g:THREE.BufferGeometry)=>set(g.scale(1,1,.8),x,y,z,turn);kit.add(disc(new THREE.CircleGeometry(size,6).rotateX(-Math.PI/2)),'stone');if(fine)kit.add(disc(new THREE.CylinderGeometry(size,size*1.05,.06,6,1,true).translate(0,-.03,0)),'stone');
    }
    yield;
  }
  for(let i=0;i<(fine?5:2);i++){
    const f=figures[(i*8+3)%figures.length],a=f.yaw+(i%2?1.2:-1.2)+random()*.5,p={x:f.x+Math.sin(a)*.62,z:f.z+Math.cos(a)*.62};if(clear(p.x,p.z)<.4||apart(p)<.42)continue;
    for(let j=0,y=rise(p.x,p.z)-.02,w=.27;j<3;j++,w*=.68){const h=w*.42;kit.add(set(boulder(w,h,w*.8,random,5,2),p.x+(random()-.5)*.03,y,p.z+(random()-.5)*.03,random()*6),'stone');y+=h*.86;}
  }
}
/** A boulder with a rope round it, broader than a man is tall. */
function* sacred({kit,random,fine}:Court,{x,z}:Spot,y:number):Generator<void>{
  const yaw=random()*3,w=2,d=1.35,h=STANDS-.18,n=fine?18:10,stone=boulder(w,h,d,random,fine?10:7,fine?4:3),girth=around(stone);
  const rope=limb(Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2,at=h*.40+.04*Math.sin(a*2),r=girth(a,at)+.022;return [Math.cos(a)*r,at,Math.sin(a)*r] as V3;}),()=>.036,fine?5:3,{coat:'metre'});
  kit.add(set(stone,x,y,z,yaw),'rock');yield;kit.add(set(rope,x,y,z,yaw),'rope');
}
/** How far a stone reaches in one direction at one height: no two are cut alike, and a rope lies close to all of them. */
function around(g:THREE.BufferGeometry){
  const p=g.getAttribute('position'),corner=(i:number)=>new THREE.Vector3().fromBufferAttribute(p,i),faces=Array.from({length:p.count/3},(_,i)=>[corner(i*3),corner(i*3+1),corner(i*3+2)] as const),hit=new THREE.Vector3();
  return (a:number,y:number)=>{const out=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),ray=new THREE.Ray(new THREE.Vector3(0,y,0),out);let r=0;for(const [u,v,w] of faces)if(ray.intersectTriangle(u,v,w,false,hit))r=Math.max(r,hit.dot(out));return r;};
}
/** What is left of the tree that once shaded them all. */
const bark:Paint=(y,up)=>{const v=(up>.8?.17:.085)*(.6+.4*Math.min(1,Math.max(0,y)/.5)),damp=Math.max(0,1-y/.45)*.35;return [v*(1-damp),v*.93,v*.80*(1-damp)];};
function* stump({kit,random,fine}:Court,{x,z}:Spot,y:number):Generator<void>{
  const girth=[.78,.62,.55,.56],turn=random()*6,rootLine=(i:number,n:number)=>{const a=turn+i/n*Math.PI*2+(random()-.5)*.4,l=1+random()*.4,p=(r:number,h:number,o=0):V3=>[x+Math.cos(a+o)*r,y+h,z+Math.sin(a+o)*r];return [p(.42,.36),p(.78,.13,.12),p(l,-.06)];};
  kit.add(limb([[x,y-.2,z],[x+.02,y+.16,z],[x+.05,y+.44,z+.02],[x+.07,y+.74,z+.03]],i=>girth[i],fine?11:7,{paint:bark,plank:.3},true),'outdoorTimber');yield;
  const n=fine?6:3;for(let i=0;i<n;i++)kit.add(limb(rootLine(i,n),k=>[.19,.12,.03][k],fine?5:3,{paint:bark,plank:random()}),'outdoorTimber');
}
/** A hollowed stone in which the rain stands. */
function* basin({kit,random,fine}:Court,{x,z}:Spot,y:number):Generator<void>{
  const n=fine?12:8;kit.add(set(turned([[.74,-.1],[.80,.22],[.72,.50],[.58,.52],[.54,.40]],n,.86),x,y,z,random()*3),'stone');kit.add(set(new THREE.CircleGeometry(.60,n).rotateX(-Math.PI/2).scale(1,1,.86),x,y+.455,z,0),'pond');yield;
  for(let i=0;i<(fine?5:3);i++){const a=i*1.31+random()*.6,d=1.02+random()*.2,w=.3+random()*.22;kit.add(set(boulder(w,w*.5,w*.8,random,fine?6:5,2),x+Math.cos(a)*d,y,z+Math.sin(a)*d,random()*6),'rock');}
}
/** サーカス: a game of ninepins that was never cleared away. They stand as the stone children do elsewhere. */
export function* ninepins(court:Court):Generator<void>{
  const {kit,random,fine}=court,figures=rowsOf(court),n=fine?9:6;floor(court,'earth');yield;kit.air='garden';
  const wood=turned([[.10,0],[.15,.16],[.155,.30],[.10,.50],[.062,.62]],n),neck=turned([[.064,.615],[.060,.66],[.066,.70]],n),head=turned([[.066,.70],[.092,.77],[.085,.84],[0,.885]],n),fallen=5+Math.floor(random()*11);
  for(const [i,f] of figures.entries()){
    const k=f.tall/.885,down=(g:THREE.BufferGeometry)=>{const q=g.clone().scale(k,k,k);if(i===fallen)q.rotateX(Math.PI/2-.06).translate(0,.14*k,-.4*k);return set(q,f.x,0,f.z,f.yaw);};
    kit.add(down(wood),'circusIvoryPaint');kit.add(down(neck),i===fallen?'circusPaint':'circusDark');kit.add(down(head),'circusIvoryPaint');if(i%4===3)yield;
  }
  for(const g of [wood,neck,head])g.dispose();kit.air=null;yield;
}

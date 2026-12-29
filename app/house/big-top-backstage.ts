import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {ALL} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {Dir} from '../corridor-plans.ts';
import {hangingCanvas} from '../circus-cloth.ts';
import {chalkCard,posterCard} from './big-top-bills.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {limb,type V3} from './court-shapes.ts';

/** 裏: behind the seats, on the low outer walk, the cloth has another side. Bills, tallies in chalk, coils of rope and what
 * the company wore. All of it hangs on the wall, no deeper than a hand: nobody walks into it. */
const BACK_STREAM=0x44b1e9;
/** Where the cloth hangs, from the middle of the way: on its edge, or in front of it where the way is lined and narrow. */
const WALL=1.905,LINING=1.335;
const KINDS=['bill','bill','rail','rope','mirror','bill','rail','rope','chalk'] as const;
type Bay={x:number;z:number;dir:Dir;kind:typeof KINDS[number]};
/** Sixteen bays lie behind the seats; nine of them are dressed. */
export function bays(seed:number):Bay[]{
  const random=seededRandom(seed^BACK_STREAM),all:Omit<Bay,'kind'>[]=[];
  // Seen from the outer walk, eight cells out, towards the middle.
  for(const t of [-2,-1,1,2])all.push({x:t,z:-8,dir:2},{x:t,z:8,dir:3},{x:-8,z:t,dir:0},{x:8,z:t,dir:1});
  for(let i=all.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[all[i],all[j]]=[all[j],all[i]];}
  return KINDS.map((kind,i)=>({...all[i],kind}));
}
export function* raiseBackstage(kit:Kit,seed:number):Generator<void>{
  const random=seededRandom(seed^BACK_STREAM^0x77),closed=new Set(kit.layout.walls.filter(w=>!w.open).map(w=>w.x+','+w.z)),narrow=new Set(kit.layout.narrows.map(n=>n.x/4+','+n.z/4));let bill=Math.floor(random()*4);
  kit.air='garden';
  for(const b of bays(seed)){
    const f=edgeFrame(kit,b.x,b.z,b.dir),[x,z]=f.point(0,2);if(!closed.has(x+','+z))continue;const w=narrow.has(b.x+','+b.z)?LINING:WALL;
    if(b.kind==='bill'){const n=random()<.5?1:2;for(let i=0;i<n;i++)f.put(posterCard(bill++,.92,1.5).rotateZ((random()-.5)*.07).translate((i-(n-1)/2)*1.15,1.32+random()*.1,-w+i*.006),'circusBill');}
    else if(b.kind==='rail')costumes(f,w,random);else if(b.kind==='rope')coils(f,w,random,kit.mobile);else if(b.kind==='mirror')mirror(f,w);
    f.put(chalkCard(Math.floor(random()*4),.72,.18).translate((random()<.5?-1:1)*1.45,1.05+random()*.6,-w+.004),'circusBill');yield;
  }
  kit.air=null;
}
/** The company's jackets, gold braid and all, on a rail over head height: they end where a hip would begin, and the bare wall
 * goes on under them. Nobody can take one for somebody who stands there. The last hanger is empty. */
function costumes(f:EdgeFrame,w:number,random:()=>number){
  const RAIL=2.17,y=RAIL-.11,n=4,free=Math.floor(random()*n);f.box(0,RAIL,w-.05,2.7,.03,.03,'circusMetal',ALL);for(const s of [-1,1])f.box(s*1.22,RAIL,w-.02,.05,.05,.07,'circusMetal',ALL);
  for(let k=0;k<n;k++){
    const t=-1+k*.66;f.put(limb([[t,RAIL+.02,-w+.05],[t,y,-w+.05]],()=>.007,3,{coat:'metre'}),'circusMetal');f.put(limb([[t-.23,y-.10,-w+.05],[t,y,-w+.05],[t+.23,y-.10,-w+.05]],()=>.014,4,{coat:'metre'}),'wood');if(k===free)continue;
    const long=.58+random()*.24,g=hangingCanvas(.52,long,k*2.1,.024,true),p=g.getAttribute('position');
    // It lies over its hanger, narrow at the shoulders that fall away, wide at the hem.
    for(let i=0;i<p.count;i++){const v=p.getY(i)/long,x=p.getX(i);p.setX(i,x*(.86+.24*(1-v)));if(v>.9)p.setY(i,p.getY(i)-Math.abs(x)*.42);}g.computeVertexNormals();
    const ivory=(k+free)%3===0;f.put(g.translate(t,y+.012-long,-w+.075),ivory?'circusIvory':'circusRed');
    for(const s of [-1,1]){
      f.put(limb([[t+s*.19,y-.09,-w+.075],[t+s*.265,y-.30,-w+.08],[t+s*.275,y-.56,-w+.075]],i=>[.058,.056,.046][i],6,{coat:'metre'},true),ivory?'circusIvory':'circusRed');
      f.put(limb([[t+s*.075,y-.03,-w+.108],[t+s*.012,y-.25,-w+.112]],()=>.012,3,{coat:'metre'}),'circusBrass');f.put(new THREE.BoxGeometry(.11,.016,.06).rotateZ(-s*.42).translate(t+s*.165,y-.050,-w+.085),'circusBrass');
    }
    for(let b=0;b<4;b++)f.box(t,y-.20-b*.085,w-.112,.21-b*.025,.016,.012,'circusBrass',ALL);
  }
}
/** Coils on their pegs, one of them half run out. */
function coils(f:EdgeFrame,w:number,random:()=>number,plain:boolean){
  for(let k=0;k<3;k++){const t=-1.05+k*1.02,y=1.52+random()*.2;f.box(t,y+.24,w-.05,.05,.05,.12,'wood',ALL);
    for(let i=0;i<(plain?1:3);i++)f.put(new THREE.TorusGeometry(.24+i*.022,.02,3,plain?9:14).scale(.82,1.12,1).translate(t+(i-1)*.012,y-.03-i*.012,-w+.035+i*.02),'rope');
    if(k===1)f.put(limb([[t+.2,y-.1,-w+.05],[t+.27,y-.7,-w+.05],[t+.2,.35,-w+.05],[t+.36,.05,-w+.09]] as V3[],()=>.018,4,{coat:'metre'}),'rope');}
}
/** The looking glass of the dressing table is hung with a cloth, as one does in a house of mourning. It has slipped on one side. */
function mirror(f:EdgeFrame,w:number){
  f.box(0,1.35,w-.02,.98,1.32,.05,'circusDark',ALL);for(const s of [-1,1]){f.box(s*.47,1.35,w-.05,.05,1.36,.05,'circusBrass',ALL);f.box(0,1.35+s*.67,w-.05,.99,.05,.05,'circusBrass',ALL);}
  for(let k=0;k<5;k++)f.put(new THREE.IcosahedronGeometry(.036,0).translate(-.4+k*.2,2.07,-w+.06),'circusIvoryPaint');
  const g=hangingCanvas(1.08,1.16,.8,.026),p=g.getAttribute('position');
  // Gathered towards the bottom, and hanging lower where it has slipped.
  for(let i=0;i<p.count;i++){const v=p.getY(i)/1.16,x=p.getX(i),free=Math.max(0,1-v);p.setX(i,x*(1-.16*free)-.05*free);p.setY(i,p.getY(i)+free*(.20+.46*x+.05*Math.sin(x*11+1)));}g.computeVertexNormals();f.put(g.translate(0,.905,-w+.1),'circusIvory');
}

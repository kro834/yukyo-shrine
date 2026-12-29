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
/** Coats without anybody in them. The last hanger is empty. */
function costumes(f:EdgeFrame,w:number,random:()=>number){
  f.box(0,1.98,w-.04,2.7,.035,.035,'circusMetal',ALL);const n=4,free=Math.floor(random()*n);
  for(let k=0;k<n;k++){
    const t=-1+k*.66,y=1.88;f.put(limb([[t-.22,y-.10,-w+.05],[t,y,-w+.05],[t+.22,y-.10,-w+.05]],()=>.014,4,{coat:'metre'}),'wood');if(k===free)continue;
    const long=.95+random()*.35,g=hangingCanvas(.52,long,k*2.1,.028,true),p=g.getAttribute('position');
    // Narrow shoulders that fall away, wide at the hem.
    for(let i=0;i<p.count;i++){const v=p.getY(i)/long,x=p.getX(i);p.setX(i,x*(.86+.42*(1-v)));if(v>.9)p.setY(i,p.getY(i)-Math.abs(x)*.42);}g.computeVertexNormals();
    const ivory=(k+free)%3===0;f.put(g.translate(t,y-.05-long,-w+.065),ivory?'circusIvory':'circusRed');
    for(const s of [-1,1])f.put(limb([[t+s*.22,y-.13,-w+.05],[t+s*.31,y-.42,-w+.05],[t+s*.29,y-.72,-w+.05]],i=>[.05,.052,.046][i],5,{coat:'metre'},true),ivory?'circusIvory':'circusRed');
    for(let b=0;b<4;b++)f.box(t,y-.3-b*.15,w-.105,.03,.03,.012,'circusBrass',ALL);
  }
}
/** Coils on their pegs, one of them half run out. */
function coils(f:EdgeFrame,w:number,random:()=>number,plain:boolean){
  for(let k=0;k<3;k++){const t=-1.05+k*1.02,y=1.52+random()*.2;f.box(t,y+.24,w-.05,.05,.05,.12,'wood',ALL);
    for(let i=0;i<(plain?1:3);i++)f.put(new THREE.TorusGeometry(.24+i*.022,.02,3,plain?9:14).scale(.82,1.12,1).translate(t+(i-1)*.012,y-.03-i*.012,-w+.035+i*.02),'rope');
    if(k===1)f.put(limb([[t+.2,y-.1,-w+.05],[t+.27,y-.7,-w+.05],[t+.2,.35,-w+.05],[t+.36,.05,-w+.09]] as V3[],()=>.018,4,{coat:'metre'}),'rope');}
}
/** The looking glass of the dressing table is hung with a cloth, as one does in a house of mourning. */
function mirror(f:EdgeFrame,w:number){
  f.box(0,1.35,w-.02,.98,1.32,.05,'circusDark',ALL);for(const s of [-1,1]){f.box(s*.47,1.35,w-.05,.05,1.36,.05,'circusBrass',ALL);f.box(0,1.35+s*.67,w-.05,.99,.05,.05,'circusBrass',ALL);}
  for(let k=0;k<5;k++)f.put(new THREE.IcosahedronGeometry(.036,0).translate(-.4+k*.2,2.07,-w+.06),'circusIvoryPaint');
  const g=hangingCanvas(1.06,1.02,.8,.022,true),p=g.getAttribute('position');for(let i=0;i<p.count;i++)if(p.getY(i)<.7)p.setY(i,p.getY(i)+Math.abs(p.getX(i))*.35);g.computeVertexNormals();f.put(g.translate(0,1.02,-w+.095),'circusIvory');
}

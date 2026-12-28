import * as THREE from 'three';
import {PY,PX,NX,PZ,NZ} from '../static-batch.ts';
import {PALE,boulder,limb,set,strip,type Rgb,type V3} from './court-shapes.ts';
import {floor,kerb,sidesOf,type Court,type Spot} from './court-ground.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {strew} from './court-stones.ts';
import {lidOf} from './ground-above.ts';
import type {MaterialKey} from '../world-materials.ts';
/** 奈落 and 井戸: what goes down. */
export const DEPTH=12,RING=1.5,LEDGE=.5;
/** Below this the endless earth of 外縁 begins; a pit there is full to the brim. */
const EARTH=-2.5;
/** Daylight dies on the way down. It is painted, because sky and lamps know nothing of depth. */
const fade=(y:number):Rgb=>{const v=.13*Math.exp(Math.min(0,y)/2.6);return [v,v*.94,v*.86];};
/** One side of the pit: horizontal timbers, and a beam in front of them at every ring. */
function lining(along:boolean,out:readonly [number,number],x:number,z:number,from:number,to:number,depth:number,step:number,plank:number){
  const p:number[]=[],n:number[]=[],t:number[]=[],c:number[]=[],index:number[]=[],[dx,dz]=out;
  // Seen from inside: to the right along the wall is (−dz, dx).
  const flip=along?dz>0:dx<0;
  const quad=(y0:number,y1:number,d0:number,d1:number,normal:V3,v0:number,v1:number)=>{
    const o=p.length/3;for(const [e,y,d,v] of [[from,y0,d0,v0],[to,y0,d0,v0],[to,y1,d1,v1],[from,y1,d1,v1]] as const){p.push(x+(along?e:0)-dx*d,y,z+(along?0:e)-dz*d);n.push(...normal);t.push(.06+(e-from)/3.5*.88+plank*.03,v);c.push(...fade(y).map(v=>v*PALE));}
    index.push(...(flip?[o,o+2,o+1,o,o+3,o+2]:[o,o+1,o+2,o,o+2,o+3]));
  };
  for(let y=0,i=0;y>-depth+.01;y-=step,i++){
    const low=Math.max(-depth,y-step);quad(low,y,0,0,[-dx,0,-dz],0,(y-low)/1.5);
    if(low<=-depth)break;const s=(plank+i*.27)%1*.8;quad(low-.09,low+.09,.17,.17,[-dx,0,-dz],s,s+.1);quad(low+.09,low+.09,.17,0,[0,1,0],s+.1,s+.2);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(index);g.userData.surfaceUV='authored';return g;
}
export function* shaft(court:Court):Generator<void>{
  const {kit,garden,random,fine,cells,rails}=court,ground=kit.layout.relief.gardens[garden.id].ground,flooded=kit.stage==='outer',depth=flooded?ground-EARTH:DEPTH;
  kit.air='garden';kerb(court,LEDGE,-.02,.30,kit.hotel?'parallelTiles':'stone');yield;
  if(court.lamp)bracket(court,kit.hotel?'parallelTiles':'stone');
  const sides=sidesOf(court,LEDGE);
  for(const s of sides){kit.add(lining(s.alongX,s.out,s.x,s.z,s.from,s.to,depth,fine||flooded?RING:RING*2,random()),'outdoorTimber');yield;}
  for(const [x,z] of cells)kit.box(x*4,-depth-.05,z*4,4,.1,4,flooded||garden.sky?'pond':'black',PY);yield;
  if(!sides.length)return;
  if(flooded){
    // A paper lantern somebody set afloat for the dead.
    const p=court.heart(),x=p.x+(random()-.5)*2.4,z=p.z+(random()-.5)*2.4,y=-depth;kit.box(x,y+.02,z,.34,.04,.34,'wood');kit.box(x,y+.15,z,.20,.22,.20,'light',PX|NX|PZ|NZ);kit.fixture(x,y+.42,z,'#ffb065',0,0,2.2);
  }else{
    const spots=sides.map(s=>{const e=s.to-.8;return {x:s.x+(s.alongX?e:0)-s.out[0]*.13,z:s.z+(s.alongX?0:e)-s.out[1]*.13};}),{at,y}=emberOf(spots,rails,ground);
    for(const [a,b,w] of [[0,0,.15],[.14,.03,.09],[-.13,.04,.08]] as const)kit.box(at.x+a,y+w*.4,at.z+b,w,w*.8,w,'light',PY|PX|NX|PZ|NZ);
    if(fine)ladder(court,sides[Math.floor(random()*sides.length)]);
  }
  kit.air=null;yield;
}
/** The stone lantern stands nearly a metre inside the rim, where a pit has no ground: a slab reaches out of the kerb for it,
 * carried by two corbels. */
function bracket({kit,lamp}:Court,key:MaterialKey){
  const {x,z}=lamp!,rim=z-.95,from=rim+LEDGE-.02,to=z+.34;
  kit.box(x,-.07,(from+to)/2,.84,.14,to-from,key,PX|NX|PY|PZ);for(const s of [-1,1])kit.box(x+s*.24,-.25,(from+to)/2-.10,.15,.22,to-from-.20,key,PX|NX|PZ);
}
/** The deepest beam on which half of those who stand at the rails across the pit can still see a light; it is gone for the
 * others. The rail stops the look down at `STEEP`: nobody ever sees the ground of the pit. */
const EYE=1.65,STEEP=.66;
export function emberOf<T extends Spot>(spots:readonly T[],rails:Court['rails'],ground:number){
  const lowest=(p:Spot)=>rails.flatMap(r=>{const d=Math.hypot(r.x-p.x,r.z-p.z);return d>6&&d<16?[r.floor+EYE-STEEP*(d+.65)-ground]:[];}).sort((a,b)=>a-b);
  let at=spots[0],best=0;for(const p of spots){const y=lowest(p),half=y[Math.floor(y.length/2)]??0;if(half<best-1e-6){best=half;at=p;}}
  return {at,y:-RING*Math.min(DEPTH/RING-1,Math.max(1,Math.floor(-best/RING)))+.09};
}
/** A ladder that somebody let down and that ends in the middle of the wall. */
function ladder({kit,random}:Court,s:ReturnType<typeof sidesOf>[number]){
  const [dx,dz]=s.out,e=(s.from+s.to)/2+(random()-.5)*1.6,at=(a:number,y:number,d:number):V3=>[s.x+(s.alongX?e+a:0)-dx*d,y,s.z+(s.alongX?0:e+a)-dz*d],paint=(y:number)=>{const [r,g,b]=fade(y-.4);return [r*1.7,g*1.6,b*1.45] as const;},low=-5.6;
  kit.add(limb([at(-.22,.62,.26),at(-.22,low,.24)],()=>.032,4,{paint,plank:.3}),'outdoorTimber');kit.add(limb([at(.22,.66,.26),at(.22,low+1.1,.24)],()=>.032,4,{paint,plank:.7}),'outdoorTimber');
  for(let y=.42,i=0;y>low+.3;y-=.36,i++){if(i===7||i===12)continue;const hang=i===13?-.16:0;kit.add(limb([at(-.24,y,.26),at(.24,y+hang,.26)],()=>.018,3,{paint,plank:.5}),'outdoorTimber');}
}
/** A block of a round kerb between two angles. */
function block(a0:number,a1:number,inner:number,outer:number,y0:number,y1:number){
  const p:number[]=[],i:number[]=[],q=(a:number,r:number,y:number)=>[Math.cos(a)*r,y,Math.sin(a)*r],face=(...v:number[][])=>{const o=p.length/3;p.push(...v.flat());i.push(o,o+1,o+2,o,o+2,o+3);};
  face(q(a0,inner,y1),q(a1,inner,y1),q(a1,outer,y1),q(a0,outer,y1));face(q(a0,outer,y1),q(a1,outer,y1),q(a1,outer,y0),q(a0,outer,y0));face(q(a1,inner,y1),q(a0,inner,y1),q(a0,inner,y0),q(a1,inner,y0));
  face(q(a0,inner,y1),q(a0,outer,y1),q(a0,outer,y0),q(a0,inner,y0));face(q(a1,outer,y1),q(a1,inner,y1),q(a1,inner,y0),q(a1,outer,y0));
  // The visible side of every face is the one its corners run round clockwise.
  for(let k=0;k<i.length;k+=3){const t=i[k+1];i[k+1]=i[k+2];i[k+2]=t;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(i);g.computeVertexNormals();return g;
}
export const WELLS=['rope','crib','closed','broken'] as const;
export function* well(court:Court):Generator<void>{
  const {kit,garden,random,fine,clear,heart}=court,{x,z}=heart(),room=clear(x,z),kind=WELLS[Math.floor(random()*WELLS.length)],rough=kit.stage==='abyss'||kit.layout.plan!.buildings[garden.building]?.kind==='cave';
  const ground:MaterialKey=kit.hotel?'parallelTiles':kit.gothic?'stone':kit.circus?'earth':rough?'rock':'moss',stone:MaterialKey=kit.hotel?'parallelTiles':'stone',inner=.8,outer=1.02,n=fine?12:8,shift=random();
  floor(court,ground);yield;kit.air='garden';if(rough||kit.gothic)strew(court,.35);yield;
  const at=(g:THREE.BufferGeometry,key:MaterialKey,y=0)=>kit.add(g.translate(x,y,z),key),water=()=>at(new THREE.CircleGeometry(inner+.04,n).rotateX(-Math.PI/2),'pond',.05);
  if(kind==='crib'){
    // 井桁: beams laid crosswise, their ends run past each other.
    for(let i=0;i<4;i++)for(const s of [-1,1]){const y=.09+i*.175,l=2.3+random()*.12;if(i&1)kit.box(x+s*.82,y,z,.17,.17,l,'wood');else kit.box(x,y,z+s*.82,l,.17,.17,'wood');}
    for(const s of [-1,1]){kit.box(x+s*.74,.32,z,.03,.62,1.48,'black',PX|NX);kit.box(x,.32,z+s*.74,1.48,.62,.03,'black',PZ|NZ);}
    kit.box(x,.05,z,1.48,.02,1.48,'pond',PY);
  }else{
    for(let i=0;i<n;i++){if(kind==='broken'&&i>1&&i<5)continue;const a=i/n*Math.PI*2+shift,gap=.018,top=kind==='broken'?.7-(i===1||i===5?.26:0):.68+random()*.04,push=(random()-.5)*.03;at(block(a+gap,a+Math.PI*2/n-gap,inner+push,outer+push,-.05,top),stone);}
    if(kind==='broken'){at(block(2/n*Math.PI*2+shift,5/n*Math.PI*2+shift,inner,outer,-.05,.16),stone);for(let i=0;i<3;i++){const a=(2.6+i*1.1)/n*Math.PI*2+shift,d=Math.min(room-.4,1.45+random()*.5);if(d>1.2)kit.add(set(boulder(.5,.22+random()*.08,.34,random,fine?7:5,3),x+Math.cos(a)*d,0,z+Math.sin(a)*d,random()*6),kit.hotel?'parallelTiles':'rock');}}
    if(kind!=='closed')water();
  }
  if(kind==='closed'){
    // Boards over the mouth, a stone on the boards, and a rope round it all: closed, and meant to stay so.
    for(let i=0;i<5;i++){const o=(i-2)*.37,l=2*Math.sqrt(Math.max(.1,1.06-o*o))+random()*.12;kit.box(x+o,.735,z+(random()-.5)*.05,.35,.045,l,'wood',PY|PX|NX|PZ|NZ);}
    kit.add(set(boulder(.72,.34,.56,random,fine?9:6,fine?4:3),x+.06,.755,z-.05,random()*6),'rock');
    const r=1.07,m=fine?14:8;kit.add(limb(Array.from({length:m+1},(_,i)=>{const a=i/m*Math.PI*2;return [x+Math.cos(a)*r,.44+.05*Math.sin(a*2+shift*6),z+Math.sin(a)*r] as V3;}),()=>.042,fine?5:3,{coat:'metre'}),'rope');
    for(let i=0;i<4;i++){const a=i*Math.PI/2+shift*3,c=Math.cos(a),s=Math.sin(a);kit.add(strip([[x+c*1.13,.43,z+s*1.13],[x+c*1.16-s*.03,.31,z+s*1.16+c*.03],[x+c*1.14+s*.02,.19,z+s*1.14-c*.02]],[-s*.045,0,c*.045]),'paper');}
  }else if(!garden.sky){
    // The rope comes down out of the dark and is taut. It ends in whatever hangs over it, and that is measured from the storey, not from the garden.
    const a=random()*6.3,p=[x+Math.cos(a)*.08,z+Math.sin(a)*.08] as const,here=kit.layout.relief.gardens[garden.id].ground,top=underUpperDeck(x-.12,x+.12,z-.12,z+.12)?4.48:lidOf(kit,garden)+.02;
    kit.level(0);kit.add(limb([[p[0],top,p[1]],[x,here+.03,z]],()=>.022,fine?4:3,{coat:'metre'}),kit.hotel?'steel':'rope');kit.level(here);
  }else{
    // The bucket stands beside the well, its rope goes over the rim and down.
    const a=random()*Math.PI*2,c=Math.cos(a),s=Math.sin(a),d=Math.min(room-.35,1.42),b:V3=[x+c*d,0,z+s*d];
    kit.add(limb([[b[0],-.02,b[2]],[b[0],.30,b[2]]],i=>i?.17:.145,fine?9:6,{coat:'metre'}),'wood');kit.add(new THREE.CircleGeometry(.165,fine?9:6).rotateX(-Math.PI/2).translate(b[0],.25,b[2]),'black');
    kit.add(limb([[b[0]+s*.1,.29,b[2]-c*.1],[x+c*1.1+s*.12,.62,z+s*1.1-c*.12],[x+c*.92+s*.1,.755,z+s*.92-c*.1],[x+c*.76,.62,z+s*.76],[x+c*.6,.04,z+s*.6]],()=>.02,fine?4:3,{coat:'metre'}),'rope');
  }
  yield;
  // Slabs round the well, worn by those who came for water.
  if(!kit.hotel)for(let i=0;i<(fine?7:4);i++){const a=i/(fine?7:4)*Math.PI*2+shift*2,d=1.62+random()*.2,w=.36+random()*.14;if(room<d+w)continue;kit.add(new THREE.CylinderGeometry(w,w*1.06,.06,fine?7:5,1).scale(1,1,.8).rotateY(random()*6).translate(x+Math.cos(a)*d,.01,z+Math.sin(a)*d),'stone');}
  kit.air=null;yield;
}


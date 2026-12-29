import * as THREE from 'three';
import {leafCard} from '../garden-materials.ts';
import {limb,member,set,type Paint,type V3} from './court-shapes.ts';
import {STANDS,floor,rolling,swell,type Court,type Spot,type Swell} from './court-ground.ts';
/** 朱の庭: five great red gates that the moss has swallowed up to their beams, each deeper than the one before. The last
 * has fallen. In サーカス they are the hoops of a tiger act. */
export type File={at:readonly Spot[];alongX:boolean;/** Half the breadth that is free beside the line. */half:number;/** From the first to the last: 1 or −1 along the axis. */way:number};
/** Room for five in a row: the broadest first, then the longest stride. */
export function fileOf({spots,clear,rails,mid}:Court):File{
  for(const half of [1.95,1.6,1.3])for(const step of [3.2,2.8,2.4,2,1.6]){
    let best:File|undefined,most=-Infinity;
    for(const s of spots)for(const alongX of [true,false]){
      // The ends first: most places are out of the question after one look.
      let free=9;const look=(a:number,o:number)=>{if(free>=.3)free=Math.min(free,clear(s.x+(alongX?a:o),s.z+(alongX?o:a)));};
      look(-2.6*step,0);look(2.6*step,0);for(const i of [-2,2,-1,1,0])for(const o of [-half,half,0])look(i*step,o);
      if(free<.3)continue;
      // As near to the middle as may be: a broad court would otherwise push them into its first corner, where only one gallery sees them.
      const v=Math.min(free,1.5)-.03*Math.hypot(s.x-mid.x,s.z-mid.z);if(v>most+1e-6){most=v;best={at:[-2,-1,0,1,2].map(i=>({x:s.x+(alongX?i*step:0),z:s.z+(alongX?0:i*step)})),alongX,half,way:1};}
    }
    if(best){
      // One looks along the file from its whole end: that is the one nearer to a rail.
      const near=(p:Spot)=>Math.min(...rails.map(r=>Math.hypot(r.x-p.x,r.z-p.z)));if(rails.length&&near(best.at[4])<near(best.at[0])-.5){best.at=[...best.at].reverse();best.way=-1;}
      return best;
    }
  }
  // Nothing straight is long enough: they stand wherever there is room.
  const at=[...spots].sort((a,b)=>clear(b.x,b.z)-clear(a.x,a.z)).filter((s,i,all)=>all.slice(0,i).every(o=>Math.hypot(o.x-s.x,o.z-s.z)>1.7)||i<1).slice(0,5);while(at.length<5)at.push(at[at.length-1]);
  return {at,alongX:true,half:1.1,way:1};
}
/** Vermilion that nobody has renewed: the moss climbs into it from below, the sky has bleached what lies open. */
const lacquered=(ground:number):Paint=>(y,up)=>{const damp=Math.max(0,1-Math.max(0,y-ground)/.45),v=1-.45*damp,pale=.05*Math.max(0,up);return [(.50+pale)*v*(1-.45*damp),(.062+pale)*v+.02*damp,(.036+pale)*v];};
const black:Paint=(_,up)=>{const v=.030+.035*Math.max(0,up);return [v,v,v*1.06];};
/** A red gate, `half` from the middle to a post, standing on y 0 before it is turned, tipped and let down. */
function redGate(half:number,height:number,fine:boolean,whole:boolean,ground:number):THREE.BufferGeometry[]{
  const top=height,foot=whole?0:height-1.7,r=.125,all:THREE.BufferGeometry[]=[],look={coat:'lacquer' as const,paint:lacquered(ground)},flat=(w:number,h:number)=>[[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]] as const;
  for(const s of [-1,1]){all.push(limb([[s*half*.80,whole?.42:foot,0],[s*half*.77,top-.36,0]],()=>r,fine?8:5,look));if(whole)all.push(limb([[s*half*.80,0,0],[s*half*.80,.42,0]],()=>r*1.12,fine?8:5,{plank:.6,paint:black}));}
  const steps=fine?6:4,arc=(h:number,y:number,rise:number)=>Array.from({length:steps+1},(_,i)=>{const t=-1+2*i/steps;return [h*t,y+rise*Math.pow(Math.abs(t),2.4),0] as V3;});
  all.push(member([[-half*.98,top-.88,0],[half*.98,top-.88,0]],flat(.10,.17),look),member([[-.06,top-.71,0],[.06,top-.71,0]],flat(.10,.36),look,false),member(arc(half*1.02,top-.37,.10),flat(.19,.15),look));
  all.push(member(arc(half*1.14,top-.22,.13),fine?[[-.13,0],[.13,0],[.16,.09],[0,.16],[-.16,.09]]:flat(.28,.14),{plank:.3,paint:black}));
  return all;
}
/** How much of each gate still looks out of the ground, the first one first. */
export const SUNK=[STANDS-.10,.90,.70,.46] as const;
const place=(gs:readonly THREE.BufferGeometry[],tip:number,roll:number,y:number,p:Spot,yaw:number)=>gs.map(g=>set(g.rotateZ(roll).translate(0,y,0).rotateX(tip),p.x,0,p.z,yaw));
export function* vermilion(court:Court):Generator<void>{
  const {kit,random,fine}=court,file=fileOf(court),rise=swell(court,.34),wave=(k:number)=>(random()-.5)*k,yaw=file.alongX?Math.PI/2:0,height=2.9;
  // The moss has risen between the posts and lies in a hollow beside them.
  yield* rolling(court,'moss',rise,fine?4:2);kit.air='garden';
  for(let i=0;i<4;i++){
    const p={x:file.at[i].x+(file.alongX?0:wave(.3)),z:file.at[i].z+(file.alongX?wave(.3):0)},ground=rise(p.x,p.z),roll=wave(.10)*(1+i*.5),show=SUNK[i]-ground*.5-Math.abs(roll)*file.half*1.1;
    const down=ground*.5+show-height;for(const q of place(redGate(file.half,height,fine,false,ground-down),wave(.14),roll,down,p,yaw+wave(.22)))kit.add(q,'outdoorTimber');
    yield;
  }
  // It fell away from the others, on its back, and is whole: only here one sees how large they all are.
  const p=file.at[4],g=redGate(file.half,height,fine,true,-1),along=(file.alongX?file.way>0?-Math.PI/2:Math.PI/2:file.way>0?Math.PI:0)+wave(.24),back=-height*.42;
  for(const q of g)kit.add(set(q.translate(0,back,0).rotateX(-Math.PI/2+.05).rotateZ(.035),p.x,rise(p.x,p.z)*.6+.13,p.z,along),'outdoorTimber');yield;
  yield* ferns(court,rise,file.at,fine?9:5);kit.air=null;
}
/** One front of a fern: the painted fan, bent outward over its whole length, so that its tips hang where the light from above
 * finds them. Its upper side is the outer one. `lean` is how far it leans at the root, `bend` how much more at the tips. */
export function frond(w:number,l:number,lean:number,bend:number,parts=3):THREE.BufferGeometry{
  const card=leafCard('fern',1,1),uv=card.getAttribute('uv'),u0=uv.getX(0),u1=uv.getX(1),v1=uv.getY(0),v0=uv.getY(2),p:number[]=[],n:number[]=[],t:number[]=[],index:number[]=[];card.dispose();
  for(let j=0,y=0,z=0;j<=parts;j++){
    const a=lean+bend*j/parts,s=Math.sin(a),c=Math.cos(a),k=j/parts,half=w/2*(.72+.28*k);
    for(const x of [-half,half]){p.push(x,y,z);n.push(0,s,-c);t.push(x<0?u0:u1,v0+(v1-v0)*k);}
    const m=a+bend/parts/2;y+=Math.cos(m)*l/parts;z+=Math.sin(m)*l/parts;if(j){const o=j*2;index.push(o-2,o,o-1,o-1,o,o+1);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));g.setIndex(index);g.userData.surfaceUV='authored';return g;
}
/** Ferns at the feet of things: few and broad, each a loose round of fronts that fall outward and never meet in one tip. */
export function* ferns({kit,random,clear}:Court,rise:Swell,around:readonly Spot[],count:number):Generator<void>{
  for(let i=0;i<count;i++){
    const s=around[i%around.length],a=random()*Math.PI*2,d=.9+random()*1.3,x=s.x+Math.cos(a)*d,z=s.z+Math.sin(a)*d,size=.34+random()*random()*.42;if(clear(x,z)<.5)continue;
    const n=kit.mobile?3:4+Math.round(size*3),y=rise(x,z)-.03;
    for(let k=0;k<n;k++){const l=size*(.75+.5*((k*3+i)%n)/n),turn=a+k/n*Math.PI*2+((k*7+i*3)%5-2)*.12;kit.add(set(frond(l*1.05,l*1.35,.35+.10*((k+i)%3),.95+.12*((k*2+i)%4),kit.mobile?2:3),x+Math.sin(turn)*.04,y,z+Math.cos(turn)*.04,turn),'foliage');}
  }
  yield;
}
/** Five hoops of a tiger act, sunk into the sawdust; the last one lies there. */
export function* hoops(court:Court):Generator<void>{
  const {kit,random,fine}=court,file=fileOf(court),yaw=file.alongX?Math.PI/2:0,wave=(k:number)=>(random()-.5)*k,r=file.half*.94,arcs=fine?12:8,sides=fine?5:4;
  floor(court,'earth');yield;kit.air='garden';
  const ring=(from:number,to:number,y:number,key:'circusPaint'|'circusIvoryPaint',from0:number,step:number,turn:(g:THREE.BufferGeometry)=>THREE.BufferGeometry)=>{for(let k=from0;k<arcs;k+=step){const at=(i:number):V3=>{const a=from+(to-from)*(k+i)/arcs;return [Math.cos(a)*r,y+Math.sin(a)*r,0];};kit.add(turn(limb([at(0),at(.5),at(1)],()=>.07,sides,{coat:'metre'})),key);}};
  for(let i=0;i<4;i++){
    const p=file.at[i],show=SUNK[i]-.12,y=show-r-.07,low=Math.asin(Math.min(1,Math.max(-1,(-.1-y)/r))),tip=wave(.2),turn=yaw+wave(.3),down=(g:THREE.BufferGeometry)=>set(g.rotateX(tip),p.x,0,p.z,turn);
    ring(low,Math.PI-low,y,'circusPaint',0,2,down);ring(low,Math.PI-low,y,'circusIvoryPaint',1,2,down);
    // The hub of its stand, cold iron, just above the sawdust.
    kit.box(p.x,.04,p.z,.5,.08,.5,'circusMetal');yield;
  }
  const p=file.at[4],lie=(g:THREE.BufferGeometry)=>set(g.rotateX(-Math.PI/2+.07),p.x,.10+r*.07,p.z,.4);ring(0,Math.PI*2,0,'circusPaint',0,2,lie);ring(0,Math.PI*2,0,'circusIvoryPaint',1,2,lie);kit.air=null;yield;
}

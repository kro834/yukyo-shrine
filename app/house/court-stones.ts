import * as THREE from 'three';
import {boulder,limb,set,turned,type V3} from './court-shapes.ts';
import {floor,type Court,type Spot} from './court-ground.ts';
/** 枯山水: three stones in raked gravel. One stands, two attend; the rake went round them and somebody does it every day. */
export type Stone=Spot&{w:number;h:number;d:number};
/** Metres of gravel raked round a stone, and how far apart the furrows of `gravel` lie in its picture. */
const RINGS=1.5;
/** Three places that make one group: never in a line, never as far from each other as from the rim. */
export function stonesOf({clear,random,heart,reach}:Court):Stone[]{
  const m=heart(),a=random()*Math.PI*2,room=Math.min(4.6,clear(m.x,m.z)),list:Stone[]=[];
  for(const [w,h,d,far,turn] of [[1.7,.9,1.25,.18,0],[2.3,.5,1.35,.62,2.3],[1.15,.68,.95,.66,3.75]] as const){
    const b=a+turn,k=Math.min(1,.55+room*.11),r=Math.min(far*Math.max(room,3),reach(m.x,m.z,b,w*k*.5+.35,far*Math.max(room,3)));list.push({x:m.x+Math.cos(b)*r,z:m.z+Math.sin(b)*r,w:w*k,h,d:d*k});
  }
  return list;
}
/** Furrows that run round a stone: a flat ring whose picture is bent into a circle. */
function furrows(p:Spot,inner:number,outer:number,parts:number,free:(x:number,z:number)=>boolean){
  const position:number[]=[],normal:number[]=[],uv:number[]=[],index:number[]=[],whole=Math.max(1,Math.round((inner+outer)*Math.PI/2.4));
  for(let k=0;k<=parts;k++){const a=k/parts*Math.PI*2;for(const r of [inner,outer]){const x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;position.push(x,r===outer?.004:.012,z);normal.push(0,1,0);uv.push(k/parts*whole,r/2.4);}}
  for(let k=0;k<parts;k++){const o=k*2;if(free(position[o*3+3],position[o*3+5])&&free(position[o*3+9],position[o*3+11]))index.push(o,o+2,o+1,o+1,o+2,o+3);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.userData.surfaceUV='authored';return g;
}
/** Lays gravel round a thing in the middle of raked ground. */
export function raked({kit,fine,clear}:Pick<Court,'kit'|'fine'|'clear'>,p:Spot,inner:number,width=RINGS){kit.add(furrows(p,inner,inner+width,fine?28:16,(x,z)=>clear(x,z)>.02),'gravel');}
export function* gravel(court:Court):Generator<void>{
  const {kit,random,fine}=court,stones=stonesOf(court);floor(court,'gravel');yield;kit.air='garden';
  for(const s of stones){
    raked(court,s,Math.max(s.w,s.d)*.34,RINGS*Math.min(1,s.w/1.5));
    kit.add(set(boulder(s.w,s.h,s.d,random,fine?11:7,fine?5:3),s.x,0,s.z,random()*6.3),'rock');
    // A skirt of moss where the stone meets the gravel.
    kit.add(set(new THREE.CylinderGeometry(s.w*.50,s.w*.60,.05,fine?14:8,1).scale(1,1,s.d/s.w*1.08),s.x,.02,s.z,random()),'moss');yield;
  }
  kit.air=null;
}
/** 外縁: the threshing floor of a farm. Straw mats lie to dry on the beaten earth, and one of them does not lie flat. */
export function* threshing(court:Court):Generator<void>{
  const {kit,random,fine,clear,heart}=court,m=heart(),wave=(k:number)=>(random()-.5)*k;floor(court,'earth');yield;kit.air='garden';
  const mat=(x:number,z:number,yaw:number,bulge:number)=>{
    const n=bulge?fine?10:6:2,g=new THREE.PlaneGeometry(.95,1.9,bulge?fine?6:4:1,n).rotateX(-Math.PI/2),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){const u=p.getX(i)/.475,v=p.getZ(i)/.95;
      // Broad at the shoulders, narrow at the feet, a hollow at the neck.
      const body=v<-.62?.62:v<-.42?.52:v<.2?1:.78,half=v<-.42?.42:.72;p.setY(i,.02+(bulge?bulge*body*Math.max(0,1-Math.pow(Math.abs(u)/half,2))*(Math.abs(v)<.93?1:0):.012*Math.abs(u)));}
    g.computeVertexNormals();kit.add(set(g,x,0,z,yaw),'tatami');
    if(fine)for(const s of [-1,1])kit.add(set(limb([[s*.47,.025,-.95],[s*.47,.025,.95]],()=>.018,3,{coat:'metre'}),x,0,z,yaw),'rope');
  };
  let laid=0;const yaw=wave(.12);
  for(const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[1,1],[-1,1],[2,0],[0,-1],[-1,-1],[1,-1],[-2,0],[2,1]] as const){const x=m.x+i*1.25+wave(.12),z=m.z+j*2.25+wave(.18);if(clear(x,z)<1.15)continue;mat(x,z,yaw+wave(.10),laid===2?.24:0);laid++;}
  yield;
  // Chaff, swept into a heap, and the mortar.
  const p=[...court.spots].filter(s=>Math.hypot(s.x-m.x,s.z-m.z)>3.4).sort((a,b)=>clear(b.x,b.z)-clear(a.x,a.z)),heap=p[0]??m,stone=p.find(s=>Math.hypot(s.x-heap.x,s.z-heap.z)>3)??m;
  if(p.length)kit.add(set(turned([[1.15,-.02],[.85,.24],[.45,.58],[.12,.80],[0,.83]],fine?12:7),heap.x+wave(.4),0,heap.z+wave(.4)),'rope');
  if(p.length>1){const x=stone.x+wave(.4),z=stone.z+wave(.4);kit.add(set(turned([[.27,-.02],[.24,.14],[.31,.32],[.33,.56],[.26,.56],[.17,.36],[0,.32]],fine?12:7),x,0,z),'wood');}
  kit.air=null;yield;
}
/** サーカス: three tubs on which something large used to sit, in raked sawdust. */
export function* tubs(court:Court):Generator<void>{
  const {kit,random,fine}=court;floor(court,'gravel');yield;kit.air='garden';
  for(const [i,s] of stonesOf(court).entries()){
    const h=[.9,.5,.68][i],r=[.62,.85,.5][i],n=fine?12:8;raked(court,s,r*1.05,.9);
    for(let k=0;k<n;k++){const a=k/n*Math.PI*2,b=(k+1)/n*Math.PI*2,q=(t:number,y:number,c:number):V3=>[s.x+Math.cos(t)*c,y,s.z+Math.sin(t)*c],g=new THREE.BufferGeometry().setFromPoints([q(a,0,r),q(b,0,r),q(b,h-.08,r*.78),q(a,h-.08,r*.78)].map(v=>new THREE.Vector3(...v)));
      g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,.3,0,.3,h,0,h],2));g.setIndex([0,2,1,0,3,2]);g.computeVertexNormals();kit.add(g,k&1?'circusIvoryPaint':'circusPaint');}
    kit.add(new THREE.CylinderGeometry(r*.84,r*.84,.08,n,1).translate(s.x,h-.04,s.z),'circusBrass');random();yield;
  }
  kit.air=null;
}
/** Low stones strewn over dark ground, so that it does not lie there like a sheet. */
export function strew({kit,cells,random,clear,fine}:Court,share:number){
  for(const [x,z] of cells){if(random()>=share*(fine?1:.5))continue;const a=x*4+(random()-.5)*2.6,b=z*4+(random()-.5)*2.6,w=.35+random()*.7;if(clear(a,b)<w*.5+.3)continue;kit.add(set(boulder(w,.10+w*.32,w*.8,random,fine?7:5,3),a,0,b),'rock');}
}


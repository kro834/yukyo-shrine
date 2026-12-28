import * as THREE from 'three';
import {set,turned} from './court-shapes.ts';
import {rolling,floor,swell,type Court,type Spot} from './court-ground.ts';
/** 地蔵: twenty-one stone children, three rows of seven. Every one looks at the nearest open rail: whoever stands there is
 * looked at by all that are near. One wears a new bib. */
export const FIGURES=21,TALLEST=.9;
export type Placed=Spot&{yaw:number;tall:number};
/** Three rows of seven, as loose as the court allows. */
export function rowsOf(court:Court):Placed[]{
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
/** Robe and head, turned and flattened, with folded hands: the face looks along +z. */
function child(fine:boolean){
  const body=turned(fine?[[.185,.10],[.150,.36],[.158,.50],[.110,.60],[.045,.645]]:[[.185,.10],[.152,.44],[.125,.58],[.045,.645]],fine?7:5,.82),head=turned(fine?[[.045,.62],[.098,.69],[.103,.78],[.066,.86],[0,.885]]:[[.08,.63],[.108,.74],[.074,.855],[0,.885]],fine?7:5,.96).translate(0,0,.012),hands=new THREE.BoxGeometry(.13,.085,.07).translate(0,.44,.125);
  // Taken off a plinth of its own, so that nobody has to look for its feet in the moss.
  return {stone:fine?[body,head,hands]:[body,head],base:new THREE.BoxGeometry(.44,.14,.38).translate(0,.04,0)};
}
/** A bib: a flap that lies on the chest and stands off a little at its lower edge. */
function bib(fine:boolean){
  const cols=fine?4:2,p:number[]=[],uv:number[]=[],index:number[]=[];
  for(let j=0;j<=2;j++)for(let i=0;i<=cols;i++){const u=-1+2*i/cols,a=u*(.95+.10*j),r=[.100,.150,.178][j],y=[.655,.545,.415][j]-(j===2?.045*(1-u*u):0)+.02*Math.abs(u)*(j?0:1);p.push(Math.sin(a)*r,y,Math.cos(a)*r*.86+.012);uv.push(i/cols*.3,j*.12);}
  for(let j=0;j<2;j++)for(let i=0;i<cols;i++){const o=j*(cols+1)+i;index.push(o,o+cols+1,o+1,o+1,o+cols+1,o+cols+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;
}
export function* jizo(court:Court):Generator<void>{
  const {kit,random,fine,watcher}=court,rise=swell(court,.10),figures=rowsOf(court),HIGH=.885;yield* rolling(court,'moss',rise,fine?2:1);kit.air='garden';
  const model=child(fine),cloth=bib(fine);
  // The new bib hangs on one of those that somebody can stand close to.
  const fresh=figures.map((f,i)=>({i,d:Math.hypot(watcher(f.x,f.z).x-f.x,watcher(f.x,f.z).z-f.z)})).sort((a,b)=>a.d-b.d||a.i-b.i)[Math.floor(random()*4)].i;
  for(const [i,f] of figures.entries()){
    const k=f.tall/HIGH,y=rise(f.x,f.z)-.02,down=(g:THREE.BufferGeometry)=>set(g.clone().scale(k*1.04,k,k*1.04),f.x,y,f.z,f.yaw);
    for(const g of model.stone)kit.add(down(g),'stone');const base=down(model.base);kit.add(base,'rock');
    if(i===fresh)kit.add(down(cloth),'candyRed');else if(random()<.55)kit.add(down(cloth),'linen');
    // Somebody has lit it a candle.
    if(i===fresh){const x=f.x+Math.sin(f.yaw)*.34,z=f.z+Math.cos(f.yaw)*.34;kit.add(new THREE.CylinderGeometry(.018,.022,.07,6).translate(x,y+.05,z),'linen');kit.add(new THREE.ConeGeometry(.013,.05,5).translate(x,y+.115,z),'light');kit.fixture(x+Math.sin(f.yaw)*.12,.34,z+Math.cos(f.yaw)*.12,'#ff9a4a',0,0,.55);}
    if(i%3===2)yield;
  }
  for(const g of [...model.stone,model.base,cloth])g.dispose();kit.air=null;yield;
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

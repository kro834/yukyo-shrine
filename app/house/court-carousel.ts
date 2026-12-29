import * as THREE from 'three';
import {limb,set,turned,type V3} from './court-shapes.ts';
import {EAVES,floor,type Court} from './court-ground.ts';
import type {MaterialKey} from '../world-materials.ts';
/** サーカス: a carousel that stands still. Its six poles are there, what rode on them is not. */
const EDGE=3.05,PEAK=4.35;
/** A flat piece between four points, seen from the side from which they run against the clock. */
const sheet=(a:V3,b:V3,c:V3,d:V3|null,u=1,v=1)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...(d??c)],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,u,0,u,v,0,v],2));g.setIndex(d?[0,1,2,0,2,3]:[0,1,2]);g.computeVertexNormals();return g;};
export function* carousel(court:Court):Generator<void>{
  const {kit,clear,random,fine,heart}=court,m=heart(),R=Math.max(1.2,Math.min(3.1,clear(m.x,m.z)-EAVES)),base=R-.28,n=12,turn=random()*Math.PI*2,at=(k:number,r:number,y:number):V3=>{const a=turn+k/n*Math.PI*2;return [m.x+Math.cos(a)*r,y,m.z+Math.sin(a)*r];};
  const red:MaterialKey='circusRed',pale:MaterialKey='circusIvory';floor(court,'earth');yield;kit.air='garden';
  for(let k=0;k<n;k++){
    const odd=k&1,paint:MaterialKey=odd?'circusPaint':'circusIvoryPaint',low=(EDGE+PEAK)/2+.16;
    // Skirt and boards of the platform; the canopy with its scalloped edge, closed below.
    kit.add(sheet(at(k+1,base,-.02),at(k,base,-.02),at(k,base,.36),at(k+1,base,.36),.8,.4),paint);
    kit.add(sheet(at(k,base+.06,.42),at(k,.3,.42),at(k+1,.3,.42),at(k+1,base+.06,.42),1,1),'planks');kit.add(sheet(at(k+1,base+.06,.36),at(k,base+.06,.36),at(k,base+.06,.42),at(k+1,base+.06,.42),1,.1),'circusBrass');
    kit.add(sheet(at(k+1,R,EDGE),at(k,R,EDGE),at(k,R*.52,low),at(k+1,R*.52,low),.8,1),odd?red:pale);kit.add(sheet(at(k+1,R*.52,low),at(k,R*.52,low),at(k,.1,PEAK),at(k+1,.1,PEAK),.4,1),odd?red:pale);
    kit.add(sheet(at(k,R*.98,EDGE+.02),at(k,.28,EDGE+.26),at(k+1,.28,EDGE+.26),at(k+1,R*.98,EDGE+.02),1,1),'circusDark');
    // The valance hangs in one point per bay, seen from both sides.
    for(const s of [1,-1]){const a=at(s>0?k+1:k,R,EDGE+.03),b=at(s>0?k:k+1,R,EDGE+.03);kit.add(sheet(a,b,at(k+.5,R,EDGE-.30),null,.8,.3),odd?pale:red);}
    if(k%3===2)yield;
  }
  // The drum in the middle with its blind mirrors, and the crown.
  kit.add(turned([[.62,.42],[.62,.62],[.52,.68],[.52,2.55],[.70,2.75],[.70,EDGE+.2]],fine?12:8).translate(m.x,0,m.z),'circusPaint');
  for(let k=0;k<6;k++){const w=.19,a=turn+(k+.5)/6*Math.PI*2,c=Math.cos(a),s=Math.sin(a),r=.535,q=(e:number,y:number):V3=>[m.x+c*r-s*e,y,m.z+s*r+c*e];kit.add(sheet(q(w,1.0),q(-w,1.0),q(-w,2.3),q(w,2.3)),'circusMetal');}
  kit.add(turned([[.16,PEAK-.12],[.09,PEAK+.06],[.17,PEAK+.18],[.14,PEAK+.34],[.03,PEAK+.44],[0,PEAK+.72]],fine?8:5).translate(m.x,0,m.z),'circusBrass');yield;
  for(let k=0;k<6;k++){
    const p=at(k*2+1,base*.74,0),r=.034;kit.add(limb([[p[0],.42,p[2]],[p[0],EDGE+.14,p[2]]],()=>r,fine?6:4,{coat:'metre'}),'circusBrass');
    // Only the stirrup irons are left, all at one height but for one.
    const y=k===4?.62:1.02;kit.add(set(new THREE.BoxGeometry(.34,.035,.05),p[0],y,p[2],-(turn+(k*2+1)/n*Math.PI*2)),'circusMetal');if(fine)kit.add(new THREE.CylinderGeometry(.06,.075,.10,6,1).translate(p[0],.46,p[2]),'circusMetal');
  }
  kit.air=null;yield;
}

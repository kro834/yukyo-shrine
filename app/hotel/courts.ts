import * as THREE from 'three';
import {PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {boulder,limb,set,type V3} from '../house/court-shapes.ts';
import {tuft} from '../house/ground-dry.ts';

type Spot={x:number;z:number};
/** One tree that has grown towards the only light there is. Its crown is a few bent leaves on each twig, not a ball. */
function tree(kit:Kit,x:number,y:number,z:number,random:()=>number,tall:number){
  const fine=!kit.mobile,lean=random()*6.28,dx=Math.cos(lean),dz=Math.sin(lean),line:V3[]=[[0,0,0],[dx*.10,tall*.34,dz*.10],[dx*.02,tall*.66,dz*.02],[dx*.22,tall,dz*.22]];
  kit.add(set(limb(line,i=>.055-.011*i,fine?6:4),x,y,z),'hotelOak');const n=fine?9:6,position:number[]=[],normal:number[]=[],uv:number[]=[],index:number[]=[];
  for(let i=0;i<n;i++){
    const a=i*2.4+random(),s=.42+.58*i/(n-1),from:V3=[dx*.10*s,tall*s,dz*.10*s],l=(1.15-s*.55)*(.8+random()*.4),end:V3=[from[0]+Math.cos(a)*l,from[1]+.34*l,from[2]+Math.sin(a)*l],mid:V3=[(from[0]+end[0])/2,(from[1]+end[1])/2+.10,(from[2]+end[2])/2];
    kit.add(set(limb([from,mid,end],k=>.016-.005*k,fine?4:3),x,y,z),'hotelOak');
    for(let k=0;k<(fine?13:7);k++){
      const t=.35+random()*.7,b=random()*6.28,r=random()*.20,px=from[0]+(end[0]-from[0])*t+Math.cos(b)*r,py=from[1]+(end[1]-from[1])*t+(random()-.3)*.18,pz=from[2]+(end[2]-from[2])*t+Math.sin(b)*r,w=.055+random()*.045,c=Math.cos(b)*w,e=Math.sin(b)*w,o=position.length/3;
      position.push(px+c,py-.02,pz+e,px-e*.6,py+.012,pz+c*.6,px-c,py-.02,pz-e,px+e*.6,py+.012,pz-c*.6);for(let q=0;q<4;q++)normal.push(c*2,.9,e*2);uv.push(0,0,.2,0,.2,.2,0,.2);index.push(o,o+2,o+1,o,o+3,o+2);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex([...index,...index.flatMap((_,i)=>i%3?[]:[index[i],index[i+2],index[i+1]])]);g.normalizeNormals();g.userData.surfaceUV='authored';kit.add(g.translate(x,y,z),'parallelGreen');
}
function trough(kit:Kit,x:number,z:number,w:number,d:number,h:number){
  for(const s of [-1,1]){kit.box(x+s*(w/2-.07),h/2,z,.14,h,d,'stone');kit.box(x,h/2,z+s*(d/2-.07),w-.28,h,.14,'stone');}kit.box(x,h-.07,z,w-.28,.02,d-.28,'earth',PY);
}
/** The floor of a light well in the hotel: a planter with one tree, a basin that nobody fills, slabs that lead to a door that was
 * walled up. Whoever designed it had drawn people into it. */
export function* raiseHotelCourt(kit:Kit,plots:readonly Spot[],heart:Spot,random:()=>number):Generator<void>{
  const fine=!kit.mobile,x=heart.x*4,z=heart.z*4,own=new Set(plots.map(p=>p.x+','+p.z));
  trough(kit,x-.55,z-.45,1.9,1.7,.44);tree(kit,x-.55,.37,z-.45,random,2.5+random()*.5);
  for(let i=0;i<(fine?6:3);i++)for(const g of tuft('fern',.30,.42,random()*6,fine?3:2,.7))kit.add(set(g,x-.55+(random()-.5)*1.3,.36,z-.45+(random()-.5)*1.1),'foliage');
  // The basin: rim, black water, and the drain beside it.
  kit.add(new THREE.LatheGeometry([[.10,0],[.12,.30],[.34,.42],[.44,.56],[.42,.57],[.30,.47],[.0,.45]].map(([r,y])=>new THREE.Vector2(r,y)),fine?18:10).translate(x+1.15,0,z+.95),'stone');kit.add(new THREE.CircleGeometry(.36,fine?18:10).rotateX(-Math.PI/2).translate(x+1.15,.515,z+.95),'hotelGlass');
  kit.box(x+1.15,.008,z+.20,.30,.016,.30,'steel',PY);yield;kit.air='garden';
  let n=0;for(const p of plots){
    if(p===heart)continue;const px=p.x*4,pz=p.z*4;n++;
    if((p.x+p.z)%2===0){// Boxes in a row, one of them planted with nothing.
      const along=own.has((p.x+1)+','+p.z)||own.has((p.x-1)+','+p.z);for(const i of [-1,0,1]){const bx=px+(along?i*1.25:.0),bz=pz+(along?0:i*1.25);trough(kit,bx,bz,.62,.62,.52);if((i+n)%3)for(const g of tuft('fern',.40,.55,random()*6,fine?4:2,.55))kit.add(set(g,bx,.44,bz),'foliage');}
    }else{for(let i=0;i<4;i++)kit.box(px-1.35+i*.9,.022,pz+(i%2?.14:-.14),.62,.044,.62,'stone');if(fine)kit.add(set(boulder(.5,.24,.4,random,6,3),px+1.1,-.03,pz+1.2,random()*6),'stone');}
    if(n%4===0){yield;kit.air='garden';}
  }
}

import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import {seededRandom} from '../seeded-random.ts';
import {set,turned} from './court-shapes.ts';
import {chance,type Plot} from './ground-plan.ts';
/** What makes a cavern of a ceiling: stone that has come down drop by drop for as long as the water below it has been there. */
const FANGS=0x73c1e5;
/** Where a fang from the roof has met the one that grew towards it. */
export function column(kit:Kit,x:number,z:number,high:number,random:()=>number,fine:boolean){
  const w=.55+random()*.35,phase=random()*6,sides=fine?10:6,steps=fine?9:5,ring:[number,number][]=[];
  for(let i=0;i<=steps;i++){const v=i/steps,y=-.5+(high+.6)*v,waist=.34+.66*Math.pow(Math.abs(v-.55)/.55,1.6);ring.push([w*waist*(1.15+.12*Math.sin(v*17+phase)),y]);}
  const g=turned(ring,sides);rough(g,phase);kit.add(set(g,x,0,z,random()*6),'rock');
}
/** One that still hangs, with two small ones beside it; nothing comes lower than a hand over the heads. */
export function fang(kit:Kit,x:number,z:number,high:number,long:number,random:()=>number,fine:boolean){
  const l=Math.min(long,high-4.2);if(l<.5)return;for(let i=0;i<(fine?3:1);i++){const s=i?.42+.2*random():1,a=random()*6,r=i?.5:0,g=turned([[.02,-l*s],[.09*s,-l*s*.66],[.2*s,-l*s*.3],[.42*s,.5]],fine?8:5);rough(g,a);kit.add(set(g,x+Math.cos(a)*r,high-.6,z+Math.sin(a)*r,a),'rock');}
}
function rough(g:THREE.BufferGeometry,phase:number){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.16*Math.sin(a*2+y*1.7+phase)+.09*Math.sin(a*5-y*3.1);p.setXYZ(i,x*k,y,z*k);}g.computeVertexNormals();}
/** Over the first court of 深淵 the mist takes every lump out of the rock, and one believed to stand under a night sky. Fangs as long as a man, darker than the mist and lower the
 * farther they are from its middle, say what it is: a cave, and that its roof is near. */
export function* raiseFangs(kit:Kit,court:readonly Plot[],high:(p:Plot)=>number):Generator<void>{
  const own=court.filter(p=>!p.bridge&&!p.deck);if(own.length<12)return;const random=seededRandom(kit.seed^FANGS),mx=own.reduce((v,p)=>v+p.x,0)/own.length,mz=own.reduce((v,p)=>v+p.z,0)/own.length,far=Math.max(...own.map(p=>Math.hypot(p.x-mx,p.z-mz)));
  for(const p of own){
    // The gate in the middle keeps its height.
    const d=Math.hypot(p.x-mx,p.z-mz),r=chance(p.x,p.z,61);if(d<1.3||r>.62)continue;
    kit.level(0);fang(kit,p.x*4+(r-.3)*3,p.z*4+(chance(p.z,p.x,62)-.5)*2.4,high(p),1.1+2.4*d/far*(.5+r),random,!kit.mobile);yield;
  }
}

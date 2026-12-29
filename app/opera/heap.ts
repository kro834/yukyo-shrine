import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Kit} from '../build-kit.ts';
import {limb,type V3} from '../house/court-shapes.ts';
import type {MaterialKey} from '../world-materials.ts';

/** One thing made of many small parts: everything of one material goes into the house as a single piece. */
export class Heap{
  private parts=new Map<MaterialKey,THREE.BufferGeometry[]>();
  readonly fine:boolean;readonly kit:Kit;readonly place:THREE.Matrix4;
  constructor(kit:Kit,x:number,z:number,yaw:number,y=0){this.kit=kit;this.fine=!kit.mobile;this.place=new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z);}
  add(key:MaterialKey,g:THREE.BufferGeometry,m?:THREE.Matrix4){
    const flat=g.index?g.toNonIndexed():g;for(const name of Object.keys(flat.attributes))if(name!=='position'&&name!=='normal'&&name!=='uv')flat.deleteAttribute(name);
    if(m)flat.applyMatrix4(m);flat.applyMatrix4(this.place);let l=this.parts.get(key);if(!l)this.parts.set(key,l=[]);l.push(flat);
  }
  box(key:MaterialKey,x:number,y:number,z:number,w:number,h:number,d:number,m?:THREE.Matrix4){this.add(key,new THREE.BoxGeometry(w,h,d).translate(x,y,z),m);}
  tube(key:MaterialKey,line:readonly V3[],r:number|((i:number)=>number),sides:number,m?:THREE.Matrix4,close=true){this.add(key,limb(line,typeof r==='number'?()=>r:r,sides,{coat:'metre'},close),m);}
  /** Quads that are seen from both sides: cloth, paper, a lid. Those of a closed body are not. */
  sheet(key:MaterialKey,quads:readonly (readonly [V3,V3,V3,V3])[],m?:THREE.Matrix4,both=true){
    const p:number[]=[],face=(a:V3,b:V3,c:V3)=>{if(b===c)return;p.push(...a,...b,...c);if(both)p.push(...c,...b,...a);};for(const [a,b,c,d] of quads){face(a,b,c);face(a,c,d);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.computeVertexNormals();this.add(key,g,m);
  }
  done(air:'garden'|null=null){
    // Paper is paper here, not the red stuff that the walls of this stage make of it.
    const {kit}=this,props=kit.roomProps;kit.roomProps=true;kit.air=air;for(const [key,l] of this.parts){const g=mergeGeometries(l);if(!g)throw new Error('silhouette: '+key);kit.add(g,key);}this.parts.clear();kit.air=null;kit.roomProps=props;
  }
}
/** Turned about its own upright axis first, then tilted. */
export const pose=(x:number,y:number,z:number,rx=0,ry=0,rz=0)=>new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);

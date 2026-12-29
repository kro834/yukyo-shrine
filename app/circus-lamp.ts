import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {CircusAdd} from './circus-scenery.ts';

/** Frosted utility lantern with rolled caps, fitted guards and a suspension eye.
 * Three shared-material batches; no transparent sorting or extra lights. It hangs three metres up: ten sides are round there. */
export function buildCircusLamp(add:CircusAdd,x:number,y:number,z:number,large=false){
 const scale=large?1.45:1,r=.14,h=.32;
 const metal:THREE.BufferGeometry[]=[],brass:THREE.BufferGeometry[]=[];
 const lathe=(profile:number[][],segments:number)=>new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
 const shade=lathe([[r*.83,-h/2],[r*.98,-h*.40],[r,h*.35],[r*.88,h/2]],12);
 const p=shade.getAttribute('position'),uv=shade.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setY(i,p.getY(i)/h+.5);
 shade.userData.surfaceUV='authored';
 for(const sign of [-1,1]){
  const cap=lathe([[.10,.170],[.168,.168],[.171,.182],[.09,.207],[.024,.209]],10);
  if(sign<0)cap.rotateX(Math.PI);metal.push(cap);
 }
 for(let guard=0;guard<4;guard++){
  const angle=guard*Math.PI/2+Math.PI/4;
  metal.push(new THREE.CylinderGeometry(.006,.006,.345,4,1,true).translate(Math.sin(angle)*.163,0,Math.cos(angle)*.163));
 }
 for(const height of [-.115,.105]){
  const hoop=new THREE.TorusGeometry(.163,.005,3,12);hoop.rotateX(Math.PI/2);hoop.translate(0,height,0);brass.push(hoop);
 }
 const eye=new THREE.TorusGeometry(.04,.007,3,8);eye.translate(0,.242,0);metal.push(eye);
 const collar=new THREE.CylinderGeometry(.024,.03,.04,6,1,true);collar.translate(0,.216,0);brass.push(collar);
 for(const [g,m] of [[shade,'circusGlow'],[mergeGeometries(metal)!,'circusMetal'],[mergeGeometries(brass)!,'circusBrass']] as const){
  g.scale(scale,scale,scale).translate(x,y,z);g.userData.surfaceUV='authored';add(g,m);
 }
 [...metal,...brass].forEach(g=>g.dispose());
}

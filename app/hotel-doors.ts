import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Doors} from './shrine-gameplay.ts';
import {surfaceUV} from './surface-uv.ts';
import {chamferedBox} from './chamfered-box.ts';

type Sees=(x:number,z:number,floor:number)=>boolean;
/** Real-size hinged leaves share their hinge and dimensions with hotelLeafBounds. Four instanced draws show every door in
 * sight; the instances are packed again only when a door comes into view, leaves it or moves. */
export function hotelDoors(scene:THREE.Scene,doors:Doors,paint:THREE.Material,wood:THREE.Material,brass:THREE.Material,ground:(x:number,z:number,floor?:number)=>number=()=>0){
 const states=doors.states,width=states[0]?.spec.opening??1.35;
 const merged=(boxes:readonly (readonly [number,number,number,number,number,number])[])=>{const parts=boxes.map(([x,y,z,w,h,d])=>{const g=chamferedBox(w,h,d,.008).translate(x,y,z);surfaceUV(g,.35);return g;}),g=mergeGeometries(parts)!;for(const p of parts)p.dispose();return g;};
 const span=(4-width)/2,sides=[-1,1];
 const wall=merged([...sides.map(s=>[s*(width/2+span/2),1.55,0,span,3.1,.28] as const),[0,2.72,0,width,.76,.28]]);
 const frame=merged([...sides.map(s=>[s*(width/2+.037),1.15,.08,.075,2.30,.16] as const),[0,2.32,0,width+.15,.085,.22]]);
 // Leaves are modelled from the hinge, so opening is one rotation.
 const panel=merged([[width/2,1.1375,0,width-.002,2.275,.065]]);
 const handle=merged([-.045,.045].flatMap(z=>[[width-.13,1.08,z,.045,.14,.03] as const,[width-.19,1.07,z*1.4,.15,.025,.027] as const]));
 const instanced=(g:THREE.BufferGeometry,m:THREE.Material,name:string)=>{const mesh=new THREE.InstancedMesh(g,m,Math.max(1,states.length));mesh.name=name;mesh.count=0;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);return mesh;};
 const fixed=[instanced(wall,paint,'hotel-door-wall'),instanced(frame,wood,'hotel-door-frame')],moving=[instanced(panel,wood,'hotel-room-door'),instanced(handle,brass,'hotel-door-handle')];
 const places=states.map(({spec:d})=>new THREE.Matrix4().makeRotationY(d.alongX?0:Math.PI/2).setPosition(d.x,(d.floor??0)+ground(d.x,d.z,d.floor),d.z)),swing=new THREE.Matrix4(),shown=new Int32Array(states.length).fill(-1),angles=new Float32Array(states.length).fill(NaN);let count=0;
 return {setQuality(_quality:string){},get visible(){return count;},
  update(viewer?:{x:number;z:number},range=90,sees:Sees=()=>true){
   let n=0,placed=false,turned=false;
   states.forEach((d,i)=>{
    if(viewer&&(Math.hypot(d.spec.x-viewer.x,d.spec.z-viewer.z)>=range||!sees(d.spec.x,d.spec.z,d.spec.floor??0)))return;
    const slot=n++;
    if(shown[slot]!==i){shown[slot]=i;angles[slot]=NaN;placed=true;for(const m of fixed)m.setMatrixAt(slot,places[i]);}
    if(angles[slot]!==d.progress){angles[slot]=d.progress;turned=true;swing.makeRotationY(-d.progress*Math.PI/2);swing.elements[12]=-width/2;swing.premultiply(places[i]);for(const m of moving)m.setMatrixAt(slot,swing);}
   });
   if(placed)for(const m of fixed)m.instanceMatrix.needsUpdate=true;
   if(turned)for(const m of moving)m.instanceMatrix.needsUpdate=true;
   count=n;for(const m of [...fixed,...moving]){m.count=n;m.visible=n>0;}
  },
  dispose(_geometry=true){for(const m of [...fixed,...moving]){m.removeFromParent();m.dispose();m.geometry.dispose();}}};
}

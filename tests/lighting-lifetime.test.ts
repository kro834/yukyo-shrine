import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {lanternBody} from '../app/lantern-body.ts';

test('both fitted lantern bodies have nondegenerate indexed surfaces and visible outward faces',()=>{
 for(const large of [false,true]){
  const body=lanternBody(large);
  const shadePosition=body.shade.getAttribute('position'),shadeUV=body.shade.getAttribute('uv');
  body.shade.computeBoundingBox();const {min,max}=body.shade.boundingBox!;
  for(let i=0;i<shadeUV.count;i++)assert.ok(Math.abs(shadeUV.getY(i)-(shadePosition.getY(i)-min.y)/(max.y-min.y))<1e-6,'each shade must map bottom-to-top independently of its size');
  const placed=body.shade.clone().translate(76,7.5,-152);
  assert.deepEqual(Array.from(placed.getAttribute('uv').array),Array.from(shadeUV.array),'placing a lantern must preserve its internal light gradient');placed.dispose();
  for(const g of [body.shade,body.caps,body.ribs]){
   assert.ok(g.index);const p=g.getAttribute('position'),n=g.getAttribute('normal');
   for(let i=0;i<p.count;i++){assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(n,i).length()-1)<.001);assert.ok(p.getY(i)>=body.bottom-1e-6&&p.getY(i)<=body.top+1e-6);}
   for(let i=0;i<g.index.count;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i)),b=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i+1)),c=new THREE.Vector3().fromBufferAttribute(p,g.index.getX(i+2));assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-9);}
  }
  const mesh=new THREE.Mesh(body.shade,new THREE.MeshBasicMaterial());mesh.updateMatrixWorld();assert.ok(new THREE.Raycaster(new THREE.Vector3(0,0,2),new THREE.Vector3(0,0,-1)).intersectObject(mesh).length>0);mesh.material.dispose();body.shade.dispose();body.caps.dispose();body.ribs.dispose();
 }
});

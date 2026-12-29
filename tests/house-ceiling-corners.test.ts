import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {raiseCeilings} from '../app/house/ground-above.ts';
import {withYards} from '../app/house/yards.ts';
import {withoutStructures} from '../app/structures/index.ts';
import {raised} from './house-bench.ts';

// X, Y, Z on the corner and the two outward signs. The rock at the bell hangs almost down to the eaves.
const views=[
  ['orchestra',3,[
    ['yane',114,10.58,-58,1,1],['yane',110,10.58,-78,-1,-1],['yane',114,10.58,-78,1,-1],['yane',106,10.58,-50,1,1],
    ['butai',142,11.48,78,1,1],['azekura',-102,13.53,-166,-1,-1],
  ]],
  ['abyss',1,[['shoro',-118,13.88,-46,-1,1],['shoro',-118,14.05,-58,-1,-1]]],
  ['abyss',17,[['shoro',-74,14.88,30,-1,-1]]],
  ['abyss',20,[['suisha',-18,6.4,86,-1,-1]]],
  ['orchestra',39,[['suisha',-106,6.4,-46,-1,-1]]],
] as const;

for(const [stage,seed,corners] of views)for(const mobile of [false,true])
void test(`the curtains above the eaves meet from inside and out in ${stage} ${seed} (${mobile?'phone':'desktop'})`,()=>{
  // The inward face of a tower's own hood would hide a broken joint on one side.
  const {kit}=raised(stage,seed,function*(k){k.layout=withYards(withoutStructures(k.layout));yield* raiseCeilings(k);},{mobile});
  const walls=kit.batch.build().filter(b=>b.material===(stage==='abyss'?'rock':'parallelVelvet')).map(b=>new THREE.Mesh(b.geometry));
  if(stage==='abyss'&&seed===1){
    // Reaching under the adjoining deck clips the whole curtain. Count a shared edge only once.
    const hits=new THREE.Raycaster(new THREE.Vector3(40,6,61.9),new THREE.Vector3(0,0,1),0,.15).intersectObjects(walls,false);
    assert.equal(new Set(hits.map(hit=>hit.distance)).size,1,'one curtain beside the deck at the water mill');
  }
  // Wider offsets cross the intact faces. A ray exactly on the diagonal could strike the shared edge twice.
  for(const span of [.025,.005,.0001]){
    const faults:string[]=[];
    for(const [kind,x,y,z,sx,sz] of corners)for(const side of [-1,1])for(const offset of [-span,span]){
      const from=new THREE.Vector3(x+sx*side*.1,y,z+sz*(side*.1+offset)),dir=new THREE.Vector3(-sx*side,0,-sz*side).normalize();
      // A lower neighbouring lid (the second bell tower) adds a perpendicular step in front of the joint.
      const axis=offset<0?'x':'z';
      const hits=new THREE.Raycaster(from,dir,0,.26).intersectObjects(walls,false).filter(h=>span<.01||Math.abs(h.face!.normal[axis])>.99);
      if(hits.length!==1)faults.push(`${kind} ${x},${z} ${side<0?'inside':'outside'} offset ${offset} hit ${hits.length} faces`);
    }
    assert.deepEqual(faults,[]);
  }
});

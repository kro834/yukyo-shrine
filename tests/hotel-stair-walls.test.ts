import assert from 'node:assert/strict';
import test from 'node:test';
import {Mesh,Raycaster,Vector3} from 'three';
import {floorHeightAt} from '../app/annex.ts';
import {hotelRoomHeight} from '../app/hotel-layout.ts';
import {DECKS,buildDeckCell,buildHighStairs} from '../app/house/storeys.ts';
import {CROUCH_EYE,STAND_EYE} from '../app/posture.ts';
import {HIGH_STAIRS,THIRD_HEIGHT} from '../app/vertical-layout.ts';
import {raised} from './house-bench.ts';

const deck=DECKS[0],cells=deck[0].cells.filter(c=>HIGH_STAIRS.some(s=>c.x*4>=s.minX&&c.x*4<=s.maxX&&c.z*4>=s.minZ&&c.z*4<=s.maxZ));

void test('the hotel stair well hides the ceiling void and keeps its full width and both landings',()=>{
  const low=deck[1]+hotelRoomHeight('passage'),high=THIRD_HEIGHT;
  for(const mobile of [false,true]){
    const {kit,lamps,obstacles}=raised('ultrareal',1,function*(kit){
      kit.ground=false;kit.floor=deck[1];
      for(const c of cells){buildDeckCell(kit,deck,c);yield;}
    },{mobile});
    assert.equal(lamps.length,0);assert.equal(obstacles.length,0);
    const meshes=kit.batch.build().map(({geometry})=>new Mesh(geometry));
    const ray=(x:number,y:number,z:number,dx:number,dy:number,dz:number)=>
      new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,2.1).intersectObjects(meshes,false);
    for(const s of HIGH_STAIRS){
      const x=(s.minX+s.maxX)/2;
      for(const sign of [-1,1]){
        for(let z=s.minZ+1.8;z<s.maxZ-4;z+=4){
          for(const y of [low+.005,8.7,high-.005]){
            const hits=ray(x,y,z,sign,0,0);assert.equal(hits.length,1);assert.equal(hits[0].distance,2);
          }
          // A horizontal look misses the thin returns between a cornice and the recessed wall.
          for(const dy of [-1,1])assert.equal(ray(x+sign*1.95,8.7,z,0,dy,0).length,1);
        }
        const landing=s.maxZ-2;
        assert.equal(ray(x,9.3,landing,sign,0,0).length,1);
        for(const y of [low-.1,high-.1,high+1.68])assert.equal(ray(x,y,landing,sign,0,0).length,0);
      }
      assert.equal(ray(x+.2,8.7,s.minZ+2,0,0,-1).length,1);
      for(const y of [deck[1]+1.68,high-.1])assert.equal(ray(x+.2,y,s.minZ+2,0,0,-1).length,0);
      assert.equal(ray(x,8.7,s.maxZ-2,0,0,1).length,0);
    }
  }
});

void test('looking back up at the sill, the two corners have one underside right across the joint',()=>{
  const {kit}=raised('ultrareal',1,function*(kit){
    kit.ground=false;kit.floor=deck[1];
    for(const c of cells){buildDeckCell(kit,deck,c);yield;}
    buildHighStairs(kit);
  });
  const meshes=kit.batch.build().map(({geometry})=>new Mesh(geometry));
  for(const s of HIGH_STAIRS){
    const x=(s.minX+s.maxX)/2,z=s.minZ+3,floor=floorHeightAt({x,z},deck[1]);
    for(const eye of [STAND_EYE,CROUCH_EYE])for(const side of [-1,1])for(const dz of [.099,.101]){
      const from=new Vector3(x,floor+eye,z),to=new Vector3(x+side*1.93,THIRD_HEIGHT,s.minZ+dz);
      // Just beyond the underside the same ray meets the upright front of the sill.
      const hits=new Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)+.00001).intersectObjects(meshes,false);
      assert.equal(hits.length,1);assert.equal(hits[0].face?.normal.y,-1);assert.ok(hits[0].point.distanceTo(to)<.00001);
    }
  }
});

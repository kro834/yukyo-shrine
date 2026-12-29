import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type {Kit} from '../app/build-kit.ts';
import {buildHotelRoom} from '../app/hotel/rooms.ts';
import type {Room} from '../app/shrine-layout.ts';
import {raised,type Piece} from './house-bench.ts';

/** A twelve-metre room centred on zero keeps the measurements independent of the order the hotel grew in. */
function furnish(type:'archive'|'restaurant'|'lobby'|'executive'|'bar',mobile:boolean,reserved=false){
  const room:Room={id:'corner',themeId:'hotel-'+type,style:'stone',x1:-1,x2:1,z1:-1,z2:1,h:type==='lobby'?3.65:3.1};
  const {kit,pieces,obstacles,lamps}=raised('ultrareal',1,kit=>{
    buildHotelRoom(room,kit.add,kit.fixture,kit.block,[],reserved,kit);return [];
  },{mobile});
  const corners=pieces.filter(p=>Math.abs(p.min[0]+p.max[0])>4&&Math.abs(p.min[2]+p.max[2])>4);
  const bounds=obstacles.map(o=>[o.minX,o.maxX,o.minZ,o.maxZ,o.maxY??0].map(x=>Math.round(x*100)/100));
  return {kit,corners,bounds,lamps:lamps.map(l=>l.position.toArray()),triangles:corners.reduce((n,p)=>n+p.triangles,0)};
}

function contained(pieces:Piece[],bounds:number[][]){
  for(const {min,max} of pieces)assert.ok(bounds.some(([x0,x1,z0,z1,y])=>
    min[0]>=x0&&max[0]<=x1&&min[2]>=z0&&max[2]<=z1&&max[1]<=y));
}

/** Sight straight along a shelf from the aisle. A loose card can have the right bounds and still face the wall. */
function checkFronts(kit:Kit,fronts:Piece[],backs:string[]){
  const material=new THREE.MeshBasicMaterial(),meshes=kit.batch.build().map(({geometry,material:key})=>{
    const mesh=new THREE.Mesh(geometry,material);mesh.name=key;return mesh;
  });
  const ray=new THREE.Raycaster();
  for(const {min,max,material:key} of fronts){
    ray.ray.origin.set((min[0]+max[0])/2,(min[1]+max[1])/2,0);
    ray.ray.direction.set(0,0,Math.sign(min[2]));
    const hits=ray.intersectObjects(meshes),support=hits.find(h=>h.object.name!==key);
    assert.equal(hits[0]?.object.name,key);
    assert.ok(support&&backs.includes(support.object.name));
    assert.ok(support.distance-hits[0].distance<=.005,'print separated from its backing');
  }
  for(const mesh of meshes)mesh.geometry.dispose();material.dispose();
}

const seating=[[-5.05,-2.55,-4.5,-3.5,1],[-4.55,-3.05,-5.65,-4.95,.5],[2.55,5.05,3.5,4.5,1],[3.05,4.55,2.35,3.05,.5]];
const tableLights=[[-4.22,.79,-5.42],[3.38,.79,2.58]];
for(const mobile of [false,true]){
  const quality=mobile?'low':'high';
  void test('the counter replaces the buried seat without changing the floor plan or lamp order: '+quality,()=>{
    const {kit,corners,bounds,lamps,triangles}=furnish('lobby',mobile);
    assert.deepEqual(bounds,[...seating,[-5.7,-2.1,-4.55,-3.45,1.3]]);assert.deepEqual(lamps,tableLights);
    const leather=corners.filter(p=>p.material==='hotelLeather'&&p.max[1]<1);
    assert.ok(leather.length&&leather.every(p=>p.min[0]>0&&p.min[2]>0));
    const registers=corners.filter(p=>p.material==='hotelPrint');
    assert.ok(registers.length);checkFronts(kit,registers,['hotelOak']);
    assert.ok(triangles<=(mobile?2332:2584));
  });
  void test('record labels face the aisle and rest on the volumes, inside both original racks: '+quality,()=>{
    const {kit,corners,bounds,lamps,triangles}=furnish('archive',mobile);
    assert.deepEqual(bounds,[[-5.65,-3.35,-5,-4,2.1],[3.35,5.65,4,5,2.1]]);assert.deepEqual(lamps,[]);
    contained(corners,bounds);
    const labels=corners.filter(p=>p.material==='hotelLinen');
    for(const side of [-1,1])assert.ok(labels.some(p=>p.min[2]*side>0));
    checkFronts(kit,labels,['hotelLeather','hotelShade','parallelVelvet']);
    assert.ok(triangles<=(mobile?1776:2064));
  });
  void test('the folded linen stays over the seats, clear of the lamps and aisles: '+quality,()=>{
    const {corners,bounds,lamps,triangles}=furnish('restaurant',mobile);
    assert.deepEqual(bounds,seating);assert.deepEqual(lamps,tableLights);
    const cloth=corners.filter(p=>p.material==='hotelLinen');
    for(const side of [-1,1])assert.ok(cloth.some(p=>p.min[2]*side>0));
    contained(cloth,[seating[0],seating[2]]);
    assert.ok(triangles<=(mobile?1860:1924));
  });
}
void test('a room reserved for the altar keeps its corners empty',()=>{
  const {corners,bounds,lamps}=furnish('lobby',false,true);
  assert.deepEqual([corners,bounds,lamps],[[],[],[]]);
});
void test('the headboard and the nightstand stand on the carpet and no sign hangs in mid-air',()=>{
  for(const mobile of [false,true]){
    const {corners}=furnish('executive',mobile);
    const restsOnRug=(top:number)=>corners.some(({min,max,material})=>material==='hotelOak'&&
      Math.abs(min[1]-.012)<1e-5&&Math.abs(max[1]-top)<1e-5);
    assert.ok(restsOnRug(1.67));
    assert.ok(restsOnRug(.5225));
    assert.ok(!furnish('bar',mobile).corners.some(f=>f.material==='hotelPrint'&&f.min[1]>1.16));
  }
});

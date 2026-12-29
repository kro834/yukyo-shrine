import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {lightCentre} from '../app/hotel/centres.ts';
import {buildHotelRoom} from '../app/hotel/rooms.ts';
import type {HotelRoom} from '../app/hotel-layout.ts';
import {raised} from './house-bench.ts';

void test('hotel diffusers stay in their own rooms, above the doorway, out of the lamp draw and off the walking surface',()=>{
  for(const mobile of [false,true]){
    const seen=new Set<string>();
    const {kit,pieces,obstacles,lamps,total}=raised('ultrareal',1,function*(kit){
      const {batch}=kit,draw=batch.geometry.bind(batch);
      const a=new Vector3(),b=new Vector3(),c=new Vector3();
      batch.geometry=(m,g)=>{
        const p=g.attributes.position,i=g.index!;
        if(g.boundingBox&&g.boundingBox.max.y<.03){
          // The floor inlay has one visible side. Its segments must face up even on the shorter petals.
          for(let k=0;k<i.count;k+=3){
            a.fromBufferAttribute(p,i.getX(k));b.fromBufferAttribute(p,i.getX(k+1));c.fromBufferAttribute(p,i.getX(k+2));
            assert.ok(b.sub(a).cross(c.sub(a)).y>0);
          }
        }
        draw(m,g);
      };
      for(const room of kit.layout.rooms){
        const type=room.themeId!.slice(6) as HotelRoom,n=kit.pools.length;
        lightCentre(kit,room,type);
        if(kit.pools.length===n)continue;
        seen.add(type);
        const pool=kit.pools[n];assert.equal(kit.pools.length,n+1);
        assert.deepEqual([pool.x,pool.z],[(room.x1+room.x2)*2,(room.z1+room.z2)*2]);
        assert.ok(pool.y>2.55&&pool.y<room.h&&pool.floor===0&&pool.power>0);
        const halfWidth=Math.min(room.x2-room.x1+1,room.z2-room.z1+1)*2;
        assert.ok(pool.radius>0&&pool.radius<=halfWidth-1);
        yield;
      }
    },{mobile});
    for(const type of ['lobby','archive','executive','restaurant'])assert.ok(seen.has(type),type);
    assert.ok(pieces.some(p=>p.min[1]>0&&p.max[1]<.03));
    assert.ok(pieces.every(p=>p.max[1]<.03||p.min[1]>=2.8));
    assert.equal(obstacles.length,0);assert.equal(lamps.length,0);
    assert.ok(total<kit.pools.length*(mobile?125:175),'keep the detail under the allowance recovered from the ceiling lights and floor slabs');
  }
});
void test('the room reserved for the altar has its own light',()=>{
  const {kit,pieces}=raised('ultrareal',1,function*(k){
    const room=k.layout.rooms.find(r=>r.themeId==='hotel-executive')!;
    buildHotelRoom(room,k.add,k.fixture,k.block,[],true,k);yield;
  });
  assert.equal(kit.pools.length,0);assert.equal(pieces.length,0);
});
void test('one dimmer serves the whole pendant even where four voltage districts meet',()=>{
  for(const mobile of [false,true])for(const type of ['executive','lobby'] as const){
    // All the glazing belongs to the circuit of (14,-2). Its centre sits on both boundaries.
    const {pieces,kit}=raised('ultrareal',1,kit=>{
      lightCentre(kit,{id:'test',style:'stone',x1:2,x2:5,z1:-2,z2:1,h:type==='lobby'?3.65:3.1},type);
      return [];
    },{mobile});
    const [pool]=kit.pools,panes=pieces.filter(p=>p.material==='hotelLampShade');
    assert.ok(panes.length);
    assert.equal(kit.batch.marked,false);
    for(const {material,geometry} of kit.batch.build()){
      const box=geometry.getAttribute('aBox'),p=geometry.getAttribute('position');
      for(let i=0;i<box.count;i++){
        const shade=material==='hotelLampShade';
        assert.equal(box.getW(i),shade?1:0);
        if(!shade)continue;
        assert.equal(Math.round(p.getX(i)/2)*2,pool.x);
        assert.equal(Math.round(p.getZ(i)/2)*2,pool.z);
      }
      geometry.dispose();
    }
    for(const pane of panes)for(const [x,y,z] of [pane.min,pane.max]){
      assert.ok(y>2.6&&y<4);
      assert.ok(Math.abs(pool.x-x)<1&&Math.abs(pool.z-z)<1);
    }
  }
});
void test('the centre sample keeps its district on both sides of zero, even at a boundary',()=>{
  for(let c=-200;c<=200;c+=2)for(const dir of [-1,1]){
    const glass=c+dir*.91,sample=Math.floor(.5*glass+.5)*2+1;
    for(const error of [-.001,.001])assert.equal(Math.floor((sample+error+2)/16),Math.floor((c+2)/16));
  }
});

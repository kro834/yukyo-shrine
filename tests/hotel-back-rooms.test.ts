import assert from 'node:assert/strict';
import test from 'node:test';
import {buildRoom} from '../app/house/rooms.ts';
import {raised} from './house-bench.ts';

void test('the back rooms light the second rack without changing the order of the lamps or shining past a wall',()=>{
  for(const mobile of [false,true]){
    const found=new Set<string>();
    const {kit,pieces,lamps}=raised('ultrareal',1,kit=>{
      for(const r of kit.layout.rooms){
        const name=r.themeId?.slice(6);
        if(!name||!['archive','pantry','laundry','security','linen','kitchen'].includes(name))continue;
        found.add(name);
        const before=kit.pools.length;
        kit.level(kit.layout.land((r.x1+r.x2)*2,(r.z1+r.z2)*2));
        buildRoom(kit,r,true,{scanned:[],beds:[]});
        assert.equal(kit.pools.length,before,'an altar needs the whole room');
        buildRoom(kit,r,false,{scanned:[],beds:[]});
        assert.equal(kit.pools.length,before+1);
        const {x,y,z,radius,shape}=kit.pools[before];
        assert.equal(shape,'square');
        assert.ok(y>2.4&&y<r.h);
        for(const [at,lo,hi] of [[x,r.x1*4-2,r.x2*4+2],[z,r.z1*4-2,r.z2*4+2]]){
          assert.ok(at-radius>lo&&at+radius<hi);
          assert.ok(hi-at>3&&hi-at<5&&Math.abs(hi-2-at)<radius*.7);
        }
      }
      return [];
    },{mobile});
    assert.equal(found.size,6);
    for(const {x,y,z} of kit.pools){
      const glass=pieces.filter(p=>(p.material==='coolLight'||p.material==='hotelBulb')&&
        p.min[0]<x&&x<p.max[0]&&p.min[2]<z&&z<p.max[2]&&p.min[1]>y);
      assert.equal(glass.length,1);
      assert.ok(lamps.every(l=>Math.hypot(l.position.x-x,l.position.z-z)>.2));
    }
  }
});

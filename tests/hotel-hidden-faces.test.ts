import assert from 'node:assert/strict';
import test from 'node:test';
import {CylinderGeometry} from 'three';
import {DIR} from '../app/corridor-plans.ts';
import {HOTEL_LIFT} from '../app/hotel-layout.ts';
import {raiseHotelCell} from '../app/hotel/cells.ts';
import {bayPen} from '../app/hotel/pen.ts';
import {hang} from '../app/hotel/wall.ts';
import {DECKS,buildDeckCell} from '../app/house/storeys.ts';
import {NX,NY,NZ,PX,PY,PZ} from '../app/static-batch.ts';
import {HIGH_STAIRS} from '../app/vertical-layout.ts';
import {raised} from './house-bench.ts';

void test('spa and bowl mounts keep the original sides, bottom, winding and UV seam',()=>{
  for(const mobile of [false,true])raised('ultrareal',1,function*(kit){
    kit.ground=false;
    const discs:{material:string;vertices:number[][]}[]=[],floor=4.8,y=floor+3.1;
    let reference=false;
    kit.batch.geometry=(m,g)=>{
      if(!(g instanceof CylinderGeometry))return;
      const {position:p,normal:n,uv}=g.attributes,indices=Array.from(g.index!.array);
      assert.equal(new Set(indices).size,p.count,'unreferenced vertices');
      const kept=indices.filter(i=>!reference||n.getY(i)!==1);
      discs.push({material:m,vertices:kept.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i)])});
    };
    const options={floor,open:[true,true,false,false],lit:true};
    for(const lit of [true,false]){raiseHotelCell(kit,{x:2,z:0,kind:'bath'},{...options,lit});yield;}
    raiseHotelCell(kit,{x:2,z:0,kind:'passage'},options);
    const built=discs.splice(0);
    reference=true;
    for(const lit of [true,false])for(const [dx,dz] of mobile?[[0,0]]:[[-.85,-.85],[.85,-.85],[-.85,.85],[.85,.85],[0,0]]){
      kit.cylinder(8+dx,y-.012,dz,.20,.024,'hotelPorcelain');
      kit.cylinder(8+dx,y-.020,dz,.15,.024,lit?'washiLit':'hotelShade');
    }
    kit.cylinder(8,y-.02,0,.15,.04,'hotelBrass');
    // The shade flares out beyond its mount, so its lip is visible.
    reference=false;
    kit.cylinder(8,y-.12,0,.21,.15,'hotelLampShade',.13);
    kit.cylinder(8,y-.21,0,.03,.03,'hotelBrass');
    assert.equal(built.length,discs.length);built.forEach((d,i)=>assert.deepEqual(d,discs[i]));
  },{mobile});
});

void test('only the uprights of a picture frame have both ends buried in the rails',()=>{
  for(const mobile of [false,true])raised('ultrareal',1,function*(kit){
    const rails:number[]=[],uprights:number[]=[];
    kit.batch.box=(_m,_x,_y,_z,w,h,_d,_uv,faces)=>{assert.ok(faces);(w>h?rails:uprights).push(faces);};
    hang(bayPen(kit,0,0,3,{mode:'thin',area:'executive',h:3.1}),0,2.2,0);yield;
    const sides=mobile?PZ:PZ|PX|NX,ends=mobile?0:PY|NY;
    assert.deepEqual(rails,[sides|ends,sides|ends]);assert.deepEqual(uprights,[sides,sides]);
  },{mobile});
});

void test('full deck slabs meet without internal walls and keep the edges over stairs and beside the lift',()=>{
  raised('ultrareal',1,function*(kit){
    kit.ground=false;kit.batch.geometry=()=>{};
    for(const deck of DECKS){
      const slabs=new Map<string,number>();
      kit.batch.box=(_m,x,y,z,w,h,d,_uv,faces)=>{if(w===4&&h===.2&&d===4&&y===deck[1]-.1){assert.ok(faces);slabs.set([x,z].join(),faces);}};
      for(const c of deck[0].cells){buildDeckCell(kit,deck,c);yield;}
      assert.ok(!slabs.has([HOTEL_LIFT.x,HOTEL_LIFT.z].join()));
      for(const s of HIGH_STAIRS)assert.equal(slabs.has([(s.minX+s.maxX)/2,s.minZ+2].join()),deck[2]===1);
      for(const [key,faces] of slabs){
        const [x,z]=key.split(',').map(Number);
        assert.equal(faces&(PY|NY),PY|NY);
        DIR.forEach(([dx,dz],i)=>assert.equal(!!(faces&[PX,NX,PZ,NZ][i]),!slabs.has([x+dx*4,z+dz*4].join()),key+' at '+deck[1]));
      }
    }
  });
});

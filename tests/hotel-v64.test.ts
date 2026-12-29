import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {HotelElevator} from '../app/hotel-elevator.ts';
import {hotelLiftBlockers,HOTEL_LIFT} from '../app/hotel-layout.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors,hotelLeafBounds} from '../app/shrine-gameplay.ts';
import {movePlayer} from '../app/movement.ts';
import {cast,Figure,type Being} from '../app/figures/figure.ts';
import {bodyOf} from '../app/figures/company.ts';
import {readFileSync} from 'node:fs';
import {createBuildKit,type Site} from '../app/build-kit.ts';
import {buildHotelRoom} from '../app/hotel/rooms.ts';
import {hotelPlan} from '../app/hotel/plan.ts';
import type {Obstacle} from '../app/movement.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import {layoutOf} from './house-bench.ts';

test('hotel elevator rides through all floors without teleporting or moving while paused',()=>{
 for(const dt of [1/30,1/60,1/144]){
  const lift=new HotelElevator();let pos={x:-28,y:1.68,z:75},floor=0;
  for(const expected of [4.8,9.6,0,4.8]){
   assert.ok(lift.interact(pos,floor));assert.ok(lift.riding);assert.equal(lift.interact(pos,floor),false);
   let done=false;for(let i=0;i<Math.ceil(25/dt);i++){
    const old={...pos},phase=lift.phase,y=lift.y;lift.step(0);assert.equal(lift.phase,phase);assert.equal(lift.y,y);
    const ride=lift.step(dt);if(ride){pos=ride.position;floor=ride.floor;assert.ok(Math.hypot(pos.x-old.x,pos.y-old.y,pos.z-old.z)<dt*5+.001);assert.ok(pos.y>=1.68-.001&&pos.y<=11.28+.001);}
    if(!lift.riding){done=true;break;}
   }
   assert.ok(done);assert.equal(floor,expected);assert.equal(lift.doors,1);assert.ok(lift.near(pos,floor));
   for(const o of hotelLiftBlockers())assert.ok(!(pos.x>o.minX-.42&&pos.x<o.maxX+.42&&pos.z>o.minZ-.42&&pos.z<o.maxZ+.42));
  }
 }
});
test('empty elevator responds to another-floor call; shaft-side calls are rejected',()=>{
 const lift=new HotelElevator(),p={x:-28,y:11.28,z:75};assert.ok(lift.interact(p,9.6));assert.equal(lift.riding,false);
 for(let i=0;i<400;i++)lift.step(.05);assert.equal(lift.floor,2);assert.equal(lift.phase,'idle');assert.equal(lift.doors,1);
 assert.equal(lift.near({x:-30,z:72},9.6),false);assert.equal(lift.near({x:-28,z:74},2.4),false);
});
test('hinged guest-room doors block when closed and allow actual passage when open',()=>{
 for(const alongX of [true,false]){
  const doors=new Doors([{id:'test',x:0,z:0,alongX,opening:1.35,room:'hotel'}]);
  const start=alongX?{x:0,z:-2}:{x:-2,z:0};let p={...start};
  for(let i=0;i<20;i++)p=movePlayer(p,alongX?0:1,alongX?1:0,0,false,.05,[...doors.frames,...doors.blockers()]);
  assert.ok((alongX?p.z:p.x)<-.4);assert.ok(doors.interact(start,alongX?Math.PI:-Math.PI/2,doors.frames));
  for(let i=0;i<20;i++)doors.update(.05,start);p={...start};
  for(let i=0;i<30;i++)p=movePlayer(p,alongX?0:1,alongX?1:0,0,false,.05,[...doors.frames,...doors.blockers()]);
  assert.ok((alongX?p.z:p.x)>2);assert.notDeepEqual(hotelLeafBounds(doors.states[0].spec,0),hotelLeafBounds(doors.states[0].spec,.5));
 }
});
test('hotel provides distinct room types and a lift lobby for 30 random seeds',()=>{
 for(let seed=0;seed<30;seed++){
  const l=createSectorLayout(seed,'ultrareal'),types=new Set(l.rooms.map(r=>r.themeId));
  assert.ok(types.size>=20);for(const type of ['hotel-executive','hotel-penthouse','hotel-double','hotel-laundry','hotel-restaurant'])assert.ok(types.has(type));
  assert.ok(l.grid.has('-7,18')&&l.grid.has('-7,19'));assert.ok(l.doors.every(d=>d.opening===1.35));
 }
});
test('Blender bed contains actual linen geometry and no embedded third-party textures',()=>{
 const bytes=readFileSync(new URL('../public/models/hotel/settled-bed-v64.glb',import.meta.url)),length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length).toString());
 assert.equal(json.images,undefined);const duvet=json.nodes.find((n:{name:string})=>n.name==='duvet'),mesh=json.meshes[duvet.mesh],a=json.accessors[mesh.primitives[0].attributes.POSITION];
 assert.ok(a.count>3000);assert.ok(a.max[1]-a.min[1]>.15);assert.ok(bytes.length<1_500_000);
});
test('both people of the house are human-sized and have no glowing face',()=>{
 const v=new THREE.Vector3();for(const kind of ['hotelStaff','hotelGuest'])for(let n=0;n<(bodyOf(true)(kind).variants??1);n++){
  const design=bodyOf(true)(kind),figure=new Figure(kind,design,cast(kind,design,1,n),n),e={id:n,kind,position:{x:0,z:0},facing:0,floor:0,brain:{mode:'patrol',lastSeen:null},alert:0,searchTime:0,investigate:null,suspect:null} as unknown as Being;
  for(let i=1;i<=30;i++)figure.animate(e,1000+i*16);figure.root.updateMatrixWorld(true);const bounds=new THREE.Box3(),count=figure.mesh.geometry.getAttribute('position').count;for(let i=0;i<count;i++)bounds.expandByPoint(figure.mesh.getVertexPosition(i,v).applyMatrix4(figure.mesh.matrixWorld));
  const size=bounds.getSize(new THREE.Vector3());/* One of the guests is a small woman. */assert.ok(size.y>(kind==='hotelStaff'?1.6:1.5)&&size.y<1.9,`${kind} ${n}: ${size.y} m high`);assert.ok(size.x<.8,`${kind} ${n}: ${size.x} m wide`);assert.ok(bounds.min.y>=-.02);
  assert.equal(figure.uniforms.ember.value,0);assert.equal(figure.material.emissive.getHex(),0);assert.equal(figure.root.getObjectsByProperty('isLight',true).length,0);figure.dispose();
 }
});

/** Every furnished room of a night, each built alone: what it stands on, what it costs, what it is lit by. */
function* rooms(seed:number,mobile=false){
 const layout=layoutOf('ultrareal',seed);hotelPlan({layout,seed});
 for(const room of layout.rooms){
  if(!room.themeId||(layout.structures?.at(Math.round((room.x1+room.x2)/2),Math.round((room.z1+room.z2)/2))??-1)>=0)continue;
  const obstacles:Obstacle[]=[],around:number[]=[],kit=createBuildKit({stage:'ultrareal',seed,layout,mobile,obstacles,site:{} as Site});let triangles=0;
  buildHotelRoom(room,kit.add,(x,y,z,color)=>kit.fixture(x,y,z,color,0,0,6.5),kit.block,[],false,kit);const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2;
  for(const b of kit.batch.build()){if(!b)continue;const p=b.geometry.getAttribute('position'),n=b.geometry.getAttribute('normal');triangles+=b.geometry.index!.count/3;for(let i=0;i<p.count;i++){assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.03,`${room.id}: a normal without direction in ${b.material}`);around.push(p.getX(i)-cx,p.getY(i),p.getZ(i)-cz);}b.geometry.dispose();}
  const lamps=kit.lamps().length;kit.dispose();yield {room,obstacles,around,triangles,lamps,cx,cz,hw:(room.x2-room.x1+1)*2,hd:(room.z2-room.z1+1)*2,doors:layout.doors.filter(d=>(d.rooms??[d.room]).includes(room.id))};
 }
}
test('the dressing of a room leaves every crossing but the two old ones free, and the ways between them, from every door to every other and to the middle',()=>{
 for(const seed of [1,5,17])for(const {room,obstacles,hw,hd,cx,cz,doors} of rooms(seed)){
  const name=`seed ${seed} ${room.themeId} ${room.id}`,free=(x:number,z:number)=>!pointHits(obstacles,cx+x,cz+z,.85),seats=['hotel-suite','hotel-executive','hotel-penthouse'].includes(room.themeId!);
  assert.ok(free(0,0),name+': the middle');
  for(let x=2-hw;x<hw;x+=4)for(let z=2-hd;z<hd;z+=4){
   const full=x===2-hw&&z===2-hd||x===hw-2&&z===hd-2||seats&&x===hw-2&&z===2-hd;if(full){assert.ok(pointHits(obstacles,cx+x,cz+z,.42),`${name}: the first furniture has left ${x},${z}`);continue;}
   assert.ok(!pointHits(obstacles,cx+x,cz+z,.43),`${name}: something stands on the crossing ${x},${z}`);
   for(const [dx,dz] of [[4,0],[0,4]])if(x+dx<hw&&z+dz<hd&&!(x+dx===hw-2&&z+dz===hd-2)&&!(seats&&x+dx===hw-2&&z+dz===2-hd))assert.ok(!segmentHits(obstacles.map(o=>({minX:o.minX-.6,maxX:o.maxX+.6,minZ:o.minZ-.6,maxZ:o.maxZ+.6})),cx+x,cz+z,cx+x+dx,cz+z+dz),`${name}: the way from ${x},${z} by ${dx},${dz}`);
  }
  for(const d of doors)for(const u of [.6,1.2,1.8]){const x=d.x+(d.alongX?0:Math.sign(cx-d.x)*u),z=d.z+(d.alongX?Math.sign(cz-d.z)*u:0);assert.ok(!pointHits(obstacles,x,z,.6),`${name}: before the door at ${d.x-cx},${d.z-cz}`);}
 }
});
test('a room has its lamp, and where one sat in company or the bed is far a second, stays inside its walls, hangs nothing into a way and costs no more than fifteen thousand triangles, on a phone four and a half',()=>{
 for(const mobile of [false,true]){
  const dear:string[]=[],low:string[]=[];let sum=0,n=0;
  for(const {room,obstacles,around,triangles,lamps,hw,hd,cx,cz} of rooms(5,mobile)){
   sum+=triangles;n++;if(triangles>(mobile?4500:15000))dear.push(`${room.themeId} ${room.id}: ${triangles}`);const large=['single','double','twin','suite','executive','penthouse'].includes(room.themeId!.slice(6))&&hw+hd>12;assert.equal(lamps,large||['lounge','lobby','cloak','restaurant','bar','breakfast'].includes(room.themeId!.slice(6))?2:1,`${room.themeId} ${room.id}`);let least=9;
   for(let i=0;i<around.length;i+=3){const [x,y,z]=[around[i],around[i+1],around[i+2]];assert.ok(Math.abs(x)<=hw+.02&&Math.abs(z)<=hd+.02,`${room.themeId} ${room.id}: something at ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
    // The ways from crossing to crossing, as broad as a body with its elbows; the outermost lie beside the walls. Between the things of a full corner nobody walks.
    const on=(v:number,h:number)=>{for(let c=2-h;c<h;c+=4)if(Math.abs(v-c)<.6)return true;return false;};const full=(x*Math.sign(z)>hw-3.5&&Math.abs(z)>hd-3.5);if(y>.30&&!full&&(on(x,hw)&&Math.abs(z)<hd-2||on(z,hd)&&Math.abs(x)<hw-2)&&!pointHits(obstacles,cx+x,cz+z,.12))least=Math.min(least,y);}
   if(least<2.3)low.push(`${room.themeId} ${room.id}: ${least.toFixed(2)}`);
  }
  if(process.env.TELL)console.log(mobile?'phone':'desktop',Math.round(sum/n),low);assert.deepEqual(dear,[]);assert.deepEqual(low,[]);
 }
});

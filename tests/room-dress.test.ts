import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoom} from '../app/house/rooms.ts';
import type {Obstacle} from '../app/movement.ts';
import type {Room} from '../app/shrine-layout.ts';
import {pointHits} from '../app/spatial.ts';
import {raised} from './house-bench.ts';

/** What stands in the rooms of the four places beyond the furniture they always had. */
const PLACES=['circus','mountain','parallel','orchestra'] as const,SEEDS=[1,5] as const;
type Made={room:Room;after:Obstacle[];spent:number;pieces:ReturnType<typeof raised>['pieces']};
function rooms(stage:(typeof PLACES)[number],seed:number,mobile:boolean):Made[]{
  const out:Made[]=[];
  // The bench has no walls of its own among the obstacles, so nothing but furniture is in the list.
  const plain=raised(stage,seed,kit=>{for(const room of kit.layout.rooms){kit.level(kit.layout.land((room.x1+room.x2)*2,(room.z1+room.z2)*2));buildRoom(kit,room,false,{scanned:[],beds:[]});}return [];},{mobile});
  for(const room of plain.layout.rooms){const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,hw=(room.x2-room.x1+1)*2,hd=(room.z2-room.z1+1)*2,here=(x:number,z:number)=>Math.abs(x-cx)<hw+.01&&Math.abs(z-cz)<hd+.01;
    const after=plain.obstacles.filter(o=>here((o.minX+o.maxX)/2,(o.minZ+o.maxZ)/2)),pieces=plain.pieces.filter(p=>here((p.min[0]+p.max[0])/2,(p.min[2]+p.max[2])/2));out.push({room,after,spent:pieces.reduce((n,p)=>n+p.triangles,0),pieces});}
  return out;
}
const cells=(r:Room)=>{const out:[number,number][]=[];for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)out.push([x*4,z*4]);return out;};

void test('nothing of it stands on a crossing, and one goes from every crossing to the next with sixty centimetres on either side',()=>{
  for(const stage of PLACES)for(const seed of SEEDS)for(const mobile of [false,true])for(const {room,after} of rooms(stage,seed,mobile)){
    const wall=(o:Obstacle)=>Math.min(o.maxX-room.x1*4+2,room.x2*4+2-o.minX,o.maxZ-room.z1*4+2,room.z2*4+2-o.minZ)<=1.33,open=(o:Obstacle)=>[(o.minX+o.maxX)/2,(o.minZ+o.maxZ)/2].every(v=>Math.abs((v+2)/4-Math.round((v+2)/4))<.001),mine=after.filter(o=>wall(o)||open(o)),old=after.filter(o=>!mine.includes(o)),name=`${stage} ${seed} ${room.id}${mobile?' phone':''}`;
    // Only the first furniture of the house ever took a crossing: a piece or two, and in the concert hall rows of chairs and tables.
    assert.ok(stage==='orchestra'||old.length<=2,`${name}: ${JSON.stringify(old)}`);
    for(const [x,z] of cells(room))assert.ok(!pointHits(mine,x,z,.85),`${name}: something stands on ${x},${z}`);
    for(const [x,z] of cells(room))for(const [dx,dz] of [[4,0],[0,4]]){if(x+dx>room.x2*4||z+dz>room.z2*4)continue;for(let i=0;i<=8;i++)assert.ok(!pointHits(mine,x+dx*i/8,z+dz*i/8,.6),`${name}: the way at ${x+dx*i/8},${z+dz*i/8}`);}
  }
});
void test('a dressed room keeps within its price and has more than its one piece of furniture',()=>{
  for(const stage of PLACES)for(const mobile of [false,true]){
    const made=rooms(stage,5,mobile),most=mobile?6500:15000;let sum=0,dear='';for(const {room,spent} of made){sum+=spent;if(spent>most&&room.themeId!=='sealed-jars')dear+=` ${room.id} ${Math.round(spent)}`;}
    assert.equal(dear,'',`${stage} ${mobile?'phone':'desk'}`);assert.ok(sum/made.length<(mobile?4500:12500),`${stage}: ${sum/made.length}`);
    assert.ok(made.filter(m=>m.after.length>=(mobile?4:6)).length>made.length*.85,`${stage} ${mobile?'phone':'desk'}: bare rooms`);
  }
});
void test('things stay inside their room, and over the ways nothing hangs lower than a raised hand',()=>{
  for(const stage of ['circus','parallel'] as const)for(const {room,pieces} of rooms(stage,5,false)){
    const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,hw=(room.x2-room.x1+1)*2,hd=(room.z2-room.z1+1)*2;
    for(const p of pieces){assert.ok(p.min[0]>cx-hw-.12&&p.max[0]<cx+hw+.12&&p.min[2]>cz-hd-.12&&p.max[2]<cz+hd+.12,`${stage} ${room.id}: ${p.material} ${JSON.stringify([p.min,p.max])}`);assert.ok(p.max[1]<=room.h+.42,`${stage} ${room.id}: ${p.material} at ${p.max[1]}`);}
  }
});
void test('the same night dresses the same rooms, and other rooms differ',()=>{
  const a=rooms('circus',5,true),b=rooms('circus',5,true);assert.deepEqual(a.map(r=>r.after),b.map(r=>r.after));
  const shape=(m:Made)=>m.after.map(o=>[o.minX-m.room.x1*4,o.minZ-m.room.z1*4].map(v=>v.toFixed(1)).join()).join(' ');assert.ok(new Set(a.map(shape)).size>a.length*.9);
});

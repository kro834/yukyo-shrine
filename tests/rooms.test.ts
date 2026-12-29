import test from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import {createBuildKit,type Site} from '../app/build-kit.ts';
import {FLAT} from '../app/relief.ts';
import type {Obstacle} from '../app/movement.ts';
import {pointHits} from '../app/spatial.ts';
import type {Cell,Room} from '../app/shrine-layout.ts';
import type {StageId} from '../app/stage-profile.ts';
import {SCENES,furnish,sceneName,scenesOf} from '../app/rooms/index.ts';
import {answers,firstBoxes,groundsOf,houseSeed,mainOf} from '../app/rooms/plan.ts';
import {matOf} from '../app/room-mats.ts';
import {craft} from '../app/rooms/craft.ts';
import {DIVIDERS,WARES,type Ware} from '../app/rooms/wares.ts';
import {GROUND,ISLES,OPEN_FLOOR,type Isle} from '../app/rooms/islands.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {withoutStructures} from '../app/structures/index.ts';
import {layoutOf} from './house-bench.ts';

const STAGES=['shrine','outer','abyss','error'] as const,SIZES=[[3,3],[4,3],[3,4],[4,4]] as const;
/** A room somewhere in the plain, empty, with a ceiling. `kind` is the ground a sentence asks for. */
function lay(stage:StageId,kind:string,[w,d]:readonly [number,number],id:string,main:0|1,mobile:boolean,{end='error-mirror',wing='hall' as Cell['kind'],hand=0}={}){
  const room:Room={id:kind==='pillar'?'expansion-02':'expansion-01',x1:50,x2:49+w,z1:-20,z2:d-21,h:3.8,style:'store',themeId:stage==='error'?end:kind==='bare'?'cocoons':undefined},grid=new Map<string,Cell>(),obstacles:Obstacle[]=[],around:number[]=[];
  for(let x=room.x1;x<=room.x2;x++)for(let z=room.z1;z<=room.z2;z++)grid.set(x+','+z,{x,z,h:3.8,kind:wing});
  const kit=createBuildKit({stage,seed:3,layout:{relief:FLAT,grid,walls:[],rooms:[room]} as never,mobile,obstacles,site:{cave:{heightAt:()=>3.7}} as unknown as Site});let triangles=0;
  const x=(room.x1+room.x2)*2,z=(room.z1+room.z2)*2;assert.ok(furnish(kit,room,false,{scene:id,main:mainOf(room,stage,main),seed:w*31+d*7+main+hand*977}));
  for(const b of kit.batch.build()){if(!b)continue;triangles+=b.geometry.index!.count/3;const p=b.geometry.getAttribute('position'),n=b.geometry.getAttribute('normal');for(let i=0;i<p.count;i++){assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.03,`${id}: a normal without direction in ${b.material}`);const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);assert.ok(Number.isFinite(px+py+pz),`${id}: no number in ${b.material}`);around.push(px-x,py,pz-z);}b.geometry.dispose();}
  const lamps=kit.lamps();kit.dispose();return {room,x,z,triangles,lamps,around,boxes:obstacles.map(o=>({minX:o.minX-x,maxX:o.maxX-x,minZ:o.minZ-z,maxZ:o.maxZ-z}))};
}
/** Just inside the doors: every door lies in the middle cell of its side, or in the second of four. */
const doors=(w:number,d:number)=>[...[w%2?0:-2].flatMap(x=>[[x,-d*2+.8],[x,d*2-.8]]),...[d%2?0:-2].flatMap(z=>[[-w*2+.8,z],[w*2-.8,z]])] as [number,number][];
/** Whether a body with sixty centimetres of room on every side gets from every door to every other and to the middle. */
function open(boxes:Obstacle[],w:number,d:number){
  const step=.2,nx=Math.round(w*4/step)+1,nz=Math.round(d*4/step)+1,at=(x:number,z:number)=>Math.round((x+w*2)/step)*nz+Math.round((z+d*2)/step),seen=new Uint8Array(nx*nz),free=(x:number,z:number)=>Math.abs(x)<=w*2-.6&&Math.abs(z)<=d*2-.6&&!pointHits(boxes,x,z,.6),todo:[number,number][]=[[0,0]];
  if(!free(0,0))return false;seen[at(0,0)]=1;
  for(let p;(p=todo.pop());)for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){const x=p[0]+dx,z=p[1]+dz,i=at(x,z);if(!free(x,z)||seen[i])continue;seen[i]=1;todo.push([x,z]);}
  return doors(w,d).every(([x,z])=>seen[at(x,z)]);
}

test('every sentence takes the crossings that the first furniture took, and nothing else: the same seed goes on being the same house',()=>{
  for(const s of SCENES)for(const stage of s.stages)for(const size of SIZES){
    if(s.large&&size[0]+size[1]<7)continue;
    for(const end of stage==='error'?['error-mirror','error-noh','error-dressing']:[''])for(const wing of ['hall','cave'] as const)for(const hand of [0,1,2]){
      const main=(size[0]+size[1]&1) as 0|1,{room,boxes}=lay(stage,s.ground,size,s.id,main,true,{end,wing,hand}),first=firstBoxes({...room},stage);
      assert.equal(answers(room,boxes),answers(room,first),`${s.id} in ${stage}, ${size.join(' by ')} ${end} ${wing} ${hand}`);
    }
  }
});
test('a way of a metre and twenty leads from every door to every other and to the middle, in every room',()=>{
  for(const s of SCENES)for(const size of SIZES){if(s.large&&size[0]+size[1]<7)continue;for(const main of [0,1] as const){const {boxes}=lay(s.stages[0],s.ground,size,s.id,main,true);assert.ok(open(boxes,size[0],size[1]),`${s.id}, ${size.join(' by ')}`);}}
});
test('a room costs no more than fifteen thousand triangles, on a phone four and a half, and has one lamp',()=>{
  const dear:string[]=[];let sum=0,small=0,n=0;
  for(const s of SCENES)for(const size of s.large?[SIZES[3]]:[SIZES[0],SIZES[3]])for(const mobile of [false,true]){
    const {triangles,lamps}=lay(s.stages[0],s.ground,size,s.id,0,mobile);if(triangles>(mobile?4500:15000))dear.push(`${s.id} ${size.join(' by ')} ${mobile?'phone ':''}${triangles}`);assert.equal(lamps.length,1,s.id);if(mobile)small+=triangles;else{sum+=triangles;n++;}
  }
  assert.deepEqual(dear,[]);assert.ok(sum/n<13500&&small/n<4100,`${sum/n} ${small/n}`);
});
test('nothing leaves its room, and over the ways nothing hangs lower than a raised arm',()=>{
  const under:string[]=[];
  for(const s of SCENES)for(const size of s.large?[SIZES[3]]:[SIZES[0],SIZES[1]]){
    const {around,boxes,room}=lay(s.stages[0],s.ground,size,s.id,1,true),hw=size[0]*2,hd=size[1]*2;let low=9,where='';
    for(let i=0;i<around.length;i+=3){const [x,y,z]=[around[i],around[i+1],around[i+2]];assert.ok(Math.abs(x)<=hw+.02&&Math.abs(z)<=hd+.02,`${s.id} at ${x.toFixed(2)} ${z.toFixed(2)}`);
      // The cross of ways through the middle cells, as broad as a door.
      if((Math.abs(x+(size[0]%2?0:2))<.8||Math.abs(z+(size[1]%2?0:2))<.8)&&Math.abs(x)<hw-.8&&Math.abs(z)<hd-.8&&y>.5&&!pointHits(boxes,x,z,.05)&&y<low){low=y;where=` at ${x.toFixed(2)} ${z.toFixed(2)}`;}}
    if(low<1.95)under.push(`${s.id} ${size.join(' by ')}: ${low.toFixed(2)}${where}`);assert.ok(matOf(room)>0);
  }
  assert.deepEqual(under,[]);
});
/** Rooms with at most one cell between them, or none: one sees or steps from one into the next. */
const close=(a:Room,b:Room)=>Math.max(a.x1-b.x2,b.x1-a.x2)<=2&&Math.max(a.z1-b.z2,b.z1-a.z2)<=2;
test('no two neighbours tell the same, every place knows at least eight sentences, and the same seed tells them in the same order',()=>{
  for(const stage of STAGES)for(let seed=1;seed<=12;seed++){
    const layout=layoutOf(stage,seed),deals=scenesOf(stage,layout),built=withoutStructures(layout),rooms=built.rooms.filter(r=>deals.has(r.id)),told=new Set([...deals.values()].map(d=>d.scene));
    assert.ok(told.size>=8,`${stage} ${seed}: ${told.size}`);
    assert.deepEqual([...scenesOf(stage,built)],[...deals],'the builders and the signs read the same');
    for(const r of built.rooms)if(r.id.startsWith('expansion-')&&!r.themeId?.startsWith('outer-'))assert.ok(deals.has(r.id),`${stage} ${seed} ${r.id} is empty`);
    rooms.forEach((a,i)=>{for(const b of rooms.slice(i+1))if(close(a,b))assert.notEqual(deals.get(a.id)!.scene,deals.get(b.id)!.scene,`${stage} ${seed}: ${a.id} and ${b.id}`);});
    const again={...layout,rooms:[...layout.rooms]};assert.deepEqual([...scenesOf(stage,again)],[...deals]);assert.ok(sceneName(stage,layout,rooms[0]));
    // The middle of a room stays free for a bead, and so do two of its corners.
    for(const r of rooms){const {taken,free}=groundsOf(r,stage);assert.equal(taken.length+free.length,4);}
  }
  assert.notEqual(houseSeed(layoutOf('shrine',1).rooms),houseSeed(layoutOf('shrine',2).rooms));
});

test('what is told to stand at a wall stands at it: nothing in the wall, nothing beyond its own breadth, and what one could run into is within its box',()=>{
  const wrong:string[]=[],measure=(make:(c:ReturnType<typeof craft>,k:never)=>void,mobile:boolean,seed:number)=>{
    const random=seededRandom(seed),low=[9,9,9],high=[-9,-9,-9];let solid=0;
    const kit={mobile,box(){},block(){},add(g:THREE.BufferGeometry){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){[p.getX(i),p.getY(i),p.getZ(i)].forEach((v,k)=>{low[k]=Math.min(low[k],v);high[k]=Math.max(high[k],v);});if(p.getY(i)>.5&&p.getY(i)<1.7)solid=Math.min(solid,p.getZ(i));}}};
    const c=craft(kit as never,0,0);c.pose({},()=>make(c,{random,between:(a:number,b:number)=>a+(b-a)*random(),chance:(p:number)=>random()<p,high:3.3} as never));c.done();return {low,high,solid,triangles:c.triangles};
  };
  for(const mobile of [false,true])for(let seed=1;seed<9;seed++){
    for(const [name,ware] of Object.entries(WARES) as [string,Ware][]){const {low,high,solid,triangles}=measure(ware.make as never,mobile,seed*977),wide=Math.max(-low[0],high[0]);
      if(high[2]>.04||low[2]<-1.1||wide>ware.w/2+.12||-solid>(ware.d||.33)+.04||triangles>(mobile?1250:3300))wrong.push(`${name} ${low.map(v=>v.toFixed(2))} ${high.map(v=>v.toFixed(2))} ${solid.toFixed(2)} ${triangles}`);}
    for(const [name,make] of Object.entries(DIVIDERS)){const {low,high}=measure(make as never,mobile,seed);if(Math.max(-low[0],high[0])>.66||Math.max(-low[2],high[2])>.16||high[1]>1.72)wrong.push(name);}
  }
  assert.deepEqual([...new Set(wrong)],[]);
});

test('an island lies between the ways: low enough to step over in its middle, a body only between two views, and it costs what it says',()=>{
  const wrong:string[]=[];
  for(const [name,isle] of Object.entries(ISLES) as [string,Isle][]){
    // From the middle to each crossing runs a view as broad as a body; a finger stays free, or the last digit would decide.
    for(const [x,z,w,d] of isle.bodies){const side=Math.abs(z)>Math.abs(x),half=(side?w:d)/2,near=(side?Math.abs(z)-d/2:Math.abs(x)-w/2);if(near-half<.845||Math.max(Math.abs(x)+w/2,Math.abs(z)+d/2)>1.575)wrong.push(`${name}: a body at ${x} ${z}`);}
    for(const mobile of [false,true])for(const soft of [false,true])for(let seed=1;seed<6;seed++){
      const random=seededRandom(seed*977),kit={mobile,box(){},block(){wrong.push(`${name} blocks by itself`);},add(g:THREE.BufferGeometry){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),far=Math.max(Math.abs(x),Math.abs(z)),on=isle.bodies.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.14&&Math.abs(z-b)<d/2+.16);if(!Number.isFinite(x+y+z)||y<-.01||far>1.72||far>GROUND+.02&&y>.2&&!on||y>.45&&!on)wrong.push(`${name} ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`);}}};
      const c=craft(kit as never,0,0);c.pose({},()=>isle.make(c,{random,between:(a,b)=>a+(b-a)*random(),chance:p=>random()<p,high:3.3},soft));c.done();if(c.triangles>isle.cost[mobile?1:0])wrong.push(`${name} ${mobile?'phone ':''}${c.triangles}`);
    }
  }
  assert.deepEqual([...new Set(wrong)].slice(0,12),[]);for(const stage of STAGES)assert.ok(OPEN_FLOOR[stage]!.some(n=>!(ISLES[n] as Isle).bodies.length||ISLES[n].cost[1]<450),stage);
});
test('nearly every room has something on its open floor',()=>{
  const bare:string[]=[];let n=0;for(const s of SCENES)for(const size of s.large?[SIZES[3]]:SIZES)for(const mobile of [false,true]){
    const {around,room}=lay(s.stages[0],s.ground,size,s.id,0,mobile),floor=matOf(room),[hw,hd]=[size[0]*2,size[1]*2];n++;let most=0;
    // Where four cells meet, except in the middle and at the furniture of the sentence.
    for(let x=4-hw;x<hw-3;x+=4)for(let z=4-hd;z<hd-3;z+=4){if(x*z>0||!x&&!z)continue;let k=0;for(let i=0;i<around.length;i+=3)if(Math.abs(around[i]-x)<1.15&&Math.abs(around[i+2]-z)<1.15&&around[i+1]>floor+.012&&around[i+1]<floor+1.7)k++;most=Math.max(most,k);}
    if(most<120)bare.push(`${s.id} ${size.join(' by ')}${mobile?' phone':''}`);
  }
  assert.ok(bare.length<n*.06,`${bare.length} of ${n}: ${bare.join(', ')}`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {EDGE_SPAN,StaticBatch} from '../app/static-batch.ts';
import {floorBoards,wallBoards} from '../app/board-courses.ts';
import {pieceHash,plankCrop} from '../app/timber-crop.ts';

// The dark joints between the nine boards of wood_planks_diff.jpg, measured in the photograph.
const SEAMS=[0,.1,.2025,.303,.424,.5275,.628,.75,.864,1];
/** Which photographed board a crop shows; it must keep clear of the joints on both sides. */
const pictured=(vs:number[],label:string)=>{const low=Math.min(...vs),high=Math.max(...vs);assert.ok(SEAMS.every(s=>s<low-.006||s>high+.006),`${label} shows a joint of the photograph between ${low} and ${high}`);return SEAMS.findIndex(s=>s>high);};
const lay=(draw:(batch:StaticBatch)=>void)=>{const batch=new StaticBatch();draw(batch);const built=batch.build();assert.equal(built.length,1);return built[0].geometry;};
const material=new THREE.MeshBasicMaterial(),ray=new THREE.Raycaster();
/** One quad a board: its rectangle in two axes and the picture on its corners. The sheet that closes the joints from below is no board. */
type Board={low:number[];high:number[];corners:{at:number[];uv:number[]}[]};
function boards(g:THREE.BufferGeometry,axes:readonly [number,number]){
 const p=g.getAttribute('position'),uv=g.getAttribute('uv'),index=g.index!,out:Board[]=[];
 const floor=!axes.includes(1),top=floor?Math.max(...Array.from({length:p.count},(_,i)=>p.getY(i))):0;
 for(let i=0;i<index.count;i+=6){
  if(floor&&p.getY(index.getX(i))<top-.001)continue;
  const corners=Array.from({length:6},(_,k)=>index.getX(i+k)).map(v=>({at:axes.map(axis=>p.getComponent(v,axis)),uv:[uv.getX(v),uv.getY(v)]}));
  const low=[0,1].map(k=>Math.min(...corners.map(c=>c.at[k]))),high=[0,1].map(k=>Math.max(...corners.map(c=>c.at[k])));
  const area=[0,3].reduce((sum,t)=>{const [a,b,c]=corners.slice(t,t+3).map(c=>c.at);return sum+Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;},0);
  assert.ok(Math.abs(area-(high[0]-low[0])*(high[1]-low[1]))<1e-6,'two triangles fill a board');out.push({low,high,corners});
 }
 return out;
}
/** Boards inside an area that never overlap and add up to it leave no gap. */
function covers(list:Board[],low:readonly number[],high:readonly number[],label:string){
 let bare=(high[0]-low[0])*(high[1]-low[1]);
 for(const [i,a] of list.entries()){
  assert.ok([0,1].every(k=>a.low[k]>=low[k]-1e-5&&a.high[k]<=high[k]+1e-5),label+': a board sticks out');bare-=(a.high[0]-a.low[0])*(a.high[1]-a.low[1]);
  for(const b of list.slice(0,i))assert.ok([0,1].some(k=>Math.min(a.high[k],b.high[k])-Math.max(a.low[k],b.low[k])<1e-5),label+': two boards overlap');
 }
 assert.ok(Math.abs(bare)<2e-4,`${label}: ${bare} m² are bare`);
}

void test('a boarded floor covers its rectangle once, without gap or overlap, wherever it lies',()=>{
 // One of them ends a centimetre past a row and past a joint: a sliver that is left out is a slit in the floor.
 for(const [x,z,w,d,y] of [[0,0,4,4,0],[.01,-120.01,4,4,0],[-40,-120,4,4,4.8],[8,-4,4,4,9.6],[.1,-7.3,1.5,2.7,0],[-13.37,5.81,3.7,8.05,0],[-.35,-.9,.1,.1,0],[-2.125,-.4,6.25,1.6,4.8]]){
  const g=lay(b=>floorBoards(b,'m',x,z,w,d,y)),p=g.getAttribute('position');covers(boards(g,[0,2]),[x-w/2,z-d/2],[x+w/2,z+d/2],`${w}×${d} m at ${x},${z}`);
  for(let i=0;i<p.count;i++)assert.ok(p.getY(i)===Math.fround(y)||p.getY(i)===Math.fround(y-.004));
 }
});

void test('a floor laid cell by cell looks like one laid at once: same grain, same tone and no joint at the border',()=>{
 const look=(g:THREE.BufferGeometry)=>{
  const mesh=new THREE.Mesh(g,material),edge=g.getAttribute('aEdge'),box=g.getAttribute('aBox');
  return (x:number,z:number)=>{
   ray.set(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));const hits=ray.intersectObject(mesh);assert.equal(hits.filter(h=>h.point.y>-.001).length,1,`one board at ${x},${z}`);
   const {face,barycoord,uv}=hits[0],across=(c:number)=>edge.getComponent(face!.a,c)*barycoord!.x+edge.getComponent(face!.b,c)*barycoord!.y+edge.getComponent(face!.c,c)*barycoord!.z;
   return {uv:uv!,joint:Math.min(...[0,1].map(k=>across(k+2)-Math.abs(across(k))))*EDGE_SPAN,tone:box.getZ(face!.a)};
  };
 };
 const once=look(lay(b=>floorBoards(b,'m',-2,-2,8,8,0)));
 // The ordinary border of two cells, and one that cuts boards lengthwise as well.
 for(const [cutX,cutZ] of [[-2,-2],[-2.9,-1.65]]){
  const cells=lay(b=>{for(const [x1,x2] of [[-6,cutX],[cutX,2]])for(const [z1,z2] of [[-6,cutZ],[cutZ,2]])floorBoards(b,'m',(x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,0);}),apart=look(cells);let through=0;
  covers(boards(cells,[0,2]),[-6,-6],[2,2],'four cells');
  for(let i=0;i<300;i++){
   const side=i%2?-.0005:.0005,free=-5.99+7.98*pieceHash(i,3,1),[x,z]=i%3===0?[cutX+side,free]:i%3===1?[free,cutZ+side]:[free,-5.99+7.98*pieceHash(1,i,3)];
   const a=apart(x,z),b=once(x,z),label=`at ${x},${z}`;
   assert.ok(a.uv.distanceTo(b.uv)<1e-4,'grain '+label);assert.equal(a.tone,b.tone,'tone '+label);assert.ok(Math.abs(a.joint-b.joint)<.0006,`joint ${label}: ${a.joint} m, not ${b.joint} m away`);
   if(i%3===1&&a.joint>.02)through++;
  }
  assert.ok(through>50,'most boards run on across the border');
 }
});

void test('floorboards break joints, lie along the room and show one photographed board each, unstretched',()=>{
 const list=boards(lay(b=>floorBoards(b,'m',-2,-2,8,8,0)),[0,2]),rows=Object.values(Object.groupBy(list,b=>b.low[0])).sort((a,b)=>a![0].low[0]-b![0].low[0]).map(row=>row!.map(b=>b.high[1]).filter(z=>z<2));
 assert.equal(rows.length,32);
 rows.forEach((row,i)=>{assert.ok(row.length>2);for(const z of row)for(const other of rows[i+1]??[])assert.ok(Math.abs(z-other)>.5,`rows ${i} and ${i+1} both end at ${z}`);});
 const shown=new Set(list.map(({low,high,corners})=>{
  const us=corners.map(c=>c.uv[0]),vs=corners.map(c=>c.uv[1]),along=(Math.max(...us)-Math.min(...us))/(high[1]-low[1]),across=(Math.max(...vs)-Math.min(...vs))/(high[0]-low[0]);
  for(const a of corners)for(const b of corners){if(a.at[1]===b.at[1])assert.equal(a.uv[0],b.uv[0],'fibres run along the board');if(a.at[0]===b.at[0])assert.equal(a.uv[1],b.uv[1]);}
  assert.ok(Math.min(...us)>.005&&Math.max(...us)<.995,'clear of the sawn ends');assert.ok(along/across>.6&&along/across<1.6,`grain is stretched ${along/across} times`);
  return pictured(vs,'a floorboard');
 }));
 assert.equal(shown.size,9,'all nine photographed boards take turns');
});

void test('wall boards cover their wall, stand upright and face the room on all four sides',()=>{
 for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]])for(const [width,bottom,top,pitch] of [[3.7,.775,2.925,.23],[4,0,.78,.32],[3.96,.03,.71,.33],[.1,4.8,5.6,.33]]){
  const [x,z]=[-17.945,33.0275],axis=nx?0:2,along=nx?2:0,middle=nx?z:x,label=`${width} m wall facing ${nx},${nz}`;
  const [g,...others]=[[0,2],[0,3],[4,2]].map(([further,variation])=>lay(b=>wallBoards(b,'m',nx?x:x+further,nx?z+further:z,nx,nz,width,bottom,top,pitch,variation))),list=boards(g,[along,1]),p=g.getAttribute('position'),edge=g.getAttribute('aEdge'),mesh=new THREE.Mesh(g,material);
  covers(list,[middle-width/2,bottom],[middle+width/2,top],label);
  for(let i=0;i<p.count;i++){
   assert.ok(Math.abs(p.getComponent(i,axis)-(nx?x:z))<1e-5,label+' is flat');
   for(const k of [0,1])assert.ok(Math.abs(edge.getComponent(i,k+2)-Math.abs(edge.getComponent(i,k)))*EDGE_SPAN<.0006,label+' has its joints where boards meet');
  }
  for(const {corners} of list){
   for(const a of corners)for(const b of corners){if(a.at[1]===b.at[1])assert.equal(a.uv[0],b.uv[0],'fibres stand upright');if(a.at[0]===b.at[0])assert.equal(a.uv[1],b.uv[1]);}
   const us=corners.map(c=>c.uv[0]);assert.ok(Math.min(...us)>.005&&Math.max(...us)<.995&&us.some(u=>u!==us[0]),'clear of the sawn ends');
  }
  const [row,...rows]=[g,...others].map(wall=>boards(wall,[along,1]).map(({corners})=>pictured(corners.map(c=>c.uv[1]),label)));
  if(width>1){assert.ok(new Set(row).size>3,`${label} repeats boards ${row.join()}`);for(const other of rows)assert.notDeepEqual(row,other,'another variation and the next wall show other boards');}
  for(let i=0;i<9;i++){
   const at=new THREE.Vector3(nx,bottom+(top-bottom)*(i+.5)/9,nz).setComponent(along,middle+width*((i*.37+.03)%1-.5)).setComponent(axis,(nx?x:z)+(nx||nz)),into=new THREE.Vector3(-nx,0,-nz);
   ray.set(at,into);assert.equal(ray.intersectObject(mesh).length,1,label+' is seen from the room');ray.set(at.addScaledVector(into,2),into.negate());assert.equal(ray.intersectObject(mesh).length,0,label+' is not seen from behind');
  }
 }
});

void test('timber draws on all nine photographed boards about equally, whatever the roll',()=>{
 const uses=new Map<number,number>();
 for(let x=-40;x<=40;x+=4)for(let z=-40;z<=40;z+=4){const board=pictured([...plankCrop(pieceHash(x,1.5,z))],'a crop');uses.set(board,(uses.get(board)??0)+1);}
 assert.equal(uses.size,9);for(const [board,n] of uses)assert.ok(n>441/9*.5&&n<441/9*1.6,`board ${board} is used ${n} times of 441`);
 for(const roll of [0,.5,1-Number.EPSILON,1])pictured([...plankCrop(roll)],'roll '+roll);
});

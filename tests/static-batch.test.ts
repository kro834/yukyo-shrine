import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ALL,ARRIS,EDGE_SPAN,JOINT,NX,NY,NZ,PLAIN,PX,PY,PZ,StaticBatch,type BoxUV} from '../app/static-batch.ts';
import {surfaceUV} from '../app/surface-uv.ts';
import {seededRandom} from '../app/seeded-random.ts';

/** Three corners, each with position, normal, UV, colour and what the batch adds: outline, and style, axis and tone. */
type Triangle=number[][][];
const PARTS=[['position',3,1e-4],['normal',3,.005],['uv',2,1e-4],['color',3,1e-6],['aEdge',4,1e-6],['aBox',3,1e-6]] as const;
function triangles(g:THREE.BufferGeometry):Triangle[]{
 const index=g.index,count=index?.count??g.getAttribute('position').count,out:Triangle[]=[];
 // A geometry without vertex colours is white; one that never went through a batch has no outline to compare.
 const corner=(v:number)=>PARTS.map(([part,size])=>{if(!g.hasAttribute(part))return part==='color'?[1,1,1]:[];const a=g.getAttribute(part);return Array.from({length:size},(_,c)=>a.getComponent(v,c));});
 for(let i=0;i<count;i+=3)out.push([0,1,2].map(k=>corner(index?index.getX(i+k):i+k)));
 return out;
}
const agree=(want:number[][],got:number[][],parts:number=PARTS.length)=>want.slice(0,parts).every((part,j)=>part.every((v,c)=>Math.abs(v-got[j][c])<=PARTS[j][2]));
/** The same surface: the order of the triangles and their first corners are free, winding and corner values are not. */
function sameSurface(got:Triangle[],want:Triangle[],label:string){
 assert.equal(got.length,want.length,label+': number of triangles');const left=[...got];
 for(const t of want){
  const at=left.findIndex(o=>[0,1,2].some(turn=>t.every((corner,k)=>agree(corner,o[(k+turn)%3]))));
  assert.ok(at>=0,label+' lacks '+JSON.stringify(t));left.splice(at,1);
 }
}
const sole=(batch:StaticBatch)=>{const built=batch.build();assert.equal(built.length,1);return built[0].geometry;};
const span=(values:number[])=>Math.max(...values)-Math.min(...values);
const reference=([x,y,z]:readonly number[],[w,h,d]:readonly number[],uv:BoxUV|null)=>{const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z);if(uv)surfaceUV(g,uv.scale,uv.grain);return g;};
const SIZES=[[4,.28,4],[.06,2.9,.14],[3.7,.1,.16],[.09,.12,3.4],[.4,.5,1.3],[.4,.5,1.2],[1,1,1],[3.78,1.9,.045],[.012,.5,.4],[440,.3,440]] as const;
const PLACES=[[0,0,0],[-38.25,4.66,-121.9],[97.6,1.5,64.015]] as const;

void test('a batched box is the box three.js would have made, whatever its size, place and grain',()=>{
 for(const uv of [null,{scale:.3},{scale:1/1.5,grain:'floor'},{scale:.38,grain:'timber'}] as const)for(const size of SIZES)for(const place of PLACES){
  const batch=new StaticBatch(),[x,y,z]=place,[w,h,d]=size;batch.box('m',x,y,z,w,h,d,uv);
  sameSurface(triangles(sole(batch)),triangles(reference(place,size,uv)),`${JSON.stringify(uv)} ${size.join('×')} at ${place.join()}`);
 }
});

void test('photographed timber runs along every beam at one scale and never shows a joint of the photograph',()=>{
 // The dark joints between the nine boards of wood_planks_diff.jpg, measured in the photograph.
 const seams=[0,.1,.2025,.303,.424,.5275,.628,.75,.864,1],uv={scale:.38,grain:'timber-photo'} as const,shown=new Set<number>();
 for(const size of SIZES)for(const place of PLACES){
  const batch=new StaticBatch(),[x,y,z]=place,[w,h,d]=size,label=`${size.join('×')} at ${place.join()}`;batch.box('m',x,y,z,w,h,d,uv);
  const got=triangles(sole(batch));
  for(const t of triangles(reference(place,size,uv))){
   const mine=t.map(corner=>got.flat().find(o=>agree(corner,o,2))![2]);
   for(const k of [0,1,2])for(const c of [0,1]){
    const rule=t[k][2][c]-t[(k+1)%3][2][c],real=mine[k][c]-mine[(k+1)%3][c];
    assert.ok(Math.abs(rule)<1e-6?Math.abs(real)<1e-6:rule*real>0,label+': fibres follow the same edge as before');
   }
  }
  for(const face of Object.values(Object.groupBy(got,t=>t[0][1].join()))){
   const us=face!.flat().map(c=>c[2][0]),vs=face!.flat().map(c=>c[2][1]),low=Math.min(...vs),high=Math.max(...vs);
   assert.ok(Math.min(...us)>.03&&Math.max(...us)<.97,label+': clear of the sawn ends');
   assert.ok(seams.every(s=>s<low-.006||s>high+.006),`${label}: one board only, not ${low}–${high}`);shown.add(seams.findIndex(s=>s>high));
  }
 }
 assert.equal(shown.size,9,'all nine photographed boards take turns');
 const density=[.5,1,2,3].map(length=>{const batch=new StaticBatch();batch.box('m',0,1,0,.1,.12,length,uv,PX);return span(triangles(sole(batch)).flat().map(c=>c[2][0]))/length;});
 for(const d of density)assert.ok(Math.abs(d-density[0])<1e-4,'short pieces are cut from a board, not squeezed: '+density.join());
});

void test('a masked box shows exactly the faces its mask names and leaves their look alone',()=>{
 const sides=new Map([['1,0,0',PX],['-1,0,0',NX],['0,1,0',PY],['0,-1,0',NY],['0,0,1',PZ],['0,0,-1',NZ]]);
 const masked=(grain:'timber'|'timber-photo',mask:number)=>{const batch=new StaticBatch();batch.box('m',1.5,2,-3,.9,.2,.3,{scale:.38,grain},mask);return batch.build();};
 for(const grain of ['timber','timber-photo'] as const){
  const whole=triangles(grain==='timber'?reference([1.5,2,-3],[.9,.2,.3],{scale:.38,grain}):masked(grain,ALL)[0].geometry);
  for(let mask=1;mask<=ALL;mask++)sameSurface(triangles(masked(grain,mask)[0].geometry),whole.filter(t=>sides.get(t[0][1].join())!&mask),`${grain} mask ${mask}`);
 }
 assert.deepEqual(masked('timber',0),[],'a box without faces makes no mesh');
});

void test('a crowded town loses nothing: every piece looks as it does alone, and ranges fill each index buffer once within the bounds of their region',()=>{
 const random=seededRandom(5),between=(a:number,b:number)=>a+random()*(b-a),batch=new StaticBatch(),want=new Map<string,string[]>(),drawn=new Map<string,string[]>();
 const signatures=(g:THREE.BufferGeometry)=>triangles(g).map(t=>{const c=t.map(corner=>corner.join(' ')),first=c.indexOf([...c].sort()[0]);return [0,1,2].map(k=>c[(first+k)%3]).join(' / ');});
 for(let i=0;i<1500;i++){
  // Every other piece squeezes into one tile, whose buffers have to grow again and again.
  const material=['wood','plaster','glass'][i%3],low=i%2?0:-24,high=i%2?12:24,x=between(low,high),y=between(0,12),z=between(low,high),w=i%50?between(.1,3):12.5,h=between(.1,3),d=between(.1,3),faces=1+Math.floor(random()*ALL),uv=i%4?{scale:.38,grain:'timber-photo'} as const:null;
  const curved=i%7?undefined:(i%2?new THREE.IcosahedronGeometry(h):new THREE.CylinderGeometry(h,h,d,5)).translate(x,y,z);
  const write=(to:StaticBatch)=>{if(curved)to.geometry(material,curved);else to.box(material,x,y,z,w,h,d,uv,faces);return to;};
  write(batch);want.set(material,[...want.get(material)??[],...signatures(sole(write(new StaticBatch())))]);
 }
 const built=batch.build(material=>material==='glass');assert.equal(built.filter(b=>b.material!=='glass').length,2,'one mesh per material');assert.equal(batch.build().length,0,'the raw arrays are let go once the meshes exist');
 for(const {material,geometry,ranges} of built){
  const index=geometry.index!,p=geometry.getAttribute('position');let next=0;
  if(material==='glass')assert.equal(ranges.length,1,'a split material has a mesh of its own in every region');
  assert.equal(new Set(ranges.map(r=>r.region)).size,ranges.length,'one range draws all of a region');
  for(const {region,start,count} of ranges.toSorted((a,b)=>a.start-b.start)){
   assert.equal(start,next,'ranges neither overlap nor leave a gap');assert.ok(count>0&&count%3===0);next+=count;
   const {min,max}=batch.regions[region];
   for(let i=start;i<next;i++)for(const c of [0,1,2]){const at=p.getComponent(index.getX(i),c);assert.ok(at>=min[c]-1e-5&&at<=max[c]+1e-5,`${material} region ${region} leaves its bounds: ${at} is outside ${min[c]}–${max[c]}`);}
  }
  assert.equal(next,index.count,'ranges cover the whole index');
  for(const row of Object.values(Object.groupBy(ranges,({region})=>{const r=batch.regions[region];return [r.wide,r.level,r.tall,r.tileZ].join();}))){
   const run=row!.toSorted((a,b)=>batch.regions[a.region].tileX-batch.regions[b.region].tileX);assert.ok(run.every((r,i)=>!i||run[i-1].start+run[i-1].count===r.start),'a row of tiles in view is one draw');
  }
  drawn.set(material,[...drawn.get(material)??[],...signatures(geometry)]);
 }
 for(const [material,list] of want){
  const a=list.sort(),b=drawn.get(material)!.sort(),at=a.findIndex((s,i)=>s!==b[i]);
  assert.equal(b[at],a[at],material+' keeps every triangle');assert.equal(b.length,a.length);
 }
});

void test('a piece is filed under the storey and ground tile it stands on, and only spans wider than two cells are never hidden',()=>{
 const region=(x:number,y:number,z:number,w:number,h:number,d:number)=>{const batch=new StaticBatch();batch.box('m',x,y,z,w,h,d,null);assert.equal(batch.regions.length,1);return {...batch.regions[0],tile:batch.tile};};
 for(const x of [-48.5,-12.01,-12,-.5,0,11.99,12,40])for(const z of [-36.25,-.01,0,23]){
  const r=region(x,1,z,8,2,8),label=`tile of ${x},${z}`;assert.equal(r.wide,false);
  assert.ok(r.tileX*r.tile<=x&&x<(r.tileX+1)*r.tile,label);assert.ok(r.tileZ*r.tile<=z&&z<(r.tileZ+1)*r.tile,label);
 }
 for(const [w,h,d,wide] of [[8.5,1,1,true],[1,1,8.5,true],[1,20,1,false]] as const)assert.equal(region(3,1,3,w,h,d).wide,wide);
 for(const [y,h,level,tall] of [[1.5,3,0,false],[3,6,0,true],[6.2,2.8,1,true],[11,2.8,2,true]] as const){const r=region(0,y,0,1,h,1);assert.deepEqual([r.level,r.tall],[level,tall],`${h} m around ${y} m`);}
 const batch=new StaticBatch();for(const [y,h,w] of [[1,2,1],[3,6,1],[6.2,2.8,1],[1,2,9]])batch.box('m',1,y,1,w,h,1,null);
 assert.equal(batch.regions.length,4,'hiding one storey or wall never takes another with it');
 // Many tiles in one batch, among them 1|11 and 11|1: none may ever be drawn or hidden with another.
 const town=new StaticBatch(16);for(let x=-12;x<13;x++)for(let z=-12;z<13;z++)town.box('m',x*16+8,1,z*16+8,8,2,8,null);
 assert.equal(town.regions.length,625,'one region a tile');for(const {tileX,tileZ,min,max} of town.regions)assert.deepEqual([...min,...max],[tileX*16+4,0,tileZ*16+4,tileX*16+12,2,tileZ*16+12]);
 assert.equal(batch.tile%4,0,'a tile holds whole cells of 4 m: sightlines count them');
 const stage=new StaticBatch();stage.placing=(low,high)=>({level:low<20?0:2,tall:high>3.4});for(const y of [2,22])stage.box('m',1,y,1,1,3,1,null);
 assert.deepEqual(stage.regions.map(r=>[r.level,r.tall]),[[0,true],[2,true]],'a stage may set its own storeys');
});

void test('the last board of a huge floor survives: indices widen to 32 bits before 16 run out',()=>{
 for(const boards of [16383,16384]){
  // Tiles of 48 m hold up to 2304 boards each, so their buffers outgrow themselves again and again.
  const batch=new StaticBatch(48),seen=new Uint8Array(boards);
  for(let i=0;i<boards;i++){const x=i%128,z=Math.floor(i/128);batch.board('m',1,1,0,[x,z],[x+1,z+1],[x,z,x+1,z+1],()=>[0,0]);}
  const g=sole(batch),{array}=g.index!,p=g.getAttribute('position');
  // WebGL 2 reads 65535 in a 16-bit index as "start a new strip" and drops the triangle.
  assert.equal(array instanceof Uint32Array,boards>16383,boards+' boards');
  for(let i=0;i<array.length;i+=3){
   const [a,b,c]=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,array[i+k])),x=Math.floor((a.x+b.x+c.x)/3),z=Math.floor((a.z+b.z+c.z)/3);
   assert.equal(b.sub(a).cross(c.sub(a)).length(),1);assert.ok(Math.abs(a.x-x-.5)===.5&&Math.abs(a.z-z-.5)===.5);seen[z*128+x]++;
  }
  assert.ok(seen.every(n=>n===2),'both halves of every board are drawn');
 }
});

void test('any other geometry is copied with its triangles, normals, UVs and vertex colours, indexed or not',()=>{
 const random=seededRandom(3),tint=(g:THREE.BufferGeometry)=>g.setAttribute('color',new THREE.Uint8BufferAttribute(Array.from({length:g.getAttribute('position').count*3},()=>random()*256),3,true));
 const crate=new THREE.BoxGeometry(.5,.5,.5).translate(5,1,-2),distant=crate.clone().translate(30,0,0),pipe=tint(new THREE.CylinderGeometry(.3,.2,1.5,7).translate(3,1,-2)),rock=tint(new THREE.IcosahedronGeometry(.8,1).translate(4,1,-2)),shard=new THREE.BufferGeometry();
 // One piece that no single growth step has room for, and one that has corners but neither normals nor UVs.
 const boulder=new THREE.SphereGeometry(.9,24,20).translate(-20,1,-2),bare=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([6,0,-2,7,0,-2,6,1,-2],3));
 const buffer=new THREE.InterleavedBuffer(new Float32Array([1,0,-2,.1,.2,0,0,1,2,0,-2,.9,.2,0,0,1,1,3,-2,.1,.8,0,0,1]),8);
 for(const [part,size,offset] of [['position',3,0],['uv',2,3],['normal',3,5]] as const)shard.setAttribute(part,new THREE.InterleavedBufferAttribute(buffer,size,offset));
 assert.ok(crate.index&&pipe.index&&!rock.index&&!shard.index);
 const pieces=[crate,distant,shard,boulder,bare,pipe,rock],batch=new StaticBatch();for(const g of pieces)batch.geometry('m',g);
 const copies=triangles(sole(batch));sameSurface(copies,pieces.flatMap(triangles),'copies');
 assert.ok(copies.flat().every(corner=>corner[5][0]===PLAIN),'no straight edge is drawn across a curved piece');
 // One template, moved between two calls, leaves two copies that are filed where each of them stands.
 const stamped=new StaticBatch(),post=new THREE.BoxGeometry(.2,1,.2).translate(1,.5,1),first=triangles(post);stamped.geometry('m',post);post.translate(24,0,0);stamped.geometry('m',post);
 assert.deepEqual(stamped.regions.map(r=>r.tileX),[0,2]);sameSurface(triangles(sole(stamped)),[...first,...triangles(post)],'stamps');
});

void test('a board faces the side it was laid for in all six directions and fills exactly its rectangle',()=>{
 const material=new THREE.MeshBasicMaterial(),ray=new THREE.Raycaster();
 for(const axis of [0,1,2] as const)for(const sign of [1,-1] as const){
  const batch=new StaticBatch(),[a,c]=[0,1,2].filter(i=>i!==axis),label=(sign>0?'+':'-')+'xyz'[axis];
  batch.board('m',axis,sign,-3.5,[-1.25,2],[.5,2.75],[-1.25,2,.5,2.75],(u,v)=>[u*.25+.4,v*.3]);
  const mesh=new THREE.Mesh(sole(batch),material),look=(u:number,v:number,side:number)=>{
   ray.set(new THREE.Vector3().setComponent(axis,-3.5+side).setComponent(a,u).setComponent(c,v),new THREE.Vector3().setComponent(axis,-side));return ray.intersectObject(mesh);
  };
  for(const [u,v] of [[-1.249,2.001],[.499,2.001],[-1.249,2.749],[.499,2.749],[-.6,2.6]]){
   const hits=look(u,v,sign);assert.equal(hits.length,1,label+' is seen from its side');assert.equal(look(u,v,-sign).length,0,label+' is not seen from behind');
   assert.ok(Math.abs(hits[0].uv!.x-u*.25-.4)<1e-5&&Math.abs(hits[0].uv!.y-v*.3)<1e-5,label+' shows its own picture');
  }
  for(const [u,v] of [[-1.251,2.4],[.501,2.4],[-.6,1.999],[-.6,2.751]])assert.equal(look(u,v,sign).length,0,label+' ends at its edges');
  for(const [,normal] of triangles(mesh.geometry).flat())assert.equal(normal[axis],sign,label+' is lit from its side');
  const [{min,max}]=batch.regions;assert.deepEqual([min[axis],min[a],min[c],max[axis],max[a],max[c]],[-3.5,-1.25,2,-3.5,.5,2.75],label+' is found where it lies');
 }
 material.dispose();
});

void test('edges are drawn along real outlines: never where a cell ends, a scene tile cuts a board or a lath is too thin',()=>{
 const corners=(draw:(batch:StaticBatch)=>void)=>{
  const batch=new StaticBatch();draw(batch);const g=sole(batch),e=g.getAttribute('aEdge'),b=g.getAttribute('aBox'),p=g.getAttribute('position'),n=g.getAttribute('normal');
  return Array.from({length:p.count},(_,i)=>{const across=[0,1,2].filter(axis=>!n.getComponent(i,axis));return {across,at:across.map(axis=>p.getComponent(i,axis)),
   /** Metres from the middle of the piece, and to its nearest outline, along both axes of the face. */from:[0,1].map(k=>e.getComponent(i,k)*EDGE_SPAN),gap:[0,1].map(k=>(e.getComponent(i,k+2)-Math.abs(e.getComponent(i,k)))*EDGE_SPAN),style:Math.round(b.getX(i)*255),faces:Math.round(b.getY(i)*255),tone:b.getZ(i)};});
 };
 // The shader leans light towards the side of the middle a pixel lies on: a mirrored outline would turn every edge into a groove.
 const sided=(from:number[],at:number[],middle:number[],label:string)=>from.forEach((v,k)=>assert.ok(Math.abs(v-at[k]+middle[k])<.0005,`${label}: ${at[k]} m is ${v} m from the middle ${middle[k]}`));
 for(const size of [[3.7,.1,.16],[4,.28,4],[1,.015,.5],[4,3,.2]])for(const wanted of [undefined,JOINT])for(const {across,at,from,gap,style,faces} of corners(b=>b.box('m',-6,1,10,size[0],size[1],size[2],null,ALL,wanted))){
  const sides=across.map(axis=>size[axis]);assert.ok(!across.includes(faces)&&faces<3);assert.equal(style,Math.min(...sides)<.02?PLAIN:wanted??ARRIS,size.join('×'));
  sided(from,at,across.map(axis=>[-6,1,10][axis]),size.join('×'));
  gap.forEach((g,k)=>assert.ok(sides[k]===4?g>1:Math.abs(g)<.0005,`${size.join('×')}: a ${sides[k]} m side ends ${g} m from its outline`));
 }
 // A board from 1.5 to 3.5 m, cut at 2 m by the border of a cell.
 for(const {at,from,gap,style,faces} of corners(b=>b.board('m',1,1,0,[.25,2],[.5,3.5],[.25,1.5,.5,3.5],()=>[0,0]))){
  assert.equal(style,JOINT);assert.equal(faces,1);sided(from,at,[.375,2.5],'a cut board');assert.ok(Math.abs(gap[0])<.0005&&Math.abs(gap[1]-(at[1]===2?.5:0))<.0005,'the cut is no joint: '+gap.join());
 }
 const tones=Array.from({length:40},(_,i)=>new Set(corners(b=>b.box('m',i*.32,1,-2,.3,2,.05,null)).map(c=>c.tone)));
 assert.ok(tones.every(t=>t.size===1),'one piece has one tone');assert.ok(new Set(tones.flatMap(t=>[...t])).size>30,'a row of posts is not one printed sheet');
});

void test('pieces without colours stay white beside coloured ones, however many follow and in whichever order',()=>{
 const tinted=(x:number)=>{const g=new THREE.BoxGeometry(.1,.1,.1).translate(x,1,.5);g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:72},()=>.5),3));return g;};
 for(const at of [0,20,39]){
  const batch=new StaticBatch();for(let i=0;i<40;i++)if(i===at)batch.geometry('m',tinted(.5));else batch.box('m',i*.1,1,.5,.1,.1,.1,null);batch.board('m',1,1,0,[0,0],[1,1],[0,0,1,1],()=>[0,0]);
  const {array}=sole(batch).getAttribute('color');assert.deepEqual([...new Set(array)].toSorted((a,b)=>a-b),[.5,1]);assert.equal(array.filter(v=>v===.5).length,72);
 }
});

void test('on rising ground every corner is lifted by the ground below it, pictures and storeys stay as they were, and bounds hold it all',()=>{
 const draw=(b:StaticBatch)=>{b.box('m',6,1.5,-3,3.7,.2,.3,{scale:.38,grain:'timber-photo'});b.board('m',1,1,0,[4,-4],[8,0],[4,-4,8,0],(x,z)=>[x,z]);b.geometry('m',new THREE.CylinderGeometry(.3,.2,1.5,7).translate(5,1,-2));};
 const flat=new StaticBatch(),hill=new StaticBatch(),ground=(x:number,z:number)=>9+.3*x-.2*z;hill.lift=ground;hill.tilt=[.3,-.2];draw(flat);draw(hill);
 assert.deepEqual(hill.regions.map(({level,tall,tileX,tileZ})=>[level,tall,tileX,tileZ]),flat.regions.map(({level,tall,tileX,tileZ})=>[level,tall,tileX,tileZ]),'a corridor on a hill is a corridor of the ground storey');
 const [{min,max}]=hill.regions,a=sole(flat),b=sole(hill);for(const name of ['uv','aEdge','aBox'])assert.deepEqual(b.getAttribute(name).array,a.getAttribute(name).array);
 const [p,q]=[a,b].map(g=>g.getAttribute('position')),[n,m]=[a,b].map(g=>g.getAttribute('normal')),up=new THREE.Vector3(-.3,1,.2).normalize();
 for(let i=0;i<p.count;i++){
  assert.ok(Math.abs(q.getY(i)-p.getY(i)-ground(p.getX(i),p.getZ(i)))<1e-4);for(const c of [0,1,2])assert.ok(q.getComponent(i,c)>=min[c]-1e-4&&q.getComponent(i,c)<=max[c]+1e-4);
  const before=new THREE.Vector3().fromBufferAttribute(n,i),after=new THREE.Vector3().fromBufferAttribute(m,i);assert.ok(Math.abs(after.length()-1)<.02);
  if(before.y>.99)assert.ok(after.distanceTo(up)<.02,'what looked up looks along the slope');if(Math.abs(before.y)<.001)assert.ok(after.distanceTo(before)<.001,'walls stay upright');
 }
});

void test('dressing of gardens and what lies in a river bed are filed apart from the houses',()=>{
 const batch=new StaticBatch();batch.box('m',1,1,1,1,2,1,null);batch.box('m',1,-2,1,1,1,1,null);batch.placing=()=>({level:0,tall:false,garden:true});batch.box('m',1,1,1,1,2,1,null);batch.box('m',1,-2,1,1,1,1,null);
 assert.deepEqual(batch.regions.map(r=>[r.garden,r.tall]),[[false,false],[false,true],[true,false]],'a bed below the walls shows under them, a garden bed goes with its garden');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {StaticField} from '../app/static-field.ts';
import {StaticBatch,type Range,type Region} from '../app/static-batch.ts';
import {Sightlines} from '../app/sightlines.ts';
import {createSight} from '../app/world-sight.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {upperDoors} from '../app/annex.ts';
import {SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import {FloorMirror,floorMirrorUniforms} from '../app/floor-mirror.ts';
import {seededRandom} from '../app/seeded-random.ts';

const FOG=110,TILE=12,TRIANGLES=4,INDEX_TYPE:Record<number,number>={2:5123,4:5125};
type Sent={start:number;count:number};
/** A graphics card that writes down which indices it is sent. Meshes reach it as they do in three's renderer: unless they
 * may be culled and stand wholly beside the frame, there is a hook, the draw range of the geometry, and a hook. */
function card(multi=true){
 let index=new THREE.BufferAttribute(new Uint16Array(0),1),sent:Sent[]=[],calls=0;const viewer=new THREE.PerspectiveCamera(),scene=new THREE.Scene(),info={render:{triangles:0}},frustum=new THREE.Frustum(),whole=new THREE.Matrix4();
 const take=(mode:number,count:number,type:number,offset:number)=>{const bytes=index.array.BYTES_PER_ELEMENT;assert.deepEqual([mode,type,offset%bytes,count%3],[TRIANGLES,INDEX_TYPE[bytes],0,0]);assert.ok(count>=0&&offset/bytes+count<=index.count);if(count)sent.push({start:offset/bytes,count});};
 const gl={drawElements(mode:number,count:number,type:number,offset:number){calls++;take(mode,count,type,offset);}};
 const many={multiDrawElementsWEBGL(mode:number,counts:Int32Array,countsAt:number,type:number,offsets:Int32Array,offsetsAt:number,draws:number){calls++;for(let i=0;i<draws;i++)take(mode,counts[countsAt+i],type,offsets[offsetsAt+i]);}};
 const renderer={info,getContext:()=>gl,extensions:{has:(name:string)=>multi&&name==='WEBGL_multi_draw',get:(name:string)=>multi&&name==='WEBGL_multi_draw'?many:null}} as unknown as THREE.WebGLRenderer;
 const submit=(mesh:THREE.Mesh,camera:THREE.Camera,shadow:boolean)=>{
  const {geometry}=mesh,rest=[geometry,mesh.material as THREE.Material,null as unknown as THREE.Group] as const,before=info.render.triangles;index=geometry.index!;sent=[];calls=0;
  if(mesh.frustumCulled&&!frustum.setFromProjectionMatrix(whole.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsObject(mesh))return sent;
  if(shadow)mesh.onBeforeShadow(renderer,mesh as never,viewer,camera,...rest);else mesh.onBeforeRender(renderer,scene,camera,...rest);
  const {start,count}=geometry.drawRange,n=Math.min(start+count,index.count)-start,bytes=index.array.BYTES_PER_ELEMENT;gl.drawElements(TRIANGLES,n,INDEX_TYPE[bytes],start*bytes);info.render.triangles+=n/3;
  if(shadow)mesh.onAfterShadow(renderer,mesh as never,viewer,camera,...rest);else mesh.onAfterRender(renderer,scene,camera,...rest);
  assert.deepEqual(geometry.drawRange,{start:0,count:Infinity});assert.equal(info.render.triangles-before,sent.reduce((n,r)=>n+r.count,0)/3,'the frame counter knows every triangle');
  assert.ok(sent.every((r,i)=>!i||sent[i-1].start+sent[i-1].count!==r.start),'ranges that touch go out as one');assert.ok(calls<=(multi?2:Math.max(1,sent.length)));return sent;
 };
 return {picture:(mesh:THREE.Mesh,camera:THREE.Camera)=>submit(mesh,camera,false),shadow:(mesh:THREE.Mesh,camera:THREE.Camera)=>submit(mesh,camera,true)};
}

type Piece={box:THREE.Box3;corners:THREE.Vector3[];cells:number[];wide:boolean};
type Part={mesh:THREE.Mesh;ranges:readonly (Range&{corners?:THREE.Vector3[]})[];pieces:Piece[]};
const cellKey=(storey:number,x:number,z:number)=>(storey*1000+x+500)*1000+z+500,storeyOf=(y:number)=>y>9?2:y>4?1:0;
const cornersOf=({min,max}:{min:THREE.Vector3;max:THREE.Vector3})=>[0,1,2,3,4,5,6,7].map(i=>new THREE.Vector3(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z));
const gap=({min,max}:{min:Spot;max:Spot},x:number,z:number)=>Math.hypot(Math.max(min.x-x,0,x-max.x),Math.max(min.z-z,0,z-max.z));
type Spot={x:number;z:number};
const ground=({min,max}:Region)=>({min:{x:min[0],z:min[2]},max:{x:max[0],z:max[2]}});
/** Meshes of a batch of boxes, and every box as the vertices describe it, whatever the batch filed it under. */
function assemble(batch:StaticBatch,reach:(material:string)=>number=()=>FOG){
 const field=new StaticField(batch.regions),parts=batch.build().map(({material,geometry,ranges}):Part=>{
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial()),p=geometry.getAttribute('position');mesh.name=material;field.add(mesh,ranges,()=>reach(material));
  // Measure each clipped range from the indices sent to the card, independently of the batch's bounds.
  const measured=ranges.map(r=>{
   if(!r.clip)return r;
   const box=new THREE.Box3(),v=new THREE.Vector3();
   for(let i=r.start;i<r.start+r.count;i++)box.expandByPoint(v.fromBufferAttribute(p,geometry.index!.getX(i)));
   return {...r,corners:cornersOf(box.expandByScalar(.005))};
  });
  return {mesh,ranges:measured,pieces:Array.from({length:p.count/24},(_,i)=>{
   const box=new THREE.Box3();for(let v=i*24;v<i*24+24;v++)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,v));const {min,max}=box,cells:number[]=[];
   for(let x=Math.round((min.x+.01)/4);x<=Math.round((max.x-.01)/4);x++)for(let z=Math.round((min.z+.01)/4);z<=Math.round((max.z-.01)/4);z++)cells.push(cellKey(storeyOf(min.y),x,z));
   return {box,corners:cornersOf(box),cells,wide:max.x-min.x>8.1||max.z-min.z>8.1};
  })};
 });
 return {field,parts,regions:batch.regions};
}
/** A real stage of plain boxes: a floor for every cell, a panel for every wall, both upper storeys, some great roofs and one altar. */
const world=(()=>{
 const layout=createSectorLayout(1,'shrine'),doors=new Doors([...layout.doors,...upperDoors]),sight=createSight('shrine',layout,doors.states)!,batch=new StaticBatch(TILE);
 batch.placing=(_,high)=>({level:0,tall:high>4.5});
 for(const c of layout.cells)batch.box('floor',c.x*4,-.05,c.z*4,4,.1,4,null);
 for(const w of layout.walls)batch.box('wall',w.x,w.h/2,w.z,w.alongX?4:.2,w.h,w.alongX?.2:4,null);
 for(let x=-100;x<=100;x+=40)for(let z=-100;z<=180;z+=40)batch.box('roof',x,15,z,18,.3,12,null);
 batch.box('altar',layout.cells[0].x*4,.5,layout.cells[0].z*4,1,1,1,null);
 batch.placing=low=>({level:low<9?1:2,tall:true});
 for(const [deck,y] of [[SECOND_DECK,4.8],[THIRD_DECK,9.6]] as const){for(const c of deck.cells)batch.box('deck',c.x*4,y-.05,c.z*4,4,.1,4,null);for(const w of deck.walls)batch.box('screen',(w.minX+w.maxX)/2,y+1.4,(w.minZ+w.maxZ)/2,w.maxX-w.minX,2.8,w.maxZ-w.minZ,null);}
 return {layout,doors,sight,...assemble(batch)};
})();
const camera=(x:number,y:number,z:number,yaw:number,pitch:number,fov=70,far=180)=>{const c=new THREE.PerspectiveCamera(fov,16/9,.08,far);c.rotation.order='YXZ';c.rotation.set(pitch,yaw,0);c.position.set(x,y,z);c.updateMatrixWorld();return c;};
/** Clip coordinates: a point is in the frame while x, y and z lie between −w and w. */
const lens=(c:THREE.Camera)=>{const m=new THREE.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);return (p:THREE.Vector3)=>new THREE.Vector4(p.x,p.y,p.z,1).applyMatrix4(m);};
const inFrame=({x,y,z,w}:THREE.Vector4)=>Math.abs(x)<w&&Math.abs(y)<w&&Math.abs(z)<w;
const beside=(points:THREE.Vector4[])=>(['x','y','z'] as const).some(a=>points.every(p=>p[a]>p.w)||points.every(p=>p[a]<-p.w));
/** How many of the twelve triangles of each box arrived. */
const arrived=({mesh,pieces}:Part,sent:readonly Sent[])=>{const n=new Uint8Array(pieces.length),index=mesh.geometry.index!;for(const {start,count} of sent)for(let i=start;i<start+count;i+=3)n[Math.floor(index.getX(i)/24)]++;return n;};
/** Every wanted box in the frame has arrived once. Both its tile and its material's range must meet the frame. */
function judge(regions:readonly Region[],part:Part,sent:readonly Sent[],eye:THREE.Camera,wanted:(p:Piece)=>boolean,kept:(r:Region)=>boolean,where:string){
 const n=arrived(part,sent),at=lens(eye),index=part.mesh.geometry.index!;let total=0;
 part.pieces.forEach((p,i)=>{if(wanted(p)&&p.corners.some(c=>inFrame(at(c))))assert.equal(n[i],12,`a ${part.mesh.name} at ${p.box.min.toArray()} is missing${where}`);});
 for(const {region,start,count,corners} of part.ranges){
  const r=regions[region],drawn=kept(r)&&!beside(cornersOf({min:new THREE.Vector3(...r.min),max:new THREE.Vector3(...r.max)}).map(at))&&(!corners||!beside(corners.map(at)));if(drawn)total++;
  for(let i=start;i<start+count;i+=36)assert.equal(n[Math.floor(index.getX(i)/24)],drawn?12:0,`${part.mesh.name} tile ${r.tileX},${r.tileZ} level ${r.level}${where}`);
 }
 return total;
}
const {parts,regions,field,sight}=world,random=seededRandom(8),pick=<T>(list:readonly T[])=>list[Math.floor(random()*list.length)];
/** The visitor goes to a random spot of a storey; returns what stands in view there, and which tiles may be drawn for it. */
function visit(storey:number){
 const cell=pick([world.layout.cells,SECOND_DECK.cells,THIRD_DECK.cells][storey]),x=cell.x*4+random()*3.9-1.95,z=cell.z*4+random()*3.9-1.95,seen=new Set<number>(),spots:[number,number,number][]=[];
 sight.look(x,z,storey);field.look(sight,TILE,x,z,FOG);sight.each((_,s,cx,cz)=>{seen.add(cellKey(s,cx,cz));spots.push([s,cx*4,cz*4]);});
 const wanted=(p:Piece)=>(p.wide||p.box.max.y>4.5&&sight.openAir||p.cells.some(c=>seen.has(c)))&&gap(p.box,x,z)<FOG;
 // A tile is kept while it touches a visible cell or one of the eight around it.
 const kept=(r:Region)=>gap(ground(r),x,z)<FOG&&(r.wide||r.tall&&sight.openAir||spots.some(([s,cx,cz])=>s===r.level&&Math.abs(cx-r.tileX*TILE-TILE/2)<=10&&Math.abs(cz-r.tileZ*TILE-TILE/2)<=10));
 return {x,y:storey*4.8+1.68,z,wanted,kept,where:` from ${x},${z} on storey ${storey}`};
}

test('the picture holds every wall and floor in view exactly once, near ones first, and no tile that is hidden, beside the frame or lost in the fog',()=>{
 const cards=[card(true),card(false)];let drawn=0,all=0;assert.deepEqual(new Set(parts.map(p=>p.mesh.geometry.index!.array.BYTES_PER_ELEMENT)),new Set([2,4]),'short and long indices');
 for(let k=0;k<80;k++){
  if(k===40)for(const d of world.doors.states)if(random()<.3)d.progress=1;
  const {x,y,z,wanted,kept,where}=visit(k%4?0:1+k/4%2),eye=camera(x,y,z,random()*7,random()*1.4-.7),reach=k%2?FOG:36;
  // Glass, water and leaves have a mesh for every tile, which is shown or hidden as a whole.
  regions.forEach((r,i)=>assert.equal(field.visible(i,reach),kept(r)&&gap(ground(r),x,z)<reach,`tile ${r.tileX},${r.tileZ} level ${r.level}, ${reach} m`+where));
  for(const part of parts){
   const sent=cards[k%2].picture(part.mesh,eye),far=sent.map(s=>gap(ground(regions[part.ranges.find(r=>r.start===s.start)!.region]),x,z));
   drawn+=judge(regions,part,sent,eye,wanted,kept,where);all+=part.ranges.length;assert.ok(far.every((d,i)=>!i||d>=far[i-1]-1e-3),'what is near hides the rest early: '+far.join());
  }
 }
 assert.ok(drawn>2500&&drawn<all*.05,`${drawn} of ${all}`);
});

test('a lamp throws the shadow of everything in its cone, even of walls the visitor cannot see, and the flashlight only of what he can',()=>{
 const {shadow}=card();let unseen=0;
 for(let k=0;k<60;k++){
  const {x,y,z,wanted,kept,where}=visit(k%4?0:1+k/4%2),lamp=camera(x+random()*24-12,y+.9,z+random()*24-12,random()*7,-random()*1.57,110,14),torch=camera(x+.2,y-.2,z,random()*7,random()-.5,50,60),{position}=lamp;field.sighted.add(torch);
  for(const part of parts){
   const lit=shadow(part.mesh,lamp);judge(regions,part,lit,lamp,p=>gap(p.box,position.x,position.z)<20,()=>true,' in the light of a lamp'+where);arrived(part,lit).forEach((n,i)=>{if(n&&!wanted(part.pieces[i]))unseen++;});
   judge(regions,part,shadow(part.mesh,torch),torch,wanted,kept,' in the flashlight'+where);
  }
 }
 assert.ok(unseen>1000,String(unseen));
});

test('a wet floor shows everything in view that stands upside down in the frame, on every storey',()=>{
 const {picture}=card(),mirror=new FloorMirror(floorMirrorUniforms()),scene=new THREE.Scene();let mirrored=0;
 for(let k=0;k<60;k++){
  const storey=k%4?0:1+k/4%2,level=storey*4.8,{x,y,z,wanted,kept,where}=visit(storey),eye=camera(x,y,z,random()*7,.3-random()),at=lens(eye);
  const render=()=>{for(const part of parts){
   const sent=picture(part.mesh,mirror.camera),n=arrived(part,sent);judge(regions,part,sent,mirror.camera,()=>false,kept,where);
   part.pieces.forEach((p,i)=>{if(wanted(p)&&p.corners.some(c=>c.y>level+.05&&inFrame(at(new THREE.Vector3(c.x,2*level-c.y,c.z))))){mirrored++;assert.equal(n[i],12,`the reflection of a ${part.mesh.name} at ${p.box.min.toArray()} is missing${where}`);}});
  }};
  mirror.render({autoClear:false,setRenderTarget(){},render} as unknown as THREE.WebGLRenderer,scene,eye,level,1,[]);
 }
 assert.ok(mirrored>2000,String(mirrored));mirror.dispose();
});

test('every pass gets its own tiles, whatever went before: another camera, a turn of the head, a zoom or a door that has moved since',()=>{
 // Nine rooms in a row, off the diagonal of the map, and a door between each two.
 const cells=Array.from({length:9*6*3},(_,i)=>({x:Math.floor(i/3),z:15+i%3})),partitions=[1,2,3,4,5,6,7,8].map(i=>i*24-2),doors=partitions.map(x=>({spec:{x,z:64,alongX:false},progress:0})),batch=new StaticBatch(TILE);
 for(const c of cells)batch.box('floor',c.x*4,-.05,c.z*4,4,.1,4,null);for(const x of partitions)for(const z of [60,68])batch.box('wall',x,1.5,z,.2,3,4,null);
 const row=assemble(batch),grid=new Sightlines([{cells,walls:partitions.flatMap(x=>[60,68].map(z=>({x,z,alongX:false}))),doors,enclosed:true}]),{picture,shadow}=card();let revealed=0;
 for(const door of doors)for(const side of [-1,1]){
  const x=door.spec.x+side,z=64.3,yaw=side*Math.PI/2,eye=camera(x,1.68,z,yaw,0),zoom=camera(x,1.68,z,yaw,0,10),torch=camera(x,1.5,z,yaw,0,50,60),lamp=camera(x,2.6,z,0,-1.5,110,14),next=camera(x-24*side,2.6,z,0,-1.5,110,14),views:string[]=[];
  for(const progress of [0,.1,1,0]){
   door.progress=progress;if(grid.look(x,z)||!views.length)row.field.look(grid,TILE,x,z,FOG);
   // Neighbours differ in one thing only: the use of a camera, its place, its direction, its lens and, from the last to the first, the door.
   for(const [i,[send,through,turn]] of ([[picture,eye,0],[shadow,eye,0],[shadow,torch,0],[shadow,lamp,0],[shadow,next,0],[picture,eye,2],[picture,eye,0],[picture,zoom,0],[picture,eye,0]] as const).entries()){
    through.rotation.y=yaw+turn;through.updateMatrixWorld();const alone=new StaticField(row.regions),twins=row.parts.map(({mesh,ranges})=>{const twin=new THREE.Mesh(mesh.geometry,mesh.material);alone.add(twin,ranges);return twin;});
    for(const f of [row.field,alone])f.sighted.add(torch);alone.look(grid,TILE,x,z,FOG);
    const got=row.parts.map(({mesh})=>send(mesh,through));assert.deepEqual(got,twins.map(mesh=>send(mesh,through)),`door at ${door.spec.x}, open by ${progress}`);if(!i)views.push(JSON.stringify(got));
   }
  }
  assert.equal(views[3],views[0],'shut again');if(views[1]!==views[0])revealed++;
 }
 assert.ok(revealed>10,'doors that open on something new: '+revealed);
});

void test('one visible tile keeps only the materials in each camera’s frame, with room for moving leaves',()=>{
 const batch=new StaticBatch(TILE);
 // Looking towards -z, the far plane is at z=3. The edge falls just 3 mm beyond it.
 for(const [name,z] of [['near',4],['rear',8],['far',1],['edge',2.747],['foliage',10]] as const)batch.box(name,6,1,z,.5,.5,.5,null);
 const {field,parts}=assemble(batch),{picture,shadow}=card(),eye=camera(6,1,6,0,0,70,3),lamp=camera(6,1,6,Math.PI,0,70,3);
 assert.equal(field.regions.length,1);field.look(null,TILE,6,6,FOG);
 const drawn=(send:typeof picture,view:THREE.Camera)=>parts.filter(p=>send(p.mesh,view).length).map(p=>p.mesh.name).sort();
 assert.deepEqual(drawn(picture,eye),['edge','foliage','near']);
 assert.deepEqual(drawn(shadow,lamp),['foliage','rear']);
 assert.equal(parts.find(p=>p.mesh.name==='foliage')!.ranges[0].clip,undefined);
});

test('the tiles for a camera are picked once, not again for every material',()=>{
 const {picture}=card(),{x,y,z}=visit(0),{intersectsBox}=THREE.Frustum.prototype;let looked=0;THREE.Frustum.prototype.intersectsBox=function(box){looked++;return intersectsBox.call(this,box);};
 try{for(const yaw of [0,1,2]){const eye=camera(x,y,z,yaw,0),before=looked;picture(parts[0].mesh,eye);const once=looked;assert.ok(once>before);for(const part of parts)picture(part.mesh,eye);assert.equal(looked,once);}}
 finally{THREE.Frustum.prototype.intersectsBox=intersectsBox;}
});

test('a row of tiles that leads away from the visitor goes out as one range, wherever in the row he stands',()=>{
 const batch=new StaticBatch(TILE);for(let x=2;x<240;x+=4)batch.box('floor',x,-.05,2,4,.1,4,null);
 const {field,parts:[row]}=assemble(batch),{picture}=card(),tile=3*36;
 // Until he has looked around for the first time nothing is hidden, up to the end of the picture 180 m away.
 assert.deepEqual(picture(row.mesh,camera(1,1.68,2,-Math.PI/2,0)),[{start:0,count:16*tile}]);
 for(const x of [1,49,121]){field.look(null,TILE,x,2,FOG);assert.deepEqual(picture(row.mesh,camera(x,1.68,2,-Math.PI/2,0)),[{start:Math.floor(x/TILE)*tile,count:Math.ceil((FOG+x%TILE)/TILE)*tile}]);}
});

test('each material ends where its own haze does, at once when that changes, but a lamp near a far wall still finds it',()=>{
 let haze=40;const batch=new StaticBatch(TILE);for(let x=2;x<240;x+=4)for(const material of ['grass','stone'])batch.box(material,x,1,2,1,2,1,null);
 const {field,parts}=assemble(batch,material=>material==='grass'?haze:FOG),{picture,shadow}=card(),eye=camera(0,1.68,2,-Math.PI/2,0),lamp=camera(200,2.6,2,-Math.PI/2,0),torch=camera(0,1.5,2,-Math.PI/2,0);field.sighted.add(torch);field.look(null,TILE,0,2,FOG);
 for(haze of [40,75,20,105])for(const part of parts){
  const end=part.mesh.name==='grass'?haze:FOG,far=arrived(part,shadow(part.mesh,lamp));part.pieces.forEach(({box},i)=>{if(box.min.x>202)assert.equal(far[i],12);});
  for(const sent of [picture(part.mesh,eye),shadow(part.mesh,torch)]){const n=arrived(part,sent);part.pieces.forEach(({box},i)=>{if(box.min.x<end)assert.equal(n[i],12,`${part.mesh.name} ${box.min.x} m away, haze at ${end} m`);if(box.min.x>end+TILE)assert.equal(n[i],0);});}
 }
});

test('the dress rehearsal hands every mesh to the card, hidden and far ones too, and leaves no trace even when it breaks off',()=>{
 const {picture,shadow}=card(),{x,y,z}=visit(2),eye=camera(x,y,z,1,1.5),lamp=camera(x,y,z,1,-1.5),scenery=()=>JSON.stringify(parts.map(p=>[picture(p.mesh,eye),shadow(p.mesh,lamp)])),scene=scenery();
 const shown=parts.map(p=>p.mesh.visible),calm=()=>{assert.deepEqual(parts.map(p=>p.mesh.visible),shown);assert.equal(scenery(),scene);};
 assert.ok(parts.some(p=>!picture(p.mesh,eye).length),'some material is out of the picture');
 const rehearse=(stop=Infinity)=>{const done=new Set<string>();field.rehearse(()=>{for(const {mesh} of parts){assert.ok(mesh.visible,mesh.name);for(const send of [picture,shadow]){if(done.size>=stop)throw new Error('context lost');assert.ok(send(mesh,eye).length,mesh.name);done.add(mesh.name);}}});return done.size;};
 assert.equal(rehearse(),parts.length);calm();assert.throws(()=>rehearse(2),/context lost/);calm();
 // Far beyond the edge of the world no material is bound at all, and the rehearsal still reaches each of them.
 field.look(null,TILE,1e4,1e4,FOG);assert.ok(parts.every(p=>!p.mesh.visible||p.ranges.some(r=>regions[r.region].wide)));assert.equal(rehearse(),parts.length);
});

test('the dressing of a garden goes with the garden and ends near by, and roofs show only to somebody who looks down on them',()=>{
 const batch=new StaticBatch(TILE);batch.placing=low=>({level:low>20?3:0,tall:false,garden:low<20});for(let x=2;x<120;x+=4)for(const y of [0,30])batch.box(y?'tiles':'moss',x,y+.5,2,1,1,1,null);
 const {field,parts}=assemble(batch),{picture,shadow}=card(),eye=camera(0,40,2,-Math.PI/2,-.5,110),lamp=camera(100,34,2,0,-1.5,110,60),row=Array.from({length:32},(_,x)=>({x,z:0})),sight=new Sightlines([{cells:row,walls:[],enclosed:true}]);
 const n=(name:string,camera:THREE.Camera,send=picture)=>{const part=parts.find(p=>p.mesh.name===name)!;return arrived(part,send(part.mesh,camera)).reduce((sum,k)=>sum+(k===12?1:0),0);};
 sight.look(0,0);field.look(sight,TILE,0,0,FOG);const moss=n('moss',eye);assert.ok(moss>=13&&moss<=16,moss+' pieces of moss within 56 m');assert.equal(n('tiles',eye),0);assert.equal(n('tiles',lamp,shadow),0,'nor does a roof nobody sees cost a lamp anything');
 sight.alsoSee({each(visit){for(const {x,z} of row)visit(x,z);}});sight.look(0,0);field.look(sight,TILE,0,0,FOG);assert.ok(n('tiles',eye)>20,'from a tower');
});

test('open country hides nothing within reach, and neither does a place beyond the edge of the map',()=>{
 const {picture}=card(),elsewhere=new Sightlines([{cells:[{x:900,z:900}],walls:[],enclosed:true}]);
 for(let k=0;k<12;k++){
  const {x,y,z}=visit(0),eye=camera(x,y+20,z,random()*7,-random(),70,400),reach=k%2?FOG:60;elsewhere.look(x,z);assert.equal(elsewhere.lost,true);field.look(k%4<2?null:elsewhere,TILE,x,z,reach);
  for(const part of parts)judge(regions,part,picture(part.mesh,eye),eye,p=>gap(p.box,x,z)<reach,r=>gap(ground(r),x,z)<(r.wide?FOG:reach),` from ${x},${z}`);
 }
});

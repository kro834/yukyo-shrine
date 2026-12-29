import * as THREE from 'three';
import type {Range,Region} from './static-batch.ts';
import type {Sightlines} from './sightlines.ts';

type Part={mesh:THREE.Mesh;regions:Int32Array;start:Int32Array;count:Int32Array;clip:(THREE.Box3|undefined)[];bytes:number;type:number;reach:number};
const TRIANGLES=4;
/** Only planes crossing the whole tile can remove a smaller part of it. Test the
 * corner nearest the outside for the tile and the opposite one for the part. */
function cuts(planes:readonly THREE.Plane[],{min,max}:THREE.Box3){
 let mask=0;
 for(let i=0;i<6;i++){
  const {normal:{x,y,z},constant}=planes[i];
  if(x*(x>0?min.x:max.x)+y*(y>0?min.y:max.y)+z*(z>0?min.z:max.z)+constant<0)mask|=1<<i;
 }
 return mask;
}
function outside(planes:readonly THREE.Plane[],mask:number,{min,max}:THREE.Box3){
 for(let i=0;mask;i++,mask>>=1)if(mask&1){
  const {normal:{x,y,z},constant}=planes[i];
  if(x*(x>0?max.x:min.x)+y*(y>0?max.y:min.y)+z*(z>0?max.z:min.z)+constant<0)return true;
 }
 return false;
}
/** A nearby lamp may throw shadows from round the corner: up to here a mesh takes part without being in sight. */
const LAMP_SHADOWS=28;
/** Draws the static world with one call per material. Each mesh holds a material's whole-world geometry, and before
 * every pass only the index ranges of regions that are both in sight and in that camera's frustum are submitted, near
 * ones first so that early depth rejects what is behind them. */
export class StaticField{
 readonly meshes:THREE.Mesh[]=[];
 private parts=new Map<THREE.Mesh,Part>();private boxes:THREE.Box3[];private shown:Uint8Array;private distance:Float32Array;
 private planes:Uint8Array;
 private frustum=new THREE.Frustum();private matrix=new THREE.Matrix4();private last=new Float64Array(33);private order:number[]=[];
 private starts:Int32Array;private counts:Int32Array;private drawn=0;
 /** Cameras that look from the viewer's own position, so what the viewer cannot see they cannot either. */
 readonly sighted=new Set<THREE.Camera>();
 private revision=0;private whole=false;
 readonly regions:readonly Region[];
 /** How far, in metres, the dressing of the gardens is worth drawing. */
 gardens=56;
 constructor(regions:readonly Region[]){
  this.planes=new Uint8Array(regions.length);
  this.regions=regions;this.boxes=regions.map(r=>new THREE.Box3(new THREE.Vector3(...r.min),new THREE.Vector3(...r.max)));
  this.shown=new Uint8Array(regions.length).fill(1);this.distance=new Float32Array(regions.length);this.starts=new Int32Array(regions.length+1);this.counts=new Int32Array(regions.length+1);
 }
 /** `reach` is how far, in metres, this material stays visible through the fog. */
 add(mesh:THREE.Mesh,ranges:readonly Range[],reach=()=>110){
  const index=mesh.geometry.index!,wide=index.array instanceof Uint32Array,part:Part={mesh,regions:Int32Array.from(ranges,r=>r.region),start:new Int32Array(this.regions.length),count:new Int32Array(this.regions.length),clip:Array.from({length:this.regions.length},()=>undefined),bytes:wide?4:2,type:wide?5125:5123,get reach(){return reach();}};
  for(const r of ranges){part.start[r.region]=r.start;part.count[r.region]=r.count;part.clip[r.region]=r.clip;}
  this.parts.set(mesh,part);this.meshes.push(mesh);mesh.frustumCulled=false;
  mesh.onBeforeRender=(_renderer,_scene,camera,geometry)=>this.begin(part,camera,true,geometry);
  mesh.onAfterRender=renderer=>this.finish(part,renderer);
  mesh.onBeforeShadow=(_renderer,_object,_camera,shadowCamera,geometry)=>this.begin(part,shadowCamera,this.sighted.has(shadowCamera),geometry);
  mesh.onAfterShadow=renderer=>this.finish(part,renderer);
 }
 visible(region:number,reach=Infinity){return this.shown[region]===1&&this.distance[region]<reach*reach;}
 /** Applies the viewer's sightlines. `reach` drops regions beyond the fog. */
 look(sight:Sightlines|null,tile:number,x:number,z:number,reach:number){
  const cells=tile/4;
  for(let i=0;i<this.regions.length;i++){
   const r=this.regions[i],roofs=r.level>2;if(roofs&&!sight?.above){this.shown[i]=0;this.distance[i]=Infinity;continue;}
   const b=this.boxes[i],dx=Math.max(b.min.x-x,0,x-b.max.x),dz=Math.max(b.min.z-z,0,z-b.max.z),d=dx*dx+dz*dz;this.distance[i]=d;
   if(!r.wide&&d>reach*reach){this.shown[i]=0;continue;}
   if(r.garden&&d>this.gardens*this.gardens){this.shown[i]=0;continue;}
   if(!sight||sight.lost||r.wide||r.tall&&sight.openAir){this.shown[i]=1;continue;}
   let seen=0;const layer=(roofs?0:Math.min(r.level,sight.layers-1))*sight.columns*sight.rows,x1=r.tileX*cells-sight.minX,z1=r.tileZ*cells-sight.minZ;
   // A tile spans [n·tile, (n+1)·tile): with cells centred on multiples of 4 m that touches cells+1 columns.
   for(let j=Math.max(0,z1);j<=z1+cells&&j<sight.rows&&!seen;j++)for(let k=Math.max(0,x1);k<=x1+cells&&k<sight.columns;k++)if(sight.near[layer+j*sight.columns+k]){seen=1;break;}
   this.shown[i]=seen;
  }
  this.revision++;this.rest();
 }
 /** A material with nothing left to draw does not even bind its shader. */
 private rest(){for(const part of this.parts.values()){let any=this.whole;for(let i=0;i<part.regions.length&&!any;i++){const k=part.regions[i];any=this.shown[k]===1||this.distance[k]<LAMP_SHADOWS*LAMP_SHADOWS;}part.mesh.visible=any;}}
 /** Every index range with its region and mesh, for tools that check what is drawn. */
 *ranges(){for(const {mesh,regions,start,count} of this.parts.values())for(const region of regions)yield {mesh,region,start:start[region],count:count[region]};}
 /** Submits a sliver of every mesh during `draw`, wherever it stands, so that all vertex data reaches the graphics card. */
 rehearse(draw:()=>void){this.whole=true;this.rest();try{draw();}finally{this.whole=false;this.rest();}}
 private select(camera:THREE.Camera,sighted:boolean){
  const p=camera.projectionMatrix.elements,w=camera.matrixWorldInverse.elements,key=this.revision*2+(sighted?1:0);let same=this.last[32]===key;
  if(same)for(let i=0;i<16;i++)if(this.last[i]!==p[i]||this.last[i+16]!==w[i]){same=false;break;}
  if(same)return;
  for(let i=0;i<16;i++){this.last[i]=p[i];this.last[i+16]=w[i];}this.last[32]=key;
  this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
  this.order.length=0;
  for(let i=0;i<this.regions.length;i++)if((!sighted&&this.regions[i].level<3||this.shown[i])&&this.frustum.intersectsBox(this.boxes[i])){
   this.planes[i]=cuts(this.frustum.planes,this.boxes[i]);this.order.push(i);
  }
  const distance=this.distance;this.order.sort((a,b)=>distance[a]-distance[b]||a-b);
 }
 private begin(part:Part,camera:THREE.Camera,sighted:boolean,geometry:THREE.BufferGeometry){
  if(this.whole){this.drawn=1;geometry.setDrawRange(0,3);return;}
  this.select(camera,sighted);let n=0;const {starts,counts}=this,limit=part.reach**2;
  for(const region of this.order){
   const count=part.count[region];if(!count||sighted&&this.distance[region]>limit)continue;
   const mask=this.planes[region],clip=part.clip[region];
   if(mask&&clip&&outside(this.frustum.planes,mask,clip))continue;
   const start=part.start[region];
   if(n&&starts[n-1]+counts[n-1]===start)counts[n-1]+=count;else{starts[n]=start;counts[n]=count;n++;}
  }
  this.drawn=n;geometry.setDrawRange(n?starts[0]:0,n?counts[0]:0);
 }
 private finish(part:Part,renderer:THREE.WebGLRenderer){
  const n=this.drawn-1,geometry=part.mesh.geometry;geometry.setDrawRange(0,Infinity);if(n<1)return;
  // The program, buffers and state of the first range are still bound: append the remaining ranges to the same draw.
  const gl=renderer.getContext() as WebGL2RenderingContext,multi=(renderer.extensions.has('WEBGL_multi_draw')?renderer.extensions.get('WEBGL_multi_draw'):null) as {multiDrawElementsWEBGL(mode:number,counts:Int32Array,countsOffset:number,type:number,offsets:Int32Array,offsetsOffset:number,drawCount:number):void}|null;let indices=0;
  for(let i=1;i<=n;i++){indices+=this.counts[i];this.starts[i]*=part.bytes;}
  if(multi)multi.multiDrawElementsWEBGL(TRIANGLES,this.counts,1,part.type,this.starts,1,n);
  else for(let i=1;i<=n;i++)gl.drawElements(TRIANGLES,this.counts[i],part.type,this.starts[i]);
  renderer.info.render.triangles+=indices/3;
 }
}

import * as THREE from 'three';
import {pieceHash,plankCrop} from './timber-crop.ts';

export type Grain='timber'|'timber-photo'|'floor';
export type BoxUV={scale:number;grain?:Grain};
/** Metres represented by 1 in the normalized edge attribute. */
export const EDGE_SPAN=8;
/** Box faces, in THREE.BoxGeometry order. */
export const PX=1,NX=2,PY=4,NY=8,PZ=16,NZ=32,ALL=63;
/** How a face treats its outline: nothing, a rounded arris, or the open joint between two boards. */
export const PLAIN=0,ARRIS=1,JOINT=2;
const CONTINUOUS=3.9;
/** Static scenery is grouped by ground tile and by what can hide it. `level` is a storey; `tall` pieces rise above ordinary
 * walls and show from open-air cells; `wide` pieces are larger than the walls around them and are never hidden. */
export type Region={level:number;tall:boolean;wide:boolean;/** Dressing of a garden: shown when the garden is, and only from near by. */garden:boolean;tileX:number;tileZ:number;min:[number,number,number];max:[number,number,number]};
export type Placing=(minY:number,maxY:number)=>{level:number;tall:boolean;garden?:boolean};
/** Walls stand at street level: a river bed that lies lower shows underneath them. */
const DEEP=-1;
export type Range={region:number;start:number;count:number;clip?:THREE.Box3};
export type Built={material:string;geometry:THREE.BufferGeometry;ranges:Range[]};

class Buffers{
 vertices=0;indices=0;
 readonly clip=new THREE.Box3();
 position=new Float32Array(768);normal=new Int8Array(1024);uv=new Float32Array(512);edge=new Int16Array(1024);box=new Uint8Array(1024);color?:Float32Array;index=new Uint32Array(576);
 reserve(vertices:number,indices:number){
  const v=this.vertices+vertices,i=this.indices+indices;
  if(v*3>this.position.length){
   const size=Math.max(v,Math.ceil(this.position.length/3*1.8));
   const grow=<T extends Float32Array|Int8Array|Int16Array|Uint8Array>(old:T,width:number):T=>{const next=new (old.constructor as new(n:number)=>T)(size*width);next.set(old);return next;};
   this.position=grow(this.position,3);this.normal=grow(this.normal,4);this.uv=grow(this.uv,2);this.edge=grow(this.edge,4);this.box=grow(this.box,4);
   // What was not painted is white, in the new part as well.
   if(this.color){const known=this.color.length;this.color=grow(this.color,3).fill(1,known);}
  }
  if(i>this.index.length){const next=new Uint32Array(Math.max(i,Math.ceil(this.index.length*1.8)));next.set(this.index);this.index=next;}
 }
}
/** Vertices moved between two breaths of a page that is still loading: a few milliseconds' worth. */
const BREATH=60000;
function* pack(parts:readonly Buffers[],bounds:readonly Region[]):Generator<undefined,THREE.BufferGeometry,undefined>{
 const g=new THREE.BufferGeometry(),n=parts.reduce((a,p)=>a+p.vertices,0),m=parts.reduce((a,p)=>a+p.indices,0),color=parts.some(p=>p.color);
 const position=new Float32Array(n*3),normal=new Int8Array(n*4),uv=new Float32Array(n*2),edge=new Int16Array(n*4),box=new Uint8Array(n*4),tint=color?new Float32Array(n*3).fill(1):undefined,index=n<65536?new Uint16Array(m):new Uint32Array(m);
 let v=0,i=0,moved=0;
 for(const p of parts){
  const c=p.vertices;position.set(p.position.subarray(0,c*3),v*3);normal.set(p.normal.subarray(0,c*4),v*4);uv.set(p.uv.subarray(0,c*2),v*2);edge.set(p.edge.subarray(0,c*4),v*4);box.set(p.box.subarray(0,c*4),v*4);if(tint&&p.color)tint.set(p.color.subarray(0,c*3),v*3);
  for(let k=0;k<p.indices;k++)index[i+k]=p.index[k]+v;v+=c;i+=p.indices;moved+=c;if(moved>BREATH){moved=0;yield;}
 }
 g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,4,true));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 g.setAttribute('aEdge',new THREE.BufferAttribute(edge,4,true));g.setAttribute('aBox',new THREE.BufferAttribute(box,4,true));if(tint)g.setAttribute('color',new THREE.BufferAttribute(tint,3));
 // The regions already know their extent; reading a million vertices again would only find the same.
 const around=g.boundingBox=new THREE.Box3();for(const r of bounds){around.min.min(corner.fromArray(r.min));around.max.max(corner.fromArray(r.max));}g.boundingSphere=around.getBoundingSphere(new THREE.Sphere());
 g.setIndex(new THREE.BufferAttribute(index,1));return g;
}
const corner=new THREE.Vector3();
/** Glass and light pools need back-to-front order, grass and water their own range and passes: they stay in tiles. All
 * other materials, those seen from both sides included, are one mesh each in the StaticField. */
export const needsTiles=(name:string,material:{transparent:boolean})=>material.transparent||name==='grass'||name==='water';

const unit=(v:number)=>Math.max(-127,Math.min(127,Math.round(v*127)));
const span=(v:number)=>Math.max(-32767,Math.min(32767,Math.round(v/EDGE_SPAN*32767)));
// Normal axis, sign, then the corner signs (U axis, V axis) of THREE.BoxGeometry's four vertices per face.
const FACES=[
 {axis:0,sign:1,u:2,v:1,du:-1},{axis:0,sign:-1,u:2,v:1,du:1},
 {axis:1,sign:1,u:0,v:2,du:1},{axis:1,sign:-1,u:0,v:2,du:1},
 {axis:2,sign:1,u:0,v:1,du:1},{axis:2,sign:-1,u:0,v:1,du:-1},
] as const;

/** Writes the static world straight into typed arrays, one buffer per material and region. Tens of thousands of
 * short-lived BufferGeometry objects used to be built, textured and merged for the same result. */
export class StaticBatch{
 private buffers=new Map<string,Map<number,Buffers>>();private keys=new Map<string,number>();
 readonly regions:Region[]=[];
 pieces=0;
 /** Which storey the pieces written next belong to. */
 placing:Placing=(minY,maxY)=>{const y=(minY+maxY)/2,level=y<4.4?0:y<9.3?1:2;return {level,tall:level>0||maxY>4.5};};
 /** Metres that the ground adds, at every point, to what is written next; null on level ground at zero. Pictures of boards,
  * storeys and tall pieces go by the height before it: a corridor on a hill is still a corridor of the ground storey. */
 lift:((x:number,z:number)=>number)|null=null;
 /** How steeply that ground rises towards +x and +z, in metres per metre. It turns the faces that look up or down. */
 tilt:readonly [number,number]=[0,0];
 readonly tile:number;
 constructor(tile=12){this.tile=tile;}
 /** Sets every vertex written since `first` on the ground. */
 private settle(b:Buffers,first:number){
  const {lift,tilt:[sx,sz]}=this;if(!lift)return;
  const p=b.position,n=b.normal,leans=sx!==0||sz!==0;
  for(let i=first;i<b.vertices;i++){
   p[i*3+1]+=lift(p[i*3],p[i*3+2]);const ny=n[i*4+1];if(!leans||!ny)continue;
   const nx=n[i*4]-sx*ny,nz=n[i*4+2]-sz*ny,k=127/Math.hypot(nx,ny,nz);n[i*4]=Math.round(nx*k);n[i*4+1]=Math.round(ny*k);n[i*4+2]=Math.round(nz*k);
  }
 }
 private at(material:string,x1:number,y1:number,z1:number,x2:number,y2:number,z2:number){
  const {level,tall:high,garden=false}=this.placing(y1,y2),tall=high||!garden&&y1<DEEP,wide=x2-x1>8.05||z2-z1>8.05,span=wide?this.tile*4:this.tile,tileX=Math.floor((x1+x2)/2/span),tileZ=Math.floor((z1+z2)/2/span);
  const key=(wide?'w':'')+tileX+':'+tileZ+':'+level+(tall?'t':'')+(garden?'g':'');
  let id=this.keys.get(key);if(id===undefined){id=this.regions.length;this.keys.set(key,id);this.regions.push({level,tall,wide,garden,tileX,tileZ,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});}
  if(this.lift){const a=this.lift(x1,z1),b=this.lift(x2,z1),c=this.lift(x1,z2),d=this.lift(x2,z2);y1+=Math.min(a,b,c,d);y2+=Math.max(a,b,c,d);}
  const {min,max}=this.regions[id];if(x1<min[0])min[0]=x1;if(y1<min[1])min[1]=y1;if(z1<min[2])min[2]=z1;if(x2>max[0])max[0]=x2;if(y2>max[1])max[1]=y2;if(z2>max[2])max[2]=z2;
  let parts=this.buffers.get(material);if(!parts){parts=new Map();this.buffers.set(material,parts);}
  let entry=parts.get(id);if(!entry){entry=new Buffers();parts.set(id,entry);}
  // A window frame and a distant eave can share a tile without sharing a material.
  // Keep their bounds while we still know them, including the lift of the hill.
  entry.clip.expandByPoint(corner.set(x1,y1,z1)).expandByPoint(corner.set(x2,y2,z2));
  this.pieces++;return entry;
 }
 /** An axis-aligned box. `uv` null keeps the unit square of THREE.BoxGeometry on every face. */
 box(material:string,x:number,y:number,z:number,w:number,h:number,d:number,uv:BoxUV|null,faces=ALL,style=ARRIS){
  const size=[w,h,d],center=[x,y,z],b=this.at(material,x-w/2,y-h/2,z-d/2,x+w/2,y+h/2,z+d/2);
  let count=0;for(let f=0;f<6;f++)if(faces>>f&1)count++;
  b.reserve(count*4,count*6);const first=b.vertices;
  const order=[0,1,2].sort((i,j)=>size[j]-size[i]),timber=uv?.grain==='timber'||uv?.grain==='timber-photo',along=timber&&size[order[0]]>=2.5*size[order[1]]?order[0]:1;
  const hash=pieceHash(x,y,z),seed=Math.floor(hash*255);
  for(let f=0;f<6;f++){
   if(!(faces>>f&1))continue;
   const {axis,sign,u,v,du}=FACES[f],dv=axis===1?sign:-1,base=b.vertices;
   const a=axis===0?1:0,c=axis===2?1:2,thin=Math.min(size[a],size[c])<.02;
   const cross=axis!==0&&along!==0?0:axis!==1&&along!==1?1:2,length=axis===along?(axis!==2&&cross!==2?2:axis!==1&&cross!==1?1:0):along;
   const crop=timber&&uv!.grain==='timber-photo'?plankCrop((hash*7.31+f*.137)%1):null,slip=crop?(hash*3.7)%1:0;
   for(let k=0;k<4;k++){
    const su=(k&1?1:-1)*du,sv=(k>>1?1:-1)*dv,p=[center[0],center[1],center[2]];
    p[axis]+=sign*size[axis]/2;p[u]+=su*size[u]/2;p[v]+=sv*size[v]/2;
    const i=b.vertices++;
    b.position[i*3]=p[0];b.position[i*3+1]=p[1];b.position[i*3+2]=p[2];
    b.normal[i*4+axis]=sign*127;
    let tu:number,tv:number;
    if(!uv){tu=k&1;tv=k>>1?0:1;}
    else if(crop){
     // A beam is one continuous board. Pieces shorter than the photographed board keep its natural scale.
     const reach=Math.min(.93,Math.max(.12,size[length]*.30)),start=.5+(slip-.5)*(.93-reach),side=(p[cross]-center[cross])/Math.max(size[cross],.001),width=Math.min(crop[1]-crop[0],Math.max(size[cross]/1.5,.004));
     tu=start+(p[length]-center[length])/Math.max(size[length],.001)*reach;tv=(crop[0]+crop[1])/2+side*width;
    }
    else if(timber){tu=.45+(p[cross]-center[cross])*.30;tv=p[length]/2.5;}
    else if(uv.grain==='floor'&&axis===1){tu=p[2]*uv.scale;tv=p[0]*uv.scale;}
    else{tu=p[axis===0?2:0]*uv.scale;tv=p[axis===1?2:1]*uv.scale;}
    b.uv[i*2]=tu;b.uv[i*2+1]=tv;
    // A side that spans a whole cell continues into its neighbour: it has no visible outline there.
    b.edge[i*4]=span(p[a]-center[a]);b.edge[i*4+1]=span(p[c]-center[c]);b.edge[i*4+2]=size[a]>=CONTINUOUS?32767:span(size[a]/2);b.edge[i*4+3]=size[c]>=CONTINUOUS?32767:span(size[c]/2);
    b.box[i*4]=thin?PLAIN:style;b.box[i*4+1]=axis;b.box[i*4+2]=seed;
   }
   const n=b.indices;b.index[n]=base;b.index[n+1]=base+2;b.index[n+2]=base+1;b.index[n+3]=base+2;b.index[n+4]=base+3;b.index[n+5]=base+1;b.indices+=6;
  }
  this.settle(b,first);
 }
 /** What `geometry` writes for `new THREE.BoxGeometry(w,h,d).translate(x,y,z)` with its pictures laid by the metre, to the
  * last bit, but without the geometry: a hotel has fifteen thousand such boxes. `scale` null keeps the unit square. */
 slab(material:string,x:number,y:number,z:number,w:number,h:number,d:number,scale:number|null){
  const f=Math.fround,low=[f(f(-w/2)+x),f(f(-h/2)+y),f(f(-d/2)+z)],high=[f(f(w/2)+x),f(f(h/2)+y),f(f(d/2)+z)];
  const b=this.at(material,low[0],low[1],low[2],high[0],high[1],high[2]),seed=Math.floor(pieceHash(low[0],low[1],high[2])*255),first=b.vertices;b.reserve(24,36);
  for(const {axis,sign,u,v,du} of FACES){
   const base=b.vertices,dv=axis===1?sign:-1,n=b.indices;
   for(let k=0;k<4;k++){
    const i=b.vertices++,o=i*3,p=b.position;p[o+axis]=sign>0?high[axis]:low[axis];p[o+u]=(k&1?1:-1)*du>0?high[u]:low[u];p[o+v]=(k>>1?1:-1)*dv>0?high[v]:low[v];b.normal[i*4+axis]=sign*127;
    if(scale===null){b.uv[i*2]=k&1;b.uv[i*2+1]=k>>1?0:1;}else{b.uv[i*2]=p[o+(axis===0?2:0)]*scale;b.uv[i*2+1]=p[o+(axis===1?2:1)]*scale;}
    b.box[i*4+2]=seed;
   }
   b.index[n]=base;b.index[n+1]=base+2;b.index[n+2]=base+1;b.index[n+3]=base+2;b.index[n+4]=base+3;b.index[n+5]=base+1;b.indices+=6;
  }
  this.settle(b,first);
 }
 /** One visible board: an axis-aligned rectangle facing `sign` along `axis`, with its own UVs and the outline of the
  * complete board, which may be larger than the clipped rectangle. */
 board(material:string,axis:0|1|2,sign:1|-1,plane:number,min:readonly [number,number],max:readonly [number,number],outline:readonly [number,number,number,number],uvAt:(a:number,c:number)=>[number,number]){
  const a=axis===0?1:0,c=axis===2?1:2,low=[plane,plane,plane],high=[plane,plane,plane];low[a]=min[0];low[c]=min[1];high[a]=max[0];high[c]=max[1];
  const b=this.at(material,low[0],low[1],low[2],high[0],high[1],high[2]);b.reserve(4,6);const base=b.vertices,seed=Math.floor(pieceHash(outline[0]+outline[2],plane,outline[1]+outline[3])*255);
  const ca=(outline[0]+outline[2])/2,cc=(outline[1]+outline[3])/2,ha=(outline[2]-outline[0])/2,hc=(outline[3]-outline[1])/2;
  // (a × c) points along +axis for x and z normals and along −axis for y.
  const forward=(axis===1?-1:1)*sign>0;
  for(let k=0;k<4;k++){
   const pa=k&1?max[0]:min[0],pc=k>>1?max[1]:min[1],i=b.vertices++;
   b.position[i*3+axis]=plane;b.position[i*3+a]=pa;b.position[i*3+c]=pc;b.normal[i*4+axis]=sign*127;
   const [tu,tv]=uvAt(pa,pc);b.uv[i*2]=tu;b.uv[i*2+1]=tv;
   b.edge[i*4]=span(pa-ca);b.edge[i*4+1]=span(pc-cc);b.edge[i*4+2]=span(ha);b.edge[i*4+3]=span(hc);
   b.box[i*4]=JOINT;b.box[i*4+1]=axis;b.box[i*4+2]=seed;
  }
  const n=b.indices,order=forward?[0,1,3,0,3,2]:[0,3,1,0,2,3];for(let k=0;k<6;k++)b.index[n+k]=base+order[k];b.indices+=6;this.settle(b,base);
 }
 /** Any other geometry, copied as it is. */
 geometry(material:string,g:THREE.BufferGeometry){
  if(!g.boundingBox)g.computeBoundingBox();const box=g.boundingBox!,p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv'),color=g.getAttribute('color'),index=g.index;
  const b=this.at(material,box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z),base=b.vertices,count=p.count,seed=Math.floor(pieceHash(box.min.x,box.min.y,box.max.z)*255);
  b.reserve(count,index?index.count:count);
  if(color&&!b.color)b.color=new Float32Array(b.position.length).fill(1);
  if(p instanceof THREE.BufferAttribute&&p.itemSize===3&&p.array instanceof Float32Array)b.position.set(p.array.length===count*3?p.array:p.array.subarray(0,count*3),base*3);
  else for(let i=0;i<count;i++){b.position[(base+i)*3]=p.getX(i);b.position[(base+i)*3+1]=p.getY(i);b.position[(base+i)*3+2]=p.getZ(i);}
  for(let i=0;i<count;i++){
   const j=base+i;
   if(n){b.normal[j*4]=unit(n.getX(i));b.normal[j*4+1]=unit(n.getY(i));b.normal[j*4+2]=unit(n.getZ(i));}
   if(uv){b.uv[j*2]=uv.getX(i);b.uv[j*2+1]=uv.getY(i);}
   if(color&&b.color){b.color[j*3]=color.getX(i);b.color[j*3+1]=color.getY(i);b.color[j*3+2]=color.getZ(i);}
   b.box[j*4+2]=seed;
  }
  b.vertices+=count;
  if(index)for(let i=0;i<index.count;i++)b.index[b.indices++]=base+index.getX(i);
  else for(let i=0;i<count;i++)b.index[b.indices++]=base+i;
  this.settle(b,base);
 }
 /** One geometry per material with the index range of every region; `split` materials get one geometry per region. */
 build(split:(material:string)=>boolean=()=>false):Built[]{return [...this.packing(split)].filter(b=>b!==undefined);}
 /** The same in short pieces: hands out each mesh as it is finished and nothing in between, so that a loading page can
  * draw. The batch is empty afterwards. */
 *packing(split:(material:string)=>boolean=()=>false):Generator<Built|undefined,void,undefined>{
  // Neighbouring tiles sit next to each other in the index buffer, so a row in view often draws as one range.
  const rank=this.regions.map((r,i)=>({i,key:(r.wide?1e9:0)+r.level*1e7+(r.tall?5e6:0)+(r.tileZ+200)*1000+(r.tileX+200)})).sort((a,b)=>a.key-b.key).reduce((map,r,n)=>(map[r.i]=n,map),new Int32Array(this.regions.length));
  for(const [material,parts] of this.buffers){
   const list=[...parts].filter(([,data])=>data.indices).sort((a,b)=>rank[a[0]]-rank[b[0]]);this.buffers.delete(material);
   if(split(material))for(const [region,data] of list)yield {material,geometry:yield* pack([data],[this.regions[region]]),ranges:[{region,start:0,count:data.indices}]};
   else if(list.length){
    let start=0;
    const ranges=list.map(([region,data])=>{
     // Leave the bamboo its full tile to sway in. A small margin covers rounding of fixed vertices.
     const clip=material==='foliage'?undefined:data.clip.expandByScalar(.005);
     const r={region,start,count:data.indices,clip};start+=data.indices;return r;
    });
    yield {material,geometry:yield* pack(list.map(([,data])=>data),list.map(([region])=>this.regions[region])),ranges};
   }
  }
 }
}

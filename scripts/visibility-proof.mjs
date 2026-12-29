/** Proves that the sightlines hide nothing that can be seen: draws a stage in software from random places, once with
 * everything and once with what the game would submit, and counts the pixels that differ.
 *
 *   node --experimental-transform-types --no-warnings scripts/visibility-proof.mjs [stage,stage|all] [views] [first view] [seed]
 *
 * Every view is a full turn of the head plus the sky, the ground and, above ground level floors, the picture in a polished
 * floor. Doors stand open or shut at random. The exit code is 1 when a pixel is missing; that stage must then run without
 * sightlines until the hole in its walls is closed. */
import {createDoorLeaves} from '../app/door-leaves.ts';
import {FLOOR_SHEEN} from '../app/floor-mirror.ts';
import {hotelDoors} from '../app/hotel-doors.ts';
import {createWorld} from '../app/shrine-world.ts';
import {STAGES} from '../app/stage-profile.ts';
import {SECOND_DECK,THIRD_DECK} from '../app/vertical-layout.ts';
import * as THREE from 'three';

const [only='all',count='50',from='0',seed='17']=process.argv.slice(2),stages=only==='all'?Object.keys(STAGES):only.split(','),REACH=110,NEAR=.08,BLOCK=8;
const paper={createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(){},drawImage(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}},canvas={getContext:()=>paper};
Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{addEventListener(){},removeEventListener(){},createElement:()=>({...canvas,style:{}}),createElementNS:()=>({...canvas,style:{},addEventListener(){},removeEventListener(){}})}});
const renderer={setPixelRatio(){},setSize(){},shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},info:{render:{}},dispose(){},domElement:canvas,getPixelRatio:()=>1};

const face=(w,h,yaw,up)=>({w,h,yaw,up,depth:new Float32Array(w*h),id:new Int32Array(w*h),/** Pixels that show a floor able to mirror. */floor:new Uint8Array(w*h),far:new Float32Array(Math.ceil(w/BLOCK)*Math.ceil(h/BLOCK))});
const FACES=[0,1,2,3].map(k=>face(360,240,k*Math.PI/2,0)).concat([1,-1].map(up=>face(96,96,0,up))),MIRRORED=[0,1,2,3].map(k=>face(360,240,k*Math.PI/2,0));
/** Rows of a face: right, up, forward. */
const axes=(f,turn)=>{if(f.up)return [1,0,0,0,0,f.up,0,f.up,0];const c=Math.cos(f.yaw+turn),s=Math.sin(f.yaw+turn);return [c,0,-s,0,1,0,-s,0,-c];};
/** Farthest depth of every 8 by 8 block, to pass over whole tiles that lie behind it. */
const coarsen=f=>{const cols=Math.ceil(f.w/BLOCK);f.far.fill(0);for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){const o=(y/BLOCK|0)*cols+(x/BLOCK|0),d=f.depth[y*f.w+x];if(d>f.far[o])f.far[o]=d;}};
const cx=new Float64Array(8),cy=new Float64Array(8),cz=new Float64Array(8),sx=new Float64Array(8),sy=new Float64Array(8),sw=new Float64Array(8);
/** Whether any part of a box could be in front of what the face shows already. `flip` mirrors the world at a floor. */
const worth=(f,a,box,e,flip)=>{
 let near=Infinity,x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity,behind=0;const ratio=f.h/f.w;
 for(let c=0;c<8;c++){const X=box[c&1?3:0]-e[0],w=box[c&2?4:1],Y=(flip===null?w:2*flip-w)-e[1],Z=box[c&4?5:2]-e[2],d=X*a[6]+Y*a[7]+Z*a[8];if(d<NEAR){behind++;continue;}
  near=Math.min(near,d);const u=(X*a[0]+Y*a[1]+Z*a[2])/d,v=(X*a[3]+Y*a[4]+Z*a[5])/d/ratio;x1=Math.min(x1,u);x2=Math.max(x2,u);y1=Math.min(y1,v);y2=Math.max(y2,v);}
 if(behind===8)return false;if(behind)return true;if(x1>1||x2<-1||y1>1||y2<-1)return false;
 const cols=Math.ceil(f.w/BLOCK),i1=Math.max(0,Math.floor((x1+1)/2*f.w/BLOCK)),i2=Math.min(cols-1,Math.floor((x2+1)/2*f.w/BLOCK)),j1=Math.max(0,Math.floor((1-y2)/2*f.h/BLOCK)),j2=Math.min(Math.ceil(f.h/BLOCK)-1,Math.floor((1-y1)/2*f.h/BLOCK));
 for(let j=j1;j<=j2;j++)for(let i=i1;i<=i2;i++)if(f.far[j*cols+i]>near)return true;return false;
};
/** Rasterises one item. Items that let light through never write depth; `mark` is what the pixel is labelled with. */
const draw=(f,a,item,e,flip,mark)=>{
 const {w,h,depth,id,floor}=f,{position:p,index:q}=item,X0=w/2,Y0=h/2,fx=w/2,solid=!item.clear,mirror=flip!==null;
 for(let k=item.start,end=item.start+item.count;k<end;k+=3){
  let n=3,front=0;
  for(let i=0;i<3;i++){const o=q[k+i]*3,X=p[o]-e[0],Y=(mirror?2*flip-p[o+1]:p[o+1])-e[1],Z=p[o+2]-e[2];cx[i]=X*a[0]+Y*a[1]+Z*a[2];cy[i]=X*a[3]+Y*a[4]+Z*a[5];cz[i]=X*a[6]+Y*a[7]+Z*a[8];if(cz[i]>=NEAR)front++;}
  if(!front)continue;
  // Nothing below the floor belongs into its reflection. The very soles of walls stay: they close the slit at their foot.
  if(mirror&&p[q[k]*3+1]<flip-.001&&p[q[k+1]*3+1]<flip-.001&&p[q[k+2]*3+1]<flip-.001)continue;
  let level=0;if(!mirror&&item.mirror&&e[1]>p[q[k]*3+1]){const A=q[k]*3,B=q[k+1]*3,C=q[k+2]*3,ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[C]-p[A],vy=p[C+1]-p[A+1],vz=p[C+2]-p[A+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;level=ny>.95*Math.hypot(nx,ny,nz)?1:0;}
  if(front<3){let m=0;for(let i=0;i<3;i++){const j=(i+1)%3,A=cz[i]>=NEAR,B=cz[j]>=NEAR;if(A){sx[m]=cx[i];sy[m]=cy[i];sw[m++]=cz[i];}if(A!==B){const t=(NEAR-cz[i])/(cz[j]-cz[i]);sx[m]=cx[i]+(cx[j]-cx[i])*t;sy[m]=cy[i]+(cy[j]-cy[i])*t;sw[m++]=NEAR;}}n=m;for(let i=0;i<n;i++){cx[i]=sx[i];cy[i]=sy[i];cz[i]=sw[i];}}
  for(let i=0;i<n;i++){const t=1/cz[i];sx[i]=X0+cx[i]*t*fx;sy[i]=Y0-cy[i]*t*fx;sw[i]=t;}
  for(let j=1;j<n-1;j++){
   const ax=sx[0],ay=sy[0],aw=sw[0];let bx=sx[j],by=sy[j],bw=sw[j],gx=sx[j+1],gy=sy[j+1],gw=sw[j+1],area=(bx-ax)*(gy-ay)-(by-ay)*(gx-ax);
   // Seen from the front a triangle runs the other way round on screen, except in a mirror.
   const back=mirror?area<1e-9:area>-1e-9;if(back&&(!item.two||Math.abs(area)<1e-9))continue;
   if(area>0){let t=bx;bx=gx;gx=t;t=by;by=gy;gy=t;t=bw;bw=gw;gw=t;area=-area;}
   const x1=Math.max(0,Math.ceil(Math.min(ax,bx,gx)-.5)),x2=Math.min(w-1,Math.floor(Math.max(ax,bx,gx)-.5)),y1=Math.max(0,Math.ceil(Math.min(ay,by,gy)-.5)),y2=Math.min(h-1,Math.floor(Math.max(ay,by,gy)-.5));if(x1>x2||y1>y2)continue;
   const inv=1/area,dwa=-(gy-by)*inv,dwb=-(ay-gy)*inv;
   for(let y=y1;y<=y2;y++){
    const py=y+.5;let wa=((bx-x1-.5)*(gy-py)-(by-py)*(gx-x1-.5))*inv,wb=((gx-x1-.5)*(ay-py)-(gy-py)*(ax-x1-.5))*inv;
    for(let x=x1,o=y*w+x1;x<=x2;x++,o++,wa+=dwa,wb+=dwb){const wc=1-wa-wb;if(wa<-1e-9||wb<-1e-9||wc<-1e-9)continue;const d=1/(wa*aw+wb*bw+wc*gw);if(d<depth[o]-1e-4){if(solid){depth[o]=d;floor[o]=level;}id[o]=mark;}}
   }
  }
 }
};

let failed=false;
for(const stage of stages){
 const began=performance.now(),world=createWorld(canvas,renderer,Number(seed),stage),{field,sight}=world.visibility;
 if(!sight){console.log(stage+': no sightlines, nothing is hidden');world.dispose();continue;}
 world.scene.updateMatrixWorld(true);
 const items=[],flat=(box)=>[box.min[0],box.min[1],box.min[2],box.max[0],box.max[1],box.max[2]];
 const add=(mesh,region,start,count)=>{const m=mesh.material;items.push({name:mesh.name,position:mesh.geometry.getAttribute('position').array,index:mesh.geometry.index.array,start,count,region,box:flat(field.regions[region]),two:m.side===THREE.DoubleSide,mirror:m.name in FLOOR_SHEEN,clear:m.transparent||m.alphaTest>0||mesh.name==='static-grass'||mesh.name==='static-water',door:-1});};
 const listed=new Set();for(const r of field.ranges()){listed.add(r.mesh);if(r.count)add(r.mesh,r.region,r.start,r.count);}
 // Tiles of glass, grass and water are meshes of their own; they lie in the region their middle falls into.
 world.scene.traverse(o=>{if(!o.isMesh||!o.name.startsWith('static-')||listed.has(o))return;const b=o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox),near=field.regions.findIndex(r=>[0,1,2].every(k=>Math.abs(r.min[k]-b.min.getComponent(k))<.002&&Math.abs(r.max[k]-b.max.getComponent(k))<.002));const loose=near>=0?near:field.regions.findIndex(r=>[0,1,2].every(k=>r.min[k]-.002<=b.min.getComponent(k)&&r.max[k]+.002>=b.max.getComponent(k)));if(loose>=0)add(o,loose,0,o.geometry.index.count);});
 // Closed doors hide what is behind them, so they take part as well, built apart from the world to pose them freely.
 const leaves=new THREE.Scene(),every=sight.doors.length?sight.doors:world.layout.doors.map(spec=>({spec,progress:0})),stuff=()=>new THREE.MeshStandardMaterial(),fixed=s=>{const d=Object.getOwnPropertyDescriptor(s,'progress');return !!d&&!('value' in d)&&!d.set;},posed=every.filter(s=>!fixed(s)),gates=every.filter(fixed);for(const g of gates)Object.defineProperty(g,'progress',{value:1,writable:true,configurable:true});console.log(stage+': '+posed.length+' doors posed, '+gates.length+' moving gates held open');
 const doorMeshes=stage==='ultrareal'?hotelDoors(leaves,{states:posed},stuff(),stuff(),stuff()):createDoorLeaves(leaves,posed,stage==='orchestra'?'gothic':stage==='parallel'?'modern':'paper',()=>{});
 let random=Number(seed)*7919+13;const rnd=()=>{random=(Math.imul(random,1103515245)+12345)&0x7fffffff;return random/0x7fffffff;};
 const places=[world.layout.cells,SECOND_DECK.cells,THIRD_DECK.cells];let missing=0,pixels=0,faulty=0,shownTriangles=0,allTriangles=0;const lines=[],matrix=new THREE.Matrix4(),v=new THREE.Vector3();
 for(let view=0;view<Number(from)+Number(count);view++){
  const level=rnd()<.7?0:rnd()<.5?1:2,cell=places[level][Math.floor(rnd()*places[level].length)],x=cell.x*4+(rnd()-.5)*2.4,z=cell.z*4+(rnd()-.5)*2.4,eye=[x,level*4.8+(rnd()<.3?.95:1.68),z],turn=rnd()*Math.PI/2,ajar=rnd();
  for(const s of posed)s.progress=rnd()<ajar*.6?1:0;
  if(view<Number(from))continue;
  field.look(sight,12,x,z,REACH);sight.look(x,z,level);field.look(sight,12,x,z,REACH);
  // Doors near and far, whether the grid sees them or not: a door it misses is a mistake too.
  const doors=[];doorMeshes.update({x,z},REACH,()=>true);
  const inReach=posed.filter(s=>Math.hypot(s.spec.x-x,s.spec.z-z)<REACH);
  leaves.traverse(o=>{if(!o.isInstancedMesh)return;const source=o.geometry.getAttribute('position'),index=o.geometry.index?.array??Uint32Array.from({length:source.count},(_,i)=>i);
   // Leaves hang a finger above the sill. Nobody looks through that gap, so here they reach the floor.
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);const position=new Float32Array(source.count*3),box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];for(let k=0;k<source.count;k++){v.fromBufferAttribute(source,k).applyMatrix4(matrix);position[k*3]=v.x;position[k*3+1]=v.y<.03?-.02:v.y;position[k*3+2]=v.z;box[0]=Math.min(box[0],v.x);box[1]=Math.min(box[1],v.y);box[2]=Math.min(box[2],v.z);box[3]=Math.max(box[3],v.x);box[4]=Math.max(box[4],v.y);box[5]=Math.max(box[5],v.z);}
    // Handles are packed for near doors only, so the door of an instance is known by its place and not by its number.
    const [px,,pz]=matrix.elements.slice(12),{spec}=inReach.find(({spec:d,progress})=>[0,progress*3.02].some(t=>Math.hypot(d.x+(d.alongX?t:0)-px,d.z-(d.alongX?0:t)-pz)<.01))??inReach[i];doors.push({name:o.name,position,index,start:0,count:index.length,box,two:false,clear:false,region:-1,seen:sight.sees(spec.x,spec.z,0),cell:spec});}});
  const all=[...items,...doors].map((item,i)=>{const b=item.box,d=Math.hypot(Math.max(b[0]-x,0,x-b[3]),Math.max(b[2]-z,0,z-b[5]));return {item,i,d,seen:item.region<0?item.seen:field.shown[item.region]===1};}).filter(o=>o.item.region<0||field.regions[o.item.region].wide||o.d<=REACH).sort((p,q)=>p.d-q.d);
  for(const o of all){if(o.item.region<0)continue;allTriangles+=o.item.count/3;if(o.seen)shownTriangles+=o.item.count/3;}
  const where=new Map();let lost=0,point='';
  const passes=[[FACES,null]];if(Math.abs(eye[1]-level*4.8-1.3)<.6)passes.push([MIRRORED,level*4.8]);
  for(const [faces,flip] of passes)faces.forEach((f,at)=>{
   const a=axes(f,turn);f.depth.fill(1e9);f.id.fill(-1);f.floor.fill(0);f.far.fill(1e9);
   // First what the game draws, solid before clear, then whatever it hides, against the finished depth.
   for(const [seen,clear] of [[true,false],[false,false],[true,true],[false,true]]){let since=0;for(const o of all)if(o.seen===seen&&o.item.clear===clear&&worth(f,a,o.item.box,eye,flip)){draw(f,a,o.item,eye,flip,seen?-2:o.i);if((since+=o.item.count)>60000){since=0;coarsen(f);}}coarsen(f);}
   for(let o=0;o<f.id.length;o++){
    if(flip!==null){
     // The mirror only shows where the eye meets a floor of this very height, and not in the sliver under a wall's foot
     // that opens where the boards lie a finger higher than the mirror.
     const main=FACES[at],down=((o/f.w|0)+.5-f.h/2)/(f.w/2);if(down<=0||[-1,0,1].some(k=>!main.floor[o+k]||!main.floor[o-f.w+k])||main.depth[o]>1e8||Math.abs(eye[1]-main.depth[o]*down-flip)>.1)continue;
    }
    pixels++;if(f.id[o]>=0){if(!lost++){const u=(o%f.w+.5-f.w/2)/(f.w/2),w=(f.h/2-(o/f.w|0)-.5)/(f.w/2),d=Math.min(f.depth[o],REACH);point=[0,1,2].map(k=>(eye[k]+(a[k]*u+a[3+k]*w+a[6+k])*d).toFixed(2)).join(' ')+(flip===null?'':' in the floor');}where.set(f.id[o],(where.get(f.id[o])??0)+1);}
   }
  });
  if(lost){missing+=lost;faulty++;lines.push('  view '+view+' at '+x.toFixed(1)+' '+eye[1].toFixed(1)+' '+z.toFixed(1)+' ('+cell.kind+'): '+lost+' px, first at '+point+'; '+[...where].sort((p,q)=>q[1]-p[1]).slice(0,3).map(([i,n])=>{const item=items[i]??doors[i-items.length];return n+' of '+item.name+' '+item.box.map(b=>b.toFixed(1)).join(' ');}).join(' | '));}
 }
 doorMeshes.dispose();world.dispose();if(missing)failed=true;
 console.log(stage+': '+missing+' of '+pixels+' pixels missing in '+faulty+' of '+count+' views, '+(shownTriangles/allTriangles*100).toFixed(0)+' % of the triangles in reach submitted, '+Math.round((performance.now()-began)/1000)+' s');for(const line of lines.slice(0,12))console.log(line);
}
process.exit(failed?1:0);

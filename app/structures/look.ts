import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {parallelOpen} from '../parallel-world.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {StageId} from '../stage-profile.ts';
import {STAND_EYE} from '../posture.ts';
import {planLift} from './lift.ts';
import {cellCode,inSpan,SPAN} from './shell.ts';
import type {LayoutView,Placed,StructurePlan} from './types.ts';

/** Metres one looks from up there, and how high the walls of a lane without a roof stand. */
export const LOOKOUT_REACH=90;
const SIZE=4,OPEN_WALL=4.15,EYES=5,/** The upper decks with everything on them. */DECK_TOP=9.4;
const WORDS=SPAN*SPAN/32;

const roofedStage=(stage:StageId)=>stage==='abyss'||stage==='orchestra'||stage==='ultrareal';
/** No ceiling over this cell of the house. */
const openAbove=(stage:StageId,kind:string)=>stage==='parallel'?parallelOpen(kind):!roofedStage(stage)&&(kind==='yokocho'||kind==='field');
const underDeck=(x:number,z:number)=>underUpperDeck(x*SIZE-2,x*SIZE+2,z*SIZE-2,z*SIZE+2);

/** Is a world cell in the set? */
export const inSet=(set:Uint32Array,x:number,z:number)=>{if(!inSpan(x,z))return false;const n=cellCode(x,z);return (set[n>>5]>>>(n&31)&1)===1;};
/** What one lookout adds to the view: a bit per world cell, and a way to go through them for tables that count differently. */
export type Far={readonly placed:number;readonly cells:Uint32Array;each(visit:(x:number,z:number)=>void):void};
const far=(placed:number,cells:Uint32Array):Far=>({placed,cells,each(visit){
  for(let w=0;w<cells.length;w++)for(let bits=cells[w];bits;bits&=bits-1){const n=(w<<5)+31-Math.clz32(bits&-bits);visit((n/SPAN|0)-64,n%SPAN-64);}
}});

type Eye={x:number;y:number;z:number};
/** Five places to stand on the lookout, as far from each other as they get. */
export function lookoutEyes(p:Placed):Eye[]{
  const lift=planLift(p.plan),spots:{u:number;w:number;y:number}[]=[];
  for(const zone of p.plan.zones)if(zone.kind==='lookout')for(const [x1,z1,x2,z2] of zone.rects){
    const u=(x1+x2)/2,w=(z1+z2)/2,a=Math.max(0,(x2-x1)/2-.7),b=Math.max(0,(z2-z1)/2-.7);
    for(const [i,j] of [[0,0],[-1,-1],[1,-1],[1,1],[-1,1]]){const y=lift(u+i*a,w+j*b);if(y!==null)spots.push({u:u+i*a,w:w+j*b,y});}
  }
  const out:typeof spots=[];
  while(out.length<EYES&&out.length<spots.length){
    let best=spots[0],far=-1;for(const s of spots){const d=out.length?Math.min(...out.map(o=>Math.hypot(o.u-s.u,o.w-s.w))):0;if(d>far){far=d;best=s;}}
    if(out.length&&far<.1)break;out.push(best);
  }
  return out.map(({u,w,y})=>({...p.point(u,w),y:y+STAND_EYE}));
}

/** Which cells of the ground storey a visitor on a lookout must be able to see, one bit per world cell. Only for what is
 * drawn: masks keep to the flat sightlines, in both directions. `roof`: height of the ordinary eaves. */
export function lookoutSets(plan:StructurePlan,layout:LayoutView,roof:number):readonly Far[]{
  // 霧嶺 has no sightlines to add anything to: there the fog does it all.
  const towers=plan.stage==='mountain'?[]:plan.placed.map((p,placed)=>({p,placed})).filter(({p})=>p.plan.zones.some(z=>z.kind==='lookout'));if(!towers.length)return [];
  // How high each cell blocks the view, and at what height one looks at it: floors that are to be seen, tops otherwise.
  const top=new Float32Array(SPAN*SPAN).fill(roof),aim=new Float32Array(SPAN*SPAN).fill(-1);
  for(const c of layout.cells){const n=cellCode(c.x,c.z);if(openAbove(plan.stage,c.kind)){top[n]=0;aim[n]=OPEN_WALL;}else top[n]=aim[n]=Math.max(roof,c.h);}
  for(const c of layout.courts)if(inSpan(c.x,c.z)&&!layout.grid.has(c.x+','+c.z)){const n=cellCode(c.x,c.z);top[n]=aim[n]=0;}
  // Of another structure one sees whatever rises over the roofs; its own body never hides its surroundings for good.
  plan.placed.forEach(p=>{for(const c of p.cells){const n=cellCode(c.x,c.z);top[n]=0;aim[n]=roof;}for(const m of p.mouths)for(const [x,z] of m.stub){const n=cellCode(x,z);top[n]=aim[n]=0;}});
  for(let x=-64;x<64;x++)for(let z=-64;z<64;z++)if(underDeck(x,z)){const n=cellCode(x,z);top[n]=DECK_TOP;aim[n]=-1;}
  return towers.map(({p,placed})=>{
    const cells=new Uint32Array(WORDS),eyes=lookoutEyes(p),cx=Math.round(p.centre.x/SIZE),cz=Math.round(p.centre.z/SIZE),n=Math.ceil(LOOKOUT_REACH/SIZE);
    for(let x=Math.max(-64,cx-n);x<=Math.min(63,cx+n);x++)for(let z=Math.max(-64,cz-n);z<=Math.min(63,cz+n);z++){
      const at=cellCode(x,z),y=aim[at];if(y<0||Math.hypot(x*SIZE-p.centre.x,z*SIZE-p.centre.z)>LOOKOUT_REACH)continue;
      if(eyes.some(e=>shows(top,e,x,z,y)))cells[at>>5]|=1<<(at&31);
    }
    return far(placed,cells);
  });
}
/** Does any line from the eye reach the cell at height `y`? Of a floor the far edge shows first, over the roof in front. */
function shows(top:Float32Array,e:Eye,x:number,z:number,y:number){
  const px=x*SIZE,pz=z*SIZE;if(y>0)return clear(top,e,px,y,pz);
  const dx=px-e.x,dz=pz-e.z,l=Math.hypot(dx,dz)||1,k=1.8/Math.max(Math.abs(dx),Math.abs(dz),1e-6)*l,ux=dx/l,uz=dz/l;
  return clear(top,e,px+ux*k,y,pz+uz*k)||clear(top,e,px+(ux-uz>0?1.8:-1.8),y,pz+(uz+ux>0?1.8:-1.8))||clear(top,e,px+(ux+uz>0?1.8:-1.8),y,pz+(uz-ux>0?1.8:-1.8));
}
/** Walks the line cell by cell; heights change only at the borders, so the lower end within each cell decides. */
function clear(top:Float32Array,e:Eye,tx:number,ty:number,tz:number){
  const dx=tx-e.x,dy=ty-e.y,dz=tz-e.z;let i=Math.round(e.x/SIZE),j=Math.round(e.z/SIZE),t=0;
  const ti=Math.round(tx/SIZE),tj=Math.round(tz/SIZE),si=dx<0?-1:1,sj=dz<0?-1:1,qx=dx?SIZE/Math.abs(dx):Infinity,qz=dz?SIZE/Math.abs(dz):Infinity;
  let nx=dx?((i+si/2)*SIZE-e.x)/dx:Infinity,nz=dz?((j+sj/2)*SIZE-e.z)/dz:Infinity;
  for(let steps=0;steps<SPAN;steps++){
    if(i===ti&&j===tj)return true;
    const out=Math.min(nx,nz,1),low=e.y+dy*(dy<0?out:t);
    if(steps&&(!inSpan(i,j)||low<top[cellCode(i,j)]-1e-3))return false;
    if(out>=1)return true;
    t=out;if(nx<nz){i+=si;nx+=qx;}else{j+=sj;nz+=qz;}
  }
  return false;
}

/** The set to add while the visitor stands at a point of a lookout, null elsewhere. For every frame: allocates nothing. */
export function lookoutAt(plan:Pick<StructurePlan,'placed'>,sets:readonly Far[]):(x:number,z:number,y?:number)=>Far|null{
  const places=sets.flatMap(s=>{const p=plan.placed[s.placed];return p.plan.zones.filter(z=>z.kind==='lookout').flatMap(z=>z.rects.map(([minX,minZ,maxX,maxZ])=>({box:p.box({minX,minZ,maxX,maxZ}),far:s})));});
  // On the last flight and on the landings one looks over the roofs as well: from this height the whole footprint counts.
  const HIGH=2.6,around=sets.map(far=>{const {cells}=plan.placed[far.placed],xs=cells.map(c=>c.x*SIZE),zs=cells.map(c=>c.z*SIZE);return {far,minX:Math.min(...xs)-2,maxX:Math.max(...xs)+2,minZ:Math.min(...zs)-2,maxZ:Math.max(...zs)+2};});
  return (x,z,y=0)=>{for(let i=0;i<places.length;i++){const o=places[i].box;if(x>=o.minX&&x<=o.maxX&&z>=o.minZ&&z<=o.maxZ)return places[i].far;}
    if(y>HIGH)for(let i=0;i<around.length;i++){const o=around[i];if(x>=o.minX&&x<=o.maxX&&z>=o.minZ&&z<=o.maxZ)return o.far;}return null;};
}

/** Storey of the regions that hold roofs seen from above. The static field draws them only while a lookout is manned. */
export const ROOF_LEVEL=3;
type Cover={key:MaterialKey;/** height of the ridge of a lane, of a hall */ridge:number;hall:number;eave:number};
const TILES:Cover={key:'tile',ridge:.62,hall:.95,eave:.42},COVER:Partial<Record<StageId,Cover>>={
  abyss:{key:'rock',ridge:.35,hall:.7,eave:.1},circus:{key:'circusRed',ridge:.75,hall:1.05,eave:.25},orchestra:{key:'roofMetal',ridge:.7,hall:1.05,eave:.3},
  parallel:{key:'concrete',ridge:.05,hall:.05,eave:.12},ultrareal:{key:'concrete',ridge:.05,hall:.05,eave:.12}};
/** Above the slab a ceiling is made of, so that its upper side never shows through. */
const OVER_CEILING=.27,/** How far down the eave board reaches. */FASCIA=.24;

/** 屋根の海: one hipped cap per roofed cell, whose ridges, hips and valleys meet those of its neighbours by themselves:
 * the height of every point is its distance from the edge of the roofed ground. `within` leaves out what no lookout shows. */
export function* buildRoofscape(kit:Kit,layout:LayoutView,within?:(x:number,z:number)=>boolean):Generator<void>{
  const {stage}=kit;if(stage==='mountain')return;
  const cover=COVER[stage]??TILES,ceiling=(x:number,z:number)=>{const c=layout.grid.get(x+','+z) as ({h:number;kind:string;section?:string})|undefined;return !c||c.section==='structure'||openAbove(stage,c.kind)||underDeck(x,z)?0:c.h;};
  const height=new Float32Array(SPAN*SPAN);for(const c of layout.cells)if(inSpan(c.x,c.z))height[cellCode(c.x,c.z)]=ceiling(c.x,c.z);
  const {batch}=kit,{placing}=batch,{ground}=kit;let made=0;
  for(const c of layout.cells){
    if(!inSpan(c.x,c.z)||Math.abs(c.x)>62||Math.abs(c.z)>62||!height[cellCode(c.x,c.z)]||within&&!within(c.x,c.z))continue;
    // One cell at a time: a piece longer than 8 m would be filed as landscape, and landscape is never hidden.
    const t=new Roofs();cap(t,height,c.x,c.z,cover,!kit.mobile);
    // Every other piece of the world goes where its height puts it, and ends under the decks: a roof that only touches
    // one would be pressed flat. Put back before anybody else is let in.
    batch.placing=()=>({level:ROOF_LEVEL,tall:false});kit.ground=false;kit.stand(c.x,c.z);try{kit.add(t.geometry(),cover.key);}finally{batch.placing=placing;kit.ground=ground;kit.level(0);}
    made+=t.index.length/3;if(made>400){made=0;yield;}
  }
}
class Roofs{
  readonly position:number[]=[];readonly normal:number[]=[];readonly index:number[]=[];
  private seen=new Map<string,number>();
  /** Points of one flat piece are shared, so a gable costs six corners and not twenty-four. */
  triangle(a:Point,b:Point,c:Point){
    const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-6)return;nx/=l;ny/=l;nz/=l;
    for(const p of [a,b,c]){
      const id=p.n+':'+Math.round(nx*50)+','+Math.round(ny*50)+','+Math.round(nz*50);let k=this.seen.get(id);
      if(k===undefined){k=this.position.length/3;this.seen.set(id,k);this.position.push(p.x,p.y,p.z);this.normal.push(nx,ny,nz);}this.index.push(k);
    }
  }
  geometry(){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:this.position.length/3*2},(_,k)=>this.position[(k>>1)*3+(k&1)*2]/2.2),2));g.setIndex(this.index);return g;
  }
}
type Point={n:number;x:number;y:number;z:number};
/** The rim of a cell, clockwise from its north-west corner, in halves of a cell. */
const RIM=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]] as const;
function cap(out:Roofs,height:Float32Array,x:number,z:number,o:Cover,board:boolean){
  const own=height[cellCode(x,z)],same=(a:number,b:number)=>Math.abs(height[cellCode(a,b)]-own)<.3;
  // Distance to the edge in halves of a cell, at the lattice point (i,j) counted from the middle of this cell. No ridge
  // rises beyond the third. A quarter cell is named by its lower corner.
  const alike=(i:number,j:number)=>same(x+Math.floor((i+1)/2),z+Math.floor((j+1)/2));
  const depth=(i:number,j:number)=>{
    for(let r=1;r<=3;r++)for(let a=-r;a<r;a++)if(!alike(i+a,j-r)||!alike(i+a,j+r-1)||!alike(i-r,j+a)||!alike(i+r-1,j+a))return r-1;
    return 3;
  };
  const rise=(d:number)=>d<=1?d*o.ridge:o.ridge+(o.hall-o.ridge)*Math.min(1,(d-1)/2);
  const point=(n:number,i:number,j:number):Point=>{
    const d=depth(i,j);let dx=0,dz=0;
    // An edge point leans out over the side where nothing stands; against a higher house it stays flush.
    if(!d){for(const [a,b] of [[-1,-1],[0,-1],[-1,0],[0,0]]){const cx=x+Math.floor((i+a+1)/2),cz=z+Math.floor((j+b+1)/2);if(!same(cx,cz)&&height[cellCode(cx,cz)]<own){dx+=a<0?-1:1;dz+=b<0?-1:1;}}}
    return {n,x:x*SIZE+i*2+Math.sign(dx)*o.eave,y:own+OVER_CEILING+rise(d)-(dx||dz?o.eave*o.ridge/2:0),z:z*SIZE+j*2+Math.sign(dz)*o.eave};
  };
  const middle=point(8,0,0),rim=RIM.map(([i,j],n)=>point(n,i,j));
  for(let n=0;n<8;n++)out.triangle(middle,rim[(n+1)%8],rim[n]);
  if(!board)return;
  // The board under the eave, one piece per open side.
  ([[0,2,0,-1],[2,4,1,0],[4,6,0,1],[6,0,-1,0]] as const).forEach(([a,b,dx,dz],k)=>{
    if(height[cellCode(x+dx,z+dz)]>=own-.3)return;
    const p=rim[a],q=rim[b],low=(s:Point,n:number):Point=>({n,x:s.x,y:s.y-FASCIA,z:s.z}),p1=low(p,10+k*2),q1=low(q,11+k*2);
    out.triangle(p,q,q1);out.triangle(p,q1,p1);
  });
}

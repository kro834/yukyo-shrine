import * as THREE from 'three';
import {circusCeiling} from '../circus-scenery.ts';
import {DIR,UNDER_CANVAS,type Dir} from '../corridor-plans.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {NY,PX,NX,PZ,NZ} from '../static-batch.ts';
import {pieceHash,plankCrop} from '../timber-crop.ts';
import type {Cell} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

/** What lies under your feet on a bridge and over your head in every open side of the house: decks, hoods, roofs. */
export type Layout=Kit['layout'];
export type Point=readonly [x:number,y:number,z:number];
/** Metres that one repeat of a picture covers, for pieces that bring their own UVs. */
const METRE:Partial<Record<MaterialKey,number>>={tile:.3,stone:.3,rock:1/2.7,plaster:.5,concrete:1/3,roofMetal:1/2.2,circusRed:1,circusIvoryPaint:.5,parallelPaint:.5,parallelTiles:1/1.9,parallelVelvet:1/.6,steel:.3};
/** Flat pieces at any slope, gathered into one geometry a material: a bay is written in a handful of calls. */
export class Faces{
  private p:number[]=[];private n:number[]=[];private uv:number[]=[];private index:number[]=[];
  /** A flat convex polygon that shows its face to `look`. `grain`: direction of the fibres, for the photographed boards; without it the picture lies in world metres, so that it runs on across the cells. */
  add(points:readonly Point[],look:Point,scale:number,grain?:Point){
    const [a,b,c]=points,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-7)return;nx/=l;ny/=l;nz/=l;
    const turned=nx*look[0]+ny*look[1]+nz*look[2]<0;if(turned){nx=-nx;ny=-ny;nz=-nz;}
    // Along the level line of the face, then up it.
    let ex=nz,ey=0,ez=-nx;const flat=Math.hypot(ex,ez);if(flat<1e-4){ex=1;ez=0;}else{ex/=flat;ez/=flat;}if(ex+ez<0){ex=-ex;ez=-ez;}
    if(grain)[ex,ey,ez]=grain;const fx=ny*ez-nz*ey,fy=nz*ex-nx*ez,fz=nx*ey-ny*ex,first=this.p.length/3;
    const s=points.map(q=>q[0]*ex+q[1]*ey+q[2]*ez),t=points.map(q=>q[0]*fx+q[1]*fy+q[2]*fz),s0=Math.min(...s),s1=Math.max(...s),t0=Math.min(...t),t1=Math.max(...t);
    const hash=pieceHash(a[0]+c[0],a[1]+c[1],a[2]+c[2]),[low,high]=plankCrop(hash),reach=Math.min(.86,Math.max(.12,(s1-s0)*.3)),start=.05+hash*7%1*(.9-reach);
    points.forEach((q,i)=>{this.p.push(...q);this.n.push(nx,ny,nz);if(grain)this.uv.push(start+(s[i]-s0)/Math.max(s1-s0,.001)*reach,low+(t[i]-t0)/Math.max(t1-t0,.001)*(high-low));else this.uv.push(s[i]*scale,t[i]*scale);});
    for(let i=2;i<points.length;i++)if(turned)this.index.push(first,first+i,first+i-1);else this.index.push(first,first+i-1,first+i);
  }
  get empty(){return !this.index.length;}
  geometry(){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.userData.surfaceUV='authored';return g;
  }
}
/** One set of faces a material, written into the batch by `done`. */
export function sheets(kit:Kit){
  const all=new Map<MaterialKey,Faces>();
  return {
    face(key:MaterialKey,points:readonly Point[],look:Point,grain?:Point){let f=all.get(key);if(!f)all.set(key,f=new Faces());f.add(points,look,METRE[key]??.5,grain);},
    done(){for(const [key,f] of all)if(!f.empty)kit.add(f.geometry(),key);all.clear();},
  };
}
export type Sheets=ReturnType<typeof sheets>;

export const roofedStage=(stage:StageId)=>stage==='abyss'||stage==='orchestra'||stage==='ultrareal';
export const cellUnderDeck=(x:number,z:number)=>underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2);
/** A lane or a field under the night: there is no ceiling, and no roof is put over it. */
export const openLane=(stage:StageId,c:Cell)=>!roofedStage(stage)&&(c.kind==='yokocho'||c.kind==='field')&&!cellUnderDeck(c.x,c.z);
/** Height that a cell's roof stands on: the upper end of its floor, so that a climbing gallery wears a stepped roof. */
export function crest(layout:Layout,cx:number,cz:number){
  const floor=layout.relief.plane(cx,cz),x=cx*4,z=cz*4;return Math.max(floor(x-2,z),floor(x+2,z),floor(x,z-2),floor(x,z+2));
}

/** One side of a walkable cell that is open to a garden. At a `mouth` the way leads out into the first court: no rail, but the roof runs on over it. */
export type OpenEdge={x:number;z:number;dir:Dir;garden:number;bay:'rail'|'lattice'|'mouth'};
/** The roof over one cell: `level` is the ground it stands on, `h` its ceiling, `rise` how far the ridge lies above the eaves. */
export type Cover={x:number;z:number;level:number;h:number;rise:number;/** The cell has no ceiling of its own: the roof brings one. */ceiling:boolean;/** A deck is so close that the eaves may not stand out. */tight:boolean;edges:readonly OpenEdge[]};
export const EAVE=.08,OVERHANG=.35;
const RIDGE=1.47,LOW_RIDGE=.42,/** Ceiling of a roofed bridge that crosses a lane without one. */BRIDGE=3.45;
const known=new WeakMap<object,{edges:ReadonlyMap<string,readonly OpenEdge[]>;covers:ReadonlyMap<string,Cover>}>();
/** Which cells are open to a garden, on which sides, and which of them wear a roof. */
export function openSides(layout:Layout){
  const old=known.get(layout.plan);if(old)return old;
  // The circus hangs its cloth over lanes and fields too, at a height of its own.
  const {stage}=layout,tent=stage==='circus',edges=new Map<string,OpenEdge[]>(),covers=new Map<string,Cover>();
  for(const e of layout.plan.edges){if(UNDER_CANVAS.has(layout.plan.gardens[e.garden]?.motif))continue;const k=e.x+','+e.z,list=edges.get(k);if(list)list.push(e);else edges.set(k,[e]);}
  // The way out to the gate of the first court has no edge in the plan, but the eaves of the house run on over it.
  const court=layout.structures?.placed.find(p=>p.kind==='court'),yard=court&&layout.plan.gardens.find(g=>g.cells.some(([x,z])=>layout.structures!.at(x,z)===court.index));
  if(court&&yard)for(const c of layout.cells)for(const d of [0,1,2,3] as const){
    const x=c.x+DIR[d][0],z=c.z+DIR[d][1],k=c.x+','+c.z;if(c.section==='structure'||c.section==='room'||layout.structures!.at(c.x,c.z)>=0||layout.structures!.at(x,z)!==court.index||!layout.grid.has(x+','+z)||!layout.joined!(c.x,c.z,x,z))continue;
    const e:OpenEdge={x:c.x,z:c.z,dir:d,garden:yard.id,bay:'mouth'},list=edges.get(k);if(list)list.push(e);else edges.set(k,[e]);
  }
  for(const c of layout.cells){
    const k=c.x+','+c.z,own=edges.get(k)??[],bridge=c.section==='bridge',open=openLane(stage,c)&&!tent;
    if(c.sky||c.section==='structure'||!bridge&&(!own.length||open))continue;
    const deck=cellUnderDeck(c.x,c.z),low=deck||roofedStage(stage);if(low&&!bridge)continue;
    const h=open?Math.min(c.h,BRIDGE):tent?circusCeiling(c):c.h,rise=low?Math.min(LOW_RIDGE,deck?4.42-h-EAVE:1):RIDGE;if(rise<.1)continue;
    let tight=false;for(let i=-1;i<=1&&!tight;i++)for(let j=-1;j<=1;j++)if(cellUnderDeck(c.x+i,c.z+j)){tight=true;break;}
    covers.set(k,{x:c.x,z:c.z,level:crest(layout,c.x,c.z),h,rise,ceiling:open,tight,edges:own});
  }
  const made={edges,covers};known.set(layout.plan,made);return made;
}
/** Every cell, as 'x,z', whose top this file decides: those that a roof of the galleries and bridges covers, and the planks that
 * have nothing above them but the night. A roofscape for the lookouts leaves them out. */
export const roofedCells=(layout:Layout):ReadonlySet<string>=>new Set([...openSides(layout).covers.keys(),...layout.cells.filter(c=>c.sky).map(c=>c.x+','+c.z)]);
/** Whether eaves may stand out over the far side of this edge. A structure fills its garden cells itself; only the first court stays water up to the rail. */
export const free=(layout:Layout,e:Pick<OpenEdge,'x'|'z'|'dir'>)=>vacant(layout,e.x+DIR[e.dir][0],e.z+DIR[e.dir][1]);
export function vacant(layout:Layout,x:number,z:number){const s=layout.structures?.at(x,z)??-1;return s<0||layout.structures!.placed[s].kind==='court';}

/** How the roof meets what is next to it: the ridge runs on, ends in a gable, steps down, runs against something higher, or the slope comes down to an eave or to the back. */
type Side='ridge'|'gable'|'step'|'into'|'eave'|'back';
const UP:Point=[0,1,0],DOWN:Point=[0,-1,0];
export type RoofSkin={roof:MaterialKey;gable:MaterialKey;soffit:MaterialKey;/** Covered with rows of tiles. */rows:boolean};
/** Main roof of one cell: ridge over the middle of the way, hips and valleys where it turns, a gable where it ends. */
export function buildRoof(kit:Kit,cover:Cover,skin:RoofSkin){
  const {covers}=openSides(kit.layout),{x:cx,z:cz,rise:H,h}=cover,x=cx*4,z=cz*4,base=h+EAVE,out=sheets(kit);
  const next=(d:Dir)=>covers.get((cx+DIR[d][0])+','+(cz+DIR[d][1])),height=(c:Cover)=>c.level+c.h,like=(a:Cover|undefined)=>!!a&&Math.abs(height(a)-height(cover))<.02&&Math.abs(a.rise-H)<.02;
  const faces=(c:Cover|undefined,d:Dir)=>!!c?.edges.some(e=>e.dir===d);
  const sides=([0,1,2,3] as const).map((d):Side=>{
    if(faces(cover,d))return free(kit.layout,{x:cx,z:cz,dir:d})?'eave':'back';const n=next(d);
    // A flatter roof with its eaves at the same height, as beside a deck, leaves the gable of this one bare above it.
    if(like(n))return n!.tight===cover.tight?'ridge':'gable';if(n)return Math.abs(height(n)-height(cover))<.02?n.rise<H-.02?'gable':'into':height(n)<height(cover)?'step':'into';
    return !kit.layout.grid.has((cx+DIR[d][0])+','+(cz+DIR[d][1]))||faces(cover,(d^1) as Dir)?'back':'gable';
  });
  const over=cover.tight?0:OVERHANG,far=(d:Dir)=>sides[d]==='eave'?2+over:2,runs=(d:Dir)=>sides[d]!=='eave'&&sides[d]!=='back',valley=H*over/(2+over);
  /** A point `a` metres towards side d and `b` towards side e. */
  const at=(d:Dir,a:number,e:Dir,b:number,y:number):Point=>[x+DIR[d][0]*a+DIR[e][0]*b,base+y,z+DIR[d][1]*a+DIR[e][1]*b];
  const corner=(d:Dir,e:Dir):Point=>{
    if(!runs(d)||!runs(e))return at(d,far(d),e,far(e),0);
    if(sides[d]!=='ridge'||sides[e]!=='ridge')return at(d,2,e,2,0);
    const diagonal=covers.get((cx+DIR[d][0]+DIR[e][0])+','+(cz+DIR[d][1]+DIR[e][1]));return at(d,2,e,2,like(diagonal)?H:faces(next(d),e)?valley:0);
  };
  const STEP=2.006,middle=(d:Dir):Point=>runs(d)?at(d,2,d,0,H):at(d,far(d),d,0,0),centre=at(0,0,0,0,H),slope=(...p:Point[])=>out.face(skin.roof,p,UP);
  const along=([0,2] as const).find(d=>runs(d)&&runs((d^1) as Dir)&&!runs((d^2) as Dir)&&!runs((d^3) as Dir));
  if(along!==undefined){const back=(along^1) as Dir;for(const e of [along^2,along^3] as Dir[])slope(middle(along),corner(along,e),corner(back,e),middle(back));}
  else for(const d of [0,1] as const)for(const e of [2,3] as const){const c=corner(d,e);slope(centre,middle(d),c);slope(centre,middle(e),c);}
  for(const d of [0,1,2,3] as const){
    const l=(d^2) as Dir,r=(d^3) as Dir,look:Point=[DIR[d][0],0,DIR[d][1]];
    if(sides[d]==='gable'||sides[d]==='step'){
      out.face(skin.gable,[corner(d,l),middle(d),corner(d,r)],look);
      // Over the lower roof next door the step of the wall shows, before the strip that the higher ceiling hangs down there.
      if(sides[d]==='step'){const drop=Math.min(height(cover)-height(next(d)!),2.6);out.face(skin.gable,[at(d,STEP,l,2,0),at(d,STEP,r,2,0),at(d,STEP,r,2,-drop),at(d,STEP,l,2,-drop)],look);}
    }
    if(sides[d]!=='eave'||!over)continue;
    // In a corner of the garden the eaves of both sides meet in a valley over it, whatever closes the corner behind them: each ends where the other one begins.
    const turn=(e:Dir)=>{const n=covers.get((cx+DIR[e][0]+DIR[d][0])+','+(cz+DIR[e][1]+DIR[d][1]));return !faces(next(e),d)&&like(n)&&n!.tight===cover.tight&&faces(n,(e^1) as Dir);};
    // The slope next door ends at the wall and is steeper for it: the wedge between the two is closed.
    for(const e of [l,r])if(sides[e]==='ridge'&&!faces(next(e),d)&&!like(covers.get((cx+DIR[e][0]+DIR[d][0])+','+(cz+DIR[e][1]+DIR[d][1]))))out.face(skin.gable,[at(e,2,d,0,H),at(e,2,d,2+over,0),at(e,2,d,2,0)],[DIR[e][0],0,DIR[e][1]]);
    const [a,b]=[l,r].map(e=>({e,t:runs(e)?turn(e)?2-over:2:far(e)}));
    out.face(skin.soffit,[at(a.e,2,d,2,0),at(a.e,a.t,d,2+over,0),at(b.e,b.t,d,2+over,0),at(b.e,2,d,2,0)],DOWN,[DIR[l][0],0,DIR[l][1]]);
    out.face(skin.soffit,[at(a.e,a.t,d,2+over+.004,-.09),at(a.e,a.t,d,2+over+.004,.03),at(b.e,b.t,d,2+over+.004,.03),at(b.e,b.t,d,2+over+.004,-.09)],look,[DIR[l][0],0,DIR[l][1]]);
  }
  if(!kit.mobile){
    // Rows of round tiles run down every slope that one can see; at a hip each ends where the slope does.
    kit.level(cover.level);out.done();kit.air='garden';
    for(const d of [0,1,2,3] as const)if(sides[d]==='eave'&&skin.rows)for(let i=0;i<6;i++){
      const t=(i+.5)*4/6-2,e=(t<0?d^2:d^3) as Dir,a=Math.abs(t),from=runs(e)?0:a*far(d)/far(e),end=far(d),high=(u:number)=>H*(1-u/end),W=.07,T=.06;
      for(const s of [-1,1])out.face(skin.roof,[at(d,from,e,a+s*W,high(from)),at(d,from,e,a,high(from)+T),at(d,end,e,a,T),at(d,end,e,a+s*W,0)],[DIR[e][0]*s,.5,DIR[e][1]*s]);
    }
    out.done();kit.air=null;
    /** The row of tiles that rides on the ridge: it draws the line of the house against the sky. */
    const W=.11,T=.13,arm=(d:Dir,from:number)=>{const e=(d^2) as Dir,f=(d^3) as Dir;for(const [s,o] of [[e,f],[f,e]] as const)out.face(skin.roof,[at(d,from,s,W,H-.06),at(d,2,s,W,H-.06),at(d,2,s,W,H+T),at(d,from,s,W,H+T)],[DIR[s][0],0,DIR[s][1]]);out.face(skin.roof,[at(d,from,e,W,H+T),at(d,2,e,W,H+T),at(d,2,f,W,H+T),at(d,from,f,W,H+T)],UP);};
    if(along!==undefined)arm(along,-2);else for(const d of [0,1,2,3] as const)if(runs(d))arm(d,0);
  }
  kit.level(cover.level);out.done();
  if(cover.ceiling){
    // A bridge between two lanes brings its own boards overhead; they follow the floor like any ceiling.
    kit.stand(cx,cz);kit.box(x,h+.03,z,4,.06,4,'dark',NY);for(const s of [-1,1])kit.box(x+s*1.1,h-.05,z,.1,.1,4,'wood',NY|PX|NX);
  }
}

/** Where a hood ends: it runs on, meets its neighbour round a corner of the house, or in a corner of the garden, or simply stops. */
export type HoodEnd={/** Metres that its lip is longer than its root. */lip:number;closed:boolean};
export type HoodSkin={top:MaterialKey;under:MaterialKey;rafter:MaterialKey};
/** 庇: the sloping hood of boards over the outside of an open side. Written in the edge frame, on `kit.level`. `point` turns
 * (t, u) into the world, `outward` is the direction it looks to. */
export function buildHood(kit:Kit,frame:{point(t:number,u:number):[number,number];dx:number;dz:number},root:number,reach:number,drop:number,left:HoodEnd,right:HoodEnd,skin:HoodSkin){
  const {dx,dz,point}=frame,out=sheets(kit),P=(t:number,y:number,u:number):Point=>{const [px,pz]=point(t,u);return [px,y,pz];},THICK=.035;
  const [rx,rz]=[-dz||0,dx],side:Point=[rx,0,rz],back:Point=[-side[0],0,-side[2]],outward:Point=[dx,0,dz],inward:Point=[-dx||0,0,-dz||0],fall=drop/reach;
  const a=(u:number)=>-2-left.lip*(u-2)/reach,b=(u:number)=>2+right.lip*(u-2)/reach,y=(u:number)=>root-(u-2)*fall,lip=2+reach,courses=kit.mobile||reach<.5?1:2;
  // Boards lie across the slope and lap like scales: each course ends a finger above the next.
  for(let i=0;i<courses;i++){const u0=2+reach*i/courses,u1=2+reach*(i+1)/courses,lift=i<courses-1?.028:0,l=P(a(u1),y(u1)+lift,u1),r=P(b(u1),y(u1)+lift,u1);out.face(skin.top,[P(a(u0),y(u0),u0),P(b(u0),y(u0),u0),r,l],UP,side);if(lift)out.face(skin.top,[l,r,P(b(u1),y(u1),u1),P(a(u1),y(u1),u1)],outward,side);}
  out.face(skin.under,[P(-2,y(2)-THICK,2),P(2,y(2)-THICK,2),P(b(lip),y(lip)-THICK,lip),P(a(lip),y(lip)-THICK,lip)],DOWN,side);
  const L=a(lip),R=b(lip),top=y(lip)+.05,foot=y(lip)-.05;
  out.face(skin.rafter,[P(L,foot,lip),P(R,foot,lip),P(R,top,lip),P(L,top,lip)],outward,side);out.face(skin.rafter,[P(L,foot,lip-.03),P(R,foot,lip-.03),P(R,top,lip-.03),P(L,top,lip-.03)],inward,side);
  out.face(skin.rafter,[P(L,foot,lip-.03),P(R,foot,lip-.03),P(R,foot,lip),P(L,foot,lip)],DOWN,side);
  for(const [end,t,look] of [[left,-2,back],[right,2,side]] as const)if(end.closed)out.face(skin.rafter,[P(t,root,2),P(t,root-.13,2),P(t,foot,lip),P(t,top,lip)],look,outward);
  out.done();
  // Rafters are fine work: from far away nobody misses them.
  const air=kit.air,step=kit.mobile?1:.5,DEEP=.09,HALF=.035;kit.air='garden';
  for(let t=-2+step/2;t<2;t+=step){
    const short=(e:HoodEnd,room:number)=>e.lip<0?Math.min(1,room/reach):1,end=2+reach*Math.min(short(left,t+2),short(right,2-t))-.03;if(end<2.2)continue;
    // They taper outwards and end behind the board of the lip: seen from a garden a deeper one would be an open trough.
    const y0=y(2)-THICK,y1=y(end)-THICK,tip=Math.min(DEEP,Math.max(.02,y1-y(lip)+.045+(end<lip-.05?DEEP:0)));
    // Two faces that meet in an edge below: at this size nobody can tell them from three.
    for(const s of [-1,1])out.face(skin.rafter,[P(t+s*HALF,y0,2),P(t,y0-DEEP,2),P(t,y1-tip,end),P(t+s*HALF,y1,end)],[side[0]*s,-.4,side[2]*s],outward);
  }
  out.done();kit.air=air;
}

/** Whether one walks along x here. At a bend the planks keep the direction of the way that leads in from the west or east. */
const walksAlongX=(layout:Layout,c:Cell)=>{const has=(dx:number,dz:number)=>layout.grid.has((c.x+dx)+','+(c.z+dz)),x=+has(1,0)+ +has(-1,0),z=+has(0,1)+ +has(0,-1);return x>=z;};
/** Planks across the way, the two beams that carry them, and nothing under them but water. */
export function buildDeck(kit:Kit,c:Cell){
  const {layout,batch,mobile}=kit,x=c.x*4,z=c.z*4,alongX=walksAlongX(layout,c),count=mobile?9:18,step=4/count,from=(alongX?x:z)-2,across=(alongX?z:x)-2;
  kit.stand(c.x,c.z);
  for(let i=0;i<count;i++){
    const a=from+i*step,b=a+step,hash=pieceHash(a,across,5.3),[low,high]=plankCrop(pieceHash(across,a,8.7)),flip=hash*13%1>.5,start=.04+hash*.1;
    const uv=(way:number,wide:number):[number,number]=>{const t=(wide-across)/4;return [start+.82*(flip?1-t:t),low+(high-low)*(way-a)/step];};
    // board() takes x before z.
    if(alongX)batch.board('planks',1,1,0,[a,across],[b,across+4],[a,across,b,across+4],(px,pz)=>uv(px,pz));
    else batch.board('planks',1,1,0,[across,a],[across+4,b],[across,a,across+4,b],(px,pz)=>uv(pz,px));
  }
  kit.box(x,-.06,z,4,.04,4,'dark',NY);
  if(!mobile)for(const s of [-1.05,1.05])kit.box(x+(alongX?0:s),-.2,z+(alongX?s:0),alongX?4:.2,.26,alongX?.2:4,'dark',NY|(alongX?s>0?PZ:NZ:s>0?PX:NX));
}

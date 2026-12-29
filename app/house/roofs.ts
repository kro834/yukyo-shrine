import {DIR,UNDER_CANVAS,band} from '../corridor-plans.ts';
import {parallelOpen} from '../parallel-world.ts';
import type {Kit} from '../build-kit.ts';
import {ROOF_LEVEL} from '../structures/look.ts';
import type {MaterialKey} from '../world-materials.ts';
import {EAVE,cellUnderDeck,crest,openLane,openSides,roofedStage,sheets,type Point} from './bridges.ts';
import {facadeSkin} from './facades.ts';
import {Sheet,chance} from './ground-plan.ts';
import type {Eye} from './roofs-eyes.ts';
import {tiles,type Tiles} from './roofs-rows.ts';
import {raiseVents} from './roofs-lights.ts';
/** 屋根の海: the house as one sees it from a tower. Every ceiling used to wear a lid at its own height, and between two lids one looked into the rooms.
 * Here each part of a building has one low roof, from its eaves over all its rooms; where a hall stands higher a wall closes the
 * step, and what nobody can enter lies under the same roof as the rest. Drawn only while somebody stands up there. */
const SPAN=128,HALF=64,at=(x:number,z:number)=>(x+HALF)*SPAN+z+HALF,STEP=[SPAN,-SPAN,1,-1] as const;
/** Metres from an eye within which everything is closed, whether a ray finds it or not, and within which rows of tiles stand close. */
export const CLOSED=45;const ROWS=26,
/** Ceilings that lie no farther apart than this share a roof. */TOGETHER=1.3,
/** Height over the eaves by the distance from the edge, in halves of a cell; the first two are those of the roof that a front has towards its garden. */RISE=[.219,1.47,1.66,1.82,1.94,2.0] as const,
/** What the sea keeps below the roofs of galleries and fronts, so that no two faces lie in one plane. */BELOW=.06,/** What it lies above the slope that a front already has: from the garden that one is a pale edge under the night, from a tower it would be a field of snow among dark roofs. */OVER=.04,OUT=.4,LIP=.35,TOP=3;
export type RoofSkin={/** The slopes, dark and wet: a sea of roofs is no snow field. */pan:MaterialKey;/** What rides on ridges and hips, paler, for it draws the lines of the house. */roof:MaterialKey;/** The round tiles between them. */rib:MaterialKey;wall:MaterialKey;post:MaterialKey;/** Metres between two rows, half their width, their height. */row:readonly [number,number,number]|null;/** Share of the rise: tin and concrete lie flatter than tiles. */flat:number};
const skinOf=(kit:Kit):RoofSkin=>{const s=facadeSkin(kit.stage,undefined);return kit.parallel?{pan:'concrete',roof:'concrete',rib:'concrete',wall:'parallelPaint',post:'steel',row:null,flat:.12}:s.roof==='tile'||s.roof==='stone'?{pan:'stone',roof:'tile',rib:'tile',wall:s.panel,post:s.frame,row:[.5,.1,.1],flat:1}:{pan:s.roof,roof:s.roof,rib:s.roof,wall:s.panel,post:s.frame,row:[.8,.035,.07],flat:.8};};
type Field={/** Eaves over the storey's zero. */base:Float32Array;/** Which roof a cell belongs to, 0 for none. */part:Int32Array;/** Sides, one bit each, on which a front towards a garden brings a roof and a wall of its own. */front:Uint8Array;/** Tops that somebody else closes: galleries, bridges, tin caps; NaN elsewhere. */other:Float32Array;/** Nothing stands here at all. */bare:Uint8Array;/** Highest eaves of every part. */high:number[]};

/** Heights and parts of all roofs of a layout, without a picture. `closed`: cells whose top is somebody else's. */
export function roofField(kit:Pick<Kit,'layout'|'stage'>,closed:ReadonlySet<string>):Field{const all=measure(kit,closed);for(;;){const step=all.next();if(step.done)return step.value;}}
function* measure({layout,stage}:Pick<Kit,'layout'|'stage'>,closed:ReadonlySet<string>):Generator<void,Field>{
  const {plan,relief,structures}=layout,n=SPAN*SPAN,base=new Float32Array(n).fill(NaN),other=new Float32Array(n).fill(NaN),part=new Int32Array(n),front=new Uint8Array(n),bare=new Uint8Array(n),{covers}=openSides(layout);
  const garden=new Set<number>(),low=new Set(plan.lowered.map(c=>at(c.x,c.z)));for(const g of plan.gardens)for(const [x,z] of g.cells)garden.add(at(x,z));
  const taken=(x:number,z:number)=>(structures?.at(x,z)??-1)>=0;
  for(const c of layout.walked){
    const i=at(c.x,c.z),k=c.x+','+c.z,cover=covers.get(k);
    if(cover){other[i]=cover.level+cover.h+EAVE;continue;}
    if(c.section==='structure'||taken(c.x,c.z)||c.sky||cellUnderDeck(c.x,c.z)||(stage==='parallel'?parallelOpen(c.kind):stage!=='circus'&&openLane(stage,c)))continue;
    const top=crest(layout,c.x,c.z)+Math.max(c.h,3.45);if(closed.has(k)){other[i]=top+.24;continue;}base[i]=top+EAVE;
  }
  for(const w of layout.walls)if(w.garden!==undefined&&!w.open)front[at(Math.round((w.x+w.insideX*2)/4),Math.round((w.z+w.insideZ*2)/4))]|=1<<DIR.findIndex(([dx,dz])=>dx===-w.insideX&&dz===-w.insideZ);
  yield;
  // Behind the far side of a garden there is a house that nobody can enter: two cells deep it lies under a roof as well.
  const free=(x:number,z:number)=>{const i=at(x,z);return !layout.grid.has(x+','+z)&&!garden.has(i)&&!low.has(i)&&!taken(x,z)&&!cellUnderDeck(x,z)&&!(band(x)&&band(z))&&!DIR.some(([dx,dz])=>taken(x+dx,z+dz));};
  const mass=new Map<number,number>();
  for(const b of plan.backs){if(b.garden<0||b.dyke||UNDER_CANVAS.has(plan.gardens[b.garden].motif))continue;const x=b.x+DIR[b.dir][0],z=b.z+DIR[b.dir][1];if(!free(x,z))continue;const i=at(x,z),y=relief.gardens[b.garden].eaves+TOP+EAVE;mass.set(i,Math.min(mass.get(i)??Infinity,y));front[i]|=1<<(b.dir^1);}
  let rim=[...layout.walked.map(c=>at(c.x,c.z)).filter(i=>base[i]===base[i]||other[i]===other[i]),...mass.keys()];for(const [i,y] of mass)base[i]=y;
  for(let ring=0;ring<2;ring++){const next=new Map<number,number>();for(const i of rim)for(const s of STEP){const j=i+s,x=Math.floor(j/SPAN)-HALF,z=j%SPAN-HALF;if(base[j]===base[j]||Math.abs(x)>47||Math.abs(z)>47||!free(x,z))continue;const y=base[i]===base[i]?base[i]:other[i];next.set(j,Math.min(next.get(j)??Infinity,y));}for(const [j,y] of next)base[j]=y;rim=[...next.keys()];}
  yield;for(let i=0;i<n;i++)if(base[i]!==base[i]&&other[i]!==other[i])bare[i]=1;
  // From the lowest cell upwards: a part takes in whatever hangs together and is not a storey higher.
  const high=[0],order=[...base.keys()].filter(i=>base[i]===base[i]).sort((a,b)=>base[a]-base[b]||a-b);
  for(const first of order){if(part[first])continue;const id=high.length,list=[first];part[first]=id;let top=base[first];for(const i of list){top=Math.max(top,base[i]);for(const s of STEP){const j=i+s;if(base[j]===base[j]&&!part[j]&&base[j]<=base[first]+TOGETHER){part[j]=id;list.push(j);}}}high.push(top);}
  return {base,part,front,other,bare,high};
}
/** Surface of the sea: heights at the corners, the middles of the sides and the middle of every cell. */
export function roofHeights(field:Field,flat:number){
  const {base,part,front,high}=field;
  const joined=(id:number,j:number)=>part[j]===id||part[j]>0&&high[part[j]]>high[id]+.3;
  /** Halves of a cell from the lattice point to the nearest edge of the part. */
  const depth=(id:number,x:number,z:number,i:number,j:number)=>{
    const own=(a:number,b:number)=>joined(id,at(x+Math.floor((a+1)/2),z+Math.floor((b+1)/2)));
    for(let r=1;r<RISE.length;r++)for(let a=-r;a<r;a++)if(!own(i+a,j-r)||!own(i+a,j+r-1)||!own(i-r,j+a)||!own(i+r-1,j+a))return r-1;return RISE.length-1;
  };
  /** Height at the lattice point (i,j), counted from the middle of the cell in halves of it. Up to four cells of a part ask for the same one. */
  const kept=new Map<number,number>(),height=(x:number,z:number,i:number,j:number)=>{const k=part[at(x,z)]*262144+(2*(x+HALF)+i)*512+2*(z+HALF)+j;let y=kept.get(k);if(y===undefined)kept.set(k,y=raw(x,z,i,j));return y;};
  const raw=(x:number,z:number,i:number,j:number)=>{
    const id=part[at(x,z)],d=depth(id,x,z,i,j);let y=0,n=0,least=Infinity;
    for(const [a,b] of [[-1,-1],[0,-1],[-1,0],[0,0]] as const){const k=at(x+Math.floor((i+a+1)/2),z+Math.floor((j+b+1)/2));if(part[k]!==id)continue;if(front[k])least=Math.min(least,base[k]);y+=high[id];n++;}
    return (least<Infinity?d<2?least:Math.max(least,(least+y/n)/2):y/n)+RISE[d]*flat+(least<Infinity&&d<2?OVER:-BELOW);
  };
  return {height,depth};
}
/** The rim of a cell, clockwise from its north-west corner, in halves of a cell. */
const RIM=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]] as const;
const UP:Point=[0,1,0];
/** Whatever is added in here is drawn only while somebody stands on a tower. */
function onRoofs(kit:Kit,add:()=>void){const {batch,ground,air}=kit,{placing}=batch;batch.placing=()=>({level:ROOF_LEVEL,tall:false});kit.ground=false;kit.air=null;try{add();}finally{batch.placing=placing;kit.ground=ground;kit.air=air;}}
function* aloft(kit:Kit,pieces:Iterable<()=>void>):Generator<void>{for(const p of pieces){onRoofs(kit,p);yield;}}
/** All of it for the eyes of the towers. `shown`: what a ray from up there reaches farther out. */
export function* raiseRoofs(kit:Kit,eyes:readonly Eye[],closed:ReadonlySet<string>,shown:(x:number,z:number)=>boolean):Generator<void>{
  if(!eyes.length||kit.mountain||roofedStage(kit.stage))return;
  const field=yield* measure(kit,closed),skin=skinOf(kit),{height}=roofHeights(field,skin.flat),{base,part,other,bare,high}=field;yield;
  const out=tiles(kit),near=(x:number,z:number)=>eyes.reduce((d,e)=>Math.min(d,Math.hypot(e.x-x*4,e.z-z*4)),Infinity);let made=0;
  for(let i=0;i<part.length;i++){
    const id=part[i];if(!id)continue;const x=Math.floor(i/SPAN)-HALF,z=i%SPAN-HALF,d=near(x,z);if(d>CLOSED&&!shown(x,z))continue;
    const X=x*4,Z=z*4,point=(a:number,b:number):Point=>[X+a*2,height(x,z,a,b),Z+b*2],middle=point(0,0),rim=RIM.map(([a,b])=>point(a,b)),pitch=!skin.row||d>=CLOSED?0:kit.mobile?d<ROWS?skin.row[0]*2:0:d<ROWS?skin.row[0]:skin.row[0]*2;
    for(let k=0;k<8;k++){const a=rim[k],b=rim[(k+1)%8];out.face(skin.pan,[middle,b,a],UP);if(pitch)out.lay(skin.rib,[pitch,skin.row![1],skin.row![2]],middle,b,a);made+=pitch?4:1;}
    if(d<CLOSED)ridges(out,skin.roof,middle,rim);
    for(const [k,[dx,dz]] of DIR.entries()){
      const j=at(x+dx,z+dz);if(part[j]===id||part[j]&&high[part[j]]>high[id]+.3)continue;
      // Corner, middle, corner of this side, from left to right for whoever looks at it from outside.
      const [l,m,r]=([[4,3,2],[0,7,6],[6,5,4],[2,1,0]] as const)[k].map(q=>rim[q]),look:Point=[dx,0,dz],along:Point=[dz,0,-dx||0],own=base[i],there=part[j]?high[part[j]]:other[j]===other[j]?other[j]:NaN;
      const to=(p:Point,u:number,y:number):Point=>[p[0]+dx*u,y,p[2]+dz*u];
      // Towards a garden the front has its eaves already; elsewhere ours hang over, with a board under their edge.
      // Behind a front ours is hidden, and closes whatever a high hall shows over it.
      const eaves=!(field.front[i]>>k&1)&&bare[j]===1,foot=there===there?Math.min(there-.35,own-.3):own-(bare[j]?4.6:.5);
      // Over a front they run on to the lip of its eaves.
      if(field.front[i]>>k&1&&bare[j])for(const [p,q,e] of [[l,r,to(l,LIP,l[1]-LIP*1.47/(2+LIP))],[r,to(r,LIP,r[1]-LIP*1.47/(2+LIP)),to(l,LIP,l[1]-LIP*1.47/(2+LIP))]] as const){out.face(skin.pan,[p,q,e],UP);if(pitch)out.lay(skin.rib,[pitch,skin.row![1],skin.row![2]],p,q,e);}
      if(eaves){const fall=.2*skin.flat;out.face(skin.pan,[l,r,to(r,OUT,r[1]-fall),to(l,OUT,l[1]-fall)],UP);out.face(skin.post,[to(l,OUT,l[1]-fall-.16),to(r,OUT,r[1]-fall-.16),to(r,OUT,r[1]-fall),to(l,OUT,l[1]-fall)],look,along);out.face(skin.post,[to(l,.02,l[1]-.1),to(r,.02,r[1]-.1),to(r,OUT,r[1]-fall-.15),to(l,OUT,l[1]-fall-.15)],[0,-1,0],along);}
      for(const [a,b] of [[l,m],[m,r]] as const)if(Math.max(a[1],b[1])>foot+.02)out.face(skin.wall,[to(a,.02,foot),to(b,.02,foot),to(b,.02,b[1]),to(a,.02,a[1])],look);
      // A step between two storeys is a wall like any other: posts, and a rail under the eaves.
      const step=there===there?l[1]-foot:0;if(step>1&&d<CLOSED&&!kit.mobile)for(const [p,s] of [[l,1],[m,0],[r,-1]] as const){const w=.07,ox=along[0]*s*w,oz=along[2]*s*w;out.face(skin.post,[[p[0]+dx*.06+ox-along[0]*w,foot,p[2]+dz*.06+oz-along[2]*w],[p[0]+dx*.06+ox+along[0]*w,foot,p[2]+dz*.06+oz+along[2]*w],[p[0]+dx*.06+ox+along[0]*w,p[1]-.05,p[2]+dz*.06+oz+along[2]*w],[p[0]+dx*.06+ox-along[0]*w,p[1]-.05,p[2]+dz*.06+oz-along[2]*w]],look);}
      // Up here somebody still has a light on, behind paper that nobody down there has ever seen.
      if(step>1.5&&d<CLOSED){const lit=chance(x,z,k+83)<.45,w=.85,low=foot+.62,high=Math.min(low+1,m[1]-.35),Q=(t:number,y:number,u:number):Point=>[m[0]+along[0]*t+dx*u,y,m[2]+along[2]*t+dz*u];if(high-low>.4){
        out.face(lit?kit.stage==='circus'?'circusGlow':'washiLit':'paper',[Q(-w,low,.05),Q(w,low,.05),Q(w,high,.05),Q(-w,high,.05)],look);
        for(const t of kit.mobile?[0]:[-.45,.45])for(const c of [-1,1])out.face(skin.post,[Q(c*w/2+t*w*.5-.02,low,.07),Q(c*w/2+t*w*.5+.02,low,.07),Q(c*w/2+t*w*.5+.02,high,.07),Q(c*w/2+t*w*.5-.02,high,.07)],look);
        for(const y of [low-.05,high+.05])out.face(skin.post,[Q(-w-.1,y-.06,.08),Q(w+.1,y-.06,.08),Q(w+.1,y+.06,.08),Q(-w-.1,y+.06,.08)],look);}}
      made+=4;
    }
    // Everything else goes where its height puts it and ends under the decks: a roof that only touches one would be pressed flat.
    onRoofs(kit,()=>{kit.level(0);out.done();});
    if(made>64){made=0;yield;}
  }
  const deep=(x:number,z:number)=>{const id=part[at(x,z)];return id>0&&DIR.every(([dx,dz])=>part[at(x+dx,z+dz)]===id&&!field.front[at(x+dx,z+dz)])&&!field.front[at(x,z)];};
  yield* aloft(kit,raiseVents(kit,eyes,skin,deep,(x,z)=>height(x,z,0,0)));yield* raiseCanopy(kit,near);yield* raiseVerges(kit,eyes,skin);kit.level(0);
}
/** The row that rides on every ridge and hip: it draws the lines of the house. */
function ridges(out:Tiles,key:MaterialKey,m:Point,rim:readonly Point[]){
  const W=.12,T=.13;
  for(let k=0;k<8;k++){
    const e=rim[k],l=rim[(k+7)%8],r=rim[(k+1)%8],bend=k%2?(l[1]+r[1])/2:(l[1]+r[1])/2+(m[1]-m[1]),mid=(m[1]+e[1])/2;
    // Higher along the arm than on either side of it.
    const side=k%2?bend:(l[1]+r[1])/2;if(mid-side<(k%2?.35:.12))continue;
    const dx=e[0]-m[0],dz=e[2]-m[2],n=Math.hypot(dx,dz),px=-dz/n,pz=dx/n,at=(p:Point,s:number,y:number):Point=>[p[0]+px*s*W,p[1]+y,p[2]+pz*s*W];
    for(const s of [-1,1])out.face(key,[at(m,s,-.12),at(e,s,-.12),at(e,s,T),at(m,s,T)],[px*s,0,pz*s]);out.face(key,[at(m,-1,T),at(e,-1,T),at(e,1,T),at(m,1,T)],UP);
  }
}
/** The wood where two waters cross is a ring of cedars round an empty square. From above it is a wood: a closed ceiling of leaves inside the ring, that sinks towards the tower with the young trees there. */
function* raiseCanopy(kit:Kit,near:(x:number,z:number)=>number):Generator<void>{
  const {layout}=kit,garden=new Set(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>at(x,z)))),n=kit.mobile?1:3;let made=0;
  const top=(x:number,z:number)=>{const d=Math.min(1,Math.max(0,(near(x/4,z/4)-12)/14));return 2.5+d*2.6+Math.sin(x*1.3+z*.7)*.22+Math.sin(z*1.7-x*.6)*.2;};
  for(let x=-47;x<=47;x++)for(let z=-47;z<=47;z++){
    if(!band(x)||!band(z)||garden.has(at(x,z))||layout.grid.has(x+','+z)||(layout.structures?.at(x,z)??-1)>=0||cellUnderDeck(x,z)||near(x,z)>CLOSED)continue;
    const s=new Sheet(),points:number[]=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const X=x*4-2+4*i/n,Z=z*4-2+4*j/n,e=.4,dx=(top(X+e,Z)-top(X-e,Z))/2/e,dz=(top(X,Z+e)-top(X,Z-e))/2/e,l=Math.hypot(dx,1,dz);points.push(s.point(X,top(X,Z),Z,-dx/l,1/l,-dz/l));}
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;s.face(points[a+n+1],points[a+n+2],points[a+1],points[a]);}
    onRoofs(kit,()=>{kit.level(0);s.into(kit,'moss');});if(++made%8===0)yield;
  }
}
/** 破風: the bare gables with which the roofs of galleries and bridges end get their barge boards, a tie beam and a pendant, where somebody up there looks at them. */
function* raiseVerges(kit:Kit,eyes:readonly Eye[],skin:RoofSkin):Generator<void>{
  const {layout}=kit,{covers}=openSides(layout);if(kit.parallel)return;let n=0;
  for(const c of covers.values()){
    const X=c.x*4,Z=c.z*4;if(!eyes.some(e=>Math.hypot(e.x-X,e.z-Z)<CLOSED))continue;
    for(const [d,[dx,dz]] of DIR.entries()){
      const next=covers.get((c.x+dx)+','+(c.z+dz));if(c.edges.some(e=>e.dir===d)||next&&Math.abs(next.level+next.h-c.level-c.h)<.02||next&&next.level+next.h>c.level+c.h)continue;
      // Only a way that runs straight towards this side ends in a gable.
      if(c.edges.some(e=>e.dir===(d^1))||!eyes.some(e=>(e.x-X)*dx+(e.z-Z)*dz>2&&Math.hypot(e.x-X,e.z-Z)<CLOSED))continue;
      const out=sheets(kit),rx=-dz||0,rz=dx,base=c.h+EAVE,wide=c.tight?2:2.35,P=(t:number,y:number,u:number):Point=>[X+rx*t+dx*u,base+y,Z+rz*t+dz*u],look:Point=[dx,0,dz],U=2.02,V=2.14,H=c.rise,B=.24;
      for(const s of [-1,1]){
        const e=s*wide;out.face(skin.post,[P(e,-.16,V),P(0,H-B,V),P(0,H+.05,V),P(e,.07,V)],look,[rx*s,-.5,rz*s]);out.face(skin.roof,[P(e,.07,U-.14),P(0,H+.05,U-.14),P(0,H+.05,V+.03),P(e,.07,V+.03)],UP);out.face(skin.post,[P(e,-.16,U),P(0,H-B,U),P(0,H-B,V),P(e,-.16,V)],[0,-1,0]);
      }
      out.face(skin.post,[P(-1.7,.1,U+.03),P(1.7,.1,U+.03),P(1.5,.3,U+.03),P(-1.5,.3,U+.03)],look,[rx,0,rz]);
      if(!kit.mobile){out.face(skin.post,[P(-.1,.3,U+.025),P(.1,.3,U+.025),P(.1,H-.3,U+.025),P(-.1,H-.3,U+.025)],look);out.face(skin.post,[P(-.17,H-.22,V+.02),P(-.1,H-.52,V+.02),P(0,H-.62,V+.02),P(.1,H-.52,V+.02),P(.17,H-.22,V+.02)],look);}
      onRoofs(kit,()=>{kit.level(c.level);out.done();});
      if(++n%6===0)yield;
    }
  }
}

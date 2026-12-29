import * as THREE from 'three';
import {DIR,type Dir,type Garden} from '../corridor-plans.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {limb} from '../house/court-shapes.ts';
import {edgeFrame,type EdgeFrame} from '../house/frame.ts';
import {lidOf} from '../house/ground-above.ts';
import {WATER,WET,survey,type Plot} from '../house/ground-plan.ts';
import {seededRandom} from '../seeded-random.ts';
import {DRY,WET_KINDS,raiseLeavings,raiseSilhouette,type Kind} from './silhouettes.ts';

/** The light wells and the waters of the opera. A large one holds a single thing that one makes out across the dark, right
 * under the pale lamp; a small one what was put down there and forgotten. */
const SALT=0x2e71c5,LARGE=9;
type Loggia={row:readonly Plot[];dir:Dir};
export type Scene={kind:Kind|null;at:Plot|null;loggia:Loggia|null};
const known=new WeakMap<object,ReadonlyMap<number,Scene>>();
const own=(kit:Kit,g:Garden)=>(survey(kit.layout).of.get(g.id)??[]).filter(p=>!p.bridge&&!p.deck);
/** The cell that lies nearest to the middle: there hangs the lamp (`paleLamps` in ground-above.ts orders them the same way). */
function heart(plots:readonly Plot[]){
  const mx=plots.reduce((v,p)=>v+p.x,0)/plots.length,mz=plots.reduce((v,p)=>v+p.z,0)/plots.length,far=(p:Plot)=>Math.hypot(p.x-mx,p.z-mz);
  return plots.reduce((a,b)=>(far(b)-far(a)||b.x-a.x||b.z-a.z)<0?b:a);
}
/** The longest stretch of outer wall round a water, five bays at most, three round a small one: nobody can ever stand behind it. */
function loggiaOf(kit:Kit,plots:readonly Plot[]):Loggia|null{
  const map=survey(kit.layout),free=new Set(plots),most=kit.mobile||plots.length<20?3:5;let best:Loggia|null=null;
  for(const p of plots)for(const dir of [0,1,2,3] as const){
    const [dx,dz]=DIR[dir],blind=(q:Plot|undefined):q is Plot=>!!q&&free.has(q)&&map.side(q,dir)==='mass';if(!blind(p)||blind(map.at(p.x+dz,p.z-dx)))continue;
    const row:Plot[]=[];for(let q:Plot|undefined=p;blind(q);q=map.at(q.x-dz,q.z+dx))row.push(q);
    if(row.length>=3&&row.length>(best?.row.length??0)){const cut=Math.max(0,row.length-most)>>1;best={row:row.slice(cut,cut+most),dir};}
  }
  return best;
}
/** What stands where, settled once for the whole house, so that two neighbours never show the same. */
export function scenes(kit:Kit):ReadonlyMap<number,Scene>{const old=known.get(kit.layout.plan);if(old)return old;for(const _ of settle(kit));return known.get(kit.layout.plan)!;}
export function* settle(kit:Kit):Generator<void>{
  if(known.has(kit.layout.plan))return;const out=new Map<number,Scene>(),{gardens,pool}=kit.layout.plan,shown:{kind:Kind;at:Plot}[]=[];let seen=0;
  for(const g of gardens){
    const water=g.motif==='moat'||g.motif==='pond';if(!water&&g.motif!=='light')continue;const plots=own(kit,g);if(!plots.length)continue;
    if(plots.length<LARGE||pool&&g.cells.some(([x,z])=>Math.abs(x*4-pool.x)<=2&&Math.abs(z*4-pool.z)<=2)){out.set(g.id,{kind:null,at:null,loggia:null});continue;}
    if(++seen%8===0)yield;
    const at=heart(plots),choice=water?WET_KINDS:DRY,turn=(kit.seed*7+shown.length*3)%choice.length,near=shown.map(o=>({kind:o.kind,far:(o.at.x-at.x)**2+(o.at.z-at.z)**2})).sort((a,b)=>a.far-b.far).slice(0,3).map(o=>o.kind);
    const kind=choice.map((_,i)=>choice[(turn+i)%choice.length]).find(k=>!near.includes(k))!;shown.push({kind,at});out.set(g.id,{kind,at,loggia:water?loggiaOf(kit,plots):null});
  }
  known.set(kit.layout.plan,out);
}
const deal=(kit:Kit,g:Garden)=>seededRandom(kit.seed^SALT^Math.imul(g.id+1,0x9e3779b1));
/** The large thing of a garden turns its broad side to the rail from which most eyes look. */
function big(kit:Kit,g:Garden,{kind,at}:Scene){
  if(!kind||!at)return;const random=deal(kit,g),rails=[0,0,0,0],ground=kit.layout.relief.gardens[g.id].ground;for(const e of kit.layout.plan.edges)if(e.garden===g.id&&e.bay==='rail')rails[e.dir^1]++;
  const d=rails.indexOf(Math.max(...rails)),[dx,dz]=DIR[d];kit.level(at.level);
  raiseSilhouette(kit,kind,{x:at.x*4,z:at.z*4,yaw:Math.atan2(dx,dz)+(random()-.5)*.7,wet:WET.has(g.motif),ceiling:lidOf(kit,at.over)-ground},random);
}
/** A dry well: its one thing, or two or three small ones, clear of the wall and of each other. */
export function* raiseWell(kit:Kit,g:Garden):Generator<void>{
  const s=scenes(kit).get(g.id);if(!s)return;if(s.kind){big(kit,g,s);yield;return;}
  const plots=own(kit,g),random=deal(kit,g),first=Math.floor(random()*5),n=Math.min(plots.length>2?3:2,plots.length*2),c=heart(plots);kit.level(c.level);
  const order=[...plots].sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z)||a.x-b.x||a.z-b.z);
  for(let i=0;i<n;i++){const p=order[i%order.length],e=i>=order.length?-1:1;raiseLeavings(kit,(first+i*2)%5,p.x*4+e*(.55+random()*.35),p.z*4+e*(random()*.8-.2),random()*6.3,random);yield;}
}
/** All that stands in the waters, and the loggias round them. */
export function* raiseWaters(kit:Kit):Generator<void>{
  const all=scenes(kit);
  for(const g of kit.layout.plan.gardens){const s=all.get(g.id);if(!s||g.motif==='light')continue;if(s.kind){big(kit,g,s);yield;}if(s.loggia){yield* loggia(kit,s.loggia);kit.level(0);}}
}
/** Whether something of ours stands so near that a mooring post would run into it. */
export function occupied(kit:Kit,p:Plot):boolean{
  const s=scenes(kit).get(p.garden.id);return !!s&&(!!s.at&&Math.abs(s.at.x-p.x)<=1&&Math.abs(s.at.z-p.z)<=1||!!s.loggia?.row.includes(p));
}
/** An open hall of plaster along the back wall of a water: arches on columns, a floor a step above it, black doors behind,
 * and in the middle bay a flight of steps that goes on under the surface. */
function* loggia(kit:Kit,{row,dir}:Loggia):Generator<void>{
  const fine=!kit.mobile,mid=row.length>>1,FLOOR=.30,IN=1.02,BACK=1.80,SPRING=2.55,CROWN=3.42,TOP=4.05,n=fine?6:4;
  for(const [i,p] of row.entries()){
    kit.level(p.level);const f=edgeFrame(kit,p.x,p.z,dir),first=i===0,last=i===row.length-1,ends=(first?f.LEFT:0)|(last?f.RIGHT:0);
    f.box(0,(FLOOR-.45)/2,(IN+BACK+.05)/2,4,FLOOR+.45,BACK+.05-IN,'stone',f.IN|PY|ends);f.box(0,FLOOR+.012,IN+.03,4,.05,.12,'concrete',f.IN|PY|NY|ends);
    for(const t of last?[-2,2]:[-2])column(kit,f,t,IN+.17,FLOOR,SPRING,fine);
    arches(f,n,SPRING,CROWN,TOP,IN+.05,IN+.29);
    f.box(0,TOP+.09,(IN+BACK)/2-.05,4,.18,BACK-IN+.1,'linen',f.IN|PY|NY|ends);f.box(0,TOP+.24,(IN+BACK)/2,4,.12,BACK-IN,'concrete',f.IN|PY|ends);
    // A door behind every arch but one; that one is walled up with its niche left open.
    const y=FLOOR+1.12;f.box(0,y,BACK-.004,1.06,2.24,.008,i===(mid+1)%row.length?'circusRed':'black',f.IN);for(const s of [-1,1])f.box(s*.61,y,BACK-.05,.16,2.24,.10,'linen',f.IN|f.LEFT|f.RIGHT);f.box(0,FLOOR+2.32,BACK-.07,1.5,.16,.14,'linen',f.IN|NY|PY|f.LEFT|f.RIGHT);
    if(i===mid)for(let k=0;k<4;k++){const top=FLOOR-.13*(k+1),u=IN-.30*k;f.box(0,(top-.45)/2,u-.15,2.5-.004*k,top+.45,.30,'stone',f.IN|PY|f.LEFT|f.RIGHT);if(top<WATER)break;}
    yield;
  }
}
function column(kit:Kit,f:EdgeFrame,t:number,u:number,low:number,high:number,fine:boolean){
  const [x,z]=f.point(t,u);kit.add(limb([[x,low,z],[x,low+.12,z],[x,low+.18,z],[x,high-.28,z],[x,high-.14,z]],i=>[.20,.20,.135,.115,.17][i],fine?8:5,{coat:'metre'}),'linen');
  f.box(t,high-.07,u,.44,.14,.40,'linen',ALL&~PY);
}
/** The wall over one bay: front, back and the underside of its arch. */
function arches(f:EdgeFrame,n:number,spring:number,crown:number,top:number,u0:number,u1:number){
  let P:number[]=[],I:number[]=[];const a=1.78,at=(k:number)=>{const q=k/n*Math.PI;return [-Math.cos(q)*a,spring+Math.sin(q)*(crown-spring)] as const;},send=(key:'concrete'|'linen')=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setIndex(I);g.computeVertexNormals();f.put(g,key);P=[];I=[];},quad=(...q:(readonly [number,number,number])[])=>{const o=P.length/3;for(const [x,y,u] of q)P.push(x,y,-u);I.push(o,o+1,o+2,o,o+2,o+3);};
  const line=[[-2,spring] as const,...Array.from({length:n+1},(_,k)=>at(k)),[2,spring] as const];
  for(let k=1;k<line.length;k++){const [x0,y0]=line[k-1],[x1,y1]=line[k];quad([x0,y0,u0],[x1,y1,u0],[x1,top,u0],[x0,top,u0]);quad([x1,y1,u1],[x0,y0,u1],[x0,top,u1],[x1,top,u1]);if(k>1&&k<line.length-1)quad([x0,y0,u1],[x1,y1,u1],[x1,y1,u0],[x0,y0,u0]);}
  send('concrete');
  // The rim of the arch is painted white, and stands out by a finger.
  for(let k=1;k<=n;k++){const [x0,y0]=at(k-1),[x1,y1]=at(k),out=(x:number,y:number)=>{const q=Math.atan2((y-spring)/(crown-spring),x/a);return [x+Math.cos(q)*.17,y+Math.sin(q)*.17,u0-.03] as const;};quad([x0,y0,u0-.03],[x1,y1,u0-.03],out(x1,y1),out(x0,y0));}
  send('linen');
}

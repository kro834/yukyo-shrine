import {DIR,buildingAt,key as cellKey,type Dir} from '../corridor-plans.ts';
import type {Wall} from '../shrine-layout.ts';
import type {Kit} from '../build-kit.ts';
import {covered,planned,wayOf} from '../house/cells.ts';
import {lined} from '../house/interior.ts';
import {survey} from '../house/ground-plan.ts';
import {dirOf,insideOf,litWall} from '../house/panels.ts';

/** Every building of the opera is one of three worlds, and all its walls speak that language: the front of the house (velvet,
 * walnut, gilt), the old chapel it was built round (stone), and what lies behind the scenes (canvas, laths, ropes). */
export type Style='foyer'|'chapel'|'wings';
/** Between two things worth stopping for lie the quiet bays, two to a style. */
export type Quiet='velvet'|'plaster'|'arch'|'arcade'|'flats'|'laths';
export type Special='bust'|'scores'|'bills'|'cloaks'|'box'|'cases'|'ladder'|'frame'|'organ'|'ropes'|'stand'|'seats';
export type BayKind=Quiet|Special|/** Where the lamp of the stretch hangs on the wall. */'sconce'|/** Lit from the room behind it. */'window'|/** Too low for either. */'low';
export type Bay={kind:BayKind;style:Style;/** Metres of nothing behind the wall may be used. */deep:boolean;/** For whatever differs between two of a kind. */pick:number};

const QUIET:Record<Style,readonly [Quiet,Quiet]>={foyer:['velvet','plaster'],chapel:['arch','arcade'],wings:['flats','laths']};
/** What wants to be looked at stands where a lamp is, … */
const LIT:Record<Style,readonly Special[]>={foyer:['bills','cloaks','frame','bust'],chapel:['organ','stand','scores','bust'],wings:['cases','bills','ropes','ladder']};
/** … and what is better guessed at stands between two of them. */
const DARK:Record<Style,readonly Special[]>={foyer:['box','bust','seats','frame'],chapel:['bust','box','organ','stand'],wings:['ladder','cases','ropes','scores']};
/** These need the metre behind the wall; the rest is flat. */
const DEEP=new Set<Special>(['bust','cloaks','cases','ladder','stand']);

const CALM=new Set<BayKind>(['velvet','plaster','arch','arcade','flats','laths','sconce','window','low']);
const hash=(a:number,b:number,c:number)=>{let h=Math.imul(a,374761393)^Math.imul(b,668265263)^Math.imul(c,2147483647);h=Math.imul(h^h>>>13,1274126177);return (h^h>>>16)>>>0;};
const mod=(a:number,n:number)=>(a%n+n)%n;
/** Own stream: nothing else in the house hears of it. */
const SALT=0x2e71c5;
export const styleOf=(seed:number,building:number):Style=>{
  // Neighbours in a row are never of the same world: from one house to the next something changes.
  const turn=hash(seed,SALT,1)%6,order=([['foyer','chapel','wings'],['chapel','wings','foyer'],['wings','foyer','chapel'],['foyer','wings','chapel'],['wings','chapel','foyer'],['chapel','foyer','wings']] as const)[turn];
  return order[mod(building%5+Math.floor(building/5)*2,3)];
};
type Plan={bays:Map<string,Bay>;/** By cell: the side on which its lamp hangs. */sconces:Map<string,Dir>};
const plans=new WeakMap<object,Plan>();
const sideKey=(cx:number,cz:number,dir:number)=>cellKey(cx,cz)+'|'+dir;
/** The whole opera is thought out at once, because every bay looks at its neighbours. */
export const bayPlan=(kit:Kit):Plan=>{const known=plans.get(kit.layout.walls);if(known)return known;for(const _ of planBays(kit));return plans.get(kit.layout.walls)!;};
/** The same in small steps, for whoever has a picture to keep moving meanwhile. */
export function* planBays(kit:Kit):Generator<void>{
  const {layout,seed}=kit;if(plans.has(layout.walls))return;let seen=0;
  const plan:Plan={bays:new Map(),sconces:new Map()},yards=survey(layout),ends=new Set(layout.plan.ends.map(e=>sideKey(e.x,e.z,e.dir)));
  type Side={w:Wall;cx:number;cz:number;dir:Dir;outer:boolean};const sides=new Map<string,Side>();
  yield;
  for(const w of layout.walls){
    if(++seen%800===0)yield;if(w.open)continue;const [cx,cz]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ);sides.set(sideKey(cx,cz,dir),{w,cx,cz,dir,outer:false});
    if(w.twoSided)sides.set(sideKey(cx-w.insideX,cz-w.insideZ,dirOf(w.insideX,w.insideZ)),{w,cx:cx-w.insideX,cz:cz-w.insideZ,dir:dirOf(w.insideX,w.insideZ),outer:true});
  }
  const fitted=({w,cx,cz}:Side)=>!w.twoSided&&Math.abs(Math.round((w.x+w.z)/2))%7===0&&(w.kind==='shop'||w.kind==='factory'||w.kind==='cistern'||w.kind==='bath')&&!lined(kit,cx,cz);
  yield;
  // First the lamps: on a straight piece one hangs on the wall, on this hand and on that in turn.
  for(const c of layout.cells){
    if(++seen%800===0)yield;if(!c.lamp||!planned(c)||!covered(kit,c)||c.h<3.6||!(c.section==='corridor'||c.section==='climb'||c.section==='lane'||c.section==='gallery'))continue;
    const way=wayOf(kit,c);if(way.lined||way.run<0&&way.out<0||styleOf(seed,buildingAt(c.x,c.z))==='wings')continue;
    const free=([0,1,2,3] as Dir[]).filter(d=>{const s=sides.get(sideKey(c.x,c.z,d));/* A side with a door is a way: nothing hangs before it. */return !!s&&!way.open[d]&&!ends.has(sideKey(c.x,c.z,d))&&!fitted(s)&&!(s.outer&&litWall(layout,s.w));});
    if(free.length)plan.sconces.set(cellKey(c.x,c.z),free[mod(Math.floor((c.x+c.z)/3),free.length)]);
  }
  yield;
  // Then the walls, along every line from its beginning, so that each bay knows what stands before it.
  const order=[...sides.values()].sort((a,b)=>a.dir-b.dir||(a.dir<2?a.cx-b.cx||a.cz-b.cz:a.cz-b.cz||a.cx-b.cx));let run:Side|null=null,before:BayKind|null=null,taken:Special|null=null;
  yield;
  for(const s of order){
    if(++seen%600===0)yield;
    const c=layout.grid.get(cellKey(s.cx,s.cz)),along=s.dir<2?s.cz:s.cx,line=s.dir<2?s.cx:s.cz,style=styleOf(seed,buildingAt(s.cx,s.cz)),k=sideKey(s.cx,s.cz,s.dir),pick=hash(seed^SALT,s.w.x+s.dir*97,s.w.z);
    if(!run||run.dir!==s.dir||(run.dir<2?run.cx!==s.cx||s.cz-run.cz>2:run.cz!==s.cz||s.cx-run.cx>2))before=taken=null;
    const bx=s.cx+DIR[s.dir][0],bz=s.cz+DIR[s.dir][1],nothing=!s.w.twoSided&&s.w.garden===undefined&&!layout.grid.has(cellKey(bx,bz))&&layout.structures.at(bx,bz)<0&&!yards.at(bx,bz);
    const h=c?.h??s.w.h,plain=ends.has(k)||fitted(s),sconce=plan.sconces.get(cellKey(s.cx,s.cz)),deep=nothing&&!plain&&h>=3.6;
    let kind:BayKind;
    if(Math.min(h,s.w.h)<3.25)kind='low';
    else if(s.outer&&litWall(layout,s.w))kind='window';
    else if(sconce===s.dir)kind='sconce';
    else{
      const wantsLight=!!c?.lamp||c?.section==='room'&&mod(along,3)===0,wantsDark=!wantsLight&&mod(along+line+(s.dir&1)*2,3)===(s.dir&1?2:1),list=wantsLight?LIT[style]:wantsDark?DARK[style]:null;
      kind=QUIET[style][mod(along+s.dir,2)];if(kind===before)kind=QUIET[style][mod(along+s.dir+1,2)];
      // Two things worth stopping for never stand side by side: they would only take each other's place.
      if(list&&!plain&&(before===null||CALM.has(before))){
        // Each list goes round; whatever the place has no room for, or what stood here last, is passed over.
        const from=Math.floor(along/3)+(s.dir&1)*2+pick%2;
        for(let i=0;i<list.length;i++){const q=list[mod(from+i,list.length)];if(q!==taken&&(deep||!DEEP.has(q))){kind=taken=q;break;}}
      }
    }
    plan.bays.set(k,{kind,style,deep,pick});before=kind;run=s;
  }
  plans.set(layout.walls,plan);
}
/** What stands on this side of a wall, seen from the cell `cx`, `cz` in the direction `dir`. */
export const bayAt=(kit:Kit,cx:number,cz:number,dir:Dir)=>bayPlan(kit).bays.get(sideKey(cx,cz,dir));
/** The side on which the lamp of a cell hangs on its wall, if it does. */
export const sconceAt=(kit:Kit,cx:number,cz:number)=>bayPlan(kit).sconces.get(cellKey(cx,cz));

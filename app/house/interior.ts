import {buildingAt,key as cellKey} from '../corridor-plans.ts';
import type {Wall} from '../shrine-layout.ts';
import {NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {litPanels,litTransom,FIRST,LIT,type Plate} from './panels.ts';

/** The inside of a wooden wall. Posts stand every four metres; between them lie dado, rail, the filling of the bay, 長押 and the plaster over it. */
const DADO=.78,HEAD=2.72;
/** Clear width between two posts. */
export const BAY=3.64;
/** Front of the plaster, and of the shared posts, which nothing between them passes. */
export const WALL_HALF=.10,POST=.36;
/** The fillings by their letters: Plaster, Boards, Shoji with laths, Fusuma of plain paper, a barred window (Renji). Each
 * drawing of a building has a measure of its own that runs along the wall: both hands of a corridor keep the same time. */
const MEASURE:Readonly<Record<string,string>>={haiden:'PSP',annex:'PPS',sando:'PBPR',uzu:'PPB',senbon:'BBR',hashigakari:'BPB',ganko:'PRPS',noboriro:'BRB',soro:'SPSB',tsukimichi:'PPPB',ohiroma:'FFP',nakaniwa:'SSP',meiro:'BBBP',suhama:'BPP'},
 ROOM:Readonly<Record<string,string>>={hall:'FPF',shop:'SPB',yokocho:'BSB',cave:'BPB',field:'BBP',factory:'PBP',bath:'PSP',cistern:'PBP'};
/** Dressed stone knows no paper doors: they become plaster and a barred window. */
const STONE:Readonly<Record<string,string>>={S:'R',F:'P',B:'P'};
export function letterOf({layout}:Kit,cx:number,cz:number,alongX:boolean,kind:string,room:boolean){
  const b=layout.plan.buildings[buildingAt(cx,cz)],measure=(room?ROOM[b.kind]:MEASURE[b.form])??'PBS',along=alongX?cx:cz,letter=measure[(((along+b.index)%measure.length)+measure.length)%measure.length];
  return kind==='stone'?STONE[letter]??letter:letter;
}
export type Inside={/** Ceiling of the cell it is seen from. */h:number;letter:string;stone:boolean;lit:'first'|'lit'|null;variation:number};
/** Everything on one face of a wall. */
export function dressWall(p:Plate,{h,letter,stone,lit,variation}:Inside){
  const {kit:{mobile}}=p,low=h<3.2,crown=h-.34,first=lit==='first',shape=first?FIRST:LIT,foot=lit?shape.sill-.09:DADO,head=low?crown:lit?first?2.92:2.74:HEAD;
  if(stone)p.bar(0,foot/2,.055,BAY,foot,'stone',PY);else p.boards(0,.05,BAY,0,foot,mobile?.91:.52,variation);
  if(lit){p.bar(0,(foot+head)/2,.004,BAY,head-foot,'plaster');litPanels(p,shape);if(first)litTransom(p,2.45,2.85,3.42);}
  else{p.bar(0,.8,.075,BAY,.07,'dark',PY);fill(p,letter,.83,low?crown:head-.06,variation);if(!low)p.bar(0,HEAD,.075,BAY,.13,'dark',NY);}
  if(crown-head>.04){
    const from=lit?head:head+.06;p.bar(0,(from+crown)/2,.02,BAY,crown-from,'plaster');
    // A high wall is two walls: a second beam where a gallery would have its eaves, and short posts between.
    if(h>4){for(const t of [-.91,.91])p.bar(t,(from+crown)/2,.05,.09,crown-from,'dark',mobile?0:p.SIDES);if(h>5)p.bar(0,4.2,.07,BAY,.16,'dark',NY);}
  }
  p.bar(0,h-.2,.07,BAY,.28,'dark',NY);
}
function fill(p:Plate,letter:string,from:number,to:number,variation:number){
  const {mobile}=p.kit,y=(from+to)/2,high=to-from;
  if(letter==='B'){p.boards(0,.035,BAY,from,to,mobile?.91:.455,variation+7);p.bar(0,from+high*.55,.055,BAY,.07,'dark',NY);return;}
  p.bar(0,y,.02,BAY,high,letter==='S'||letter==='F'?'paper':'plaster');
  if(letter==='P'){p.bar(0,y,.055,.10,high,'dark',p.SIDES);return;}
  if(letter==='R'){
    const w=1.7,top=Math.min(to-.12,2.36),bottom=1.42,middle=(top+bottom)/2,n=mobile?5:9;
    p.bar(0,middle,.024,w,top-bottom,'black');for(let i=0;i<n;i++)p.bar(-w/2+(i+.5)*w/n,middle,.05,.045,top-bottom,'wood',mobile?0:p.SIDES);
    for(const s of [-1,1])p.bar(s*(w/2+.04),middle,.065,.08,top-bottom+.16,'dark',p.SIDES);p.bar(0,bottom-.04,.065,w,.08,'dark',PY);p.bar(0,top+.04,.065,w,.08,'dark',NY);return;
  }
  // Four leaves. Their stiles overlap in pairs, so that one sees which of them would slide.
  const leaf=BAY/4;for(let i=0;i<=4;i++)p.bar(Math.max(-1.79,Math.min(1.79,-BAY/2+i*leaf)),y,i%2?.065:.05,.06,high,'dark',p.SIDES);
  if(letter==='S'){const n=mobile?3:5;for(let i=1;i<=n;i++)p.bar(0,from+high*i/(n+1),.032,BAY,.022,'dark');for(let i=0;i<4;i++)for(const s of mobile?[0]:[-1,1])p.bar(-BAY/2+(i+.5)*leaf+s*leaf/6,y,.028,.02,high,'dark');}
  else for(const s of [-1,1])p.bar(s*.16,from+.32,.03,.07,.12,'black');
}
const linings=new WeakMap<object,Set<string>>();
/** Whether an inner lining stands before the walls of this cell and hides them from floor to ceiling. */
export function lined({layout}:Kit,cx:number,cz:number){
  let set=linings.get(layout.narrows);if(!set)linings.set(layout.narrows,set=new Set(layout.narrows.map(n=>cellKey(Math.round(n.x/4),Math.round(n.z/4)))));return set.has(cellKey(cx,cz));
}
export const variationOf=(seed:number,w:Pick<Wall,'x'|'z'>)=>Math.abs(Math.round(w.x)*13+Math.round(w.z)*7+seed)%7;

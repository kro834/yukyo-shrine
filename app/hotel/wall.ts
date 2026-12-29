import type {HotelArea} from '../hotel-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {B,F,L,PAPER,R,T,type BayPen,type Dye} from './pen.ts';
import {PICTURES} from './papers.ts';
import {floorOf} from './cells.ts';

/** One layer of a dressed wall. */
type Row={y0:number;y1:number;/** Its front, behind the front of the posts. */d:number;key?:MaterialKey;dye?:Dye;/** Upper and lower edge that somebody sees. */edge?:number};
type Skin={rows:readonly Row[];/** Panels on the lower part: their height and how far they stand out. */panels?:readonly [y0:number,y1:number,d:number,key:MaterialKey];post:MaterialKey;foot:MaterialKey;/** What the light of this wing looks like. */lamp:string};
const TOP=99;
export const oak:MaterialKey='hotelOak',paint:MaterialKey='parallelPaint',stone:MaterialKey='hotelPorcelain',brass:MaterialKey='hotelBrass';
const cornice=(d=.05):Row=>({y0:TOP-.16,y1:TOP,d,key:'parallelCeiling',edge:B});
/** Nine wings, nine walls. A height over 90 is counted down from the ceiling. */
export const SKINS:Record<HotelArea,Skin>={
  guest:{rows:[{y0:0,y1:.17,d:.03,key:oak,edge:T},{y0:.17,y1:.92,d:.075,key:oak},{y0:.92,y1:.985,d:.012,key:oak,edge:T|B},{y0:.985,y1:2.36,d:PAPER,dye:'sage'},{y0:2.36,y1:2.41,d:.06,key:oak,edge:T|B},{y0:2.41,y1:TOP-.16,d:PAPER,key:paint},cornice()],panels:[.27,.82,.045,oak],post:oak,foot:oak,lamp:'#e2b47e'},
  executive:{rows:[{y0:0,y1:.22,d:.02,key:'black',edge:T},{y0:.22,y1:1.07,d:PAPER,key:oak},{y0:1.07,y1:2.44,d:PAPER,dye:'rose'},{y0:2.44,y1:2.465,d:.04,key:brass,edge:B},{y0:2.465,y1:TOP-.16,d:PAPER,dye:'wine'},cornice(.03)],panels:[.22,2.44,.05,oak],post:oak,foot:'black',lamp:'#e8b478'},
  lobby:{rows:[{y0:0,y1:.26,d:.02,key:'hotelGlass',edge:T},{y0:.26,y1:1.02,d:.07,key:stone},{y0:1.02,y1:1.06,d:.02,key:brass,edge:T|B},{y0:1.06,y1:2.78,d:PAPER,dye:'sand'},{y0:2.78,y1:2.96,d:.03,key:stone,edge:T|B},{y0:2.96,y1:TOP-.16,d:PAPER,key:paint},cornice(.02)],panels:[.36,.94,.05,stone],post:stone,foot:'hotelGlass',lamp:'#ecc692'},
  restaurant:{rows:[{y0:0,y1:.17,d:.03,key:oak,edge:T},{y0:.17,y1:1.24,d:.07,key:oak},{y0:1.24,y1:1.28,d:.02,key:brass,edge:T|B},{y0:1.28,y1:2.36,d:PAPER,dye:'ochre'},{y0:2.36,y1:2.43,d:.05,key:oak,edge:T|B},{y0:2.43,y1:TOP-.16,d:PAPER,key:paint},cornice()],panels:[.27,1.14,.045,oak],post:oak,foot:oak,lamp:'#e6ac6a'},
  spa:{rows:[{y0:0,y1:.10,d:.05,key:stone,edge:T},{y0:.10,y1:1.24,d:.09,key:'tile'},{y0:1.24,y1:1.34,d:.07,key:'parallelBlue',edge:T|B},{y0:1.34,y1:2.24,d:.09,key:'tile'},{y0:2.24,y1:2.31,d:.04,key:stone,edge:T|B},{y0:2.31,y1:TOP-.10,d:PAPER,key:paint},{...cornice(.07),y0:TOP-.10}],post:'tile',foot:stone,lamp:'#c3d8d0'},
  service:{rows:[{y0:0,y1:.12,d:.05,key:'black',edge:T},{y0:.12,y1:1.30,d:.095,key:'parallelGreen'},{y0:1.30,y1:1.335,d:.09,key:'black'},{y0:1.335,y1:TOP,d:.10,key:paint}],post:paint,foot:'steel',lamp:'#c2cdc4'},
  kitchen:{rows:[{y0:0,y1:.14,d:.05,key:'steel',edge:T},{y0:.14,y1:2.36,d:.09,key:'tile'},{y0:2.36,y1:2.42,d:.05,key:'steel',edge:T|B},{y0:2.42,y1:TOP,d:PAPER,key:paint}],post:'tile',foot:'steel',lamp:'#c6d6d2'},
  archive:{rows:[{y0:0,y1:1.12,d:.07,key:'concrete',edge:T},{y0:1.12,y1:TOP,d:PAPER,key:paint}],post:'concrete',foot:'concrete',lamp:'#d8c08e'},
  atrium:{rows:[{y0:0,y1:.46,d:.03,key:'stone',edge:T},{y0:.46,y1:.54,d:.0,key:stone,edge:T|B},{y0:.54,y1:3.0,d:PAPER,dye:'moss'},{y0:3.0,y1:3.12,d:.03,key:stone,edge:T|B},{y0:3.12,y1:TOP,d:PAPER,key:paint}],post:stone,foot:'stone',lamp:'#b4c8d2'}};
const height=(y:number,h:number)=>y>90?h-(TOP-y):y;
/** The dressed wall itself, cut to a rectangle: whatever stands in a bay is surrounded by it. Where it ends beside an opening a casing covers the cut. */
export function field(p:BayPen,t0:number,t1:number,y0=0,y1=p.h){
  if(t1-t0<.01||y1-y0<.01)return;const skin=SKINS[p.area],q=p.press;
  for(const r of skin.rows){
    const a=Math.max(y0,height(r.y0,p.h)),b=Math.min(y1,height(r.y1,p.h));if(b-a<.005)continue;const d=r.d*q;
    if(r.dye)p.paper(t0,t1,a,b,d,r.dye);else p.box(t0,t1,a,b,d,Math.max(d+.004,(PAPER+.004)*q),r.key!,F|(r.edge??0)&((b===height(r.y1,p.h)?T:0)|(a===height(r.y0,p.h)?B:0)));
  }
  const m=skin.panels;if(!m||p.plain&&p.area!=='executive')return;const [lo,hi,d,key]=m;if(y0>lo||y1<hi||t1-t0<.42)return;
  if(p.area==='executive'){
    // Frames of dark wood before the panels: here the wall itself is the furniture.
    const n=Math.max(1,Math.round((t1-t0)/.98)),w=(t1-t0)/n;for(const [a,b] of [[lo,lo+.12],[1.02,1.12],[hi-.12,hi]])p.box(t0,t1,a,b,d*q,PAPER*q,key,F|(a<1.1?T:0)|(a>1?B:0));
    for(let i=0;i<=n;i++){const t=t0+i*w,half=i===0||i===n?.05:.055,a=Math.max(t0,t-half),b=Math.min(t1,t+half);p.box(a,b,lo+.12,1.02,d*q,PAPER*q,key,p.plain?F:F|L|R);p.box(a,b,1.12,hi-.12,d*q,PAPER*q,key,p.plain?F:F|L|R);}
    return;
  }
  const n=Math.max(1,Math.round((t1-t0)/.92)),w=(t1-t0)/n;for(let i=0;i<n;i++)p.box(t0+i*w+.075,t0+(i+1)*w-.075,lo,hi,d*q,.09*q,key,F|T|L|R);
}
/** The casing round an opening, from its inner edge outwards: it covers every row of the wall that ends here. */
export function casing(p:BayPen,a:number,b:number,y0:number,y1:number,w=.10,key:MaterialKey=SKINS[p.area].post,sill=true){
  const d=PAPER*p.press+.004;p.box(a-w,a,y0>0?y0-w*.6:0,y1+w,0,d,key,F|L|R);p.box(b,b+w,y0>0?y0-w*.6:0,y1+w,0,d,key,F|L|R);p.box(a,b,y1,y1+w,0,d,key,F|T|B);if(y0>0&&sill)p.box(a-w-.02,b+w+.02,y0-.05,y0,-.004,d,key,F|T|B|L|R);
}
/** A hollow behind the casing: its two sides, what is over and under it, and its back. */
export function hollow(p:BayPen,a:number,b:number,y0:number,y1:number,back:MaterialKey,lining:MaterialKey=back,deep=p.deep){
  // The casing has reveals of its own: the lining begins behind them, or two materials would fight for one plane.
  const e=.02,from=PAPER*p.press+.004;if(deep>from){p.box(a-e,a,y0,y1,from,deep,lining,R);p.box(b,b+e,y0,y1,from,deep,lining,L);p.box(a,b,y1,y1+e,from,deep,lining,B);if(y0>0)p.box(a,b,y0-e,y0,from,deep,lining,T);}p.box(a,b,y0,y1,deep,deep+e,back);
  // The floor of a cell ends at two metres from its middle; a deeper recess goes on over nothing.
  const edge=2-p.front;if(y0<=0&&deep>edge+.005)p.box(a,b,-.02,0,edge,deep,floorOf(p.area),T);
}
/** A bay with one opening in its middle: the wall round it, its casing, its hollow. */
export function opening(p:BayPen,a:number,b:number,y0:number,y1:number,back:MaterialKey,{w=.10,key,lining,deep}:{w?:number;key?:MaterialKey;lining?:MaterialKey;deep?:number}={}){
  field(p,-2,a-w);field(p,b+w,2);field(p,a-w,b+w,y1+w);if(y0>0)field(p,a-w,b+w,0,y0-.05);casing(p,a,b,y0,y1,w,key);hollow(p,a,b,y0,y1,back,lining,deep);
}
/** A picture in its frame. It hangs from the rail by two cords, as in a house that changes nothing about its walls. */
export function hang(p:BayPen,t:number,y:number,n:number,scale=1){
  const q=PICTURES[n%PICTURES.length],h=(q[3]>q[2]?.78:.62)*scale,w=h*q[2]/q[3],d=PAPER*p.press,f=.055,wall=d-.001;
  const upright=p.plain?F:F|L|R,rail=p.plain?F:upright|T|B;
  p.print(t,y,w,h,d*.55,q);
  for(const [a,b,c,e,faces] of [[-w/2-f,w/2+f,h/2,h/2+f,rail],[-w/2-f,w/2+f,-h/2-f,-h/2,rail],[-w/2-f,-w/2,-h/2,h/2,upright],[w/2,w/2+f,-h/2,h/2,upright]])p.box(t+a,t+b,y+c,y+e,d*.3,wall,p.area==='executive'?brass:oak,faces);
  if(!p.plain&&y+h/2<2.2)for(const s of [-1,1])p.box(t+s*w*.36-.003,t+s*w*.36+.003,y+h/2+f,2.36,d*.8,d*.9,brass);
}
/** Two shades on a bracket. Unlit they stay up: a house does not take down its lamps because nobody comes. */
export function sconce(p:BayPen,t:number,y:number,d:number,lit:boolean,color=SKINS[p.area].lamp,power=6.5){
  p.box(t-.045,t+.045,y-.17,y+.05,d-.018,d,brass,F|L|R|T|B);p.box(t-.13,t+.13,y-.10,y-.075,d-.055,d-.03,brass,F|T|B);
  for(const s of [-1,1]){p.round(t+s*.115,y-.05,y+.115,Math.max(.075,d-.045),.066,.043,lit?'hotelLampShade':'hotelShade',8);if(!p.plain)p.box(t+s*.115-.008,t+s*.115+.008,y-.09,y-.04,d-.05,d-.035,brass,F|L|R);}
  if(lit)p.lamp(t,y+.02,color,power);
}
/** The rail that saves the paint from the trolleys. */
export function rail(p:BayPen){p.box(-2,2,.80,.94,.012,.045,oak,F|T|B);for(const t of [-1.5,-.5,.5,1.5])p.box(t-.04,t+.04,.83,.91,.045,.10,'steel',p.plain?0:L|R|T|B);}
export function pipes(p:BayPen){if(p.lined)return;for(const [y,r,key] of [[2.62,.045,'steel'],[2.76,.028,brass]] as const){p.box(-2,2,y-r,y+r,.02,.02+r*2,key,F|T|B);}if(!p.plain)for(const t of [-1.2,.9])p.box(t-.02,t+.02,2.54,2.84,.0,.10,'steel',F|L|R);}
export function conduit(p:BayPen){p.box(-2,2,2.44,2.475,.05,.09,'steel',F|T|B);if(!p.plain)p.box(.42,.56,2.39,2.52,.03,.10,'steel',F|L|R|T|B);}
/** A pier: what divides the wall and carries the beam that lies across the way. */
export function pier(p:BayPen,t:number,w:number,top=p.h){
  const s=SKINS[p.area],d=PAPER+.004,q=p.press;
  switch(p.area){
    case 'service':p.box(t-.07,t+.07,0,top,.0,.02,'steel',F|L|R);p.box(t-.012,t+.012,0,top,.02,d,'steel',L|R);return;
    case 'atrium':p.box(t-w/2,t+w/2,0,top,.0,d,s.post,F|L|R);p.box(t-w/2-.03,t+w/2+.03,0,.5,-.0,d,s.foot,F|L|R|T);return;
    default:
  }
  p.box(t-w/2,t+w/2,0,top,.018*q,d*q,s.post,F|L|R);p.box(t-w/2-.025,t+w/2+.025,0,.24,0,d*q,s.foot,F|L|R|T);
  if(p.area==='spa'||p.area==='kitchen'||p.area==='archive')return;
  const cap=Math.min(top-.2,p.area==='lobby'?2.96:2.44);p.box(t-w/2-.025,t+w/2+.025,cap-.10,cap,0,d*q,p.area==='lobby'?brass:s.post,F|L|R|T|B);if(!p.plain)p.box(t-w/2+.05,t+w/2-.05,.34,cap-.2,.006,.02,p.area==='executive'?brass:s.post,F|L|R|T);
}
export const PIER=.34;

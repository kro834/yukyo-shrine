import {hotelArea,hotelRoomHeight} from '../hotel-layout.ts';
import {THIRD_HEIGHT} from '../vertical-layout.ts';
import type {Kit} from '../build-kit.ts';
import type {Dir} from '../corridor-plans.ts';
import {B,F,L,O,PAPER,PROUD,R,T,bayPen,type BayPen,type Mode} from './pen.ts';
import {PLATES,numberOf} from './papers.ts';
import {hotelPlan,placeHash,sideKey,upperBay,type Side} from './plan.ts';
import {PIER,SKINS,brass,conduit,field,hang,oak,opening,pier,pipes,rail,sconce,stone} from './wall.ts';
import {GUEST_BAYS,inlay} from './guest-bays.ts';
import {HOUSE_BAYS} from './house-bays.ts';

/** Plain wall. It is quiet, but nobody may take it for the last one: every second has a picture. */
function quiet(p:BayPen,h:number){
  field(p,-2,2);if(p.mode==='flat')return;inlay(p);
  switch(p.area){
    case 'guest':case 'restaurant':if(h%2===0)hang(p,h%3?-.55:.35,1.68,h>>>3);else if(h%5===1){hang(p,-.5,1.7,3,.8);hang(p,.32,1.7,4,.8);}return;
    case 'executive':if(h%3===0)hang(p,0,1.72,h>>>3,.95);return;
    case 'lobby':if(h%2===0)hang(p,0,1.86,h>>>3,1.35);return;
    case 'service':rail(p);if(h%2)p.print(h%3?-.9:.8,1.72,.62,.124,PAPER-.012,PLATES.staff);pipes(p);return;
    case 'kitchen':if(h%2){p.box(-1.3,1.3,1.62,1.65,.02,.09,'steel',F|T|B|L|R);for(const t of [-1.0,-.62,-.2,.31,.72,1.05])p.box(t-.012,t+.012,1.36+(h>>3)%3*.02,1.62,.045,.055,'steel',F|L|R);}return;
    case 'archive':conduit(p);if(h%2)p.print(.7,1.7,.8,.16,PAPER-.01,PLATES.archive);return;
    case 'spa':if(h%2)for(const t of [-.5,0,.5]){p.box(t-.03,t+.03,1.60,1.66,.03,.09,brass,F|L|R|T|B);}return;
    default:
  }
}
function frame(p:BayPen,h:number){
  field(p,-2,-PIER/2);field(p,PIER/2,2);pier(p,0,PIER);if(p.mode==='flat')return;inlay(p);
  if(p.area==='service'){rail(p);pipes(p);}else if(p.area==='archive')conduit(p);
  else if(p.area==='guest'||p.area==='restaurant'||p.area==='executive')sconce(p,0,1.86,.03,false);
  else if(p.area==='lobby'&&!p.plain&&h%2)p.box(-.05,.05,1.6,2.2,.0,.018,brass,F|L|R|T|B);
}
/** Beside a real door the wall is as flat as its leaf. Lintel and casing are what one sees of it down the whole corridor. */
function door(p:BayPen,h:number,lit:boolean){
  const w=.13,o=.69,top=2.37;field(p,-2,-o-w);field(p,o+w,2);field(p,-o-w,o+w,top+.20);inlay(p,o+w);
  const key=p.area==='kitchen'||p.area==='service'||p.area==='archive'?'steel':p.area==='spa'||p.area==='lobby'?stone:oak;
  for(const s of [-1,1])p.box(Math.min(s*o,s*(o+w)),Math.max(s*o,s*(o+w)),0,top,.0,.034,key,F|L|R);p.box(-o-w-.03,o+w+.03,top,top+.20,-.0,.034,key,F|T|B|L|R);
  if(!p.plain)p.box(-o-w-.05,o+w+.05,top+.17,top+.205,-.012,.034,key,F|T|B|L|R);
  const plate=p.room?null:p.area==='service'?PLATES.linen:p.area==='kitchen'?PLATES.kitchen:p.area==='restaurant'?PLATES.dining:p.area==='spa'?PLATES.bath:p.area==='archive'?PLATES.archive:null;
  if(plate)p.print(0,top+.09,.62,.124,-.004,plate);else p.print(o+w+.17,1.62,.17,.085,.012,numberOf(h));
  if(lit){p.box(-.26,.26,top+.21,top+.25,-.03,.03,brass,F|T|L|R|B);p.box(-.24,.24,top+.195,top+.21,-.02,.02,'hotelBulb',F|B);p.lamp(0,top+.10,SKINS[p.area].lamp,6);}
}
/** Behind drawn curtains somebody has left the light on: the rooms are the lanterns of the garden. */
function veil(p:BayPen){
  const a=-1.62,b=1.62,y1=2.42;opening(p,a,b,.16,y1,'washiLit',{w:.09,key:oak,deep:.128});const n=p.plain?7:15;
  for(let i=0;i<n;i++){const t=a+(i+.5+(i%3-1)*.14)*(b-a)/n;p.box(t-.012-(i%2)*.012,t+.014,.18,y1-.03,.112,.126,'hotelShade',p.plain?F:F|L|R);}
  for(const t of [-.54,.54])p.box(t-.03,t+.03,.16,y1,.03,.10,oak,F|L|R);p.box(a,b,1.0,1.05,.05,.10,oak,F|T|B);p.box(a,b,y1-.10,y1,.07,.12,oak,F|B);
}
/** A free end: a post round which the wall of the next room goes on. Everybody who turns the corner brushes it. */
function corner(p:BayPen,s:-1|1){
  const k=SKINS[p.area],t=s*2,w=PROUD,back=2*w,top=p.tall||p.h;p.box(t-w,t+w,0,top,.0,back,k.post,F|L|R|O);p.box(t-w-.012,t+w+.012,0,.24,-.0,back+.012,k.foot,F|L|R|T|O);
  if(!p.plain&&(p.area==='guest'||p.area==='executive'||p.area==='restaurant'||p.area==='lobby'))p.box(t-w-.012,t+w+.012,p.h-.30,p.h-.20,-.0,back+.012,p.area==='lobby'?brass:k.post,F|L|R|T|B|O);
}
/** What a wall shows where it does not simply go on. */
function endings(p:BayPen,s:Side){
  s.ends.forEach((turn,i)=>{
    const e=i?1:-1;
    // A door and the end of a view stand forward of their neighbours: a strip closes the step between them.
    if(p.mode==='flat'&&turn!=='step'&&turn!=='out')p.box(e>0?1.93:-2,e>0?2:-1.93,0,p.h,-.004,.15,SKINS[p.area].post,F|(e>0?L:R)|O);
    else if(turn==='other')p.box(e>0?1.86:-2,e>0?2:-1.86,0,p.h,.0,PAPER*p.press+.004,SKINS[p.area].post,F|(e>0?L:R));
    else if(turn==='step'){// The lining of a tight way ends in a jamb as deep as itself.
      const k=SKINS[p.area];p.box(e>0?1.80:-2.002,e>0?2.002:-1.80,0,p.h,-.008,.70,k.post,F|L|R);p.box(e>0?1.78:-2.012,e>0?2.012:-1.78,0,.24,-.012,.70,k.foot,F|L|R|T);}
  });
  for(const e of s.posts)if(!s.lined)corner(p,e);
}
/** A wall that goes on over the ceiling of its neighbours, up into a hall of two storeys. */
function upper(p:BayPen){
  if(p.tall<=p.h+.1)return;const k=SKINS[p.area];p.box(-2,2,p.h,p.tall,PAPER,PAPER+.02,'parallelPaint');for(let y=p.h+.0;y<p.tall-.5;y+=1.85)p.box(-2,2,y,y+.14,.03,PAPER,k.post,F|T|B);for(const t of [-1.3,1.3])p.box(t-.05,t+.05,p.h,p.tall,.05,PAPER,k.post,F|L|R);
}
type Drawn=Pick<Side,'role'|'bay'|'lit'>;
/** Draws one bay after its part in the row. */
function dress(p:BayPen,{role,bay,lit}:Drawn,h:number){
  if(role==='door')door(p,h,lit);else if(role==='frame')frame(p,h);else if(role==='veil')veil(p);else if(role==='special')(GUEST_BAYS[bay]??HOUSE_BAYS[bay])(p,h,lit);else quiet(p,h);
}
/** One side of a cell of the ground storey, as the plan of the hotel wants it. */
function raiseSide(kit:Kit,s:Side){
  const p=bayPen(kit,s.cx,s.cz,s.dir,s);dress(p,s,placeHash(kit.seed,s.cx,s.cz,s.dir+16));endings(p,s);upper(p);
}
/** All sides of one cell: walls, doors, and the lining of a tight lane. `kit.stand` has been called for the cell. */
export function raiseHotelSides(kit:Kit,cx:number,cz:number){const {sides}=hotelPlan(kit);for(let d=0;d<4;d++){const s=sides.get(sideKey(cx,cz,d));if(s)raiseSide(kit,s);}}
/** A wall of the upper storeys. `cx`,`cz`: the cell one looks from. */
export function raiseUpperSide(kit:Kit,cx:number,cz:number,dir:Dir,kind:string,floor:number,storey:number,mode:Mode='thin'){
  const area=hotelArea(kind),p=bayPen(kit,cx,cz,dir,{mode,area,h:hotelRoomHeight(kind),floor});dress(p,upperBay(kit.seed,cx,cz,dir,area,storey),placeHash(kit.seed,cx,cz,dir+32));
}
/** The stairs have no ceiling. Close the void between the two rows of bays at the full width
 * of the flight. At a landing the exposed edge of the upper slab already closes the last 20 cm. */
export function lineHotelStair(kit:Kit,cx:number,cz:number,floor:number,open:readonly boolean[],foot:boolean){
  const h=hotelRoomHeight('passage'),top=THIRD_HEIGHT-floor;
  for(const dir of [0,1,3] as const){
    if(dir===3&&!foot)continue;
    const p=bayPen(kit,cx,cz,dir,{mode:'thin',area:'guest',h,floor});
    p.box(-2,2,h,open[dir]?top-.20:top,PROUD,PROUD+.02,'parallelPaint');
    if(!open[dir]){
      // The cornice and the skirting stand forward of the wall. Their backs show on the way down and up.
      p.box(-2,2,h-.02,h,0,PROUD,'parallelCeiling',T);
      // The sill across the foot already covers the first 10 cm of the underside on both sides.
      p.box(foot&&dir===0?-1.9:-2,foot&&dir===1?1.9:2,top,top+.02,0,PROUD,oak,B);
    }
  }
}

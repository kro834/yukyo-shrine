import type {FieldLamp} from './lamp-field.ts';
import {STREAK_SLOTS,type LampFieldUniforms} from './lamp-field-finish.ts';
import type {GraphicsQuality} from './preferences.ts';
import {floorBand} from './vertical-layout.ts';

/** How many far lamps run along the floor. The shader loops over a uniform, so a change of quality compiles nothing. */
export const STREAKS:Readonly<Record<GraphicsQuality,number>>={low:2,medium:4,high:6,ultra:8};
export const STREAK_REACH=48;
/** Straight above, the map draws the lamp; behind the eye, its reflection lies out of the picture. */
const CLOSE=2.5,BEHIND=2.2,FADE=.18,CHECKS=48;
type Slot={lamp:number;next:number;gain:number};
/** Chooses the lamps whose light lies on the floor between them and the visitor, and hands their places over only while
 * they are dark. The light itself is worked out in `lampFieldFinish`. */
export class LampStreaks{
 private readonly slots:Slot[]=Array.from({length:STREAK_SLOTS},()=>({lamp:-1,next:-1,gain:0}));
 private readonly u:LampFieldUniforms;private readonly pale:number;private readonly lift?:(x:number,z:number,floor?:number)=>number;
 private count=STREAKS.high;private lamps:readonly FieldLamp[]=[];private burning:(i:number)=>boolean|number=()=>true;
 /** `pale` as for the lamp field; `lift` where the ground rises. */
 constructor(u:LampFieldUniforms,o:{pale?:number;lift?:(x:number,z:number,floor?:number)=>number}={}){this.u=u;this.pale=o.pale??0;this.lift=o.lift;}
 configure(q:GraphicsQuality){this.count=Math.min(STREAK_SLOTS,STREAKS[q]);for(let i=this.count;i<STREAK_SLOTS;i++)this.slots[i].next=-1;}
 /** Every 220 ms or so. `burning` may name the power a lamp has at the moment, for lamps that dim or were lit later.
  * `clear` is asked only for the nearest few. `way`, the view on the floor plan, puts lamps ahead first. */
 select(eye:{x:number;y:number;z:number},floor:number,lamps:readonly FieldLamp[],burning:(i:number)=>boolean|number,clear:(l:FieldLamp)=>boolean,way?:{x:number;z:number}){
  this.lamps=lamps;this.burning=burning;const band=floorBand(floor),near:{i:number;rank:number}[]=[];
  for(let i=0;i<lamps.length;i++){
   const l=lamps[i],dx=l.x-eye.x,dz=l.z-eye.z,far=Math.hypot(dx,dz);if(far>STREAK_REACH||far<CLOSE||floorBand(l.floor)!==band||!(burning(i)))continue;
   near.push({i,rank:way&&dx*way.x+dz*way.z<0?far*BEHIND:far});
  }
  near.sort((a,b)=>a.rank-b.rank||a.i-b.i);
  const chosen=new Set<number>();for(const {i} of near.slice(0,CHECKS)){if(chosen.size>=this.count)break;if(clear(lamps[i]))chosen.add(i);}
  for(const s of this.slots)if(s.next>=0&&!chosen.has(s.next))s.next=-1;else chosen.delete(s.next);
  // A lamp that is only just fading keeps its place; others wait for one that is already dark if they can.
  const open=this.slots.slice(0,this.count).filter(s=>s.next<0),take=(i:number,fits:(s:Slot)=>boolean)=>{const at=open.findIndex(fits);if(at<0)return false;open.splice(at,1)[0].next=i;chosen.delete(i);return true;};
  for(const i of chosen)take(i,s=>s.lamp===i);for(const i of chosen)if(!take(i,s=>s.gain===0))take(i,()=>true);
 }
 step(dt:number){
  const fade=Math.min(.1,Math.max(0,dt||0))/FADE,{u,slots,lamps}=this;let last=0;
  for(let k=0;k<slots.length;k++){
   const s=slots[k];
   if(s.lamp!==s.next){s.gain=Math.max(0,s.gain-fade);if(s.gain===0)s.lamp=s.next;}else if(s.lamp>=0)s.gain=Math.min(1,s.gain+fade);
   const l=lamps[s.lamp],place=u.streakLamp.value[k],light=u.streakColor.value[k];if(!l||s.gain===0){place.w=0;continue;}
   const now=this.burning(s.lamp),power=typeof now==='number'?now>0?now:0:now?l.power:0,[r,g,b]=l.color,white=this.pale,keep=(1-white)/Math.max(r,g,b,1e-6);
   place.set(l.x,l.y+(l.lift??this.lift?.(l.x,l.z,l.floor)??0),l.z,s.gain);light.setRGB((r*keep+white)*power,(g*keep+white)*power,(b*keep+white)*power);last=k+1;
  }
  u.streakCount.value=last;
 }
}

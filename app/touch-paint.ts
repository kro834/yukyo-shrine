import {STICK} from './touch-stick.ts';
import {PETALS,PLAY_SLOTS,type PetalId,type SlotId,type TouchLayout} from './touch-layout.ts';
import type {TouchRouter} from './touch-router.ts';
import type {HudState} from './hud-store.ts';
/** What the key under 屈む reads, and therefore does. */
export type KeyFace='crouch'|'stand'|'turn';
export const FACE_HOLD=.3;
/** 背後 comes and goes this much later than the run. A thumb on its way is aiming at the word it saw, and a run that flickers must not make the key flicker.
 * 屈む and 立つ change at once: that change is the answer to a press. */
export class FaceHold{
 face:KeyFace='crouch';private since=NaN;
 step(t:number,running:boolean,crouching:boolean):KeyFace{
  const next:KeyFace=running?'turn':crouching?'stand':'crouch';
  if(next===this.face){this.since=NaN;return next;}
  if(next!=='turn'&&this.face!=='turn'){this.since=NaN;return this.face=next;}
  // `!(…)` also starts anew when the clock was set back.
  if(!(t>=this.since))this.since=t;
  if(t-this.since>=FACE_HOLD-1e-9){this.face=next;this.since=NaN;}
  return this.face;
 }
 reset(){this.face='crouch';this.since=NaN;}
}
/** The only kind in the bag: 道具 then shows it and uses it at once. In a chase, and where 道具 means the ward, it stays the ward. */
export const soleThing=(s:Pick<HudState,'threat'|'seals'>,have:(id:PetalId)=>number):PetalId|null=>{
 if(s.threat==='chase'||s.seals.item.kind==='ward')return null;
 const kinds=PETALS.filter(id=>have(id)>0);return kinds.length===1?kinds[0]:null;
};
export type PaintPart='base'|'knob'|'live'|'near'|'run'|'wheel'|'face'|SlotId|PetalId;
/** How far the knob leaves the ring: past its edge, so that a run is seen to be pushed for. The ring returns home this long after the lift. */
export const KNOB_REACH=64,HOME_AFTER=.25;
const KEYS:readonly (SlotId|PetalId)[]=[...PLAY_SLOTS,...PETALS],half=(v:number)=>Math.round(v*2)/2;
/** Compares numbers first and builds a string only for what changed: a still thumb costs neither a write nor garbage.
 * At most two transforms a frame come from here, the third is the run arc on the motion bus. */
export class TouchPainter{
 private bx=NaN;private by=NaN;private kx=NaN;private ky=NaN;private flags=-1;private face:KeyFace|''='';private lit=0;private gone=-Infinity;private was=false;
 private readonly put:(part:PaintPart,value:string)=>void;
 constructor(put:(part:PaintPart,value:string)=>void){this.put=put;}
 frame(r:TouchRouter,l:TouchLayout,face:KeyFace,t:number){
  const s=r.stick,down=s.id!==null;
  if(this.was&&!down)this.gone=t;this.was=down;
  const here=down||t-this.gone<HOME_AFTER,dx=s.fx-s.ox,dy=s.fy-s.oy,d=Math.hypot(dx,dy),k=down&&d>0?Math.min(1,KNOB_REACH/d):0;
  const bx=half(here?s.ox:l.stick.x),by=half(here?s.oy:l.stick.y),kx=half(dx*k),ky=half(dy*k);
  if(bx!==this.bx||by!==this.by){this.bx=bx;this.by=by;this.put('base',`translate3d(${bx}px,${by}px,0)`);}
  if(kx!==this.kx||ky!==this.ky){this.kx=kx;this.ky=ky;this.put('knob',`translate3d(${kx}px,${ky}px,0)`);}
  const flags=(down?1:0)|(down&&s.mode==='ring'&&!s.run&&dy<0&&d>STICK.full+8?2:0)|(s.run||s.latch?4:0)|(r.wheel?8:0),turned=this.flags<0?15:flags^this.flags;
  if(turned){
   this.flags=flags;
   if(turned&1)this.put('live',flags&1?'on':'');if(turned&2)this.put('near',flags&2?'on':'');if(turned&4)this.put('run',flags&4?'on':'');if(turned&8)this.put('wheel',flags&8?'on':'');
  }
  if(face!==this.face){this.face=face;this.put('face',face);}
  let lit=0;for(let i=0;i<KEYS.length;i++)if(r.lit(KEYS[i])||r.aim===KEYS[i])lit|=1<<i;
  if(lit!==this.lit){for(let i=0;i<KEYS.length;i++)if((lit^this.lit)&1<<i)this.put(KEYS[i],lit&1<<i?'on':'');this.lit=lit;}
 }
 /** After the nodes were mounted anew everything is unknown. */
 forget(){this.bx=this.by=this.kx=this.ky=NaN;this.flags=-1;this.face='';this.lit=0;this.gone=-Infinity;this.was=false;}
}

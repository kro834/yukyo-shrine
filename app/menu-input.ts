/** One navigation for pad, keys and stick. Screens never look at a device; they hear eight words. */
export type NavMove='up'|'down'|'left'|'right'|'confirm'|'back'|'prev'|'next';
export type MenuNav={
 /** The screen that subscribed last hears the moves alone, so a sheet over a screen needs no agreement with it. */
 subscribe(fn:(m:NavMove)=>void):()=>void;scroll(fn:(dy:number)=>void):()=>void;
 /** A confirm is down now, or something held since `block` has not been let go. */
 readonly holding:boolean;
 /** While set, presses arrive raw as binding tokens ('KeyE', 'Pad4') and move nothing. */
 capture?(fn:((token:string)=>void)|null):void;
};
/** Seconds, and stick travel 0–1. The release lies below the push so that a trembling thumb does not type. */
export const MENU={first:.35,again:.11,push:.55,release:.35,scroll:600,dead:.2} as const;
type Dir='up'|'down'|'left'|'right';
const KEYS:Readonly<Record<string,NavMove>>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'confirm',NumpadEnter:'confirm',Space:'confirm',Escape:'back',PageUp:'prev',PageDown:'next'};
const CROSS:readonly Dir[]=['up','down','left','right'],DOWN=.5;
const isDir=(m:NavMove):m is Dir=>m==='up'||m==='down'||m==='left'||m==='right';
export class MenuInput implements MenuNav{
 private listeners:((m:NavMove)=>void)[]=[];private scrollers:((dy:number)=>void)[]=[];private raw:((token:string)=>void)|null=null;
 private keys=new Set<string>();private staleKeys=new Set<string>();
 private buttons=new Set<number>();private staleButtons=new Set<number>();private latch=false;private swap=false;
 private dir:Dir|null=null;private next=0;private fromStick=false;private staleStick=false;private last=NaN;
 get holding(){
  if(this.latch||this.staleKeys.size>0||this.staleButtons.size>0)return true;
  for(const k of this.keys)if(KEYS[k]==='confirm')return true;
  return this.buttons.has(this.swap?1:0);
 }
 subscribe(fn:(m:NavMove)=>void){this.listeners.push(fn);return()=>{const i=this.listeners.lastIndexOf(fn);if(i>=0)this.listeners.splice(i,1);};}
 scroll(fn:(dy:number)=>void){this.scrollers.push(fn);return()=>{const i=this.scrollers.lastIndexOf(fn);if(i>=0)this.scrollers.splice(i,1);};}
 capture(fn:((token:string)=>void)|null){this.raw=fn;}
 /** A slot waits for whatever is pressed next. */
 get asking(){return this.raw!==null;}
 /** Whatever is down now belongs to the screen before and says nothing until it has been let go. */
 block(){this.staleKeys=new Set(this.keys);this.latch=true;this.staleStick=true;this.dir=null;}
 /** The window lost focus: releases of keys will never arrive. A pad is asked in every frame and tells its own; forgetting it would make a held button a fresh press. */
 clear(){this.keys.clear();this.staleKeys.clear();}
 private say(m:NavMove){this.listeners.at(-1)?.(m);}
 /** `values`: the 18 of normalizePad. `now` in seconds. `look`: the right stick, which scrolls. Without a pad call it with an empty list all the same: only here does `block` learn that nothing is held. */
 pad(values:readonly number[],stick:{x:number;y:number},now:number,swap:boolean,look?:{x:number;y:number}):void{
  const dt=Number.isNaN(this.last)?0:Math.max(0,Math.min(.1,now-this.last));this.last=now;this.swap=swap;
  const before=this.buttons,down=new Set<number>();values.forEach((v,i)=>{if(v>=DOWN)down.add(i);});this.buttons=down;
  if(this.latch){this.staleButtons=new Set(down);this.latch=false;}
  for(const i of this.staleButtons)if(!down.has(i))this.staleButtons.delete(i);
  const fresh=[...down].filter(i=>!before.has(i)&&!this.staleButtons.has(i));
  if(this.raw){for(const i of fresh)this.raw?.('Pad'+i);this.dir=null;this.staleStick=true;return;}
  this.steer(down,stick,now);
  for(const i of fresh){
   if(i===0||i===1)this.say((i===0)!==swap?'confirm':'back');
   else if(i===4||i===5)this.say(i===4?'prev':'next');
   // Options opened the book, so it also closes it.
   else if(i===9)this.say('back');
  }
  const y=look&&Number.isFinite(look.y)?look.y:0,push=Math.max(0,Math.abs(y)-MENU.dead)/(1-MENU.dead);
  if(push>0&&dt>0)this.scrollers.at(-1)?.(Math.sign(y)*push*MENU.scroll*dt);
 }
 private steer(down:ReadonlySet<number>,s:{x:number;y:number},now:number){
  const x=Number.isFinite(s.x)?s.x:0,y=Number.isFinite(s.y)?s.y:0,far=Math.max(Math.abs(x),Math.abs(y));
  if(far<MENU.release)this.staleStick=false;
  const cross=CROSS.find((_,i)=>down.has(12+i)&&!this.staleButtons.has(12+i))??null;
  const tilt:Dir=Math.abs(x)>Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
  const held=this.fromStick&&this.dir!==null;
  const want=cross??(!this.staleStick&&far>=(held?MENU.release:MENU.push)?held&&far<MENU.push?this.dir:tilt:null);
  this.fromStick=cross===null;
  if(want!==this.dir){this.dir=want;if(want){this.next=now+MENU.first;this.say(want);}}
  else if(want&&now>=this.next-1e-6){this.next+=MENU.again;if(this.next<now)this.next=now+MENU.again;this.say(want);}
 }
 /** True when the menu took the key: prevent its default then, on both the press and the release, or a focused button is pressed twice.
  * Feed every key in every phase, so that `block` knows what was held. Repeats of the system count for directions only.
  * `closes`: it is the key that opened this book, so it also closes it. */
 key(code:string,down:boolean,closes=false):boolean{
  const mine=closes?'back':KEYS[code],again=this.keys.has(code);
  if(!down){this.keys.delete(code);const stale=this.staleKeys.delete(code);return this.listeners.length>0&&(!!mine||!!this.raw&&!stale);}
  this.keys.add(code);
  if(!this.listeners.length)return false;
  if(this.raw){if(!again&&!this.staleKeys.has(code))this.raw(code);return true;}
  if(!mine)return false;
  if(!this.staleKeys.has(code)&&(!again||isDir(mine)))this.say(mine);
  return true;
 }
}

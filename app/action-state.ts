import {DEFAULT_BINDINGS,type ActionId,type Bindings,type Token} from './bindings.ts';
const PADS=Array.from({length:18},(_,i)=>'Pad'+i),TRIGGERS=new Set([6,7]),TOUCH='Touch:',PS='Pad16';
const SYSTEM=/^(Control|Alt|Meta|OS)(Left|Right)?$/;
export const PRESS={trigger:{down:.25,up:.12},button:.5,idle:.12,arm:1,arrow:.8} as const;
type KeyLike={code:string;ctrlKey:boolean;altKey:boolean;metaKey:boolean;repeat?:boolean};
/** The token of a keydown, or null when it belongs to the browser (Ctrl+R) or is only the key repeating itself. Key-ups always count. */
export const keyToken=(e:KeyLike):Token|null=>!e.code||e.repeat||e.ctrlKey||e.altKey||e.metaKey?null:e.code;
/** Keys whose page action (focus, scroll, quick find) would tear the player out of a chase. Prevent them during play and nowhere else. */
export const pageKey=(code:string)=>code==='Tab'||code==='Space'||code==='Slash'||code.startsWith('Arrow');
/** Every device ends here. The frame asks for actions, never for keys.
 * A press is latched until endFrame, so a tap shorter than a frame is never lost and never counted twice. */
export class ActionState{
 private bindings:Bindings;private owner=new Map<Token,ActionId>();
 /** Source → does it count? Sources held through a menu stay in here as `false` until they are let go. */
 private down=new Map<string,boolean>();
 private hits=new Set<ActionId>();private lifts=new Set<ActionId>();private tapped=false;private system=new Set<string>();
 private locked=false;private begun=false;private idle=0;private overruled=false;private low=false;
 constructor(b:Bindings=DEFAULT_BINDINGS){this.bindings=b;this.index();}
 use(b:Bindings){if(b===this.bindings)return;this.blockUntilReleased();this.bindings=b;this.index();}
 token(t:Token,down:boolean){
  if(SYSTEM.test(t)){
   if(!down)this.system.delete(t);
   else{this.system.add(t);if(!t.startsWith('Meta')&&!t.startsWith('OS'))return;
    // macOS sends no key-up for a key let go while ⌘ is held; without this the body would run on alone.
    for(const held of this.down.keys())if(!held.startsWith('Pad')&&!held.startsWith('Mouse')&&!held.startsWith(TOUCH))this.set(held,this.owner.get(held),false);}
   return;
  }
  if(down&&this.system.size&&!t.startsWith('Mouse')&&!t.startsWith('Pad'))return;
  this.set(t,t==='Escape'?'menu':this.owner.get(t),down);
 }
 /** Values in standard order (normalizePad); an empty list is a pad that is gone. */
 pad(values:readonly number[]){
  for(let i=0;i<PADS.length;i++){
   const v=values[i]??0,held=this.down.has(PADS[i]),on=TRIGGERS.has(i)?v>(held?PRESS.trigger.up:PRESS.trigger.down):v>PRESS.button;
   if(on!==held)this.set(PADS[i],this.owner.get(PADS[i]),on);
  }
 }
 touch(a:ActionId,down:boolean){this.set(TOUCH+a,a,down);}
 pressed(a:ActionId){return this.hits.has(a);}
 released(a:ActionId){return this.lifts.has(a);}
 held(a:ActionId){
  if(this.down.size===0)return false;
  return this.down.get(TOUCH+a)===true||this.any(this.bindings.keys[a])||this.any(this.bindings.pad[a])||a==='menu'&&this.down.get('Escape')===true;
 }
 move(){
  const x=Number(this.held('right'))-Number(this.held('left')),z=Number(this.held('back'))-Number(this.held('forward')),k=x&&z?Math.SQRT1_2:1;
  return {x:x*k,z:z*k};
 }
 /** Arrow keys as a stick, x to the right and y down, for a LookResponse of their own. */
 look(){
  const on=(t:Token)=>Number(this.down.get(t)===true),x=on('ArrowRight')-on('ArrowLeft'),y=on('ArrowDown')-on('ArrowUp'),k=PRESS.arrow*(x&&y?Math.SQRT1_2:1);
  return {x:x*k,y:y*k};
 }
 /** Anything pressed since the last frame or held, bound or not, except what was already down when the block was set. */
 anyDown(){if(this.tapped)return true;for(const live of this.down.values())if(live)return true;return false;}
 endFrame(){this.hits.clear();this.lifts.clear();this.tapped=false;}
 blockUntilReleased(){for(const source of this.down.keys())this.down.set(source,false);this.endFrame();this.dropSprint();this.overruled=false;}
 /** For lost focus: keys may come up where nobody listens, so they are forgotten; a pad button is still read and must be let go first. */
 clear(){
  for(const source of this.down.keys())if(source.startsWith('Pad'))this.down.set(source,false);else this.down.delete(source);
  this.system.clear();this.endFrame();this.dropSprint();this.overruled=false;
 }
 /** Once per frame, before endFrame. `moving` = the move input is at least .3. */
 sprint(mode:'hold'|'toggle',moving:boolean,dt:number){
  const crouch=this.pressed('crouch'),run=this.pressed('sprint');
  if(crouch){this.locked=false;this.overruled=true;}
  else{
   if(run)this.overruled=false;
   if(this.pressed('sprintLock')||mode==='toggle'&&run){this.locked=!this.locked;this.begun=false;this.idle=0;if(this.locked)this.overruled=false;}
   else if(run)this.locked=false;
  }
  if(this.locked){
   if(moving){this.begun=true;this.idle=0;}
   // Who presses run before moving off gets a second to do so; once under way a stop ends it.
   else{this.idle+=Number.isFinite(dt)?Math.max(0,dt):0;if(this.idle>=(this.begun?PRESS.idle:PRESS.arm)-1e-9)this.locked=false;}
  }
  return this.locked||mode==='hold'&&this.held('sprint')&&!this.overruled;
 }
 /** In `hold` a tap shorter than a frame still goes down now and up on the next one; a release lost to a menu is made good. */
 crouch(mode:'toggle'|'hold'):'toggle'|'down'|'up'|null{
  if(mode==='toggle'){this.low=false;return this.pressed('crouch')?'toggle':null;}
  const down=this.pressed('crouch')||this.held('crouch');
  if(down===this.low)return null;
  this.low=down;return down?'down':'up';
 }
 /** Exhaustion, capture and pause end a locked run; a held button goes on asking, as stamina needs to know. */
 dropSprint(){this.locked=this.begun=false;this.idle=0;}
 private any(tokens:readonly Token[]|undefined){if(tokens)for(const t of tokens)if(this.down.get(t)===true)return true;return false;}
 private set(source:string,action:ActionId|undefined,down:boolean){
  const live=this.down.get(source);
  if(down){
   if(live!==undefined)return;
   // The PS button opens the system's own menu: it is no sign that somebody wants to play.
   this.down.set(source,source!==PS);if(source!==PS)this.tapped=true;if(action)this.hits.add(action);return;
  }
  if(live===undefined)return;
  this.down.delete(source);if(live&&action&&!this.held(action))this.lifts.add(action);
 }
 private index(){
  this.owner.clear();
  for(const family of [this.bindings.keys,this.bindings.pad])for(const [a,tokens] of Object.entries(family) as [ActionId,readonly Token[]][])for(const t of tokens)this.owner.set(t,a);
 }
}

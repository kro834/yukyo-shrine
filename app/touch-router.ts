import {FloatingStick} from './touch-stick.ts';
import {SwipeLook} from './touch-look.ts';
import {PETALS,PLAY_SLOTS,hitCircle,inStrip,type PetalId,type SlotId,type TouchLayout} from './touch-layout.ts';
/** Seconds and points. `settle`: a finger that rests this long presses; one that slides first only looks. */
export const PRESS={settle:.06,slop:10,tap:.2,palm:96,edge:8,pin:.3,pinned:2.5,petal:34,cancel:132,cone:20,yield:.1,travel:3} as const;
/** `turn` marks the key under 屈む that read 背後 when the finger came down; its release carries the same mark, so a hold can never end on the wrong action. */
export type TouchEvent={type:'press'|'release';slot:SlotId;turn?:true}|{type:'petal';id:PetalId}|{type:'wheel';open:boolean}|{type:'tap';x:number;y:number}|{type:'yank';turn:-1|1}|{type:'run'}|{type:'strip'};
/** `only`: the single thing carried, which an instant 道具 then uses. `turning`: the key under 屈む reads 背後. */
export type TouchState={enabled:Partial<Record<SlotId,boolean>>;petals:Partial<Record<PetalId,boolean>>;instantKit:boolean;only?:PetalId|null;turning?:boolean};
export type RouterOptions={settle?:number;runMode?:'ring'|'button'};
/** look: turns the view. armed: down on a key, not decided yet. held: pressed, and turns the view too once it slides. wheel: holds the kit open. */
type Role='look'|'armed'|'held'|'wheel';
type Finger={role:Role;slot:SlotId|null;petal:PetalId|null;turn:boolean;x0:number;y0:number;x:number;y:number;ax:number;ay:number;t0:number;far:boolean};
type Key=`${SlotId}${''|'*'}`;
export type Contact={id:number;x:number;y:number};
/** What a tap on 道具 does. Whoever is hunted lays a ward at once; without one the kit opens if a mirror lies in it, for no other
 * finger reaches the mirror. In peace a bag with one kind of thing needs no choice. `kinds`: what is in the bag. */
export function kitRule(kinds:readonly PetalId[],hunted:boolean,finale:boolean):Pick<TouchState,'instantKit'|'only'>{
 const mirror=kinds.includes('mirror');
 return hunted||finale?{instantKit:!mirror||hunted&&kinds.includes('ward'),only:null}:{instantKit:kinds.length<2,only:kinds.length===1?kinds[0]:null};
}
/** Browsers now and then lose the end of a touch (a sheet slides in, an element goes away). The list of a TouchEvent is always complete:
 * whoever we believe down beyond its length is not, and it is the one farthest from all that are. */
export function strays(believed:readonly Contact[],glass:readonly {x:number;y:number}[]):number[]{
 const left=[...believed],free=[...glass];
 while(left.length&&free.length){
  let a=0,b=0,near=Infinity;
  for(let i=0;i<left.length;i++)for(let j=0;j<free.length;j++){const d=Math.hypot(left[i].x-free[j].x,left[i].y-free[j].y);if(d<near){near=d;a=i;b=j;}}
  left.splice(a,1);free.splice(b,1);
 }
 return left.map(c=>c.id);
}
const RAD=Math.PI/180,THUMB=-2;
/** Turns raw fingers into intent. No DOM, no clock of its own, and nothing allocated while a finger merely moves.
 * Two promises: every press that was handed out is followed by exactly one release, whatever happens to the finger;
 * and a finger that was already down when the layout or the game changed means nothing until it is lifted. */
export class TouchRouter{
 private readonly thumb=new FloatingStick();private readonly eyes=new SwipeLook();private readonly fingers=new Map<number,Finger>();
 private layout:TouchLayout;private state:TouchState;private settle:number=PRESS.settle;private slow=1;
 private queue:TouchEvent[]=[];private driver:number|null=null;private drove=-Infinity;private ran=false;
 private thumbAt=0;private thumbX=0;private thumbY=0;private thumbStill=false;
 private open=false;private by:number|null=null;private aimed:PetalId|null=null;private until=0;
 /** What the game has been told and has not been told the end of. */
 private told=new Set<Key>();private toldOpen=false;
 constructor(layout:TouchLayout,state:TouchState,o:RouterOptions={}){this.layout=layout;this.state=state;this.configure(o);}
 configure(o:RouterOptions){
  this.settle=o.settle&&o.settle>0?o.settle:PRESS.settle;this.slow=Math.max(1,this.settle/PRESS.settle);
  const mode=o.runMode??'ring';if(mode!==this.thumb.mode){this.thumb.mode=mode;this.thumb.clear();}
 }
 /** Call it when either has changed. New places drop every finger; a key that is gone turns its undecided finger into a look. */
 use(layout:TouchLayout,state:TouchState){
  this.state=state;if(layout!==this.layout){this.layout=layout;this.clear();}
  // A chase began over the pinned petals: 道具 must lay a ward again, not close a menu.
  if(state.instantKit&&this.open&&this.by===null)this.close();
 }
 /** False when the touch is none of the game's business: a palm, or the rim where the system's own gestures begin. */
 down(id:number,x:number,y:number,t:number,contact=0){
  if(!Number.isFinite(x+y+t))return false;
  // The same finger twice: its lift was lost on the way.
  if(this.fingers.has(id)||this.thumb.id===id)this.cancel(id,t);
  const l=this.layout;
  if(contact>=PRESS.palm||x<PRESS.edge||x>l.w-PRESS.edge||y<PRESS.edge||y>l.h-PRESS.edge)return false;
  if(this.open){const petal=hitCircle(l.petals,PETALS,x,y);if(petal){this.add(id,'armed',null,petal,x,y,t);return true;}}
  // Only keys that are there: an empty 使う casts no shadow over 道具. A second finger on a key already down looks, else the first lift would end the other's hold.
  const slot=hitCircle(l.slots,PLAY_SLOTS.filter(k=>this.state.enabled[k]),x,y);
  if(slot&&!this.busy(slot)){this.add(id,'armed',slot,null,x,y,t);return true;}
  if(this.thumb.id===null&&x>=l.stick.x0&&x<=l.stick.x1&&y>=l.stick.y0&&y<=l.stick.y1){this.thumbAt=t;this.thumbX=x;this.thumbY=y;this.thumbStill=true;return this.thumb.down(id,x,y,t);}
  this.add(id,'look',null,null,x,y,t);this.lead(id,t);return true;
 }
 move(id:number,x:number,y:number,t:number){
  if(!Number.isFinite(x+y+t))return;
  if(id===this.thumb.id){
   if(this.thumbStill&&Math.hypot(x-this.thumbX,y-this.thumbY)>PRESS.slop)this.thumbStill=false;
   this.thumb.move(id,x,y,t);const turn=this.thumb.takeYank();if(turn)this.queue.push({type:'yank',turn});return;
  }
  const f=this.fingers.get(id);if(!f)return;
  const dx=x-f.x,dy=y-f.y;f.x=x;f.y=y;
  if(!f.far&&Math.hypot(x-f.x0,y-f.y0)>PRESS.slop){f.far=true;if(f.role==='armed')f.role='look';}
  if(f.role==='wheel'){if(this.by===id)this.reach(f);return;}
  if(f.role==='armed'||f.role==='held'&&!f.far)return;
  const way=Math.hypot(x-f.ax,y-f.ay);
  if(this.driver!==id){
   // The newest finger leads. One that only rests there, a palm or a spare finger, loses the lead to one that really travels; trembling is no travel.
   if(this.driver!==null&&(way<PRESS.travel||t-this.drove<=PRESS.yield)){if(way>=PRESS.travel){f.ax=x;f.ay=y;}return;}
   this.lead(id,t);f.ax=x;f.ay=y;
  }else if(way>=1){f.ax=x;f.ay=y;this.drove=t;}
  this.eyes.move(dx,dy,t);
 }
 up(id:number,t:number){
  if(id===this.thumb.id){
   if(this.thumbStill&&!this.thumb.run&&t-this.thumbAt<=PRESS.tap*this.slow)this.tap(this.thumbX,this.thumbY);
   this.thumb.up(id,t);return;
  }
  const f=this.fingers.get(id);if(!f)return;
  // Lifted before the settle, or between two frames: pressed all the same.
  if(f.role==='armed')this.fire(id,f,t);
  this.drop(id,f);
  if(f.role==='wheel'){
   if(!this.open||this.by!==id)return;
   this.by=null;
   if(this.aimed)this.choose(this.aimed);else if(f.far||t-f.t0>PRESS.pin*this.slow)this.close();else if(!this.state.instantKit)this.until=t+PRESS.pinned*this.slow;
   // The chase began under this very tap.
   else{this.close();if(this.state.only)this.queue.push({type:'petal',id:this.state.only});else this.queue.push({type:'press',slot:'kit'},{type:'release',slot:'kit'});}
  }else if(f.role==='look'&&!f.far&&t-f.t0<=PRESS.tap*this.slow){if(inStrip(this.layout,f.x,f.y))this.queue.push({type:'strip'});else this.tap(f.x,f.y);}
 }
 /** The system took the finger. Nothing undecided happens, and a run stops at once instead of waiting to be gripped again. */
 cancel(id:number,_t:number){
  if(id===this.thumb.id){this.thumb.clear();return;}
  const f=this.fingers.get(id);if(!f)return;
  this.drop(id,f);if(f.role==='wheel'&&this.by===id)this.close();
 }
 /** A press by screen reader, switch or keyboard, which has no finger. */
 poke(key:SlotId|PetalId,t:number){
  if(key==='bell'||key==='ward'||key==='mirror'){if(this.open)this.choose(key);return;}
  if(!this.state.enabled[key]||this.busy(key))return;
  const f:Finger={role:'armed',slot:key,petal:null,turn:!!this.state.turning,x0:0,y0:0,x:0,y:0,ax:0,ay:0,t0:t,far:false};
  this.fire(THUMB,f,t);this.finish(f);if(this.by===THUMB){this.by=null;this.until=Infinity;}
 }
 /** Once per frame, on the clock of the pointer events, before take(). */
 step(t:number,dt:number,crouching:boolean){
  this.thumb.step(t,dt,crouching);const run=this.thumb.run;if(run&&!this.ran)this.queue.push({type:'run'});this.ran=run;
  if(this.fingers.size)for(const [id,f] of this.fingers)if(f.role==='armed'&&t-f.t0>=this.settle-1e-9)this.fire(id,f,t);
  if(this.open&&this.by===null&&t>this.until)this.close();
 }
 take():TouchEvent[]{
  const q=this.queue;if(!q.length)return q;
  this.queue=[];
  for(const e of q)if(e.type==='press')this.told.add(this.key(e.slot,e.turn));else if(e.type==='release')this.told.delete(this.key(e.slot,e.turn));else if(e.type==='wheel')this.toldOpen=e.open;
  return q;
 }
 /** Pause, rotation, capture, lost focus. Presses nobody has taken yet are forgotten; those handed out get their release. */
 clear(){
  this.fingers.clear();this.thumb.clear();this.eyes.clear();this.driver=this.by=this.aimed=null;this.ran=this.open=false;this.drove=-Infinity;this.queue=[];
  for(const k of this.told)this.queue.push(this.event('release',k.replace('*','') as SlotId,k.endsWith('*')));
  if(this.toldOpen)this.queue.push({type:'wheel',open:false});
 }
 /** The game begins under a finger: stick and view go on with it, keys do not. The pause was a key before as well. */
 disarm(){for(const f of this.fingers.values()){if(f.slot==='menu'&&f.role!=='look')continue;f.far=true;if(f.role==='armed')f.role='look';}this.thumbStill=false;}
 /** Every finger believed to be on the glass, for strays(). */
 contacts():Contact[]{const out:Contact[]=[];if(this.thumb.id!==null)out.push({id:this.thumb.id,x:this.thumb.fx,y:this.thumb.fy});for(const [id,f] of this.fingers)out.push({id,x:f.x,y:f.y});return out;}
 get stick():FloatingStick{return this.thumb;}
 /** Points to turn by this frame; the object is reused. */
 look(dt:number){return this.eyes.take(dt);}
 get looking(){return this.driver!==null;}
 get touching(){return this.fingers.size>0||this.thumb.id!==null;}
 get wheel(){return this.open;}
 get layoutNow(){return this.layout;}
 get aim(){return this.aimed;}
 /** Is this key lit? True from the first touch on, long before it is decided. */
 lit(key:SlotId|PetalId){for(const f of this.fingers.values())if((f.slot===key||f.petal===key)&&f.role!=='look')return true;return false;}
 /** A tap in the picture is 使う as well. While a finger holds that key it must not be let go by another. */
 private tap(x:number,y:number){if(!this.busy('use'))this.queue.push({type:'tap',x,y});}
 private add(id:number,role:Role,slot:SlotId|null,petal:PetalId|null,x:number,y:number,t:number){this.fingers.set(id,{role,slot,petal,turn:slot==='crouch'&&!!this.state.turning,x0:x,y0:y,x,y,ax:x,ay:y,t0:t,far:false});}
 private lead(id:number,t:number){this.driver=id;this.drove=t;this.eyes.begin(t);}
 private busy(slot:SlotId){for(const f of this.fingers.values())if(f.slot===slot&&f.role!=='look')return true;return false;}
 private key(slot:SlotId,turn?:boolean):Key{return turn?`${slot}*`:slot;}
 private event(type:'press'|'release',slot:SlotId,turn:boolean):TouchEvent{return turn?{type,slot,turn:true}:{type,slot};}
 private fire(id:number,f:Finger,t:number){
  f.role='held';
  if(f.petal){if(this.open)this.choose(f.petal);else{f.role='look';f.far=true;}return;}
  const slot=f.slot!;
  if(!this.state.enabled[slot]){f.role='look';f.far=true;return;}
  if(slot==='kit'){
   if(this.open){this.close();f.slot=null;return;}
   if(!this.state.instantKit){this.open=true;this.by=id;this.aimed=null;this.until=t+PRESS.pinned*this.slow;this.queue.push({type:'wheel',open:true});f.role='wheel';return;}
   if(this.state.only){this.queue.push({type:'petal',id:this.state.only});f.slot=null;return;}
  }else if(this.open)this.close();
  if(slot==='run')this.thumb.latch=!this.thumb.latch;else if(slot==='crouch'&&!f.turn)this.thumb.latch=false;
  this.queue.push(this.event('press',slot,f.turn));
 }
 private drop(id:number,f:Finger){this.fingers.delete(id);if(this.driver===id)this.driver=null;this.finish(f);}
 private finish(f:Finger){if(f.role==='held'&&f.slot)this.queue.push(this.event('release',f.slot,f.turn));}
 private reach(f:Finger){
  const c=this.layout.slots.kit,k=this.layout.scale,dx=f.x-c.x,dy=f.y-c.y,d=Math.hypot(dx,dy);this.aimed=null;
  // A thumb that landed on the rim of the key is already 34 pt out; it has chosen nothing before it moves.
  if(!f.far||d<PRESS.petal*k||d>PRESS.cancel*k)return;
  const a=Math.atan2(dy,dx);let near=PRESS.cone*RAD+1e-6;
  for(const id of PETALS){const p=this.layout.petals[id],e=a-Math.atan2(p.y-c.y,p.x-c.x),off=Math.abs(Math.atan2(Math.sin(e),Math.cos(e)));if(this.state.petals[id]&&off<=near){near=off;this.aimed=id;}}
 }
 private choose(id:PetalId){if(this.state.petals[id])this.queue.push({type:'petal',id});this.close();}
 private close(){if(this.open)this.queue.push({type:'wheel',open:false});this.open=false;this.by=this.aimed=null;}
}

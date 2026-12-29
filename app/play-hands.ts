import {ActionState,keyToken,pageKey} from './action-state.ts';
import type {ActionId,Bindings} from './bindings.ts';
import {DeviceTracker,firstDevice,type DeviceSignal} from './input-device.ts';
import {LockFlow,LOCK,askPointerLock,keepEscape} from './pointer-lock.ts';
import {GamepadSession,normalizePad,type Pad} from './gamepad-input.ts';
import {LookResponse} from './look-response.ts';
import {TurnBack,TURN} from './turn-back.ts';
import {Locomotion,moveStick} from './locomotion.ts';
import {HapticPlayer} from './haptics.ts';
import {viewDelta} from './view-controls.ts';
import type {Preferences} from './preferences.ts';
type Pos={x:number;y:number;z:number};
/** What the hands need of a world. */
export type PlayBody={/** Radians by which the world itself has turned the visitor since the last question. */takeTurn?():number;readonly crouching:boolean;readonly riding:boolean;canRun():boolean;toggleCrouch():boolean;hold(down:boolean):void;resetHands():void;step(dt:number):boolean;
 travel(v:{x:number;z:number},heading:number,running:boolean,dt:number):Pos&{running:boolean};move(x:number,z:number,yaw:number,sprint:boolean,dt:number):Pos&{running:boolean};camera:{position:{set(x:number,y:number,z:number):unknown};rotation:{readonly y:number;set(x:number,y:number,z:number):unknown}}};
export type Leave='hidden'|'blur'|'lock'|'pad';
/** What the thumbs do; null without a touch layer. `look` is in CSS px. */
export type Thumbs={stick:{x:number;z:number;run:boolean};look(dt:number):{x:number;y:number}}|null;
type Actuator={playEffect?:(kind:string,o:object)=>Promise<unknown>;reset?:()=>Promise<unknown>};
const clampPitch=(v:number)=>Math.max(-1.3,Math.min(1.3,v));
/** Everything a visitor holds, for the life of the page: keys, mouse, pointer lock, pads, and what became of them in this frame.
 * `playing` = the night is open or about to begin; outside it nothing is taken from the page. */
export function createHands(root:HTMLElement,host:{playing():boolean;prefs():Preferences;leave(why:Leave):void},bindings:Bindings){
 const act=new ActionState(bindings),any=(q:string)=>matchMedia('(any-pointer:'+q+')').matches,devices=new DeviceTracker(firstDevice(any('coarse'),any('fine'))),flow=new LockFlow(),session=new GamepadSession();
 const stick=new LookResponse(),arrows=new LookResponse(),turn=new TurnBack(),loco=new Locomotion(),doc=root.ownerDocument,win=doc.defaultView!,life=new AbortController(),now=()=>performance.now()/1000;
 let pad:Pad|null=null,values:number[]=[],raw={mx:0,my:0,lx:0,ly:0},mouse={yaw:0,pitch:0},heading=0,pitch=0,rate=0,timer=0;
 const motor=()=>(pad as {vibrationActuator?:Actuator}|null)?.vibrationActuator;
 const haptics=new HapticPlayer({rumble:(duration,strongMagnitude,weakMagnitude)=>{void motor()?.playEffect?.('dual-rumble',{startDelay:0,duration,strongMagnitude,weakMagnitude}).catch(()=>{});},vibrate:t=>{navigator.vibrate?.(t);},stop:()=>{void motor()?.reset?.().catch(()=>{});navigator.vibrate?.(0);}});
 const shown=()=>{haptics.device=devices.current;root.dataset.device=devices.current;};
 const signal=(s:DeviceSignal)=>{const changed=devices.signal(s,now());if(changed){turn.reset();shown();}return changed;};
 shown();
 const ask=()=>{
  // Nothing to wait for where locking does not exist: both tries are spent at once and the view turns by dragging.
  if(!('requestPointerLock' in root)){flow.failed(performance.now());flow.failed(performance.now());return;}
  void askPointerLock(root).then(ok=>{
  if(ok){flow.acquired(performance.now());if(flow.state!=='held')doc.exitPointerLock();}
  else if(flow.state==='wanted'&&flow.failed(performance.now())==='retry')timer=win.setTimeout(ask,LOCK.cooldown);});};
 /** In the press that starts or resumes. Returns the ms until the browser may answer: >0 → 「カーソルを固定しています…」. */
 const lock=()=>{
  if(devices.current==='touch'||devices.current==='pad'&&!devices.mapperSeen)return 0;
  win.clearTimeout(timer);const wait=flow.request(performance.now());if(wait)timer=win.setTimeout(ask,wait);else if(flow.state!=='held')ask();return wait;
 };
 const unlock=()=>{win.clearTimeout(timer);flow.lost(true,performance.now());if(doc.pointerLockElement)doc.exitPointerLock();};
 const on=<E extends Event>(at:EventTarget,type:string,fn:(e:E)=>void)=>at.addEventListener(type,fn as EventListener,{capture:true,signal:life.signal});
 const bound=(t:string)=>t==='Escape'||t.startsWith('Arrow')||Object.values(bindings.keys).some(list=>list.includes(t));
 on<KeyboardEvent>(win,'keydown',e=>{
  if(!host.playing())return;if(pageKey(e.code)&&!e.ctrlKey&&!e.altKey&&!e.metaKey)e.preventDefault();
  const t=keyToken(e)??(/^(Meta|OS)/.test(e.code)?e.code:null);if(!t)return;
  act.token(t,true);if(bound(t))signal({kind:'key'});
 });
 on<KeyboardEvent>(win,'keyup',e=>act.token(e.code,false));
 on<MouseEvent>(win,'mousemove',e=>{
  if(!host.playing())return;signal({kind:'mouse-move',travel:Math.hypot(e.movementX,e.movementY)});
  if(flow.state==='held'?flow.skipMove():flow.state!=='dragging'||!e.buttons)return;
  if(devices.current==='pad'&&devices.mapperSeen)return; // the same stick already turns the view
  const d=viewDelta('mouse',e.movementX,e.movementY,host.prefs());mouse.yaw+=d.yaw;mouse.pitch+=d.pitch;
 });
 on<MouseEvent>(win,'mousedown',e=>{
  if(!host.playing()||(e.target as Element|null)?.closest?.('[data-ui]'))return;if(e.button===1)e.preventDefault(); // no autoscroll
  signal({kind:'mouse-button'});if(devices.current==='touch')return; // the click a browser replays after a tap
  if(flow.state==='free'){lock();if(devices.current==='kbm')return;}
  if(flow.swallows(performance.now(),(e.buttons&~[1,4,2][e.button])!==0)||flow.state==='dragging'&&e.button===0)return;
  act.token('Mouse'+e.button,true);
 });
 on<MouseEvent>(win,'mouseup',e=>{flow.swallows(performance.now(),e.buttons!==0);act.token('Mouse'+e.button,false);});
 on<Event>(win,'contextmenu',e=>{if(host.playing())e.preventDefault();});
 on<PointerEvent>(win,'pointerdown',e=>{if(e.pointerType!=='mouse'&&signal({kind:'touch'}))unlock();});
 on(doc,'pointerlockchange',()=>{if(!doc.pointerLockElement&&flow.lost(false,performance.now())==='pause')host.leave('lock');});
 on(doc,'fullscreenchange',()=>keepEscape(!!doc.fullscreenElement));
 on<Event>(win,'blur',e=>{if(e.target===win){act.clear();host.leave('blur');}});
 on(doc,'visibilitychange',()=>{if(doc.hidden){act.clear();host.leave('hidden');}});
 /** Every entry into play and every end of a body: start, resume, capture, ride, pause. */
 const reset=(w?:PlayBody)=>{act.blockUntilReleased();stick.reset();arrows.reset();turn.reset();loco.reset();w?.resetHands();haptics.stop();mouse={yaw:0,pitch:0};rate=0;};
 /** The press that opens the night does nothing else, but a hand that is already walking goes on walking. */
 const begin=(w:PlayBody)=>{act.endFrame();mouse={yaw:0,pitch:0};w.resetHands();};
 return {act,devices,flow,haptics,session,lock,unlock,reset,begin,
  get pad(){return pad;},get values(){return values;},get raw(){return raw;},
  bind(next:Bindings){bindings=next;act.use(next);},
  face(yaw:number,p=0){heading=yaw;pitch=p;},
  /** 1. First thing in every frame, in every phase. */
  read(pads:readonly (Pad|null)[]){
   const poll=session.poll(pads),before=values;pad=poll.pad;raw=poll.input.raw;values=pad?normalizePad(pad):[];act.pad(values);
   if(!pad){if(before.length&&signal({kind:'pad-lost'}))host.leave('pad');return;}
   signal({kind:'pad',edge:values.some((v,i)=>i!==16&&v>.5&&!((before[i]??0)>.5)),stick:Math.max(Math.hypot(raw.mx,raw.my),Math.hypot(raw.lx,raw.ly))});
  },
  /** A stick-to-mouse mapper needs the captured cursor; nobody else waits for one. */
  get gated(){return devices.current==='pad'&&devices.mapperSeen&&(flow.state==='free'||flow.state==='wanted')&&'requestPointerLock' in root;},
  /** 4 and 5. Eyes, then legs. `steps`: simulationSteps(dt). True when a mask caught the visitor. */
  body(w:PlayBody,thumbs:Thumbs,dt:number,steps:{count:number;dt:number},hotel:boolean,bob:(running:boolean,moving:boolean)=>number):{caught:boolean;running:boolean}{
   const p=host.prefs(),o={sensitivity:p.stickSensitivity,invertY:p.invertY},keys=act.move(),arrow=act.look(),t=thumbs?.stick,crouch=act.crouch(p.crouchMode);
   if(w.riding){turn.reset();loco.reset();}
   if(crouch&&(crouch==='toggle'||w.crouching!==(crouch==='down')))w.toggleCrouch();if(crouch&&w.crouching)loco.duck();
   if(!w.canRun())act.dropSprint();
   const far=Math.max(Math.hypot(raw.mx,raw.my),Math.hypot(keys.x,keys.z),t?Math.hypot(t.x,t.z):0),run=act.sprint(p.sprintMode,far>=.3,dt)||!!t?.run;
   const s=moveStick(raw.mx,raw.my,run),x=s.x+keys.x+(t?.x??0),z=s.z+keys.z+(t?.z??0);
   const a=stick.step(raw.lx,raw.ly,dt,o),b=arrows.step(arrow.x,arrow.y,dt,o),d=thumbs?.look(dt),c=d?viewDelta('touch',d.x,d.y,p):{yaw:0,pitch:0};
   const yaw=a.yaw+b.yaw+c.yaw+mouse.yaw+(w.takeTurn?.()??0);pitch=clampPitch(pitch+a.pitch+b.pitch+c.pitch+mouse.pitch);mouse={yaw:0,pitch:0};if(dt>0)rate=yaw/dt;
   if(act.pressed('turn')&&!w.riding)turn.press(heading,rate,x);if(act.released('turn'))turn.release(TURN.tap*p.textScale);
   const r=turn.step(dt,heading,yaw,p.lessMotion);if(r.committed){loco.turnBy(r.heading-heading);pitch=0;}heading=r.heading;
   w.camera.rotation.set(pitch*(1-r.level),r.view,0);w.hold(act.held('use'));
   let running=false;
   for(let i=0;i<steps.count;i++){
    const v=hotel?null:loco.step(x,z,run,w.canRun(),steps.dt),at=v?w.travel(v,heading,v.sprint,steps.dt):w.move(x,z,heading,run,steps.dt);
    running=at.running;w.camera.position.set(at.x,at.y+bob(running,v?v.x!==0||v.z!==0:x!==0||z!==0),at.z);
    if(w.step(steps.dt)){reset(w);heading=w.camera.rotation.y;pitch=0;return {caught:true,running:false};}
   }
   return {caught:false,running};
  },
  yank(sign:-1|1){turn.yank(sign);},
  /** 8. Last thing in every frame, in every phase. */
  done(){haptics.strength=host.prefs().vibration;haptics.step(now());act.endFrame();},
  dispose(){win.clearTimeout(timer);life.abort();haptics.stop();unlock();},
 };
}
/** The order in which presses of one frame are spent; crouch, turn and use-held are read by body(). */
export const PRESS_ORDER:readonly ActionId[]=['menu','map','light','burst','timeStop','mirror','item','bell','ward','use'];
export type Hands=ReturnType<typeof createHands>;

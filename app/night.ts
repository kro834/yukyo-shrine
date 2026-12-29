import type {ActionId} from './bindings.ts';
import {shakeSeal,type SealId} from './ability-dock.tsx';
import {BurstInput} from './burst-input.ts';
import {FramePacer} from './frame-pacer.ts';
import {hapticFor} from './haptics.ts';
import {HudLoop} from './hud-loop.ts';
import type {MotionBus} from './hud-motion.ts';
import type {HudState,Store} from './hud-store.ts';
import type {ItemKind} from './item-bag.ts';
import {effectiveFov} from './lens.ts';
import {LORE} from './lore.ts';
import type {ReplyId} from './notices.ts';
import type {PageMemory} from './page-memory.ts';
import type {NoteEntry,PauseStatus} from './pause-book.tsx';
import {simulationSteps} from './performance-budget.ts';
import {PRESS_ORDER,type Hands} from './play-hands.ts';
import {takeSlots} from './relics/hand.ts';
import {formatRunTime} from './run-progress.ts';
import type {Session} from './screen-flow.ts';
import type {ShrineWorld} from './shrine-world.ts';
import {heartbeat,type Mood,type SoundFrame,type Soundscape} from './soundscape.ts';
import type {TouchLayerHandle} from './touch-layer.tsx';
import type {ViewNow} from './world-contract.ts';
/** What outlives a night and is lent to it. */
export type NightDesk={/** Holds the seals that shake. */root:HTMLElement;hands:Hands;fingers:{readonly current:TouchLayerHandle|null};store:Store<HudState>;bus:MotionBus;memory:PageMemory;sound:Soundscape;/** Held in one hand: the lens is cut to the screen. */phone:boolean};
/** Why a frame of play was the last one for now. */
export type NightEnd='menu'|'cards'|'cleared'|null;
/** Radians a second of the walking and the running body, how far the eye rises with it, and the share of it a torch needs to follow. */
const GAIT={walk:10,run:16,low:.018,high:.03,torch:.4} as const,MENU_RATE=12;
/** One built night, from its first word to its gate: the world, the voice of the interface, and the one frame in which
 * hands, world, sound and picture meet. */
export function openNight(world:ShrineWorld,session:Session,desk:NightDesk){
 const {hands,store,memory,sound,fingers}=desk,{camera}=world,gallery=session.mode==='gallery',hotel=session.stage==='ultrareal',prefs=()=>memory.now().prefs;
 const loop=new HudLoop(store,desk.bus,memory.now().guidance,{gallery,prefs,startTolls:world.nightStatus().startTolls});
 let quality=prefs().quality;
 const flash=new BurstInput(),pacer=new FramePacer(),clues=new Map<string,string>();
 let map=false,at=0,stride=0,sway=0,afoot=false;
 // Filled anew in every frame, never made anew.
 const seen:ViewNow={slots:takeSlots(desk.root)},heard:SoundFrame={mood:'play',pressure:0,chase:false,frozen:false,exhausted:false,area:'',elevation:0},eye={yaw:0,x:0,z:0},said={device:hands.devices.current,mapOpen:false,metres:0};
 const swinging=()=>prefs().motion&&!prefs().lessMotion;
 const fold=(open:boolean)=>{if(open===map)return;map=open;sound.ui(open?'open':'close');};
 /** A press that cannot be obeyed is answered: by a word at hand, by the seal that shakes its head, by the glass. */
 const refuse=(word:ReplyId|null,seal?:SealId)=>{if(word)loop.reply(word);if(seal)shakeSeal(desk.root,seal,prefs().lessMotion);hands.haptics.touch('deny',at/1000);};
 const unfold=()=>{if(map)return fold(false);if(world.running||!world.mapSource()?.legible)return refuse('blocked');fold(true);loop.did('map');};
 const switchLight=(on:boolean)=>{if(world.flashlight.visible===on)return;world.flashlight.visible=on;loop.did('light');if(map&&!world.mapSource()?.legible)fold(false);};
 const use=()=>{switch(world.press()){case 'door':return loop.did('door');case 'nothing-to-offer':return refuse('noBead');case 'hold-the-ring':return refuse('hold');case 'gate-open':return refuse('gateOpen');}};
 const tool=(kind?:ItemKind)=>{
  const bag=world.abilities(),r=world.useItem(kind);if(r==='thrown'||r==='placed')return;
  refuse(!kind&&!bag.bell&&!bag.ward?'noItem':r==='full'?'wardsFull':r==='riding'?'blocked':r,'item');
 };
 /** One press of play, wherever it came from. */
 const perform=(a:ActionId)=>{
  if(a==='map')return unfold();if(a==='light')return switchLight(!world.flashlight.visible);if(a==='use')return use();
  if(gallery)return; // nobody there to be stopped, lured or bound
  switch(a){
   case 'burst':if(world.abilities().burst.struck)refuse('burstGone','burst');else flash.request(at);break;
   case 'timeStop':if(!world.stopTime())refuse(world.riding?'blocked':null,'stop');break;
   case 'mirror':if(!world.useMirror())refuse(world.abilities().mirror.active>0?'mirrorOn':'noMirror','mirror');break;
   case 'item':tool();break;case 'bell':case 'ward':tool(a);break;
  }
 };
 const bob=(running:boolean,moving:boolean)=>{afoot=moving&&!world.riding;return swinging()?Math.sin(stride)*(running?GAIT.high:GAIT.low)*sway:0;};
 /** Everything the world has said since the last time, to ear, hand and eye. */
 const tell=()=>{
  const batch=world.drainCues();
  for(const cue of batch){
   sound.cue(cue);hands.haptics.play(hapticFor(cue),at/1000);
   if(cue.kind==='chase')fold(false);
   else if(cue.kind==='note'){fold(false);memory.found(cue.id);if(cue.clue)clues.set(cue.id,cue.clue);}
  }
  loop.cues(batch,world,world.nightStatus().reward);
 };
 const lens=(running:boolean,ease:number)=>{
  const want=effectiveFov(prefs().fov,camera.aspect,desk.phone)+(running&&swinging()?4:0);
  if(Math.abs(camera.fov-want)>.02){camera.fov+=(want-camera.fov)*ease;camera.updateProjectionMatrix();}
 };
 const listen=(mood:Mood,known:'none'|'search'|'chase')=>{
  const run=world.runStatus(),here=world.soundState(),chase=known==='chase';
  heard.mood=mood;heard.pressure=mood==='play'?run.pressure:0;heard.chase=chase;heard.frozen=here.frozen;heard.exhausted=world.staminaStatus().exhausted;heard.area=here.area;heard.elevation=here.elevation;heard.stream=here.stream;heard.stillness=here.stillness;
  if(chase&&mood==='play'){const beat=heartbeat(run.pressure,true,here.frozen);if(beat)hands.haptics.beat(beat.level,beat.bpm,at/1000);}
  sound.frame(heard);
 };
 const paint=(time:number,menu:boolean)=>{
  const p=prefs();seen.menu=menu;seen.map=map;seen.reducedMotion=p.lessMotion;seen.softFlash=p.softFlash;seen.beatAge=sound.beatAge();
  seen.sway=swinging()&&sway>GAIT.torch?sway:undefined;seen.stride=stride;world.render(time,seen);
 };
 const speak=(dt:number,metres:number)=>{eye.yaw=camera.rotation.y;eye.x=camera.position.x;eye.z=camera.position.z;said.device=hands.devices.current;said.mapOpen=map;said.metres=metres;loop.frame(dt,world,eye,said);};
 return {
  world,loop,perform,switchLight,get mapOpen(){return map;},
  /** The picture stands and waits for the first movement; whatever is held now belongs to the screen before. */
  ready(fresh:boolean){hands.reset(world);if(fresh)hands.face(0);lens(false,1);speak(0,0);},
  begin(){hands.begin(world);},
  /** Out of play, for whatever reason. */
  rest(){hands.reset(world);fingers.current?.clear();flash.clear();memory.learn(loop.guidance);},
  /** One frame of play: presses, eyes and legs, what the world says, interface, sound, picture. */
  play(time:number,ms:number,dt:number):NightEnd{
   // Behind the lines of a capture nothing is seen: there a press only ends them and spends no tool.
   at=time;const covered=!!store.get().caught;for(const a of PRESS_ORDER)if(hands.act.pressed(a)){if(a==='menu')return 'menu';if(covered)loop.dismiss();else perform(a);}
   const shot=flash.consume(time,world.burstCooldown);if(shot==='fire')world.burst();else if(shot)refuse(null,'burst');
   // An offering may be answered with a question; until it is settled the night stands still.
   if(world.pact().ask){tell();fold(false);return 'cards';}
   const {x,z}=camera.position,out=hands.body(world,fingers.current?.router??null,dt,simulationSteps(dt),hotel,bob);
   if(out.caught){loop.capture(world.captureReport());fingers.current?.clear();flash.clear();fold(false);memory.learn(loop.guidance);}
   if(out.running)fold(false);
   stride+=afoot?dt*(out.running?GAIT.run:GAIT.walk):0;sway+=((afoot?1:0)-sway)*Math.min(1,dt*8);
   tell();if(world.completed)return 'cleared';
   lens(out.running&&afoot,Math.min(1,dt*8));speak(dt,out.caught||world.riding?0:Math.hypot(camera.position.x-x,camera.position.z-z));
   listen('play',world.known().state);world.observeFrame(ms,true);paint(time,false);
   return world.pact().ask?'cards':null;
  },
  /** Behind a book, the cards or the last line before the first step: nothing moves, so a few pictures a second will do. */
  idle(time:number,ms:number,mood:Mood){at=time;listen(mood,'none');world.observeFrame(ms,false);if(pacer.due(time,MENU_RATE))paint(time,true);},
  /** New preferences, or a screen that was turned. */
  tune(){
   world.configure(prefs());lens(false,1);
   // Another quality has shaders of its own; readied behind the book they cost no frame of the night.
   if(quality!==prefs().quality){quality=prefs().quality;void world.prepare().catch(()=>{});}
  },
  resize(){world.resize();lens(false,1);},
  status():PauseStatus{
   const run=world.runStatus(),night=world.nightStatus(),omen=world.omenStatus(),{title,detail}=world.objective(),notes=world.noteStatus();
   return {objective:{title,detail},time:formatRunTime(run.elapsed),captures:run.deaths,escapes:run.escapes,bells:night.tolls,phase:night.name,omens:omen.names.map((name,i)=>({name,line:omen.lines[i]})),notes:[notes.found.length,notes.total],pacts:world.pactStatus()};
  },
  notes():NoteEntry[]{const {archive}=memory.now();return LORE[session.stage].notes.map(n=>({...n,open:archive.includes(n.id),clue:clues.get(n.id)??null}));},
 };
}
export type Night=ReturnType<typeof openNight>;

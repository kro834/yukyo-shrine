import {assistantTools,registerTools} from './assistant-tools.ts';
import type {ActionId,Bindings} from './bindings.ts';
import {mappingKey,validMapping,type Pad,type PadMapping} from './gamepad-input.ts';
import {createMotionBus} from './hud-motion.ts';
import {INITIAL_HUD,createStore} from './hud-store.ts';
import type {Device} from './input-device.ts';
import {MenuInput} from './menu-input.ts';
import {judge,summarize,type Outcome} from './night-outcome.ts';
import type {Night} from './night.ts';
import type {PactAsk,PactId} from './pacts.ts';
import {createMemory} from './page-memory.ts';
import {WakeHold,enterFullscreen,guardBack} from './phone-session.ts';
import {createHands,type Hands,type Leave} from './play-hands.ts';
import type {Preferences} from './preferences.ts';
import {drawDusk,type Dusk} from './dusk.ts';
import {DEV,DEVICE_CHECK,paceLine} from './report.ts';
import {firstSeed,NightMeter} from './device-check.ts';
import {flow,initialFlow,type Flow,type FlowEvent,type Session} from './screen-flow.ts';
import {createSoundscape,type Mix,type Mood,type SoundFrame,type Soundscape} from './soundscape.ts';
import {spendTouches,type TouchSink} from './touch-action.ts';
import type {TouchLayerHandle} from './touch-layer.tsx';
/** What React draws the page from. It changes a few times a minute; whatever changes faster lives in the store and on the bus of the HUD. */
export type PageState={flow:Flow;/** Counts the nights of this visit: each has a canvas of its own. */run:number;device:Device;/** In order of appearance. */devices:readonly Device[];/** There is a glass that fingers could touch: everywhere else the thumb controls would only be dead weight. */glass:boolean;
 /** Only a click can give the hands the cursor back. */grab:boolean;/** Above zero while the browser does not give it back yet. */wait:number;
 map:boolean;ask:PactAsk|null;outcome:Outcome|null;/** A line of the page itself, for a moment. */word:string|null;/** Why the book lies open, when nobody has opened it. */halt:string|null;/** The very first night: the curtain asks for brightness and size of type. */easy:boolean};
/** The night is a file of its own, a megabyte on its way while the title is read. It can be lost on a train, and a new edition of the game takes the
 * file of the old one off the shelf. Not every browser asks twice for a file it did not get: the way on is to open the page anew. */
export const NOT_HERE='夜を読み込めませんでした。通信を見直して、もう一度開いてください。';
const NO_PICTURE='3D表示を開始できませんでした。',BROKEN='3D描画が中断されました。',LOST_PAD='コントローラーの接続が切れました',READY='画質が整いました',readying=(share:number)=>'画質を整えています（'+Math.min(9,Math.floor(share*9)+1)+'/9）',DRAG='ドラッグで見回す';
const PUSHED=.35,WORD=4000,ECHO=250,LONGEST=.15,SILENCE:Mix={master:0,ambience:0,effects:0};
const pollPads=():Pad[]=>{try{return Array.from(navigator.getGamepads?.()??[]).filter((p):p is Gamepad=>!!p);}catch{return [];}};
const mixOf=(p:Preferences):Mix=>({master:p.masterVolume,ambience:p.ambienceVolume,effects:p.effectsVolume});
const far=(x:number,y:number)=>Math.hypot(x,y);
/** The house with everything in it is ten times as much as the title. It is fetched while somebody reads the title, and whoever is faster than that waits behind the curtain. */
const theatre=()=>import('./raise-night.ts');
/** The page behind the pictures: one flow of screens, one night at a time, one loop of frames for both. */
export function createShell(){
 const page=createStore<PageState>({flow:initialFlow(),run:0,device:'kbm',devices:['kbm'],glass:false,grab:false,wait:0,map:false,ask:null,outcome:null,word:null,halt:null,easy:false});
 const store=createStore(INITIAL_HUD),bus=createMotionBus(),memory=createMemory(),menu=new MenuInput(),fingers:{current:TouchLayerHandle|null}={current:null},canvas:{current:HTMLCanvasElement|null}={current:null};
 const phase=()=>page.get().flow.phase,open=()=>phase()==='play'||phase()==='ready';
 let hands:Hands,sound:Soundscape,wake:WakeHold,back:ReturnType<typeof guardBack>,root:HTMLElement,phone=false;
 let night:Night|null=null,life:AbortController|null=null,dusk:Dusk|null=null,due=false,work:{share:number;label:string}|null=null,knocked=false,dragged=false,wordTimer=0,early=new AbortController(),remade=false;
 let meter:NightMeter|undefined;
 const say=(word:string)=>{clearTimeout(wordTimer);page.set({word});wordTimer=window.setTimeout(()=>page.set({word:null}),WORD);};
 /** The only door between two screens. What is held down stays behind it. */
 const send=(e:FlowEvent,patch?:Partial<PageState>)=>{
  const old=page.get().flow,next=flow(old,e);if(next===old)return false;
  if(next.phase!==old.phase){menu.block();knocked=false;store.set({phase:next.phase});}
  if(DEVICE_CHECK&&next.phase!==old.phase){
   if(e.type==='start')meter=new NightMeter();
   meter?.interrupt();
   if(next.phase==='pause'||next.phase==='result'||next.phase==='fault')meter?.save(next.phase,next.session,memory.now().prefs);
  }
  page.set({...patch,flow:next});return true;
 };
 /** Takes down the night, or what stands of it. */
 const drop=()=>{if(night)memory.learn(night.loop.guidance);night=null;due=false;work=null;remade=false;life?.abort();life=null;fingers.current?.clear();hands.reset();hands.unlock();};
 /** No night any more: the screen may dim, and the back gesture is the browser's again. */
 const release=()=>{back.disarm();wake.set(false);};
 const fail=(text:string)=>{if(!send({type:'fault',text},{map:false,ask:null,wait:0}))return;drop();release();};
 /** What a night needs from the browser. Browsers grant it only inside the press that asks. Answers how long the cursor will take. */
 const settle=(cursor=true)=>{
  wake.set(true);
  if(hands.devices.current==='touch'){back.arm();void enterFullscreen(document.documentElement);return 0;}
  return cursor?hands.lock():0;
 };
 const start=(wish:Session)=>{
  // Preserve the normal draw even when the test page supplies the first night's seed.
  const drawn=wish.seed??Math.floor(Math.random()*0xffffffff);
  const seed=wish.seed??((DEV||DEVICE_CHECK)?firstSeed(location.search,page.get().run):undefined)??drawn;
  const session={...wish,seed},easy=session.mode!=='gallery'&&!session.replay&&memory.now().guidance.nights===0;
  early.abort();
  // A second press on 踏み入れる finds the curtain already down.
  if(!send({type:'start',session},{run:page.get().run+1,easy,outcome:null,map:false,wait:0,word:null}))return;
  drop();if(!session.replay||dusk?.seed!==session.seed)dusk=drawDusk(session,session.seed,memory.now());
  memory.entered(session);sound.setStage(session.stage);
  // The sliders on the first curtain need the cursor, so that night begins with a click.
  settle(!easy);due=true;
 };
 const raise=async(el:HTMLCanvasElement)=>{
  due=false;const {signal}=life=new AbortController();
  el.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(phase()==='veil'?NO_PICTURE:BROKEN);},{signal});
  const house=await theatre().catch((error:unknown)=>{console.error(error);return null;});if(signal.aborted)return;if(!house){fail(NOT_HERE);return;}
  try{
   const built=await house.raiseNight(el,page.get().flow.session,dusk!,{root,hands,fingers,store,bus,memory,sound,phone},signal,(share,label)=>{if(!signal.aborted)work={share,label};});
   // A phone that was turned or went full screen, and a slider that was moved, while the night was still being built: until now nobody was there to hear it.
   if(!built)return;night=built;work=null;night.tune();night.resize();night.ready(true);send({type:'built'});
  }catch(error){if(signal.aborted)return;console.error(error);fail(NO_PICTURE);}
 };
 const cancel=()=>{if(send({type:'cancel'})){drop();release();}};
 const title=()=>{if(send({type:'title'},{map:false,wait:0})){drop();release();}};
 const pause=(halt:string|null=null)=>{if(!send({type:'pause'},{map:false,halt,word:null}))return;sound.ui('open');hands.unlock();night!.rest();};
 /** Every way out of play that the visitor did not choose inside the game. */
 const leave=(why:Leave|'back')=>{
  if(phase()==='veil'){if(why==='back'||why==='lock'&&document.hasFocus())cancel();return;}
  // While the way back waits for another quality the gesture calls it off: it has used up the guard, which only a press can set again.
  if(why==='back'&&phase()==='pause'&&page.get().wait>0){hands.unlock();page.set({wait:0});return;}
  if(!open())return;
  // The Esc that took the cursor may still arrive as a key, and would close the book it has just opened.
  if(why==='lock'){menu.key('Escape',true);window.setTimeout(()=>menu.key('Escape',false),ECHO);}
  pause(why==='pad'?LOST_PAD:null);
 };
 const ready=()=>{if(send({type:'resume'},{wait:0}))night!.ready(false);};
 const resume=()=>{if(phase()!=='pause'||page.get().wait>0)return;sound.ui('close');const wait=settle();if(wait>0||making())page.set({wait:wait||1});else ready();};
 /** Whether another quality is still being made ready. The line at the head of the book tells how far it is. The picture must not be drawn meanwhile: each
  * shader that is not there yet would hold the page, the pointer and the book with it. */
 const making=()=>{
  const share=night?.world.preparing??null;
  if(share!==null){remade=true;const halt=readying(share);if(page.get().halt!==halt)page.set({halt});return true;}
  if(remade){remade=false;page.set({halt:READY});}return false;
 };
 const ask=()=>{if(!send({type:'cards'},{ask:night!.world.pact().ask,map:false}))return;hands.unlock();night!.rest();};
 const answer=(id:PactId|null)=>{if(phase()!=='cards')return;night!.world.pact().answer(id);hands.lock();send({type:'answered'},{ask:null});night!.rest();};
 const finish=()=>{
  const {world}=night!,{session}=page.get().flow,run=summarize(world,session),{outcome,records}=judge(run,world.pactStatus().map(p=>p.id),memory.reread());
  if(!session.replay)memory.cleared(records,run.road);
  send({type:'cleared'},{outcome,map:false});drop();release();
 };
 const prefer=(patch:Partial<Preferences>)=>{const p=memory.prefer(patch);night?.tune();if(phase()==='pause')making();sound.setMix(mixOf(p));return p;};
 const bind=(b:Bindings)=>{memory.bind(b);hands.bind(b);};
 /** A press that comes from the page and not from a hand: a screen reader, a script. */
 const press=(a:ActionId)=>{if(phase()!=='play')return;if(a==='menu')pause();else night!.perform(a);};

 // ---- One frame -----------------------------------------------------------------------------------------------------------
 const sink:TouchSink={action:(a,down)=>hands.act.touch(a,down),yank:sign=>{if(phase()==='play'&&!night!.world.riding)hands.yank(sign);},run(){if(phase()==='play'&&night!.world.crouching)night!.world.toggleCrouch();},feel:id=>hands.haptics.touch(id,performance.now()/1000)};
 const touch=(t:number,dt:number)=>{const pad=fingers.current;if(!pad)return;pad.frame(t,dt,!!night?.world.crouching);spendTouches(pad.router.take(),pad.router.layoutNow,sink);};
 const padsSeen:string[]=[];
 /** Pads that no browser knows keep what their owner once showed. */
 const recall=(pads:readonly Pad[])=>{for(const p of pads){const at=p.index??0;if(padsSeen[at]===p.id)continue;padsSeen[at]=p.id??'';const m=memory.calibration(mappingKey(p));if(validMapping(m,p))hands.session.setMapping(p,m);}};
 /** Which hands are playing, and whether they hold the cursor. */
 const notice=()=>{
  const now=page.get(),device=hands.devices.current,lock=hands.flow.state,grab=open()&&(hands.gated||device==='kbm'&&lock==='free'),map=!!night?.mapOpen&&now.flow.phase==='play';
  // The click that asked for the cursor is a first movement too, once the browser has answered.
  if(now.grab&&lock!=='free')knocked=true;
  if(lock==='dragging'&&!dragged&&open()){dragged=true;say(DRAG);}
  if(device===now.device&&grab===now.grab&&map===now.map)return;
  store.set({device});page.set({device,grab,map,devices:now.devices.includes(device)?now.devices:[...now.devices,device]});
 };
 /** The first movement of any hand begins the night. */
 const stirred=()=>{
  const {raw,act,flow:lock}=hands;
  return knocked&&lock.state!=='wanted'||act.anyDown()||far(raw.mx,raw.my)>PUSHED||far(raw.lx,raw.ly)>PUSHED||!!fingers.current?.router.touching;
 };
 const quiet:SoundFrame={mood:'title',pressure:0,chase:false,frozen:false,exhausted:false,area:'',elevation:0};
 const hum=(mood:Mood)=>{quiet.mood=mood;sound.frame(quiet);};
 const step=(time:number,ms:number,dt:number)=>{
  const pads=pollPads();recall(pads);hands.read(pads);touch(time/1000,dt);notice();
  const now=phase(),{raw}=hands;
  if(!open())menu.pad(hands.values,{x:raw.mx,y:raw.my},time/1000,memory.now().bindings.menuSwap,{x:raw.lx,y:raw.ly});
  switch(now){
   case 'veil':if(due&&canvas.current?.dataset.run===String(page.get().run))void raise(canvas.current);if(work){send({type:'progress',...work});work=null;}hum('title');break;
   case 'ready':if(hands.act.pressed('menu'))pause();else if(stirred()){send({type:'input'});night!.begin();}else night!.idle(time,ms,'play');break;
   case 'play':{
    if(hands.gated){if(DEVICE_CHECK)meter?.interrupt();night!.idle(time,ms,'play');}
    else switch(night!.play(time,ms,dt)){case 'menu':pause();break;case 'cards':ask();break;case 'cleared':finish();break;
     case null:if(DEVICE_CHECK){if(document.hidden)meter?.interrupt();else meter?.picture(time);}break;}
    break;}
   case 'cards':case 'pause':if(making())break;if(now==='pause'&&page.get().wait>0&&hands.flow.state!=='wanted')ready();night!.idle(time,ms,'paused');break;
   default:hum(now==='result'?'clear':'title');
  }
  hands.done();
 };

 // ---- The page's life -----------------------------------------------------------------------------------------------------
 const mount=(stage:HTMLElement)=>{
  root=stage;const end=new AbortController(),{signal}=end,coarse=matchMedia('(any-pointer:coarse)').matches,fine=matchMedia('(any-pointer:fine)').matches;phone=coarse&&!fine;
  let shelf:Storage|null=null;try{shelf=localStorage;}catch{/* forbidden: nothing is remembered */}
  const wish=matchMedia('(prefers-reduced-motion:reduce)');wish.addEventListener('change',()=>{memory.heard(wish.matches);night?.tune();},{signal});
  memory.load(DEVICE_CHECK?null:shelf,{mobile:navigator.maxTouchPoints>1||/Android|iPhone|iPad/i.test(navigator.userAgent),lessMotion:wish.matches});
  const {prefs,bindings,last}=memory.now();
  // Before the hands: in a menu a key belongs to the menu.
  const key=(e:KeyboardEvent)=>{
   // Ctrl, Alt and their like belong to the browser, except where a slot waits: there they get the answer that they are taken.
   const held=(e.ctrlKey||e.metaKey||e.altKey)&&!(menu.asking&&/^(Control|Alt|Meta)/.test(e.code));
   if(e.isComposing||held||e.repeat&&e.code==='Escape')return;const mine=!open(),closes=phase()==='pause'&&!!memory.now().bindings.keys.menu?.includes(e.code);if(!menu.key(e.code,e.type==='keydown',closes))return;
   // The press that closes the book must not reach the hands, to whom the night belongs by then: they would open it again. The release has to: a
   // key that went down in the night and came up over the book would count as held, and its next press for nothing.
   e.preventDefault();if(mine&&e.type==='keydown')e.stopImmediatePropagation();
  };
  for(const type of ['keydown','keyup'] as const)window.addEventListener(type,key,{capture:true,signal});
  window.addEventListener('blur',()=>menu.clear(),{signal});
  hands=createHands(document.documentElement,{playing:open,prefs:()=>memory.now().prefs,leave},bindings);
  sound=createSoundscape();sound.setMix(mixOf(prefs));sound.setStage(last.stage);wake=new WakeHold(navigator);back=guardBack(window,()=>leave('back'));
  page.set({device:hands.devices.current,devices:[hands.devices.current],glass:navigator.maxTouchPoints>0||'ontouchstart' in window});store.set({device:hands.devices.current});
  // A page nobody looks at makes no sound.
  document.addEventListener('visibilitychange',()=>{if(DEVICE_CHECK)meter?.interrupt();sound.setMix(document.hidden?SILENCE:mixOf(memory.now().prefs));sound.doze(document.hidden);},{signal});
  window.addEventListener('resize',()=>night?.resize(),{signal});
  registerTools(document,assistantTools({prefs:()=>memory.now().prefs,prefer,light:on=>night?.switchLight(on)}),signal);
  // After the first picture of the title has had the line to itself.
  // Then what the last place needs in every one of its nights, for as long as nobody has pressed anything.
  early=new AbortController();const soon=setTimeout(()=>void theatre().then(house=>{const {last,prefs}=memory.now();if(!early.signal.aborted)house.lookAhead(last.stage,prefs.quality,early.signal);},()=>{}),200);signal.addEventListener('abort',()=>{clearTimeout(soon);early.abort();},{once:true});
  const pace=paceLine();let before=performance.now(),frame=requestAnimationFrame(function tick(time){
   frame=requestAnimationFrame(tick);const ms=time-before;before=time;pace?.frame(ms);
   try{step(time,ms,Math.max(0,Math.min(ms/1000,LONGEST)));}catch(error){console.error(error);fail(BROKEN);}
  });
  return()=>{cancelAnimationFrame(frame);clearTimeout(wordTimer);drop();release();end.abort();hands.dispose();sound.dispose();back.dispose();pace?.remove();};
 };
 return {page,store,bus,memory,menu,fingers,canvas,mount,start,cancel,resume,title,answer,prefer,bind,press,
  choose(){send({type:'choose'});},/** The page once more from its beginning: records and settings are kept, the night was not there yet. */reopen(){location.reload();},
  /** Keys and fingers wake the sound by themselves, the button of a pad does not. */
  ui(k:'move'|'open'|'close'|'confirm'){void sound.unlock();sound.ui(k);},
  /** All hints from the beginning, in the night that is open too. */
  teachAgain(){memory.teachAgain();night?.loop.guidance.relearn();},
  /** Before the layer judges its first touch, so that a finger finds its controls at once. */
  /** A tap can be shorter than a frame: at the gate of the night it counts all the same. */
  touched(){store.set({device:'touch'});if(phase()==='ready')knocked=true;},
  /** Unusual pads are shown once how their sticks lie. */
  tuning:{pad:()=>hands.pad,keep(pad:Pad,m:PadMapping){hands.session.setMapping(pad,m);memory.calibrate(mappingKey(pad),m);}},
  carried(){const bag=night?.world.abilities();return {bell:bag?.bell??0,ward:bag?.ward??0,mirror:bag?.mirror.count??0};},
  map:()=>night?.world.mapSource()??null,status:()=>night!.status(),notes:()=>night!.notes(),
  get world(){return night?.world??null;}};
}
export type Shell=ReturnType<typeof createShell>;

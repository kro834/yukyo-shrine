'use client';
import {memo,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore,type CSSProperties,type RefObject} from 'react';
import type {HudState,SealState,Store} from './hud-store.ts';
import {slot,type MotionBus} from './hud-motion.ts';
import {PETALS,PLAY_SLOTS,touchLayout,type Circle,type Insets,type PetalId,type SlotId} from './touch-layout.ts';
import {PRESS,TouchRouter,kitRule,strays,type TouchState} from './touch-router.ts';
import {YANK} from './touch-stick.ts';
import {FaceHold,TouchPainter,soleThing,type KeyFace,type PaintPart} from './touch-paint.ts';
/** `frame` once per animation frame, on the clock of requestAnimationFrame in seconds, before `router.take()`.
 * After `clear` take() once more: it hands out the releases of whatever was still pressed. */
export type TouchLayerHandle={readonly router:TouchRouter;frame(t:number,dt:number,crouching:boolean):void;clear():void};
export type Carried={bell:number;ward:number;mirror:number};
type Prefs={mirror:boolean;scale:number;runMode:'ring'|'button';/** Size of the letters. */text:number};
type Props={handle:RefObject<TouchLayerHandle|null>;root:RefObject<HTMLElement|null>;store:Store<HudState>;bus:MotionBus;prefs:Prefs;onTouchStart:()=>void;
 /** What is in the bag. The store names only the thing 道具 would use now; without this every petal opens and shows no number. */
 carried?:()=>Carried};
type Box={w:number;h:number;safe:Insets};
const SIDES=['top','right','bottom','left'] as const;
const NOWHERE:Box={w:0,h:0,safe:{top:0,right:0,bottom:0,left:0}},STEPS=48,ARC=120;
const FACES:Readonly<Record<KeyFace,string>>={crouch:'屈む',stand:'立つ',turn:'背後'},PETAL_NAME:Readonly<Record<PetalId,string>>={bell:'鈴',ward:'御札',mirror:'手鏡'};
const place=(c:Circle):CSSProperties=>({left:c.x,top:c.y,'--d':c.r*2+'px'} as CSSProperties);
const inPlay=(s:HudState)=>s.phase==='ready'||s.phase==='play';
const seconds=(e:Event)=>{const now=performance.now();return (Math.abs(now-e.timeStamp)<1000?e.timeStamp:now)/1000;};
const ownUi=(e:Event)=>e.target instanceof Element&&!!e.target.closest('[data-ui]');
function usePick<S extends string|number|boolean|null>(store:Store<HudState>,pick:(s:HudState)=>S):S{const get=()=>pick(store.get());return useSyncExternalStore(store.subscribe,get,get);}
/** 開ける: the sign that carries the meaning large, the rest small beside it; a storey (2Fへ) keeps its F. Four signs stand two and two. */
const Word=({text,face}:{text:string;face?:KeyFace})=>{const head=/^\d/.test(text)?2:1;return text.length>3
 ?<b className="seal-word" data-four="" data-word={face}><span>{text.slice(0,2)}</span><span>{text.slice(2)}</span></b>
 :<b className="seal-word" data-word={face} data-n={text.length}>{text.slice(0,head)}{text.length>head&&<small>{text.slice(head)}</small>}</b>;};
type KeyProps={at:Circle;press:(id:SlotId)=>void;store:Store<HudState>};
const hinted=(s:HudState,...names:string[])=>!!s.hand&&!s.hand.done&&s.hand.parts.some(p=>'glyph' in p&&names.includes(p.glyph));
const sealState=(s:SealState)=>s.struck?'struck':s.active>0?'active':s.busy>0?'cooling':s.count===0?'empty':'ready';
const spoken=(s:SealState)=>s.struck?'差し出した':s.active>0?`あと${s.active}秒`:s.busy>0?`あと${s.busy}秒で使える`:s.count===0?'持っていない':s.count===null?'使える':`${s.count}つ`;
const POWER={burst:{word:'閃',hint:'burst'},stop:{word:'止',hint:'timeStop'}} as const;
/** 閃 and 止: the sign, and while it recovers the seconds over a level that sinks. */
const Power=memo(({id,at,press,store}:KeyProps&{id:'burst'|'stop'})=>{
 const state=usePick(store,s=>sealState(s.seals[id])),left=usePick(store,s=>s.seals[id].active||s.seals[id].busy),said=usePick(store,s=>spoken(s.seals[id])),hint=usePick(store,s=>hinted(s,POWER[id].hint)),off=usePick(store,s=>s.mode==='gallery');
 return <button type="button" tabIndex={-1} className="seal spot" data-slot={id} data-state={state} data-hint={hint||undefined} data-off={off||undefined} style={place(at)} aria-label={`${id==='burst'?'閃光':'時止め'}、${said}`} onClick={e=>{if(e.detail===0)press(id);}}>
  <i className="plate"/><span className="seal-well"><i className="seal-fill"/></span><Word text={POWER[id].word}/>{left>0&&<b className="seal-left">{left}</b>}{state==='struck'&&<i className="seal-strike"/>}
 </button>;
});
Power.displayName='Power';
const Thing=({name}:{name:PetalId})=><><i className="relic" data-relic={name}/><Word text={PETAL_NAME[name]}/></>;
/** 道具 shows the thing a tap would use now. */
const Kit=memo(({at,press,store,counts}:KeyProps&{counts:string})=>{
 const have=useMemo(()=>{const n=counts.split(',').map(Number);return(id:PetalId)=>n[PETALS.indexOf(id)]||0;},[counts]),only=usePick(store,s=>soleThing(s,have)),item=usePick(store,s=>s.seals.item.kind),left=usePick(store,s=>s.seals.item.count??0),kind=only??item,count=only?have(only):left;
 const hint=usePick(store,s=>hinted(s,'item','bell','ward','mirror')),off=usePick(store,s=>s.mode==='gallery');
 return <button type="button" tabIndex={-1} className="seal spot" data-slot="kit" data-state={count?'ready':'empty'} data-hint={hint||undefined} data-off={off||undefined} style={place(at)} aria-label={`道具、${PETAL_NAME[kind]}、${count?count+'つ':'持っていない'}`} onClick={e=>{if(e.detail===0)press('kit');}}>
  <i className="plate"/><Thing name={kind}/>{count>0&&<small className="seal-count">{count}</small>}
 </button>;
});
Kit.displayName='Kit';
const Light=memo(({at,press,store}:KeyProps)=>{
 const lit=usePick(store,s=>s.light),hint=usePick(store,s=>hinted(s,'light'));
 return <button type="button" tabIndex={-1} className="seal spot" data-slot="light" data-state={lit?'lit':'ready'} data-hint={hint||undefined} style={place(at)} aria-label="灯り" aria-pressed={lit} onClick={e=>{if(e.detail===0)press('light');}}><i className="plate"/><Word text="灯り"/></button>;
});
Light.displayName='Light';
/** All three words are there and the painter chooses one: what it reads must change in the frame in which its meaning does. */
const Crouch=memo(({at,press,store}:KeyProps)=>{
 const hint=usePick(store,s=>hinted(s,'crouch','turn'));
 return <button type="button" tabIndex={-1} className="seal spot" data-slot="crouch" data-hint={hint||undefined} style={place(at)} aria-label={FACES.crouch} onClick={e=>{if(e.detail===0)press('crouch');}}><i className="plate"/>{(Object.keys(FACES) as KeyFace[]).map(f=><Word key={f} text={FACES[f]} face={f}/>)}</button>;
});
Crouch.displayName='Crouch';
/** Keeps its last word while it fades. */
const Use=memo(({at,press,store}:KeyProps)=>{
 const verb=usePick(store,s=>s.focus?.verb??null),detail=usePick(store,s=>s.focus?.detail??''),busy=usePick(store,s=>(s.focus?.progress??0)>0),hint=usePick(store,s=>hinted(s,'use')),[last,setLast]=useState('使う');
 if(verb!==null&&verb!==last)setLast(verb);
 const word=verb??last;
 return <button type="button" tabIndex={-1} className="seal spot" data-slot="use" data-state="call" data-hint={hint||undefined} data-off={verb===null||undefined} data-busy={busy||undefined} style={place(at)} aria-label={detail?`${word}、${detail}`:word} onClick={e=>{if(e.detail===0)press('use');}}>
  <i className="plate"/><i className="use-ring"><i><i/></i><i><i/></i></i><Word text={word}/>
 </button>;
});
Use.displayName='Use';
/** Bare until the wheel opens for the first time: most nights end before anybody has two things to choose from. */
const Petals=memo(({at,press,counts,seen}:{at:Record<PetalId,Circle>;press:(id:PetalId)=>void;counts:string;seen:boolean})=>{
 const have=counts.split(',');
 return <>{PETALS.map((id,i)=><button key={id} type="button" tabIndex={-1} className="seal spot petal" data-slot={id} data-state={have[i]==='0'?'empty':'ready'} style={place(at[id])} aria-label={PETAL_NAME[id]+(have[i]?`、${have[i]}つ`:'')} onClick={e=>{if(e.detail===0)press(id);}}>{seen&&<><i className="plate"/><Thing name={id}/></>}{seen&&Number(have[i])>0&&<small className="seal-count">{have[i]}</small>}</button>)}</>;
});
Petals.displayName='Petals';
/** What the fingers may do now. During the first words of a night only the menu is a key: any touch begins it.
 * While 囚 covers the screen no key is drawn, so none is there: a blind thumb would throw the flash away. */
function touchState(s:HudState,prefs:Prefs,bag:Carried|undefined,turning:boolean):TouchState{
 const seen=s.device==='touch'&&s.caught===null,play=seen&&s.phase==='play',calm=s.mode==='gallery',on=play&&!calm,kinds=bag?PETALS.filter(id=>bag[id]>0):PETALS;
 return {enabled:{menu:seen&&inPlay(s),use:play&&s.focus!==null,light:play,crouch:play,run:play&&prefs.runMode==='button',kit:on,burst:on,stop:on},
  petals:{bell:on,ward:on,mirror:on},...kitRule(kinds,s.threat==='chase',s.seals.item.kind==='ward'),turning};
}
/** Draws the controls and feeds the router. React renders when a word, a number or the screen changes; whatever follows a finger is written by the painter. */
export function TouchLayer({handle,root,store,bus,prefs,onTouchStart,carried}:Props):React.ReactElement{
 const ring=useRef<HTMLDivElement>(null),probe=useRef<HTMLElement>(null),[box,setBox]=useState(NOWHERE),{mirror,scale,runMode,text}=prefs;
 const layout=useMemo(()=>touchLayout(box.w,box.h,box.safe,{mirror,scale}),[box,mirror,scale]);
 const [router]=useState(()=>new TouchRouter(layout,{enabled:{},petals:{},instantKit:false})),[hold]=useState(()=>new FaceHold());
 const live=useRef({layout,prefs,onTouchStart,carried,state:null as TouchState|null,painter:null as TouchPainter|null});
 const shown=usePick(store,s=>s.device==='touch'&&(s.phase==='play'?'play':s.phase==='ready'&&'ready'));
 const [bag,setBag]=useState(''),[opened,setOpened]=useState(false);
 const count=useCallback(()=>{const c=live.current.carried?.();setBag(c?PETALS.map(id=>c[id]).join():',,');},[]);
 const sync=useCallback(()=>{const l=live.current;router.use(l.layout,l.state=touchState(store.get(),l.prefs,l.carried?.(),hold.face==='turn'));},[router,store,hold]);
 const now=()=>performance.now()/1000;
 const press=useCallback((id:SlotId|PetalId)=>{sync();router.poke(id,now());},[router,sync]);
 useLayoutEffect(()=>{
  Object.assign(live.current,{layout,prefs,onTouchStart,carried});
  router.configure({settle:PRESS.settle*prefs.text,runMode:prefs.runMode});sync();
 },[layout,prefs,onTouchStart,carried,router,sync]);
 // The screen and its cut-outs. env() has no event of its own; padded into an element it becomes a size that can be observed.
 // Not a layout effect: the root is our parent, and its ref is filled only after ours have run.
 useEffect(()=>{
  const el=root.current,edge=probe.current;if(!el||!edge)return;
  const measure=()=>{
   const c=getComputedStyle(edge),v=(s:string)=>parseFloat(s)||0,next:Box={w:el.clientWidth,h:el.clientHeight,safe:{top:v(c.paddingTop),right:v(c.paddingRight),bottom:v(c.paddingBottom),left:v(c.paddingLeft)}};
   setBox(old=>old.w===next.w&&old.h===next.h&&SIDES.every(k=>old.safe[k]===next.safe[k])?old:next);
  };
  measure();const watch=new ResizeObserver(measure);watch.observe(el);watch.observe(edge,{box:'border-box'});return()=>watch.disconnect();
 },[root]);
 useLayoutEffect(()=>{
  const el=ring.current;if(!el)return;
  const find=(q:string)=>el.querySelector<HTMLElement>(q)!,stick=find('.stick'),crouch=find('[data-slot=crouch]'),base=slot(stick,'transform'),knob=slot(find('.stick-knob'),'transform'),keys=new Map([...PLAY_SLOTS,...PETALS].map(id=>[id as PaintPart,find(`[data-slot=${id}]`)]));
  const flag=(e:HTMLElement,name:string,on:string)=>{if(on)e.dataset[name]=on;else delete e.dataset[name];};
  const painter=new TouchPainter((part,value)=>{switch(part){
   case 'base':base(value);break;case 'knob':knob(value);break;
   case 'live':case 'near':flag(stick,part,value);break;
   case 'run':flag(stick,'run',value);if(keys.get('run'))flag(keys.get('run')!,'lit',value);break;
   case 'wheel':if(value){count();setOpened(true);}flag(el,'wheel',value);break;
   case 'face':crouch.dataset.face=value;crouch.dataset.state=value==='stand'?'low':'ready';crouch.setAttribute('aria-label',FACES[value as KeyFace]);break;
   default:flag(keys.get(part)!,'down',value);
  }});
  live.current.painter=painter;
  // The words stand on the keys until the sheet of pictures has really arrived.
  const sheet=/url\(\s*["']?(.+?)["']?\s*\)/.exec(getComputedStyle(el).getPropertyValue('--tex-relics'))?.[1];
  if(sheet){const image=new Image();image.onload=()=>el.setAttribute('data-pictures','');image.src=sheet;}
  // 48 steps are finer than the eye follows, and between two of them nothing is written.
  const level=(e:HTMLElement,write:(v:number)=>string)=>{let last=-1;const put=slot(e,'transform');return(v:number)=>{const n=Math.round(Math.max(0,Math.min(1,v))*STEPS);if(n===last)return;last=n;put(write(n/STEPS));};};
  const rise=(v:number)=>`scaleY(${v.toFixed(3)})`,burst=level(find('[data-slot=burst] .seal-fill'),rise),stop=level(find('[data-slot=stop] .seal-fill'),rise),arc=level(find('.stick-run>i'),v=>`rotate(${(ARC*(v-1)).toFixed(1)}deg)`);
  const [right,left]=el.querySelectorAll<HTMLElement>('.use-ring>i>i'),first=level(right,v=>`rotate(${(Math.min(180,v*360)-180).toFixed(1)}deg)`),second=level(left,v=>`rotate(${(Math.max(180,v*360)-360).toFixed(1)}deg)`);
  const off=bus.on(f=>{burst(f.burst);stop(f.stopLeft>0?f.stopLeft:f.stop);arc(f.stamina);first(f.focus);second(f.focus);});
  handle.current={
   router,
   frame(t,dt,crouching){router.step(t,dt,crouching);const face=hold.step(t,store.get().running,crouching),l=live.current;if(l.state)l.state.turning=face==='turn';painter.frame(router,l.layout,face,t);},
   clear(){router.clear();hold.reset();painter.frame(router,live.current.layout,hold.face,now());},
  };
  return()=>{off();live.current.painter=null;handle.current=null;};
 },[bus,store,router,hold,handle,count]);
 useEffect(()=>{
  let before=store.get();count();
  return store.subscribe(()=>{
   const s=store.get(),was=before;before=s;
   if(inPlay(was)&&!inPlay(s)||was.device==='touch'&&s.device!=='touch'||was.phase==='play'&&s.phase==='ready')router.clear();
   // The touch that began the night may go on walking and looking, but it opens no door.
   else if(was.phase==='ready'&&s.phase==='play')router.disarm();
   sync();count();
  });
 },[store,router,sync,count]);
 useEffect(()=>{
  const el=root.current;if(!el)return;
  let x0=0,y0=0;const apart=new Set<number>(),ours=(e:Event)=>inPlay(store.get())&&!ownUi(e),paint=(t:number)=>{const l=live.current;l.painter?.frame(router,l.layout,hold.face,t);};
  const down=(e:PointerEvent)=>{
   if(e.pointerType==='mouse'||!ours(e))return;
   e.preventDefault();const r=el.getBoundingClientRect(),t=seconds(e);x0=r.left;y0=r.top;
   // Judged by what was on the glass before this touch: one that only wakes the controls presses none of them.
   sync();const l=live.current,seen=l.state!;l.onTouchStart();router.use(l.layout,seen);
   if(router.down(e.pointerId,e.clientX-x0,e.clientY-y0,t,Math.max(e.width,e.height))){if(e.pointerType==='pen')apart.add(e.pointerId);try{el.setPointerCapture(e.pointerId);}catch{/* already lifted */}}
   sync();paint(t);
  };
  const move=(e:PointerEvent)=>{
   const x=e.clientX-x0,y=e.clientY-y0,s=router.stick;
   // After a slow frame the browser hands over one event for the whole way. A yank is told from a step back by when the thumb passed where.
   if(e.pointerId===s.id&&Math.hypot(x-s.fx,y-s.fy)>YANK.inside)for(const c of e.getCoalescedEvents?.()??[])router.move(e.pointerId,c.clientX-x0,c.clientY-y0,seconds(c));
   router.move(e.pointerId,x,y,seconds(e));
  };
  const up=(e:PointerEvent)=>{apart.delete(e.pointerId);router.move(e.pointerId,e.clientX-x0,e.clientY-y0,seconds(e));router.up(e.pointerId,seconds(e));};
  const cancel=(e:PointerEvent)=>{apart.delete(e.pointerId);router.cancel(e.pointerId,seconds(e));};
  const glass=(e:TouchEvent)=>{
   if(ours(e)&&e.cancelable)e.preventDefault();
   if(e.type==='touchmove'||!router.touching)return;
   const on=Array.from(e.touches,t=>({x:t.clientX-x0,y:t.clientY-y0}));for(const id of strays(router.contacts().filter(c=>!apart.has(c.id)),on))router.cancel(id,seconds(e));
  };
  const still=(e:Event)=>{if(ours(e)&&store.get().device==='touch')e.preventDefault();},away=()=>router.clear(),hidden=()=>{if(document.hidden)router.clear();};
  const stop=new AbortController(),o={signal:stop.signal},active={...o,passive:false} as const,touchAction=el.style.touchAction;el.style.touchAction='none';
  el.addEventListener('pointerdown',down,active);el.addEventListener('pointermove',move,o);el.addEventListener('pointerup',up,o);el.addEventListener('pointercancel',cancel,o);el.addEventListener('lostpointercapture',cancel,o);
  for(const type of ['touchstart','touchmove','touchend','touchcancel'] as const)el.addEventListener(type,glass,active);
  // Long press and the pinch of iOS, which no touch-action switches off.
  for(const type of ['contextmenu','selectstart','gesturestart'])el.addEventListener(type,still,active);
  window.addEventListener('blur',away,o);window.addEventListener('pagehide',away,o);document.addEventListener('visibilitychange',hidden,o);
  return()=>{stop.abort();el.style.touchAction=touchAction;router.clear();};
 },[root,store,router,hold,sync]);
 const s=layout.slots;
 return <div ref={ring} className="ring" role="group" aria-label="操作" data-shown={box.w>0&&shown||undefined} data-mirror={mirror||undefined} data-text={text>1?'large':undefined}>
  <i ref={probe} className="ring-probe"/>
  <div className="stick" aria-hidden="true"><i className="stick-run"><i/></i><i className="stick-base"/><i className="stick-knob"/></div>
  <Use at={s.use} press={press} store={store}/><Kit at={s.kit} press={press} store={store} counts={bag}/><Power id="burst" at={s.burst} press={press} store={store}/><Light at={s.light} press={press} store={store}/><Crouch at={s.crouch} press={press} store={store}/><Power id="stop" at={s.stop} press={press} store={store}/>
  <button type="button" tabIndex={-1} className="seal spot" data-slot="run" data-state="ready" data-off={runMode!=='button'||undefined} style={place(s.run)} aria-label="走る" onClick={e=>{if(e.detail===0)press('run');}}>{runMode==='button'&&<><i className="plate"/><Word text="走る"/></>}</button>
  <button type="button" tabIndex={-1} className="seal spot" data-slot="menu" data-state="ready" style={place(s.menu)} aria-label="中断" onClick={e=>{if(e.detail===0)press('menu');}}><i className="plate"/><svg className="ring-menu" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.2H20M5.6 12H18.4M3.2 18H20.8"/><path data-fill="" d="M20 6.2L18.1 4L17.2 6.2ZM18.4 12L16.6 9.9L15.7 12ZM20.8 18L18.8 15.7L17.8 18Z"/></svg></button>
  <Petals at={layout.petals} press={press} counts={bag} seen={opened}/>
 </div>;
}

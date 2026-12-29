import {useEffect,useRef,useState,type PointerEvent,type ReactElement} from 'react';
import {CardInput} from './card-input';
import {neighbour,useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import type {PactAsk,PactId} from './pacts';
import {calm,Print} from './place-backdrop';
import {replay,type PressEvent} from './press-clock';
/** The one character that stands large at the foot of a card. */
const MARK:Readonly<Record<PactId,string>>={bolt:'閂',doll:'形',seal:'閃',net:'札'};
/** The seal is seen on the paper before the cards go; short enough that the press still counts as one when the pointer is asked back. */
const STAMP=420;
/** 契り: two cards of paper and a strip to refuse. A pact lasts the night, so it takes a held press or a second one. */
export function PactCards({ask,hold,nav,onAnswer,still=calm()}:{ask:PactAsk;/** Seconds a press is held. */hold:number;nav:MenuNav;onAnswer:(id:PactId|null)=>void;/** 動きを減らす; without it the system decides. */still?:boolean}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),items=useRef<(HTMLButtonElement|null)[]>([]),[index,setIndex]=useState(0),[primed,setPrimed]=useState<number|null>(null),[bound,setBound]=useState<number|null>(null);
 const answer=useRef(onAnswer);useEffect(()=>{answer.current=onAnswer;});
 /** What arrived since the last frame. */
 const inbox=useRef({events:[] as PressEvent[],pointer:false,now:0});
 const tell=(e:Omit<PressEvent,'at'>,at=performance.now())=>{inbox.current.events.push({at,...e});};
 useScope(ref,nav,{back:()=>{},take:m=>{const box=inbox.current;
  if(m==='confirm')tell({press:'down'});else if(m==='back')tell({back:true});
  else if(m!=='prev'&&m!=='next')tell({pick:neighbour(items.current.map(e=>e?.getBoundingClientRect()??{left:0,top:0,width:0,height:0}),box.events.findLast(e=>e.pick!==undefined)?.pick??box.now,m)});
  return true;}});
 useEffect(()=>{
  const input=new CardInput(ask.cards.length+1,hold),box=inbox.current;let frame=0,leave:ReturnType<typeof setTimeout>|undefined,last=performance.now(),shown=-1,held=false,moved=false,confirmed:number|null=null;Object.assign(box,{events:[],pointer:false,now:0});
  const lift=(e:Event)=>{if(box.pointer)box.events.push({at:e.timeStamp,press:'up'});box.pointer=false;};
  // A hidden page gets no frames and hears no pad: whatever was held there is let go.
  const hide=()=>{box.pointer=false;box.events.push({at:performance.now(),press:'up'});};
  addEventListener('pointerup',lift);addEventListener('pointercancel',lift);addEventListener('blur',lift);document.addEventListener('visibilitychange',hide);
  const feed=(e:PressEvent|null,holding:boolean,dt:number)=>{const r=input.update({move:0,down:e?.press==='down',up:e?.press==='up',pick:e?.pick??null,back:!!e?.back,holding},dt);moved||=r.moved;confirmed=r.confirmed;return confirmed!==null;};
  const step=()=>{
   const now=performance.now();moved=false;held=replay(last,now,box.events,held,nav.holding||box.pointer,feed);last=now;box.events.length=0;box.now=input.index;
   if(moved){setIndex(input.index);items.current[input.index]?.focus({preventScroll:true});}
   setPrimed(input.primed);
   if(input.progress!==shown){shown=input.progress;items.current.forEach((e,i)=>e?.style.setProperty('--held',String(i===input.index?Math.round(shown*100)/100:0)));}
   if(confirmed!==null){const id=ask.cards[confirmed]?.id??null;setBound(confirmed);if(id)leave=setTimeout(()=>answer.current(id),STAMP);else answer.current(null);return;}
   frame=requestAnimationFrame(step);
  };
  frame=requestAnimationFrame(step);
  return()=>{cancelAnimationFrame(frame);clearTimeout(leave);removeEventListener('pointerup',lift);removeEventListener('pointercancel',lift);removeEventListener('blur',lift);document.removeEventListener('visibilitychange',hide);};
 },[ask,hold,nav]);
 const part=(i:number)=>({ref:(e:HTMLButtonElement|null)=>{items.current[i]=e;},'data-on':index===i||undefined,'data-primed':primed===i||undefined,'data-bound':bound===i||undefined,'data-first':i===0?'':undefined,
  onPointerEnter:(e:PointerEvent)=>{if(e.pointerType==='mouse')tell({pick:i},e.timeStamp);},onFocus:()=>{if(inbox.current.now!==i)tell({pick:i});},
  onPointerDown:(e:PointerEvent)=>{if(e.button)return;inbox.current.pointer=true;tell({pick:i,press:'down'},e.timeStamp);},
  onContextMenu:(e:{preventDefault():void})=>e.preventDefault(),
  // A press without a hand behind it (a screen reader) is down and up at once.
  onClick:(e:{detail:number})=>{if(e.detail===0){tell({pick:i,press:'down'});tell({press:'up'});}}});
 const last=ask.cards.length;
 return <div data-ui="" className="screen screen-dim" data-still={still||undefined}><div ref={ref} className="view pacts" role="dialog" aria-modal="true" aria-labelledby="pact-title" aria-describedby="pact-how" data-colour={ask.colour}>
  <header><h2 id="pact-title">祭壇が問う</h2><p>何を得て、何を差し出す</p></header>
  <div className="pact-row">{ask.cards.map((c,i)=><button type="button" key={c.id} className="pact paper" {...part(i)}>
   <b className="pact-name">{c.name}</b><span className="pact-line"><i data-side="gives">授</i><span>{c.gives}</span></span><span className="pact-line"><i data-side="costs">代</i><span>{c.costs}</span></span>{c.small&&<small>{c.small}</small>}
   <span className="pact-mark" aria-hidden="true">{MARK[c.id]}</span><span className="pact-hold" aria-hidden="true"/><Print text="契" solid/></button>)}</div>
  <button type="button" className="pact-decline" {...part(last)}><span>契らずに祈る<small>線香を立て直す</small></span><span className="pact-hold" aria-hidden="true"/></button>
  <p id="pact-how" role="status" data-strong={primed!==null||undefined}>{primed!==null?'もう一度押すと結ぶ':<>長押しで契る<wbr/>（もう一度押しても結べる）</>}</p>
 </div></div>;
}

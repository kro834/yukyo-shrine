import {useEffect,useRef,useState,type PointerEvent,type ReactElement} from 'react';
import {CardInput} from './card-input';
import {neighbour,useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import type {PactAsk,PactId} from './pacts';
import {Print} from './place-backdrop';
/** The one character that stands large at the foot of a card. */
const MARK:Readonly<Record<PactId,string>>={bolt:'閂',doll:'形',seal:'閃',net:'札'};
/** The seal is seen on the paper before the cards go; short enough that the press still counts as one when the pointer is asked back. */
const STAMP=420;
/** 契り: two cards of paper and a strip to refuse. A pact lasts the night, so it takes a held press or a second one. */
export function PactCards({ask,hold,nav,onAnswer}:{ask:PactAsk;/** Seconds a press is held. */hold:number;nav:MenuNav;onAnswer:(id:PactId|null)=>void}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),items=useRef<(HTMLButtonElement|null)[]>([]),[index,setIndex]=useState(0),[primed,setPrimed]=useState<number|null>(null),[bound,setBound]=useState<number|null>(null);
 const answer=useRef(onAnswer);useEffect(()=>{answer.current=onAnswer;});
 /** What arrived since the last frame. */
 const inbox=useRef({pick:null as number|null,down:false,up:false,back:false,pointer:false,tap:false,now:0});
 useScope(ref,nav,{back:()=>{},take:m=>{const box=inbox.current;
  if(m==='confirm')box.down=true;else if(m==='back')box.back=true;
  else if(m!=='prev'&&m!=='next')box.pick=neighbour(items.current.map(e=>e?.getBoundingClientRect()??{left:0,top:0,width:0,height:0}),box.pick??box.now,m);
  return true;}});
 useEffect(()=>{
  const input=new CardInput(ask.cards.length+1,hold),box=inbox.current;let frame=0,leave:ReturnType<typeof setTimeout>|undefined,last=performance.now(),shown=-1;Object.assign(box,{pick:null,down:false,up:false,back:false,pointer:false,tap:false,now:0});
  const lift=()=>{box.pointer=false;box.up=true;};addEventListener('pointerup',lift);addEventListener('pointercancel',lift);addEventListener('blur',lift);
  const step=(now:number)=>{
   const dt=(now-last)/1000;last=now;
   const r=input.update({move:0,down:box.down,up:box.up,pick:box.pick,back:box.back,holding:nav.holding||box.pointer||box.tap},dt);
   // A press without a hand behind it (a screen reader) is down for one frame and up in the next.
   const tapped=box.tap;box.pick=null;box.down=box.back=false;box.up=tapped;box.tap=false;box.now=input.index;
   if(r.moved){setIndex(input.index);items.current[input.index]?.focus({preventScroll:true});}
   setPrimed(input.primed);
   if(input.progress!==shown){shown=input.progress;items.current.forEach((e,i)=>e?.style.setProperty('--held',String(i===input.index?Math.round(shown*100)/100:0)));}
   if(r.confirmed!==null){const id=ask.cards[r.confirmed]?.id??null;setBound(r.confirmed);if(id)leave=setTimeout(()=>answer.current(id),STAMP);else answer.current(null);return;}
   frame=requestAnimationFrame(step);
  };
  frame=requestAnimationFrame(step);
  return()=>{cancelAnimationFrame(frame);clearTimeout(leave);removeEventListener('pointerup',lift);removeEventListener('pointercancel',lift);removeEventListener('blur',lift);};
 },[ask,hold,nav]);
 const part=(i:number)=>({ref:(e:HTMLButtonElement|null)=>{items.current[i]=e;},'data-on':index===i||undefined,'data-primed':primed===i||undefined,'data-bound':bound===i||undefined,'data-first':i===0?'':undefined,
  onPointerEnter:(e:PointerEvent)=>{if(e.pointerType==='mouse')inbox.current.pick=i;},onFocus:()=>{if(inbox.current.now!==i)inbox.current.pick=i;},
  onPointerDown:(e:PointerEvent)=>{if(e.button)return;Object.assign(inbox.current,{pick:i,down:true,pointer:true});},
  onContextMenu:(e:{preventDefault():void})=>e.preventDefault(),
  onClick:(e:{detail:number})=>{if(e.detail===0)Object.assign(inbox.current,{pick:i,down:true,tap:true});}});
 const last=ask.cards.length;
 return <div data-ui="" className="screen screen-dim"><div ref={ref} className="view pacts" role="dialog" aria-modal="true" aria-labelledby="pact-title" aria-describedby="pact-how" data-colour={ask.colour}>
  <header><h2 id="pact-title">祭壇が問う</h2><p>何を得て、何を差し出す</p></header>
  <div className="pact-row">{ask.cards.map((c,i)=><button type="button" key={c.id} className="pact paper" {...part(i)}>
   <b className="pact-name">{c.name}</b><span className="pact-line"><i data-side="gives">授</i><span>{c.gives}</span></span><span className="pact-line"><i data-side="costs">代</i><span>{c.costs}</span></span>{c.small&&<small>{c.small}</small>}
   <span className="pact-mark" aria-hidden="true">{MARK[c.id]}</span><span className="pact-hold" aria-hidden="true"/><Print text="契" solid/></button>)}</div>
  <button type="button" className="pact-decline" {...part(last)}><span>契らずに祈る — 線香を立て直す</span><span className="pact-hold" aria-hidden="true"/></button>
  <p id="pact-how" role="status" data-strong={primed!==null||undefined}>{primed!==null?'もう一度押すと結ぶ':<>長押しで契る<wbr/>（もう一度押しても結べる）</>}</p>
 </div></div>;
}

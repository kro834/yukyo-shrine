import {memo,useEffect,useReducer,useRef} from 'react';
import type {ActionId} from './bindings.ts';
import {GlyphMark,Relic} from './glyph.tsx';
import {slot,type MotionFrame} from './hud-motion.ts';
import {hudBit} from './hud-rules.ts';
import type {HudState,SealState} from './hud-store.ts';
import {useHud,useMotion} from './use-hud.ts';
export type SealId=keyof HudState['seals'];
/** A power is a character, a thing is its picture. `rest`: the letters that make the word on a thumb button. */
export const SEALS:Readonly<Record<SealId,{action:ActionId;kanji?:string;rest?:string;level?:'burst'|'stop'|'mirrorLeft'}>>={
 burst:{action:'burst',kanji:'閃',rest:'光',level:'burst'},stop:{action:'timeStop',kanji:'止',level:'stop'},item:{action:'item'},mirror:{action:'mirror',level:'mirrorLeft'},
};
const WORD={burst:'閃光',stop:'時止め',mirror:'鏡',bell:'鈴',ward:'御札'} as const;
type Named=keyof typeof WORD;
/** What a listener hears; the seconds are left out because a live number is noise in the ear. */
const spoken=(s:SealState)=>s.struck?'もう使えない':s.active?'働いている':s.busy?'満ちるのを待っている':s.count===0?'持っていない':s.count===null?'使える':s.count+'つ';
export const sealState=(s:SealState)=>s.struck?'struck':s.active?'active':s.busy?'cooling':s.count===0?'empty':'ready';
/** While time stands still the well runs out; afterwards it fills up again from below. */
const fill=(level:(f:MotionFrame)=>number)=>(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleY(${(Math.ceil(level(f)*48)/48).toFixed(3)})`);};
const LEVELS:Readonly<Record<SealId,ReturnType<typeof fill>>>={burst:fill(f=>f.burst),stop:fill(f=>f.stopLeft||f.stop),item:fill(()=>0),mirror:fill(f=>f.mirrorLeft)};
/** Uses on this visit. The word above a seal stands until the hand has done it three times. */
const used:Record<Named,number>={burst:0,stop:0,mirror:0,bell:0,ward:0},LEARNED=3;
function useWord(name:Named,s:SealState):string|null{
 const last=useRef({name,busy:s.busy>0||s.active>0,count:s.count}),[,again]=useReducer((n:number)=>n+1,0),busy=s.busy>0||s.active>0;
 useEffect(()=>{
  const l=last.current;last.current={name,busy,count:s.count};
  if(l.name===name&&(s.count===null?busy&&!l.busy:s.count<(l.count??0))&&++used[name]===LEARNED)again();
 },[name,busy,s.count]);
 return used[name]<LEARNED?WORD[name]:null;
}
/** One token. In the dock it is a picture with its key; with `round` it is a real button under the thumb whose finger belongs to the router,
 * so a click only counts when no pointer made it. */
export const Seal=memo(function Seal({id,press,round}:{id:SealId;press?:(a:ActionId)=>void;round?:boolean}){
 const s=useHud(h=>h.seals[id]),kind=useHud(h=>id==='item'?h.seals.item.kind:id),spec=SEALS[id],well=useRef<HTMLElement>(null),state=sealState(s),left=s.active||s.busy;
 const hinted=useHud(h=>!!round&&!!h.hand?.parts.some(p=>'glyph' in p&&p.glyph===spec.action)),word=useWord(kind,s);
 useMotion(well,LEVELS[id]);
 const body=<>
  <i className="plate"/><span className="seal-well"><i ref={well} className="seal-fill"/></span>
  {spec.kanji?<b className="seal-glyph">{spec.kanji}{round&&spec.rest&&!left&&<small>{spec.rest}</small>}</b>:<Relic name={kind as 'bell'|'ward'|'mirror'} className="relic seal-glyph"/>}
  {left>0&&<b className="seal-left">{left}</b>}{!left&&!!s.count&&<small className="seal-count">{s.count}</small>}{s.struck&&<i className="seal-strike"/>}
 </>,name=WORD[kind]+'、'+spoken(s);
 if(round)return <button type="button" className="seal" data-slot={id} data-state={state} data-hint={hinted||undefined} aria-label={name} aria-disabled={state!=='ready'||undefined} onClick={e=>{if(e.detail===0)press?.(spec.action);}}>{body}</button>;
 return <span className="seal" data-slot={id} data-state={state}><span className="sr">{name}</span><span aria-hidden="true">{body}</span>{word&&<small className="seal-word" aria-hidden="true">{word}</small>}<GlyphMark action={spec.action}/></span>;
});
const ORDER:readonly SealId[]=['burst','stop','item','mirror'];
export const AbilityDock=memo(function AbilityDock({press}:{press?:(a:ActionId)=>void}){
 const level=useHud(s=>s.view&hudBit('dock')?'bright':s.view&hudBit('dockDim')?'dim':'off');
 return <div className="dock" data-level={level} role="group" aria-label="力と道具">{ORDER.map(id=><Seal key={id} id={id} press={press}/>)}</div>;
});
/** A refused press: the seal shakes its head. Works on every seal inside `root`, in the dock and under the thumb, without a render. */
export function shakeSeal(root:ParentNode|null,id:SealId,still=matchMedia('(prefers-reduced-motion:reduce)').matches):void{
 const el=root?.querySelector<HTMLElement>(`.seal[data-slot=${id}]`);if(!el)return;
 for(const a of el.getAnimations())if(a.id==='refuse')a.cancel();
 const frames:Keyframe[]=still?[{opacity:1},{opacity:.35},{opacity:1}]:[0,-5,4,-3,1.5,0].map(x=>({transform:`translate3d(${x}%,0,0)`}));
 el.animate(frames,{duration:still?320:260,easing:'ease-out',id:'refuse'});
}

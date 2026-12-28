import {memo,useContext,useEffect,useReducer,useRef} from 'react';
import type {ActionId} from './bindings.ts';
import {GlyphMark,Relic} from './glyph.tsx';
import {slot,type MotionFrame} from './hud-motion.ts';
import {hudBit,sealUsed,type SealLook} from './hud-rules.ts';
import type {HudState,SealState} from './hud-store.ts';
import {HudContext,useHud,useMotion} from './use-hud.ts';
export type SealId=keyof HudState['seals'];
/** A power is a character, a thing is its picture. */
const SEALS:Readonly<Record<SealId,{action:ActionId;kanji?:string}>>={burst:{action:'burst',kanji:'閃'},stop:{action:'timeStop',kanji:'止'},item:{action:'item'},mirror:{action:'mirror'}};
const WORD={burst:'閃光',stop:'時止め',mirror:'鏡',bell:'鈴',ward:'御札'} as const;
type Named=keyof typeof WORD;
/** What a listener hears; the seconds are left out because a live number is noise in the ear. */
const spoken=(s:SealState)=>s.struck?'もう使えない':s.active?'働いている':s.busy?'満ちるのを待っている':s.count===0?'持っていない':s.count===null?'使える':s.count+'つ';
const sealState=(s:SealState)=>s.struck?'struck':s.active?'active':s.busy?'cooling':s.count===0?'empty':'ready';
/** While time stands still the well runs out; afterwards it fills up again from below. */
const fill=(level:(f:MotionFrame)=>number)=>(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleY(${(Math.ceil(level(f)*48)/48).toFixed(3)})`);};
const LEVELS:Readonly<Record<SealId,ReturnType<typeof fill>>>={burst:fill(f=>f.burst),stop:fill(f=>f.stopLeft||f.stop),item:fill(()=>0),mirror:fill(f=>f.mirrorLeft)};
/** Uses on this visit. The word above a seal stands until the hand has done it three times. */
const used:Record<Named,number>={burst:0,stop:0,mirror:0,bell:0,ward:0},LEARNED=3;
function useWord(name:Named,s:SealState):string|null{
 const busy=s.busy>0||s.active>0,last=useRef<SealLook>({name,busy,count:s.count}),[,again]=useReducer((n:number)=>n+1,0),store=useContext(HudContext)?.store;
 useEffect(()=>{
  const now={name,busy,count:s.count},before=last.current;last.current=now;
  if(sealUsed(before,now,!!store?.get().caught)&&++used[name]===LEARNED)again();
 },[name,busy,s.count,store]);
 return used[name]<LEARNED?WORD[name]:null;
}
/** One token over its key. The mouse belongs to the view, so only a press that no pointer made can reach the button. */
const Seal=memo(function Seal({id,press}:{id:SealId;press:(a:ActionId)=>void}){
 const s=useHud(h=>h.seals[id]),kind=useHud(h=>id==='item'?h.seals.item.kind:id),{action,kanji}=SEALS[id],well=useRef<HTMLElement>(null),left=s.active||s.busy,word=useWord(kind,s);
 useMotion(well,LEVELS[id]);
 return <button type="button" tabIndex={-1} className="seal" data-slot={id} data-state={sealState(s)} aria-label={WORD[kind]+'、'+spoken(s)} onClick={e=>{if(e.detail===0)press(action);}}>
  {word&&<small className="seal-word">{word}</small>}<i className="plate"/><span className="seal-well"><i ref={well} className="seal-fill"/></span>
  {kanji?<b className="seal-glyph">{kanji}</b>:<Relic name={kind as 'bell'|'ward'|'mirror'} className="relic seal-glyph"/>}
  {left>0&&<b className="seal-left">{left}</b>}{!left&&!!s.count&&<small className="seal-count">{s.count}</small>}{s.struck&&<i className="seal-strike"/>}
  <GlyphMark action={action}/>
 </button>;
});
const ORDER:readonly SealId[]=['burst','stop','item','mirror'];
export const AbilityDock=memo(function AbilityDock({press}:{press:(a:ActionId)=>void}){
 const level=useHud(s=>s.view&hudBit('dock')?'bright':s.view&hudBit('dockDim')?'dim':'off');
 return <div className="dock" data-level={level} role="group" aria-label="力と道具">{ORDER.map(id=><Seal key={id} id={id} press={press}/>)}</div>;
});
/** Under a thumb one key holds all the things. */
const SLOT:Readonly<Record<SealId,string>>={burst:'[data-slot=burst]',stop:'[data-slot=stop]',item:':is([data-slot=item],[data-slot=kit])',mirror:':is([data-slot=mirror],[data-slot=kit])'};
/** A refused press: the seal shakes its head, in the dock or in the ring, without a render. `root` holds both. */
export function shakeSeal(root:Pick<ParentNode,'querySelector'>|null,id:SealId,still=matchMedia('(prefers-reduced-motion:reduce)').matches):void{
 const el=root?.querySelector<HTMLElement>('.seal'+SLOT[id]);if(!el)return;
 for(const a of el.getAnimations())if(a.id==='refuse')a.cancel();
 const frames:Keyframe[]=still?[{opacity:1},{opacity:.35},{opacity:1}]:[0,-5,4,-3,1.5,0].map(x=>({transform:`translate3d(${x}%,0,0)`}));
 el.animate(frames,{duration:still?320:260,easing:'ease-out',id:'refuse'});
}

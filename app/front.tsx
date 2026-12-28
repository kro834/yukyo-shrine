import {useMemo,useRef,useState,type ReactElement} from 'react';
import {Archive} from './archive';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {BrushName,Lanterns,Miniature,PlaceBackdrop,Print,RankSeal,Sign} from './place-backdrop';
import {PLAY_MODES,type PlayMode} from './play-mode';
import {recordKey,stageSummary,type Records} from './records';
import {formatRunTime} from './run-progress';
import {FIRST_SESSION,type Session} from './screen-flow';
import {CREST,soft} from './seals';
import {STAGES,STAGE_ORDER,type StageId} from './stage-profile';
type Sound=(k:'move'|'open'|'close'|'confirm')=>void;
type Choice={stage:StageId;mode:PlayMode};
const modeName=(m:PlayMode)=>PLAY_MODES.find(x=>x.id===m)!.name;
const calm=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Digits stand upright side by side in a vertical line. */
export const Num=({n}:{n:number})=><b className="num">{n}</b>;
/** Title and choice of place. Nothing here builds or draws a world: a place is a picture until somebody steps into it. */
export function Front({phase,last,newcomer,records,found,nav,onStart,onPhase,sound,still}:{phase:'title'|'select';last:Choice;newcomer:boolean;records:Records;found:readonly string[];nav:MenuNav;onStart:(s:Session)=>void;onPhase:(p:'title'|'select')=>void;sound:Sound;/** 動きを減らす; without it the system decides. */still?:boolean}):ReactElement{
 const [book,setBook]=useState(false),quiet=still??calm(),cleared=useMemo(()=>new Set(STAGE_ORDER.filter(s=>stageSummary(records,s).clears>0)),[records]);
 const open=()=>{sound('open');setBook(true);},shared={last,records,cleared,nav,onStart,sound,still:quiet,onBook:open};
 return <>
  <div data-ui="" className="screen" inert={book}>{phase==='title'
   ?<Title {...shared} found={found} newcomer={newcomer} onChoose={()=>{sound('open');onPhase('select');}}/>
   :<Select {...shared} onBack={()=>{sound('close');onPhase('title');}}/>}</div>
  {book&&<Archive records={records} found={found} first={last.stage} nav={nav} sound={sound} onClose={()=>{sound('close');setBook(false);}}/>}
 </>;
}
type Shared={last:Choice;records:Records;cleared:ReadonlySet<StageId>;nav:MenuNav;onStart:(s:Session)=>void;sound:Sound;still:boolean;onBook:()=>void};
function Title({last,cleared,found,newcomer,nav,onStart,onChoose,onBook,sound,still}:Shared&{found:readonly string[];newcomer:boolean;onChoose:()=>void}){
 const ref=useRef<HTMLDivElement>(null),night:Choice=newcomer?FIRST_SESSION:last;
 // There is nothing behind the cover, so back stays silent instead of leaving the page.
 useScope(ref,nav,{back:()=>{},onMove:()=>sound('move')});
 return <main ref={ref} className="view cover" aria-label="幽境">
  <PlaceBackdrop stage={night.stage} mode="title" still={still}/>
  <div className="cover-shade" aria-hidden="true"/>
  <header className="cover-name"><h1><span className="sr">幽境</span><BrushName/></h1><p className="v">忘れられた場所の、さらに奥へ。</p><Print text="幽境之印"/></header>
  <nav className="cover-slips" aria-label="幽境">
   <button type="button" className="slip leaf v" data-first="" onClick={()=>{sound('confirm');onStart({...night,seed:undefined,replay:false});}}><span>はじめる</span><small>{STAGES[night.stage].name}・{modeName(night.mode)}</small></button>
   <button type="button" className="slip v" onClick={onChoose}><span>場所と難しさを選ぶ</span></button>
   <button type="button" className="slip v" onClick={onBook}><span>記録帳</span>{cleared.size+found.length>0&&<small>踏破 <Num n={cleared.size}/>　手記 <Num n={found.length}/></small>}</button>
  </nav>
  <footer className="cover-foot">{cleared.size>0&&<Lanterns lit={STAGE_ORDER.map(s=>cleared.has(s))} label={'踏破した場所 '+cleared.size+' / 9'}/>}<p><Sign name="phones"/>ヘッドホン推奨</p></footer>
 </main>;
}
function Select({last,records,nav,onStart,onBack,onBook,sound,still}:Shared&{onBack:()=>void}){
 const [stage,setStage]=useState(last.stage),[mode,setMode]=useState(last.mode),ref=useRef<HTMLDivElement>(null),enter=useRef<HTMLButtonElement>(null);
 const pick=(s:StageId)=>{if(s!==stage){setStage(s);sound('move');}};
 const go=()=>{sound('confirm');onStart({stage,mode,replay:false});};
 useScope(ref,nav,{back:onBack,
  // Shoulders change the difficulty from anywhere, so a pad needs three presses for any night.
  turn:step=>{const i=PLAY_MODES.findIndex(m=>m.id===mode)+step;if(PLAY_MODES[i]){setMode(PLAY_MODES[i].id);sound('move');}},
  // Walking over a tile shows its place at once: a picture costs nothing, and the mouse alone needs a click for it.
  onMove:()=>{const id=(document.activeElement as HTMLElement|null)?.dataset.stage as StageId|undefined;if(id)pick(id);else sound('move');}});
 const p=STAGES[stage],r=records[recordKey(stage,mode)],detail=PLAY_MODES.find(m=>m.id===mode)!;
 return <main ref={ref} className="view choice" aria-labelledby="choice-title">
  <PlaceBackdrop stage={stage} mode="select" still={still}/>
  <div className="choice-shade" aria-hidden="true"/>
  <header className="choice-head"><button type="button" className="plain" aria-label="戻る" onClick={onBack}><Sign name="back"/></button><h1 id="choice-title">場所と難しさを選ぶ</h1><button type="button" className="quiet" onClick={onBook}>記録帳</button></header>
  <section className="choice-place" aria-live="polite">
   <p className="choice-sub">{p.subtitle}</p><h2>{soft(p.name)}</h2><p className="choice-text">{p.description}</p><p className="choice-hint">{p.challenge}</p>
   {r&&<p className="choice-record"><RankSeal rank={r.bestRank}/><span>{r.bestRank?<><small>最高</small> <b>{r.bestRank}</b></>:'踏破'}</span>{r.bestTime!==null&&<span><small>最短</small> <b>{formatRunTime(r.bestTime)}</b></span>}<span><small>踏破</small> <b>{r.clears}</b></span></p>}
  </section>
  <div className="tiles" role="group" aria-label="場所">{STAGE_ORDER.map(id=>{const {rank,clears}=stageSummary(records,id);return <button type="button" key={id} className="tile" data-stage={id} aria-pressed={id===stage} data-first={id===stage?'':undefined}
   onClick={e=>{if(id===stage&&e.detail===0)enter.current?.focus({preventScroll:true});else pick(id);}}><Miniature stage={id} kind="slip"/><b aria-hidden="true">{CREST[id]}</b><span>{STAGES[id].name}</span>{clears>0&&<RankSeal rank={rank}/>}{clears>0&&<span className="sr">{rank?'最高 '+rank:'踏破'}</span>}</button>;})}</div>
  <div className="modes"><div className="segments" role="radiogroup" aria-label="難しさ">{PLAY_MODES.map(m=><label key={m.id} data-mode={m.id}><input type="radio" name="mode" value={m.id} checked={mode===m.id} onChange={()=>{setMode(m.id);sound('move');}}/><span>{m.name}</span></label>)}</div><p aria-live="polite">{detail.detail}</p></div>
  <button type="button" ref={enter} className="leaf choice-enter" onClick={go}>踏み入れる</button>
 </main>;
}

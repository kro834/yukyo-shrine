import {useRef,useState,type ReactElement,type RefObject} from 'react';
import {Relic} from './glyph';
import {LORE} from './lore';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {calm,Miniature,Print,RankSeal,Sign} from './place-backdrop';
import {PLAY_MODES} from './play-mode';
import {recordKey,stageSummary,type Records} from './records';
import {formatRunTime} from './run-progress';
import {cover,RANK,signature,soft} from './seals';
import {STAGES,STAGE_ORDER,type StageId} from './stage-profile';
type Sound=(k:'move'|'open'|'close'|'confirm')=>void;
export type Page={id:string;title:string;author:string;body:string;clue?:string|null};
const NOTES=STAGE_ORDER.reduce((n,s)=>n+LORE[s].notes.length,0);
const HANDS=['priest','girl','scholar'] as const;
/** Paper between two rollers. The lines run downwards, so what does not fit is pulled along sideways while the rollers stay. */
export const Scroll=({page,box}:{page:Page;box?:RefObject<HTMLDivElement|null>})=><article className="scroll" data-hand={HANDS[cover(page.author)]}><div className="scroll-text paper v" ref={box} tabIndex={-1} onWheel={e=>{if(!e.deltaX)e.currentTarget.scrollBy({left:-e.deltaY*(e.deltaMode?30:1)});}}><h2 id="reader-title">{page.title}</h2><p className="scroll-author">{page.author}</p><p>{page.body}</p>{page.clue&&<p className="scroll-clue">{page.clue}</p>}<Print key={page.id} text={signature(page.author)}/></div></article>;
/** A note over everything else, read with the same moves on every device. */
export function Reader({page,nav,onClose,still=calm()}:{page:Page;nav:MenuNav;onClose:()=>void;/** 動きを減らす; without it the system decides. */still?:boolean}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),text=useRef<HTMLDivElement>(null);
 const pull=(by:number)=>{text.current?.scrollBy({left:by});return true;};
 const page80=()=>(text.current?.clientWidth??0)*.8;
 useScope(ref,nav,{back:onClose,...{scroll:(dy:number)=>pull(-dy)},take:m=>m==='left'||m==='down'?pull(-90):m==='right'||m==='up'?pull(90):m==='next'?pull(-page80()):m==='prev'?pull(page80()):false});
 return <div data-ui="" className="screen screen-over" data-still={still||undefined}><div ref={ref} className="view reader" role="dialog" aria-modal="true" aria-labelledby="reader-title">
  <Scroll page={page} box={text}/>
  <button type="button" className="quiet" data-first="" onClick={onClose}>巻き戻す</button>
 </div></div>;
}
/** 記録帳: the pilgrim's book. Nine leaves, one per place; the open one tells its four nights and its three notes. */
export function Archive({records,found,first,nav,sound,onClose,still=calm()}:{records:Records;found:readonly string[];first:StageId;nav:MenuNav;sound:Sound;onClose:()=>void;still?:boolean}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),[stage,setStage]=useState(first),[page,setPage]=useState<Page|null>(null);
 useScope(ref,nav,{back:onClose,turn:s=>{const to=STAGE_ORDER[STAGE_ORDER.indexOf(stage)+s];if(to){setStage(to);sound('move');}},onMove:()=>{const id=(document.activeElement as HTMLElement|null)?.dataset.stage as StageId|undefined;sound('move');if(id)setStage(id);}});
 const cleared=STAGE_ORDER.filter(s=>stageSummary(records,s).clears>0).length;
 return <><div data-ui="" className="screen screen-over" data-still={still||undefined} inert={page!==null}><div ref={ref} className="view book" role="dialog" aria-modal="true" aria-labelledby="book-title">
  <header className="book-head"><button type="button" className="plain" aria-label="戻る" onClick={onClose}><Sign name="back"/></button><h2 id="book-title">記録帳</h2><p>踏破 <b>{cleared}</b> / 9　手記 <b>{found.length}</b> / {NOTES}</p></header>
  <div className="book-leaves" role="tablist" aria-label="場所">{STAGE_ORDER.map(s=>{const {rank,clears}=stageSummary(records,s),notes=LORE[s].notes;return <button type="button" key={s} role="tab" className="book-leaf paper" data-stage={s} data-done={clears>0||undefined} data-first={s===stage?'':undefined} aria-selected={s===stage} aria-controls="book-page" onClick={()=>{if(s!==stage){setStage(s);sound('move');}}}>
   <Miniature stage={s} kind="leaf"/><span className="book-name">{soft(STAGES[s].name)}</span>{clears>0&&<RankSeal className="book-rank" rank={rank}/>}<span className="sr">{clears?rank?'最高 '+rank:'踏破':'まだ踏み入れていない'}</span>
   <span className="book-notes" aria-hidden="true">{notes.map(n=><i key={n.id} data-found={found.includes(n.id)||undefined}/>)}</span></button>;})}</div>
  <section id="book-page" role="tabpanel" className="book-page" data-scroll="" aria-label={STAGES[stage].name}>
   <div className="book-place"><h3>{STAGES[stage].name}</h3><p>{STAGES[stage].subtitle}</p></div>
   <dl className="book-nights">{PLAY_MODES.map(m=>{const r=records[recordKey(stage,m.id)];return <div key={m.id} data-empty={!r||undefined}><dt>{m.name}</dt><dd>{!r?<span>まだない</span>:<>{r.bestRank?<><b>{RANK[r.bestRank].sign}</b><i>{r.bestRank}</i></>:<b className="book-walked">踏破</b>}{r.bestTime!==null&&<span>{formatRunTime(r.bestTime)}</span>}{!!r.bestScore&&<span>{r.bestScore.toLocaleString('ja-JP')}</span>}</>}</dd></div>;})}</dl>
   <ul className="book-scrolls">{LORE[stage].notes.map(n=>{const open=found.includes(n.id);return <li key={n.id}><button type="button" className="quiet" disabled={!open} onClick={()=>{sound('open');setPage(n);}}>{open?<Relic name={`scroll${cover(n.author)}`}/>:<Sign name="scroll"/>}{open?n.title:'まだ見つからない'}</button></li>;})}</ul>
  </section>
 </div></div>{page&&<Reader page={page} nav={nav} still={still} onClose={()=>{sound('close');setPage(null);}}/>}</>;
}

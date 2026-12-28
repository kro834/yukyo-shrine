import {useRef,useState,type ReactElement} from 'react';
import {LORE} from './lore';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {CREST,Print,RANK_WORD,Sign} from './place-backdrop';
import {PLAY_MODES} from './play-mode';
import {recordKey,stageSummary,type Records} from './records';
import {formatRunTime} from './run-progress';
import {STAGES,STAGE_ORDER,type StageId} from './stage-profile';
type Sound=(k:'move'|'open'|'close'|'confirm')=>void;
export type Page={id:string;title:string;author:string;body:string;clue?:string|null};
const NOTES=STAGE_ORDER.reduce((n,s)=>n+LORE[s].notes.length,0);
/** What the seal under a note says: 「宮司・朽木」 signs with the name, a nameless 係 with the office. */
export const signature=(author:string)=>{if(author==='ひより')return '日和';const [office,name]=author.split('・');return name?[...name].slice(0,2).join(''):office.length<=2?office:[...office].at(-1)!;};
/** A note unrolled. Its lines run downwards; a long one is pulled along sideways while the rollers stay. */
export function Reader({page,nav,onClose}:{page:Page;nav:MenuNav;onClose:()=>void}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),text=useRef<HTMLDivElement>(null);
 const pull=(by:number)=>{text.current?.scrollBy({left:by});return true;};
 useScope(ref,nav,{back:onClose,take:m=>m==='left'||m==='down'?pull(-90):m==='right'||m==='up'?pull(90):false});
 return <div data-ui="" className="screen screen-over"><div ref={ref} className="view reader" role="dialog" aria-modal="true" aria-labelledby="reader-title">
  <article className="scroll"><div className="scroll-text paper v" ref={text} tabIndex={-1}><h2 id="reader-title">{page.title}</h2><p className="scroll-author">{page.author}</p><p>{page.body}</p>{page.clue&&<p className="scroll-clue">{page.clue}</p>}</div><Print text={signature(page.author)}/></article>
  <button type="button" className="quiet" data-first="" onClick={onClose}>巻き戻す</button>
 </div></div>;
}
/** 記録帳: the pilgrim's book. Nine leaves, one per place; the open one tells its four nights and its three notes. */
export function Archive({records,found,first,nav,sound,onClose}:{records:Records;found:readonly string[];first:StageId;nav:MenuNav;sound:Sound;onClose:()=>void}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),[stage,setStage]=useState(first),[page,setPage]=useState<Page|null>(null);
 useScope(ref,nav,{back:onClose,turn:s=>{const to=STAGE_ORDER[STAGE_ORDER.indexOf(stage)+s];if(to){setStage(to);sound('move');}},onMove:()=>{const id=(document.activeElement as HTMLElement|null)?.dataset.stage as StageId|undefined;sound('move');if(id)setStage(id);}});
 const cleared=STAGE_ORDER.filter(s=>stageSummary(records,s).clears>0).length;
 return <><div data-ui="" className="screen screen-over" inert={page!==null}><div ref={ref} className="view book" role="dialog" aria-modal="true" aria-labelledby="book-title">
  <header className="book-head"><button type="button" className="plain" aria-label="戻る" onClick={onClose}><Sign name="back"/></button><h2 id="book-title">記録帳</h2><p>踏破 <b>{cleared}</b> / 9　手記 <b>{found.length}</b> / {NOTES}</p></header>
  <div className="book-leaves" role="tablist" aria-label="場所">{STAGE_ORDER.map(s=>{const {rank,clears}=stageSummary(records,s),notes=LORE[s].notes;return <button type="button" key={s} role="tab" className="book-leaf paper" data-stage={s} data-first={s===stage?'':undefined} aria-selected={s===stage} aria-controls="book-page" onClick={()=>{if(s!==stage){setStage(s);sound('move');}}}>
   <span className="book-name v">{STAGES[s].name}</span>{clears>0?<span className="book-crest"><Print text={CREST[s]}/><b aria-hidden="true">{CREST[s]}</b></span>:<span className="book-blank" aria-hidden="true"/>}
   {clears>0&&<Print className="book-rank" text={rank?RANK_WORD[rank]:'済'} solid/>}<span className="sr">{clears?rank?'最高 '+rank:'踏破':'まだ踏み入れていない'}</span>
   <span className="book-notes" aria-hidden="true">{notes.map(n=><i key={n.id} data-found={found.includes(n.id)||undefined}/>)}</span></button>;})}</div>
  <section id="book-page" role="tabpanel" className="book-page" aria-label={STAGES[stage].name}>
   <div className="book-place"><h3>{STAGES[stage].name}</h3><p>{STAGES[stage].subtitle}</p></div>
   <dl className="book-nights">{PLAY_MODES.map(m=>{const r=records[recordKey(stage,m.id)];return <div key={m.id} data-empty={!r||undefined}><dt>{m.name}</dt><dd>{!r?<span aria-label="記録なし">—</span>:<>{r.bestRank?<><b>{RANK_WORD[r.bestRank]}</b><i>{r.bestRank}</i></>:<b className="book-walked">踏破</b>}{r.bestTime!==null&&<span>{formatRunTime(r.bestTime)}</span>}{!!r.bestScore&&<span>{r.bestScore.toLocaleString('ja-JP')}</span>}</>}</dd></div>;})}</dl>
   <ul className="book-scrolls">{LORE[stage].notes.map(n=>{const open=found.includes(n.id);return <li key={n.id}><button type="button" className="quiet" disabled={!open} onClick={()=>{sound('open');setPage(n);}}><Sign name="scroll"/>{open?n.title:'まだ見つからない'}</button></li>;})}</ul>
  </section>
 </div></div>{page&&<Reader page={page} nav={nav} onClose={()=>{sound('close');setPage(null);}}/>}</>;
}

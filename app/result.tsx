import {useRef,type CSSProperties,type ReactElement} from 'react';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {PlaceBackdrop,Print,RankSeal} from './place-backdrop';
import {PLAY_MODES} from './play-mode';
import type {ScoreResult} from './records';
import type {Session} from './screen-flow';
import {RANK} from './seals';
import {STAGES} from './stage-profile';
const BEST={first:'初めての踏破',score:'これまでで最も高い',time:'これまでで最も速い'} as const;
const points=(n:number)=>(n<0?'−':'')+Math.abs(n).toLocaleString('ja-JP');
/** The page of the pilgrim's book that this night is worth, and what a next one could be. */
export function Result({session,result,facts,best,next,onSame,onNext,onElsewhere,onTitle,nav,still}:{session:Session;result:ScoreResult;facts:readonly {label:string;value:string}[];best:'first'|'score'|'time'|null;next:string;onSame:()=>void;onNext:()=>void;onElsewhere:()=>void;onTitle:()=>void;nav:MenuNav;/** 動きを減らす */still?:boolean}):ReactElement{
 const ref=useRef<HTMLDivElement>(null),place=STAGES[session.stage],omen=result.omenMultiplier??1;
 useScope(ref,nav,{back:onTitle});
 return <div data-ui="" className="screen"><main ref={ref} className="view result" aria-labelledby="result-title" data-still={still||undefined}>
  <PlaceBackdrop stage={session.stage} mode="result" still={!!still}/><div className="result-shade" aria-hidden="true"/>
  <section className="goshuin paper" aria-label="踏破のしるし"><p className="v goshuin-mode">踏破　{PLAY_MODES.find(m=>m.id===session.mode)!.name}</p><h1 id="result-title" className="v" style={{'--n':[...place.name].length} as CSSProperties}><Print text="幽境之印"/><span>{place.name}</span></h1>
   <span className="goshuin-rank" role="img" aria-label={result.rank?`位 ${RANK[result.rank].sign} (${result.rank})`:'踏破'}><RankSeal rank={result.rank}/>{result.rank&&<b aria-hidden="true">{result.rank}</b>}</span></section>
  <section className="ledger" data-scroll="" aria-label="この夜の記し">
   {result.rank!==null&&<p className="ledger-total"><b>{points(result.score)}</b><span>点</span>{best&&<em>{BEST[best]}</em>}</p>}{result.rank===null&&<p className="ledger-total"><b className="ledger-walk">歩き終えた</b>{best&&<em>{BEST[best]}</em>}</p>}
   {result.rank!==null&&<table><tbody>{result.lines.map((l,i)=><tr key={l.label} style={{'--i':i} as CSSProperties}><th scope="row">{l.label}</th><td>{l.detail}</td><td data-minus={l.points<0||undefined}>{points(l.points)}</td></tr>)}
    {(result.multiplier!==1||omen!==1)&&<tr style={{'--i':result.lines.length} as CSSProperties}><th scope="row">掛け</th><td>{[result.multiplier!==1&&'難しさ',omen!==1&&'兆し'].filter(Boolean).join('・')}</td><td>×{(result.multiplier*omen).toFixed(2)}</td></tr>}</tbody></table>}
   <dl>{facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
   <p className="ledger-next">{next}</p>{session.replay&&<p className="ledger-replay">再訪・記録には残らない</p>}
  </section>
  <nav className="result-acts" aria-label="つぎに"><button type="button" className="leaf" data-first="" onClick={onNext}>次の夜へ</button><button type="button" className="quiet" onClick={onSame}><span>同じ夜をもう一度</span><small>再訪・記録には残らない</small></button><button type="button" className="quiet" onClick={onElsewhere}>ほかの場所へ</button><button type="button" className="quiet" onClick={onTitle}>タイトルへ</button></nav>
 </main></div>;
}
const SILENT:MenuNav={subscribe:()=>()=>{},scroll:()=>()=>{},holding:false};
/** Nothing can be shown, so nothing is drawn: a sentence and a way out. Without `nav` the keyboard still reaches the button by itself. */
export function Fault({text,onBack,nav=SILENT}:{text:string;onBack:()=>void;nav?:MenuNav}):ReactElement{
 const ref=useRef<HTMLDivElement>(null);useScope(ref,nav,{back:onBack});
 return <div data-ui="" className="screen"><main ref={ref} className="view fault"><div role="alert"><p>{text}</p></div><button type="button" className="leaf" data-first="" onClick={onBack}>ステージ選択へ戻る</button></main></div>;
}

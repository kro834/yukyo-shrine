import {RANK_FLOORS,scoreRun,type RunSummary,type ScoreResult} from './records.ts';
import {PLAY_MODES} from './play-mode.ts';
const DIGITS='〇一二三四五六七八九';
const kanji=(n:number):string=>n>99?String(n):(n>19?DIGITS[Math.floor(n/10)]:'')+(n>9?'十':'')+(n%10||!n?DIGITS[n%10]:'');
const things=(n:number)=>n<10?kanji(n)+'つ':kanji(n);
const FAST=600,FASTER=180,HUNTS=5;
const sum=(r:RunSummary)=>scoreRun(r).lines.reduce((total,l)=>total+l.points,0);
type Lever={apply:(r:RunSummary,n:number)=>RunSummary;max:number;say:(n:number)=>string};
/** What the visitor can do differently, in units of one: a note, a capture less, a bell outlived, three minutes. */
const levers=(r:RunSummary):readonly Lever[]=>{
 const deaths=Math.max(0,Math.floor(r.deaths)),hunts=Math.max(0,Math.floor(r.hunts??0)||0);
 return [
  {max:Math.max(0,r.notesTotal-r.notes),apply:(s,n)=>({...s,notes:r.notes+n}),say:n=>'手記をあと'+things(n)},
  {max:deaths,apply:(s,n)=>({...s,deaths:deaths-n}),say:n=>n===deaths?'囚われずに':'囚われるのは'+kanji(deaths-n)+'度まで'},
  {max:Math.max(0,HUNTS-hunts),apply:(s,n)=>({...s,hunts:hunts+n}),say:n=>'鐘をあと'+kanji(n)+'度凌ぐ'},
  {max:Math.max(0,Math.ceil((r.elapsed-FAST)/FASTER)),apply:(s,n)=>({...s,elapsed:Math.max(FAST,r.elapsed-n*FASTER)}),say:n=>kanji(n*3)+'分早く'},
 ];
};
/** The smallest change that reaches the next rank: as few different things as possible, then as few units.
 * `run` is the changed night, so that the promise can be checked against scoreRun. */
export function nextRankPlan(r:RunSummary,result:ScoreResult):{gap:number;rank:string;words:string[];run:RunSummary}|null{
 const index=RANK_FLOORS.findIndex(([rank])=>rank===result.rank);if(index<=0)return null;
 const [rank,floor]=RANK_FLOORS[index-1],factor=result.multiplier*(result.omenMultiplier??1),base=sum(r),all=levers(r);
 // Points of different levers add up without touching each other, so each is priced once.
 const gains=all.map(l=>Array.from({length:l.max+1},(_,n)=>n?sum(l.apply(r,n))-base:0)),[notes,deaths,hunts,time]=gains;
 let best:number[]|null=null,kinds=Infinity,units=Infinity;
 for(let a=notes.length-1;a>=0;a--)for(let b=deaths.length-1;b>=0;b--)for(let c=hunts.length-1;c>=0;c--){
  const rest=base+notes[a]+deaths[b]+hunts[c],d=time.findIndex(t=>Math.round((rest+t)*factor)>=floor);if(d<0)continue;
  const k=+(a>0)+ +(b>0)+ +(c>0)+ +(d>0),u=a+b+c+d;
  if(k<kinds||k===kinds&&u<units){best=[a,b,c,d];kinds=k;units=u;}
 }
 const gap=floor-result.score;if(!best)return {gap,rank,words:[],run:r};
 return {gap,rank,words:best.flatMap((n,i)=>n?[all[i].say(n)]:[]),run:best.reduce((s,n,i)=>n?all[i].apply(s,n):s,r)};
}
const ROADS=[['blue','青六つ'],['red','赤二つ'],['gold','金一つ']] as const;
/** One sentence on what to try next. `roads`: how the gate was opened on earlier nights. */
export function nextStep(r:RunSummary,result:ScoreResult,roads:readonly ('blue'|'red'|'gold')[]):string{
 if(result.rank===null)return '次は、影のいる夜へ';
 const plan=nextRankPlan(r,result);
 if(plan)return plan.rank+'まであと'+plan.gap+'点'+(plan.words.length?' — '+plan.words.join('、'):'');
 const road=ROADS.find(([id])=>id!==r.road&&!roads.includes(id));if(road)return 'Sに届いた — 次は'+road[1]+'の道で';
 const next=PLAY_MODES[PLAY_MODES.findIndex(m=>m.id===r.mode)+1];
 return 'Sに届いた — 次は'+(next?next.name+'の夜へ':'、ほかの場所へ');
}

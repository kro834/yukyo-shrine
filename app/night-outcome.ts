import type {Road} from './page-memory.ts';
import {PACTS,type PactId} from './pacts.ts';
import {applyClear,scoreRun,type Records,type RunSummary,type ScoreResult} from './records.ts';
import {OMENS,type OmenId} from './run-omens.ts';
import {formatRunTime} from './run-progress.ts';
import {nextStep} from './verdict.ts';
/** What is asked of a world once its gate is behind the visitor. */
export type EndedNight={
 runStatus():{elapsed:number;deaths:number;escapes:number;hunts:number};
 noteStatus():{found:readonly string[];total:number};
 nightStatus():{clearPhase:0|1|2|null};
 omenStatus():{ids:OmenId[];multiplier:number};
 collection():{redOffered:number;goldOffered?:number;surplus:{blue:number;red:number}};
 pactStatus():readonly {id:PactId}[];
};
/** The page of the book: what <Result> shows. */
export type Outcome={score:ScoreResult;facts:readonly {label:string;value:string}[];best:'first'|'score'|'time'|null;next:string};
export const roadOf=(c:{redOffered:number;goldOffered?:number}):Road=>c.goldOffered?'gold':c.redOffered>=2?'red':'blue';
export function summarize(w:EndedNight,s:Pick<RunSummary,'stage'|'mode'>&{replay:boolean}):RunSummary{
 const run=w.runStatus(),notes=w.noteStatus(),omen=w.omenStatus(),bag=w.collection();
 return {stage:s.stage,mode:s.mode,replay:s.replay,elapsed:run.elapsed,deaths:run.deaths,escapes:run.escapes,hunts:run.hunts,notes:notes.found.length,notesTotal:notes.total,clearPhase:w.nightStatus().clearPhase??undefined,
  surplus:bag.surplus,omen:omen.ids.length?{ids:omen.ids,multiplier:omen.multiplier}:undefined,road:s.mode==='gallery'?undefined:roadOf(bag),noPact:!w.pactStatus().length};
}
/** Judges a night against the ones before it; `records` are the ones to keep from now on. */
export function judge(night:RunSummary,pacts:readonly PactId[],earlier:{records:Records;roads:readonly Road[]}):{outcome:Outcome;records:Records}{
 const score=scoreRun(night),{records,first,newScore,newTime}=applyClear(earlier.records,night,score),walk=score.rank===null,facts:{label:string;value:string}[]=[];
 // A ranked night lists its time and its notes line by line; a walk has only these.
 if(walk)facts.push({label:'時間',value:formatRunTime(night.elapsed)},{label:'手記',value:night.notes+' / '+night.notesTotal});
 if(pacts.length)facts.push({label:'契り',value:pacts.map(id=>PACTS[id].name).join('・')});
 const omens=night.omen?.ids.filter(id=>id!=='calm')??[];if(omens.length)facts.push({label:'兆し',value:omens.map(id=>OMENS[id].name).join('・')});
 return {outcome:{score,facts,best:first?'first':newScore?'score':newTime?'time':null,next:nextStep(night,score,earlier.roads)},records};
}

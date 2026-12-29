import type {Phase} from './hud-store.ts';
import {PLAY_MODES,type PlayMode} from './play-mode.ts';
import {STAGE_ORDER,type StageId} from './stage-profile.ts';
/** One night as the player asked for it. `seed` is only set when a known night is played again or handed over from outside. */
export type Session={stage:StageId;mode:PlayMode;seed?:number;replay:boolean};
export type Flow={phase:Phase;session:Session;share:number;label:string;fault:string|null};
export type FlowEvent={type:'choose'}|{type:'title'}|{type:'start';session:Session}|{type:'progress';share:number;label:string}|{type:'built'}|{type:'cancel'}|{type:'input'}|{type:'pause'}|{type:'resume'}|{type:'cards'}|{type:'answered'}|{type:'cleared'}|{type:'fault';text:string};
/** Which events mean something in which phase. Everything else is a late event of a screen that has gone, and is ignored:
 * a build that finishes after 戻る must not open the night, a second press on 踏み入れる must not start two. */
const ROADS:Readonly<Record<Phase,Partial<Record<FlowEvent['type'],Phase>>>>={
 title:{choose:'select',start:'veil'},
 select:{title:'title',start:'veil'},
 veil:{progress:'veil',built:'ready',cancel:'select',fault:'fault'},
 // A player who comes back from the book may want it again before the first step.
 ready:{input:'play',pause:'pause',fault:'fault'},
 play:{pause:'pause',cards:'cards',cleared:'result',fault:'fault'},
 cards:{answered:'play',fault:'fault'},
 pause:{resume:'ready',start:'veil',title:'title',fault:'fault'},
 result:{start:'veil',choose:'select',title:'title'},
 fault:{choose:'select',title:'title'},
};
/** The keys are the names of the steps in raiseWorld; a step without a name keeps the line that stands. */
export const VEIL_LABELS:Readonly<Record<string,string>>={start:'回廊を組んでいます',batch:'回廊を組んでいます',dynamics:'襖を立てています',props:'襖を立てています',enemies:'闇を満たしています',beads:'闇を満たしています',air:'灯りをともしています',lamps:'灯りをともしています',prepare:'灯りをともしています'};
export const FIRST_SESSION:Session={stage:'shrine',mode:'normal',replay:false};
export const initialFlow=(session:Session=FIRST_SESSION):Flow=>({phase:'title',session,share:0,label:VEIL_LABELS.start,fault:null});
export function flow(f:Flow,e:FlowEvent):Flow{
 const phase=ROADS[f.phase][e.type];if(!phase)return f;
 if(e.type==='progress'){
  // The two halves of the work report on their own; the row of lanterns never goes out again.
  const share=Number.isFinite(e.share)?Math.max(f.share,Math.min(1,e.share)):f.share,label=e.label||f.label;
  return share===f.share&&label===f.label?f:{...f,share,label};
 }
 if(e.type==='start')return {phase,session:e.session,share:0,label:VEIL_LABELS.start,fault:null};
 return {...f,phase,share:e.type==='built'?1:f.share,fault:e.type==='fault'?e.text:null};
}
/** Lanterns that burn after `share` of the work: each stands for a ninth that is done, so the ninth one waits for the end. */
export const lanternsLit=(share:number)=>Number.isFinite(share)?Math.max(0,Math.min(9,Math.floor(share*9+1e-6))):0;
/** The result arrives under thumbs that were still running: for this long a press only ends the entrance of the page. The second question of the book waits as well, or a double click would answer it. Seconds. */
export const REST={result:.7,again:.3} as const;
export const rested=(since:number,now:number,wait:number)=>now-since>=wait*1000;
export const LAST_KEY='yukyo-last-v1';
/** What はじめる offers. Storage is untrusted, and a stage may have been renamed since. */
export function readLast(raw:unknown):{stage:StageId;mode:PlayMode}{
 const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 return {stage:STAGE_ORDER.find(s=>s===v.stage)??'shrine',mode:PLAY_MODES.find(m=>m.id===v.mode)?.id??'normal'};
}

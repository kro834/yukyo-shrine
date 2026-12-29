import {assetPath} from './asset-path.ts';
import {bodyOf,companyOf} from './figures/company.ts';
import {castInSlices} from './figures/figure.ts';
import {PerformanceBudget,deviceHints} from './performance-budget.ts';
import type {GraphicsQuality} from './preferences.ts';
import {RELIC_NAMES,forgeRelics} from './relics/relics.ts';
import type {StageId} from './stage-profile.ts';
/** What a night can have in hand before anybody has asked for it. Bodies and the things on their cords are the same in every night and are kept
 * by the modules that make them; photographs are kept by the browser. Nothing here draws from a seed, and nothing here is needed: a night that
 * finds none of it makes everything itself. */

/** Photographs of the shared surfaces, by the name in front of `_diff`. The house asks for them when it stands, after the whole of the
 * building; asked for here they travel while it is built. The hotel and the two halls add their own, which come as they always did. */
const EVERYWHERE=['wood_planks_*.jpg','rock_face_03_*.jpg','clay_plaster_*.jpg','rust_coarse_01_*.jpg','cobblestone_floor_001_*.jpg','concrete_floor_worn_001_*.jpg','textile/rough_linen_*_1k.jpg','interior/decrepit_wallpaper/decrepit_wallpaper_*_1k.jpg','interior/tatami_mat/tatami_mat_*_1k.jpg','outer/grass_path_2_*_1k.jpg','urban/concrete_wall_007_*_1k.jpg'],
 PLAIN=['/cedar.webp','/weathered-concrete.webp','/rusted-steel.webp'],ONLY:Partial<Record<StageId,readonly string[]>>={outer:['bank/aerial_grass_rock_*_1k.jpg'],parallel:['parallel/dirty_carpet_*_1k.jpg','parallel/interior_tiles_*_1k.jpg'],ultrareal:['parallel/dirty_carpet_*_1k.jpg','parallel/interior_tiles_*_1k.jpg','hotel/dark_wood_*_1k.webp']};
/** Files of a place in the order in which they are wanted: every colour before the first relief. */
export function photographs(stage:StageId,fine:boolean):string[]{
 const roots=[...EVERYWHERE,...ONLY[stage]??[]].filter(f=>stage!=='orchestra'||!f.startsWith('urban/')).map(f=>'/materials/'+f);
 return [...PLAIN,...(fine?['diff','nor_gl','rough']:['diff']).flatMap(map=>roots.map(f=>f.replace('*',map)))];
}
/** As long as somebody holds them the browser need not ask twice. */
const held=new Map<string,HTMLImageElement>();
/** Sends for the photographs of a place. Never waits, never complains: whoever needs one asks again. */
export function sendFor(stage:StageId,quality:GraphicsQuality){
 if(typeof Image!=='function')return;const chosen=new PerformanceBudget(deviceHints()).quality(quality);
 for(const file of photographs(stage,chosen==='high'||chosen==='ultra')){
  if(held.has(file))continue;const picture=new Image();held.set(file,picture);
  // The same way of asking as three's loader has, or the browser would take it for another file.
  picture.fetchPriority='low';picture.crossOrigin='anonymous';picture.decoding='async';picture.onerror=()=>held.delete(file);picture.src=assetPath(file);
 }
}
/** The night holds its own by now. */
export const letFall=()=>held.clear();
/** The shapes of a place, one small piece per step. `PHONE` is the share of the finest body that a phone takes, as in `world-view.ts`. */
const PHONE=.58;
export function* forge(stage:StageId,phone:boolean):Generator<void,void>{
 const design=bodyOf(stage==='ultrareal'),detail=phone?PHONE:1;
 for(const {kind,nth} of companyOf(stage)){yield* castInSlices(kind,design(kind),detail,nth);yield;}
 yield* forgeRelics(RELIC_NAMES,phone?['far','mid']:['far','near']);
}
/** Milliseconds the title gives away at a time, where the browser cannot say how long it has nothing to do. */
const SPARE=5,PAUSE=40;
/** Goes on with it whenever the page has nothing better to do, until it is done or `signal` ends it. */
export function atLeisure(work:Generator<unknown,unknown>,signal:AbortSignal){
 const ask=typeof requestIdleCallback==='function'?(f:(left:()=>number)=>void)=>{requestIdleCallback(d=>f(()=>d.timeRemaining()));}:(f:(left:()=>number)=>void)=>{setTimeout(()=>{const until=performance.now()+SPARE;f(()=>until-performance.now());},PAUSE);};
 const on=(left:()=>number)=>{if(signal.aborted)return;try{do if(work.next().done)return;while(left()>3);}catch(error){console.error(error);return;}ask(on);};
 ask(on);
}
/** On the title: the place that はじめる would open. Whoever pays for every megabyte pays only for the night he asks for. */
export function lookAhead(stage:StageId,quality:GraphicsQuality,signal:AbortSignal){
 const line=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
 if(!line?.saveData&&!/2g/.test(line?.effectiveType??''))sendFor(stage,quality);
 atLeisure(forge(stage,!!deviceHints().touch),signal);
}

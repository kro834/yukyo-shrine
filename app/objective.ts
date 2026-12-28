import {BEAD_REQUIREMENTS,collectionReady} from './goal-rules.ts';
import {ENEMY_NAMES,type FinaleKind} from './enemy-traits.ts';
import type {PlayMode} from './play-mode.ts';
import {RITE_SECONDS} from './shrine-goal.ts';
import {COUNT_WORDS} from './districts.ts';
/** `search`: the line of `searchLine` for the district the visitor stands in. */
export type ObjectiveInput={blue:number;red:number;gold:number;blueOffered:number;redOffered:number;unlocked:boolean;finale:FinaleKind|null;omen?:boolean;rite?:{progress:number;remaining?:number}|null;search?:string};
const kanji=(n:number)=>COUNT_WORDS[n-1]??String(n);
/** One sentence of direction for the screen and the book. */
export function objective(mode:PlayMode,c:ObjectiveInput):{step:'explore'|'collect'|'offer'|'gate';title:string;detail:string}{
 if(mode==='gallery')return {step:'explore',title:'自由に歩く',detail:'影はいない。封門は開いている'};
 const foe=c.finale?ENEMY_NAMES[c.finale]:'';
 if(c.omen)return {step:c.unlocked?'gate':'offer',title:'祭壇へ走れ',detail:(foe||'影')+'が目を覚ます'};
 if(c.rite){const remaining=c.rite.remaining??RITE_SECONDS*(1-c.rite.progress);return {step:'gate',title:'輪の中で耐えろ',detail:'あと '+Math.max(0,Math.ceil(remaining-1e-9))+' 秒'};}
 if(c.unlocked)return {step:'gate',title:'封門をくぐれ',detail:'祭壇の奥へ'};
 if(collectionReady({blue:c.blue+c.blueOffered,red:c.red+c.redOffered,gold:c.gold}))return {step:'offer',title:'祭壇へ捧げろ',detail:foe?foe+'が追ってくる':'勾玉は揃った'};
 return {step:'collect',title:'勾玉を探せ',detail:c.search||`青は${kanji(BEAD_REQUIREMENTS.blue)}つ、赤は${kanji(BEAD_REQUIREMENTS.red)}つ、金は${kanji(BEAD_REQUIREMENTS.gold)}つ`};
}
/** Pip states for each offering route: offered, held, then empty. */
export function routePips(held:number,offered:number,required:number):('offered'|'held'|'empty')[]{
 const o=Math.min(required,Math.max(0,offered)),h=Math.min(required-o,Math.max(0,held));
 return Array.from({length:required},(_,i)=>i<o?'offered':i<o+h?'held':'empty');
}

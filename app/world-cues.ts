import type {FinaleKind} from './enemy-traits.ts';
import type {PactId} from './pacts.ts';
import type {StageId} from './stage-profile.ts';
import type {StructureCue} from './structures/types.ts';
/** What the house moves: a pair of moon doors, a bell gate, a blind, and the whole of it when the bell changes the gates over. */
export type HouseSound='leaf'|'gate'|'blind'|'swap';
export type Surface='wood'|'stone'|'grass'|'carpet'|'water';
export type Pace='run'|'walk'|'crouch';
/** Discrete world events for sound and presentation. Enemies stay silent:
 * nothing here reveals an enemy that the visitor could not already perceive. */
export type WorldCue=
 |{kind:'step';surface:Surface;pace:Pace}
 |{kind:'pickup';color:'blue'|'red'|'gold'}
 |{kind:'mirror-pickup'}
 |{kind:'note';id:string;clue?:string}
 /** `force` absent: a hand slid it, as before. */
 |{kind:'door';open:boolean;force?:'slide'|'shoulder'|'slam'}
 |{kind:'offer';unlocked:boolean;surplus?:boolean;rite?:boolean}
 /** `house`: no machine under a hand, but the house itself; `angle` from the view, right positive. */
 |{kind:'mechanism';house?:{what:HouseSound;distance:number;angle:number;/** by the visitor, who needs a fifth of the time a bell needs */pushed?:boolean}}
 |{kind:'burst';hits:number}
 |{kind:'time-stop'}
 |{kind:'time-resume'}
 |{kind:'mirror'}
 |{kind:'chase'}
 |{kind:'escape'}
 |{kind:'finale';foe:FinaleKind}
 |{kind:'caught'}
 |{kind:'clear'}
 |{kind:'bell';beat:'warning'|'toll'|'end'|'lull';count:number;survived?:boolean;/** of the tower it hangs in; `angle` from the view, right positive */distance?:number;angle?:number;/** seconds until the wood meets the bronze */wait?:number}
 |{kind:'purify'}
 |{kind:'notice'}
 |{kind:'item';action:'throw'|'ring'|'pickup'|'place'|'burn';distance?:number;angle?:number;item?:'bell'|'ward'}
 |{kind:'recover';count:number;blue:number;red:number;gold:number}
 |{kind:'rite';beat:'start'|'tick'|'complete'}
 /** `lean` is an octant of the compass for the words; `angle` is the same direction from the view (radians, right positive) for the ear. */
 |{kind:'lantern';act:'lit'|'again';colour:'blue'|'red'|'gold';count:number;lean:number|null;kana:string;upstairs:boolean;spent:boolean;angle?:number}
 |{kind:'homeward';count:number}
 |{kind:'breath';count:1|2;knelt:boolean}
 |{kind:'pact';act:'possible'|'ask'|'bound'|'declined'|'spent';id?:PactId}
 |{kind:'lamp';act:'gutter'}
 |{kind:'gold-touch'}
 /** A structure sounds; `angle` from the view, right positive. */
 |{kind:'structure';name:StructureCue;distance:number;angle:number;/** of the boards that creak, over the ground */height?:number}
 /** One sentence about a structure, for the top of the screen. */
 |{kind:'say';line:string};
/** A ward flares under an enemy's foot, so it may only be heard where the visitor
 * could already perceive it: close by, or within sight. */
export const WARD_BURN_HEARD={near:12,seen:30} as const;
export function wardBurnAudible(distance:number,inView:boolean){return distance<=WARD_BURN_HEARD.near||inView&&distance<=WARD_BURN_HEARD.seen;}
const HARD=new Set(['stone','factory','bath','cistern','cave','yokocho']);
export function surfaceFor(stage:StageId,kind:string|undefined,elevation:number):Surface{
 if(kind==='pond')return 'water';
 if(stage==='ultrareal')return 'carpet';
 if(elevation>2.2)return 'wood';
 return kind==='field'?'grass':HARD.has(kind??'')||stage==='abyss'||stage==='mountain'?'stone':'wood';
}
/** A bounded queue, so a session that never drains it cannot grow without limit. */
export class CueQueue {
 private items:WorldCue[]=[];
 push(cue:WorldCue){if(this.items.length<96)this.items.push(cue);}
 drain(){return this.items.splice(0);}
}

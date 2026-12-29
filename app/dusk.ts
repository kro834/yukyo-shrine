import {isFirstNight} from './guidance.ts';
import type {NightDesk} from './night.ts';
import {recordKey,stageSummary} from './records.ts';
import {chooseOmens,type OmenId} from './run-omens.ts';
import type {Session} from './screen-flow.ts';
/** Omens and the mercy of a first visit hang on the records, and those have changed when somebody asks for the same night
 * again: they are drawn once and kept with the seed. */
export type Dusk={seed:number;omens:readonly OmenId[];firstNight:boolean};
export function drawDusk({stage,mode}:Session,seed:number,{records,guidance}:ReturnType<NightDesk['memory']['now']>):Dusk{
 const ranked=!!stageSummary(records,stage).rank,anywhere=Object.values(records).some(r=>r.bestRank!==null);
 // The first night in a place and on a difficulty is always calm.
 return {seed,omens:chooseOmens(seed,mode,!records[recordKey(stage,mode)],ranked),firstNight:isFirstNight(guidance,anywhere,mode)};
}

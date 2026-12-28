import {isFirstNight} from './guidance.ts';
import {openNight,type Night,type NightDesk} from './night.ts';
import {recordKey,stageSummary} from './records.ts';
import {chooseOmens,type OmenId} from './run-omens.ts';
import {VEIL_LABELS,type Session} from './screen-flow.ts';
import {buildWorld} from './shrine-world.ts';
/** Omens and the mercy of a first visit hang on the records, and those have changed when somebody asks for the same night
 * again: they are drawn once and kept with the seed. */
export type Dusk={seed:number;omens:readonly OmenId[];firstNight:boolean};
export function drawDusk({stage,mode}:Session,seed:number,{records,guidance}:ReturnType<NightDesk['memory']['now']>):Dusk{
 const ranked=!!stageSummary(records,stage).rank,anywhere=Object.values(records).some(r=>r.bestRank!==null);
 // The first night in a place and on a difficulty is always calm.
 return {seed,omens:chooseOmens(seed,mode,!records[recordKey(stage,mode)],ranked),firstNight:isFirstNight(guidance,anywhere,mode)};
}
/** Share of the lanterns that the building takes; the rest is for the graphics card. */
const BUILT=.6;
/** From an empty canvas to a night that waits for the first step. `signal` calls it off at any moment and is also the end of
 * a finished night: whatever stands by then is taken down. */
export async function raiseNight(canvas:HTMLCanvasElement,session:Session,dusk:Dusk,desk:NightDesk,signal:AbortSignal,report:(share:number,label:string)=>void):Promise<Night|null>{
 const world=await buildWorld(canvas,{seed:dusk.seed,stage:session.stage,cancelled:()=>signal.aborted,report:(share,step)=>report(share*BUILT,VEIL_LABELS[step]??'')});
 if(!world)return null;if(signal.aborted){world.dispose();return null;}
 signal.addEventListener('abort',()=>world.dispose(),{once:true});
 const {prefs}=desk.memory.now();
 world.configure(prefs);world.setView({firstNight:dusk.firstNight,textScale:prefs.textScale,lessMotion:prefs.lessMotion,softFlash:prefs.softFlash});world.setMode(session.mode,{omens:dusk.omens});
 const night=openNight(world,session,desk);
 await world.prepare(share=>report(BUILT+share*(1-BUILT),VEIL_LABELS.prepare));
 return signal.aborted?null:night;
}

import {letFall,sendFor} from './ahead.ts';
import type {Dusk} from './dusk.ts';
import {letGo} from './let-go.ts';
import {openNight,type Night,type NightDesk} from './night.ts';
import {VEIL_LABELS,type Session} from './screen-flow.ts';
import {buildWorld,type ShrineWorld} from './shrine-world.ts';
import {shown} from './warm-up.ts';
export {lookAhead} from './ahead.ts';
/** Share of the lanterns that the building takes; the rest is for the graphics card. */
const BUILT=.6;
/** Left alone, the browser keeps the memory of the graphics card until it finds the time to look for it: too late for a phone that
 * builds the next night at once. Taking a world down costs several frames and may have to wait for the card, so the next screen is shown first. */
const strike=(world:ShrineWorld)=>{setTimeout(()=>{letGo(world.scene,world.renderer);world.dispose();world.renderer.forceContextLoss();},300);};
/** From an empty canvas to a night that waits for the first step. `signal` calls it off at any moment and is also the end of
 * a finished night: whatever stands by then is taken down. */
export async function raiseNight(canvas:HTMLCanvasElement,session:Session,dusk:Dusk,desk:NightDesk,signal:AbortSignal,report:(share:number,label:string)=>void):Promise<Night|null>{
 // The photographs travel while the house is built. The curtain first: opening the canvas alone holds the page for a tenth of a second or more,
 // and the press on the title would seem to have done nothing for that long.
 sendFor(session.stage,desk.memory.now().prefs.quality);await shown();if(signal.aborted)return null;
 const world=await buildWorld(canvas,{seed:dusk.seed,stage:session.stage,cancelled:()=>signal.aborted,report:(share,step)=>report(share*BUILT,VEIL_LABELS[step]??'')});
 if(!world)return null;if(signal.aborted){strike(world);return null;}
 signal.addEventListener('abort',()=>strike(world),{once:true});
 const {prefs}=desk.memory.now();
 world.configure(prefs);world.setView({firstNight:dusk.firstNight,textScale:prefs.textScale,lessMotion:prefs.lessMotion,softFlash:prefs.softFlash});world.setMode(session.mode,{omens:dusk.omens});
 const night=openNight(world,session,desk);
 await world.prepare(share=>report(BUILT+share*(1-BUILT),VEIL_LABELS.prepare));
 letFall();return signal.aborted?null:night;
}

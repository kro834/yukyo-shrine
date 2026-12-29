/** How long a press really lasted. A frame may take half a second while the house is still being built; the hand does not know that.
 * What happened since the last frame is replayed at the time it happened, so a hold is as long in one long frame as in thirty short ones. */
export type PressEvent={/** Milliseconds on the clock of performance.now(), as in Event.timeStamp. */at:number;press?:'down'|'up';pick?:number;back?:boolean};
export type PressStep=(event:PressEvent|null,holding:boolean,/** Seconds, never more than SLICE. */dt:number)=>boolean;
const SLICE=.1,/** Longer than any hold; the rest of a stall is nobody's intention. */MOST=1000;
/** Calls `step` for every event and for the time between; `step` answers true when it has heard enough.
 * `was`: a press was down when the last frame ended. `holding`: one is down now. Answers the same for the next frame. */
export function replay(from:number,now:number,events:readonly PressEvent[],was:boolean,holding:boolean,step:PressStep):boolean{
 let at=from,held=was;
 const pass=(to:number)=>{let left=Math.min(MOST,to-at)/1000;at=Math.max(at,to);while(left>1e-6){const dt=Math.min(SLICE,left);left-=dt;if(step(null,held,dt))return true;}return false;};
 for(const e of events){if(pass(Math.max(at,Math.min(now,e.at))))return held;if(e.press)held=e.press==='down';if(step(e,held,0))return held;}
 // A key or a button of the pad is only looked at once per frame: when it was let go nobody can say, so that stretch does not count.
 if(held&&!holding){held=false;if(step({at,press:'up'},false,0))return false;}
 held=holding;pass(now);return held;
}
/** The result arrives under thumbs that were still running: for this long a press only ends the entrance of the page. The second question of the book waits as well, or a double click would answer it. Seconds. */
export const REST={result:.7,again:.3} as const;
export const rested=(since:number,now:number,wait:number)=>now-since>=wait*1000;
/** When the hand pressed, not when the page got round to it: behind a long frame the two presses of a double click are heard far apart. */
export const pressedAt=(e:{nativeEvent:{timeStamp:number}})=>e.nativeEvent.timeStamp||performance.now();

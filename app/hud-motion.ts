/** What only an eye can follow. The loop fills one preallocated frame and emits it once per animation frame, after the
 * camera has moved and before the picture is drawn; every element writes its own transform and nothing renders. */
export type MotionFrame={
 /** Heading of the view. The marks are angles in radians from the view, right positive; NaN hides them. */
 yaw:number;torii:number;bundle:number;stairs:number;station:number;toll:number;
 /** Levels 0–1. `burst`, `stop`: share of the recharge still to come; `stopLeft`, `mirrorLeft`: share of the effect still running. */
 notice:number;search:number;stamina:number;burst:number;stop:number;stopLeft:number;mirrorLeft:number;focus:number;incense:number;
 x:number;z:number;floor:number;
 /** Only while the mirror shows the masks: BLOT numbers each — angle, nearness 0–1, storey (−1 below, 0 same, 1 above), awake 0/1. */
 blots:Float32Array;blotCount:number;
};
export const BLOT=4,BLOTS=24;
export type MotionBus={readonly frame:MotionFrame;on(write:(f:MotionFrame)=>void):()=>void;emit():void};
export function createMotionBus():MotionBus{
 const frame:MotionFrame={yaw:0,torii:NaN,bundle:NaN,stairs:NaN,station:NaN,toll:NaN,notice:0,search:0,stamina:1,burst:0,stop:0,stopLeft:0,mirrorLeft:0,focus:0,incense:1,x:0,z:0,floor:0,blots:new Float32Array(BLOT*BLOTS),blotCount:0};
 const writers=new Set<(f:MotionFrame)=>void>();
 return {
  frame,
  // A writer that arrives late (a mark that just mounted) stands right at once, not one frame later.
  on(write){writers.add(write);write(frame);return()=>{writers.delete(write);};},
  emit(){for(const write of writers)write(frame);},
 };
}
/** Writes only strings that differ from the last one: standing still costs no style work at all. */
export function slot(el:HTMLElement,property:'transform'|'opacity'|'text'):(value:string)=>void{
 let last:string|null=null;
 if(property==='text'){const node=el.firstChild??el.appendChild(document.createTextNode(''));return value=>{if(value===last)return;last=value;node.nodeValue=value;};}
 return value=>{if(value===last)return;last=value;el.style[property]=value;};
}
export const HALF_DEGREE=Math.PI/360;
const TAU=Math.PI*2;
export const wrapAngle=(a:number)=>{const r=(a+Math.PI)%TAU;return(r<0?r+TAU:r)-Math.PI;};
/** Below half a degree and a 48th nobody sees a step, but every step is a style recalculation. */
export const stepAngle=(a:number)=>Math.round(a/HALF_DEGREE)*HALF_DEGREE;
export const stepLevel=(v:number)=>v>0?Math.min(1,Math.round(v*48)/48):0;

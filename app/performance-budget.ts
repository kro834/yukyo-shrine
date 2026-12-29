import type {GraphicsQuality} from './preferences.ts';
import {FrameGovernor} from './frame-governor.ts';
export type DeviceHints={touch?:boolean;cores?:number;memory?:number};
/** What the browser tells about the machine, for work that begins before there is a night with a budget of its own. */
export function deviceHints():DeviceHints{
 const d=typeof navigator!=='undefined'?navigator as Navigator&{deviceMemory?:number}:undefined;
 return {touch:(d?.maxTouchPoints??0)>1||/Android|iPhone|iPad/i.test(d?.userAgent??''),cores:d?.hardwareConcurrency,memory:d?.deviceMemory};
}
export class PerformanceBudget {
 readonly mobile:boolean;readonly constrained:boolean;
 private readonly governor:FrameGovernor;
 constructor(hints:DeviceHints={}){this.mobile=!!hints.touch;this.constrained=this.mobile&&((hints.cores??4)<=4||(hints.memory??4)<=4);this.governor=new FrameGovernor(this.mobile?.6:.7);}
 /** Share of the picture's width and height that is really drawn, and how many extras have been dropped to keep pace. */
 get scale(){return this.governor.scale;}get tier(){return this.governor.tier;}
 quality(selected:GraphicsQuality){return this.constrained&&selected==='medium'?'low':selected;}
 /** Pixels of the page per CSS pixel. The picture inside may be drawn smaller, see `scale`. */
 pixelRatio(selected:GraphicsQuality,width:number,height:number,dpr:number){
  const quality=this.quality(selected),cap=quality==='low'?1:quality==='medium'?1.5:2,pixels=this.mobile?700000:quality==='ultra'?6400000:3200000;
  return Math.max(.45,Math.min(dpr,cap,Math.sqrt(pixels/Math.max(1,width*height))));
 }
 /** Takes one frame's duration; true when scale or tier has changed. While `calm` is false quality never goes up. */
 observe(ms:number,active=true,calm=true){return this.governor.observe(ms,active,calm);}
}
/** Catch up slow frames in collision-safe steps without changing game speed. */
export function simulationSteps(seconds:number){
 const elapsed=Math.max(0,Math.min(seconds,.15)),count=Math.max(1,Math.ceil(elapsed/.05));
 return {count,dt:elapsed/count};
}

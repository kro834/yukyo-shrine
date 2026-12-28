import type {Preferences} from './preferences.ts';
export type RangeKey='stickSensitivity'|'touchSensitivity'|'mouseSensitivity'|'fov'|'brightness'|'masterVolume'|'ambienceVolume'|'effectsVolume'|'vibration'|'touchScale';
export const RANGE_LIMITS:Record<RangeKey,{min:number;max:number;step:number}>={
  stickSensitivity:{min:.1,max:3,step:.05},touchSensitivity:{min:.25,max:3,step:.05},mouseSensitivity:{min:.1,max:3,step:.05},fov:{min:55,max:95,step:1},brightness:{min:.7,max:1.8,step:.05},
  masterVolume:{min:0,max:1,step:.05},ambienceVolume:{min:0,max:1,step:.05},effectsVolume:{min:0,max:1,step:.05},vibration:{min:0,max:1,step:.1},touchScale:{min:.8,max:1.3,step:.05},
};
export function adjustRange(p:Preferences,key:RangeKey,direction:number):Preferences {
  const r=RANGE_LIMITS[key];
  return {...p,[key]:Math.round(Math.max(r.min,Math.min(r.max,p[key]+direction*r.step))*100)/100};
}
/** Radians for mouse counts or CSS pixels of a finger. The stick has its own response in look-response.ts. */
export function viewDelta(source:'touch'|'mouse',x:number,y:number,p:Preferences){
  const scale=source==='touch'?.0045*p.touchSensitivity:.0014*p.mouseSensitivity;
  return {yaw:-x*scale,pitch:-y*scale*(p.invertY?-1:1)};
}

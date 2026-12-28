import type {Rig,SpringTuning} from './rig.ts';
import {hang,type Bind,type Sculpt,type Vec} from './sculpt.ts';

/** Measures of a skirt that hangs from the hips: `top` where it starts to move, `knee` where it bends, `hem` its lowest edge. */
export type SkirtShape={parent?:string;top:number;knee:number;hem:number;/** Half widths at the knee and at the hem. */knees:readonly [number,number];hems:readonly [number,number];/** Bearings of the chains, 0 in front, a quarter turn to the figure's left. */angles?:readonly number[];prefix?:string};
/** A robe's skirt or a straw coat's lower half: a ring of two-link chains that drape over walking legs instead of letting
 * them poke through. Use the same object three times: `bones` and `bind` while building, `springs` for the joints. */
export function skirt(shape:SkirtShape){
 const angles=shape.angles??[0,1.05,2.1,Math.PI,-2.1,-1.05],name=(i:number)=>(shape.prefix??'hem')+i,at=(a:number,[x,z]:readonly [number,number],y:number):Vec=>[Math.sin(a)*x,y,Math.cos(a)*z];
 const bind:Bind=hang(shape.parent??'hips',angles.map((_,i)=>[name(i),name(i)+'b']),angles,[shape.top,shape.knee],Math.min(.10,(shape.top-shape.knee)*.3));
 return {bind,
  bones(s:Sculpt){angles.forEach((a,i)=>{s.bone(name(i),shape.parent??'hips',at(a,[shape.knees[0]*.86,shape.knees[1]*.86],shape.top));s.bone(name(i)+'b',name(i),at(a,shape.knees,shape.knee));});},
  /** Call after the legs are declared. */
  springs(r:Rig,tune:Partial<SpringTuning>={}){angles.forEach((a,i)=>r.spring([name(i),name(i)+'b'],at(a,shape.hems,shape.hem),{stiff:9,keep:.90,gravity:7,limit:1.1,floor:.015,legs:.075,...tune}));},
 };
}

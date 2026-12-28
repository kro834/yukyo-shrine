import type {Walk} from './stride.ts';
/** A walk whose loaded feet never need to stray farther than `plant` from their homes, at any speed: cycles per second are
 * `a+b·v`, and each foot stays on the ground for at most the share `most`. */
export const gait=(a:number,b:number,most:number,lift:number,o:{plant?:number;roll?:number;flurry?:number;glide?:Walk['glide']}={}):Walk=>{
 const plant=o.plant??.43,cadence=(v:number)=>a+b*v;
 return {cadence,duty:v=>Math.min(most,2*plant*cadence(v)/Math.max(.3,v)),lift:()=>lift,reach:plant+.01,roll:o.roll??.4,flurry:o.flurry,glide:o.glide};
};

import type {Kit} from '../build-kit.ts';
import {lookoutEyes} from '../structures/look.ts';
/** Where somebody stands who looks over the house, in metres, at the height of his eyes. */
export type Eye={x:number;y:number;z:number};
type Layout=Pick<Kit['layout'],'structures'>;
const known=new WeakMap<object,readonly Eye[]>();
export function eyesOf({structures}:Layout):readonly Eye[]{if(!structures)return [];let e=known.get(structures);if(!e)known.set(structures,e=structures.placed.flatMap(p=>lookoutEyes(p)));return e;}
/** Metres from the middle of a cell to the nearest of them. */
export const eyeTo=(layout:Layout,x:number,z:number)=>eyesOf(layout).reduce((d,e)=>Math.min(d,Math.hypot(e.x-x*4,e.z-z*4)),Infinity);
/** So close to a tower that a wood would stand before its rail like a wall: here the cedars are young. */
export const YOUNG=16;
/** Within this distance a wood has a far side. */export const SEEN=50;

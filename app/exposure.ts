/** Within this many metres of any burning flame a visitor can be made out, over this share of the usual range. */
export const LAMP_LIT={radius:2.5,share:.3} as const;
/** How visible the visitor is to a mask that uses its eyes: fully with the flashlight on or while running, a little beside a
 * burning lamp, otherwise not at all. */
export function exposure(i:{torch:boolean;running:boolean;lamp:boolean}):0|.3|1{return i.torch||i.running?1:i.lamp?LAMP_LIT.share:0;}

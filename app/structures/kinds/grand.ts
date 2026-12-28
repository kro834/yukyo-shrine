import type {Kind} from '../types.ts';
import {plan} from '../plan.ts';

/** An existing room of 3 × 4 cells; its place is found by `findRoom`. */
/** Stand-in of the lead: the footprint only. The unit that owns this file writes heights, zones, body, movers and rule. */
const kind:Kind={id:'grand',name:()=>'大座敷',plans:[plan({rows:['ooo','ooo','ooo','ooo'],mouths:[],need:0,stub:0})],max:1,top:13.4,underDeck:false,tris:{high:6000,phone:2700,crown:2000},mark:()=>Array.from({length:12},()=>'.'.repeat(12)),*build(){}};
export default kind;

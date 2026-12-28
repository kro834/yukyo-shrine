import type {Kind} from '../types.ts';
import {box,plan} from '../plan.ts';

/** Stand-in of the lead: the footprint only. The unit that owns this file writes heights, zones, body, movers and rule. */
const kind:Kind={id:'suisha',name:()=>'水車小屋',plans:[plan({rows:['ooo','###'],mouths:[[0,0,2],[2,0,0],[1,0,3]],need:2,stub:1,boxes:[box(0,0,12,.4,.95),box(3.6,-3.2,2.4,.9,1.1)]})],max:1,top:5.4,underDeck:true,tris:{high:3500,phone:1500,crown:600},mark:()=>Array.from({length:12},()=>'.'.repeat(12)),*build(){}};
export default kind;

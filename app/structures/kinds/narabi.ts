import type {Kind} from '../types.ts';
import {plan} from '../plan.ts';

const row=(n:number)=>plan({rows:['o'.repeat(n)],mouths:[[0,0,2],[n-1,0,0]],need:2,stub:2,turns:[0,1]});
/** 入子の家 first; 同じ小屋 of 霧嶺 in its long and its short form after it. */
/** Stand-in of the lead: the footprint only. The unit that owns this file writes heights, zones, body, movers and rule. */
const kind:Kind={id:'narabi',name:()=>'入子の家',plans:[plan({rows:['ooooo##'],mouths:[[0,0,2],[4,0,1]],need:2,stub:2,gain:8}),row(9),row(5)],max:1,top:4.5,underDeck:true,tris:{high:4500,phone:2200,crown:0},mark:()=>Array.from({length:12},()=>'.'.repeat(12)),*build(){}};
export default kind;

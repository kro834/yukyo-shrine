import type {Kind} from '../types.ts';
import {box,plan} from '../plan.ts';

const posts=Array.from({length:64},(_,i)=>box(-14/3+(i>>3)*4/3,-14/3+(i&7)*4/3,.3,.3,1.2));
/** Stand-in of the lead: the footprint only. The unit that owns this file writes heights, zones, body, movers and rule. */
const kind:Kind={id:'azekura',name:()=>'校倉',plans:[plan({rows:['ooo','ooo','ooo'],mouths:[[0,1,2],[2,1,0],[1,0,3],[1,2,1]],need:2,stub:0,turns:[0],gain:14,boxes:posts,crawl:[box(-6,0,.36,1.8),box(6,0,.36,1.8),box(0,-6,1.8,.36),box(0,6,1.8,.36)]})],max:1,top:9.9,underDeck:true,tris:{high:4500,phone:1900,crown:1800},mark:()=>Array.from({length:12},()=>'.'.repeat(12)),*build(){}};
export default kind;

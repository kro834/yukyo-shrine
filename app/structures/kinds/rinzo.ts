import type {Kind} from '../types.ts';
import {box,plan} from '../plan.ts';

const S=[-1,1];
/** Stand-in of the lead: the footprint only. The unit that owns this file writes heights, zones, body, movers and rule. */
const kind:Kind={id:'rinzo',name:()=>'輪蔵',plans:[plan({rows:['#o#','ooo','#o#'],mouths:[[0,1,2],[2,1,0],[1,0,3],[1,2,1]],need:2,stub:1,turns:[0],within:15,boxes:S.flatMap(i=>S.map(j=>box(i*1.375,j*1.375,1.25,1.25))),gates:[S.map(i=>box(i*1.35,0,1.2,1.5)),S.map(i=>box(0,i*1.35,1.5,1.2))]})],max:1,top:9,underDeck:true,tris:{high:5500,phone:2300,crown:1500},mark:()=>Array.from({length:12},()=>'.'.repeat(12)),*build(){}};
export default kind;

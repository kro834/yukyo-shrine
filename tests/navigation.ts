import assert from 'node:assert/strict';
import {segmentBlocked} from '../app/shrine-gameplay.ts';
import {RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {SPAWN} from '../app/shrine-layout.ts';

/** Which of the given points a visitor reaches on foot from where they come in. */
export function navigation(input:Map<string,Position>,walls:Obstacle[]){
 const expanded=walls.map(w=>({...w,minX:w.minX-RADIUS,maxX:w.maxX+RADIUS,minZ:w.minZ-RADIUS,maxZ:w.maxZ+RADIUS}));
 const clear=(a:Position,b:Position)=>!segmentBlocked(a,b,expanded),nodes=new Map([...input].filter(([,p])=>clear(p,p)));
 const queue=[...nodes].filter(([,p])=>Math.hypot(p.x-SPAWN.x,p.z-SPAWN.z)<6&&clear(SPAWN,p)).map(([k])=>k),seen=new Set(queue);
 assert.ok(queue.length);
 for(let i=0;i<queue.length;i++){const [x,z]=queue[i].split(',').map(Number);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(x+dx)+','+(z+dz);if(!seen.has(k)&&nodes.has(k)&&clear(nodes.get(queue[i])!,nodes.get(k)!)){seen.add(k);queue.push(k);}}}
 return {nodes,seen,reaches:(target:Position)=>[...seen].some(k=>Math.hypot(nodes.get(k)!.x-target.x,nodes.get(k)!.z-target.z)<6&&clear(nodes.get(k)!,target))};
}

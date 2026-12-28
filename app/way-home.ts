import {octant} from './districts.ts';
const place=(cell:string)=>{const [x,z]=cell.split(',').map(Number);return {x:x*4,z:z*4};};
/** For every cell the next one on the shortest walk to the altar, null at its end. The altar's own cell may be filled by
 * the altar itself; the walk then ends at the nearest cell one can stand in. */
export function homeTree(graph:ReadonlyMap<string,readonly string[]>,altarCell:string):Map<string,string|null>{
 const tree=new Map<string,string|null>();if(!graph.size)return tree;
 let root=altarCell;
 if(!graph.has(root)){const a=place(root);let near=Infinity;for(const k of graph.keys()){const p=place(k),d=Math.hypot(p.x-a.x,p.z-a.z);if(d<near||near===Infinity){near=d;root=k;}}}
 tree.set(root,null);const queue=[root];
 for(let i=0;i<queue.length;i++)for(const next of graph.get(queue[i])??[])if(!tree.has(next)){tree.set(next,queue[i]);queue.push(next);}
 return tree;
}
/** Which way to walk from a cell, as an octant. A few cells ahead: the very next one would hide a turn just behind the
 * crossing, the altar itself would point through walls. */
export function homeLean(tree:ReadonlyMap<string,string|null>,cell:string,steps=5):number|null{
 let at=cell;for(let i=0;i<steps;i++){const next=tree.get(at);if(!next)break;at=next;}
 return at===cell?null:octant(place(cell),place(at));
}

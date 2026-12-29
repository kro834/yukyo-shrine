import {DIR,type Dir} from '../corridor-plans.ts';
import type {Kit} from '../build-kit.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {lidOf} from './ground-above.ts';
import {chance,survey,type Plot} from './ground-plan.ts';
import type {Yard} from './yards.ts';
/** What a yard offers to whoever furnishes it: its walls, the lines they form, its free middle. */
export type Bay={p:Plot;d:Dir;f:EdgeFrame;/** A closed wall with nobody behind it. */blind:boolean;/** A mouth, a stub or a tower is next to it: whatever stands here stays low. */narrow:boolean};
export type Scene={kit:Kit;yard:Yard;plots:readonly Plot[];/** Runs of bays along one straight wall, from left to right for whoever looks at them; the longest first. */walls:readonly (readonly Bay[])[];
  /** Underside of the lid, metres above the ground of the yard. */high:number;/** The plot farthest from walls and tower, and how many cells lie free round it. */heart:Plot;/** Middle of the nearest tower, metres. */tower:{x:number;z:number}};
/** Null for a yard with no height of its own: under a deck there is only its floor. */
export function sceneOf(kit:Kit,yard:Yard):Scene|null{
  const {layout}=kit,map=survey(layout),plots=(map.of.get(yard.id)??[]).filter(p=>!p.deck);if(!plots.length)return null;
  const taken=(x:number,z:number)=>layout.structures.at(x,z)>=0,stubs=new Set(layout.structures.placed.flatMap(p=>p.mouths.flatMap(m=>[...m.stub.map(([x,z])=>x+','+z),m.lane[0]+','+m.lane[1]])));
  const bay=(p:Plot,d:Dir):Bay|null=>{
    const side=map.side(p,d),n=map.at(p.x+DIR[d][0],p.z+DIR[d][1]);if(side==='structure'||side==='landing'||n?.garden===p.garden)return null;
    return {p,d,f:edgeFrame(kit,p.x,p.z,d),blind:side!=='house',narrow:[-1,0,1].some(i=>[-1,0,1].some(j=>stubs.has((p.x+i)+','+(p.z+j))))};
  };
  const walls:Bay[][]=[];
  for(const d of [0,1,2,3] as const){
    // The frame of a side runs to its right.
    const [dx,dz]=DIR[d],rx=-dz||0,rz=dx,seen=new Set<Plot>();
    for(const p of plots){
      if(seen.has(p)||!bay(p,d))continue;let first=p;for(let q:Plot|undefined=p;q&&bay(q,d);q=own(map.at(q.x-rx,q.z-rz),p))first=q;
      const run:Bay[]=[];for(let q:Plot|undefined=first;q&&bay(q,d);q=own(map.at(q.x+rx,q.z+rz),p)){run.push(bay(q,d)!);seen.add(q);}walls.push(run);
    }
  }
  const room=(p:Plot)=>{let n=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(map.at(p.x+i,p.z+j)?.garden===p.garden)n++;return n+(taken(p.x,p.z)?-9:0)+chance(p.x,p.z,4)*.5;};
  const heart=plots.reduce((a,b)=>room(b)>room(a)?b:a),near=yard.towers.map(i=>layout.structures.placed[i].centre).sort((a,b)=>Math.hypot(a.x-heart.x*4,a.z-heart.z*4)-Math.hypot(b.x-heart.x*4,b.z-heart.z*4))[0];
  return {kit,yard,plots,walls:walls.sort((a,b)=>b.filter(v=>v.blind).length-a.filter(v=>v.blind).length||a[0].p.x-b[0].p.x||a[0].p.z-b[0].p.z||a[0].d-b[0].d),high:lidOf(kit,yard)-plots[0].level,heart,tower:near};
}
const own=(q:Plot|undefined,p:Plot)=>q&&q.garden===p.garden&&!q.deck?q:undefined;

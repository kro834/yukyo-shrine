/** Walks a whole night through every stage, without rules and without a picture: somebody with a body and closed doors in
 * the way goes from crossing to crossing, lights all lanterns, takes the beads they count and the notes, hears the bell
 * and runs home between the flames. Ends with an error when a lantern, a bead or the altar cannot be reached on foot.
 *
 *   node --max-old-space-size=2400 --experimental-transform-types --no-warnings scripts/search-walk.ts [stage,stage…] [seed,seed…] */
import {spawnSync} from 'node:child_process';
import {districtAt,districts} from '../app/districts.ts';
import {LAMP_FATE} from '../app/lamp-fate.ts';
import {RADIUS,WALK_SPEED,movePlayer,type Position} from '../app/movement.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {segmentHits} from '../app/spatial.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {listen,raisedPlace,visitor} from '../tests/raised-place.ts';

const [names=Object.keys(STAGES).join(','),seeds='17']=process.argv.slice(2),nights=names.split(',').flatMap(stage=>seeds.split(',').map(seed=>[stage,seed]));
// One process per night: nine houses in one would not fit into memory.
if(nights.length>1)process.exit(nights.map(night=>spawnSync(process.execPath,[...process.execArgv,process.argv[1],...night],{stdio:'inherit'}).status).some(Boolean)?1:0);
const stage=nights[0][0] as StageId,seed=Number(nights[0][1]),place=raisedPlace(stage,seed),{search,enemies,doors,beads,notes,house}=place,told=listen(place.signals);
const away=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),toward=(a:Position,b:Position)=>Math.atan2(a.x-b.x,a.z-b.z),faults:string[]=[];
// Out of earshot: a flame wakes whoever sleeps close by, and who is awake puts it out.
for(const e of enemies.actors)Object.assign(e,{dormant:true,position:{x:900,z:900}});search.reset('normal',[]);
const v=visitor(place,SPAWN),plots=districts(place.layout.sectors);let metres=0,steps=0,slowest=0;
const grown=place.obstacles.map(o=>({minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS})),free=(a:Position,b:Position)=>!segmentHits(grown,a.x,a.z,b.x,b.z);
const spent=process.cpuUsage();
function live(){const t=process.cpuUsage();search.expose(v);search.look(v,false);search.burn(v);const u=process.cpuUsage(t);steps++;slowest=Math.max(slowest,u.user+u.system);}
/** The visitor opens a door when standing before it; behind them it falls shut. */
function hands(){for(const d of doors.states)d.progress=Math.abs((d.spec.floor??0)-v.elevation)<1&&away(d.spec,v.position)<2.2?1:0;}
const node=(p:Position)=>[...enemies.nodes].filter(([,n])=>away(n,p)<8&&free(p,n)).sort((a,b)=>away(a[1],p)-away(b[1],p))[0]?.[0];
function route(from:string,to:string){
  const before=new Map<string,string|null>([[from,null]]),queue=[from];
  for(const at of queue){if(at===to)break;for(const next of enemies.graph.get(at)??[])if(!before.has(next)){before.set(next,at);queue.push(next);}}
  const way:Position[]=[];for(let at:string|null|undefined=before.has(to)?to:null;at;at=before.get(at))way.unshift(enemies.nodes.get(at)!);return way;
}
/** Goes there on foot, collision and all. */
function walk(to:Position,near=.25){
  const from=node(v.position),end=node(to);if(!from||!end)return false;
  for(const [i,point] of [...route(from,end),to].entries()){
    let patience=30/v.dt;const last=i&&point===to?near:.25;
    while(away(v.position,point)>last){
      if(patience--<0)return false;
      v.yaw=toward(v.position,point);v.move=1;const next=movePlayer(v.position,0,-Math.min(1,away(v.position,point)/(WALK_SPEED*v.dt)),v.yaw,false,v.dt,place.obstacles),step=away(next,v.position);
      metres+=step;Object.assign(v.position,next);hands();live();
    }
  }
  v.move=0;return true;
}
const left=new Set(search.sites),first=search.dead.size;let counted=0,read=0;
while(left.size){
  const site=[...left].reduce((a,b)=>away(a.position,v.position)<away(b.position,v.position)?a:b);left.delete(site);const name=site.district.kana;
  v.torch=read%2===0;read++;if(!walk(site.position)){faults.push('no way to '+name);continue;}
  v.yaw=toward(v.position,site.corner);if(search.lantern(v)?.id!==name){faults.push(name+' is not offered');continue;}
  search.kindle();for(let t=0;t<1.3;t+=v.dt)live();
  if(search.lanterns.states[search.sites.indexOf(site)]!=='lit'){faults.push(name+' does not catch');continue;}
  if(!(told.flames.get(search.sites.indexOf(site))!>0))faults.push(name+' sheds no light');
  const own=beads.filter(b=>b.color===site.district.colour&&b.floor<1&&!b.collected&&districtAt(plots,b.position,b.color).index===site.index);
  if(search.reading(site.position)?.count!==own.length)faults.push(name+' counts '+search.reading(site.position)?.count+' of '+own.length);counted+=own.length;
  for(const b of own){if(!walk(b.position,1.1)){faults.push('no way to '+b.id);continue;}b.collected=true;search.took(b);live();}
  if(own.length&&search.lanterns.readings[search.sites.indexOf(site)]?.count!==0)faults.push(name+' still counts what is taken');
  if(own.some(b=>b.color!=='blue'))search.tolled(v.position);
}
for(const n of notes.filter(n=>n.floor<1)){if(!walk(n.position,1.1)){faults.push('no way to '+n.id);continue;}search.noted(n);n.collected=true;}
const inked=search.map()!.inks[0].level.reduce((n,l)=>n+(l?1:0),0),cells=place.layout.cells.length;
search.finale(v.position);v.finale=true;const altar=place.goal.altar;if(!walk({x:altar.x,z:altar.z-2},1))faults.push('no way to the altar');
for(let t=0;t<4;t+=v.dt)live();
const home=search.lanterns.states.filter(s=>s==='homeward').length;if(home!==search.sites.length)faults.push('only '+home+' flames lead home');
const u=process.cpuUsage(spent);
console.log([stage,seed,search.sites.length+' lanterns, '+search.lanterns.lit+' lit',counted+' beads counted',Math.round(metres)+' m',Math.round(steps*v.dt)+' s','sheet '+Math.round(inked/cells*100)+' %','out '+first+' → '+search.dead.size+' of '+house.lamps.length+' (at most '+Math.round(LAMP_FATE[stage].cap*100)+' %)',Math.round((u.user+u.system)/steps)+' µs a step, longest '+Math.round(slowest/100)/10+' ms',faults.length?'FAULTS: '+faults.join('; '):'ok'].join(' | '));
process.exit(faults.length?1:0);

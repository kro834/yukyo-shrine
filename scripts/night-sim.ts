/** Plays whole nights without a picture. The world is the real one: the page's own rules step it (app/world-rules.ts), and nothing in here
 * decides anything. Scripted visitors live in it who have what a player has (scripts/night-visitor.ts).
 *
 *   node --experimental-transform-types --no-warnings scripts/night-sim.ts <stage> <mode> <careful|typical|runner> <seeds…>
 *   … <stage> <mode> <finale|finale-flash> <seeds…>     both pursuers, from a blue bead to the gate
 *   … <stage> <mode> door <seeds…>                      what one shut door is worth
 *
 * Options: seconds=900 (a night at most), budget=85 (seconds of computing, then it stops and says so),
 * trail=5 (prints where everybody is every five seconds), film (prints the last twenty seconds before each capture), stops (prints every stand of 15 s and more).
 * Seeds may be written 1-8. One line per run, then the medians.
 * Long series run in pieces: log=<file> keeps every run, and the same line with `sum` in place of the seeds adds them up. */
import {appendFileSync,readFileSync} from 'node:fs';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import {doorWorth,finale,type End} from './night-finale.ts';
import {CHARACTERS,Night,raise,type Capture,type Character,type Moment,type Row} from './night-log.ts';
const MODES=['normal','hard','nightmare'],args=process.argv.slice(2),option=(name:string)=>args.find(a=>a.startsWith(name+'='))?.slice(name.length+1),flag=(name:string)=>args.includes(name);
const [stageArg='shrine',modeArg='normal',who='typical',...rest]=args.filter(a=>!a.includes('=')&&a!=='film'&&a!=='stops');
if(!Object.hasOwn(STAGES,stageArg)||!MODES.includes(modeArg)||![...CHARACTERS,'finale','finale-flash','door'].includes(who)){console.error('night-sim.ts <'+Object.keys(STAGES).join('|')+'> <'+MODES.join('|')+'> <'+CHARACTERS.join('|')+'|finale|finale-flash|door> <seeds…>');process.exit(2);}
const stage=stageArg as StageId,mode=modeArg as 'normal'|'hard'|'nightmare',adding=rest[0]==='sum',book=option('log'),seeds=(rest.length?rest:['1','2']).flatMap(s=>{const [a,b]=s.split('-').map(Number);return b?Array.from({length:b-a+1},(_,i)=>a+i):[a];}).filter(Number.isFinite);
const limit=Number(option('seconds')??900),allowed=Number(option('budget')??85)*1e6,trail=Number(option('trail')??0);
// Its own computing and not the clock on the wall: a busy machine must not cut a night short.
const spent=()=>{const u=process.cpuUsage();return u.user+u.system;},late=()=>spent()>allowed;
const key=[stage,mode,who].join(' '),num=(x:number|null|undefined,digits=0)=>x===null||x===undefined||!Number.isFinite(x)?'–':x.toFixed(digits),clock=(x:number|null)=>x===null||!Number.isFinite(x)?'–':Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
const quant=(list:readonly number[],q:number)=>{const s=[...list].sort((a,b)=>a-b);return s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:NaN;};
const keep=(seed:number,row:Row|End)=>{if(book)appendFileSync(book,JSON.stringify({key,seed,...row})+'\n');};
/** A seed that was played twice counts once, as it was played last. */
const kept=<T,>():T[]=>{const by=new Map<string,T>();for(const l of readFileSync(book!,'utf8').split('\n').filter(Boolean)){const r=JSON.parse(l);if(r.key===key)by.set(r.seed+r.kind,r);}return [...by.values()];};
const frame=(m:Moment)=>`    ${clock(m.t)}.${Math.round(m.t%1*10)} (${m.x}, ${m.z})${m.floor>1?' up':''} ${m.mood}/${m.known} · ${m.masks.map(e=>`#${e.id} ${e.mode} ${e.d} m (${e.x}, ${e.z})${e.seen?' SEEN':''}`).join(' · ')}`,film=(c:Capture)=>c.film.map(frame).join('\n');
const told=(c:Capture)=>`  caught ${clock(c.t)}${c.last?' (last night)':''} at (${c.x}, ${c.z}) by #${c.by} ${c.kind}, first seen from ${num(c.seenFrom,1)} m ${num(c.seenBefore,1)} s before · in hand: ${c.hands} · in reach: ${c.near.doors} doors, ${c.near.lanterns} lanterns, ${c.near.bridges} bridges${c.near.structures.length?', '+c.near.structures.join(', '):''}`;
function nights(visitor:Character){
 const runs:Row[]=[];
 for(const seed of seeds){
  if(late()){console.log('stopped after '+runs.length+' runs: out of computing time');break;}
  const t0=spent(),world=raise(stage,seed);world.begin(mode);const raised=(spent()-t0)/1e6,n=new Night(world,visitor);let cut=false;
  let next=0;while(n.t<limit&&!n.step()){if(trail&&n.t>=next){next+=trail;console.log(frame(n.shot())+' · '+n.visitor.doing);}if(late()){cut=true;break;}}
  const r=n.row(cut);runs.push(r);keep(seed,r);const {used}=r;
  console.log(`seed ${seed}: ${r.clear!==null?'clear '+clock(r.clear):cut?'CUT at '+clock(r.t):'not clear by '+clock(r.t)} · first bead ${clock(r.bead)}, beads ready ${clock(r.ready)} · first mask seen ${num(r.sight)} s, first contact ${num(r.first)} s · encounters ${r.encounters}, chases ${r.chases.length} (median ${num(quant(r.chases,.5))} s) · captures ${r.captures+r.last}${r.caught.length?' at '+r.caught.map(c=>clock(c.t)).join(' '):''} (${r.last} in the finale) · tolls ${r.tolls} · rooms ${r.rooms} · lanterns ${r.lanterns} · walked ${r.metres} m · flash ${used.flash} stop ${used.stop} ward ${used.ward} bell ${used.bell} mirror ${used.mirror} · structures ${r.machines}, doors shut ${r.doors}${r.beats===null?'':', beats '+r.beats} · longest silence ${num(r.longest)} s, without mask or bell ${num(r.hush)} s · ≥4 converging ${num(r.converging*100,1)} % · stands ≥15 s ${r.stops.length} · hash ${n.hash.toString(16)} · raised in ${num(raised,1)} s, rules ${num(r.ms/1000,1)} s of ${num((spent()-t0)/1e6-raised,1)} s of computing`);
  if(flag('stops'))for(const s of r.stops)console.log(`  stood ${num(s.seconds)} s from ${clock(s.t)} at (${s.x}, ${s.z})${s.floor>1?' up':''}: ${s.mood}`);
  if(flag('film'))for(const c of r.caught)console.log(told(c)+'\n'+film(c));
 }
 medians(runs,visitor);
}
function medians(runs:readonly Row[],visitor:Character){
 if(!runs.length)return;const med=(f:(n:Row)=>number)=>quant(runs.map(f),.5),sum=(f:(n:Row)=>number)=>runs.reduce((a,n)=>a+f(n),0),time=sum(n=>n.t),cleared=runs.filter(n=>n.clear!==null).length,cut=runs.filter(n=>n.cut).length,chases=runs.flatMap(n=>n.chases);
 console.log(`MEDIANS ${key}, ${runs.length} runs, ${cleared} clear${cut?', '+cut+' CUT SHORT':''}: clear ${clock(quant(runs.map(n=>n.clear??Infinity),.5))} [9–14 min] · encounters ${med(n=>n.encounters)} [2–4], chases ${med(n=>n.chases.length)} · tolls ${med(n=>n.tolls)} [2–3] · rooms ${med(n=>n.rooms)} [7–12] · lanterns ${med(n=>n.lanterns)} [3–8] · longest empty p90 ${num(quant(runs.map(n=>n.hush),.9))} s [≤ 100], silence p90 ${num(quant(runs.map(n=>n.longest),.9))} s · time in empty stretches ≥ 90 s ${num(100*sum(n=>n.empty*n.t)/time,1)} % · ≥4 converging ${num(100*sum(n=>n.converging*n.t)/time,1)} % [≤ 5] · captures ${num(600*sum(n=>n.captures)/time,2)} per 10 min [≤ ${visitor==='careful'?'.5':'1.5'}] and ${num(sum(n=>n.last)/runs.length,2)} a run in the finale, encounters ${num(600*sum(n=>n.encounters)/time,2)} per 10 min · first contact ${num(med(n=>n.first??Infinity))} s · chase length ${num(quant(chases,.5),1)} s · walked ${med(n=>n.metres)} m · tools a run ${num(sum(n=>n.used.flash+n.used.stop+n.used.ward+n.used.bell+n.used.mirror)/runs.length,1)}, structures ${num(sum(n=>n.machines)/runs.length,1)}, doors shut ${num(sum(n=>n.doors)/runs.length,1)} · stands ≥15 s ${sum(n=>n.stops.length)}`);
}
function finales(flash:boolean){
 const rows:End[]=[];
 out:for(const seed of seeds){
  if(late())break;const world=raise(stage,seed);
  for(const kind of ['hatred','wrath'] as const){
   if(late()){console.log('stopped after '+rows.length+' finales: out of computing time');break out;}
   world.begin(mode);const row=finale(world,kind,'typical',flash);rows.push(row);keep(seed,row);
   console.log(`seed ${seed} ${kind}: ${row.caught?'caught '+(row.where==='way'?'on the way':row.where==='rite'?'in the rite':'before the open gate'):row.where==='gate'?'out':'not out'} after ${num(row.t)} s · at the ring ${num(row.arrived)} s · closest ${num(row.closest,1)} m`);
  }
 }
 rates(rows);
}
function rates(rows:readonly End[]){
 const rate=(k:string)=>{const a=rows.filter(r=>r.kind===k);return 100*a.filter(r=>r.caught).length/Math.max(1,a.length);};
 for(const kind of ['hatred','wrath']){const a=rows.filter(r=>r.kind===kind),c=a.filter(r=>r.caught),at=(w:string)=>c.filter(r=>r.where===w).length;console.log(`${key} ${kind}: ${c.length} of ${a.length} caught (${num(rate(kind))} %), ${at('way')} on the way, ${at('rite')} in the rite, ${at('gate')} at the opening gate · length ${num(quant(a.map(r=>r.t),.5))} s · at the ring ${num(quant(a.filter(r=>r.arrived!==null).map(r=>r.arrived!),.5))} s · closest ${num(quant(a.map(r=>r.closest),.5),1)} m`);}
 console.log(`the two rates are ${num(Math.abs(rate('hatred')-rate('wrath')))} points apart [≤ 20]`);
}
function door(){
 const gains:number[]=[];for(const seed of seeds){if(late())break;const world=raise(stage,seed);world.begin(mode);gains.push(...doorWorth(world,late));}
 console.log(`one shut door holds a mask back by ${num(quant(gains,.5),1)} m (quarter ${num(quant(gains,.25),1)}, three quarters ${num(quant(gains,.75),1)}, ${gains.length} doors) [8–10 before the .30 s the visitor pays for slamming it]`);
}
console.log(`${stage} ${mode} ${who} · seeds ${adding?'from '+book:seeds.join(' ')}`);
if(who==='door')door();else if(adding&&book){if(who.startsWith('finale'))rates(kept<End>());else medians(kept<Row>(),who as Character);}else if(who.startsWith('finale'))finales(who==='finale-flash');else nights(who as Character);

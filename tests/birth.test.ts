import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {atOnce,BuildProgress} from '../app/build-progress.ts';
import {placeRedMagatama,raiseRedMagatama} from '../app/magatama.ts';
import {createSectorLayout,raiseSectorLayout} from '../app/sector-layout.ts';
import {RED_AREAS} from '../app/area-rules.ts';
import {RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {segmentHits} from '../app/spatial.ts';
import {STAGES,sectorConnections,type StageId} from '../app/stage-profile.ts';

type Layout=ReturnType<typeof createSectorLayout>;
const ALL=Object.keys(STAGES) as StageId[];
/** One short text for everything a plan holds, in its order, and for the height of the ground under it. */
function digest(layout:Layout,nodes=layout.walked){
  const hash=createHash('sha1'),known=new Map<object,number>();
  const eat=(v:unknown):void=>{
    if(typeof v==='function'){hash.update('f');return;}
    if(v===null||typeof v!=='object'){hash.update(typeof v+String(v)+';');return;}
    const seen=known.get(v);if(seen!==undefined){hash.update('#'+seen);return;}known.set(v,known.size);
    if(ArrayBuffer.isView(v)){hash.update(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));return;}
    if(v instanceof Map||v instanceof Set||Array.isArray(v)){hash.update('['+(Array.isArray(v)?v.length:v.size));for(const x of v)eat(x);return;}
    for(const [k,x] of Object.entries(v)){hash.update(k+'=');eat(x);}
  };
  eat(layout);const heights=new Float64Array(nodes.length);nodes.forEach((c,i)=>{heights[i]=layout.ground(c.x*4+.7,c.z*4-1.1);});eat(heights);
  return hash.digest('hex');
}
/** Work is counted in questions to maps and sets and in things put into lists: that is what a plan consists of, and unlike
 * time it is the same on every machine and on every day. */
function counted<T>(run:(taken:()=>number)=>T):T{
  let n=0;const undo:(()=>void)[]=[];
  const watch=(prototype:object,names:readonly string[])=>{for(const name of names){
    const before=Object.getOwnPropertyDescriptor(prototype,name)!,real=before.value as (...a:unknown[])=>unknown;
    Object.defineProperty(prototype,name,{...before,value(this:unknown,...a:unknown[]){n++;return real.apply(this,a);}});undo.push(()=>Object.defineProperty(prototype,name,before));
  }};
  watch(Map.prototype,['get','has','set']);watch(Set.prototype,['has','add']);watch(Array.prototype,['push']);
  try{return run(()=>{const taken=n;n=0;return taken;});}finally{for(const back of undo)back();}
}
/** A plan asks some 150,000 questions in 100 to 150 ms. The longest step, the gates between the houses, takes 10 ms of that. */
const AT_MOST=30000;
test('the plan of a house never keeps a frame waiting: many short steps, none of them long',()=>{
  for(const stage of ALL)counted(taken=>{
    const work=raiseSectorLayout(17,stage);let most=0,at=0,total=0,steps=0;
    for(;;){const {done}=work.next(),n=taken();steps++;total+=n;if(n>most){most=n;at=steps;}if(done)break;}
    assert.ok(most<AT_MOST,`${stage}: ${most} of ${total} in step ${at} of ${steps}`);assert.ok(steps>40,stage+' '+steps);
  });
});
test('two houses that grow by turns become the same as each of them alone',()=>{
  for(const [a,b] of [['shrine','outer'],['mountain','ultrareal']] as const){
    const works=[raiseSectorLayout(17,a),raiseSectorLayout(5,b)],grown:(Layout|undefined)[]=[undefined,undefined];
    while(grown.some(l=>!l))works.forEach((work,i)=>{if(!grown[i]){const step=work.next();if(step.done)grown[i]=step.value;}});
    assert.equal(digest(grown[0]!),digest(createSectorLayout(17,a)),a);assert.equal(digest(grown[1]!),digest(createSectorLayout(5,b)),b);
  }
});
test('a plan can be given up at every step and leaves nothing behind for the next one',()=>{
  const stage='outer',alone=digest(createSectorLayout(3,stage));let steps=0;for(const work=raiseSectorLayout(3,stage);!work.next().done;)steps++;
  // Seven places between the first step and the last one.
  for(let i=0;i<7;i++){const work=raiseSectorLayout(3,stage);for(let n=Math.round(i*(steps-1)/6)+1;n>0;n--)assert.equal(work.next().done,false);work.return(undefined as never);assert.equal(work.next().done,true);}
  assert.equal(digest(createSectorLayout(3,stage)),alone);
});
/** The search as one would write it down first: no stops, no list of its own. It says which kinds belong to a seed, and
 * where the stream stands afterwards; the one of the game has to agree, or every house changes. */
function plainKinds(stage:StageId,mix:<T>(input:readonly T[])=>T[]){
  const kinds:string[]=[],left=new Map<string,number>(Object.entries(STAGES[stage].counts));
  const assign=(at:number):boolean=>{
    if(at===25)return true;const stair=at===12||at===13;
    for(const kind of stair?['hall']:mix([...left.keys()].filter(k=>left.get(k)!>0))){
      if(at%5&&at!==13&&kinds[at-1]===kind||at>=5&&kinds[at-5]===kind)continue;
      kinds[at]=kind;if(!stair)left.set(kind,left.get(kind)!-1);if(assign(at+1))return true;if(!stair)left.set(kind,left.get(kind)!+1);
    }
    return false;
  };
  assert.ok(assign(0));return kinds;
}
test('a search that can stop anywhere finds the kinds of the plain one and leaves the stream where that leaves it',()=>{
  for(const stage of ALL){
    const layout=createSectorLayout(17,stage),random=seededRandom(17^STAGES[stage].salt);
    const mix=<T>(input:readonly T[])=>{const a=[...input];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
    const kinds=plainKinds(stage,mix);assert.deepEqual(layout.sectors.map(s=>s.kind),kinds,stage);
    for(const join of sectorConnections(random,STAGES[stage].links))assert.ok(layout.connections.has(join),stage+' '+join);
    // What is drawn after that: the fourth rooms, the rooms with a bead, and which theme goes into which room.
    mix(Array.from({length:25},(_,i)=>i).filter(i=>i!==13));mix(layout.plan.rooms.filter(r=>['hall','stone'].includes(kinds[r.building])));
    assert.deepEqual(layout.rooms.map(r=>r.id),mix(Array.from({length:87},(_,i)=>'expansion-'+String(i+1).padStart(2,'0'))),stage);
  }
});
/** The choice of the red beads written out plainly: places as text, walls widened anew for each kind, nothing kept in between. */
function plainBeads(cells:Layout['cells'],nodes:readonly Position[],walls:readonly Obstacle[],random:()=>number):Position[]{
  const kinds=new Map(cells.map(c=>[c.x+','+c.z,c.kind])),stands=new Map(nodes.map(p=>[p.x+','+p.z,p]));
  return RED_AREAS.map(area=>{
    const wide=walls.map(o=>({minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS}));
    const views=(p:Position,ways:readonly number[][])=>ways.filter(([dx,dz])=>{const from=stands.get((p.x+dx*4)+','+(p.z+dz*4));return !!from&&!segmentHits(wide,p.x,p.z,from.x,from.z);}).length;
    const all=nodes.filter(p=>kinds.get(p.x/4+','+p.z/4)===area&&!walls.some(o=>p.x>o.minX-.85&&p.x<o.maxX+.85&&p.z>o.minZ-.85&&p.z<o.maxZ+.85))
      .map(p=>{const straight=views(p,[[1,0],[-1,0],[0,1],[0,-1]]);return {p,straight,weight:1+straight*.2+views(p,[[1,1],[1,-1],[-1,1],[-1,-1]])*.08};});
    const open=all.filter(c=>c.straight>=2),pool=open.length>=Math.min(4,all.length)?open:all;let draw=random()*pool.reduce((sum,c)=>sum+c.weight,0);
    return (pool.find(c=>(draw-=c.weight)<0)??pool[pool.length-1]).p;
  });
}
test('red beads chosen in steps lie where the plain choice puts them, with one draw each',()=>{
  const layout=createSectorLayout(17),nodes=layout.walked.map(c=>({x:c.x*4,z:c.z*4}));
  for(const seed of [9,10,11]){
    let draws=0;const random=seededRandom(seed),counting=()=>{draws++;return random();};
    const work=raiseRedMagatama(layout.cells,nodes,layout.obstacles,counting);let steps=1;let step=work.next();for(;!step.done;step=work.next())steps++;
    assert.deepEqual(step.value.map(b=>b.position),plainBeads(layout.cells,nodes,layout.obstacles,seededRandom(seed)));assert.equal(draws,RED_AREAS.length);assert.ok(steps>RED_AREAS.length);
    assert.deepEqual(step.value,placeRedMagatama(layout.cells,nodes,layout.obstacles,seededRandom(seed)));
  }
});
test('all at once gives what the last step gives',()=>{assert.equal(atOnce((function*(){yield 1;yield 2;return 'done';})()),'done');});
test('the bar creeps on when a house takes more steps than others, and stays below the next part',()=>{
  const progress=new BuildProgress();let last=progress.share;
  for(let i=0;i<60000;i++){progress.step(undefined);const {share}=progress;assert.ok(share>=last);if(i%2000===1999){assert.ok(share>last,'stands still at '+i);}last=share;}
  const next=new BuildProgress();next.step('batch');assert.ok(last<=next.share);
  // A name that comes too late, or that nobody knows, is only one more step.
  next.step('start');assert.equal(next.part,'batch');next.step('nobody');assert.equal(next.part,'batch');
});

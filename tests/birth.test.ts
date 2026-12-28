import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {atOnce,BuildProgress} from '../app/build-progress.ts';
import {placeRedMagatama,raiseRedMagatama} from '../app/magatama.ts';
import {createSectorLayout,raiseSectorLayout} from '../app/sector-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';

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
test('red beads lie where they lay before they were chosen in steps, with one draw each',()=>{
  const layout=createSectorLayout(17),nodes=layout.walked.map(c=>({x:c.x*4,z:c.z*4}));let draws=0;const random=seededRandom(9),counting=()=>{draws++;return random();};
  const work=raiseRedMagatama(layout.cells,nodes,layout.obstacles,counting);let steps=1;let step=work.next();for(;!step.done;step=work.next())steps++;
  assert.deepEqual(step.value,placeRedMagatama(layout.cells,nodes,layout.obstacles,seededRandom(9)));assert.equal(draws,step.value.length);assert.ok(steps>step.value.length);
});
test('all at once gives what the last step gives',()=>{assert.equal(atOnce((function*(){yield 1;yield 2;return 'done';})()),'done');});
test('the bar creeps on when a house takes more steps than others, and stays below the next part',()=>{
  const progress=new BuildProgress();let last=progress.share;
  for(let i=0;i<60000;i++){progress.step(undefined);const {share}=progress;assert.ok(share>=last);if(i%2000===1999){assert.ok(share>last,'stands still at '+i);}last=share;}
  const next=new BuildProgress();next.step('batch');assert.ok(last<=next.share);
  // A name that comes too late, or that nobody knows, is only one more step.
  next.step('start');assert.equal(next.part,'batch');next.step('nobody');assert.equal(next.part,'batch');
});

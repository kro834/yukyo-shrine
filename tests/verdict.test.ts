import test from 'node:test';
import assert from 'node:assert/strict';
import {nextRankPlan,nextStep} from '../app/verdict.ts';
import {applyClear,RANK_FLOORS,sanitizeRecords,scoreRun,type RunSummary} from '../app/records.ts';
import {seededRandom} from '../app/seeded-random.ts';
const run=(patch:Partial<RunSummary>):RunSummary=>({stage:'shrine',mode:'normal',elapsed:540,deaths:0,escapes:3,notes:3,notesTotal:3,...patch});
const step=(patch:Partial<RunSummary>,roads:readonly ('blue'|'red'|'gold')[]=[])=>nextStep(run(patch),scoreRun(run(patch)),roads);
test('the sentence names the fewest changes that reach the next rank',()=>{
 assert.equal(step({escapes:1,notes:1}),'Sまであと550点 — 手記をあと二つ');
 assert.equal(step({escapes:1,notes:2}),'Sまであと250点 — 手記をあと一つ');
 assert.equal(step({escapes:0,notes:3}),'Sまであと100点 — 鐘をあと一度凌ぐ');
 assert.equal(step({elapsed:700,deaths:1,escapes:3}),'Sまであと1472点 — 囚われずに');
 assert.equal(step({elapsed:1100,escapes:4}),'Sまであと611点 — 六分早く');
 const slow=run({elapsed:1100,escapes:4});assert.equal(nextRankPlan(slow,scoreRun(slow))!.run.elapsed,1100-6*60,'the minutes it names are the minutes it counts');
 assert.equal(step({deaths:5,escapes:7}),'Bまであと50点 — 囚われるのは四度まで');
 assert.equal(step({elapsed:1200,escapes:0,hunts:5}),'Sまであと683点 — 六分早く');
});
test('one kind of change is preferred to two, and two are named when one cannot do it',()=>{
 const r=run({elapsed:1200,escapes:0,notes:0}),plan=nextRankPlan(r,scoreRun(r))!;assert.equal(plan.rank,'A');assert.equal(plan.words.length,1);
 const hard=run({elapsed:1200,escapes:0,notes:3}),two=nextRankPlan(hard,scoreRun(hard))!;assert.equal(two.rank,'S');assert.equal(two.words.length,2);assert.match(nextStep(hard,scoreRun(hard),[]),/ — .+、.+/);
});
test('500 random nights: the promised change really earns the next rank, and one unit less would not',()=>{
 const random=seededRandom(4711),pick=<T,>(list:readonly T[])=>list[Math.floor(random()*list.length)];
 for(let i=0;i<500;i++){
  const r=run({mode:pick(['normal','hard','nightmare'] as const),elapsed:300+random()*3000,deaths:Math.floor(random()*7),escapes:Math.floor(random()*10),notes:Math.floor(random()*4),hunts:pick([undefined,0,1,2,5,7]),clearPhase:pick([undefined,0,1,2] as const),noPact:pick([undefined,true,false]),surplus:pick([undefined,{blue:1,red:0}]),omen:pick([undefined,{ids:['newmoon' as const],multiplier:1.1}])});
  const result=scoreRun(r),plan=nextRankPlan(r,result),text=nextStep(r,result,[]);
  if(result.rank==='S'){assert.equal(plan,null);assert.match(text,/^Sに届いた/);continue;}
  const goal=RANK_FLOORS[RANK_FLOORS.findIndex(([rank])=>rank===result.rank)-1],after=scoreRun(plan!.run);
  assert.ok(plan!.words.length>0,text);assert.ok(after.score>=goal[1],`${text}: ${after.score}`);assert.ok(text.startsWith(goal[0]+'まであと'+(goal[1]-result.score)+'点 — '),text);assert.ok(plan!.words.every(w=>text.includes(w)));
  if(plan!.words.length===1){const p=plan!.run,less={...p,...p.notes!==r.notes?{notes:p.notes-1}:p.deaths!==r.deaths?{deaths:p.deaths+1}:p.hunts!==r.hunts?{hunts:p.hunts!-1}:{elapsed:r.elapsed-p.elapsed<=180?r.elapsed:p.elapsed+180}};assert.ok(scoreRun(less).score<goal[1],text+' is not the least');}
 }
});
test('at S an untried road comes first, then the next mode, then another place',()=>{
 assert.equal(step({}),'Sに届いた — 次は青六つの道で');assert.equal(step({road:'blue'}),'Sに届いた — 次は赤二つの道で');assert.equal(step({road:'red'},['blue']),'Sに届いた — 次は金一つの道で');
 const all=['blue','red','gold'] as const;assert.equal(step({},all),'Sに届いた — 次はハードの夜へ');assert.equal(step({mode:'hard'},all),'Sに届いた — 次は悪夢の夜へ');assert.equal(step({mode:'nightmare'},all),'Sに届いた — 次は、ほかの場所へ');
 assert.equal(step({mode:'gallery'}),'次は、影のいる夜へ');
});
test('a night without a pact adds one line after all others; without the new fields nothing moves',()=>{
 const full=run({hunts:2,clearPhase:0,surplus:{blue:1,red:0}}),plain=scoreRun(full),bare=scoreRun({...full,noPact:true,road:'red'});
 assert.deepEqual(bare.lines.slice(0,-1),plain.lines);assert.deepEqual(bare.lines.at(-1),{label:'無契',detail:'契りなし',points:500});assert.equal(bare.score,plain.score+500);
 for(const patch of [{noPact:false},{road:'gold' as const},{replay:true},{noPact:undefined}])assert.deepEqual(scoreRun({...full,...patch}),plain);
 assert.deepEqual(scoreRun(run({mode:'gallery',noPact:true})).lines,[]);
});
test('a replayed night leaves the records untouched',()=>{
 const first=run({elapsed:900}),kept=applyClear(sanitizeRecords(null),first,scoreRun(first)).records,again=run({replay:true}),r=applyClear(kept,again,scoreRun(again));
 assert.equal(r.records,kept);assert.deepEqual([r.newTime,r.newScore,r.first],[false,false,false]);assert.equal(applyClear(kept,run({}),scoreRun(run({}))).newTime,true);
});

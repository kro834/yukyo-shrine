import test from 'node:test';
import assert from 'node:assert/strict';
import {movePlayer,RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {combineObstacles,pointHits,segmentHits} from '../app/spatial.ts';
import {STAGE_ORDER,type StageId} from '../app/stage-profile.ts';
import {createStructureRuntime,KINDS,planStructures} from '../app/structures/index.ts';
import {APART,FEWEST,LONGEST_RUN} from '../app/structures/place.ts';
import {DIR,floorAt,openMouths,SIZE,spin,stand} from '../app/structures/plan.ts';
import {assemble,cellCode} from '../app/structures/shell.ts';
import type {Kind,Placed,Plan,RuleContext,StructurePlan} from '../app/structures/types.ts';
import {enclose,prove,town} from './structure-proof.ts';

const BUDGET=36000;
const quiet:RuleContext={random:()=>.5,hear(){},strike:()=>true,rest(){},power(){},cue(){},say(){},masksNear:()=>0,phase:()=>0};
const each=(visit:(kind:Kind,plan:Plan,name:string)=>void)=>{for(const k of KINDS)k.plans.forEach((p,n)=>visit(k,p,k.id+' '+n));};
/** One structure on an open floor, with nothing but its own collision and a lane before each mouth. */
function alone(kind:Kind,plan:Plan,turn:number){
  const p=stand(kind,plan,{stage:'shrine',x:10,z:-20,turn}),shell=assemble([p],{stage:'shrine',seed:1}),nodes=new Map<number,Position>();
  const put=(x:number,z:number)=>nodes.set(cellCode(x,z),{x:x*SIZE,z:z*SIZE});
  for(const c of p.cells)if(c.floor)put(c.x,c.z);for(const m of p.mouths)put(...m.lane);
  return {p,shell,nodes};
}
const states=(p:Placed)=>p.plan.gates.length?p.plan.gates.map(g=>g.map(p.box)):[[]];
/** Shortest way from node to node, as the masks walk it. */
function way(nodes:ReadonlyMap<number,Position>,obstacles:Obstacle[],from:number,to:number):Position[]|null{
  const before=new Map([[from,-1]]),queue=[from];
  for(const n of queue){if(n===to){const out:Position[]=[];for(let k=n;k!==-1;k=before.get(k)!)out.unshift(nodes.get(k)!);return out;}
    const a=nodes.get(n)!;for(const step of [128,1,-128,-1]){const b=nodes.get(n+step);if(b&&!before.has(n+step)&&!segmentHits(obstacles,a.x,a.z,b.x,b.z)){before.set(n+step,n);queue.push(n+step);}}}
  return null;
}
const steer=(p:Position,to:Position,sprint:boolean,obstacles:Obstacle[])=>{const l=Math.hypot(to.x-p.x,to.z-p.z)||1;return movePlayer(p,(to.x-p.x)/l,(to.z-p.z)/l,0,sprint,1/60,obstacles);};

test('a turn laid out and back again is the same place',()=>{
  each((kind,plan,name)=>{for(const turn of plan.turns){
    const p=stand(kind,plan,{stage:'shrine',x:5,z:-7,turn}),q=p.local(...Object.values(p.point(1.25,-2.5)) as [number,number]);
    assert.ok(Math.abs(q.x-1.25)<1e-9&&Math.abs(q.z+2.5)<1e-9,name+' '+turn);
    for(const c of p.cells){const at=p.point((c.i-(Math.max(...plan.rows.map(r=>r.length))-1)/2)*SIZE,(c.j-(plan.rows.length-1)/2)*SIZE);assert.ok(Math.abs(at.x-c.x*SIZE)+Math.abs(at.z-c.z*SIZE)<1e-9,name+' cell');}
  }});
});

test('in every state every mouth is joined with every other, except through gates and down a drop; a body walks it in 60 s',()=>{
  each((kind,plan,name)=>{
    if(kind.id==='grand')return;
    for(const turn of [plan.turns[0],plan.turns.at(-1)!]){
      const {p,shell,nodes}=alone(kind,plan,turn),lanes=p.mouths.map(m=>cellCode(...m.lane)),joinedIn=new Set<string>();
      for(const [k,at] of nodes)assert.ok(!pointHits(shell.boxes as Obstacle[],at.x,at.z,RADIUS),`${name}: node ${k} is blocked`);
      states(p).forEach((gates,s)=>{
        const obstacles=[...shell.boxes,...gates];
        for(const a of lanes)for(const b of lanes)if(a!==b){
          const route=way(nodes,obstacles,a,b);
          if(!route){assert.ok(gates.length||plan.drop,`${name} state ${s}: no way`);continue;}
          joinedIn.add(a+' '+b);let at=route[0],t=0;
          for(const goal of route.slice(1))while(Math.hypot(goal.x-at.x,goal.z-at.z)>.4){at=steer(at,goal,true,obstacles);t+=1/60;assert.ok(t<60,`${name} state ${s} turn ${turn}: stuck at ${JSON.stringify(p.local(at.x,at.z))}`);}
        }
      });
      if(!plan.drop&&plan.gates.length<2)assert.equal(joinedIn.size,lanes.length*(lanes.length-1),name+': some pair is never joined');
    }
  });
});

test('pushed away from any node in sixteen directions a body finds back',()=>{
  each((kind,plan,name)=>{
    const {p,shell,nodes}=alone(kind,plan,plan.turns.at(-1)!);
    for(const gates of states(p)){const obstacles=[...shell.boxes,...gates];for(const at of nodes.values())for(let d=0;d<16;d++){
      let q={...at};for(let n=0;n<20;n++)q=movePlayer(q,Math.sin(d*Math.PI/8),Math.cos(d*Math.PI/8),0,false,1/60,obstacles);
      for(let n=0;n<60&&Math.hypot(at.x-q.x,at.z-q.z)>.1;n++)q=steer(q,at,false,obstacles);
      assert.ok(Math.hypot(at.x-q.x,at.z-q.z)<.12,`${name}: caught at ${JSON.stringify(p.local(q.x,q.z))}`);
    }}
  });
});

test('whoever a gate closes on is out of it in .7 s, and stands where he can stand',()=>{
  each((kind,plan,name)=>{
    if(!plan.gates.length)return;const {p,shell}=alone(kind,plan,plan.turns[0]);
    plan.gates.forEach((gates,s)=>{
      // The runtime itself is asked, with a rule that says nothing but its state.
      const run=createStructureRuntime(shell,quiet);Object.assign(run,{});const list=gates.map(p.box),held={...shell,placed:[{...p,plan:{...plan,gates:[gates],crawl:[]}}]} as StructurePlan,still=createStructureRuntime(held,quiet);
      void run;
      for(const g of list)for(let x=g.minX-RADIUS+.01;x<g.maxX+RADIUS;x+=.13)for(let z=g.minZ-RADIUS+.01;z<g.maxZ+RADIUS;z+=.13){
        if(pointHits(shell.boxes as Obstacle[],x,z,RADIUS))continue;
        let at:Position={x,z},t=0;for(let next=still.evict(at,1/60);next;next=still.evict(at,1/60)){at=next;t+=1/60;assert.ok(t<=.7,`${name} state ${s}: held at ${JSON.stringify(p.local(x,z))}`);}
        assert.ok(!pointHits(shell.boxes as Obstacle[],at.x,at.z,RADIUS),`${name} state ${s}: pushed into a wall`);
      }
    });
  });
});

test('mouths without a lane are closed and leave no dead end behind',()=>{
  each((kind,plan,name)=>{
    if(plan.need<2||plan.mouths.length<=plan.need)return;
    for(let skip=0;skip<plan.mouths.length;skip++){
      const p=stand(kind,plan,{stage:'shrine',x:0,z:0,turn:plan.turns[0],met:plan.mouths.flatMap((_,mouth)=>mouth===skip?[]:[{mouth,stub:1}])}),shell=assemble([p],{stage:'shrine',seed:1}),[i,j]=plan.mouths[skip];
      assert.ok(!openMouths(p).includes(plan.mouths[skip]),name);
      const [wx,wz]=spin(i,j,p.turn),[ax,az]=spin(DIR[plan.mouths[skip][2]][0],DIR[plan.mouths[skip][2]][1],p.turn);
      assert.ok(!floorAt(p,i,j)||!shell.joined(wx,wz,wx+ax,wz+az),name+' mouth '+skip);
      assert.equal(shell.cells.length,p.cells.filter(c=>c.floor).length+p.mouths.length,name+': stepping cells are floor too');
    }
  });
});

const houses=town(),request=(seed:number,stage:StageId='shrine')=>({stage,seed,salt:0,...houses,rooms:[],avoid:()=>false,spawn:{x:0,z:14},budget:BUDGET}) as unknown as Parameters<typeof planStructures>[0];
const shape=(p:StructurePlan)=>p.placed.map(q=>[q.kind,q.x,q.z,q.turn,q.kind==='court'?0:q.plan.rows.length,q.mouths.length].join());

test('the same seed lays the same structures, another one others',()=>{
  const a=planStructures(request(7)),b=planStructures(request(7));assert.deepEqual(shape(a),shape(b));assert.deepEqual(a.cells,b.cells);assert.deepEqual(a.boxes,b.boxes);
  assert.notDeepEqual(shape(a),shape(planStructures(request(8))));
});

test('switching one kind off moves no draw of another: nothing changes before it, and nothing at all where it did not stand',()=>{
  for(const seed of [1,2,3,4])for(const stage of ['shrine','mountain','outer'] as const){
    const all=planStructures(request(seed,stage));
    for(const k of KINDS){
      const without=planStructures(request(seed,stage),KINDS.map(o=>o===k?{...o,max:0}:o)),first=all.placed.findIndex(p=>p.kind===k.id);
      assert.ok(without.placed.every(p=>p.kind!==k.id));
      if(first<0)continue;assert.deepEqual(shape(without).slice(0,first),shape(all).slice(0,first),`${stage} ${seed} without ${k.id}`);
    }
  }
});

test('whole plans in a town of straight lanes: joined, apart, within the budget, one bell',()=>{
  const before={grid:houses.grid,obstacles:enclose(houses.grid)};
  for(const stage of STAGE_ORDER)for(let seed=1;seed<=3;seed++){
    const plan=planStructures(request(seed,stage)),grid=new Map<string,{x:number;z:number}>(houses.grid);for(const c of plan.cells){assert.ok(!grid.has(c.x+','+c.z),'floor on floor');grid.set(c.x+','+c.z,c);}
    promise(plan,stage+' '+seed);
    assert.deepEqual(prove(plan,before,{grid,obstacles:combineObstacles(enclose(grid,plan),[...plan.boxes])},cellCode(0,3)),[],stage+' '+seed);
  }
});
/** What holds for any plan, whoever drew the corridors. */
function promise(plan:StructurePlan,where:string){
  assert.ok(plan.placed.length>=5&&plan.placed.length<=9,`${where}: ${plan.placed.length} structures`);assert.ok(plan.tris<=BUDGET,`${where}: ${plan.tris} triangles`);
  assert.equal(plan.placed.filter(p=>p.kind==='shoro').length,1,where+': one bell');
  plan.placed.forEach((p,i)=>{assert.equal(p.index,i);for(const o of plan.placed.slice(i+1))assert.ok(Math.hypot(p.centre.x-o.centre.x,p.centre.z-o.centre.z)>=APART*SIZE-1e-6,`${where}: ${p.name} beside ${o.name}`);});
  for(const p of plan.placed)if(p.plan.gain&&p.mouths.length>1)assert.ok(p.way>=0);
  for(const p of plan.placed)for(const m of p.mouths)assert.ok(m.stub.length<=3&&plan.joined(...(m.stub.at(-1)??m.cell),...m.lane),`${where}: ${p.name} is not joined with its lane`);
}

// Whole worlds, as soon as the layout itself brings structures along: until then there is nothing to ask.
type Layout=ReturnType<typeof createSectorLayout>&{structures?:StructurePlan};
const sample=(createSectorLayout as (seed:number,stage?:StageId)=>Layout)(1,'shrine').structures;
test('nine stages, twenty nights: every way kept, every node reached',{skip:!sample&&'the layout has no structures yet'},()=>{
  const counts:number[]=[];
  for(const stage of STAGE_ORDER)for(let seed=1;seed<=20;seed++){
    const layout=createSectorLayout(seed,stage) as Layout,plan=layout.structures!,own=new Set(plan.cells.map(c=>c.x+','+c.z)),bare=new Map([...layout.grid].filter(([k])=>!own.has(k)));
    promise(plan,stage+' '+seed);counts.push(plan.placed.length);
    // Without them: their floor gone, and a wall across every opening they made.
    const walls=[...layout.obstacles.filter(o=>!plan.boxes.includes(o)),...enclose(bare)];
    assert.deepEqual(prove(plan,{grid:bare,obstacles:walls},{grid:layout.grid,obstacles:layout.obstacles},cellCode(0,3)),[],stage+' '+seed);
  }
  assert.ok(counts.filter(n=>n<FEWEST).length<=counts.length*.05,'too many poor worlds');
});

test('a mouth never opens at the end of a long straight way',()=>{
  // The town has nothing but long lanes: whatever joins one from the side is fine, whatever prolongs one is not.
  for(let seed=1;seed<=6;seed++)for(const p of planStructures(request(seed)).placed)for(const m of p.mouths){
    const [dx,dz]=DIR[m.to];let n=0;while(houses.grid.has((m.lane[0]+dx*n)+','+(m.lane[1]+dz*n)))n++;
    let inside=0;const floor=new Set(p.cells.filter(c=>c.floor).map(c=>c.x+','+c.z));while(floor.has((m.cell[0]-dx*inside)+','+(m.cell[1]-dz*inside)))inside++;
    assert.ok(n+inside+m.stub.length<=LONGEST_RUN||p.kind==='court'||n===1,`${p.name}: ${n+inside} cells in one line`);
  }
});

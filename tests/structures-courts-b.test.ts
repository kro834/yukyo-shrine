import assert from 'node:assert/strict';
import test from 'node:test';
import {createBuildKit} from '../app/build-kit.ts';
import {movePlayer,RADIUS,WALK_SPEED,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {ALL} from '../app/static-batch.ts';
import {rayHits,segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {LowPassage} from '../app/structures/crouch.ts';
import {createStructureLift,planLift} from '../app/structures/lift.ts';
import {stand} from '../app/structures/plan.ts';
import {assemble} from '../app/structures/shell.ts';
import {StructureRuntime} from '../app/structures/runtime.ts';
import hanging from '../app/structures/kinds/court-hanging.ts';
import pines from '../app/structures/kinds/court-pines.ts';
import grand,{baysOf,wallBeside} from '../app/structures/kinds/grand.ts';
import type {Court} from '../app/structures/kinds/court.ts';
import type {Kind,Placed,Plan,RuleContext,Skin} from '../app/structures/types.ts';

const courts:readonly [Court,StageId][]=[[hanging,'parallel'],[pines,'error']];
const asKind=(c:Court)=>({id:'court' as const,name:()=>c.name,top:c.top,tris:c.tris,movers:c.movers,rule:c.rule});
/** Where the placer puts a court: its north-west cell on (−2,−2). */
const court=(c:Court,stage:StageId,plan:Plan=c.plan)=>stand(asKind(c),plan,{stage,x:-2,z:-2,turn:0});
const room=(stage:StageId='shrine',turn=0)=>stand(grand,grand.plans[0],{stage,x:5,z:3,turn});
const GRAND_STAGES:readonly StageId[]=['shrine','abyss','orchestra','parallel','error','outer','ultrareal'];

/** One step of so many metres, as the game makes it: sliding along whatever stands in the way. */
const slide=(at:Position,dx:number,dz:number,boxes:readonly Obstacle[]):Position=>{const l=Math.hypot(dx,dz);return l<1e-9?at:movePlayer(at,dx/l,dz/l,0,false,l/WALK_SPEED,[...boxes]);};
/** Counts what a builder hands over, box by box, and what lies between two of its yields. */
function raise(build:Kind['build'],p:Placed,stage:StageId,mobile:boolean){
  const kit=createBuildKit({stage,seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile,obstacles:[],site:{} as never}),{batch}=kit,box=batch.box.bind(batch),geometry=batch.geometry.bind(batch);
  let total=0,since=0,most=0,crown=0,wide=0,print='';
  const note=(n:number,x:number,y:number,z:number,...sides:number[])=>{total+=n;since+=n;if(y>4.5)crown+=n;wide=Math.max(wide,...sides);print+=[n,x,y,z,...sides].map(v=>v.toFixed(3)).join()+';';};
  batch.box=((...a:Parameters<typeof box>)=>{const f=a[8]??ALL;let n=0;for(let b=0;b<6;b++)if(f&1<<b)n+=2;note(n,a[1],a[2],a[3],a[4],a[5],a[6]);return box(...a);}) as typeof batch.box;
  batch.geometry=((...a:Parameters<typeof geometry>)=>{const g=a[1];g.computeBoundingBox();const b=g.boundingBox!;note((g.index?.count??g.getAttribute('position').count)/3,(b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,(b.min.z+b.max.z)/2,b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z);return geometry(...a);}) as typeof batch.geometry;
  const skin:Skin={stage,fine:!mobile,random:seededRandom(77)};
  for(const _ of build(kit,p,skin)){most=Math.max(most,since);since=0;}
  return {total,most:Math.max(most,since),crown,wide,print};
}
/** Can a body walk from node to node in a straight line, and how many nodes does it reach from the first? */
function reached(p:Placed,extra:readonly Obstacle[]=[]){
  const plan=assemble([p],{stage:'shrine',seed:1}),boxes=[...plan.boxes,...extra],floor=p.cells.filter(c=>c.floor),met=new Set([floor[0]]),queue=[floor[0]];
  const inHouse=p.kind==='grand';
  for(const a of queue)for(const b of floor){
    if(met.has(b)||Math.abs(a.x-b.x)+Math.abs(a.z-b.z)!==1||!inHouse&&!plan.joined(a.x,a.z,b.x,b.z)||segmentHits(boxes,a.x*4,a.z*4,b.x*4,b.z*4))continue;
    // A body has a width, and walks in steps.
    let at={x:a.x*4,z:a.z*4};for(let n=0;n<80;n++){const dx=b.x*4-at.x,dz=b.z*4-at.z,l=Math.hypot(dx,dz);if(l<.05)break;at=slide(at,dx/l*Math.min(l,.1),dz/l*Math.min(l,.1),boxes);}
    if(Math.hypot(at.x-b.x*4,at.z-b.z*4)<.1){met.add(b);queue.push(b);}
  }
  return {met:met.size,floor:floor.length};
}
type Log={power:Map<string,number>;cues:string[]};
const context=():RuleContext&Log=>{const power=new Map<string,number>(),cues:string[]=[];return {power:((lamp:string,cd:number)=>{power.set(lamp,cd);}) as never,cues,random:()=>.5,hear(){},strike:()=>false,rest(){},cue:(name:string)=>{cues.push(name);},say(){},masksNear:()=>0,phase:()=>0,
  ...{lamps:power}} as never;};
const lampsOf=(ctx:RuleContext)=>(ctx as unknown as {lamps:Map<string,number>}).lamps;
const IDENTITY=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],pose=(rule:{pose?:(g:string,o:Float32Array)=>void},group:string)=>{const m=new Float32Array(IDENTITY);rule.pose!(group,m);return m;},drawn=(m:Float32Array)=>Math.abs(m[5])>.01;

test('both courts lead from the hall to the lane behind them, in the deep court and in the shallow one',()=>{
  for(const [c,stage] of courts)for(const plan of c.plans!){
    const p=court(c,stage,plan),{met,floor}=reached(p,p.plan.gates.flat().map(p.box));
    assert.equal(met,floor,c.name+' '+plan.rows.length);assert.ok(p.mouths.length>=plan.need);
    for(const c of p.cells)assert.ok(c.x>=-2&&c.x<=2&&c.z>=-2&&c.z<=2);
    assert.deepEqual([Math.min(...p.mouths.map(m=>m.lane[1])),Math.max(...p.mouths.map(m=>m.lane[1]))],[-3,plan.rows.length-2]);
  }
  assert.equal(court(hanging,'parallel',hanging.plans![0]).cells.length,25);
});

test('the bridge of 遠見の橋 narrows without ever holding a body, and only its far end is tight',()=>{
  const p=court(pines,'error',pines.plans![0]),boxes=[...assemble([p],{stage:'error',seed:1}).boxes],width=(z:number)=>{let at=({x:0,z} as Position),l=at.x,r=at.x;for(let n=0;n<160;n++){l=slide({x:l,z},-.01,0,boxes).x;r=slide({x:r,z},.01,0,boxes).x;}return r-l+2*RADIUS;};
  const widths=[5,1,-3,-7,-9.5].map(width);for(let n=1;n<widths.length;n++)assert.ok(widths[n]<widths[n-1],widths.join());
  assert.ok(widths[0]>2.6&&widths[0]<=3,String(widths[0]));assert.ok(widths[4]>=1.45&&widths[4]<=1.65,String(widths[4]));
  // Rails never stop an eye; they sink with everything else.
  for(const b of pines.plan.boxes)assert.ok(b.maxY!<=1.05&&b.maxY!>=.5);
  for(let n=0;n<16;n++){const a=n/16*Math.PI*2;let at={x:0,z:-4};for(let k=0;k<200;k++)at=slide(at,Math.cos(a)*.08,Math.sin(a)*.08,boxes);assert.ok(Math.abs(at.x)<1.5||at.z>5.5||at.z<-9.5,JSON.stringify(at));}
});

test('each bell plants one pine beside the bridge and moves nothing else',()=>{
  const ctx=context(),p=court(pines,'error'),rule=pines.rule!(p,ctx),groups=[...new Set(pines.movers!(p,{stage:'error',fine:true,random:()=>0}).map(m=>m.group))].filter(g=>g!=='curtain');
  assert.equal(groups.length,3);const shown=()=>groups.map(g=>drawn(pose(rule,g)));
  assert.deepEqual(shown(),[false,false,false]);rule.toll!(1);assert.deepEqual(shown(),[true,false,false]);rule.toll!(3);assert.deepEqual(shown(),[true,true,true]);
  assert.equal(rule.state(),0);rule.reset!();assert.deepEqual(shown(),[false,false,false]);
});

test('the cord puts the hanging house out and lights it again',()=>{
  const ctx=context(),p=court(hanging,'parallel'),rule=hanging.rule!(p,ctx),lamps=lampsOf(ctx),cord=p.point(1.3,.6+2);rule.step!(.1,cord,0);
  assert.equal(rule.prompt!(cord,0),'紐を引く');assert.equal(rule.prompt!(cord,4.8),'');assert.equal(rule.prompt!({x:cord.x+3,z:cord.z},0),'');
  assert.equal(lamps.get('hang-low'),6);assert.equal(lamps.get('hang-last'),0);
  assert.ok(rule.use!(cord,0));assert.deepEqual([...lamps].filter(([,cd])=>cd>0),[],'the whole court is dark');
  assert.equal(rule.use!(cord,0),false,'one pull at a time');rule.step!(.5,cord,0);assert.ok(rule.use!(cord,0));assert.equal(lamps.get('hang-low'),6);
  assert.deepEqual((ctx as unknown as Log).cues,['cord','cord']);
  // The third bell lets the lamp down: the same cord, another lamp.
  rule.toll!(3);assert.equal(lamps.get('hang-low'),0);assert.equal(lamps.get('hang-last'),5);rule.step!(.5,cord,0);assert.ok(rule.use!(cord,0));assert.equal(lamps.get('hang-last'),0);
  rule.reset!();assert.deepEqual([lamps.get('hang-low'),lamps.get('hang-last'),rule.state()],[6,0,0]);
});

test('the cord reaches every lamp the court brought along, at the strength it was built with',()=>{
  const p=court(hanging,'parallel'),kit=createBuildKit({stage:'parallel',seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile:false,obstacles:[],site:{} as never}),built:number[]=[],named=new Map<string,number>(),fixture=kit.fixture;
  kit.fixture=((...a:Parameters<typeof fixture>)=>{built.push(a[6]??0);return fixture(...a);}) as typeof fixture;(kit as unknown as {lampName:(n:string)=>void}).lampName=n=>{named.set(n,built.at(-1)!);built[built.length-1]=-1;};
  for(const _ of hanging.build(kit,p,{stage:'parallel',fine:true,random:seededRandom(77)}));
  assert.ok(built.length>=6);assert.deepEqual(built.filter(cd=>cd>=0),[],'no lamp without a name');
  const ctx=context(),rule=hanging.rule!(p,ctx);rule.reset!();for(const [name,cd] of lampsOf(ctx))assert.equal(cd,Math.max(0,named.get(name)!),name);assert.deepEqual([...lampsOf(ctx).keys()].sort(),[...named.keys()].sort());
});

test('every lamp the cord and the bells turn burns on the wall with the candela the rule asked for',()=>{
  // The way of the game: run-structures.ts turns candela into a share of what the lamp was built with, view/lamps.ts turns the share back. A lamp
  // built with nothing came out of that dark for ever: the third bell left the whole court without its lamp.
  const p=court(hanging,'parallel'),kit=createBuildKit({stage:'parallel',seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile:false,obstacles:[],site:{} as never});
  for(const _ of hanging.build(kit,p,{stage:'parallel',fine:true,random:seededRandom(77)}));
  const hung=kit.lamps(),field=hung.map(l=>Math.max(0,l.power)),ctx=context(),shares={...ctx,power:(name:string,cd:number)=>{for(const id of kit.named.get(name)!)field[id]=Math.max(0,hung[id].power*(cd/(hung[id].power||1)));}} as never,rule=hanging.rule!(p,shares),of=(name:string)=>field[kit.named.get(name)![0]],cord=p.point(1.3,.6+2);
  assert.deepEqual([of('hang-last'),of('hang-low')],[0,6],'as the title shows it, before any rule has spoken');
  // A lamp built with less than nothing must stay in the light map: handed over to the one real light it would be left out here and burn with nothing there.
  assert.ok(hung.every(l=>l.power>0||!l.shadowPosition));assert.equal(hung[kit.named.get('hang-last')![0]].power,-5);
  rule.step!(.1,cord,0);assert.deepEqual([of('hang-last'),of('hang-low')],[0,6]);rule.toll!(3);assert.deepEqual([of('hang-last'),of('hang-low'),of('hang-room')],[5,0,0]);
  rule.step!(.5,cord,0);rule.use!(cord,0);assert.ok(field.every(cd=>cd===0));rule.reset!();assert.deepEqual([of('hang-last'),of('hang-low')],[0,6]);
});

test('nothing is ever shown as its mirror image: movers are drawn from outside only',()=>{
  for(const [p,k] of [...courts.map(([c,s])=>[court(c,s),c] as const),[room(),grand] as const])for(let tolls=0;tolls<4;tolls++){
    const rule=k.rule!(p,context());for(let n=1;n<=tolls;n++)rule.toll!(n as 1|2|3);
    for(const g of new Set(k.movers!(p,{stage:'shrine',fine:true,random:()=>0}).map(m=>m.group))){const m=pose(rule,g),det=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5]);assert.ok(det>0,`${k.rule===grand.rule?'grand':''} ${g} after bell ${tolls}`);}
  }
});

test('the curtain shuts the eyes out until somebody is close to it, and never a body',()=>{
  for(const plan of pines.plans!){
    const p=court(pines,'error',plan);let mask=false;const ctx={...context(),masksNear:()=>mask?1:0},run=new StructureRuntime(assemble([p],{stage:'error',seed:3}),ctx,[asKind(pines)]),[cloth]=run.sightDoors,at=(z:number)=>({x:0,z});
    assert.equal(run.sightDoors.length,1);assert.deepEqual({...cloth.spec},{x:0,z:-10,alongX:true});assert.equal(cloth.progress,0);
    const look=(z:number)=>{run.step(1/60,at(z),0);return cloth.progress;};
    assert.equal(look(-6.2),0);assert.equal(look(-6.6),1);assert.equal(look(-13.4),1);assert.equal(look(-13.8),0);mask=true;assert.equal(look(5),1);mask=false;assert.equal(look(5),0);assert.equal(run.gates('masks').length,0);
  }
});

test('the curtain is raised before whoever comes, away from them and over their eyes, and never while the eyes are still shut out',()=>{
  for(const plan of pines.plans!)for(const pace of [WALK_SPEED,5.4])for(const to of [-1,1]){
    const p=court(pines,'error',plan),run=new StructureRuntime(assemble([p],{stage:'error',seed:3}),context(),[asKind(pines)]),[cloth]=run.sightDoors,m=new Float32Array(16);
    /** Points of the cloth, hem to rod, in local metres: how far each stays from the eye. */
    const gap=(z:number)=>{m.set(IDENTITY);run.pose(0,'curtain',m);let least=9;for(let h=0;h<=1.7;h+=.1){const y=m[13]-h*m[5],at=p.point(0,m[14]-h*m[6]);least=Math.min(least,Math.hypot(y-1.68,at.z-z));}return least;};
    let raised=0;for(let z=to<0?-5:-15;Math.abs(z+10)<=5.01;z+=to*pace/60){run.step(1/60,{x:0,z},0);assert.ok(gap(z)>.12,`${to} ${pace}: cloth in the face at ${z.toFixed(2)}`);m.set(IDENTITY);run.pose(0,'curtain',m);if(m[5]<.98)assert.ok(cloth.progress===1||m[5]>.9,`open at ${z.toFixed(2)} and nothing behind`);raised=Math.max(raised,Math.abs(m[6]));}
    assert.ok(raised>.99);for(let i=0;i<60;i++)run.step(1/60,{x:0,z:5},0);m.set(IDENTITY);run.pose(0,'curtain',m);assert.equal(m[5],1);
  }
});

test('a chair comes down with the first bell and stands in nobody’s way; the second lays a fourth place',()=>{
  for(const plan of hanging.plans!){
    const ctx=context(),p=court(hanging,'parallel',plan),run=new StructureRuntime(assemble([p],{stage:'parallel',seed:3}),ctx,[asKind(hanging)]),at=(g:string)=>{const m=new Float32Array(IDENTITY);run.pose(0,g,m);return m;};
    assert.equal(run.gates('masks').length,0);assert.ok(at('chair')[13]>8&&at('chair')[5]<0,'it hangs at the table');assert.ok(!drawn(at('laid')));
    run.toll(1);for(let n=0;n<4;n++)run.settle(()=>false,{x:60,z:60},1);
    const [chair]=run.gates('masks'),m=at('chair'),x=p.centre.x+m[12],z=p.centre.z+m[14];assert.ok(chair&&x>chair.minX&&x<chair.maxX&&z>chair.minZ&&z<chair.maxZ,'the body stands where the picture does');assert.equal(m[13],0);assert.ok(m[5]>0);
    assert.equal(run.sightDoors.length,0);run.toll(2);for(let n=0;n<4;n++)run.settle(()=>false,{x:60,z:60},1);assert.ok(drawn(at('laid')));assert.equal(run.gates('masks').length,1);
    run.reset();assert.equal(run.gates('masks').length,0);
  }
});

test('table, bed, screen and lamp leave all twelve nodes of the giant room joined, in every turn and state',()=>{
  for(let turn=0;turn<8;turn++){const p=room('shrine',turn);assert.equal(p.cells.length,12);for(const gates of p.plan.gates)assert.deepEqual(reached(p,gates.map(p.box)),{met:12,floor:12});}
  // Every way from a possible door into the room is free as well.
  const p=room(),boxes=[...p.plan.boxes,...p.plan.gates[0]].map(p.box);
  for(const {u,v,nu,nv} of baysOf(p,undefined)){if(nu>0)continue;const a=p.point(u+nu,v+nv),b=p.point(u-nu*2,v-nv*2);let at={...a};for(let n=0;n<60;n++)at=slide(at,(b.x-a.x)/60,(b.z-a.z)/60,boxes);assert.ok(Math.hypot(at.x-b.x,at.z-b.z)<.05,`${u},${v}`);}
});

test('the mats cover the floor of the giant room without a slit',()=>{
  for(const stage of GRAND_STAGES){
    const p=room(stage),kit=createBuildKit({stage,seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile:false,obstacles:[],site:{} as never}),{batch}=kit,geometry=batch.geometry.bind(batch),low:number[][]=[];
    batch.geometry=((...a:Parameters<typeof geometry>)=>{const g=a[1],at=g.getAttribute('position'),index=g.index!;for(let n=0;n<index.count;n+=3){const c=[0,1,2].map(k=>index.getX(n+k));if(c.every(i=>at.getY(i)<.013))low.push(c.flatMap(i=>{const q=p.local(at.getX(i),at.getZ(i));return [q.x,q.z];}));}return geometry(...a);}) as typeof batch.geometry;
    for(const _ of grand.build(kit,p,{stage,fine:true,random:seededRandom(77)}));
    const over=(x:number,z:number)=>low.some(([ax,az,bx,bz,cx,cz])=>{const a=(bx-ax)*(z-az)-(bz-az)*(x-ax),b=(cx-bx)*(z-bz)-(cz-bz)*(x-bx),c=(ax-cx)*(z-cz)-(az-cz)*(x-cx);return a>=-1e-6&&b>=-1e-6&&c>=-1e-6||a<=1e-6&&b<=1e-6&&c<=1e-6;});
    for(const u of [-1.97,1.97])for(let v=-7.7;v<7.8;v+=.37)assert.ok(over(u,v),`${stage}: ${u}, ${v}`);for(let u=-5.7;u<5.8;u+=.37)assert.ok(over(u,0),`${stage}: ${u}, 0`);
  }
});

test('the giant mats are woven straw in every place, the right way up in every turn',()=>{
  // The kit swaps finishes by place; what arrives in the batch is what is seen. A hotel and a housing block have their own floors.
  const want:Partial<Record<StageId,string>>={parallel:'parallelCarpet',ultrareal:'parallelCarpet'};
  for(const stage of GRAND_STAGES)for(let turn=0;turn<8;turn++){
    const p=stand(grand,grand.plans![0],{stage,x:0,z:0,turn}),kit=createBuildKit({stage,seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile:false,obstacles:[],site:{} as never}),{batch}=kit,geometry=batch.geometry.bind(batch);let area=0;
    batch.geometry=((...a:Parameters<typeof geometry>)=>{const [key,g]=a,at=g.getAttribute('position'),index=g.index!;if(key===(want[stage]??'tatami'))for(let n=0;n<index.count;n+=3){
      const [i,j,k]=[0,1,2].map(m=>index.getX(n+m));if([i,j,k].some(m=>at.getY(m)>.006))continue;area+=((at.getZ(j)-at.getZ(i))*(at.getX(k)-at.getX(i))-(at.getX(j)-at.getX(i))*(at.getZ(k)-at.getZ(i)))/2;}return geometry(...a);}) as typeof batch.geometry;
    for(const _ of grand.build(kit,p,{stage,fine:true,random:seededRandom(77)}));
    assert.ok(Math.abs(area-6*3.94*7.9)<.5,`${stage}, turn ${turn}: ${area.toFixed(1)} m² of mats face up`);
  }
});

test('the hollow under the quilt hides a crouched body until the second bell, then there is none',()=>{
  const ctx=context(),p=room(),plan=assemble([p],{stage:'shrine',seed:3}),run=new StructureRuntime(plan,ctx,[grand]),inside=p.point(2.1,.2),walls=[...plan.boxes];
  assert.equal(run.gates('masks').length,0);assert.equal(run.sightDoors.length,0,'no wall of the house closes');assert.ok(run.zone('low',inside.x,inside.z)>=1);assert.ok(plan.reserved(p.cells[4].x,p.cells[4].z)||plan.reserved(p.cells[5].x,p.cells[5].z));
  // Wherever he crouches in it and wherever a mask can stand: he is seen through the two openings and through nothing else.
  const [[x1,z1,x2,z2]]=p.plan.zones[0].rects,free=(u:number,v:number)=>{const q=p.point(u,v);return !walls.some(o=>q.x>o.minX-RADIUS&&q.x<o.maxX+RADIUS&&q.z>o.minZ-RADIUS&&q.z<o.maxZ+RADIUS);};
  const quilt=p.plan.boxes.filter(o=>o.maxX>x1-.3&&o.minX<x2&&o.maxZ>z1-.1&&o.minZ<z2).map(p.box);assert.equal(quilt.length,2);let hidden=0,seen=0;
  for(const height of [1.62,2.05])for(let bu=x1+RADIUS;bu<x2;bu+=.3)for(let bv=z1+RADIUS;bv<z2;bv+=.3)for(let u=-5.3;u<5.4;u+=.45)for(let v=-7.3;v<7.4;v+=.45){
    if(u>x1-.5&&u<x2+.1&&v>z1-.4&&v<z2+.1||!free(u,v))continue;
    // Which side of the hollow the line to him crosses.
    const east=u>x2?(x2-bu)/(u-bu):2,west=u<x1?(x1-bu)/(u-bu):2,south=v>z2?(z2-bv)/(v-bv):2,north=v<z1?(z1-bv)/(v-bv):2,first=Math.min(east,west,south,north),closed=first===west||first===north;
    const corner=first<2&&[east,west,south,north].filter(t=>t<first+.25).length>1;if(corner)continue;
    const q=p.point(u,v),b=p.point(bu,bv),cut=rayHits(quilt,q.x,height,q.z,b.x,.95,b.z);assert.equal(cut,closed,`${height}: from ${u},${v} to ${bu},${bv}`);cut?hidden++:seen++;
  }
  assert.ok(hidden>1000&&seen>1000,hidden+' '+seen);
  const posture={crouching:false} as never,low=new LowPassage(plan,posture);assert.ok(low.step(inside.x,inside.z));
  // In by the south, out by the east.
  let at=p.point(2,3);for(const [u,v] of [[2,.2],[4,.2]]){const to=p.point(u,v);for(let n=0;n<60;n++)at=slide(at,(to.x-at.x)*.2,(to.z-at.z)*.2,walls);}assert.ok(Math.hypot(at.x-p.point(4,.2).x,at.z-p.point(4,.2).z)<.1);
  run.toll(1);run.toll(2);for(let n=0;n<4;n++)run.settle(()=>false,{x:200,z:200},1);
  const [full,...rest]=run.gates('masks');assert.equal(rest.length,0);assert.ok(inside.x>full.minX&&inside.x<full.maxX&&inside.z>full.minZ&&inside.z<full.maxZ);
  assert.equal(lampsOf(ctx).get('grand'),5);const out=run.evict(inside,.1);assert.ok(out&&(out.x!==inside.x||out.z!==inside.z));
  run.reset();assert.equal(run.gates('masks').length,0);assert.equal(lampsOf(ctx).get('grand'),12);
});

test('every lamp of the giant room burns in its own storey: none of the upper ones hangs over the bed',()=>{
  // The game counts a lamp over a floor with a height of its own to the ground storey, whatever height it hangs at. The walls went dark above 4.62 m.
  for(let turn=0;turn<8;turn++){
    const p=room('shrine',turn),lift=createStructureLift({placed:[p]}),kit=createBuildKit({stage:'shrine',seed:11,layout:{grid:new Map(),doors:[],cells:[],rooms:[],courts:[]} as never,mobile:false,obstacles:[],site:{} as never}),{fixture}=kit,hung:[number,number,number,string,number][]=[];let upper=0;
    kit.fixture=((...a:Parameters<typeof fixture>)=>{if(a[1]>4.62){upper++;assert.equal(a[4],4.8);assert.equal(lift(a[0],a[2]),null,'turn '+turn);}hung.push([a[0],a[1],a[2],a[3]!,a[6]!]);return fixture(...a);}) as typeof fixture;
    for(const _ of grand.build(kit,p,{stage:'shrine',fine:true,random:seededRandom(77)}));assert.ok(upper>=3);
    // And none stands alone in here: a wall lit from below the border only is cut in two there, as the one behind the hearth was.
    const inside=hung.filter(([x,,z])=>{const q=p.local(x,z);return Math.abs(q.x)<5.82&&Math.abs(q.z)<7.82;});assert.ok(inside.length>=8);
    for(const [x,y,z,color,cd] of inside)assert.ok(inside.some(o=>o[0]===x&&o[2]===z&&o[3]===color&&Math.abs(o[1]+y-9.24)<1e-9&&Math.abs(o[4]-cd)<=cd*.1),`turn ${turn}: the lamp at ${p.local(x,z).x.toFixed(1)}, ${y}, ${p.local(x,z).z.toFixed(1)} has no image`);
  }
});

test('what the bells change in the giant room',()=>{
  const rule=grand.rule!(room(),context()),shown=()=>['gap','tuck','meal'].map(g=>drawn(pose(rule,g)));
  assert.deepEqual(shown(),[false,false,true]);rule.toll!(1);assert.deepEqual(shown(),[true,false,true]);rule.toll!(2);assert.deepEqual(shown(),[true,true,true]);
  const plump=pose(rule,'pillow')[5];rule.toll!(3);assert.deepEqual(shown(),[false,true,false]);assert.ok(pose(rule,'pillow')[5]<plump*.6,'somebody has lain here');
});

test('the mound of the bed joins the floor without a step',()=>{
  const p=room(),lift=planLift(p.plan);let steepest=0;
  for(let u=-5.9;u<5.9;u+=.1)for(let v=-7.9;v<7.9;v+=.1){const h=lift(u,v)??0;steepest=Math.max(steepest,Math.abs((lift(u+.05,v)??0)-h),Math.abs((lift(u,v+.05)??0)-h));assert.ok(h>=0&&h<=.33);}
  assert.ok(steepest<=.02,String(steepest));assert.ok(lift(2,2)!>.25);
  const world=createStructureLift({placed:[p]}),q=p.point(2,-2);assert.ok(Math.abs((world(q.x,q.z)??0)-lift(2,-2)!)<1e-6);
});

test('the house leaves its inner walls to the dressed room and keeps those of the lanes',()=>{
  const p=room(),c=p.cells[0],grid=new Map([[(c.x-1)+','+c.z,{x:c.x-1,z:c.z,h:3.7,kind:'hall'}]]) as never,x=c.x*4-2,z=c.z*4;
  const wall={x,z,alongX:false,h:4.4,insideX:1,insideZ:0,twoSided:true};
  assert.deepEqual(wallBeside(p,wall,grid),{...wall,insideX:-1,insideZ:-0,kind:'hall',h:3.7,twoSided:false});
  // The room next door may have raised the wall between the two: its own face stays, ours goes.
  const theirs={...wall,insideX:-1};assert.deepEqual(wallBeside(p,theirs,grid),{...theirs,twoSided:false});const single={...theirs,twoSided:false};assert.equal(wallBeside(p,single,grid),single);
  assert.equal(wallBeside(p,wall,new Map() as never),null);const other={...wall,x:x+80};assert.equal(wallBeside(p,other,grid),other);assert.equal(wallBeside(undefined,wall,grid),wall);
  const bays=baysOf(p,{doors:[{x,z}],grid});assert.equal(bays.length,14);assert.equal(bays.filter(b=>b.door).length,1);assert.equal(bays.filter(b=>b.beyond).length,1);
});

test('all three stay inside their budgets at both qualities, in pieces that can be hidden singly',t=>{
  const check=(name:string,k:Pick<Kind,'build'|'tris'>,p:Placed,stage:StageId)=>{for(const mobile of [false,true]){
    const r=raise(k.build,p,stage,mobile);t.diagnostic(`${name} ${stage} ${mobile?'phone':'high'}: ${r.total}, over 4.5 m ${r.crown}, most between two yields ${r.most}`);
    assert.ok(r.total<=(mobile?k.tris.phone:k.tris.high),`${name} ${r.total}`);assert.ok(r.wide<=7.95,`${name} ${r.wide}`);assert.ok(r.most<=1500,String(r.most));if(!mobile)assert.ok(r.crown<=Math.max(k.tris.crown,1),`crown ${r.crown}`);
    assert.equal(raise(k.build,p,stage,mobile).print,r.print,'the same house every time');}};
  for(const [c,stage] of courts)for(const plan of c.plans!)check(c.name,c,court(c,stage,plan),stage);
  // The kind declares what its dearest stage costs; the others have a limit of their own.
  for(const stage of GRAND_STAGES)check(grand.name(stage),{build:grand.build,tris:stage==='outer'?grand.tris:{...grand.tris,phone:2700}},room(stage,stage==='outer'?5:0),stage);
});

test('movers are few, named, and all of them get a place',()=>{
  const list:(readonly [Placed,Pick<Kind,'movers'|'rule'>])[]=[...courts.map(([c,s])=>[court(c,s),c] as const),[room(),grand]];
  for(const [p,k] of list){const parts=k.movers!(p,{stage:p.kind==='grand'?'shrine':'error',fine:true,random:()=>0}),rule=k.rule!(p,context());
    assert.ok(parts.length<=24,String(parts.length));for(const g of new Set(parts.map(m=>m.group)))assert.ok(pose(rule,g).every(Number.isFinite));for(const m of parts)assert.ok(m.size.every(s=>s>0&&s<=7.9));}
});

test('marks of twelve by twelve and names from the list',()=>{
  const names=['さかさの家','遠見の橋','大座敷','遠い家'];
  for(const mark of [hanging.mark,pines.mark,grand.mark('shrine')]){assert.equal(mark.length,12);for(const row of mark)assert.match(row,/^[.#]{12}$/);}
  for(const n of [hanging.name,pines.name,...GRAND_STAGES.map(grand.name)])assert.ok(names.includes(n),n);assert.equal(grand.name('outer'),'遠い家');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBuildKit} from '../app/build-kit.ts';
import {movePlayer,type Obstacle,type Position} from '../app/movement.ts';
import {NightClock,nightConfig,type NightEvent} from '../app/night-clock.ts';
import {floorBand} from '../app/vertical-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {pointHits} from '../app/spatial.ts';
import {STAGE_ORDER,type StageId} from '../app/stage-profile.ts';
import {bench,LONGEST,type P3} from '../app/structures/joinery.ts';
import {planLift} from '../app/structures/lift.ts';
import {moverGroups} from '../app/structures/movers.ts';
import {DIR,floorAt,stand} from '../app/structures/plan.ts';
import {FAR,StructureRuntime,UNSEEN} from '../app/structures/runtime.ts';
import {assemble} from '../app/structures/shell.ts';
import sazae from '../app/structures/kinds/sazae.ts';
import shoro,{HIT,logSway,SETTLED,STRIKER} from '../app/structures/kinds/shoro.ts';
import {CROWN_LAMP,GAP} from '../app/structures/kinds/shoro-crowns.ts';
import type {Kind,Placed,RuleContext} from '../app/structures/types.ts';

const NAMES='鐘楼 栄螺堂 火の見櫓 力試しの塔 道成寺'.split(' '),TOWERS=[shoro,sazae] as const,TURNS=[0,1,2,3,4,5,6,7];
const lay=(k:Kind,turn=0,stage:StageId='shrine')=>stand(k,k.plans[0],{stage,x:10,z:-20,turn});
const kitFor=(stage:StageId='shrine',mobile=false)=>createBuildKit({stage,seed:7,layout:{} as never,mobile,obstacles:[],site:{} as never});

// ---- the clock of the night
type Struck=NightClock&{strike(origin:Position,floor:number):boolean};
/** The method as handed over for night-clock.ts. Once the clock has its own, that one is tested and this one can go. */
(NightClock.prototype as Partial<Struck>).strike??=function(this:NightClock,origin:Position,floor:number){
  const c=this.config;if(this.stopped||this.state==='hunt'||!Number.isFinite(c.tollSeconds))return false;
  if(this.state!=='warning'){this.state='warning';this.left=c.warnSeconds;this.deferred=0;this.fraction=Math.max(this.fraction,1-c.warnSeconds/c.tollSeconds);(this as unknown as {warnings:number}).warnings++;}
  this.origin={x:origin.x,z:origin.z};this.originFloor=floorBand(floor);this.revision++;return true;
};
const FOOT={x:40,z:-76},clockOf=(mode:'normal'|'gallery'='normal')=>new NightClock(nightConfig(mode)) as Struck;
const run=(clock:NightClock,seconds:number,chasing=false)=>{const out:NightEvent[]=[];for(let t=0;t<seconds-1e-9;t+=.1)out.push(...clock.step({liveDt:.1,elapsed:60,chasing,riding:false,player:{x:0,z:0},floor:0}));return out;};

test('a struck bell warns for the ordinary twelve seconds and calls to the tower',()=>{
  const clock=clockOf();run(clock,5);assert.equal(clock.strike(FOOT,0),true);assert.equal(clock.state,'warning');assert.equal(clock.left,clock.config.warnSeconds);
  assert.deepEqual(run(clock,11.8),[]);const [toll]=run(clock,.4);assert.ok(toll.kind==='toll');assert.deepEqual(toll.origin,FOOT);assert.equal(toll.tolls,1);assert.equal(clock.phase,1);assert.equal(clock.state,'hunt');
  assert.ok(clock.fraction<.01,'the incense begins anew, as after every bell');
});
test('a warning that is already on only changes its spot',()=>{
  const clock=clockOf(),events=run(clock,141);assert.equal(events[0].kind,'warning');const left=clock.left;assert.ok(left<12);
  assert.equal(clock.strike(FOOT,0),true);assert.equal(clock.left,left);assert.deepEqual(clock.origin,FOOT);
  const toll=run(clock,left+.2).find(e=>e.kind==='toll');assert.ok(toll?.kind==='toll');assert.deepEqual(toll.origin,FOOT);
});
test('no bell in a hunt, in the finale or in the gallery; one in the quiet after a hunt',()=>{
  const clock=clockOf();clock.strike(FOOT,0);run(clock,13);assert.equal(clock.state,'hunt');const left=clock.left;assert.equal(clock.strike({x:1,z:1},0),false);assert.deepEqual([clock.left,clock.origin],[left,FOOT]);
  run(clock,36);assert.equal(clock.state,'lull');assert.equal(clock.strike({x:4,z:8},0),true);assert.equal(clock.state,'warning');assert.deepEqual(clock.origin,{x:4,z:8});
  clock.stop();assert.equal(clock.strike(FOOT,0),false);assert.equal(clock.state,'calm');clock.resume();assert.equal(clock.strike(FOOT,0),true);
  assert.equal(clockOf('gallery').strike(FOOT,0),false);
});
test('calm granted after a capture still holds the toll back, for as long as it ever may',()=>{
  const clock=clockOf();clock.rest(20);assert.equal(clock.strike(FOOT,0),true);assert.equal(clock.calmHold,20);
  assert.deepEqual(run(clock,19.5),[]);assert.equal(clock.state,'warning');assert.ok(run(clock,1).some(e=>e.kind==='toll'));
  const long=clockOf();long.rest(300);long.strike(FOOT,0);assert.deepEqual(run(long,41.5),[]);assert.ok(run(long,1).some(e=>e.kind==='toll'));
});

test('an offering still silences a struck bell, and the next warning is no longer the first',()=>{
  const clock=clockOf();clock.strike(FOOT,0);assert.ok(clock.fraction>=1-clock.config.warnSeconds/clock.config.tollSeconds-1e-9,'the bar tells the truth');
  clock.purify({blue:1,red:0});assert.equal(clock.state,'calm');const [warning]=run(clock,60);assert.ok(warning.kind==='warning'&&!warning.first);
});

// ---- the rule of the bell
type Log={struck:Position[];power:[string,number,number][];say:string[];cue:string[];answer:boolean;phase:0|1|2};
const context=():{log:Log;ctx:RuleContext}=>{const log:Log={struck:[],power:[],say:[],cue:[],answer:true,phase:0};return {log,ctx:{random:()=>.5,hear(){},rest(){},masksNear:()=>0,phase:()=>log.phase,
  strike(at){if(log.answer)log.struck.push(at);return log.answer;},power(...a){log.power.push(a);},cue(name){log.cue.push(name);},say(line){log.say.push(line);}}};};
const night=(turn=0,stage:StageId='shrine')=>{const p=lay(shoro,turn,stage),{log,ctx}=context(),plan=assemble([p],{stage,seed:3});return {p,log,plan,houses:new StructureRuntime(plan,ctx,TOWERS)};};
const near=(a:number,b:number,by=1e-6)=>assert.ok(Math.abs(a-b)<=by,`${a} is not ${b}`);
const groups=(p:Placed,stage:StageId='shrine')=>moverGroups({stage,seed:3,placed:[p]},TOWERS,true);
const pose=(houses:StructureRuntime,group:string)=>{const out=new Float32Array(16);out[0]=out[5]=out[10]=out[15]=1;houses.pose(0,group,out);return out;};
const shown=(m:Float32Array)=>m[0]!==0||m[5]!==0;
const bellOf=(p:Placed,stage:StageId='shrine')=>groups(p,stage).find(g=>g.name.startsWith('bell'))!.name;

test('the bell is struck once in a run, from the deck, and calls to the foot of the tower',()=>{
  for(const turn of TURNS){
    const {p,log,houses}=night(turn),at=p.point(STRIKER.x,STRIKER.z);
    assert.equal(houses.prompt(at,0),'鐘を撞く');assert.equal(houses.prompt(at,4.8),'');assert.equal(houses.prompt(p.point(-4,0),0),'','not from the ramp on the other side');
    log.answer=false;assert.equal(houses.interact(at,0),true);assert.deepEqual(log.say,['鐘は、まだ鳴り終わらない']);assert.equal(houses.prompt(at,0),'鐘を撞く');assert.ok(shown(pose(houses,'pull')));
    log.answer=true;assert.equal(houses.interact(at,0),true);assert.equal(log.struck.length,1);const foot=p.point(0,4);near(log.struck[0].x,foot.x);near(log.struck[0].z,foot.z);
    assert.deepEqual(log.power,[[CROWN_LAMP,0,1.5]]);assert.equal(houses.prompt(at,0),'');assert.equal(houses.interact(at,0),false);assert.equal(log.struck.length,1);
    assert.ok(!shown(pose(houses,'pull'))&&shown(pose(houses,'coil')),'the rope lies on the deck');
    houses.reset();assert.deepEqual(log.power.at(-1),[CROWN_LAMP,6,0]);assert.equal(houses.prompt(at,0),'鐘を撞く');assert.ok(!shown(pose(houses,'coil'))&&!shown(pose(houses,'shutter0')));
  }
});
test('the question for the bell, asked in every picture, makes no objects and agrees with the plan in every turn',()=>{
  for(const turn of TURNS){
    const p=lay(shoro,turn),{ctx}=context();let asked=0;const count=<A extends unknown[],R>(f:(...a:A)=>R)=>(...a:A)=>{asked++;return f(...a);},rule=shoro.rule!({...p,local:count(p.local),point:count(p.point)},ctx),spots:[Position,string][]=[];
    for(let u=-5.5;u<6;u+=.5)for(let v=-5.5;v<6;v+=.5)spots.push([p.point(u,v),v<.9&&u>2&&Math.hypot(u-2.9,v)<1.8?'鐘を撞く':'']);
    asked=0;for(const [at,text] of spots)assert.equal(rule.prompt!(at,0),text);assert.equal(asked,0);
  }
});
test('first night and finale refuse before the clock is asked',()=>{
  const {p,log,houses}=night(),at=p.point(STRIKER.x,STRIKER.z);houses.bind(180);assert.equal(houses.interact(at,0),true);assert.deepEqual(log.struck,[]);assert.equal(log.say[0],'まだ、固く縛られている');
  const end=night();end.houses.finale();assert.equal(end.houses.prompt(at,0),'');assert.ok(shown(pose(end.houses,'cord')));
});
test('the log swings, meets the bronze once and never passes through it; the lamp goes out behind four boards',()=>{
  let least=0;for(let t=0;t<12;t+=.01)least=Math.min(least,logSway(t));near(least,-GAP);near(logSway(0),0);near(logSway(11),0);assert.ok(Math.abs(logSway(8.99))<.01);
  const {p,log,houses}=night(),at=p.point(STRIKER.x,STRIKER.z);houses.interact(at,0);assert.deepEqual(log.cue,['rope']);
  for(let t=0;t<.7;t+=.02)houses.step(.02,at,0);assert.ok(shown(pose(houses,'shutter0'))&&shown(pose(houses,'shutter1'))&&!shown(pose(houses,'shutter3')),'one after the other');
  for(let t=.7;t<HIT-.05;t+=.02)houses.step(.02,at,0);assert.ok(!log.cue.includes('log'));for(let t=0;t<.2;t+=.02)houses.step(.02,at,0);assert.equal(log.cue.filter(c=>c==='log').length,1);
  for(let t=0;t<2;t+=.02)houses.step(.02,at,0);
  for(let n=0;n<4;n++){const m=pose(houses,'shutter'+n);assert.ok(shown(m));near(m[13],0);}
  // Each later bell of the night moves the same log.
  for(let t=0;t<12;t+=.05)houses.step(.05,at,0);near(pose(houses,'log')[12],0);log.phase=1;houses.step(.02,at,0);assert.ok(Math.abs(pose(houses,'log')[12])<.06,'without a jump');for(let t=0;t<HIT/3;t+=.02)houses.step(.02,at,0);near(pose(houses,'log')[12],-GAP,.02);
});
test('a bell that calls while the log still swings takes it along without a jump, at every picture rate',()=>{
  for(const fps of [20,60,144])for(let at=.1;at<9.5;at+=.37){
    const {p,log,houses}=night(),spot=p.point(STRIKER.x,STRIKER.z),dt=1/fps;houses.interact(spot,0);let last=0,least=0;
    for(let t=0;t<14;t+=dt){if(t>=at)log.phase=1;houses.step(dt,spot,0);const x=pose(houses,'log')[12];assert.ok(Math.abs(x-last)<6*dt,`${fps} fps, bell after ${at.toFixed(2)} s: ${last} to ${x}`);assert.ok(x>=-GAP-1e-6);last=x;if(at<HIT+SETTLED||t>at&&t<at+HIT+dt)least=Math.min(least,x);}
    const rang=log.cue.filter(c=>c==='log').length;assert.equal(rang,at<HIT+SETTLED?1:2,`${fps} fps, ${at}`);assert.ok(least<-GAP*.8,'it meets the bronze');
  }
});
test('a broken clock tick does not stop the log for the rest of the night',()=>{
  const {p,log,houses}=night(),at=p.point(STRIKER.x,STRIKER.z);houses.interact(at,0);houses.step(NaN,at,0);houses.step(-1,at,0);houses.step(0,at,0);for(let t=0;t<2;t+=.05)houses.step(.05,at,0);
  assert.equal(log.cue.filter(c=>c==='log').length,1);const swung=pose(houses,'log');assert.ok(swung.every(Number.isFinite)&&swung[12]!==0);
  const huge=night();huge.houses.interact(huge.p.point(STRIKER.x,STRIKER.z),0);huge.houses.step(1e6,at,0);near(pose(huge.houses,'log')[12],0);near(pose(huge.houses,'shutter3')[13],0);
});
test('after the second bell nothing hangs in the loft, once nobody has looked',()=>{
  for(const stage of STAGE_ORDER){
    const {p,houses}=night(0,stage),bell=bellOf(p,stage),away={x:p.centre.x+FAR+40,z:p.centre.z},settle=(seen:boolean)=>{for(let t=0;t<UNSEEN+.5;t+=.1)houses.settle(()=>seen,away,.1);};
    houses.toll(1);settle(false);assert.ok(shown(pose(houses,bell)));assert.ok(!shown(pose(houses,'dust')));houses.toll(2);settle(true);assert.ok(shown(pose(houses,bell)));settle(false);assert.ok(!shown(pose(houses,bell)),stage);
    houses.reset();assert.ok(shown(pose(houses,bell)));
  }
});

// ---- the rope
test('the rope takes the visitor from every point of the gap into the free forecourt, and nobody else',()=>{
  for(const turn of TURNS){
    const {p,plan,log,houses}=night(turn),walls=plan.boxes as Obstacle[],[x,z,to,wide]=p.plan.drop!.edge,a=p.point(0,0),b=p.point(DIR[to][0],DIR[to][1]),out={x:b.x-a.x,z:b.z-a.z};
    for(let s=-wide/2+.1;s<=wide/2-.1+1e-9;s+=.1){
      let at=p.point(x+s,z-1.5);for(let i=0;i<40;i++)at=movePlayer(at,out.x,out.z,0,false,.03,walls);
      let ride=null;for(let i=0;i<20&&!ride;i++)ride=houses.step(1/60,at,0,out);assert.ok(ride,`turn ${turn}, ${s.toFixed(1)}`);
      let last=ride.y,steps=0;near(ride.y,4.2,.01);while(!ride.done&&steps++<80){ride=houses.step(1/60,at,0,out)!;assert.ok(ride.y<=last+1e-9,'a rope only leads down');last=ride.y;assert.equal(houses.follow(1/60,[{id:4,x:at.x,z:at.z,floor:0} as never],ride,()=>{throw new Error('a mask on the rope');}),-1);}
      const end=p.point(4,3.2);near(ride.x,end.x);near(ride.z,end.z);near(ride.y,0,.01);assert.ok(!pointHits(walls,ride.x,ride.z,.42));assert.ok(houses.pace(ride)<1);
      for(let i=0;i<60;i++)houses.step(1/60,ride,0);
    }
    assert.ok(log.cue.every(c=>c==='rope'));assert.deepEqual(log.struck,[]);
    // Beside the gap the prompt speaks of the rope, at the log of the bell.
    assert.equal(houses.prompt(p.point(4,1.3),0),'縄をつたう');assert.equal(houses.prompt(p.point(3.3,.3),0),'鐘を撞く');
  }
});

// ---- the walk
test('both towers are climbed and left by a real body in every turn and mirror image',()=>{
  const ways=new Map<Kind,[number,number][]>([[shoro,[[0,2],[0,1],[0,0],[1,0],[2,0],[2,1]]],[sazae,[[0,1],[0,0],[1,0],[1,1],[1,2],[2,2],[2,1]]]]);
  for(const [k,way] of ways)for(const turn of TURNS){
    const p=lay(k,turn),walls=assemble([p],{stage:'shrine',seed:1}).boxes as Obstacle[];assert.ok(way.every(([i,j])=>floorAt(p,i,j)));
    for(const path of [way,[...way].reverse()]){let at=p.point((path[0][0]-1)*4,(path[0][1]-1)*4);
      for(const [i,j] of path){const to=p.point((i-1)*4,(j-1)*4);let n=0;for(;n<200&&Math.hypot(at.x-to.x,at.z-to.z)>.3;n++){const l=Math.hypot(to.x-at.x,to.z-at.z);at=movePlayer(at,(to.x-at.x)/l,(to.z-at.z)/l,0,true,.03,walls);}assert.ok(n<200,`${k.id} turn ${turn}: held before ${i},${j}`);}}
  }
});
/** Triangles between the soles and the eyes of whoever walks from one free place to the next. */
function inTheWay(k:Kind,stage:StageId,mobile:boolean,turn:number){
  const p=lay(k,turn,stage),kit=kitFor(stage,mobile),walls=assemble([p],{stage,seed:1}).boxes as Obstacle[],lift=planLift(p.plan),cells=new Map<string,number[][][]>(),met=new Set<string>();
  for(const _ of k.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)}));
  for(const m of kit.batch.build()){const P=m.geometry.getAttribute('position'),I=m.geometry.index!;for(let i=0;i<I.count;i+=3){
    const v=[0,1,2].map(j=>[P.getX(I.getX(i+j)),P.getY(I.getX(i+j)),P.getZ(I.getX(i+j))]),x=v.map(q=>q[0]),z=v.map(q=>q[2]);if(Math.min(...v.map(q=>q[1]))>6)continue;
    for(let a=Math.floor(Math.min(...x));a<=Math.max(...x);a++)for(let b=Math.floor(Math.min(...z));b<=Math.max(...z);b++){const key=a+','+b;if(!cells.has(key))cells.set(key,[]);cells.get(key)!.push(v);}}}
  const ray=new THREE.Ray(),hit=new THREE.Vector3(),[A,B,C]=[0,1,2].map(()=>new THREE.Vector3()),to=new THREE.Vector3(),free=(q:Position)=>!pointHits(walls,q.x,q.z,.42);
  for(let u=-5.9;u<5.7;u+=.2)for(let v=-5.9;v<5.7;v+=.2){const h=lift(u,v),q=p.point(u,v);if(h===null||!free(q))continue;
    for(const [du,dv] of [[.2,0],[0,.2]]){const g=lift(u+du,v+dv),r=p.point(u+du,v+dv);if(g===null||!free(r))continue;
      for(const e of [.35,1,1.68]){ray.origin.set(q.x,h+e,q.z);to.set(r.x,g+e,r.z);const l=to.distanceTo(ray.origin);ray.direction.copy(to).sub(ray.origin).divideScalar(l);
        for(const key of new Set([Math.floor(q.x)+','+Math.floor(q.z),Math.floor(r.x)+','+Math.floor(r.z)]))for(const t of cells.get(key)??[])if(ray.intersectTriangle(A.fromArray(t[0]),B.fromArray(t[1]),C.fromArray(t[2]),false,hit)&&hit.distanceTo(ray.origin)<=l)met.add(`${u.toFixed(1)},${v.toFixed(1)} at ${e}`);}}}
  return [...met];
}
test('nobody walks through a post, a rail or a beam: what is drawn leaves the free ground free',()=>{
  for(const k of TOWERS)for(const [stage,mobile,turn] of [['shrine',false,0],['circus',true,5]] as const)assert.deepEqual(inTheWay(k,stage,mobile,turn).slice(0,6),[],`${k.id} ${stage}`);
});
test('the boards of the double stair creak under a walker, once a stride, and nothing else happens',()=>{
  const p=lay(sazae),{log,ctx}=context(),houses=new StructureRuntime(assemble([p],{stage:'shrine',seed:3}),ctx,TOWERS);let at=p.point(-4,1.5);const to=p.point(-4,-1.5),n=60;
  for(let i=0;i<=n;i++){const q={x:at.x+(to.x-at.x)*i/n,z:at.z+(to.z-at.z)*i/n};houses.step(1/60,q,0);assert.equal(houses.prompt(q,0),'');}
  assert.equal(log.cue.length,2);assert.ok(log.cue.every(c=>c==='creak'));for(let i=0;i<60;i++)houses.step(1/60,to,0);assert.equal(log.cue.length,2,'silent while he stands');assert.equal(houses.state(0),0);
});
test('the two stairs are one turned by half a circle, level at the doors and highest in the middle',()=>{
  const lift=planLift(sazae.plans[0]);for(let u=-5.9;u<6;u+=.37)for(let v=-5.9;v<6;v+=.41){const a=lift(u,v),b=lift(-u,-v);if(a===null)assert.equal(b,null);else near(a,b!,1e-9);}
  near(lift(-5.999,.5)!,0,.01);near(lift(5.999,-.5)!,0,.01);near(lift(0,0)!,3.6);near(planLift(shoro.plans[0])(4,0)!,4.2);
});

// ---- the carpentry
type Count={total:number;crown:number;longest:number;slice:number;top:number;lamps:string[]};
function measure(k:Kind,stage:StageId,mobile:boolean,turn=0):Count{
  const p=lay(k,turn,stage),kit=kitFor(stage,mobile),lamps:string[]=[];(kit as {lampName?:(n:string)=>void}).lampName=n=>lamps.push(n);let slice=0,since=0;
  const {box:solid,add}=kit;kit.box=(...a:Parameters<typeof solid>)=>{for(let f=a[7]??63;f;f&=f-1)since+=2;return solid(...a);};kit.add=(...a:Parameters<typeof add>)=>{since+=(a[0].index?.count??a[0].getAttribute('position').count)/3;return add(...a);};
  for(const _ of k.build(kit,p,{stage,fine:!mobile,random:seededRandom(5)})){slice=Math.max(slice,since);since=0;}slice=Math.max(slice,since);
  let total=0,crown=0,longest=0,top=-Infinity;
  for(const m of kit.batch.build()){const P=m.geometry.getAttribute('position'),I=m.geometry.index!;for(let i=0;i<I.count;i+=3){const v=[0,1,2].map(j=>I.getX(i+j)),y=v.map(q=>P.getY(q)),x=v.map(q=>P.getX(q)),z=v.map(q=>P.getZ(q));total++;if(y[0]+y[1]+y[2]>13.5)crown++;
    assert.ok([...x,...y,...z].every(Number.isFinite));top=Math.max(top,...y);longest=Math.max(longest,Math.max(...x)-Math.min(...x),Math.max(...z)-Math.min(...z));}}
  assert.ok(kit.lamps().length<=5);return {total,crown,longest,slice,top,lamps};
}
test('triangles, pieces and slices stay inside the figures in every house',()=>{
  for(const k of TOWERS)for(const stage of STAGE_ORDER)for(const mobile of [false,true]){
    const c=measure(k,stage,mobile),where=`${k.id} ${stage} ${mobile?'phone':'high'}: ${JSON.stringify(c)}`;
    assert.ok(c.total>800&&c.total<=(mobile?k.tris.phone:k.tris.high),where);assert.ok(c.slice<=1500,where);assert.ok(c.longest<=LONGEST+.05,where);
    // In the mountains the ground itself lifts everything.
    if(stage!=='mountain'){assert.ok(c.crown<=k.tris.crown,where);assert.ok(c.top>k.top-.7&&c.top<=k.top+.12,where);}
    if(k===shoro)assert.deepEqual(c.lamps,[CROWN_LAMP]);
  }
});
test('names are on the list, the mark is one square of twelve, movers are few',()=>{
  for(const k of TOWERS)for(const stage of STAGE_ORDER){assert.ok(NAMES.includes(k.name(stage)));const m=k.mark(stage);assert.equal(m.length,12);assert.ok(m.every(r=>/^[.#]{12}$/.test(r)));}
  for(const stage of STAGE_ORDER){const g=groups(lay(shoro,0,stage),stage),beams=g.reduce((n,x)=>n+x.pieces.beam.length,0),turned=g.reduce((n,x)=>n+x.pieces.lathe.length,0);assert.equal(turned,1);assert.ok(beams*12+300<=700,`${stage}: ${beams}`);assert.equal(new Set(g.map(x=>x.name)).size,g.length);}
});
/** Volume by the divergence theorem changes its sign with the winding, so an inside-out mirror image cannot hide. */
const volume=(turn:number,build:(b:ReturnType<typeof bench>)=>void)=>{
  const kit=kitFor();build(bench(kit,0,0,turn));let v=0,wrong=0;
  for(const m of kit.batch.build()){const P=m.geometry.getAttribute('position'),N=m.geometry.getAttribute('normal'),I=m.geometry.index!;for(let i=0;i<I.count;i+=3){const [a,b,c]=[0,1,2].map(j=>{const n=I.getX(i+j);return [P.getX(n),P.getY(n),P.getZ(n)];});
    const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])],k=I.getX(i);v+=(a[0]*n[0]+a[1]*n[1]+a[2]*n[2])/6;if(n[0]*N.getX(k)+n[1]*N.getY(k)+n[2]*N.getZ(k)<-1e-6)wrong++;}}
  return {v,wrong};
};
test('the bench lays the same solid down in all eight turns, never inside out',()=>{
  const solids:((b:ReturnType<typeof bench>)=>void)[]=[
    b=>{b.beam([-2,1,-1],[1.5,2.4,2],.2,.3,'wood');b.done();},b=>{b.box(1,1,2,.5,2,.9,'red');b.done();},b=>{const q:P3[]=[[1,0,1],[2,0,1],[2,0,0],[1,0,0]],o:P3=[1.5,1,.5];b.quad('dark',q[3],q[2],q[1],q[0]);for(let i=0;i<4;i++)b.quad('dark',q[i],q[(i+1)%4],o,o);b.done();},
    b=>{b.lathe([[0,0],[.5,.2],[.3,1],[0,1.4]],1,'gold',9,2,-1);b.done();},
    // A shape without an index, as polyhedra come: mirrored all the same.
    b=>{b.geometry(new THREE.IcosahedronGeometry(.6).translate(1,2,-1),'gold');b.done();}];
  for(const build of solids){const first=volume(0,build);assert.ok(first.v>.01);for(const turn of TURNS){const t=volume(turn,build);near(t.v,first.v,1e-4);assert.equal(t.wrong,0,`turn ${turn}`);}}
  // The ceiling under a narrow hat: the walls are nearer to the middle than the ceiling is wide.
  for(const turn of [0,5])assert.equal(volume(turn,b=>{b.roof({e:1.75,ye:3,i:0,yi:4.4,wall:.6,lift:.16,sag:.12,courses:3,across:4,pitch:9,skin:'roofMetal',timber:'dark',edge:'dark',laps:false,under:3.1});b.done();}).wrong,0);
  // Nothing but the place differs between the turns of a whole tower.
  const plain=measure(shoro,'shrine',false,0);for(const turn of [1,6]){const c=measure(shoro,'shrine',false,turn);assert.equal(c.total,plain.total);near(c.top,plain.top,1e-4);}
});

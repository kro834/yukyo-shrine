import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createBuildKit} from '../app/build-kit.ts';
import {belowUpperDeck} from '../app/ground-clearance.ts';
import {movePlayer,WALK_SPEED,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {assemble} from '../app/structures/shell.ts';
import {DIR,stand,type Met} from '../app/structures/plan.ts';
import {StructureRuntime} from '../app/structures/runtime.ts';
import {createMovers,MOST_PARTS,moverGroups,outlineRows,type MoverPart} from '../app/structures/movers.ts';
import rinzo,{courtPlan,doorSeconds,drumParts,drumTurn,drumRebound,LEAD,PAWL,pawlSeconds,QUARTER,revolvingDoor,type DrumRide} from '../app/structures/kinds/rinzo.ts';
import suisha,{AXIS,FLOOD,HUSH,HUSHED,PADDLE,SLUICE,TURN,wheelParts,wheelRule} from '../app/structures/kinds/suisha.ts';
import type {Kind,Placed,Plan,RuleContext} from '../app/structures/types.ts';
import type {StageId} from '../app/stage-profile.ts';

const STAGES:readonly StageId[]=['shrine','outer','abyss','circus','orchestra','mountain','parallel','ultrareal','error'],BODY=.42,DT=1/60;
/** The hotel's court as a kind of its own, so that everything below holds for it as well. */
const door:Kind={...rinzo,id:'court',name:()=>revolvingDoor.name,plans:revolvingDoor.plans,top:revolvingDoor.top,underDeck:false,tris:revolvingDoor.tris,mark:()=>revolvingDoor.mark,build:revolvingDoor.build,movers:revolvingDoor.movers,rule:revolvingDoor.rule};
const KINDS=[{kind:rinzo,stages:STAGES},{kind:suisha,stages:STAGES},{kind:door,stages:['ultrareal'] as const}] as const;
/** Far from the decks of the house. */
const OPEN={x:-30,z:0};
type Laid={plan?:Plan;turn?:number;met?:readonly Met[];way?:number;at?:{x:number;z:number}};
const lay=(kind:Kind,stage:StageId,{plan=kind.plans[0],turn=0,met,way=44,at=OPEN}:Laid={})=>stand(kind,plan,{stage,...at,turn,met,way});

function context(over:Partial<RuleContext>={}){
  const heard:{at:Position;radius:number;limit:number;cause:string}[]=[],cues:string[]=[],said:string[]=[],rests:number[]=[];
  const ctx:RuleContext={random:()=>.5,hear:(at,o)=>{heard.push({at,...o});},strike:()=>false,rest:s=>{rests.push(s);},power:()=>{},cue:name=>{cues.push(name);},say:line=>{said.push(line);},masksNear:()=>0,phase:()=>0,...over};
  return {ctx,heard,cues,said,rests};
}
function night(kind:Kind,stage:StageId,o:Laid={},over:Partial<RuleContext>={}){
  const p=lay(kind,stage,o),plan=assemble([p],{stage,seed:7}),c=context(over),runtime=new StructureRuntime(plan,c.ctx,[kind]);
  return {p,plan,runtime,...c,solid:()=>[...plan.boxes,...runtime.gates('visitor')]};
}
/** `metres` along (dx,dz) for a body that slides along whatever stands in its way. */
const stroll=(p:Position,dx:number,dz:number,metres:number,solid:Obstacle[])=>movePlayer(p,dx,dz,0,false,metres/WALK_SPEED,solid);
const inside=(o:Obstacle,p:Position,r=BODY)=>p.x>o.minX-r&&p.x<o.maxX+r&&p.z>o.minZ-r&&p.z<o.maxZ+r;

// ---- What is built ---------------------------------------------------------------------------------------------------------
function raise(kind:Kind,stage:StageId,mobile:boolean,o:Laid={}){
  const kit=createBuildKit({stage,seed:1,layout:{} as never,mobile,obstacles:[],site:{} as never}),p=lay(kind,stage,o),steps:number[]=[],built:THREE.BufferGeometry[]=[],peak:Record<string,number>={};
  // The batch is empty after every reading: each slice counts what came since the last breath.
  const seen=()=>{const slice=kit.batch.build().map(b=>{b.geometry.computeBoundingBox();peak[b.material]=Math.max(peak[b.material]??-9,b.geometry.boundingBox!.max.y);return b.geometry;});built.push(...slice);steps.push(slice.reduce((n,g)=>n+g.index!.count/3,0));};
  for(const _ of kind.build(kit,p,{stage,fine:!mobile,random:seededRandom(77)}))seen();seen();
  let crown=0,longest=0,low=Infinity,high=-Infinity,broken=0;
  for(const geometry of built){const at=geometry.getAttribute('position'),index=geometry.index!;
    for(let i=0;i<index.count;i+=3){const v=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(at,index.getX(i+k)));if(v.some(q=>!Number.isFinite(q.x+q.y+q.z)))broken++;
      const top=Math.max(...v.map(q=>q.y));if(top>4.501)crown++;high=Math.max(high,top);low=Math.min(low,...v.map(q=>q.y));for(let k=0;k<3;k++)longest=Math.max(longest,Math.abs(v[k].x-v[(k+1)%3].x),Math.abs(v[k].z-v[(k+1)%3].z));}}
  return {p,built,tris:steps.reduce((n,v)=>n+v,0),steps,crown,longest,low,high,peak,broken,lamps:kit.lamps()};
}
test('both machines and the revolving door stay inside their triangles in every place, near and on a phone',()=>{
  for(const {kind,stages} of KINDS)for(const stage of stages)for(const plan of kind.plans)for(const mobile of [false,true]){
    const r=raise(kind,stage,mobile,{plan}),what=[kind.name(stage),stage,mobile?'phone':'high'].join(' ');
    assert.ok(r.tris<=(mobile?kind.tris.phone:kind.tris.high),what+': '+r.tris+' triangles');assert.equal(r.broken,0,what);
    // Under the mountains every vertex stands on the slope: heights say nothing there.
    if(!mobile&&stage!=='mountain'){assert.ok(r.crown<=kind.tris.crown,what+': '+r.crown+' above the walls');assert.ok(r.high<=kind.top+.02,what+' is '+r.high.toFixed(2)+' m high');}
    assert.ok(r.longest<=7.9,what+': a piece of '+r.longest.toFixed(2)+' m');assert.ok(Math.max(...r.steps)<=1500,what+': '+r.steps.join('/'));
    assert.ok(r.lamps.length>=2&&r.lamps.length<=5,what);
  }
});
test('an arm without a lane is closed, every turn builds, and under a deck nothing rises into the slab',()=>{
  for(const {kind} of KINDS.slice(0,2)){
    const whole=raise(kind,'shrine',false),some=raise(kind,'shrine',false,{met:kind===rinzo?[{mouth:0,stub:0},{mouth:2,stub:1}]:[{mouth:0,stub:0},{mouth:2,stub:0}]});
    assert.ok(some.tris<=kind.tris.high&&some.p.cells.filter(c=>c.floor).length<whole.p.cells.filter(c=>c.floor).length);
    for(const turn of kind.plans[0].turns){const r=raise(kind,'shrine',true,{turn});assert.ok(r.tris<=kind.tris.phone&&r.broken===0,'turn '+turn+': '+r.tris);}
    let deck:{x:number;z:number}|undefined;for(let x=-30;x<30&&!deck;x++)for(let z=-40;z<30&&!deck;z++){const c=lay(kind,'shrine',{at:{x,z}}).centre;if(belowUpperDeck(c.x-7,c.x+7,c.z-7,c.z+7))deck={x,z};}
    assert.ok(deck,'the house has decks');const under=raise(kind,'shrine',false,{at:deck});assert.ok(under.high<=4.561,under.high+' m under the deck');assert.ok(under.tris<whole.tris);
  }
});
test('no pale wall of the mill stands above the height at which the light map takes a point for outdoors',()=>{
  for(const mouths of [[0,1],[0,2],[1,2],[0,1,2]]){
    const met=mouths.map(mouth=>({mouth,stub:0})),{peak}=raise(suisha,'shrine',false,{met});
    assert.ok(peak.plaster>3&&peak.plaster<4.62,'mouths '+mouths+': plaster up to '+peak.plaster?.toFixed(2)+' m');
  }
});
test('the niche of the wooden horse has no pale wall that would stand in moonlight without a window, and the horse is in it',()=>{
  for(const mobile of [false,true]){
    const kit=createBuildKit({stage:'circus',seed:1,layout:{} as never,mobile,obstacles:[],site:{} as never}),p=lay(rinzo,'circus'),v=new THREE.Vector3();let horse=0;
    const read=()=>{for(const b of kit.batch.build()){if(b.material!=='circusIvoryPaint')continue;const at=b.geometry.getAttribute('position');
      // Behind the walls of the arms, in the blocks between them, there is nothing but the niche.
      for(let i=0;i<at.count;i++){v.fromBufferAttribute(at,i);const q=p.local(v.x,v.z),in_=Math.min(Math.abs(q.x),Math.abs(q.z)),out=Math.max(Math.abs(q.x),Math.abs(q.z));if(in_<2.1||out>5.7||v.y>3.21)continue;horse++;assert.ok(v.y>.3&&v.y<2.2,`pale at ${q.x.toFixed(2)}, ${v.y.toFixed(2)}, ${q.z.toFixed(2)}`);}}};
    for(const _ of rinzo.build(kit,p,{stage:'circus',fine:!mobile,random:seededRandom(77)}))read();read();assert.ok(horse>20,'the horse');
  }
});
test('names and marks are those of the map, and no builder draws at random',()=>{
  assert.deepEqual([rinzo.name('shrine'),suisha.name('circus'),revolvingDoor.name],['輪蔵','水車小屋','回転扉']);
  for(const {kind} of KINDS){const mark=kind.mark('shrine');assert.equal(mark.length,12);for(const row of mark)assert.match(row,/^[.#]{12}$/);assert.ok(mark.join('').split('#').length>30);}
  const a=raise(rinzo,'shrine',true),b=raise(rinzo,'shrine',true);assert.deepEqual(a.steps,b.steps);
const first=(r:typeof a)=>r.built.map(g=>[...g.getAttribute('position').array.slice(0,90)]);assert.deepEqual(first(a),first(b));
});

// ---- The drum --------------------------------------------------------------------------------------------------------------
/** Pushes and lets the quarter run out; the visitor is taken along as the runtime says. */
function push(n:ReturnType<typeof night>,at:Position){
  assert.ok(n.runtime.interact(at,0),'the drum answers');let p={...at},t=0,yaw=0;
  for(;;){const ride=n.runtime.step(DT,p,0) as DrumRide|null;t+=DT;if(!ride)break;p={x:ride.x,z:ride.z};yaw+=ride.yaw;if(ride.done)break;assert.ok(t<3);}
  return {p,t,yaw};
}
const rest=(n:ReturnType<typeof night>,p:Position,seconds:number)=>{for(let t=0;t<seconds;t+=DT)n.runtime.step(DT,p,0);};
test('a push leans, turns a quarter in one and a third seconds, and the pawl holds until a mask has come round',()=>{
  for(const way of [16,44,60]){
    const n=night(rinzo,'shrine',{way}),{runtime,p}=n,c=p.centre;
    assert.equal(runtime.prompt({x:c.x,z:c.z+4},0),'');assert.equal(runtime.prompt({x:c.x+.2,z:c.z+.6},0),'押して回す');assert.equal(runtime.prompt(c,4.8),'');
    const r=push(n,{x:c.x+.2,z:c.z+.6});assert.ok(Math.abs(r.t-LEAD-QUARTER)<.05);assert.ok(Math.hypot(r.p.x-c.x,r.p.z-c.z)<1e-6);assert.ok(Math.abs(Math.abs(r.yaw)-Math.PI/2)<1e-6);
    assert.equal(runtime.state(0),1);assert.deepEqual(n.cues,['drum-turn','drum-pawl']);assert.deepEqual(n.heard.map(h=>[h.radius,h.limit,h.cause]),[[40,1,'drum']]);
    const held=pawlSeconds(way);assert.ok(held>=way/8.1+1&&held>=PAWL);
    rest(n,c,held-.1);assert.equal(runtime.prompt(c,0),'');rest(n,c,.2);assert.equal(runtime.prompt(c,0),'押して回す');
  }
});
test('all four mouths are shut while it turns, and nobody turns it with a mask in the hall',()=>{
  let masks=1;const n=night(rinzo,'shrine',{},{masksNear:()=>masks}),c=n.p.centre;assert.equal(n.runtime.prompt(c,0),'');masks=0;
  assert.ok(n.runtime.interact(c,0));assert.equal(n.runtime.gates('masks').length,4);assert.equal(n.runtime.state(0),2);for(const d of n.runtime.sightDoors)assert.equal(d.progress,0);
  for(let t=0;t<LEAD+QUARTER+.1;t+=DT)n.runtime.step(DT,c,0);assert.equal(n.runtime.gates('masks').length,2);assert.equal(n.runtime.sightDoors.filter(d=>d.progress===1).length,2);assert.equal(n.runtime.sightDoors.length,4);
  // Glass: bodies stop, eyes do not.
  const glass=night(door,'ultrareal');assert.equal(glass.runtime.sightDoors.length,0);assert.equal(glass.runtime.gates('visitor').length,2);
});
test('four quarters in a run are one reading, said once and rewarded with a rest',()=>{
  const n=night(rinzo,'shrine',{way:16}),c=n.p.centre;for(let i=0;i<5;i++){push(n,c);rest(n,c,PAWL+.1);}
  assert.deepEqual(n.said,['一巡。ひと通り読んだことになった。']);assert.deepEqual(n.rests,[60]);n.runtime.reset();assert.equal(n.runtime.state(0),0);
  // Nor does a new night wait for the pawl of the last one.
  push(n,c);n.runtime.reset();assert.equal(n.runtime.prompt(c,0),'押して回す');
});
test('when the pursuers know the house the pawl holds eight seconds flat',()=>{
  const n=night(rinzo,'shrine',{way:60}),c=n.p.centre;push(n,c);n.runtime.finale();rest(n,c,PAWL+.05);assert.equal(n.runtime.prompt(c,0),'押して回す');
  push(n,c);rest(n,c,PAWL+.05);assert.equal(n.runtime.prompt(c,0),'押して回す');
});
test('in the hotel, where the people walk, the pawl of the door holds until a walker is round one side of the court',()=>{
  // Out of one arm, half way round, into the next one; 2.05 m/s is the slower of the two when it hurries.
  for(const way of [32,48]){const n=night(door,'ultrareal',{way}),c=n.p.centre,walk=(way/2+20)/2.05;push(n,c);rest(n,c,walk);assert.equal(n.runtime.prompt(c,0),'',way+' m');rest(n,c,doorSeconds(way)-walk+.1);assert.equal(n.runtime.prompt(c,0),'押して回す');}
  assert.ok(doorSeconds(160)<=28);
});
test('whoever stands in a closing gate is out of it within .7 s and stands free',()=>{
  for(const [kind,stage] of [[rinzo,'shrine'],[door,'ultrareal']] as const)for(const plan of kind.plans)for(const who of ['visitor-low','masks'] as const){
    const n=night(kind,stage,{plan}),pin=n.p.point(0,plan.rows.length===4?-2:0);let worst=0;
    // The quarter itself: west and east close at once and stay shut only for its length, north and south stay shut.
    n.runtime.interact(pin,0);let tried=0;
    for(const gate of [...n.runtime.gates(who)])for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
      let p:Position={x:gate.minX+(gate.maxX-gate.minX)*i/6,z:gate.minZ+(gate.maxZ-gate.minZ)*j/6},t=0;
      // Between the pillars of the hall no body ever stood.
      if(n.plan.boxes.some(o=>inside(o,p)))continue;
      for(;t<2;t+=DT){const next=n.runtime.evict(p,DT,who);if(!next)break;p=next;}
      worst=Math.max(worst,t);tried++;assert.ok(![...n.plan.boxes,...n.runtime.gates(who)].some(o=>inside(o,p,BODY-.001)),'still held at '+p.x+','+p.z);
    }
    assert.ok(tried>40);assert.ok(worst<=.7,kind.name(stage)+' '+who+': '+worst.toFixed(2)+' s');
  }
});
test('the slot is open one way and shut the other, for a walking body',()=>{
  const go=(n:ReturnType<typeof night>,d:number,from:number)=>{const [dx,dz]=DIR[d];let p=n.p.point(0,0);p={x:p.x-dx*from,z:p.z-dz*from};for(let i=0;i<400;i++)p=stroll(p,dx,dz,.05,n.solid());const c=n.p.centre;return (p.x-c.x)*dx+(p.z-c.z)*dz;};
  const n=night(rinzo,'shrine');assert.ok(go(n,1,5)>5&&go(n,3,5)>5);assert.ok(go(n,0,5)<-2.2&&go(n,2,5)<-2.2);
  push(n,n.p.centre);assert.ok(go(n,0,5)>5&&go(n,2,5)>5);assert.ok(go(n,1,5)<-2.2&&go(n,3,5)<-2.2);
  assert.ok(go(night(door,'ultrareal'),1,9)>9);
});
test('stall: one mask reaches an endless turner within half a minute, wherever it starts',()=>{
  const PACE=8.1,arm=10;
  // The worst that can be: every neighbouring mouth is the longest way round, every arm has its stepping cell, and the
  // mask waits before the shut gate until the drum has come to rest.
  for(const way of [16,30,44,60])for(let start=0;start<4;start++)for(const early of [0,.5]){
    const n=night(rinzo,'shrine',{way},{masksNear:()=>near?1:0}),c=n.p.centre;let near=false,mouth=start,run=0,deep=0,caught=-1;
    for(let t=0;t<40&&caught<0;t+=DT){
      if(t>=early&&n.runtime.prompt(c,0))n.runtime.interact(c,0);n.runtime.step(DT,c,0);
      const state=n.runtime.state(0),open=(m:number)=>state<2&&(m%2===1)===(state===0);
      if(run>0){run-=PACE*DT;if(run<=0)mouth=(mouth+1)%4;}
      else if(open(mouth)){deep+=PACE*DT;if(deep>=arm+1.2)caught=t;}
      else if(state<2){if(deep>0)deep=Math.max(0,deep-PACE*DT);else run=way;}
      near=deep>arm;
    }
    assert.ok(caught>=0&&caught<=30,'way '+way+' from mouth '+start+': '+caught.toFixed(1)+' s');
  }
});
test('the drum goes round with whoever stands in it, also in a mirrored house, and comes to rest where it began',()=>{
  for(const [kind,stage] of [[rinzo,'shrine'],[door,'ultrareal']] as const)for(const plan of kind.plans){
    const n=night(kind,stage,{plan}),pin={x:0,z:plan.rows.length===4?-2:0},c=n.p.point(pin.x,pin.z),out=new Float32Array(16),angle=()=>{out.fill(0);out[0]=out[5]=out[10]=out[15]=1;n.runtime.pose(0,'drum',out);return Math.atan2(-out[2],out[0]);};
    let last=angle(),turned=0,yaw=0,p=c;n.runtime.interact(c,0);
    for(let t=0;t<LEAD+QUARTER+1;t+=DT){const ride=n.runtime.step(DT,p,0) as DrumRide|null;if(ride){yaw+=ride.yaw;p=ride;}const a=angle(),d=Math.atan2(Math.sin(a-last),Math.cos(a-last));assert.ok(Math.abs(d)<.09,'a jump of '+d);turned+=d;last=a;}
    assert.ok(Math.abs(turned-Math.PI/2)<1e-3);assert.ok(Math.abs(yaw-turned)<1e-3,'the head turns with the drum');assert.equal(out[14],pin.z);
  }
  // The camera counts its heading in the world: in a mirrored house the drum goes the other way round, and the head with it.
  for(let turn=0;turn<8;turn++){
    const n=night(rinzo,'shrine',{turn}),c=n.p.centre,out=new Float32Array(16),heading=()=>{out.fill(0);out[0]=out[5]=out[10]=out[15]=1;n.runtime.pose(0,'drum',out);const q=n.p.point(out[0],out[2]);return Math.atan2(q.x-c.x,q.z-c.z);},from=heading(),{yaw}=push(n,c),went=heading()-from;
    rest(n,c,1);assert.ok(Math.abs(Math.atan2(Math.sin(went-yaw),Math.cos(went-yaw)))<.02,'turn '+turn+': the drum '+went.toFixed(2)+', the head '+yaw.toFixed(2));assert.equal(Math.sign(yaw),turn<4?1:-1);
  }
  assert.ok(drumTurn(LEAD*.8)<0&&drumTurn(LEAD+QUARTER)>.9999&&drumTurn(LEAD+QUARTER*.5)<.5,'it starts heavily');assert.equal(drumRebound(1),0);
  for(let t=0,b=drumTurn(LEAD);t<=QUARTER;t+=.01){const a=drumTurn(LEAD+t);assert.ok(a>=b-1e-9);b=a;}
});
test('pushed while time stands still, the drum leaves the visitor where he is until time goes on',()=>{
  // `live` is 0 as long as a tool has stopped the night: the first step after the push carries nobody away.
  for(const still of [0,NaN]){const n=night(rinzo,'shrine'),c=n.p.centre,at={x:c.x+.2,z:c.z+1.1};assert.ok(n.runtime.interact(at,0));
    for(let i=0;i<3;i++){const ride=n.runtime.step(still,at,0) as DrumRide;assert.deepEqual([ride.x,ride.z,ride.yaw,ride.done],[at.x,at.z,0,false]);}
    let last:DrumRide|null=null;for(let i=0;i<120;i++)last=n.runtime.step(DT,last??at,0) as DrumRide|null??last;assert.ok(last!.done&&Math.hypot(last!.x-c.x,last!.z-c.z)<1e-6);assert.equal(n.runtime.state(0),1);}
});
test('whoever is caught in the turn wakes elsewhere and is not fetched back, and the drum still comes to rest',()=>{
  for(const [awake,floor] of [[{x:0,z:14},0],[null,4.8]] as const){
    const n=night(rinzo,'shrine'),c=n.p.centre,there=awake??c;n.runtime.interact(c,0);assert.ok(n.runtime.step(DT,c,0));n.runtime.release();
    for(let t=0;t<LEAD+QUARTER+.1;t+=DT){assert.equal(n.runtime.step(DT,there,floor),null);assert.equal(n.runtime.riding,false);}
    assert.equal(n.runtime.state(0),1);assert.equal(n.runtime.gates('visitor').length,2);
  }
});
test('at every angle the drum clears the boxes that stand about it and the beams over it',()=>{
  for(const stage of STAGES)for(const fine of [true,false])for(const s of drumParts({stage,fine,random:()=>.5})){
    const m=matrix(s),v=new THREE.Vector3();
    for(let k=0;k<8;k++){v.set(k&1?.5:-.5,k&2?.5:-.5,k&4?.5:-.5).applyMatrix4(m);const r=Math.hypot(v.x,v.z);assert.ok(v.y>0&&v.y<4.45,stage+' '+v.y);assert.ok(r<=(v.y<3.3?1.96:stage==='ultrareal'?2.045:2.42),stage+': '+r.toFixed(2)+' m out at '+v.y.toFixed(2));}
  }
});

// ---- The wheel --------------------------------------------------------------------------------------------------------------
const matrix=(s:MoverPart)=>new THREE.Matrix4().compose(new THREE.Vector3(...s.at??[0,0,0]),new THREE.Quaternion().setFromEuler(new THREE.Euler(...s.turn??[0,0,0],'ZYX')),new THREE.Vector3(...s.size));
test('the wheel turns seven times a minute about its own axle, and backwards where time is out of joint',()=>{
  const n=night(suisha,'shrine'),out=new Float32Array(16),at=(group:string)=>{out.fill(0);out[0]=out[5]=out[10]=out[15]=1;n.runtime.pose(0,group,out);const m=new THREE.Matrix4().fromArray(out);assert.ok(new THREE.Vector3(AXIS.x,AXIS.y,AXIS.z).applyMatrix4(m).distanceTo(new THREE.Vector3(AXIS.x,AXIS.y,AXIS.z))<1e-5);return Math.atan2(out[1],out[0]);};
  assert.equal(at('wheel'),0);rest(n,OPEN,1);const a=at('wheel');assert.ok(Math.abs(a-7*2*Math.PI/60)<.02);assert.ok(Math.abs(at('wheel-back')+a)<1e-6);assert.equal(at('water'),0);
  assert.ok(Math.abs(PADDLE-.536)<.001&&Math.abs(TURN/16-PADDLE)<1e-9);
  assert.ok(wheelParts({stage:'error',fine:true,random:()=>.5}).some(s=>s.group==='wheel-back'));
  // It hangs clear of the ground water, the beams of the passage and the walls of its pit.
  for(const stage of STAGES)for(const s of wheelParts({stage,fine:true,random:()=>.5}))if(s.group!=='water')for(let k=0;k<8;k++){const v=new THREE.Vector3(k&1?.5:-.5,k&2?.5:-.5,k&4?.5:-.5).applyMatrix4(matrix(s));assert.ok(Math.hypot(v.x-AXIS.x,v.y-AXIS.y)<2.24,stage+' '+Math.hypot(v.x-AXIS.x,v.y-AXIS.y));assert.ok(v.z>1.55&&v.z<3.3,stage+' z '+v.z);}
});
test('no reading of the clock stops the wheel for good or throws it off its axle',()=>{
  const n=night(suisha,'shrine'),out=new Float32Array(16),angle=()=>{out.fill(0);out[0]=out[5]=out[10]=out[15]=1;n.runtime.pose(0,'wheel',out);assert.ok(out.every(Number.isFinite));return Math.atan2(out[1],out[0]);};
  rest(n,OPEN,1);const before=angle();for(const bad of [NaN,Infinity,-Infinity,-3,0])n.runtime.step(bad,OPEN,0);assert.equal(angle(),before);
  n.runtime.step(1e6,OPEN,0);angle();const a=angle();rest(n,OPEN,.5);assert.ok(Math.abs(angle()-a)>.1,'it turns on');
});
test('near the wheel steps, doors and slams carry a quarter as far, and nothing else is changed by it',()=>{
  for(const turn of suisha.plans[0].turns){
    const n=night(suisha,'outer',{turn}),axis=n.p.point(AXIS.x,AXIS.z);
    for(let i=0;i<48;i++){const a=i/48*Math.PI*2,at=(r:number)=>n.runtime.hush(axis.x+Math.cos(a)*r,axis.z+Math.sin(a)*r);assert.equal(at(1),HUSHED);assert.equal(at(HUSH-1.4),HUSHED);assert.equal(at(HUSH+1.4),1);}
    // The factor is only ever asked for by the noise of the visitor: the plan drowns nothing else, and machines call at full strength.
    assert.deepEqual(n.p.plan.zones.map(z=>z.kind),['hush']);assert.equal(n.runtime.zone('loud',axis.x,axis.z),0);assert.equal(n.runtime.pace(axis),1);
  }
  const both=assemble([lay(suisha,'shrine'),{...lay(rinzo,'shrine',{at:{x:-30,z:3}}),index:1}],{stage:'shrine',seed:1}),c=context(),runtime=new StructureRuntime(both,c.ctx,[suisha,rinzo]),drum=both.placed[1].centre;
  assert.equal(runtime.hush(drum.x,drum.z),HUSHED);assert.ok(runtime.interact(drum,0));assert.equal(c.heard[0].radius,40);
});
test('the sluice waits behind its switch',()=>{
  const p=lay(suisha,'shrine'),rail=p.point(0,-1),c=context();assert.equal(SLUICE,false);assert.equal(wheelRule(p,c.ctx).prompt!(rail,0),'');
  const rule=wheelRule(p,c.ctx,true);assert.equal(rule.prompt!(rail,0),'樋をあける');assert.ok(rule.use!(rail,0));assert.equal(rule.state(),1);assert.deepEqual(c.heard.map(h=>[h.radius,h.limit,h.cause]),[[FLOOD.call,1,'sluice']]);
  let t=0;while(rule.state()===1){rule.step!(DT,rail,0);t+=DT;}assert.ok(Math.abs(t-FLOOD.open)<.1);while(!rule.prompt!(rail,0)){rule.step!(DT,rail,0);t+=DT;}assert.ok(Math.abs(t-FLOOD.open-FLOOD.refill)<.2);
});

// ---- Ways ------------------------------------------------------------------------------------------------------------------
test('every mouth is walked to every other as the gates allow, in every turn, and nobody gets stuck',()=>{
  const walk=(n:ReturnType<typeof night>,a:Position,b:Position)=>{let p={...a};for(let i=0;i<300&&Math.hypot(b.x-p.x,b.z-p.z)>.1;i++){const l=Math.hypot(b.x-p.x,b.z-p.z),s=Math.min(.08,l);p=stroll(p,(b.x-p.x)/l,(b.z-p.z)/l,s,n.solid());}return Math.hypot(b.x-p.x,b.z-p.z)<=.1;};
  const at=(c:readonly [number,number])=>({x:c[0]*4,z:c[1]*4});
  for(const {kind,stages} of KINDS)for(const plan of kind.plans)for(const turn of plan.turns){
    const n=night(kind,stages[0],{plan,turn}),floor=n.p.cells.filter(c=>c.floor),pin=n.p.point(0,plan.rows.length===4?-2:0),node=(c:{x:number;z:number})=>{const p=at([c.x,c.z]);return kind===suisha?{x:p.x,z:p.z}:p;};
    for(let quarter=0;quarter<(kind===suisha?1:2);quarter++){
      if(quarter)push(n,pin);
      for(const m of n.p.mouths)assert.ok(walk(n,at(m.lane),at(m.cell)),kind.id+' '+turn+': a mouth is shut');
      let ways=0;for(const c of floor)for(const [dx,dz] of DIR){const d=floor.find(o=>o.x===c.x+dx&&o.z===c.z+dz);if(!d)continue;assert.ok(n.plan.joined(c.x,c.z,d.x,d.z));if(walk(n,node(c),node(d)))ways++;else assert.ok(kind!==suisha,'the passage is free');}
      // Of the four arms of a drum two are joined to its middle, both ways round.
      if(kind!==suisha)assert.equal(ways,floor.length*2-2-4);
      for(const c of floor)for(let i=0;i<16;i++){let p=node(c);const a=i/16*Math.PI*2;for(let k=0;k<60;k++)p=stroll(p,Math.cos(a),Math.sin(a),.07,n.solid());assert.ok(!n.solid().some(o=>inside(o,p,BODY-.01)));}
    }
  }
});
test('the court of the hotel exists in both depths, with its door on the pin the plan was cut for',()=>{
  assert.equal(revolvingDoor.plan,courtPlan);assert.deepEqual(revolvingDoor.plans.map(p=>p.rows.length),[5,4]);
  for(const plan of revolvingDoor.plans){assert.equal(plan.rows[0].length,5);assert.equal(plan.mouths.length,4);const p=lay(door,'ultrareal',{plan}),pin=p.point(0,plan.rows.length===4?-2:0),cell=p.cells.find(c=>c.x*4===pin.x&&c.z*4===pin.z);assert.ok(cell?.floor&&cell.i===2);for(const b of [...plan.boxes,...plan.gates.flat()])assert.ok(b.maxY!<1.1);}
});

test('an arm of the hotel that found no lane is barred where the body stops, and costs nothing more',()=>{
  for(const plan of revolvingDoor.plans)for(let gone=0;gone<4;gone++)for(const mobile of [false,true]){
    const met=[0,1,2,3].filter(m=>m!==gone).map(mouth=>({mouth,stub:0})),r=raise(door,'ultrareal',mobile,{plan,met}),pin=plan.rows.length===4?-2:0,[dx,dz]=DIR[plan.mouths[gone][2]];
    assert.ok(r.tris<=(mobile?door.tris.phone:door.tris.high),r.tris+' triangles');
    // Nothing else stands within a pace of the pin's own axis at the height of a hand.
    const bar=(sx:number,sz:number)=>r.built.some(g=>{const at=g.getAttribute('position');for(let i=0;i<at.count;i++){const l=r.p.local(at.getX(i),at.getZ(i)),z=l.z-pin,d=l.x*sx+z*sz,s=Math.abs(l.x*sz-z*sx),y=at.getY(i);if(y>.85&&y<1&&d>2.05&&d<2.4&&s<1)return true;}return false;});
    for(const [sx,sz] of DIR)assert.equal(bar(sx,sz),sx===dx&&sz===dz,'arm '+sx+','+sz+' of '+plan.rows.length);
    // The body does stop there: between the drum and the bar is no way on.
    const n=night(door,'ultrareal',{plan,met});if(dx)push(n,n.p.point(0,pin));let p=n.p.point(0,pin);for(let i=0;i<200;i++)p=stroll(p,dx,dz,.05,n.solid());const l=n.p.local(p.x,p.z);assert.ok(l.x*dx+(l.z-pin)*dz<2.1);
  }
});

// ---- Two draws for everything that moves ----------------------------------------------------------------------------------------
function machines(stage:StageId,turn=0){
  const placed:Placed[]=[lay(rinzo,stage),{...lay(suisha,stage,{at:{x:-18,z:4},turn}),index:1}],plan=assemble(placed,{stage,seed:9}),kinds=[rinzo,suisha],runtime=new StructureRuntime(plan,context().ctx,kinds);
  return {plan,kinds,runtime,placed};
}
test('drum and wheel share two draws, stay under their ceiling, and sleep when nobody looks',()=>{
  for(const stage of STAGES)for(const mobile of [false,true]){
    const {plan,kinds,runtime,placed}=machines(stage),scene=new THREE.Scene(),movers=createMovers(scene,plan,kinds,(p,g,o)=>runtime.pose(p,g,o),{mobile}),what=stage+(mobile?' phone':' high');
    assert.ok(movers.parts<=MOST_PARTS&&movers.triangles<=(mobile?1400:2300),what+': '+movers.parts+' parts, '+movers.triangles+' triangles');assert.ok(scene.children.length<=2);
    const [drum,wheel]=placed,sees=(which:Placed|null)=>(x:number,z:number)=>!!which&&which.cells.some(c=>c.x*4===x&&c.z*4===z),beams=scene.children[0] as THREE.InstancedMesh;
    movers.update(drum.centre,72,sees(null));assert.equal(movers.drawn,0);
    movers.update(drum.centre,72,sees(drum));const only=movers.drawn;assert.ok(only>0&&only<movers.triangles);
    const still=beams.instanceMatrix.version;for(let i=0;i<5;i++)movers.update(drum.centre,72,sees(drum));assert.equal(beams.instanceMatrix.version,still,'a drum at rest uploads nothing');assert.equal(movers.moving(()=>true),false);
    runtime.interact(drum.centre,0);for(let i=0;i<30;i++)runtime.step(DT,drum.centre,0);movers.update(drum.centre,72,sees(drum));assert.ok(beams.instanceMatrix.version>still);assert.ok(movers.moving(()=>true));
    movers.update(wheel.centre,72,()=>true);assert.equal(movers.drawn,movers.triangles);runtime.step(DT,wheel.centre,0);movers.update(wheel.centre,72,()=>true);assert.ok(movers.moving((x,z)=>x===wheel.centre.x&&z===wheel.centre.z));
    movers.update({x:900,z:900},72,()=>true);assert.equal(movers.drawn,0);assert.equal(movers.moving(()=>true),false,'nobody redraws a shadow for a wheel out of reach');let shown=0;movers.rehearse(()=>{shown=movers.drawn;});assert.equal(shown,movers.triangles);
    movers.dispose();assert.equal(scene.children.length,0);
  }
});
test('mirrored houses turn no part inside out, and the same seed gives the same parts',()=>{
  for(const turn of [0,3,4,6]){const {plan,kinds}=machines('shrine',turn),a=moverGroups(plan,kinds,true),b=moverGroups(plan,kinds,true);
    for(const [i,g] of a.entries())for(const part of ['beam','lathe'] as const)for(const [k,piece] of g.pieces[part].entries()){assert.ok(new THREE.Matrix4().multiplyMatrices(g.base,piece.matrix).determinant()>0,'turn '+turn);assert.deepEqual([...piece.matrix.elements,...piece.trim],[...b[i].pieces[part][k].matrix.elements,...b[i].pieces[part][k].trim]);}}
});
test('the shaders of the movers find every place in the library they hook into',()=>{
  const {plan,kinds,runtime}=machines('shrine'),scene=new THREE.Scene(),movers=createMovers(scene,plan,kinds,(p,g,o)=>runtime.pose(p,g,o));let dry=0;
  for(const child of scene.children as THREE.InstancedMesh[]){
    const m=child.material as THREE.MeshStandardMaterial,lib=THREE.ShaderLib.standard,shader={uniforms:{...lib.uniforms},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader} as never as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(shader,null as never);assert.match(shader.vertexShader,/vMvTrim=aTrim/);assert.match(shader.fragmentShader,/mvBend/);dry+=Number(/vMvTrim\.z>5\.5&&vMvFace<1\.5\)discard/.test(shader.fragmentShader));assert.ok(shader.uniforms.mvClock);
    const depth=THREE.ShaderLib.depth,shade={uniforms:{...depth.uniforms},vertexShader:depth.vertexShader,fragmentShader:depth.fragmentShader} as never as THREE.WebGLProgramParametersWithUniforms;
    child.customDepthMaterial!.onBeforeCompile(shade,null as never);assert.match(shade.vertexShader,/aTrim/);assert.doesNotMatch(shade.vertexShader,/#include <begin_vertex>/);
  }
  assert.equal(dry,1,'falling water is drawn without the edges of its boards');
  for(const row of outlineRows([[0,0],[1,0],[1,1],[0,1]]))assert.ok(Math.abs(Math.hypot(row[2],row[3])-1)<1e-9);
  movers.dispose();
});

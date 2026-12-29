import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {STAIRS} from '../app/annex.ts';
import {CircusRuntime} from '../app/circus-runtime.ts';
import {MirrorInventory} from '../app/mirror-inventory.ts';
import {MINE_SPEED} from '../app/mountain-plan.ts';
import {createRules} from '../app/world-rules.ts';
import {RADIUS,SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {DIR} from '../app/structures/plan.ts';
import {cellCode} from '../app/structures/shell.ts';
import type {Placed} from '../app/structures/types.ts';
import {STAGES} from './house-bench.ts';
import {raisedPlace} from './raised-place.ts';

// Somebody who has never read a plan walks from the start through every structure of whole worlds, by the rules of the run and on
// his own feet: in at each mouth and out at each other, over every floor, and whatever offers itself to the hand is pressed.
const DT=.05,EYES=1.68;
/** Nobody's eyes may make such a leap in one step: metres on his feet, and on a ride, whose fastest is the slide down the rope. */
const JOLT=.34,PLUNGE=.9;
/** Seconds after which a way that does not open is not a way, and after which a machine that cannot be worked again is given up. */
const PATIENCE=2.4,WAIT=30;
const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),code=(p:Position)=>cellCode(Math.round(p.x/4),Math.round(p.z/4));
const cellOf=(c:number):Position=>({x:((c>>7)-64)*4,z:((c&127)-64)*4});
const STEPS=[128,1,-128,-1];

/** The run of raised-run.ts, with its machines within reach: the robot asks them where a gate stands just now. */
function night(stage:StageId,seed:number){
  const place=raisedPlace(stage,seed),{circusPlan,mirrorPickups}=place,camera=new THREE.PerspectiveCamera(),torch={visible:true};camera.rotation.order='YXZ';
  const circus=circusPlan&&new CircusRuntime(circusPlan,stage==='mountain'?{maxSpeed:MINE_SPEED,acceleration:8,braking:10}:undefined);
  const {surface,works}=createRules({...place,camera,mirrors:new MirrorInventory(mirrorPickups),torch,circus});return {place,w:surface,works,camera,torch};
}
function robot(stage:StageId,seed:number){
  const {w,camera,place,works,torch}=night(stage,seed),{layout}=place,plan=layout.structures,here=()=>camera.position;
  const nodes=new Set<number>(),open=new Map<number,number>(),shut=new Map<number,number>();let clock=0,still=0,height=NaN,worst=0,rode=false;
  // The two flights to the deck are no way from one place on the ground to another.
  const flight=(x:number,z:number)=>STAIRS.some(s=>x>=s.minX&&x<=s.maxX&&z>=s.minZ-2&&z<=s.maxZ);
  for(const c of layout.walked)if(!flight(c.x*4,c.z*4)&&!pointHits(place.obstacles,c.x*4,c.z*4,RADIUS))nodes.add(cellCode(c.x,c.z));
  /** The sides on which a cell is open as the house was built; what moves is asked anew each time. */
  const sides=(c:number)=>{let bits=open.get(c);if(bits===undefined){bits=0;const a=cellOf(c);for(let d=0;d<4;d++){const n=c+STEPS[d],b=cellOf(n);if(nodes.has(n)&&plan.joined(a.x/4,a.z/4,b.x/4,b.z/4)&&!segmentHits(place.obstacles,a.x,a.z,b.x,b.z))bits|=1<<d;}open.set(c,bits);}return bits;};
  const edge=(a:number,b:number)=>Math.min(a,b)*32768+Math.max(a,b),barred=(a:number,b:number)=>(shut.get(edge(a,b))??-1)>clock;
  /** Cells from here to one of the goals, or null. Machines count as they stand; doors and gates of the house only once they have been tried. */
  const route=(from:number,to:ReadonlySet<number>,within?:(cell:number)=>boolean)=>{
    const before=new Map([[from,-1]]),queue=[from],gates=works.gates('small');
    for(const a of queue){
      if(to.has(a)){const way:number[]=[];for(let c=a;c!==from;c=before.get(c)!)way.unshift(c);return way;}
      for(let d=0;d<4;d++)if(sides(a)>>d&1){const b=a+STEPS[d],p=cellOf(a),q=cellOf(b);if(before.has(b)||barred(a,b)||within&&!within(b)&&!to.has(b))continue;if(gates.length&&segmentHits(gates,p.x,p.z,q.x,q.z))continue;before.set(b,a);queue.push(b);}
    }
    return null;
  };
  const refused=()=>[...shut.keys()].map(k=>JSON.stringify([cellOf(Math.floor(k/32768)),cellOf(k%32768)])).join(' ');
  const where=()=>{const p=here(),n=plan.at(Math.round(p.x/4),Math.round(p.z/4));return `${stage} ${seed} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}${n<0?'':' in '+plan.placed[n].name+' '+JSON.stringify(plan.placed[n].local(p.x,p.z))}`;};
  const step=()=>{
    const caught=w.step(DT),p=here();clock+=DT;camera.rotation.y+=w.takeTurn!();w.drainCues();
    assert.ok(Number.isFinite(p.x+p.y+p.z+camera.rotation.y),where()+': nowhere');
    if(!w.riding)assert.ok(!pointHits(w.obstacles,p.x,p.z,RADIUS-.03),where()+': inside a wall');
    const floor=w.soundState().elevation,y=p.y+(floor<.5?place.raised(p.x,p.z)??0:0),jolt=Math.abs(y-height);height=y;
    const falls=w.riding||rode;rode=w.riding;if(jolt>worst&&!caught&&!falls)worst=jolt;assert.ok(!(jolt>(falls?PLUNGE:JOLT))||caught,`${where()}: the eyes leap ${jolt.toFixed(2)} m`);
    return caught;
  };
  /** One step of the legs towards a point. */
  const tread=(to:Position,running=true)=>{
    const p=here(),dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)||1,pace=Math.min(running&&!w.crouching&&w.canRun()?SPRINT_SPEED:WALK_SPEED,d/DT),yaw=camera.rotation.y,sx=dx/d*pace,sz=dz/d*pace;
    const v={x:sx*Math.cos(yaw)-sz*Math.sin(yaw),z:sx*Math.sin(yaw)+sz*Math.cos(yaw)},from={x:p.x,z:p.z};
    const at=stage==='ultrareal'?w.move(v.x/pace,v.z/pace,yaw,running&&!w.crouching,DT):w.travel(v,yaw,running&&!w.crouching&&w.canRun(),DT);
    p.set(at.x,at.y,at.z);still=apart(p,from)<pace*DT*.1?still+1:0;return step();
  };
  const crawls=(c:number)=>{const n=plan.at((c>>7)-64,(c&127)-64);return n>=0&&!!plan.placed[n].plan.crawl;};
  /** Walks to a neighbour cell. False when something stands in the way that no hand opens. */
  const enter=(next:number)=>{
    const from=code(here()),to=cellOf(next),low=crawls(next)||crawls(from);let blocked=0;
    if(w.crouching!==low&&!(w.crouching&&!low))w.toggleCrouch();
    while(apart(here(),to)>.3){
      if(tread(to))return false;
      if(still>1){const f=w.focus();if(f?.kind==='door'&&f.verb==='開ける')w.press();blocked+=DT;}
      if(blocked>PATIENCE){shut.set(edge(from,next),clock+60);return false;}
    }
    if(w.crouching&&!crawls(next))w.toggleCrouch();return true;
  };
  /** On foot to the nearest of these cells. */
  const go=(goals:Iterable<number>,within?:(cell:number)=>boolean)=>{
    const to=new Set(goals);let again=0;
    for(let tries=0;tries<40;tries++){
      const from=code(here()),way=route(from,to,within);
      // A door that did not open at once is asked again before the way counts as closed.
      if(!way){if(!shut.size||again++>2)return false;shut.clear();continue;}
      if(!way.length){while(apart(here(),cellOf(from))>.4)tread(cellOf(from),false);return true;}
      // Off the line between two cells one first goes back to the middle of the own one.
      if(apart(here(),cellOf(from))>.5&&!pointHits(w.obstacles,cellOf(from).x,cellOf(from).z,RADIUS))for(let n=0;n<30&&apart(here(),cellOf(from))>.3;n++)tread(cellOf(from),false);
      for(const c of way)if(!enter(c))break;
      if(to.has(code(here()))&&apart(here(),cellOf(code(here())))<.5)return true;
    }
    return false;
  };
  const start=(mode:'gallery'|'normal')=>{w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);height=NaN;camera.position.set(0,EYES,14);step();};
  return {w,camera,place,torch,plan,works,refused,here,go,route,tread,step,start,where,nodes,get worst(){return worst;},get clock(){return clock;},forget(){height=NaN;}};
}
type Robot=ReturnType<typeof robot>;
const lanes=(p:Placed)=>p.mouths.map(m=>cellCode(m.lane[0],m.lane[1]));
const own=(r:Robot,p:Placed)=>(c:number)=>r.plan.at((c>>7)-64,(c&127)-64)===p.index;
/** What the hand is offered where he stands, if it belongs to a structure. */
const offered=(r:Robot)=>{const f=r.w.focus();return f?.kind==='mechanism'?f.detail:'';};
/** Presses, rides to the end, and stands on a floor from which the whole house can be reached. */
function use(r:Robot,home:number,pressing=true){
  const {w}=r,before=offered(r);if(pressing)assert.equal(w.press(),'mechanism',r.where()+': '+before);
  let t=0;do{r.step();t+=DT;assert.ok(t<20,r.where()+': a ride without an end');}while(w.riding);
  for(let n=0;n<14;n++)r.step();
  // Whoever is hoisted a storey up goes down by the house's own stairs, which is not the business of this file: the night begins anew.
  if(w.soundState().elevation>=.5){assert.ok(w.soundState().elevation>4,r.where()+': between two storeys');r.start('gallery');return;}
  assert.ok(r.route(code(r.here()),new Set([home])),`${r.where()}: no way home after ${before}`);
}
/** In at every mouth, out at every other, over every floor. */
function explore(r:Robot,p:Placed,used:Set<string>){
  const home=cellCode(0,3),mouths=lanes(p),inside=own(r,p),floors=p.cells.filter(c=>c.floor&&r.nodes.has(cellCode(c.x,c.z))).map(c=>cellCode(c.x,c.z)),name=`${r.where()} → ${p.name}`;
  assert.ok(r.go(mouths),name+': not reached on foot; shut were '+r.refused());
  const press=()=>{const text=offered(r);if(!text||used.has(p.index+text)||r.w.soundState().elevation>.5)return false;used.add(p.index+text);use(r,home);return true;};
  const met=new Set<number>();
  for(const lane of mouths){
    // From the lane before it into the first cell, and on over whatever has not been trodden yet.
    if(!r.go([lane]))assert.fail(`${r.where()}: the mouth at ${JSON.stringify(cellOf(lane))} of ${p.name} is not reached`);
    for(const c of floors){
      if(met.has(c))continue;if(!r.route(code(r.here()),new Set([c]),inside))continue;
      if(!r.go([c],inside))assert.fail(`${r.where()}: ${p.name} does not let him through to ${JSON.stringify(p.local(cellOf(c).x,cellOf(c).z))}`);
      met.add(c);if(press()&&!inside(code(r.here())))break;
    }
    const {drop}=p.plan;if(!drop)continue;
    // The gap in the rail is no cell of its own.
    const [x,z,d]=drop.edge,brink=p.point(x-DIR[d][0]*1.2,z-DIR[d][1]*1.2);
    if(used.has(p.index+drop.prompt)||!r.go([code(brink)]))continue;
    // Whoever is offered something else there (the bell, before the rope beside it) does that first; whoever is offered nothing leans on.
    used.add(p.index+drop.prompt);let left=false;
    for(let tries=0;tries<4&&!left;tries++){
      for(let n=0;n<60&&apart(r.here(),brink)>.25;n++)r.tread(brink,false);const text=offered(r);if(!text)break;use(r,home);left=text===drop.prompt;
    }
    if(!left){const over=p.point(x+DIR[d][0]*2,z+DIR[d][1]*2);for(let n=0;n<80&&!r.w.riding;n++)r.tread(over,false);assert.ok(r.w.riding,r.where()+': no way down');use(r,home,false);}
  }
  // A machine that stood across the way lets everybody through in its next position.
  for(let turn=0;turn<4&&floors.some(c=>!met.has(c));turn++)for(const lane of mouths){if(!r.go([lane]))continue;for(const c of floors)if(!met.has(c)&&r.route(code(r.here()),new Set([c]),inside)&&r.go([c],inside))met.add(c);}
  assert.deepEqual(floors.filter(c=>!met.has(c)).map(c=>p.local(cellOf(c).x,cellOf(c).z)),[],name+': floors nobody gets to');
  // From the middle of it out into every lane, each time as the machine stands.
  for(const lane of mouths){
    const from=floors.find(c=>r.route(c,new Set([lane]),inside));
    if(from===undefined){assert.ok(p.plan.gates.length,`${name}: no way out to ${JSON.stringify(cellOf(lane))}`);continue;}
    assert.ok(r.go([from])&&r.go([lane],inside),`${r.where()}: ${p.name} keeps him`);
  }
  // Down a drop there is no way back but the long one, and there has to be one.
  assert.ok(r.route(code(r.here()),new Set([home])),`${r.where()}: locked in behind ${p.name}`);
}

for(const stage of STAGES)test(`${stage}: from the start on foot through every structure of the house, in at each mouth and out again`,t=>{
  for(const seed of [1,2,5,17]){
    const r=robot(stage,seed),used=new Set<string>();r.start('gallery');
    // 遠い家 has no mouth: it is a house one sees and never gets to.
    for(const p of r.plan.placed)if(p.mouths.length)explore(r,p,used);
    assert.ok(r.go([cellCode(0,3)]),r.where()+': no way back to the start');
    t.diagnostic(`${stage} ${seed}: ${r.plan.placed.map(p=>p.kind).join(' ')} · ${Math.round(r.clock)} s · ${[...used].map(u=>u.replace(/^\d+/,'')).join(' ')} · eyes ${r.worst.toFixed(2)} m`);
  }
});

/** Seconds of a night after which somebody who never leaves a machine or a hiding place has been found there. */
/** The question is whether a place is safe for good, not how soon a round leads by: any new wall in the house moves that by a minute or two. In
 * the hotel everybody walks, and there are few of them. */
const FOUND=420,FOUND_IN_THE_HOTEL=720;
/** Stays in a structure for good, pressing whatever offers itself, and says after how many seconds he was caught. No mask gets into
 * a wall or a closed gate meanwhile. */
function haunt(r:Robot,p:Placed,low:boolean,seconds=FOUND){
  const {w,here,works,place}=r,{actors}=place.enemies,far=(c:number)=>apart(cellOf(c),p.centre);
  const spot=cellOf(p.cells.map(c=>cellCode(c.x,c.z)).filter(c=>r.nodes.has(c)).sort((a,b)=>far(a)-far(b))[0]);here().set(spot.x,EYES,spot.z);r.forget();if(w.crouching!==low)w.toggleCrouch();r.torch.visible=!low;
  let turns=0;for(let t=0,n=0;t<seconds;t+=DT,n++){
    if(w.focus()?.kind==='mechanism'&&w.press()==='mechanism')turns++;
    if(!w.riding){const at=w.move(0,0,r.camera.rotation.y,false,DT);here().set(at.x,at.y,at.z);}
    if(r.step())return {t,turns};
    if(n%4===0)for(const e of actors)if(!e.dormant&&e.floor<.5&&(e.wakeIn??0)<=0)assert.ok(!pointHits(place.obstacles,e.position.x,e.position.z,.12)&&!pointHits(works.gates('small'),e.position.x,e.position.z,.05),`${r.where()}: ${e.kind} stands in timber at ${e.position.x.toFixed(2)}, ${e.position.z.toFixed(2)}`);
  }
  return {t:Infinity,turns};
}
for(const [stage,seed,kind,low] of [['shrine',1,'rinzo',false],['mountain',1,'rinzo',false],['ultrareal',1,'rinzo',false],['shrine',2,'azekura',true],['abyss',17,'azekura',true],['mountain',2,'narabi',false],['abyss',1,'suisha',false]] as const)
  test(`hunted in ${stage}: whoever ${low?'lies':'stays'} in ${kind} for good is reached there, wakes elsewhere, and the night after that begins as the first`,t=>{
    const r=robot(stage,seed),p=r.plan.placed.find(q=>q.kind===kind)!;r.start('normal');const dusk=r.works.snapshot(),said:string[]=[];
    for(let run=0;run<2;run++){
      const limit=stage==='ultrareal'?FOUND_IN_THE_HOTEL:FOUND,{t:after,turns}=haunt(r,p,low,limit);said.push(`${Math.round(after)} s${turns?' and '+turns+' turns':''}`);assert.ok(after<Infinity,`${r.where()}: nobody finds him in ${limit} s`);
      assert.ok(!r.w.riding&&apart(r.here(),p.centre)>8,r.where()+': he wakes where he was caught');r.forget();for(let n=0;n<40;n++)r.step();
      assert.ok(r.route(code(r.here()),new Set([cellCode(0,3)])),r.where()+': he wakes behind a shut gate');
      r.start('normal');assert.deepEqual(r.works.snapshot(),dusk,'the second night');
    }
    t.diagnostic(`${stage} ${seed} ${kind}: caught after ${said.join(', ')}`);
  });

/** One picture as the hands make it: legs, camera, step, and what a machine has turned the visitor by. */
function pressed(stage:StageId,seed:number){
  const r=robot(stage,seed),{w,camera,plan,place}=r,p=plan.placed.find(q=>q.kind==='rinzo')!,mid=p.plan.rows.length===4?p.point(0,-2):p.centre,quiet=place.enemies as unknown as {update:()=>boolean};
  const frame=(dt=DT)=>{const at=w.move(0,0,camera.rotation.y,false,dt);camera.position.set(at.x,at.y,at.z);const caught=w.step(dt),turned=w.takeTurn!();camera.rotation.y+=turned;return {caught,turned};};
  // Nobody comes: these are about the hand on the machine alone.
  const begin=()=>{r.start('normal');quiet.update=()=>false;camera.position.set(mid.x,EYES,mid.z);camera.rotation.set(0,0,0);frame();assert.equal(w.focus()?.kind,'mechanism');};
  return {...r,mid,frame,begin,quiet};
}
for(const [stage,seed] of [['shrine',1],['ultrareal',1]] as const)test(`${stage}: a hand on the drum while he crouches, while time stands still, and when he is caught in the turn`,()=>{
  const {w,camera,mid,frame,begin,quiet}=pressed(stage,seed);
  for(const fps of [20,60,144]){
    begin();w.toggleCrouch();for(let n=0;n<fps;n++)frame(1/fps);assert.ok(camera.position.y<1.2,'he crouches');
    let last=camera.position.y,worst=0;assert.equal(w.press(),'mechanism');for(let n=0;n<fps*3;n++){frame(1/fps);worst=Math.max(worst,Math.abs(camera.position.y-last)*fps);last=camera.position.y;}
    assert.ok(worst<9,`${fps} fps: he straightens up at ${worst.toFixed(1)} m/s`);assert.ok(Math.abs(last-EYES)<.02&&!w.riding,'upright at the end');
  }
  begin();assert.ok(w.stopTime());frame();assert.notEqual(w.focus()?.kind,'mechanism','a machine offers itself in stopped time');assert.notEqual(w.press(),'mechanism');for(let n=0;n<20;n++){frame();assert.ok(!w.riding,'held by a machine that stands still');}
  for(let n=0;n<400&&w.timeStopped;n++)frame();frame();assert.equal(w.focus()?.kind,'mechanism','afterwards it offers itself again');
  begin();assert.equal(w.press(),'mechanism');for(let n=0;n<12;n++)frame();assert.ok(w.riding);
  // On a turning drum time cannot be stopped: he would hang in the turn until it runs on.
  assert.equal(w.stopTime(),false);assert.ok(!w.timeStopped&&w.riding,'and the clock is not spent');
  // One more bit of the turn is owed when he is taken.
  quiet.update=()=>true;const {caught,turned}=frame();quiet.update=()=>false;assert.ok(caught&&!w.riding&&apart(camera.position,mid)>8);
  let after=turned;for(let n=0;n<40;n++)after+=frame().turned;assert.equal(after,0,'the turn goes on where he wakes');
});

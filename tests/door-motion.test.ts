import test from 'node:test';import assert from 'node:assert/strict';
import {DoorHands,frontDoor,HANDS,type DoorEvent,type DoorLeaf,type HandsInput} from '../app/door-motion.ts';
import {Locomotion,worldVelocity} from '../app/locomotion.ts';
import {movePlayer,SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import {Doors,segmentBlocked} from '../app/shrine-gameplay.ts';
import type {DoorSpec} from '../app/shrine-layout.ts';
const spec=(o:Partial<DoorSpec>={}):DoorSpec=>({id:'d',x:0,z:0,alongX:false,room:'r',...o});
type Rig={hands:DoorHands;leaves:DoorLeaf[];p:Position;t:number;events:(DoorEvent&{t:number})[];step:(wish:Position,o?:Partial<HandsInput>&{press?:boolean;yaw?:number})=>void};
/** One player, real leaves, real collision, in the order of a world step: body, hands, travel, leaves. */
const rig=(specs:DoorSpec[],p:Position,dt:number):Rig=>{
 const doors=new Doors(specs),leaves=doors.states.map(d=>Object.assign(d,{speed:2})) as DoorLeaf[],hands=new DoorHands();
 const r:Rig={hands,leaves,p,t:0,events:[],step(wish,o={}){
  const blocked=(to:Position)=>segmentBlocked(r.p,to,doors.frames),i:HandsInput={player:r.p,wish,floor:0,crouching:false,held:false,leaves,bodies:[],blocked,...o};
  const yaw=o.yaw??Math.atan2(-wish.x,-wish.z),front=()=>frontDoor(leaves,r.p,yaw,-Math.sin(yaw)*wish.x-Math.cos(yaw)*wish.z,blocked,0);
  const act=(e:DoorEvent|null)=>{if(!e)return;e.leaf.open=e.open;e.leaf.speed=e.speed;r.events.push({...e,t:r.t});};
  if(o.press)act(hands.press(i,front()));
  act(hands.step(dt,{...i,front:hands.waiting?front():null}));
  r.p=movePlayer(r.p,wish.x*hands.pace/SPRINT_SPEED,wish.z*hands.pace/SPRINT_SPEED,0,true,dt,[...doors.frames,...doors.blockers()]);
  for(const d of leaves){const target=Number(d.open);d.progress+=Math.sign(target-d.progress)*Math.min(Math.abs(target-d.progress),dt*d.speed);}
  r.t+=dt;
 }};
 return r;
};
const heading=(deg:number,speed:number):Position=>({x:Math.cos(deg*Math.PI/180)*speed,z:Math.sin(deg*Math.PI/180)*speed});
const withoutDoor=(p:Position,v:Position,dt:number)=>{let t=0;while(p.x<3){p=movePlayer(p,v.x/SPRINT_SPEED,v.z/SPRINT_SPEED,0,true,dt,[]);t+=dt;}return t;};
test('a sprint goes through a shut door at 0, 20 and 40° and loses a frame at most, at 20 to 144 Hz',()=>{
 for(const fps of [20,30,60,144])for(const deg of [0,20,40,-40])for(const alongX of [false,true])for(let phase=0;phase<12;phase++){
  const dt=1/fps,v=heading(deg,SPRINT_SPEED),back=5+phase*SPRINT_SPEED*dt/12,start={x:-back*Math.cos(deg*Math.PI/180),z:-back*Math.sin(deg*Math.PI/180)};
  const swap=(q:Position)=>alongX?{x:q.z,z:q.x}:q,r=rig([spec({alongX})],swap(start),dt),depth=()=>alongX?r.p.z:r.p.x;
  while(depth()<3&&r.t<3)r.step(swap(v));
  const free=withoutDoor(start,v,dt);assert.ok(r.t-free<=dt+1e-6,`${fps} Hz ${deg}°: ${((r.t-free)*1000).toFixed(0)} ms behind a run without a door`);
  assert.deepEqual(r.events.map(e=>[e.force,e.open,e.speed]),[['shoulder',true,8]]);
 }
});
test('a start from rest right at the door still bursts it, without a press',()=>{
 const r=rig([spec()],{x:-1.2,z:0},1/60),l=new Locomotion();while(r.p.x<2&&r.t<3){const v=l.step(0,-1,true,true,1/60);r.step(worldVelocity(v,-Math.PI/2));}assert.ok(r.t<.6,'through after '+r.t);assert.equal(r.events[0].force,'shoulder');
});
test('a path along the wall, into the jamb, through a wall or too steep opens nothing',()=>{
 for(const [p,v] of [[{x:-.7,z:-4},heading(90,SPRINT_SPEED)],[{x:-.7,z:-4},heading(61,SPRINT_SPEED)],[{x:-3,z:1.7},heading(0,SPRINT_SPEED)],[{x:-3,z:0},heading(180,SPRINT_SPEED)]] as const){const r=rig([spec()],p,1/60);for(let i=0;i<60;i++)r.step(v);assert.deepEqual(r.events,[]);}
 const r=rig([spec()],{x:-3,z:0},1/60);for(let i=0;i<60;i++)r.step(heading(0,SPRINT_SPEED),{blocked:()=>true});assert.deepEqual(r.events,[]);
 const upstairs=rig([spec({floor:4.8})],{x:-3,z:0},1/60);for(let i=0;i<30;i++)upstairs.step(heading(0,SPRINT_SPEED));assert.deepEqual(upstairs.events,[]);
});
test('a door already sliding is only burst if the runner would catch it',()=>{
 const far=rig([spec()],{x:-6,z:0},1/60);far.step(heading(0,SPRINT_SPEED),{press:true});assert.equal(far.events.length,0,'out of reach');
 for(const [x,forces] of [[-5.3,['slide']],[-3,['slide','shoulder']]] as const){const r=rig([spec()],{x,z:0},1/60);r.step(heading(0,SPRINT_SPEED),{press:true});while(r.p.x<2&&r.t<2)r.step(heading(0,SPRINT_SPEED));assert.deepEqual(r.events.map(e=>e.force),forces);assert.ok(r.t<(2-x)/SPRINT_SPEED+.05);}
});
test('walking opens after .16 s of leaning, silently; a brush does not',()=>{
 for(const fps of [20,60,144]){const r=rig([spec()],{x:-1.2,z:.3},1/fps);let touch=-1;while(!r.events.length&&r.t<3){if(touch<0&&-r.p.x-HANDS.touch<=HANDS.push.gap)touch=r.t;r.step(heading(0,WALK_SPEED));}
  assert.equal(r.events[0].force,'slide');assert.equal(r.events[0].speed,2);assert.ok(r.events[0].t-touch>=.16-1/fps-1e-9&&r.events[0].t-touch<=.16+1/fps+1e-9,fps+': '+(r.events[0].t-touch));}
 const brush=rig([spec()],{x:-.6,z:0},1/60);for(let i=0;i<60;i++)brush.step(i%9<8?heading(0,WALK_SPEED):heading(180,.2));assert.deepEqual(brush.events,[]);
 const low=rig([spec()],{x:-.6,z:0},1/60);for(let i=0;i<20;i++)low.step(heading(0,WALK_SPEED/2),{crouching:true});assert.equal(low.events[0].speed,1.2);
 const steep=rig([spec()],{x:-.6,z:0},1/60);for(let i=0;i<20;i++)steep.step(heading(55,WALK_SPEED));assert.deepEqual(steep.events,[]);
});
const openDoor=(x:number,dt=1/60)=>{const r=rig([spec()],{x,z:0},dt);r.leaves[0].open=true;r.leaves[0].progress=1;return r;};
test('held through a doorway it shuts behind you, only once you are .74 m past',()=>{
 for(const [speed,force,rate] of [[WALK_SPEED,'slide',2],[SPRINT_SPEED,'slam',6]] as const){
  const r=openDoor(-1);while(!r.events.length&&r.t<2){assert.equal(r.hands.pace,1);r.step(heading(0,speed),{held:true});}
  const e=r.events[0];assert.deepEqual([e.open,e.force,e.speed],[false,force,rate]);assert.ok(r.p.x>HANDS.behind.clear&&r.p.x<HANDS.behind.clear+speed/60*2+1e-6);
  assert.equal(r.hands.pace,force==='slam'?.55:1);for(let i=0;i<19;i++)r.step(heading(0,speed));assert.equal(r.hands.pace,1);assert.equal(r.events.length,1,'and stays shut');assert.equal(r.leaves[0].progress,force==='slam'?0:r.leaves[0].progress);
 }
 const late=openDoor(-.05);for(let i=0;i<60;i++)late.step(heading(0,1),{held:i>=18&&i<22});assert.equal(late.events.length,1,'taken hold of .3 s after');
 const never=openDoor(-.05);for(let i=0;i<60;i++)never.step(heading(0,1),{held:i>=28&&i<32});assert.equal(never.events.length,0,'.4 s after, without a press');
 const idle=openDoor(-1);for(let i=0;i<60;i++)idle.step(heading(0,SPRINT_SPEED));assert.deepEqual(idle.events,[]);
});
test('a press 1.1 s after the crossing still shuts it, at 1.3 s no more; it also waits for the hip',()=>{
 for(const [after,count] of [[.05,1],[1.1,1],[1.3,0]] as const){const r=openDoor(-.01),away=heading(0,2.4);let i=0;for(;i<Math.round(after*60)+1;i++)r.step(away,{yaw:-Math.PI/2});assert.equal(r.hands.behind!==null,count===1);r.step(away,{press:true,yaw:-Math.PI/2});for(let k=0;k<20;k++)r.step(away,{yaw:-Math.PI/2});assert.equal(r.events.length,count,after+' s');if(count)assert.equal(r.events[0].open,false);}
 const run=openDoor(-.01);for(let i=0;i<40;i++)run.step(heading(0,SPRINT_SPEED));assert.equal(run.hands.behind,null,'out of arm\'s reach');
});
test('a mask in the leaf wins: nothing moves and nothing is paid',()=>{
 for(const [body,shut] of [[{x:-.5,z:.4,floor:0},false],[{x:-.7,z:.4,floor:0},true],[{x:-.5,z:.4,floor:4.8},true],[{x:-.5,z:3,floor:0},true]] as const){const r=openDoor(-1);for(let i=0;i<40;i++)r.step(heading(0,SPRINT_SPEED),{held:true,bodies:[body]});assert.equal(r.events.length,Number(shut));if(!shut)assert.equal(r.hands.pace,1);}
});
test('a runner never shuts the door in their own face: the press waits for the other side',()=>{
 const r=openDoor(-4);r.step(heading(0,SPRINT_SPEED),{press:true});assert.equal(r.events.length,0);while(r.p.x<2)r.step(heading(0,SPRINT_SPEED));assert.deepEqual(r.events.map(e=>e.force),['slam']);
 const walk=openDoor(-2);walk.step(heading(0,WALK_SPEED),{press:true});assert.deepEqual(walk.events.map(e=>[e.open,e.force]),[[false,'slide']]);
 const stale=openDoor(-4);stale.step(heading(0,SPRINT_SPEED),{press:true});for(let i=0;i<100;i++)stale.step({x:0,z:0});while(stale.p.x<2)stale.step(heading(0,SPRINT_SPEED));assert.deepEqual(stale.events,[]);
});
test('a press into nothing lives 200 ms and is then forgotten',()=>{
 for(const [x,opens] of [[-6.2,true],[-9,false]] as const){const r=rig([spec()],{x,z:0},1/60);r.step(heading(0,SPRINT_SPEED),{press:true});assert.equal(r.hands.waiting,true);while(r.p.x<-3)r.step(heading(0,SPRINT_SPEED));assert.equal(r.events.length,Number(opens));assert.equal(r.hands.waiting,false);}
});
test('hinged hotel doors answer the key only',()=>{
 const r=rig([spec({opening:1.35})],{x:-1.5,z:0},1/60);for(let i=0;i<60;i++)r.step(heading(0,SPRINT_SPEED));assert.equal(r.events.length,0);
 r.step(heading(0,WALK_SPEED),{press:true});assert.equal(r.events[0].open,true);const s=openDoor(-1);s.leaves[0].spec.opening=1.35;for(let i=0;i<60;i++)s.step(heading(0,WALK_SPEED),{held:true});assert.deepEqual(s.events,[]);
});
test('no door is crossed by a lift, a cart or a waking point, and reset forgets everything',()=>{
 const r=openDoor(-3);r.step({x:0,z:0});r.p={x:3,z:0};r.step({x:0,z:0},{held:true});assert.equal(r.hands.behind,null);
 const s=openDoor(-.1);for(let i=0;i<5;i++)s.step(heading(0,WALK_SPEED));assert.ok(s.hands.behind);s.hands.reset();assert.equal(s.hands.behind,null);assert.equal(s.hands.pace,1);assert.equal(s.hands.waiting,false);
});
test('the door in front: near beats far, looked at beats beside, walls and backs do not count',()=>{
 const leaf=(o:Partial<DoorSpec>):DoorLeaf=>({spec:spec(o),open:false,progress:0,speed:2}),p={x:0,z:0},no=()=>false,ahead=leaf({id:'ahead',z:-3,alongX:true}),beside=leaf({id:'beside',x:-1.2,z:-1.5}),behind=leaf({id:'behind',z:2,alongX:true});
 assert.equal(frontDoor([behind,beside,ahead],p,0,0,no)?.spec.id,'beside');assert.equal(frontDoor([behind,beside,ahead],p,-.5,0,no)?.spec.id,'ahead');
 assert.equal(frontDoor([behind],p,0,0,no),null);assert.equal(frontDoor([leaf({z:1.3,alongX:true})],p,0,0,no)?.spec.z,1.3,'at the back but within arm\'s reach');
 const far=leaf({z:-5.3,alongX:true});assert.equal(frontDoor([far],p,0,0,no),null);assert.equal(frontDoor([far],p,0,SPRINT_SPEED,no),far);assert.equal(frontDoor([ahead],p,0,0,()=>true),null);
 assert.equal(frontDoor([ahead],p,0,0,no,4.8),null);assert.equal(frontDoor([leaf({z:0,alongX:true})],p,0,NaN,no)?.spec.z,0);
});
test('broken numbers move no door',()=>{const r=openDoor(-1);r.leaves[0].open=false;r.leaves[0].progress=0;assert.equal(r.hands.step(NaN,{player:r.p,wish:{x:NaN,z:0},floor:0,crouching:false,held:true,leaves:r.leaves,bodies:[],blocked:()=>false}),null);});

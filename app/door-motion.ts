import type {Position} from './movement.ts';
import type {DoorSpec} from './shrine-layout.ts';
export type DoorLeaf={spec:DoorSpec;open:boolean;progress:number;speed:number};
/** `wish`: the body's own velocity in the world (m/s), before walls and before `pace`. `held`: 使う is down. `blocked`: a wall, not a leaf, between the player and that point.
 * `front`: only read while `waiting`, so that nobody has to look for a door on every step. */
export type HandsInput={player:Position;wish:Position;floor:number;crouching:boolean;held:boolean;leaves:readonly DoorLeaf[];bodies:readonly {x:number;z:number;floor:number}[];blocked:(to:Position)=>boolean;front?:DoorLeaf|null};
export type DoorEvent={leaf:DoorLeaf;open:boolean;force:'slide'|'shoulder'|'slam';speed:number};
/** Metres, seconds, m/s; leaf speeds in openings per second. `touch` = half a leaf plus the body, `passable` = where Doors stops blocking. */
export const HANDS={
 run:6,touch:.55,passable:.92,
 shoulder:{cone:.5,lead:.15,side:1.3,speed:8},
 push:{wish:.3,cone:.64,gap:.16,side:1.2,hold:.16,speed:2,crouched:1.2},
 behind:{clear:.74,far:3.6,window:1.2,grace:.35,armed:1.5,side:1.5,stride:2.5,slide:2,slam:6,slow:.55,slowFor:.30},
 body:{near:.6,side:1.9},
 reach:{still:3.4,perSpeed:.22,close:1.4,cone:.5,turn:1.6,edge:1.25},
 keep:.2,
} as const;
const normalTo=(d:DoorSpec,p:Position)=>d.alongX?p.z-d.z:p.x-d.x;
const alongOf=(d:DoorSpec,p:Position)=>d.alongX?p.x-d.x:p.z-d.z;
const sameFloor=(d:DoorSpec,floor:number)=>Math.abs((d.floor??0)-floor)<.5;
/** Which door a press means. Nearest is not enough: in a corridor the nearest one is often beside the shoulder,
 * so a door off the view has to be much closer to win. `ahead` is the speed towards it, because a runner must be asked earlier. */
export function frontDoor(leaves:readonly DoorLeaf[],player:Position,yaw:number,ahead:number,blocked:(to:Position)=>boolean,floor?:number):DoorLeaf|null{
 const r=HANDS.reach,far=r.still+r.perSpeed*Math.max(0,Number.isFinite(ahead)?ahead:0),fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 let best:DoorLeaf|null=null,score=Infinity;
 for(const leaf of leaves){
  const d=leaf.spec;if(floor!==undefined&&!sameFloor(d,floor))continue;
  const edge=d.opening?d.opening/2-.08:r.edge,side=alongOf(d,player),slip=Math.max(-edge,Math.min(edge,side))-side,out=-normalTo(d,player);
  const dx=d.alongX?slip:out,dz=d.alongX?out:slip,dist=Math.hypot(dx,dz);if(dist>=far)continue;
  const cos=dist<1e-6?1:(fx*dx+fz*dz)/dist;if(cos<r.cone&&dist>=r.close)continue;
  const s=dist*(1+r.turn*(1-cos));if(s>=score||blocked({x:player.x+dx,z:player.z+dz}))continue;
  best=leaf;score=s;
 }
 return best;
}
/** Paper doors give way to the body and can be drawn shut behind it. Decides, never acts: the world applies the event to the leaf.
 * Hinged leaves (spec.opening) only ever answer the key. */
export class DoorHands{
 private last:Position|null=null;private lastFloor=0;
 private passed:{leaf:DoorLeaf;age:number;shut:boolean}|null=null;private armed:{leaf:DoorLeaf;left:number}|null=null;
 private pushing:DoorLeaf|null=null;private pushFor=0;private kept=0;private slow=0;
 /** The open leaf the player has just come through, as long as it can still be drawn shut. */
 get behind():DoorLeaf|null{return this.passed?.leaf??null;}
 /** Factor on the running speed: hauling a door shut at full tilt costs a stride. */
 get pace(){return this.slow>0?HANDS.behind.slow:1;}
 /** A press that met nothing is still alive; hand `front` to step() while this is true. */
 get waiting(){return this.kept>0;}
 step(dt:number,i:HandsInput):DoorEvent|null{
  const t=Number.isFinite(dt)?Math.max(0,dt):0;
  this.slow=Math.max(0,this.slow-t);if(this.slow<1e-9)this.slow=0;
  if(this.armed&&(this.armed.left-=t)<=0)this.armed=null;
  this.follow(t,i);
  const event=this.meet(t,i)??this.shut(i);
  if(this.kept<=0)return event;
  if(!event&&(i.front||this.passed)){this.kept=0;return this.press(i,i.front??null);}
  this.kept-=t;return event;
 }
 /** 使う, when nothing ranked above doors has the focus. `null` means no leaf moves now; it may still move for this press later. */
 press(i:HandsInput,front:DoorLeaf|null):DoorEvent|null{
  this.kept=0;
  if(front){
   const d=front.spec,free=!!d.opening;
   if(!front.open)return {leaf:front,open:true,force:'slide',speed:HANDS.push.speed};
   if(!free&&Math.hypot(i.wish.x,i.wish.z)>=HANDS.run&&front!==this.behind){this.armed={leaf:front,left:HANDS.behind.armed};return null;}
   // In the doorway the leaf would only bounce off the hip: it waits until the body is through.
   if(!free&&Math.abs(normalTo(d,i.player))<=HANDS.behind.clear&&Math.abs(alongOf(d,i.player))<HANDS.body.side){this.passed={leaf:front,age:0,shut:true};return null;}
   if(front===this.behind){this.passed!.shut=true;return this.shut(i);}
   return !free&&this.jammed(d,i)?null:{leaf:front,open:false,force:'slide',speed:HANDS.behind.slide};
  }
  if(this.passed){this.passed.shut=true;return this.shut(i);}
  this.kept=HANDS.keep;return null;
 }
 reset(){this.last=this.passed=this.armed=this.pushing=null;this.pushFor=this.kept=this.slow=0;}
 /** Leaves the body is about to meet: burst by a runner, slid by somebody who keeps leaning on them. */
 private meet(t:number,i:HandsInput):DoorEvent|null{
  const speed=Math.hypot(i.wish.x,i.wish.z),{shoulder,push}=HANDS;let burst:DoorLeaf|null=null,soonest=Infinity,lean:DoorLeaf|null=null;
  if(speed>push.wish)for(const leaf of i.leaves){
   const d=leaf.spec;if(leaf.open&&leaf.progress>=HANDS.passable||d.opening||!sameFloor(d,i.floor))continue;
   const n=normalTo(d,i.player),off=Math.abs(n);if(n===0||off>HANDS.touch+Math.max(push.gap,speed*(shoulder.lead+t)))continue;
   const ahead=-(d.alongX?i.wish.z:i.wish.x)*Math.sign(n);if(ahead<speed*shoulder.cone)continue;
   const gap=off-HANDS.touch,side=Math.abs(alongOf(d,i.player)+(d.alongX?i.wish.x:i.wish.z)/ahead*off);
   if(side>=shoulder.side)continue;
   const time=Math.max(0,gap)/ahead;
   if(speed>=HANDS.run&&time<=shoulder.lead+t){
    // A leaf already sliding is only burst if the runner would still catch it.
    const late=!leaf.open||leaf.speed<shoulder.speed&&(HANDS.passable-leaf.progress)/Math.max(leaf.speed,1e-6)>time;
    if(late&&time<soonest&&!this.walled(d,i)){burst=leaf;soonest=time;}
   }else if(!leaf.open&&speed<HANDS.run&&ahead>=speed*push.cone&&gap<=push.gap&&side<push.side&&!this.walled(d,i))lean=leaf;
  }
  if(burst){this.pushing=null;return {leaf:burst,open:true,force:'shoulder',speed:shoulder.speed};}
  if(lean!==this.pushing||!lean){this.pushing=lean;this.pushFor=0;return null;}
  if((this.pushFor+=t)<push.hold-1e-9)return null;
  this.pushing=null;return {leaf:lean,open:true,force:'slide',speed:i.crouching?push.crouched:push.speed};
 }
 private walled(d:DoorSpec,i:HandsInput){
  const side=Math.max(-HANDS.reach.edge,Math.min(HANDS.reach.edge,alongOf(d,i.player)));
  return i.blocked(d.alongX?{x:d.x+side,z:d.z}:{x:d.x,z:d.z+side});
 }
 /** Notices the step through an open leaf and forgets it when it is out of reach. */
 private follow(t:number,i:HandsInput){
  const p=i.player,old=this.last,moved=old&&this.lastFloor===i.floor?Math.hypot(p.x-old.x,p.z-old.z):Infinity,b=HANDS.behind;
  if(this.passed){
   const {leaf}=this.passed,d=leaf.spec;this.passed.age+=t;
   if(!leaf.open||this.passed.age>b.window+1e-9||!sameFloor(d,i.floor)||Math.hypot(normalTo(d,p),Math.max(0,Math.abs(alongOf(d,p))-HANDS.reach.edge))>b.far)this.passed=null;
  }
  // A longer stride than any body makes is a lift, a cart or a waking point: no door was crossed.
  if(old&&moved>0&&moved<b.stride)for(const leaf of i.leaves){
   const d=leaf.spec;if(!leaf.open||d.opening||!sameFloor(d,i.floor))continue;
   const was=normalTo(d,old),now=normalTo(d,p);if(was===0||Math.sign(now)===Math.sign(was)||Math.abs(alongOf(d,p))>=b.side)continue;
   // A press just before the plane was already kept for the far side; the crossing must not wipe it.
   this.passed={leaf,age:0,shut:this.armed?.leaf===leaf||this.passed?.leaf===leaf&&this.passed.shut};this.armed=null;
  }
  if(this.passed&&i.held&&this.passed.age<=b.grace+1e-9)this.passed.shut=true;
  if(old){old.x=p.x;old.z=p.z;}else this.last={x:p.x,z:p.z};
  this.lastFloor=i.floor;
 }
 private shut(i:HandsInput):DoorEvent|null{
  const b=HANDS.behind,passed=this.passed;
  if(!passed?.shut||Math.abs(normalTo(passed.leaf.spec,i.player))<=b.clear)return null;
  this.passed=null;
  // A mask in the leaf wins: nothing moves, and nothing is paid for trying.
  if(this.jammed(passed.leaf.spec,i))return null;
  const slam=Math.hypot(i.wish.x,i.wish.z)>=HANDS.run;if(slam)this.slow=b.slowFor;
  return {leaf:passed.leaf,open:false,force:slam?'slam':'slide',speed:slam?b.slam:b.slide};
 }
 private jammed(d:DoorSpec,i:HandsInput){return i.bodies.some(b=>Math.abs(b.floor-(d.floor??0))<.5&&Math.abs(normalTo(d,b))<HANDS.body.near&&Math.abs(alongOf(d,b))<HANDS.body.side);}
}

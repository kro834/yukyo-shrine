/** The body of a visitor: it walks to a point that he sees, round whatever stands in between, through the hands of the page. */
import {sprintFactor} from '../app/locomotion.ts';
import {SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import type {Eyes,World} from './night-world.ts';
export const apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),toward=(a:Position,b:Position)=>Math.atan2(a.x-b.x,a.z-b.z);
/** Radians a second a head turns, metres a second squared a body gains. */
const NECK=6.5,PUSH=26;
/** The small grid on which a way round furniture is looked for: its mesh in metres, and how many of them to each side. */
const MESH=.4,SIDE=26,WIDE=SIDE*2+1;
export class Feet{
 private readonly world:World;private readonly eyes:Eyes;private pace=0;
 private readonly state=new Uint8Array(WIDE*WIDE);private readonly cost=new Int32Array(WIDE*WIDE);private readonly from=new Int32Array(WIDE*WIDE);private readonly rings:number[][]=Array.from({length:32},()=>[]);
 private detour:Position[]=[];private detourTo:Position|null=null;private age=0;private held=0;
 /** Metres walked in this night, and seconds since the body last got on while it wanted to. */
 metres=0;stuck=0;running=false;
 constructor(world:World,eyes:Eyes){this.world=world;this.eyes=eyes;}
 reset(){this.pace=this.metres=this.stuck=this.held=0;this.detour=[];this.detourTo=null;this.running=false;}
 /** Nothing solid between two points for a body of full width. */
 open(a:Position,b:Position){const d=apart(a,b),n=Math.max(1,Math.ceil(d/.3));for(let i=1;i<=n;i++)if(!this.eyes.free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true;}
 /** A way round, on the small grid, to within `near` metres of a point. */
 private round(to:Position,near:number):Position[]|null{
  const p=this.world.camera.position,ox=Math.round(p.x/MESH),oz=Math.round(p.z/MESH),{state,cost,from,rings}=this;state.fill(0);cost.fill(1e9);
  const free=(i:number)=>{if(!state[i])state[i]=this.eyes.free((ox+i%WIDE-SIDE)*MESH,(oz+(i/WIDE|0)-SIDE)*MESH)?1:2;return state[i]===1;};
  // Pressed into a corner the nearest knot may lie in a wall: then he begins at whichever of its neighbours he can step to.
  let left=0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const i=(SIDE+dz)*WIDE+SIDE+dx;if(!free(i))continue;const c=Math.round(10*Math.hypot((ox+dx)*MESH-p.x,(oz+dz)*MESH-p.z)/MESH);cost[i]=c;from[i]=-1;rings[c&31].push(i);left++;}
  let found=-1;
  for(let c=0;left>0&&found<0&&c<2000;c++){
   const ring=rings[c&31];
   for(let n=0;n<ring.length;n++){
    const i=ring[n];left--;if(cost[i]!==c||found>=0)continue;const x=i%WIDE,z=i/WIDE|0;
    if(Math.hypot((ox+x-SIDE)*MESH-to.x,(oz+z-SIDE)*MESH-to.z)<=near){found=i;continue;}
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     if(!dx&&!dz||x+dx<0||x+dx>=WIDE||z+dz<0||z+dz>=WIDE)continue;const j=i+dz*WIDE+dx,next=c+(dx&&dz?14:10);if(next>=cost[j]||!free(j)||dx&&dz&&(!free(i+dx)||!free(i+dz*WIDE)))continue;
     cost[j]=next;from[j]=i;rings[next&31].push(j);left++;
    }
   }
   ring.length=0;
  }
  for(const r of rings)r.length=0;if(found<0)return null;
  const out:Position[]=[];for(let i=found;i>=0;i=from[i])out.push({x:(ox+i%WIDE-SIDE)*MESH,z:(oz+(i/WIDE|0)-SIDE)*MESH});return out.reverse();
 }
 /** One step towards the farthest of `way` that is in the open; `near`: how close the last of them has to be reached. False when no way leads
  * even to the first. `gaze`: where he looks meanwhile, otherwise where he goes. */
 go(way:readonly Position[],near:number,run:boolean,dt:number,gaze:number|null=null,stray=0):boolean{
  const p=this.world.camera.position;this.age+=dt;let aim:Position|null=null;
  for(let k=Math.min(3,way.length-1);k>=0&&!aim;k--)if(apart(way[k],p)<17&&this.open(p,way[k]))aim=way[k];
  if(!aim){
   const target=way[Math.min(way.length-1,1)],first=way[0];
   if(!this.detourTo||apart(this.detourTo,target)>.1||!this.detour.length||this.age>1.2||this.stuck>.5){
    this.age=0;this.detourTo={...target};this.detour=this.round(target,way.length>2?1.3:near)??(this.detourTo={...first},this.round(first,way.length>1?1.2:near))??[];if(!this.detour.length)return false;
   }
   while(this.detour.length>1&&(apart(this.detour[0],p)<.3||this.open(p,this.detour[1])))this.detour.shift();
   aim=this.detour[0];if(this.detour.length===1&&apart(aim,p)<.12)this.detour=[];
  }else this.detour.length=0;
  this.stride(aim,run,dt,gaze,stray);return true;
 }
 /** Stands and looks. */
 rest(dt:number,gaze:number|null=null){this.pace=0;this.stuck=0;this.running=false;const {w,camera}=this.world;this.look(gaze??camera.rotation.y,dt);this.put(this.world.stage==='ultrareal'?w.move(0,0,camera.rotation.y,false,dt):w.travel({x:0,z:0},camera.rotation.y,false,dt));}
 look(yaw:number,dt:number){const r=this.world.camera.rotation,by=turn(yaw-r.y);r.y=turn(r.y+Math.max(-NECK*dt,Math.min(NECK*dt,by)));return Math.abs(by)<NECK*dt+.02;}
 private put(m:{x:number;y:number;z:number}){this.world.camera.position.set(m.x,m.y,m.z);}
 private stride(to:Position,run:boolean,dt:number,gaze:number|null,stray:number){
  const {w,camera,stage}=this.world,p=camera.position,dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)||1e-6,heading=Math.atan2(-dx,-dz),off=Math.abs(turn(heading-camera.rotation.y));this.look(gaze??heading+stray,dt);
  const sprint=run&&w.canRun(),top=(sprint?SPRINT_SPEED:WALK_SPEED)*(off>1.2&&gaze===null?.45:1);
  // Backwards and sideways nobody sprints as he does forwards.
  const back=turn(heading-camera.rotation.y);this.pace=Math.min(sprint?Math.max(WALK_SPEED,top*sprintFactor(-Math.sin(back),-Math.cos(back))):top,this.pace+PUSH*dt);
  const v=Math.min(this.pace,d/dt),yaw=camera.rotation.y,wx=dx/d*v,wz=dz/d*v,sx=wx*Math.cos(yaw)-wz*Math.sin(yaw),sz=wx*Math.sin(yaw)+wz*Math.cos(yaw),was={x:p.x,z:p.z};
  const m=stage==='ultrareal'?w.move(sx/Math.max(v,1e-6)*Math.min(1,d),sz/Math.max(v,1e-6)*Math.min(1,d),yaw,sprint,dt):w.travel({x:sx,z:sz},yaw,sprint,dt);
  this.put(m);const gone=apart(m,was);this.metres+=gone;this.running=m.running;const slow=w.crouching?.4:1,asked=(stage==='ultrareal'?.45:1)*slow*Math.min(v,WALK_SPEED)*dt;
  this.stuck=gone<asked*.25&&d>.15?this.stuck+dt:Math.max(0,this.stuck-dt*3);
  // A leaf on hinges, or one that did not answer to the shoulder, wants a hand.
  this.held=Math.max(0,this.held-dt);if(this.held<=0){const f=w.focus();if(f?.kind==='door'&&f.verb==='開ける'&&(this.stuck>.35||stage==='ultrareal'&&off<.9&&this.between(to))){w.press();this.held=.7;}}
 }
 /** Is the door under his hand one that he is about to go through? */
 private between(to:Position){const {place:{doors},camera}=this.world,id=this.world.w.focus()?.id,d=doors.states.find(d=>d.spec.id===id)?.spec,p=camera.position;if(!d)return false;const [a,b]=d.alongX?[p.z-d.z,to.z-d.z]:[p.x-d.x,to.x-d.x];return a*b<=.2&&Math.abs(d.alongX?p.x-d.x:p.z-d.z)<1.2&&Math.abs(a)<2.2;}
 /** A leaf he opened himself on hinges stays in nobody's mind; what else he forgets after a capture. */
 dropped(){this.pace=0;this.stuck=0;this.detour=[];}
}

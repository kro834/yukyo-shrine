import {DIR} from './plan.ts';
import {planLift} from './lift.ts';
import type {Position} from '../movement.ts';
import type {Dir,DropSpec,Placed,Ride,RuleContext} from './types.ts';

/** `Ride.y` is the height of the soles above the world's zero, as `liftAt` would give it: whoever draws adds the eyes. */
const share=(t:number)=>t<0?0:t>1?1:t,smooth=(t:number)=>{t=share(t);return t*t*(3-2*t);};
/** Metres a second upward with which a body pushes itself off. Without it the feet would sink through the last board. */
const HOP=1;
/** Lands sooner than a stone would: such a body holds on to a rope. */
const roped=(drop:number,seconds:number)=>2*drop/(seconds*seconds)>14;

/** Height of a falling body, `t` seconds after it left `high` for `low`, `seconds` under way. Masks and visitor alike. */
export function fallHeight(high:number,low:number,t:number,seconds:number,hop=HOP){
  const drop=high-low,s=share(t/seconds);
  if(roped(drop,seconds))return high-drop*smooth(s);
  const at=s*seconds,g=2*(drop+hop*seconds)/(seconds*seconds);return high+hop*at-g*at*at/2;
}

/** Metres past the line of the rail for which the last boards still carry. */
const BRINK=.1;
/** How hard a body pushes itself off so that its soles stay over the boards until it has passed the end of them, `share` of
 * the way out: from two paces back it is a running jump, not a fall through the floor. */
const hopOver=(share:number,drop:number,seconds:number)=>Math.max(HOP,drop*share/(1-share)/seconds);
/** The same for a mask, of which nobody knows where its boards end: `lift` is asked along the way. */
export function leapHeight(lift:(x:number,z:number)=>number,from:Position,to:Position,t:number,seconds:number){
  const high=lift(from.x,from.z),low=lift(to.x,to.z);let last=0;
  for(let k=1;k<16;k++)if(lift(from.x+(to.x-from.x)*k/16,from.z+(to.z-from.z)*k/16)>high-.6)last=k;
  return fallHeight(high,low,t,seconds,hopOver(Math.min(.6,(last+1)/16),high-low,seconds));
}

/** How near the rail counts as leaning on it, and from where the prompt is offered. A body stops .60 m before the line. */
const LEAN=.78,REACH=1.9;
/** The part of the whole that a body going "forward" must have. */
const TOWARDS=.6;
export const STAGGER_PACE=.55;
/** Seconds a step counts for the knees while time is stopped, if the caller does not tell them the clock of the hands: they belong to the visitor, who goes on living. */
const HELD=1/40;

/** A gap in a rail and the way down from it: the visitor's own part. Nothing falls that does not want to: a quarter of a
 * second against the gap, or the prompt. */
export class Drop{
  readonly spec:DropSpec;
  /** Seconds since the last leap began; Infinity before the first and after a capture. */
  since=Infinity;
  riding=false;
  private leaning=0;/** Seconds since the feet touched ground. */private knees=Infinity;private readonly from={x:0,z:0};private readonly out:Position;private readonly along:Position;private readonly edge:Position;
  private readonly to:Position;private readonly high:number;private readonly low:number;private start=0;private hop=HOP;
  /** Share of the way, and seconds, to the end of the boards. Whoever slides or asked for less motion walks that far level. */
  private share=0;private brink=0;private level=false;
  private readonly ride:Ride={x:0,y:0,z:0,floor:0,done:false};
  constructor(readonly placed:Placed,private readonly ctx:Pick<RuleContext,'hear'|'cue'>,private readonly lessMotion:()=>boolean=()=>false){
    const spec=this.spec=placed.plan.drop!,[x,z,to]=spec.edge,[dx,dz]=DIR[to],lift=planLift(placed.plan);
    const edge=this.edge=placed.point(x,z),ahead=placed.point(x+dx,z+dz),beside=placed.point(x-dz,z+dx);
    this.out={x:ahead.x-edge.x,z:ahead.z-edge.z};this.along={x:beside.x-edge.x,z:beside.z-edge.z};
    this.to=placed.point(spec.to[0],spec.to[1]);this.high=lift(x-dx,z-dz)??0;this.low=lift(spec.to[0],spec.to[1])??0;
  }
  /** Metres still to go to the gap, negative beyond it. */
  before(p:Position){return (this.edge.x-p.x)*this.out.x+(this.edge.z-p.z)*this.out.z;}
  aside(p:Position){return Math.abs((p.x-this.edge.x)*this.along.x+(p.z-this.edge.z)*this.along.z);}
  private at(p:Position,floor:number,reach:number,spare:number){const d=this.before(p);return floor<.5&&d>0&&d<reach&&this.aside(p)<this.spec.edge[3]/2+spare;}
  prompt(p:Position,floor:number){return !this.riding&&this.at(p,floor,REACH,.35)?this.spec.prompt:'';}
  use(p:Position,floor:number){if(!this.prompt(p,floor))return false;this.leave(p);return true;}
  private leave(p:Position){
    this.riding=true;this.since=0;this.leaning=0;this.from.x=p.x;this.from.z=p.z;
    // Coming from a step farther back, the height is that of the edge all the same: the stage before a gap is level.
    this.start=this.high;const {fall}=this.spec,ahead=Math.max(0,this.before(p)),beyond=-this.before(this.to);
    this.share=(ahead+BRINK)/(ahead+beyond);this.hop=hopOver(this.share,this.high-this.low,fall);
    this.level=this.roped||this.lessMotion();this.brink=Math.min(.4,this.share)*fall;this.ctx.cue(this.roped?'rope':'leap',this.edge);
  }
  get roped(){return roped(this.high-this.low,this.spec.fall);}
  /** `wish`: where the visitor wants to go, in world directions, any length. The returned object is one and the same.
   * `felt`: seconds that passed for the visitor himself, with time stopped or not. */
  step(dt:number,p:Position,floor:number,wish:Position,felt=HELD):Ride|null{
    if(!(dt>0)){if(this.riding)return this.pose();this.knees+=felt>0?felt:0;return null;}
    const {spec}=this;
    if(!this.riding){
      this.knees+=dt;
      this.since+=dt;
      const want=Math.hypot(wish.x,wish.z),leans=want>.15&&(wish.x*this.out.x+wish.z*this.out.z)>TOWARDS*want&&this.at(p,floor,LEAN,-.05);
      this.leaning=leans?this.leaning+dt:0;
      if(this.leaning<spec.hold)return null;
      this.leave(p);dt=0;
    }
    this.since+=dt;
    if(this.since<spec.fall)return this.pose();
    this.riding=false;this.knees=this.since-spec.fall;const at=this.pose();at.done=true;
    if(!this.roped)this.ctx.cue('splash',this.to);
    if(spec.noise)this.ctx.hear(this.to,{radius:spec.noise,limit:2,cause:'leap'});
    return at;
  }
  private pose(){
    const {ride,spec,since,level,brink}=this,rest=spec.fall-brink,s=!level?share(since/spec.fall):since<brink?since/brink*this.share:this.share+(1-this.share)*share((since-brink)/rest);
    ride.x=this.from.x+(this.to.x-this.from.x)*s;ride.z=this.from.z+(this.to.z-this.from.z)*s;ride.floor=0;ride.done=false;
    ride.y=level?fallHeight(this.start,this.low,since-brink,rest,0):fallHeight(this.start,this.low,since,spec.fall,this.hop);return ride;
  }
  /** Factor on the pace of the visitor. */
  get pace(){return !this.riding&&this.knees<this.spec.stagger?STAGGER_PACE:1;}
  /** Metres by which the knees give way on landing; the eyes follow, nothing tilts. */
  get dip(){const t=this.knees/this.spec.stagger;return this.riding||this.lessMotion()||!(t<1)?0:.24*Math.sin(Math.PI*Math.sqrt(t))*(1-t*.3);}
  reset(){this.riding=false;this.since=this.knees=Infinity;this.leaning=0;}
  /** The middle of the landing first, then the four places round it. */
  spots(into:Position[]){const [x,z]=this.spec.to;for(const [dx,dz] of AROUND)into.push(this.placed.point(x+dx,z+dz));return into;}
  get top(){return this.high;}
}
const AROUND=[[0,0],[1.2,1.2],[-1.2,1.2],[1.2,-1.2],[-1.2,-1.2]] as const;

/** What `Carry` must know about a mask. */
export type Follower={id:number;x:number;z:number;floor:number;chasing:boolean};
export type Send=(id:number,to:Position,wait:number,seconds:number)=>boolean;
/** Metres from the gap, seconds after the leap, seconds a mask hesitates. */
export const HEELS=3,FOLLOW_FOR=4,HESITATE=1.1;
/** The one mask that was close behind jumps too. It hesitates longer than the visitor staggers, so the leap always pays,
 * but never more than that second; everybody else has to walk back down the ramp. */
export class Carry{
  private sent=false;private waiting=0;private follower=-1;private leap=Infinity;private readonly spots:Position[];private readonly lift;private readonly aim={x:0,z:0};
  constructor(private readonly drop:Drop){this.spots=drop.spots([]);this.lift=planLift(drop.placed.plan);}
  /** Once per step, after the visitor's own ride. Returns the id of the mask that jumps, or −1. */
  step(dt:number,masks:Iterable<Follower>,visitor:Position,send:Send):number{
    const {drop}=this,{since}=drop;
    if(!drop.spec.carries||since===Infinity){this.sent=false;this.waiting=0;this.leap=Infinity;return -1;}
    if(since<this.leap)this.sent=false;this.leap=since;                    // a new leap has begun
    if(this.waiting>0){
      const left=this.waiting;this.waiting-=dt;if(this.waiting>0)return this.follower;
      // Only now it is known where nobody stands. It lets go within this very step, and once it is in the air nobody can
      // aim it any more: so the place is chosen before the masks move, not after.
      this.waiting=0;send(this.follower,this.landing(visitor),left,drop.spec.fall);return this.follower;
    }
    if(this.sent||since>FOLLOW_FOR)return -1;
    let best=-1,least=HEELS;
    for(const m of masks){if(!m.chasing||!this.behind(m))continue;const d=Math.hypot(Math.max(0,drop.before(m)),Math.max(0,drop.aside(m)-drop.spec.edge[3]/2));if(d<=least){least=d;best=m.id;}}
    // First only which way: it steps up to the gap, straight towards the middle of the landing.
    if(best<0||!send(best,this.spots[0],HESITATE,drop.spec.fall))return -1;
    this.sent=true;this.waiting=HESITATE-dt;this.follower=best;return best;
  }
  /** On the boards before the gap, not in the lane that runs past below. */
  private behind(m:Follower){
    if(m.floor>.5||this.drop.before(m)<0)return false;
    const at=this.drop.placed.local(m.x,m.z),h=this.lift(at.x,at.z);return h!==null&&h>this.drop.top-.6;
  }
  private landing(visitor:Position){
    // The farthest from the visitor: while it falls, somebody who wades on must not walk in under it.
    let best=this.spots[0],far=-1;
    for(const s of this.spots){const d=Math.hypot(s.x-visitor.x,s.z-visitor.z);if(d>far+1e-6){far=d;best=s;}}
    this.aim.x=best.x;this.aim.z=best.z;return this.aim;
  }
  reset(){this.sent=false;this.waiting=0;this.leap=Infinity;}
}

/** Metres and seconds of the water hoist. `gain`: metres per second and second with which the barrel outweighs a body,
 * `brake`: seconds in which the rope catches the plate under the deck. */
export const HOIST={rise:4.8,release:.4,lift:2.5,gain:1.66,swing:.7,board:.7,sink:5,call:4,/** farther than this from the plate nobody rides it */lost:4.5,halt:2.3,fill:[40,60,90],drain:1.5,crash:45,deck:2.8} as const;
export type HoistPhase='low'|'release'|'rise'|'swing'|'high'|'board'|'sink'|'call';
/** Height of the plate, `t` seconds after the pawl is off: pulled ever faster, then caught. */
export function hoistRise(t:number){
  const {rise,lift,gain:a}=HOIST;t=Math.max(0,Math.min(lift,t));
  // Two parabolas that meet: a·m²/2 up to m, then an even stop at `lift`.
  const m=2*rise/(a*lift);if(t<=m)return a*t*t/2;
  const v=a*m,left=lift-t;return rise-v/(lift-m)*left*left/2;
}
/** Plate, barrel and whoever stands on the plate. One storey up in the time a barrel of water needs to fall; the way
 * down is slow, and only then does the barrel fill again. */
export class Hoist{
  phase:HoistPhase='low';riding=false;/** height of the plate */plate=0;/** 0–1: water in the barrel */water=1;
  /** Seconds since the tube tipped over for the last time. */
  tipped=Infinity;
  private clock=0;private readonly from={x:0,z:0};private readonly centre:Position;private readonly up:Position;private readonly out:Position;
  private readonly ride:Ride={x:0,y:0,z:0,floor:0,done:false};
  /** `deck`: the side of the cell, in its own directions, over which the upper storey begins. */
  constructor(placed:Placed,deck:Dir,private readonly ctx:Pick<RuleContext,'hear'|'cue'|'say'|'masksNear'|'phase'>){
    const [dx,dz]=DIR[deck],one=placed.point(dx,dz);this.centre=placed.point(0,0);this.up=placed.point(dx*HOIST.deck,dz*HOIST.deck);
    this.out={x:one.x-this.centre.x,z:one.z-this.centre.z};
  }
  private near(p:Position){return Math.hypot(p.x-this.centre.x,p.z-this.centre.z);}
  /** On the ground: over the plate or beside it. On the deck: at the gate. */
  private side(p:Position,floor:number):'plate'|'cell'|'gate'|''{
    const x=p.x-this.centre.x,z=p.z-this.centre.z,ahead=x*this.out.x+z*this.out.z,aside=Math.abs(x*this.out.z-z*this.out.x);
    if(Math.abs(floor-HOIST.rise)<.3)return ahead>2.3&&ahead<4&&aside<1.2?'gate':'';
    if(floor>.5)return '';if(this.near(p)<1.05)return 'plate';
    // Its own cell and the step before its mouth: behind the boards may run another lane.
    return ahead>-1.9&&(ahead<1.9?aside<1.9:ahead<2.9&&aside<1.6)?'cell':'';
  }
  prompt(p:Position,floor:number){
    if(this.phase==='low')return this.side(p,floor)==='plate'?'歯止めを外す':'';
    if(this.phase!=='high')return '';
    const at=this.side(p,floor);return at==='gate'?'歯止めを外す':at?'水昇りを呼ぶ':'';
  }
  use(p:Position,floor:number){
    if(!this.prompt(p,floor))return false;
    if(this.phase==='low'){if(this.water<1){this.ctx.say('水が、まだ満ちない');return true;}this.board(p,'release');}
    else if(this.side(p,floor)==='gate')this.board(p,'board');
    else this.go('call');
    return true;
  }
  private go(phase:HoistPhase){this.phase=phase;this.clock=0;}
  private board(p:Position,phase:HoistPhase){this.from.x=p.x;this.from.z=p.z;this.riding=true;this.go(phase);}
  private get seconds(){const p=this.phase;return p==='release'?HOIST.release:p==='rise'?HOIST.lift:p==='swing'?HOIST.swing:p==='board'?HOIST.board:p==='sink'?HOIST.sink:HOIST.call;}
  step(dt:number,p:Position,floor:number):Ride|null{
    let left=dt>0?Math.min(.1,dt):0,ride:Ride|null=null;const filled=left;this.tipped+=left;
    // Caught on the plate, he wakes somewhere else; the plate goes on without him instead of fetching him back.
    if(this.riding&&this.near(p)>HOIST.lost)this.riding=false;
    // Stopped time stops the plate, but nobody gets off between two storeys.
    if(!left)return this.riding?this.move():null;
    // Phases end where they end, whatever the picture rate.
    while(left>1e-9&&this.phase!=='low'&&this.phase!=='high'){
      // Whoever stands below when an empty plate comes down is not crushed: it waits above their head.
      if(this.phase==='call'&&this.plate<=HOIST.halt+1e-6&&this.plate>1.7&&(floor<.5&&this.near(p)<1.5||this.ctx.masksNear(this.centre,1.5)>0))break;
      const end=this.seconds,use=Math.min(left,end-this.clock);this.clock+=use;left-=use;
      ride=this.move()??ride;if(this.clock>=end-1e-9)this.arrive();
    }
    if(this.phase==='low'&&this.water<1){
      this.water=Math.min(1,this.water+filled/HOIST.fill[this.ctx.phase()]);
      if(this.water===1){this.tipped=0;this.ctx.cue('kon',this.centre);}
    }else if(this.phase==='swing'||this.phase==='high')this.water=Math.max(0,this.water-filled/HOIST.drain);
    return ride;
  }
  private move():Ride|null{
    const {phase,clock,from,centre,up,ride}=this,k=smooth(clock/this.seconds);
    if(phase==='rise')this.plate=hoistRise(clock);else if(phase==='sink')this.plate=HOIST.rise*(1-k);
    else if(phase==='call'){const y=HOIST.rise*(1-share(clock/HOIST.call));this.plate=Math.max(y,0);}
    if(!this.riding)return null;
    const a=phase==='release'||phase==='board'?from:centre,b=phase==='swing'?up:centre;
    ride.x=a.x+(b.x-a.x)*k;ride.z=a.z+(b.z-a.z)*k;ride.y=ride.floor=this.plate;ride.done=false;return ride;
  }
  private arrive(){
    const {phase,ctx,centre}=this;
    if(phase==='release'){this.go('rise');ctx.cue('hoist-up',centre);}
    else if(phase==='rise'){this.plate=HOIST.rise;this.go('swing');ctx.cue('hoist-crash',centre);ctx.hear(centre,{radius:HOIST.crash,limit:1,cause:'hoist'});}
    else if(phase==='board')this.go('sink');
    else{const top=phase==='swing';this.plate=top?HOIST.rise:0;this.go(top?'high':'low');if(!top)this.water=0;if(this.riding){this.riding=false;this.ride.done=true;}}
  }
  reset(){this.phase='low';this.riding=false;this.plate=0;this.water=1;this.clock=0;this.tipped=Infinity;}
}

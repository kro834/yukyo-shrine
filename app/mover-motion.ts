import {openColour,type Blind,type Gate,type MoonDoor,type Movers,type Plane} from './movers.ts';
import {hypot2,pointHits} from './spatial.ts';
/** How the three movers move. Pure: bodies and the bell go in, boxes, veils and opening shares come out. A mover never closes on a body, never asks who stands behind it, and never announces an enemy. */
export type Body={x:number;z:number;vx:number;vz:number;visitor:boolean;/** Seconds of touching before a leaf gives way to a mask; finale pursuers bring .18 and .12. */wait?:number;/** The gated passage in which a mask's way ends, −1 for none: its gates hold back whoever only wants to pass, never somebody who is sent there. */into?:number;/** Stunned, asleep or held by stopped time: it is in the way and pushes nothing. */still?:boolean};
export type MoverBox={minX:number;maxX:number;minZ:number;maxZ:number;minY?:number;maxY?:number};
export const LEAF={half:1.36,travel:1.30,thick:.035,height:2.8,open:.42,close:.55,hold:.25,ahead:2,lead:.55,near:1.6,behind:2.2,touch:1.1,wait:.35,lane:2.4,radius:.42} as const;
export const GATE={swing:2.4,warning:12,creep:.12,calm:10,/** Open enough to count as open, the lean of the warning included. */free:.9} as const;
/** Slats from head height upwards; `hang` seconds after a bell the first one rolls, and the wave runs outwards. */
export const BLIND={minY:1.05,maxY:3,half:.025,delay:4.8,wave:22,roll:1.6,/** A mask that follows somebody this close looks past the slats. */near:8} as const;
/** Nothing moves by itself in the first three minutes of somebody's very first night. */
export const FIRST_NIGHT=180;
export const MOON={rest:20,linger:6,step:.09} as const;
export class LeafPair{
 /** Share of the opening, 0 shut, 1 open. */p=0;/** Who made it part or kept it from closing last; null when the house or the bell did. What a mask has pushed or held is never told of, neither then nor when it falls shut behind it. */by:'visitor'|'mask'|null=null;
 private open=false;private idle=0;private wait=0;readonly plane:Plane;
 constructor(plane:Plane,p=0){this.plane=plane;this.p=p;this.open=p>0;}
 set(p:number){this.p=p;this.open=p>0;this.idle=this.wait=0;this.by=null;}
 /** The smallest opening that no body overlaps. */
 private least(bodies:readonly Body[]){
  const {x,z,alongX}=this.plane;let p=0;
  for(let i=0;i<bodies.length;i++){const b=bodies[i];if(Math.abs(alongX?b.z-z:b.x-x)>=LEAF.radius+LEAF.thick+.02)continue;const t=Math.abs(alongX?b.x-x:b.z-z);if(t<LEAF.half+LEAF.radius)p=Math.max(p,Math.min(1,(t+LEAF.radius+.02)/LEAF.travel));}
  return p;
 }
 /** `may`: whom the pair obeys. `ahead`: it parts in time for a visitor who walks or runs towards it. `keep`: it stays as it is once open.
  * Thirty pairs ask a dozen bodies in every step, so nothing in here makes an object. */
 step(dt:number,bodies:readonly Body[],o:{may:(b:Body,side:number)=>boolean;ahead:boolean;keep?:boolean;force?:boolean;opening?:number;closing?:number;/** Seconds in which it may close, where they are not those in which it opens. */fall?:number;rest?:number}){
  const {x,z,alongX}=this.plane;let hand=false,pushed=false,touch=false,within=false,patience:number=LEAF.wait,near=false;
  for(let i=0;i<bodies.length;i++){
   // Distance across the plane, position along it, speed towards it.
   const b=bodies[i],u=alongX?b.z-z:b.x-x,d=Math.abs(u);if(b.still||Math.abs(alongX?b.x-x:b.z-z)>LEAF.lane)continue;
   const side=Math.sign(u)||1,toward=-side*(alongX?b.vz:b.vx);
   if(b.visitor){
    if(d<LEAF.radius+LEAF.thick+.02&&Math.abs(alongX?b.x-x:b.z-z)<LEAF.half+LEAF.radius)within=true;
    const ahead=o.ahead&&toward>.3&&d<LEAF.ahead+LEAF.lead*toward;if(d>LEAF.behind&&!ahead||!o.may(b,side))continue;
    if(d<=LEAF.behind)near=true;if(ahead||d<LEAF.near&&(toward>.1||this.p>0))hand=true;
   }else if(d<LEAF.touch&&(toward>.05||this.p>0)&&o.may(b,side)){touch=true;patience=Math.min(patience,b.wait??LEAF.wait);if(this.p>0||this.wait>=patience)pushed=true;}
  }
  this.wait=touch?this.wait+dt:0;const least=this.least(bodies),want=!!o.force||hand||pushed||least>0&&this.p>0;
  if(want){if(!o.force)this.by=hand||within?'visitor':'mask';else if(!this.open&&this.p<=0)this.by=null;this.open=true;this.idle=0;}else if(this.open&&!o.keep){this.idle+=dt;if(this.idle>LEAF.hold&&!near)this.open=false;}
  const goal=this.open?1:o.rest??0;if(goal===this.p)return;
  this.p=goal>this.p?Math.min(goal,this.p+dt/(o.opening??LEAF.open)):Math.max(goal,Math.min(least,this.p),this.p-(o.fall??dt)/(o.closing??LEAF.close));
 }
 boxes():MoverBox[]{return this.p>=1?[]:[-1,1].map(s=>this.place(s,{minX:0,maxX:0,minZ:0,maxZ:0,maxY:LEAF.height}));}
 /** Writes where one of the two leaves stands into a box of its own. */
 place(s:number,box:MoverBox):MoverBox{
  const {x,z,alongX}=this.plane,c=LEAF.travel*this.p,a=s<0?-LEAF.half:c,b=s<0?-c:LEAF.half;
  if(alongX){box.minX=x+a;box.maxX=x+b;box.minZ=z-LEAF.thick;box.maxZ=z+LEAF.thick;}else{box.minX=x-LEAF.thick;box.maxX=x+LEAF.thick;box.minZ=z+a;box.maxZ=z+b;}return box;
 }
}
export type NightState={/** Seconds of live time in this run. */live:number;firstNight:boolean;tolls:number;phase:0|1|2;warning:boolean;/** Where the bell found the visitor. */origin:{x:number;z:number}|null;chased:boolean;finale:boolean};
export type HouseCue={kind:'house';what:'leaf'|'gate'|'blind';by:'visitor'|'bell'|'house';x:number;z:number};
/** Where the box of a leaf waits that is wide open: in nobody's way. */
const AWAY=1e6;
/** The house in motion. `dt` moves what the visitor's hand moves, `live` stands still with stopped time and moves the bell's work. */
export class MoverRuntime{
 readonly moons:readonly {door:MoonDoor;pair:LeafPair}[];readonly gates:readonly {gate:Gate;pair:LeafPair}[];readonly blinds:readonly {blind:Blind;/** 0 hangs, 1 is rolled up. */roll:number;start:number}[];
 /** The colour that routes may count on: all its gates stand open. Both only in the finale. */
 open:'white'|'black'|'both'='white';/** Changes with every box, veil or colour. */revision=0;
 /** Two boxes for every pair, in the order moons, gates, for as long as the house stands: they move, the list never changes. So the walls
  * need not be put together anew sixty times a second while a leaf slides, and whoever holds them sees it move. */
 readonly walls:MoverBox[];
 private readonly pairs:readonly LeafPair[];private readonly placed:Float64Array;private readonly told:HouseCue[]=[];
 private rung=0;private swapped=0;private time=0;private away=0;private omen=-1;private creep=0;private woken=false;private readonly swinging=new Set<Gate>();
 private visitor:Body|null=null;private bodies:readonly Body[]=[];private boxList:MoverBox[]|null=null;private veilList:MoverBox[]=[];
 private readonly moonWay={may:()=>true,ahead:true,force:false,keep:false};
 private readonly gateWays:readonly {may:(b:Body)=>boolean;ahead:boolean;force:boolean;opening:number;closing:number;fall:number}[];
 constructor(movers:Movers,firstNight=false){
  this.moons=movers.moons.map(door=>({door,pair:new LeafPair(door)}));this.gates=movers.gates.map(gate=>({gate,pair:new LeafPair(gate)}));this.blinds=movers.blinds.map(blind=>({blind,roll:0,start:Infinity}));
  this.gateWays=movers.gates.map(g=>({may:b=>(b.x-g.x)*g.out[0]+(b.z-g.z)*g.out[1]<0||b.into===g.passage,ahead:false,force:false,opening:0,closing:0,fall:0}));
  this.pairs=[...this.moons.map(m=>m.pair),...this.gates.map(g=>g.pair)];this.placed=new Float64Array(this.pairs.length).fill(-1);this.walls=this.pairs.flatMap(p=>p.boxes());
  // An open leaf lies within the place of a shut one: an index made now, while all are shut, stays true for good.
  pointHits(this.walls,0,0,0);this.reset(firstNight);
 }
 /** The end has come: everything is open or about to be, and stays so. */
 get ended(){return this.omen>=0;}
 private far(p:Plane){const v=this.visitor;return v?hypot2(p.x-v.x,p.z-v.z):Infinity;}
 private crowded(p:Plane){for(const b of this.bodies)if(hypot2(b.x-p.x,b.z-p.z)<1.2)return true;return false;}
 private tell(what:HouseCue['what'],by:HouseCue['by'],p:Plane){this.told.push({kind:'house',what,by,x:p.x,z:p.z});}
 /** The list is the same one every time and holds until the next step. */
 step(dt:number,live:number,bodies:readonly Body[],night:NightState):readonly HouseCue[]{
  const quiet=night.firstNight&&night.live<FIRST_NIGHT,open=this.open;this.told.length=0;this.time+=live;this.bodies=bodies;this.visitor=null;for(const b of bodies)if(b.visitor)this.visitor=b;
  // The last wave runs outwards from the visitor: starting at the altar it would give the altar away.
  if(night.finale&&this.omen<0){this.omen=this.time;for(const b of this.blinds)if(!isFinite(b.start))b.start=this.time+(this.visitor?this.far(b.blind):0)/BLIND.wave;}
  this.stepMoons(dt,night,quiet);this.stepGates(dt,live,night,quiet);const rolled=this.stepBlinds(live,night);
  if(this.settle()||rolled||open!==this.open){this.revision++;if(rolled)this.hang();}return this.told;
 }
 /** The hall of moons. */
 private stepMoons(dt:number,night:NightState,quiet:boolean){
  const {moons,visitor:v,moonWay:way}=this;if(!moons.length)return;const first=moons[0].door,last=moons[moons.length-1].door,inLane=!!v&&Math.abs(v.x-first.x)<LEAF.lane&&v.z<first.z+6&&v.z>last.z-6;this.away=inLane?0:this.away+dt;
  let ajar=false,by=false;if(night.firstNight&&!this.woken&&!quiet)for(const m of moons){if(m.pair.p>=1)ajar=true;if(this.far(m.door)<MOON.rest)by=true;}
  const resting=quiet||night.firstNight&&!this.woken&&ajar&&by;if(night.firstNight&&!resting)this.woken=true;
  way.keep=night.phase===2&&this.away<MOON.linger;
  for(const {door,pair} of moons){
   way.force=resting||this.omen>=0&&this.time-this.omen>=(moons.length-1-door.index)*MOON.step;
   const p=pair.p;pair.step(dt,this.bodies,way);if(!p&&pair.p&&pair.by==='visitor')this.tell('leaf','visitor',door);
  }
 }
 /** The bell gates. On a first night a bell in the first three minutes leaves them alone. */
 private stepGates(dt:number,live:number,night:NightState,quiet:boolean){
  if(night.tolls!==this.rung){
   if(!quiet&&this.omen<0){this.swapped++;for(const b of this.blinds)if(!isFinite(b.start)&&b.blind.lot<this.swapped&&b.blind.lot<2)b.start=this.time+BLIND.delay+(night.origin?hypot2(b.blind.x-night.origin.x,b.blind.z-night.origin.z):0)/BLIND.wave;}
   this.rung=night.tolls;
  }
  // First every new way opens; only then do routes change over and the old ways close. Beside somebody who is being chased nothing moves in either direction, and the whole swap waits.
  const called=openColour(this.swapped,this.omen>=0);let ready=true;for(const {gate,pair} of this.gates)if((called==='both'||gate.colour===called)&&pair.p<GATE.free)ready=false;
  const hand=dt>live?dt:live;if(ready)this.open=called;this.creep=night.warning?Math.min(1,this.creep+live/2):0;
  for(let i=0;i<this.gates.length;i++){
   const {gate,pair}=this.gates[i],way=this.gateWays[i],own=called==='both'||gate.colour===called,p=pair.p,still=this.omen<0&&night.chased&&(p===0||p>=GATE.free)&&this.far(gate)<GATE.calm,stays=own?!still||p>0:!ready||still&&p>0;
   way.force=stays;way.opening=own?GATE.swing:LEAF.open;way.closing=this.swinging.has(gate)?GATE.swing:LEAF.close;
   // What the bell shuts stands still with the time; what the visitor's hand has opened shuts behind him all the same.
   way.fall=!stays&&pair.by==='visitor'?hand:live;pair.step(stays?live:hand,this.bodies,way);if(own)pair.by=null;
   if(!own&&p>=GATE.free&&pair.p<p&&!night.warning&&!pair.by)this.swinging.add(gate);if(pair.p===0)this.swinging.delete(gate);
   // The leaves that will close lean in by a hand's breadth while the bell gathers.
   if(own&&night.warning&&this.omen<0&&!quiet&&p>=GATE.free&&!still&&!this.crowded(gate))pair.p=1-GATE.creep/LEAF.travel*this.creep;
   // What a hand has opened shuts by itself behind it; of a mask's hand nobody is told, neither when it comes nor when it has gone.
   const master=own||!pair.by&&this.swinging.has(gate)?'bell':pair.by==='visitor'?p===0?'visitor':'house':null;
   if(master&&(p===0&&pair.p>0||p>=GATE.free&&pair.p<GATE.free))this.tell('gate',master,gate);
  }
 }
 /** True when one of them has cleared the view. */
 private stepBlinds(live:number,night:NightState){
  let cleared=false;
  for(const b of this.blinds){
   if(b.roll>=1||this.time<b.start||b.roll===0&&night.chased&&this.omen<0&&this.far(b.blind)<GATE.calm)continue;
   if(b.roll===0)this.tell('blind',this.omen>=0?'house':'bell',b.blind);const hung=b.roll<.5;b.roll=Math.min(1,b.roll+live/BLIND.roll);if(hung&&b.roll>=.5)cleared=true;
  }
  return cleared;
 }
 /** A new run: everything stands as on the first evening. The pairs stay the same objects, because sight and lamps hold on to them. */
 reset(firstNight=false){
  for(const m of this.moons)m.pair.set(firstNight?1:0);for(const g of this.gates)g.pair.set(g.gate.colour==='white'?1:0);for(const b of this.blinds){b.roll=0;b.start=Infinity;}
  this.open='white';this.rung=this.swapped=this.time=this.away=this.creep=0;this.omen=-1;this.woken=false;this.swinging.clear();this.told.length=0;this.revision++;this.settle();this.hang();
 }
 /** Moves the boxes after their leaves; true when one had to. */
 private settle(){
  const {pairs,placed,walls}=this;let moved=false;
  for(let i=0;i<pairs.length;i++){
   const pair=pairs[i];if(pair.p===placed[i])continue;placed[i]=pair.p;moved=true;
   for(let k=0;k<2;k++){const box=pair.place(k*2-1,walls[i*2+k]);if(pair.p>=1)box.minX=box.maxX=AWAY;}
  }
  if(moved)this.boxList=null;return moved;
 }
 private hang(){this.veilList=this.blinds.filter(b=>b.roll<.5).map(({blind:b})=>b.alongX?{minX:b.x-LEAF.half,maxX:b.x+LEAF.half,minZ:b.z-BLIND.half,maxZ:b.z+BLIND.half,minY:BLIND.minY,maxY:BLIND.maxY}:{minX:b.x-BLIND.half,maxX:b.x+BLIND.half,minZ:b.z-LEAF.half,maxZ:b.z+LEAF.half,minY:BLIND.minY,maxY:BLIND.maxY});}
 /** The leaves that stand in a way at this moment: a new list after every change, for whoever counts them. The rules take `walls`. */
 blockers():readonly MoverBox[]{return this.boxList??=this.pairs.flatMap(p=>p.boxes());}
 /** For sight alone, and only against eyes that do not already follow somebody within eight metres. */
 veils():readonly MoverBox[]{return this.veilList;}
 /** For the picture and the lamps, in the order moons, gates. */
 sightDoors(){return this.pairs.map(pair=>({spec:pair.plane,get progress(){return pair.p;}}));}
}

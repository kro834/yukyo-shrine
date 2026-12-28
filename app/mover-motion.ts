import {openColour,type Blind,type Gate,type MoonDoor,type Movers,type Plane} from './movers.ts';
/** How the three movers move. Pure: bodies and the bell go in, boxes, veils and opening shares come out. A mover never closes on a body, never asks who stands behind it, and never announces an enemy. */
export type Body={x:number;z:number;vx:number;vz:number;visitor:boolean;/** Seconds of touching before a leaf gives way to a mask; finale pursuers bring .18 and .12. */wait?:number;/** The gated passage in which a mask's way ends, −1 for none: its gates hold back whoever only wants to pass, never somebody who is sent there. */into?:number};
export type MoverBox={minX:number;maxX:number;minZ:number;maxZ:number;minY?:number;maxY?:number};
export const LEAF={half:1.36,travel:1.30,thick:.035,height:2.8,open:.42,close:.55,hold:.25,ahead:2,lead:.55,near:1.6,behind:2.2,touch:1.1,wait:.35,lane:2.4,radius:.42} as const;
export const GATE={swing:2.4,warning:12,creep:.12,calm:10,/** Open enough to count as open, the lean of the warning included. */free:.9} as const;
/** Slats from head height upwards; `hang` seconds after a bell the first one rolls, and the wave runs outwards. */
export const BLIND={minY:1.05,maxY:3,half:.025,delay:4.8,wave:22,roll:1.6} as const;
/** Nothing moves by itself in the first three minutes of somebody's very first night. */
export const FIRST_NIGHT=180;
export const MOON={rest:20,linger:6,step:.09} as const;
export class LeafPair{
 /** Share of the opening, 0 shut, 1 open. */p=0;private open=false;private idle=0;private wait=0;readonly plane:Plane;
 constructor(plane:Plane,p=0){this.plane=plane;this.p=p;this.open=p>0;}
 set(p:number){this.p=p;this.open=p>0;this.idle=this.wait=0;}
 /** Distance across the plane, position along it, speed towards it. */
 private read(b:Body){const {x,z,alongX}=this.plane,u=alongX?b.z-z:b.x-x,t=alongX?b.x-x:b.z-z,v=alongX?b.vz:b.vx;return {u,t,d:Math.abs(u),toward:-(Math.sign(u)||1)*v};}
 /** The smallest opening that no body overlaps. */
 private least(bodies:readonly Body[]){let p=0;for(const b of bodies){const {t,d}=this.read(b);if(d<LEAF.radius+LEAF.thick+.02&&Math.abs(t)<LEAF.half+LEAF.radius)p=Math.max(p,Math.min(1,(Math.abs(t)+LEAF.radius+.02)/LEAF.travel));}return p;}
 /** `may`: whom the pair obeys. `ahead`: it parts in time for a visitor who walks or runs towards it. `keep`: it stays as it is once open. */
 step(dt:number,bodies:readonly Body[],o:{may:(b:Body,side:number)=>boolean;ahead:boolean;keep?:boolean;force?:boolean;opening?:number;closing?:number;rest?:number}){
  let want=!!o.force,touch=false,patience:number=LEAF.wait,near=false;
  for(const b of bodies){const {u,t,d,toward}=this.read(b);if(Math.abs(t)>LEAF.lane||!o.may(b,Math.sign(u)||1))continue;
   if(b.visitor){if(d<=LEAF.behind)near=true;if(d<LEAF.near&&(toward>.1||this.p>0)||o.ahead&&toward>.3&&d<LEAF.ahead+LEAF.lead*toward)want=true;}
   else if(d<LEAF.touch&&(toward>.05||this.p>0)){touch=true;patience=Math.min(patience,b.wait??LEAF.wait);if(this.p>0||this.wait>=patience)want=true;}}
  this.wait=touch?this.wait+dt:0;const least=this.least(bodies);if(least>0&&this.p>0)want=true;
  if(want){this.open=true;this.idle=0;}else if(this.open&&!o.keep){this.idle+=dt;if(this.idle>LEAF.hold&&!near)this.open=false;}
  const goal=this.open?1:o.rest??0;this.p=goal>this.p?Math.min(goal,this.p+dt/(o.opening??LEAF.open)):Math.max(goal,least,this.p-dt/(o.closing??LEAF.close));
 }
 boxes():MoverBox[]{if(this.p>=1)return [];const {x,z,alongX}=this.plane,c=LEAF.travel*this.p;return [-1,1].map(s=>{const a=s<0?-LEAF.half:c,b=s<0?-c:LEAF.half;return alongX?{minX:x+a,maxX:x+b,minZ:z-LEAF.thick,maxZ:z+LEAF.thick,maxY:LEAF.height}:{minX:x-LEAF.thick,maxX:x+LEAF.thick,minZ:z+a,maxZ:z+b,maxY:LEAF.height};});}
}
export type NightState={/** Seconds of live time in this run. */live:number;firstNight:boolean;tolls:number;phase:0|1|2;warning:boolean;/** Where the bell found the visitor. */origin:{x:number;z:number}|null;chased:boolean;finale:boolean};
export type HouseCue={kind:'house';what:'leaf'|'gate'|'blind';by:'visitor'|'bell'|'house';x:number;z:number};
/** The house in motion. `dt` moves what the visitor's hand moves, `live` stands still with stopped time and moves the bell's work. */
export class MoverRuntime{
 readonly moons:readonly {door:MoonDoor;pair:LeafPair}[];readonly gates:readonly {gate:Gate;pair:LeafPair}[];readonly blinds:readonly {blind:Blind;/** 0 hangs, 1 is rolled up. */roll:number;start:number}[];
 /** The colour that routes may count on: all its gates stand open. Both only in the finale. */
 open:'white'|'black'|'both'='white';/** Changes with every box, veil or colour. */revision=0;
 private readonly movers:Movers;private rung=0;private swapped=0;private time=0;private away=0;private omen=-1;private boxList:MoverBox[]=[];private veilList:MoverBox[]=[];
 constructor(movers:Movers,firstNight=false){this.movers=movers;this.moons=movers.moons.map(door=>({door,pair:new LeafPair(door,firstNight?1:0)}));this.gates=movers.gates.map(gate=>({gate,pair:new LeafPair(gate,gate.colour==='white'?1:0)}));this.blinds=movers.blinds.map(blind=>({blind,roll:0,start:Infinity}));this.gather();}
 step(dt:number,live:number,bodies:readonly Body[],night:NightState):HouseCue[]{
  const cues:HouseCue[]=[],visitor=bodies.find(b=>b.visitor),far=(p:Plane)=>visitor?Math.hypot(p.x-visitor.x,p.z-visitor.z):Infinity,quiet=night.firstNight&&night.live<FIRST_NIGHT,before=this.state();this.time+=live;
  // The last wave runs outwards from the visitor: starting at the altar it would give the altar away.
  if(night.finale&&this.omen<0){this.omen=this.time;for(const b of this.blinds)if(!isFinite(b.start))b.start=this.time+(visitor?far(b.blind):0)/BLIND.wave;}
  // The hall of moons.
  const first=this.moons[0]?.door,last=this.moons[this.moons.length-1]?.door,inLane=!!first&&!!visitor&&Math.abs(visitor.x-first.x)<LEAF.lane&&visitor.z<first.z+6&&visitor.z>last!.z-6;this.away=inLane?0:this.away+dt;
  const resting=quiet||night.firstNight&&this.moons.some(m=>m.pair.p>=1)&&this.moons.some(m=>far(m.door)<MOON.rest)&&!this.woken;if(night.firstNight&&!resting)this.woken=true;
  for(const m of this.moons){const forced=resting||this.omen>=0&&this.time-this.omen>=(this.moons.length-1-m.door.index)*MOON.step,p=m.pair.p;
   m.pair.step(dt,bodies,{may:()=>true,ahead:true,force:forced,keep:night.phase===2&&this.away<MOON.linger});if(!p&&m.pair.p&&!forced)cues.push({kind:'house',what:'leaf',by:'visitor',x:m.door.x,z:m.door.z});}
  // The bell gates. On a first night a bell in the first three minutes leaves them alone.
  if(night.tolls!==this.rung){if(!quiet&&this.omen<0){this.swapped++;for(const b of this.blinds)if(!isFinite(b.start)&&b.blind.lot<this.swapped&&b.blind.lot<2)b.start=this.time+BLIND.delay+(night.origin?Math.hypot(b.blind.x-night.origin.x,b.blind.z-night.origin.z):0)/BLIND.wave;}this.rung=night.tolls;}
  // First every new way opens; only then do routes change over and the old ways close. Beside somebody who is being chased nothing moves in either direction, and the whole swap waits.
  const called=openColour(this.swapped,this.omen>=0),mine=(g:Gate)=>called==='both'||g.colour===called,hold=(g:Gate)=>this.omen<0&&night.chased&&far(g)<GATE.calm,ready=this.gates.every(g=>!mine(g.gate)||g.pair.p>=GATE.free);
  if(ready)this.open=called;if(!night.warning)this.creep=0;else this.creep=Math.min(1,this.creep+live/2);
  for(const g of this.gates){const own=mine(g.gate),p=g.pair.p,still=hold(g.gate)&&(p===0||p>=GATE.free),stays=own?!still||p>0:!ready||still&&p>0,inner=(b:Body)=>(b.x-g.gate.x)*g.gate.out[0]+(b.z-g.gate.z)*g.gate.out[1]<0;
   g.pair.step(stays?live:Math.max(dt,live),bodies,{may:b=>inner(b)||b.into===g.gate.passage,ahead:false,force:stays,opening:own?GATE.swing:LEAF.open,closing:this.swinging.has(g.gate)?GATE.swing:LEAF.close});
   if(!own&&p>=GATE.free&&g.pair.p<p&&!night.warning)this.swinging.add(g.gate);if(g.pair.p===0)this.swinging.delete(g.gate);
   // The leaves that will close lean in by a hand's breadth while the bell gathers.
   if(own&&night.warning&&this.omen<0&&!quiet&&p>=GATE.free&&!still&&!bodies.some(b=>Math.hypot(b.x-g.gate.x,b.z-g.gate.z)<1.2))g.pair.p=1-GATE.creep/LEAF.travel*this.creep;
   if(p===0&&g.pair.p>0||p>=GATE.free&&g.pair.p<GATE.free)cues.push({kind:'house',what:'gate',by:own||this.swinging.has(g.gate)?'bell':'house',x:g.gate.x,z:g.gate.z});}
  // The blinds.
  for(const b of this.blinds)if(b.roll<1&&this.time>=b.start&&!(b.roll===0&&night.chased&&this.omen<0&&far(b.blind)<GATE.calm)){if(b.roll===0)cues.push({kind:'house',what:'blind',by:this.omen>=0?'house':'bell',x:b.blind.x,z:b.blind.z});b.roll=Math.min(1,b.roll+live/BLIND.roll);}
  if(before!==this.state()){this.revision++;this.gather();}return cues;
 }
 /** A new run: everything stands as on the first evening. The pairs stay the same objects, because sight and lamps hold on to them. */
 reset(firstNight=false){for(const m of this.moons)m.pair.set(firstNight?1:0);for(const g of this.gates)g.pair.set(g.gate.colour==='white'?1:0);for(const b of this.blinds){b.roll=0;b.start=Infinity;}this.open='white';this.rung=this.swapped=this.time=this.away=this.creep=0;this.omen=-1;this.woken=false;this.swinging.clear();this.revision++;this.gather();}
 private creep=0;private woken=false;private readonly swinging=new Set<Gate>();
 private state(){let s=this.open;for(const m of this.moons)s+=m.pair.p+',';for(const g of this.gates)s+=g.pair.p+',';for(const b of this.blinds)s+=(b.roll<.5?0:1);return s;}
 private gather(){this.boxList=[...this.moons.flatMap(m=>m.pair.boxes()),...this.gates.flatMap(g=>g.pair.boxes())];this.veilList=this.blinds.filter(b=>b.roll<.5).map(({blind:b})=>b.alongX?{minX:b.x-LEAF.half,maxX:b.x+LEAF.half,minZ:b.z-BLIND.half,maxZ:b.z+BLIND.half,minY:BLIND.minY,maxY:BLIND.maxY}:{minX:b.x-BLIND.half,maxX:b.x+BLIND.half,minZ:b.z-LEAF.half,maxZ:b.z+LEAF.half,minY:BLIND.minY,maxY:BLIND.maxY});}
 /** For collision, enemies, flash and bells: the same array until something changes. */
 blockers():readonly MoverBox[]{return this.boxList;}
 /** For sight alone, and only against eyes that do not already follow somebody within eight metres. */
 veils():readonly MoverBox[]{return this.veilList;}
 /** For the picture and the lamps, in the order moons, gates. */
 sightDoors(){return [...this.moons.map(m=>m.pair),...this.gates.map(g=>g.pair)].map(pair=>({spec:pair.plane,get progress(){return pair.p;}}));}
}

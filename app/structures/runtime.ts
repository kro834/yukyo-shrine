import type {Obstacle,Position} from '../movement.ts';
import type {SightDoor} from '../sightlines.ts';
import {hypot2,segmentHits} from '../spatial.ts';
import {turned} from './lift.ts';
import {DIR,SIZE,openMouths} from './plan.ts';
import {Carry,Drop,type Follower,type Send} from './ride.ts';
import {cellCode,inSpan,SPAN} from './shell.ts';
import type {Kind,Placed,Ride,Rule,RuleContext,StructurePlan,ZoneKind} from './types.ts';

/** Metres a second at which a closing gate carries a body out of its way. */
const EVICT_PACE=2.5,RADIUS=.42;
/** A bell changes a structure only when nothing of it was in sight for so many seconds and the visitor is so many metres away. */
export const UNSEEN=3,FAR=20;
/** What refuses in the first minutes of a first night, and what is tied up with a red cord at the end. */
const BOUND=new Set(['rinzo','shoro','hoist','butai']),TIED=new Set(['shoro','hoist','suisha']);
export const BOUND_LINE='まだ、固く縛られている',LOW_LINE='低い。屈めば入れる。',LOOKED_LINE='見渡した';
const ZONES:readonly ZoneKind[]=['low','hush','loud','wade','lookout','reserved'];
type Area={kind:number;value:number;/** One bit for each state in which it counts. */states:number;minX:number;maxX:number;minZ:number;maxZ:number;structure:number};
type Who='visitor'|'visitor-low'|'masks';
/** An edge of the grid that a gate closes in some of its states. */
type Leaf=SightDoor&{progress:number;shutIn:ReadonlySet<number>};
/** A curtain in a mouth, pushed aside by whoever is near. */
type Cloth=SightDoor&{progress:number;at:Position;near:number};
/** One structure while the night runs. */
type House={p:Placed;rule:Rule|undefined;drop:Drop|null;carry:Carry|null;gates:readonly Obstacle[][];crawl:Obstacle[];state:number;leaves:Leaf[];cloths:Cloth[];used:number;
  /** Bells it still owes a change to, and for how long nobody has seen it. */due:(1|2|3)[];unseen:number;watched:Int32Array;
  minX:number;maxX:number;minZ:number;maxZ:number;/** Where a mask runs while the visitor is in here behind a gate; empty while every cell can be reached. */cut:Set<number>;lanes:readonly Position[]};
const NOBODY:Position={x:0,z:0};

/** Everything of the structures that has a state: gates, prompts, rides, zones, and what the bells change. No scene, no enemies. */
export class StructureRuntime{
  revision=0;
  readonly sightDoors:readonly SightDoor[];
  /** The structure on whose lookout the visitor stands, −1 for none: whose far view is added to his own. */
  lookout=-1;
  /** Structures from which he has looked round this night. */
  readonly surveyed=new Set<number>();
  // Bells change their state, never the set of curtains or low openings. Walk just those on every step.
  private readonly cloths:Cloth[];private readonly crawl:Obstacle[];
  private readonly houses:House[];private readonly areas:(Area[]|undefined)[]=new Array(SPAN*SPAN);
  private readonly lists:Record<Who,Obstacle[]>={visitor:[],'visitor-low':[],masks:[]};
  private rider:House|null=null;private tolls=0;private tied=false;private bound=0;private still=0;private readonly last={x:NaN,z:NaN};private standing=true;
  constructor(readonly plan:StructurePlan,private readonly ctx:RuleContext,kinds:readonly Pick<Kind,'id'|'rule'>[],lessMotion:()=>boolean=()=>false){
    const rules=new Map(kinds.map(k=>[k.id,k.rule]));
    this.houses=plan.placed.map(p=>this.open(p,rules.get(p.kind)?.(p,ctx),lessMotion));
    this.cloths=this.houses.flatMap(h=>h.cloths);this.crawl=this.houses.flatMap(h=>h.crawl);
    this.sightDoors=this.houses.flatMap(h=>[...h.leaves,...h.cloths]);
    plan.placed.forEach((p,structure)=>this.spread(p,structure));
    this.rebuild();
  }
  private open(p:Placed,rule:Rule|undefined,lessMotion:()=>boolean):House{
    const gates=p.plan.gates.map(g=>g.map(p.box)),crawl=(p.plan.crawl??[]).map(p.box),drop=p.plan.drop?new Drop(p,this.ctx,lessMotion):null;
    const xs=p.cells.map(c=>c.x*SIZE),zs=p.cells.map(c=>c.z*SIZE),watched=new Set<number>();
    // Whoever sees a lane beside it may see the thing itself, over a rail and across the water.
    for(const c of p.cells)for(const [dx,dz] of [[0,0],...DIR])if(inSpan(c.x+dx,c.z+dz))watched.add(cellCode(c.x+dx,c.z+dz));
    for(const m of p.mouths)watched.add(cellCode(...m.lane));
    return {p,rule,drop,carry:drop?.spec.carries?new Carry(drop):null,gates,crawl,state:rule?.state()??0,leaves:leaves(gates),cloths:cloths(p),used:0,due:[],unseen:0,watched:Int32Array.from(watched),
      minX:Math.min(...xs)-2,maxX:Math.max(...xs)+2,minZ:Math.min(...zs)-2,maxZ:Math.max(...zs)+2,cut:new Set(),lanes:p.mouths.map(m=>({x:m.lane[0]*SIZE,z:m.lane[1]*SIZE}))};
  }
  /** Files every zone under each cell it touches, so that asking costs one read and a few comparisons. */
  private spread(p:Placed,structure:number){
    for(const zone of p.plan.zones)for(const [x1,z1,x2,z2] of zone.rects){
      const b=p.box({minX:x1,maxX:x2,minZ:z1,maxZ:z2}),area={kind:ZONES.indexOf(zone.kind),value:zone.value,states:zone.states?zone.states.reduce((bits,s)=>bits|1<<s,0):-1,minX:b.minX,maxX:b.maxX,minZ:b.minZ,maxZ:b.maxZ,structure};
      for(let x=Math.round(b.minX/SIZE);x<=Math.round(b.maxX/SIZE);x++)for(let z=Math.round(b.minZ/SIZE);z<=Math.round(b.maxZ/SIZE);z++)if(inSpan(x,z))(this.areas[cellCode(x,z)]??=[]).push(area);
    }
  }
  private area(kind:ZoneKind,x:number,z:number):Area|null{
    const i=Math.round(x/SIZE),j=Math.round(z/SIZE);if(!inSpan(i,j))return null;
    const list=this.areas[cellCode(i,j)];if(!list)return null;const k=ZONES.indexOf(kind);
    for(let n=0;n<list.length;n++){const a=list[n];if(a.kind===k&&x>=a.minX&&x<=a.maxX&&z>=a.minZ&&z<=a.maxZ&&a.states>>this.houses[a.structure].state&1)return a;}
    return null;
  }
  /** Value of the zone at a point of the ground storey, 0 where there is none. */
  zone(kind:ZoneKind,x:number,z:number):number{return this.area(kind,x,z)?.value??0;}
  /** Factor on the noise of steps, doors and slams. */
  hush(x:number,z:number):number{return this.area('hush',x,z)?.value??1;}

  get riding(){return this.rider!==null;}
  /** In the air over a gap in a rail: nobody can take hold of such a body. */
  get dropping(){return !!this.rider?.drop?.riding;}
  /** Factor on the pace of the visitor: a stagger after a leap, water round the knees. */
  pace(p:Position):number{let f=1;for(const h of this.houses)if(h.drop)f=Math.min(f,h.drop.pace);const w=this.zone('wade',p.x,p.z);return w>0?Math.min(f,w):f;}
  /** Metres by which the eyes sink on landing. */
  get dip(){let d=0;for(const h of this.houses)if(h.drop)d=Math.max(d,h.drop.dip);return d;}

  gates(who:Who):Obstacle[]{return this.lists[who];}
  /** New lists whenever a state has changed; between two changes everybody holds the same arrays. */
  private refresh(){
    let changed=false;for(let i=0;i<this.houses.length;i++){const h=this.houses[i],s=h.rule?.state()??0;if(s!==h.state){h.state=s;changed=true;}}
    if(changed)this.rebuild();return changed;
  }
  private rebuild(){
    const visitor:Obstacle[]=[],low:Obstacle[]=[],masks:Obstacle[]=[];
    for(const h of this.houses){
      const now=h.gates[h.state]??[];low.push(...now);visitor.push(...now,...h.crawl);masks.push(...now);if(h.state===0)masks.push(...h.crawl);
      for(const l of h.leaves)l.progress=l.shutIn.has(h.state)?0:1;
      this.reach(h);
    }
    this.lists.visitor=visitor;this.lists['visitor-low']=low;this.lists.masks=masks;this.revision++;
  }
  /** The cells of a structure that no mask can walk to as its gates stand now. */
  private reach(h:House){
    h.cut.clear();const shut=[...h.gates[h.state]??[],...h.state===0?h.crawl:[]];if(!shut.length)return;
    const met=new Set<number>(),queue:(readonly [number,number])[]=[],go=(a:readonly [number,number],b:readonly [number,number])=>{const c=cellCode(b[0],b[1]);if(met.has(c)||segmentHits(shut,a[0]*SIZE,a[1]*SIZE,b[0]*SIZE,b[1]*SIZE))return;met.add(c);queue.push(b);};
    const floor=new Set(h.p.cells.filter(c=>c.floor).map(c=>cellCode(c.x,c.z)));
    for(const m of h.p.mouths)go(m.stub[0]??m.lane,m.cell);
    for(let n=0;n<queue.length;n++){const [x,z]=queue[n];for(const [dx,dz] of DIR)if(floor.has(cellCode(x+dx,z+dz))&&this.plan.joined(x,z,x+dx,z+dz))go([x,z],[x+dx,z+dz]);}
    for(const c of floor)if(!met.has(c))h.cut.add(c);
  }
  /** Where masks should run while the visitor is in a cell they cannot reach: the nearest mouth. Null: no gate is in the way. */
  standIn(p:Position):Position|null{
    const x=Math.round(p.x/SIZE),z=Math.round(p.z/SIZE);if(!inSpan(x,z))return null;
    const n=this.plan.at(x,z);if(n<0)return null;const h=this.houses[n];if(!h.cut.has(cellCode(x,z)))return null;
    let best:Position|null=null,least=Infinity;for(const l of h.lanes){const d=(l.x-p.x)**2+(l.z-p.z)**2;if(d<least){least=d;best=l;}}return best;
  }

  /** The first minutes of a first night: machines refuse. Call it when the run begins, with 0 for everybody else. */
  bind(seconds:number){this.bound=seconds;}
  /** The rope beside the bell is a way down, not a machine: only the leap from the stage is refused among the drops. */
  private refuses(h:House,drop:boolean){return this.bound>0&&(drop?h.p.kind==='butai':BOUND.has(h.p.kind));}
  private idle(h:House){return this.tied&&TIED.has(h.p.kind);}
  private near(h:House,p:Position){return p.x>h.minX-3&&p.x<h.maxX+3&&p.z>h.minZ-3&&p.z<h.maxZ+3;}
  private call(h:House,p:Position,floor:number){return this.near(h,p)&&!this.idle(h)&&h.rule?.prompt?.(p,floor)||(this.near(h,p)&&h.drop?.prompt(p,floor))||'';}
  prompt(p:Position,floor:number,standing=true):string{
    this.standing=standing;if(this.rider)return '';
    for(const h of this.houses){const text=this.call(h,p,floor);if(text)return text;}
    return '';
  }
  interact(p:Position,floor:number):boolean{
    if(this.rider)return false;
    for(const h of this.houses){
      if(!this.call(h,p,floor))continue;
      const byRule=!this.idle(h)&&!!h.rule?.prompt?.(p,floor);
      if(this.refuses(h,!byRule)){this.ctx.say(BOUND_LINE);return true;}
      // A drop goes on in the next step, where the ride is handed over; a rule may begin one there as well.
      if(!(byRule?h.rule!.use?.(p,floor):h.drop?.use(p,floor)))continue;
      h.used++;if(!byRule)this.rider=h;this.refresh();return true;
    }
    return false;
  }
  /** `move`: where the visitor wants to go, in world directions. While a ride lasts, it alone says where he is. */
  step(dt:number,p:Position,floor:number,move:Position=NOBODY,/** Time as the hands feel it: a stagger lasts as long while the clock stands still. */felt?:number):Ride|null{
    this.bound=Math.max(0,this.bound-dt);let ride:Ride|null=null;
    for(let i=0;i<this.houses.length;i++){
      const h=this.houses[i],free=!this.rider||this.rider===h;
      const own=h.rule?.step?.(dt,p,floor)??null;
      let next=own&&free?own:null;
      if(!next&&h.drop){const drops=h.drop.step(dt,p,floor,free&&!this.refuses(h,true)?move:NOBODY,felt);if(drops&&free){if(!this.rider)h.used++;next=drops;}}
      if(next){ride=next;this.rider=next.done?null:h;}else if(this.rider===h)this.rider=null;
    }
    if(!this.rider)this.notice(dt,p,floor);
    this.brush(p,floor);this.refresh();return ride;
  }
  private brush(p:Position,floor:number){
    for(const c of this.cloths)c.progress=floor<.5&&(p.x-c.at.x)**2+(p.z-c.at.z)**2<c.near*c.near||this.ctx.masksNear(c.at,c.near)>0?1:0;
  }
  /** What the visitor learns by standing somewhere: that a mouth is low, that a place looks far. */
  private notice(dt:number,p:Position,floor:number){
    this.lookout=-1;const moved=hypot2(p.x-this.last.x,p.z-this.last.z);this.last.x=p.x;this.last.z=p.z;this.still=moved>.3*dt?0:this.still+dt;
    if(floor>.5)return;
    if(this.standing)for(const o of this.crawl)if(p.x>o.minX-1&&p.x<o.maxX+1&&p.z>o.minZ-1&&p.z<o.maxZ+1)this.ctx.say(LOW_LINE,true);
    const a=this.area('lookout',p.x,p.z);if(!a)return;this.lookout=a.structure;
    if(this.still>=a.value&&!this.surveyed.has(a.structure)){this.surveyed.add(a.structure);this.ctx.say(LOOKED_LINE,true);}
  }
  /** After `step`: the mask on the visitor's heels leaps after him. Returns its id, or −1. */
  follow(dt:number,masks:Iterable<Follower>,visitor:Position,send:Send):number{
    let id=-1;for(let i=0;i<this.houses.length;i++){const carry=this.houses[i].carry;if(carry)id=Math.max(id,carry.step(dt,masks,visitor,send));}return id;
  }
  /** Moves a body out of a gate that has closed on it, by the shortest way that is free. Null: nothing holds it. */
  evict(p:Position,dt:number,who:Who='visitor-low'):Position|null{
    const list=this.lists[who];let held:Obstacle|null=null;
    for(let i=0;i<list.length&&!held;i++)if(inside(list[i],p.x,p.z))held=list[i];
    if(!held)return null;
    let best:Position|null=null,least=Infinity;
    for(let d=0;d<4;d++){
      const [dx,dz]=DIR[d],x=dx?dx>0?held.maxX+RADIUS+.01:held.minX-RADIUS-.01:p.x,z=dz?dz>0?held.maxZ+RADIUS+.01:held.minZ-RADIUS-.01:p.z,way=Math.abs(x-p.x)+Math.abs(z-p.z);
      if(way<least&&!list.some(o=>inside(o,x,z))&&!this.plan.boxes.some(o=>inside(o,x,z))){least=way;best={x,z};}
    }
    if(!best)return null;const share=Math.min(1,EVICT_PACE*dt/Math.max(least,1e-6));
    return {x:p.x+(best.x-p.x)*share,z:p.z+(best.z-p.z)*share};
  }

  toll(count:1|2|3){this.tolls=count;for(const h of this.houses)if(h.rule?.toll)h.due.push(count);}
  /** `seen(cellCode(x,z))`: is this cell, or one that touches it, listed by the sight system right now? Carried out where
   * nobody looks, and never undone by looking. */
  settle(seen:(cell:number)=>boolean,p:Position,dt:number){
    for(let n=0;n<this.houses.length;n++){
      const h=this.houses[n];if(!h.due.length)continue;
      let watched=false;for(let i=0;i<h.watched.length&&!watched;i++)watched=seen(h.watched[i]);
      h.unseen=watched?0:h.unseen+dt;
      const x=Math.max(h.minX-p.x,p.x-h.maxX,0),z=Math.max(h.minZ-p.z,p.z-h.maxZ,0);
      if(h.unseen<UNSEEN||x*x+z*z<=FAR*FAR)continue;
      for(const count of h.due)h.rule!.toll!(count);h.due.length=0;h.unseen=0;this.refresh();
    }
  }
  finale(){this.tied=true;for(const h of this.houses)h.rule?.finale?.();this.refresh();}
  /** Captured, or the same seed once more: every structure as it stood at dusk. */
  reset(){
    for(const h of this.houses){h.rule?.reset?.();h.drop?.reset();h.carry?.reset();h.used=0;h.due.length=0;h.unseen=0;h.state=h.rule?.state()??0;}
    this.rider=null;this.tolls=0;this.tied=false;this.bound=0;this.still=0;this.lookout=-1;this.surveyed.clear();this.last.x=this.last.z=NaN;this.rebuild();
  }
  /** Ends a ride and nothing else: the visitor was caught in it. */
  release(){for(const h of this.houses){h.drop?.reset();h.carry?.reset();}this.rider=null;}
  snapshot(){return {states:this.houses.map(h=>h.state),used:this.houses.map(h=>h.used),tolls:this.tolls};}
  /** Where a group of the instanced movers stands, as a matrix in local metres; `out` is left alone where nothing moves. */
  pose(placed:number,group:string,out:Float32Array){this.houses[placed]?.rule?.pose?.(group,out);}
  private screens:Obstacle[]=[];private blinds:readonly Obstacle[]|null=null;private drawn=-1;
  /** All that hangs between two pairs of eyes now: the blinds of the house and every curtain nobody stands at. The same list until one of them moves. */
  veils(blinds:readonly Obstacle[]):Obstacle[]{
    let drawn=0;for(let n=0;n<this.cloths.length;n++)if(!this.cloths[n].progress)drawn|=1<<n;
    if(blinds===this.blinds&&drawn===this.drawn)return this.screens;
    this.blinds=blinds;this.drawn=drawn;this.screens=[...blinds];
    for(const {spec:{x,z,alongX},progress} of this.cloths)if(!progress){const w=alongX?1.1:.05,d=alongX?.05:1.1;this.screens.push({minX:x-w,maxX:x+w,minZ:z-d,maxZ:z+d,maxY:2.4});}
    return this.screens;
  }
  /** Its state as it was last published: what gates, sight doors and the picture agree on. */
  state(placed:number){return this.houses[placed]?.state??0;}
}
/** Curtains by the mouths of the plan; one whose lane was not met has a wall there. */
function cloths(p:Placed):Cloth[]{
  const open=openMouths(p);
  return (p.plan.cloth??[]).flatMap(({mouth,near})=>{
    const m=p.plan.mouths[mouth];if(!open.includes(m))return [];
    const c=p.cells.find(c=>c.i===m[0]&&c.j===m[1])!,[dx,dz]=DIR[turned(m[2],p.turn)],at={x:c.x*SIZE+dx*SIZE/2,z:c.z*SIZE+dz*SIZE/2};
    return [{spec:{...at,alongX:dz!==0},progress:0,at,near}];
  });
}
const inside=(o:Obstacle,x:number,z:number)=>x>o.minX-RADIUS&&x<o.maxX+RADIUS&&z>o.minZ-RADIUS&&z<o.maxZ+RADIUS;
/** Gates stand somewhere inside a cell; for eyes and lamps they close the edge they are nearest to. */
function leaves(gates:readonly Obstacle[][]):Leaf[]{
  const found=new Map<string,Leaf>();
  gates.forEach((list,state)=>{for(const o of list){
    if((o.maxY??9)<1.1)continue;
    const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,cx=Math.round(x/SIZE)*SIZE,cz=Math.round(z/SIZE)*SIZE,east=Math.abs(x-cx)>Math.abs(z-cz),spec=east?{x:cx+Math.sign(x-cx)*2,z:cz,alongX:false}:{x:cx,z:cz+Math.sign(z-cz)*2,alongX:true},k=spec.x+','+spec.z;
    let leaf=found.get(k);if(!leaf)found.set(k,leaf={spec,progress:1,shutIn:new Set()});(leaf.shutIn as Set<number>).add(state);
  }});
  return [...found.values()];
}

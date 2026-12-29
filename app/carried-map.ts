import {STAIRS,VOID_CELLS,stairRails,upperDoors,upperPartitions} from './annex.ts';
import {RED_AREAS} from './area-rules.ts';
import type {CircusPlan} from './circus-types.ts';
import type {Reading,Site} from './crossing-lanterns.ts';
import {UPPER_ROOMS} from './dark-sight.ts';
import type {Colour,District} from './districts.ts';
import {areaTitle} from './hud-sample.ts';
import {Ink,MapMemory,cellAt,cellIndex,districtCells,STEPS,planWork,walkWays,type MapPlan,type MapSource,type MapThing} from './ink-map.ts';
import {sketchWork} from './map-sketch.ts';
import type {Position} from './movement.ts';
import type {Placement} from './placement.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {mapPlates,type MapPlate} from './structures/index.ts';
import type {Doors} from './shrine-gameplay.ts';
import type {ShrineGoal} from './shrine-goal.ts';
import {HIGH_STAIRS,SECOND_DECK,THIRD_DECK,highRails} from './vertical-layout.ts';

export type Storey=0|1|2;
/** A visitor on a flight of stairs belongs to the storey whose floor is in front of their eyes. */
export const storeyOf=(elevation:number):Storey=>elevation>7?2:elevation>2.4?1:0;
export type MapSite=Pick<Placement,'beads'|'notes'|'mirrorPickups'|'itemPickups'>&{
  layout:ReturnType<typeof createSectorLayout>;doors:Doors;goal:ShrineGoal;circusPlan?:CircusPlan;
  districts:readonly District[];sites:readonly Site[];placeName:(p:Position,elevation:number)=>string;
};
export type Glance={position:Position;yaw:number;elevation:number;torch:boolean};
type Leaf={progress:number};
/** Metres to which structures are made out from a lookout. */
const FAR_VIEW=96;
/** How many cells of a corridor get ink with the torch and without, how often one looks round, and how far a door must
 * stand open to be looked through. */
const SIGHT={torch:6,dark:3},GLANCE=.25,AJAR=.5;
const ajar=(leaf:Leaf)=>leaf.progress>AJAR;
const isRed=(kind:string)=>kind==='yokocho'||(RED_AREAS as readonly string[]).includes(kind),never=()=>false;
const middle=(s:{minX:number;maxX:number})=>(s.minX+s.maxX)/2;
/** Flights rise toward +z: the way up begins in the cell before the foot, the way down in the one behind the head. */
const FLIGHTS=[STAIRS,HIGH_STAIRS].flatMap((list,low)=>list.flatMap(s=>[{x:middle(s),z:s.minZ-2,floor:low as Storey,up:true},{x:middle(s),z:s.maxZ+2,floor:low+1 as Storey,up:false}]));
/** The deck's own table leaves out the first storey of the annex, which would be a hole in the sheet. The one real hole is the void of the great hall. */
const SECOND=[...SECOND_DECK.cells,...Array.from({length:108},(_,i)=>({x:12+i%12,z:Math.floor(i/12),kind:'hall'})).filter(c=>!SECOND_DECK.grid.has(c.x+','+c.z)&&!VOID_CELLS.some(v=>v.x===c.x&&v.z===c.z))];

/** A piece of work under the name of its step. */
function* named<T>(name:string,work:Generator<void,T>):Generator<string,T>{for(;;){const step=work.next();yield name;if(step.done)return step.value;}}
/** The sheets of the three storeys, still blank. Only walls count: a cupboard is no wall on a map. */
function* drawPlans({layout}:MapSite):Generator<string,readonly [MapPlan,MapPlan,MapPlan]>{
  const ways=yield* named('ways',walkWays(layout.walked,[...layout.obstacles,...stairRails]));
  const ground=yield* named('sheet',planWork(0,layout.walked,ways,layout.doors,layout.rooms,isRed));
  ground.sketch=yield* named('sketch',sketchWork(layout));
  const over=yield* named('sheets',walkWays(SECOND,[...SECOND_DECK.walls,...upperPartitions,...stairRails,...highRails])),second=yield* named('sheets',planWork(1,SECOND,over,upperDoors,UPPER_ROOMS,never));
  const top=yield* named('sheets',walkWays(THIRD_DECK.cells,[...THIRD_DECK.walls,...highRails])),third=yield* named('sheets',planWork(2,THIRD_DECK.cells,top,[],[],never));
  return [ground,second,third];
}
type Plate=MapPlate&Pick<MapThing,'rise'>;
/** The plates of the structures. The hoist lifts a body a storey, so right after its own plate follows a second one for the sheet above, known from the gallery it comes out on. */
const platesOf=({structures}:MapSite['layout']):Plate[]=>mapPlates(structures).flatMap((p,i):Plate[]=>structures.placed[i].kind!=='hoist'?[p]:[{...p,rise:1},{...p,id:p.id+'-above',floor:4.8,rise:-1,cells:p.cells.flatMap(c=>STEPS.map(([dx,dz])=>({x:c.x+dx,z:c.z+dz}))).filter(c=>SECOND_DECK.grid.has(c.x+','+c.z))}]);
/** Which district the ground of a cell belongs to, −1 for the ways between two districts. */
function owners({layout,districts}:MapSite){
  const plots=layout.sectors.map(s=>({s,index:districts.findIndex(d=>d.centre.x===(s.x1+s.x2)*2&&d.centre.z===(s.z1+s.z2)*2)}));
  return (x:number,z:number)=>plots.find(({s})=>x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2)?.index??-1;
}
/** 絵図 as it is carried through a run: the ink, what was noticed on the way, and the one object the page reads both from.
 * It is told what the visitor sees. Nobody tells it where a mask is, and it has no way to ask. */
export class CarriedMap{
  /** One reused object. */
  readonly source:MapSource;
  private inks:readonly [Ink,Ink,Ink];
  private readonly memory:MapMemory;private readonly ownerOf:(x:number,z:number)=>number;private readonly centres:readonly Position[];
  /** Doors by storey and by their place in metres, as the sheet asks for them. */
  private readonly leaves:readonly ReadonlyMap<string,Leaf>[];
  /** Doors that ended the last look down a corridor: when one opens there is more to see from the same spot. */
  private readonly shut:Leaf[]=[];
  private readonly things:readonly {thing:MapThing;there:()=>boolean}[];private readonly present:MapThing[]=[];
  private readonly beads:Placement['beads'];private readonly placeName:MapSite['placeName'];
  /** What each lantern last said, by district. */
  private readonly told=new Map<number,Reading>();
  private readonly here={x:0,z:0,yaw:0,floor:0 as Storey};private readonly eye={x:0,z:0,yaw:0,floor:0};
  private readonly plates:readonly Plate[];
  private spot=-1;private wait=0;private needsLight=false;

  constructor(site:MapSite,plans:readonly [MapPlan,MapPlan,MapPlan]){
    const {layout,doors,districts,sites,beads,placeName}=site;
    this.beads=beads;this.placeName=placeName;this.ownerOf=owners(site);this.centres=districts.map(d=>d.centre);this.plates=platesOf(layout);this.things=[...thingsOf(site),...this.plates.map(thing=>({thing,there:()=>true}))];
    this.memory=new MapMemory(districts.map(d=>({...(sites.find(s=>s.index===d.index)?.position??d.centre),kana:d.kana,colour:d.colour})),FLIGHTS);
    this.leaves=[0,1,2].map(floor=>new Map(doors.states.filter(d=>storeyOf(d.spec.floor??0)===floor).map(d=>[d.spec.x+','+d.spec.z,d])));
    this.inks=[new Ink(plans[0]),new Ink(plans[1]),new Ink(plans[2])];
    this.source={inks:this.inks,marks:floor=>this.memory.marks(floor,this.inks[floor],this.found(),this.bundle()),player:()=>this.here,place:'',rooms:layout.rooms.length,legible:true,open:'white'};
  }
  /** Things that still lie where they were seen. What fell with a captured visitor has its own mark. */
  private found(){this.present.length=0;for(const t of this.things)if(t.there())this.present.push(t.thing);return this.present;}
  private bundle(){const b=this.beads.find(b=>b.dropped&&!b.collected);return b?{...b.position,floor:b.floor}:null;}
  private readonly through=(edge:{x:number;z:number})=>{const leaf=this.leaves[this.here.floor].get(edge.x+','+edge.z);if(!leaf||ajar(leaf))return true;this.shut.push(leaf);return false;};

  /** Once a step. `burning` tells of each lantern whether it burns, `clear` whether nothing stands between two points. */
  look(dt:number,g:Glance,burning:(district:number)=>boolean,clear:(a:Position,b:Position)=>boolean){
    const {here,eye}=this;
    here.x=eye.x=g.position.x;here.z=eye.z=g.position.z;here.yaw=eye.yaw=g.yaw;here.floor=storeyOf(g.elevation);eye.floor=g.elevation;
    this.source.legible=!this.needsLight||g.torch;
    const spot=(here.floor*1e6+cellAt(here.x,here.z))*2+(g.torch?1:0);
    if(spot!==this.spot||this.shut.some(ajar)){
      this.spot=spot;this.shut.length=0;this.source.place=areaTitle(this.placeName(g.position,g.elevation));
      this.inks[here.floor].visit(Math.round(here.x/4),Math.round(here.z/4),g.torch?SIGHT.torch:SIGHT.dark,this.through);
    }
    if((this.wait-=dt)>0)return;
    this.wait=GLANCE;this.recognise();this.memory.look(eye,this.found(),burning,clear);
  }
  /** A structure is known from the first of its floor on the sheet, and used by whoever has stood on it. */
  private recognise(){
    this.plates.forEach((p,i)=>{
      if(p.used)return;const {level}=this.inks[storeyOf(p.floor)];
      // Whoever only passes the upper end has not been lifted.
      for(const {x,z} of p.cells){const ink=level[cellIndex(x,z)];if(ink)this.memory.notice(p.id);if(ink>1&&!p.floor){p.used=true;break;}}
      if(p.floor)p.used=this.plates[i-1].used;
    });
  }
  /** From a high place: the two districts next to it, thin, and every structure as far as one sees. */
  survey(at:Position){
    const near=this.centres.map((c,index)=>({index,far:Math.hypot(c.x-at.x,c.z-at.z)})).sort((a,b)=>a.far-b.far).slice(0,2);
    for(const {index} of near)this.inks[0].copy(districtCells(this.inks[0].plan,index,this.ownerOf).cells);
    for(const p of this.plates)if(!p.floor&&Math.hypot(p.x-at.x,p.z-at.z)<=FAR_VIEW)this.memory.notice(p.id);
  }
  /** A flame hands its district over: the ways through it, and the names of those they lead to. */
  lit(site:Site,reading:Reading){const own=districtCells(this.inks[0].plan,site.index,this.ownerOf);this.inks[0].copy(own.cells);this.told.set(site.index,reading);this.memory.lit(site.index,reading,own.linked);}
  /** A flame that says something else than before. A dark one is only noticed by looking. */
  changed(site:Site,reading:Reading){this.told.set(site.index,reading);this.memory.lit(site.index,reading);}
  /** The lantern of a district as the visitor knows it. That a mask put it out must not show anywhere before it is seen. */
  reading(district:number):Reading|null{return this.memory.speaks(district)?this.told.get(district)??null:null;}
  /** A room was read through its paper. `room` counts the rooms of the ground floor first, then those above. */
  read(room:number,colour:Colour|null){const above=room-this.source.rooms;if(above<0)this.inks[0].readRoom(room,colour);else this.inks[1].readRoom(above,colour);}
  clue(district:number,colour:'red'|'gold'){this.memory.clue(district,colour);}
  toll(at:Position|null,height=0){this.memory.toll(at,height);}
  /** Blank sheets for a new night. `whole`: the gallery's are finished from the start. `needsLight`: unreadable in the dark. */
  reset({whole,needsLight}:{whole:boolean;needsLight:boolean}){
    this.memory.reset();this.told.clear();for(const p of this.plates)p.used=false;this.spot=-1;this.wait=0;this.shut.length=0;this.needsLight=needsLight;
    this.source.inks=this.inks=[new Ink(this.inks[0].plan),new Ink(this.inks[1].plan),new Ink(this.inks[2].plan)];if(whole)for(const ink of this.inks)ink.all();
  }
}
function thingsOf({goal,beads,notes,mirrorPickups,itemPickups,circusPlan}:MapSite):{thing:MapThing;there:()=>boolean}[]{
  const always=()=>true,untaken=(o:{collected:boolean})=>()=>!o.collected;
  return [
    // The altar's own body would hide its middle: what one sees is the front edge.
    {thing:{id:'altar',kind:'altar',x:goal.altar.x,z:goal.altar.z-.85,floor:0},there:always},
    ...beads.map(b=>({thing:{id:b.id,kind:'bead' as const,x:b.home.x,z:b.home.z,floor:b.home.floor,colour:b.color},there:()=>!b.collected&&!b.dropped})),
    ...itemPickups.map(p=>({thing:{id:p.id,kind:'tool' as const,x:p.position.x,z:p.position.z,floor:p.floor},there:untaken(p)})),
    ...mirrorPickups.map(p=>({thing:{id:p.id,kind:'mirror' as const,x:p.position.x,z:p.position.z,floor:p.floor},there:untaken(p)})),
    ...notes.map(p=>({thing:{id:p.id,kind:'note' as const,x:p.position.x,z:p.position.z,floor:p.floor},there:untaken(p)})),
    ...(circusPlan?.stations??[]).map(s=>({thing:{id:s.id,kind:'station' as const,x:s.exit.x,z:s.exit.z,floor:0},there:always})),
  ];
}
/** Draws the sheets; every `yield` lets the browser draw a frame. */
export function* raiseMap(site:MapSite):Generator<string,CarriedMap>{const plans=yield* drawPlans(site);const map=new CarriedMap(site,plans);yield 'map';return map;}

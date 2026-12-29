import {STAIRS} from './annex.ts';
import {fireHear} from './attention.ts';
import {raiseMap,storeyOf} from './carried-map.ts';
import type {CircusPlan} from './circus-types.ts';
import {CrossingLanterns,lanternBlocker,lanternCue,lanternLight,lanternSites,readLantern,type LanternEvent,type Site} from './crossing-lanterns.ts';
import {DARK,DoorReader,NightEyes,UPPER_ROOMS,doorGlow,glowDoors,roomBeads} from './dark-sight.ts';
import {districtAt,districts,searchLine,type District,type DistrictOf} from './districts.ts';
import {isFinale} from './enemy-traits.ts';
import {LAMP_LIT,exposure} from './exposure.ts';
import {FINALE,homeLean,homePrice,homeTree} from './finale-room.ts';
import {lightBlocked} from './flash-visibility.ts';
import {UPSTAIRS} from './relief.ts';
import type {House} from './house/raise.ts';
import {LAMP_FATE,LampFate,fateOrder,type FateLamp} from './lamp-fate.ts';
import type {Bead} from './magatama.ts';
import type {Obstacle,Position} from './movement.ts';
import {noteClue,type NoteClue} from './note-clues.ts';
import type {Placement} from './placement.ts';
import type {PlayMode} from './play-mode.ts';
import type {OmenId} from './run-omens.ts';
import type {createSectorLayout} from './sector-layout.ts';
import {seededRandom} from './seeded-random.ts';
import type {ShrineGoal} from './shrine-goal.ts';
import type {Doors} from './shrine-gameplay.ts';
import {SPAWN} from './shrine-layout.ts';
import {hypot2,segmentHits} from './spatial.ts';
import {stageLook} from './stage-look.ts';
import type {StageId} from './stage-profile.ts';
import {HIGH_STAIRS,floorBand} from './vertical-layout.ts';
import type {CueQueue} from './world-cues.ts';
import type {Search,SearchStep,Signals} from './world-contract.ts';
import {fogReach} from './world-sight.ts';

export type SearchSite=Pick<Placement,'enemies'|'enemyWalls'|'beads'|'notes'|'mirrorPickups'|'itemPickups'>&{
  stage:StageId;seed:number;layout:ReturnType<typeof createSectorLayout>;doors:Doors;goal:ShrineGoal;circusPlan?:CircusPlan;
  lamps:House['lamps'];
  /** Lamps whose light belongs to a structure: its own rule turns them up and down, the night never puts them out. */
  namedLamps?:House['namedLamps'];
  /** Everything on the ground one bumps into. The bodies of the lanterns are added here and to `enemyWalls`. */
  obstacles:Obstacle[];
  placeName:(p:Position,elevation:number)=>string;signals:Signals;cues:CueQueue};
type Layout=SearchSite['layout'];
/** No lamp this close to the start, the altar, a flight of stairs or a crossing ever goes out. */
const KEEP=10;
/** A new moon begins with this share of the lamps out on top of what the stage takes; what the tolls may take it to in the
 * end stays the same. */
const NEW_MOON=.08;
const EYES=1.5,LIVE=1e-6;
/** Lamps on a wall sit a hand deep inside its footprint. A look that comes this close has reached the flame, and no wall is
 * so thin that it could come this close from behind. */
const GLOBE=.35;
/** Metres: so near to a box a lamp counts as let into it. */
const LET_IN=.05;
const around=(p:Position,half:number):Obstacle=>({minX:p.x-half,maxX:p.x+half,minZ:p.z-half,maxZ:p.z+half});
/** Rails and machines sweep over ground that looks free while the place is being built. */
const swept=(plan?:CircusPlan):Obstacle[]=>plan?[...plan.track.map(p=>around(p,.75)),...plan.devices.flatMap(d=>[around(d.position,1.7),around(d.control,.6)]),...plan.stations.map(s=>around(s.exit,.6))]:[];
/** One lantern for every district that has a crossing with a free corner. */
function placeLanterns(list:readonly District[],{layout,enemies,obstacles,enemyWalls,circusPlan}:SearchSite){
  const inRoom=(x:number,z:number)=>layout.structures.at(Math.round(x/4),Math.round(z/4))>=0||layout.rooms.some(r=>x>=r.x1*4-2&&x<=r.x2*4+2&&z>=r.z1*4-2&&z<=r.z2*4+2);
  const sites=lanternSites(list,layout.sectors,enemies.nodes,enemies.graph,inRoom,[...obstacles,...swept(circusPlan)],new Set(layout.plan.lanterns.map(([x,z])=>x+','+z)));
  for(const s of sites){const body=lanternBlocker(s);obstacles.push(body);enemyWalls.push(body);}
  return sites;
}
/** Every lamp of the house as fate sees it; its number is its place in the list. */
function mortals(lamps:House['lamps'],named:House['namedLamps']|undefined,goal:ShrineGoal,sites:readonly Site[]):FateLamp[]{
  const owned=new Set(named?[...named.values()].flat():[]);
  const spots=[SPAWN,goal.altar,...sites.map(s=>s.position)],flights=[...STAIRS,...HIGH_STAIRS];
  const keep=(p:Position)=>spots.some(s=>hypot2(p.x-s.x,p.z-s.z)<KEEP)||flights.some(s=>hypot2(Math.max(s.minX-p.x,0,p.x-s.maxX),Math.max(s.minZ-p.z,0,p.z-s.maxZ))<KEEP);
  return lamps.map((l,id)=>({id,x:l.position.x,z:l.position.z,floor:l.floor,keep:owned.has(id)||keep(l.position)}));
}
const holds=(r:Layout['rooms'][number],p:Position)=>p.x>=r.x1*4-2&&p.x<=r.x2*4+2&&p.z>=r.z1*4-2&&p.z<=r.z2*4+2;

/** Looking for things in the dark. Decides what the visitor finds out and which flames burn; who hunts and who is caught
 * is decided elsewhere. Draws nothing from the streams that place beads, tools and masks. */
export function* raiseSearch(site:SearchSite):Generator<string|undefined,Search>{
  const {stage,seed,layout,doors,goal,enemies,beads,notes,lamps,signals,cues}=site;
  const plots=districts(layout.sectors),districtOf:DistrictOf=(p,colour)=>districtAt(plots,p,colour);
  const sites=placeLanterns(plots,site),lanterns=new CrossingLanterns(sites,districtOf);
  /** A district without a free crossing has no lantern. */
  const siteAt=plots.map(d=>sites.findIndex(s=>s.index===d.index));
  yield 'lanterns';
  const map=yield* raiseMap({...site,districts:plots,sites});
  yield;const mortal=mortals(lamps,site.namedLamps,goal,sites),order=fateOrder(mortal,enemies.nodes,enemies.graph,seededRandom(seed^0x1a4b7));
  yield 'fate';
  yield;const wayHome=homeTree(enemies.graph,Math.round(goal.altar.x/4)+','+Math.round(goal.altar.z/4),FINALE.turn,homePrice(layout.rooms,layout.structures.placed));
  yield;const rooms=[...layout.rooms,...UPPER_ROOMS],openings=glowDoors(doors.states.map(d=>d.spec),rooms),ajar=(door:number)=>doors.states[door].progress;
  const eyes=new NightEyes(),reader=new DoorReader(),glow={doors:openings,data:new Float32Array(DARK.capacity*3),count:0};
  let gallery=false,fate=nightOf([]),breath=1,beadKey=NaN,lit=roomBeads(beads,rooms);
  // What the lantern in reach is called, and whether it burned before; `offered` is the one a press would light.
  const prompt={id:'',again:false,progress:0};let offered:Site|null=null;
  const named=new Set<number>(),clues=new Map<string,NoteClue>(),calls:Site[]=[],masks:{position:Position;floor:number;awake:boolean}[]=[];
  // Asked in every step and therefore made only once.
  const here={x:0,z:0},eye={x:0,y:0,z:0},flame={x:0,y:0,z:0},cover={torch:false,running:false,lamp:false},moment={position:here,floor:0,move:0,running:false,struck:false,finale:false,touching:null as Site|null,masks,beads},spot={kana:'',colour:'blue' as District['colour'],floor:0 as 0|1|2};

  // Where the visitor stands in the current step. The tests of what is in sight read these, so that none is made anew.
  let walls:Obstacle[]=site.obstacles,band=0;
  const stand=(s:Pick<SearchStep,'position'|'elevation'|'walls'>)=>{here.x=eye.x=s.position.x;here.z=eye.z=s.position.z;eye.y=s.elevation+EYES;band=floorBand(s.elevation);walls=s.walls;};
  const clear=(a:Position,b:Position)=>!segmentHits(walls,a.x,a.z,b.x,b.z);
  /** Lamps that the rule of a structure has turned off. */
  const unlit=new Set<number>();
  /** What a lamp stands in or is let into, by its number: a cabinet, a hut of paper, the lining of a wall. That is no wall to its own light. */
  const holders=new Map<number,Obstacle[]>();for(const l of lamps){if(l.id%16===15)yield;const {x,y,z}=l.position,own=site.obstacles.filter(o=>x>o.minX-LET_IN&&x<o.maxX+LET_IN&&z>o.minZ-LET_IN&&z<o.maxZ+LET_IN&&y<(o.maxY??3.4)&&y>(o.minY??0));if(own.length)holders.set(l.id,own);}
  /** Share of the way from the lamp to the eye that lies inside these. */
  const leaving=(own:readonly Obstacle[],x:number,z:number)=>{
    const dx=eye.x-x,dz=eye.z-z;let far=0;
    for(let i=0;i<own.length;i++){const o=own[i],u=dx>0?(o.maxX-x)/dx:dx<0?(o.minX-x)/dx:Infinity,v=dz>0?(o.maxZ-z)/dz:dz<0?(o.minZ-z)/dz:Infinity,out=Math.min(u,v);if(out>far)far=out;}
    return Math.min(1,far+.02);
  };
  const shines=(l:FateLamp)=>{
    if(unlit.has(l.id))return false;
    const {x,y,z}=lamps[l.id].position,own=holders.get(l.id),way=Math.max(0,1-Math.max(GLOBE/Math.hypot(x-eye.x,y-eye.y,z-eye.z),own?leaving(own,x,z):0));
    flame.x=eye.x+(x-eye.x)*way;flame.y=eye.y+(y-eye.y)*way;flame.z=eye.z+(z-eye.z)*way;return !lightBlocked(eye,flame,walls)&&!(layout.hill&&!band&&l.floor<UPSTAIRS&&layout.hill(eye.x,eye.z,eye.y,flame.x,flame.z,flame.y-(layout.raised(flame.x,flame.z)??0)));
  };
  /** The altar's own lamp burns whatever the night takes, and its body is no wall to it. */
  const altarBody=goal.walls[goal.walls.length-1],atAltar=()=>band===0&&hypot2(goal.altar.x-here.x,goal.altar.z-here.z)<=LAMP_LIT.radius&&!segmentHits(walls,here.x,here.z,goal.altar.x,goal.altar.z,altarBody);
  /** How far a lamp shines through the haze of this stage, and whether its storeys look down on each other. */
  const reach=fogReach(stage,stageLook(stage).density,'light'),terraced=stage==='mountain'||stage==='parallel';
  const inSight=(l:FateLamp)=>hypot2(l.x-here.x,l.z-here.z)<reach&&(floorBand(l.floor)===band?shines(l):terraced);
  const burning=(district:number)=>{const s=lanterns.states[siteAt[district]];return s==='lit'||s==='homeward';};

  function nightOf(omens:readonly OmenId[]){const more=omens.includes('newmoon')?NEW_MOON:0,{dead,cap}=LAMP_FATE[stage],night=new LampFate(gallery?{lamps:mortal,order:[],dead:0,cap:0}:{lamps:mortal,order,dead:dead+more,cap});night.start();return night;}
  const shine=(i:number,seconds:number)=>signals.lantern?.(i,lanternLight(lanterns.states[i],lanterns.readings[i]),seconds);
  const shineAll=()=>{for(let i=0;i<sites.length;i++)shine(i,0);};
  /** Which rooms hold a bead changes when one is taken, falls or goes home. A flame that was put out unseen goes on counting
   * in the visitor's mind: a number that stood still would give it away. */
  const recount=()=>{
    let key=0;for(const b of beads)key=Math.imul(key,5)+(b.collected||b.offered?1:0)+(b.dropped?2:0)|0;
    if(key===beadKey)return;beadKey=key;lit=roomBeads(beads,rooms);
    sites.forEach((s,i)=>{if(lanterns.states[i]==='snuffed'&&map.reading(s.index))map.changed(s,readLantern(s,beads,districtOf));});
  };
  const watch=()=>{
    masks.length=enemies.actors.length;
    for(let i=0;i<masks.length;i++){const e=enemies.actors[i],m=masks[i]??={position:e.position,floor:0,awake:false};m.position=e.position;m.floor=e.floor;m.awake=!e.dormant&&!isFinale(e.kind)&&e.brain.mode!=='stunned';}
  };
  const answer=(e:LanternEvent,yaw:number)=>{
    const i=sites.indexOf(e.site);shine(i,e.kind==='snuffed'?.8:.5);
    if(e.kind==='lit'){
      const cue=lanternCue(e),lean=e.reading.lean;
      // For the ear: the same direction as seen from the view, right positive.
      if(lean!==null){const a=lean*Math.PI/4+yaw;cue.angle=Math.atan2(Math.sin(a),Math.cos(a));}
      cues.push(cue);map.lit(e.site,e.reading);calls.push(e.site);
    }else if(e.kind==='changed')map.changed(e.site,e.reading);
    else if(e.kind==='home')map.changed(e.site,lanterns.readings[i]!);
  };
  const reading=(p:Position)=>map.reading(districtOf(p).index);

  return {
    sites,lanterns,glow,
    get eyes(){return eyes.level;},get breath(){return breath;},get dead(){return fate.dead;},
    expose(s){
      stand(s);
      cover.torch=s.torch;cover.running=s.running;
      // Whoever carries light or runs is seen as it is: only the others have to know which flame they stand beside.
      cover.lamp=!s.torch&&!s.running&&(!!fate.nearest(here,s.elevation,LAMP_LIT.radius,shines)||!!lanterns.flameNear(here,s.elevation,clear)||atAltar());
      const seen=exposure(cover);eyes.step(s.liveDt,seen===0);return seen;
    },
    look(s){
      stand(s);recount();
      glow.count=doorGlow(openings,lit,here,band,eyes.level,ajar,glow.data);
      for(const r of reader.step(s.liveDt,here,s.yaw,band,eyes.level,openings,lit,clear,ajar))map.read(r.room,r.colour);
      map.look(s.dt,s,burning,clear);
    },
    burn(s){
      stand(s);
      moment.floor=s.elevation;moment.move=s.move;moment.running=s.running;moment.struck=s.struck;moment.finale=s.finale;moment.touching=s.finale?lanterns.passing(here,s.elevation,clear):null;watch();
      for(const e of lanterns.step(s.dt,s.liveDt,moment))answer(e,s.yaw);
      // Nobody hears a flame that was lit while time stood still before it goes on.
      // Who has never met a shadow is not to meet the first one from behind, reading.
      if(s.untaught)calls.length=0;
      if(calls.length&&s.liveDt>LIVE){for(const from of calls)enemies.hear(from.position,0,fireHear(s.night.phase,s.hearers,enemies.difficulty.search));calls.length=0;}
      if(gallery)return;
      for(const out of fate.step(s.liveDt,inSight)){signals.lamp?.(out.id,0,out.seconds);if(out.seconds>1)cues.push({kind:'lamp',act:'gutter'});}
      breath=fate.breath(s.liveDt,s.night);
    },
    took(b){if(!gallery)fate.takeRoom(b.floor<1?layout.rooms.find(r=>holds(r,b.position))??null:null,b.position);},
    noted(n){
      const clue=noteClue(notes.filter(m=>m.collected).length,n.position,beads,named,districtOf);
      if(clue){named.add(clue.district);clues.set(n.id,clue);map.clue(clue.district,clue.colour);}
      return clue;
    },
    survey(at){map.survey(at);},
    power(lamp,on){if(on)unlit.delete(lamp);else unlit.add(lamp);},
    tolled(at,height=0){if(at){fate.toll();fate.tolled();}map.toll(at,height);},
    finale(from){map.toll(null);calls.length=0;lanterns.homeward(from,s=>homeLean(wayHome,s.cell));if(lanterns.lit)cues.push({kind:'homeward',count:lanterns.lit});},
    captured(){
      lanterns.cancelHome(beads);eyes.reset();map.toll(null);calls.length=0;shineAll();
      // Flames that led home speak of beads again, on the sheet as well.
      sites.forEach((s,i)=>{if(lanterns.states[i]==='lit')map.changed(s,lanterns.readings[i]!);});
    },
    reset(mode,omens){
      const before=fate.dead;gallery=mode==='gallery';fate=nightOf(omens);breath=1;moment.struck=false;offered=null;calls.length=0;
      for(const id of fate.dead)signals.lamp?.(id,0,0);for(const id of before)if(!fate.dead.has(id))signals.lamp?.(id,1,0);
      lanterns.reset();eyes.reset();reader.reset();glow.count=0;named.clear();clues.clear();map.reset({whole:gallery,needsLight:mode==='nightmare'});
      if(gallery){lanterns.lightAll(beads);sites.forEach((s,i)=>map.changed(s,lanterns.readings[i]!));}
      shineAll();
    },
    lantern(s){
      // Whoever is hunted has no time for it: the press belongs to a door.
      stand(s);offered=s.finale||moment.struck?null:lanterns.active??lanterns.near(here,s.yaw,s.elevation,clear);if(!offered)return null;
      if(offered!==lanterns.active)prompt.again=lanterns.states[sites.indexOf(offered)]==='snuffed';
      prompt.id=offered.district.kana;prompt.progress=lanterns.progress;return prompt;
    },
    kindle(){if(offered)lanterns.begin(offered);},
    place(p,elevation){const d=districtOf(p);spot.kana=d.kana;spot.colour=d.colour;spot.floor=storeyOf(elevation);return spot;},
    reading,
    line(p,elevation,elapsed){const d=districtOf(p);return searchLine({elapsed,floor:storeyOf(elevation),kana:d.kana,colour:d.colour,anyLit:lanterns.lit>0,reading:reading(p)});},
    clue:note=>clues.get(note)??null,
    map:()=>map.source,
  };
}

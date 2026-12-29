import * as THREE from 'three';
import {ORDINARY_POWER} from '../build-kit.ts';
import {lanternLamp} from '../crossing-lanterns.ts';
import {lightBlocked} from '../flash-visibility.ts';
import {UPSTAIRS} from '../relief.ts';
import {FixtureLighting,type LightFixture} from '../fixture-lighting.ts';
import {FixtureShadow,handover} from '../fixture-shadow.ts';
import {altarLamp,altarPower} from '../goal-mesh.ts';
import {HotelAtmosphere,hotelVoltage} from '../hotel-atmosphere.ts';
import type {House} from '../house/raise.ts';
import {LampField,type FieldLamp} from '../lamp-field.ts';
import {lampFieldTextures} from '../lamp-field-finish.ts';
import {LampStreaks} from '../lamp-streaks.ts';
import type {GraphicsQuality} from '../preferences.ts';
import type {createSectorLayout} from '../sector-layout.ts';
import type {Doors} from '../shrine-gameplay.ts';
import type {ShrineGoal} from '../shrine-goal.ts';
import {linear} from '../stage-look.ts';
import {floorBand} from '../vertical-layout.ts';
import type {RulesView,Search,Signals} from '../world-contract.ts';
import type {SightDoor} from '../sightlines.ts';
import {createLampSight,raiseNightOver} from '../world-sight.ts';
import type {Sees} from './outlook.ts';
import type {Stage} from './stage.ts';

/** From this height on a surface takes the light of the next storey. */
const STOREY=4.4;
/** Milliseconds between two looks at which lamps are the nearest. */
const LOOK_EVERY=220;
/** How many lamps near the visitor stand ready to become the one real light. */
const READY=4;
/** Light of the open sky in the shadow of a garden, and how much of it there is. */
const NIGHT_SKY='#1b2a3a',NIGHT_FILL=1;
/** Seconds a lamp over the altar takes to answer an offering. */
const ALTAR_SECONDS=.9;
/** Every lamp of the place. All of them are baked into one map; the nearest one hands its light over to a real, shadow-
 * casting light, and the far ones run along the floor. A lamp is known by its place in one list: first those of the house,
 * then the one over the altar, then the crossing lanterns, which are dark until somebody lights them. The page may draw a
 * frame between the two long pieces of the work. */
export function* createLamps({open,layout,house,doors,goal,now,search,signals,gates=[]}:{open:Stage;layout:ReturnType<typeof createSectorLayout>;house:House;doors:Doors;goal:ShrineGoal;now:RulesView;search:Search;signals:Signals;/** Gates of the structures. */gates?:readonly SightDoor[]}){
  const {stage,look,scene,renderer,camera,budget,offline,lampUniforms:u,lift,groundLayer}=open;
  /** A lamp over a raised floor belongs to the storey of that floor, not to the one its height falls into: a stage at 3.9
   * is lit from 5.6 in the layer of the ground. The one real light goes by the visitor, who is on the ground floor there. */
  const {raised}=layout,homes=house.lamps.map(l=>{const h=l.floor>9?null:raised(l.position.x,l.position.z);return h===null||h>STOREY?l:{...l,floor:0};});
  const altar=altarLamp(goal),ALTAR=house.lamps.length,LANTERNS=ALTAR+1;let altarGlow=altarPower(now.altar());
  const fixtures:LightFixture[]=[...homes,{id:ALTAR,position:altar,floor:0,color:look.lamp,power:ORDINARY_POWER,shadowPosition:{x:altar.x,y:altar.below,z:altar.z}}];
  const full=(id:number)=>fixtures[id].power??ORDINARY_POWER;
  const lamps:FieldLamp[]=[
    ...fixtures.map(({id,position:{x,y,z},floor,color,lift})=>({x,y,z,floor,lift,color:linear(color),power:id===ALTAR?altarGlow:search.dead.has(id)?0:full(id)})),
    ...search.sites.map(s=>({...lanternLamp(s),color:[1,1,1] as const,power:0})),
  ];
  // The field owns its own copies of the doors: it opens them when their light starts to spill. A gate that stands open
  // when the night begins lets the light through from the first frame.
  const hinged:readonly SightDoor[]=[...doors.states,...gates],leaves=hinged.map(d=>({spec:d.spec,progress:d.progress>.2?1:0}));
  const sight=createLampSight(stage,layout,leaves);yield;
  const night=yield* raiseNightOver(layout,sight);yield;const field=new LampField(sight,lamps,leaves,budget.mobile?4:8,0,undefined,lift,night??undefined,true);yield;yield* field.raise();
  if(house.pools.length)yield* field.addPools(house.pools);
  if(field.liftLayer!==groundLayer)throw new Error('the shaders look for the ground in layer '+groundLayer+', it lies in '+field.liftLayer);
  const map=lampFieldTextures(u,field,look.lamps),nearest=new FixtureLighting(),shadow=new FixtureShadow(scene),streaks=new LampStreaks(u,{lift});u.lampMix.value.z=look.eye;
  if(night)u.lampSky.value.set(NIGHT_SKY).multiplyScalar(NIGHT_FILL);else u.lampSky.value.setScalar(0);
  const hotel=stage==='ultrareal'?new HotelAtmosphere():undefined,steady=hotelVoltage({x:0,y:0,z:0},0,false);if(hotel)for(const m of [house.mats.hotelBulb,house.mats.hotelLampShade])hotel.finish(m);
  signals.lit=(at,floor)=>Math.min(1,field.levelAt(at.x,at.z,floor));
  signals.lamp=(id,share,seconds)=>field.setPower(id,full(id)*share,seconds);
  signals.lantern=(site,{power,color},seconds)=>{lamps[LANTERNS+site].color=color;field.setPower(LANTERNS+site,power,seconds,color);};
  /** How much of its full power a lamp gives at this moment. */
  const level=(id:number)=>field.powerOf(id)/full(id)*(hotel?hotel.gain(fixtures[id].position)/steady:1);
  let looked=-Infinity;
  return {
    /** The lamps that belong to the building. */
    placed:lamps.slice(0,LANTERNS) as readonly FieldLamp[],shadow,
    configure(quality:GraphicsQuality){looked=-Infinity;shadow.configure(quality,budget.mobile);streaks.configure(quality);},
    /** `stirring` tells whether something moves in the light of the lamp that casts shadows. */
    step(time:number,dt:number,sees:Sees,stirring:(from:THREE.Vector3)=>boolean){
      const eye=camera.position,walls=now.collision(),seconds=now.environmentTime/1000,live=now.mode!=='gallery',gain=look.lamps*search.breath;
      if(Math.abs(time-looked)>LOOK_EVERY){
        // A guttering lamp keeps its shadow until it is out.
        looked=time;nearest.select(eye,floorBand(now.elevation),fixtures,walls,READY,f=>field.powerOf(f.id)>0);
        streaks.select(eye,now.elevation,lamps,i=>field.powerOf(i),l=>sees(l.x,l.z,l.floor)&&!lightBlocked(eye,l,walls)&&!(layout.hill&&now.elevation<UPSTAIRS&&l.floor<UPSTAIRS&&layout.hill(eye.x,eye.z,eye.y,l.x,l.z,l.y-(raised(l.x,l.z)??0))),{x:-Math.sin(camera.rotation.y),z:-Math.cos(camera.rotation.y)});
      }
      nearest.step(dt);streaks.step(dt);hotel?.update(seconds,live);
      u.lampMix.value.x=gain;u.lampMix.value.w=search.breath;u.lampSag.value.set(seconds,live?1:0);
      const offered=altarPower(now.altar());if(offered!==altarGlow){altarGlow=offered;field.setPower(ALTAR,offered,ALTAR_SECONDS);}
      if(field.follow(hinged,eye,dt)&&!offline)map.update(renderer);
      // The real light and the map hand over the same light, or a lamp would change as one walks up to it.
      const {x,y,z}=u.lampTone.value;shadow.gain=handover(gain,ORDINARY_POWER);shadow.tone.setRGB(x,y,z);
      shadow.update(nearest.slots,eye,dt,time,stirring(shadow.light.position),level);
    },
    /** Tells the surfaces which lamp the real light stands for. Only true once it is settled whether that lamp may draw its
     * shadow in this frame. */
    own(){const o=shadow.owned;if(o)u.lampOwner.value.set(o.position.x,o.position.y+(o.lift??lift(o.position.x,o.position.z,o.floor)),o.position.z,shadow.share);else u.lampOwner.value.set(0,-99,0,0);},
    dispose(){shadow.dispose();map.dispose();},
  };
}
export type Lamps=ReturnType<typeof createLamps> extends Generator<unknown,infer L>?L:never;

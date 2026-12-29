import * as THREE from 'three';
import {FloorMirror,mirrorWanted} from '../floor-mirror.ts';
import type {House} from '../house/raise.ts';
import {OutdoorReflection} from '../outdoor-reflection.ts';
import {PassSlot,type SlotUser} from '../pass-slot.ts';
import {UPSTAIRS,type Relief} from '../relief.ts';
import type {GraphicsQuality} from '../preferences.ts';
import {floorBand} from '../vertical-layout.ts';
import type {Lamps} from './lamps.ts';
import type {Outlook} from './outlook.ts';
import {leftOut,type Stage} from './stage.ts';

/** Width of the floor's picture as a share of the page's. */
const MIRROR_SCALE=.45;
/** Between two storeys no floor is a plane: from here on the mirror fades, and there it is gone. */
const FADE_FROM=.25,FADE_TO=1.1;
/** Rise per metre of the ground at which its mirror begins to fade, and where it is gone: only level water shows a room. */
const SLOPE_FROM=.02,SLOPE_TO=.08;
/** The shadows of a lamp are drawn without the pursuers, which the flashlight shadows: a figure that walks near a lamp then
 * never costs a second look at the scene. The shadow pass runs inside `renderer.render`, after the lists of the frame are
 * made, so hiding the actors here touches nothing but the lamp's own map. */
export function hideFromLampShadow(renderer:THREE.WebGLRenderer,lamp:THREE.SpotLight,without:(draw:()=>void)=>void){
  const pass=renderer.shadowMap as Partial<THREE.WebGLShadowMap>;if(typeof pass.render!=='function')return;const draw=pass.render.bind(renderer.shadowMap);
  pass.render=(lights,scene,camera)=>{
    if(lights.includes(lamp)&&lamp.shadow.needsUpdate){without(()=>draw([lamp],scene,camera));lights=lights.filter(l=>l!==lamp);}
    draw(lights,scene,camera);
  };
}
/** Everything that has to look at the scene a second time: the shadow of a lamp, a polished floor, open water. A frame can
 * afford one of them; the others show what they saw last. */
export function createPasses({open,house,outlook,lamps,court,relief,hand}:{/** What the visitor holds before the eye, which no mirror shows. */hand?:THREE.Object3D;open:Stage;relief?:Relief;house:House;outlook:Outlook;lamps:Lamps;/** Water of its own: no mirror inside a mirror. */court?:{readonly hidden:readonly THREE.Object3D[]}}){
  const {renderer,scene,camera,stage,budget,offline}=open,rich=!budget.mobile&&!offline,slot=new PassSlot();
  const mirror=rich&&!leftOut('mirror')?new FloorMirror(open.floorUniforms):undefined,water=rich&&house.landforms?new OutdoorReflection(house.waterReflection,house.landforms.tilemetadata):undefined;
  if(mirror)house.field.sighted.add(mirror.camera);
  // A mirror must not look at another one, and nobody misses blades and twigs in a puddle.
  const tiles=(m:string)=>house.staticTiles.filter(t=>t.material===m).map(t=>t.mesh),waters=[...court?.hidden??[],...tiles('water'),house.water,...hand?[hand]:[]],blades=tiles('grass');
  let quality:GraphicsQuality='medium',storey=0,floorAt=0,strength=0,openWater=false,winner:SlotUser|null=null,at=0;
  return {
    configure(q:GraphicsQuality){quality=q;},
    resize(){mirror?.resize(renderer,MIRROR_SCALE);},
    /** Decides who may look this time. Must come before anything of the frame is drawn. */
    allot(time:number,elevation:number){
      at=time;storey=floorBand(elevation);strength=1-THREE.MathUtils.smoothstep(Math.abs(elevation-storey),FADE_FROM,FADE_TO);
      const {x,z}=camera.position,upstairs=storey>=UPSTAIRS;floorAt=storey+open.ground(x,z,elevation);if(!upstairs&&relief&&!relief.flat)strength*=1-THREE.MathUtils.smoothstep(Math.abs(relief.slope(x,z)),SLOPE_FROM,SLOPE_TO);
      const floor=!!mirror&&budget.tier<1&&strength>0&&mirrorWanted(quality,stage,storey?[]:outlook.near()),shadow=lamps.shadow.want;
      openWater=!!water&&quality==='ultra'&&elevation<3&&outlook.cell?.kind==='field';if(!floor)mirror?.off();
      const wants:SlotUser[]=[];if(shadow)wants.push(shadow);if(floor)wants.push('mirror');if(water?.due(camera,time,openWater))wants.push('water');
      winner=slot.next(time,wants);if(shadow&&winner!==shadow)lamps.shadow.defer();
    },
    /** Draws what `allot` granted; true when the shadow maps of this frame are ready by now. */
    draw(){
      const fresh=winner==='mirror';if(fresh)mirror!.render(renderer,scene,camera,floorAt,strength,[...waters,...blades,...house.shrubs.meshes]);
      water?.update(renderer,scene,camera,at,openWater,waters,winner==='water');return fresh;
    },
    dispose(){mirror?.dispose();water?.dispose();},
  };
}

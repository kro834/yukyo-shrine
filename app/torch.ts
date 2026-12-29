import * as THREE from 'three';
import {createFlashlightOptics} from './flashlight-optics.ts';
import type {LampFieldUniforms} from './lamp-field-finish.ts';
import type {GraphicsQuality} from './preferences.ts';

/** Candela along the axis. Beside lanterns of some 13 cd anything less is lost in a lit corridor and barely found in a cave. */
const POWER=330;
/** Metres to the wall ahead from which on the lamp burns in full. */
const EASE=5.2;
/** Candela of the burst out of a lamp that burns with `power`. Eyes that do not bear a flash get a third more light than
 * they already see, whether a wall is near or far. */
const burstPower=(soft:boolean,power:number)=>soft?power*1.35:900;
const CONE=.72,REACH=36,HOLD=.18,FLASH=.11,FLASH_END=.6;
/** The burst blinds what stands within 60° of the view, see `flash-cone.ts`; the light reaches just as far. */
const BURST=Math.acos(.5);
/** Share of the beam that a wall of ordinary paint throws back into the room, as candela of one soft lamp. */
const SPILL=.025;
/** Lag without the body's sway, as a share of the full 6°: enough to feel a hand, too little to notice. */
const STEADY=.4,LAG=6*Math.PI/180;
/** Close to a wall the eye would adapt; the lamp gives way instead, so paper at arm's length is not burnt out. */
export function torchPower(free:number){return Number.isFinite(free)?Math.min(POWER,Math.max(16,POWER*(Math.max(0,free)/EASE)**1.4)):POWER;}
/** A share between 0 and 1, or what holds when nobody knows. */
const share=(v:number|undefined,otherwise:number)=>v===undefined||!Number.isFinite(v)?otherwise:Math.min(1,Math.max(0,v));
const spent=(t:number)=>t>=0&&t<FLASH_END?Math.exp(-t/FLASH):0;
/** The burst `t` seconds after it fired, with the flashlight on. `exposure` is a factor for the whole picture. */
export function flashAt(t:number,soft:boolean){const k=spent(t);return {candela:POWER+(burstPower(soft,POWER)-POWER)*k,angle:CONE+(BURST-CONE)*k,exposure:soft||!(t>=0&&t<.08)?1:2**(.6*(1-t/.08))};}

const right=new THREE.Vector3(),want=new THREE.Quaternion(),ahead=new THREE.Vector3(),late=new THREE.Quaternion();
/** The visitor's flashlight. The lamp itself stays in the scene for good: adding or removing a light would rebuild every
 * shader in the building, so switching it off only turns its power down. */
export class Torch{
 /** On or off, as the visitor left it. */
 visible=true;
 readonly beam=new THREE.SpotLight('#edf1ee',POWER,REACH,CONE,.4,2);
 private readonly aim=new THREE.Quaternion();private readonly from=new THREE.Vector3(NaN,0,0);private level=0;private warm=true;private hold=NaN;private land=NaN;private fired=Infinity;private soft=false;private low=1;private uniforms:LampFieldUniforms|null=null;
 constructor(scene:THREE.Scene){
  const s=this.beam.shadow;this.beam.map=createFlashlightOptics();this.beam.castShadow=true;s.mapSize.set(1024,1024);s.bias=-.00015;s.normalBias=.03;s.camera.near=.1;s.camera.far=REACH;s.autoUpdate=false;s.needsUpdate=true;
  scene.add(this.beam,this.beam.target);
 }
 configure(quality:GraphicsQuality,limit:number){
  const beam=this.beam,s=beam.shadow,ultra=quality==='ultra',high=quality==='high'||ultra,size=Math.min(limit,ultra?4096:high?2048:1024);
  if(s.map&&(quality==='low'||s.mapSize.x!==size)){s.map.dispose();s.map=null;}s.mapSize.set(size,size);
  beam.castShadow=quality!=='low';s.normalBias=ultra?.006:high?.010:.018;
  // Keep the angular filter footprint stable as the shadow atlas grows.
  s.radius=size/1024*1.5;this.warm=true;
 }
 /** Draws the shadow map in the next frame even with the lamp off. */
 rehearse(){this.warm=true;}
 /** Fires everything the battery has, once. It works with the lamp switched off as well. */
 flash(soft:boolean){this.fired=0;this.soft=soft;}
 get flashing(){return this.fired<FLASH_END;}
 /** The light a wall throws back into the room reaches every surface through the lamp field. */
 bind(u:LampFieldUniforms){this.uniforms=u;}
 /** Held in the hand: it follows the gaze a moment later. `sway` 1 is a walking body, 0 pins the lamp to the eye, as does
  * `still`; without it the lag stays under 2.5°. `free` is the distance to the first wall along the beam, `dim` turns the
  * lamp down, `lift` is the ground's height where the picture adds one. */
 update(camera:THREE.Camera,dt:number,o:{sway?:number;stride?:number;free?:number;dim?:number;still?:boolean;lift?:number}={}){
  const beam=this.beam,step=Number.isFinite(dt)?Math.max(0,dt):0,sway=o.still?0:share(o.sway,STEADY),body=Math.max(0,(sway-STEADY)/(1-STEADY)),stride=Number.isFinite(o.stride)?o.stride!:0;
  const jump=!(this.from.distanceToSquared(camera.position)<4);this.from.copy(camera.position);camera.getWorldQuaternion(want);
  if(jump||!sway)this.aim.copy(want);
  else{this.aim.slerp(want,1-Math.exp(-step*(18-6*sway)));if(this.aim.angleTo(want)>LAG*sway){late.copy(this.aim);this.aim.copy(want).rotateTowards(late,LAG*sway);}}
  // Contacts settle: a short rise when switched on, a quicker fall when off.
  this.level+=((this.visible?1:0)-this.level)*(1-Math.exp(-step*(this.visible?26:40)));if(jump||Math.abs(this.level-(this.visible?1:0))<.004)this.level=this.visible?1:0;
  const free=o.free===undefined||!Number.isFinite(o.free)?NaN:Math.min(REACH,Math.max(0,o.free)),power=torchPower(free);
  if(jump||Number.isNaN(this.hold))this.hold=power;else this.hold+=(power-this.hold)*(1-Math.exp(-step/HOLD));
  if(jump||Number.isNaN(this.land)||Number.isNaN(free))this.land=free;else this.land+=(free-this.land)*(1-Math.exp(-step/.06));
  const dim=share(o.dim,1);if(jump)this.low=dim;else this.low+=(dim-this.low)*(1-Math.exp(-step*9));
  const burst=spent(this.fired),steady=this.hold*this.level*this.low;this.fired+=step;
  beam.intensity=steady+(Math.max(steady,burstPower(this.soft,this.hold))-steady)*burst;beam.angle=CONE+(BURST-CONE)*burst;
  right.set(1,0,0).applyQuaternion(camera.quaternion);beam.position.copy(camera.position).addScaledVector(right,.16+.012*body*Math.sin(stride));beam.position.y-=.20+.010*body*Math.cos(stride*2);
  ahead.set(0,0,-1).applyQuaternion(this.aim);
  beam.target.position.copy(camera.position).addScaledVector(ahead,8).addScaledVector(right,.05*body*Math.sin(stride));beam.target.position.y+=.045*body*Math.cos(stride*2);
  beam.shadow.needsUpdate=this.warm||beam.intensity>0;this.warm=false;
  if(this.uniforms){
   const {torchSpot:spot,torchSpotColor:glow}=this.uniforms,far=this.land,strength=Number.isNaN(far)?0:beam.intensity*SPILL*Math.min(1,Math.max(0,(REACH-2-far)/8));
   glow.value.copy(beam.color).multiplyScalar(strength);
   // A little off the wall, or the wall itself would see its own light edge-on.
   if(strength>0){ahead.multiplyScalar(Math.max(0,far-.25)).add(camera.position);spot.value.set(ahead.x,ahead.y+(o.lift??0),ahead.z,.35+(.32*far)**2);}
  }
 }
 dispose(){this.beam.map?.dispose();this.beam.shadow.dispose();}
}

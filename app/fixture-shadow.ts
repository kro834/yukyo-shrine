import * as THREE from 'three';
import type {LightFixture} from './fixture-lighting.ts';
import type {GraphicsQuality} from './preferences.ts';
type Slot={current:LightFixture|null;target:LightFixture|null;gain:number};
/** How much of its lamp the real light takes over from the map, and what a 7 cd lamp gave before there was a map. */
const SHARE=.72,PLAIN=5.25;
/** The real light shines downward only; the map steps back just there. `drop` is how far it hangs under the lamp. */
export const LAMP_CONE={angle:1.24,penumbra:.45,drop:.3} as const;
/** `FixtureShadow.gain` for a map drawn with this gain, in which a 7 cd fixture was given `power`. */
export const handover=(mapGain:number,power:number)=>SHARE*mapGain*power/PLAIN;
/** One downward shadow atlas, with stable ownership and no extra phone pass. The light itself never leaves the scene while
 * its quality lasts, because a changing number of lights would rebuild every shader; without an owner it has no power. */
export class FixtureShadow {
 readonly light=new THREE.SpotLight('#ffc184',0,11,LAMP_CONE.angle,LAMP_CONE.penumbra,2);
 private owner:LightFixture|null=null;
 private blend=0;
 /** Share of the handover that is really drawn: the slot fades on its own clock, and the map must follow both. */
 private held=0;
 private enabled=false;
 private lastUpdate=-Infinity;private earlier=-Infinity;
 private dynamicLastFrame=false;private fresh=false;private must=false;
 /** Strength of the lamp map against a plain 7 cd lamp, and the hour's tone: the light and the map must hand over the
  * same light, or the nearest lamp changes as one steps closer. `handover` works the strength out. */
 gain=1;readonly tone=new THREE.Color(1,1,1);
 /** The `pale` the lamp field was built with. */
 pale=0;
 constructor(scene:THREE.Scene){
  this.light.name='nearest-fixture-shadow';this.light.visible=false;
  const s=this.light.shadow;s.autoUpdate=false;s.camera.near=.05;s.camera.far=11;s.camera.up.set(0,0,-1);s.bias=-.00012;s.normalBias=.008;s.radius=2;
  scene.add(this.light,this.light.target);
 }
 configure(quality:GraphicsQuality,mobile:boolean){
  const enabled=!mobile&&(quality==='high'||quality==='ultra'),size=quality==='ultra'?1024:512;
  if(!enabled||this.light.shadow.mapSize.x!==size){this.light.shadow.dispose();this.light.shadow.map=this.light.shadow.mapPass=null;}
  // An unallocated depth map cannot be bound to a PCF shadow sampler, so the atlas is drawn once even without an owner.
  this.light.shadow.mapSize.set(size,size);this.enabled=enabled;this.light.visible=this.light.castShadow=enabled;this.light.intensity=0;this.light.shadow.needsUpdate=enabled;this.fresh=enabled;
  this.lastUpdate=-Infinity;if(!enabled){this.owner=null;this.blend=this.held=0;}
 }
 /** `level` tells how much of its power a fixture gives at the moment, for lamps that dim or die. */
 update(slots:Slot[],viewer:THREE.Vector3,dt:number,time:number,dynamic:boolean,level:(id:number)=>number=()=>1){
  if(!this.enabled)return;
  const candidates=slots.filter(s=>s.current?.shadowPosition&&s.current.id===s.target?.id&&s.gain>.05);
  candidates.sort((a,b)=>{
   const score=(s:Slot)=>Math.hypot(s.current!.position.x-viewer.x,s.current!.position.z-viewer.z)*(s.current!.id===this.owner?.id? .72:1);
   return score(a)-score(b);
  });
  const next=candidates[0]?.current??null;
  const ownerSlot=slots.find(s=>s.current?.id===this.owner?.id);
  const same=next?.id===this.owner?.id,fade=Math.min(.1,Math.max(0,dt))/.28;
  this.blend=THREE.MathUtils.clamp(this.blend+(same&&next?fade:-fade),0,1);
  if(!same&&this.blend===0){
   this.owner=next;this.lastUpdate=-Infinity;
   if(next?.shadowPosition){this.light.position.set(next.shadowPosition.x,next.shadowPosition.y,next.shadowPosition.z);this.light.target.position.set(next.shadowPosition.x,next.floor+.05,next.shadowPosition.z);this.light.userData.lift=this.light.target.userData.lift=next.lift;}
  }
  const gain=(same?ownerSlot?.gain:slots.find(s=>s.current?.id===this.owner?.id)?.gain)??0;
  this.held=this.owner?this.blend*gain:0;
  const lit=this.owner?level(this.owner.id):0;
  this.light.intensity=this.owner&&lit>0&&lit<Infinity?PLAIN*this.gain*((this.owner.power??7)/7)*lit*this.held:0;
  // Static rooms reuse the atlas; moving doors/actors refresh at up to 30 Hz.
  if(this.owner){
   // The map keeps the hue of a lamp and takes its strength from the power alone; a dull colour must not dim the light here.
   const c=this.light.color.set(this.owner.color),peak=Math.max(c.r,c.g,c.b,1e-6),pull=(v:number)=>v/peak+(1-v/peak)*this.pale;c.setRGB(pull(c.r),pull(c.g),pull(c.b)).multiply(this.tone);
  }
  const refresh=this.fresh||this.light.intensity>0&&(this.lastUpdate===-Infinity||(dynamic||this.dynamicLastFrame)&&time-this.lastUpdate>=1000/30);
  this.light.shadow.needsUpdate=refresh;this.must=this.fresh;this.fresh=false;if(refresh){this.earlier=this.lastUpdate;this.lastUpdate=time;this.dynamicLastFrame=dynamic;}
 }
 /** What this frame's refresh is for, if there is one. */
 get want():'lamp-new'|'lamp-moving'|null{return !this.enabled||!this.light.shadow.needsUpdate?null:this.earlier===-Infinity?'lamp-new':'lamp-moving';}
 /** Another pass goes first. A lamp without a shadow of its own stays dark until it gets one; a moving one keeps the old. */
 defer(){
  if(!this.want||this.must)return;this.light.shadow.needsUpdate=false;this.lastUpdate=this.earlier;this.dynamicLastFrame=true;
  if(this.earlier===-Infinity){this.blend=this.held=0;this.light.intensity=0;}
 }
 /** The lamp drawn as a real light, and how much of its glow the lamp map has to leave to it. */
 get owned(){return this.enabled&&this.blend>0?this.owner:null;}
 get share(){return this.owned?SHARE*this.held:0;}
 dispose(){this.light.shadow.dispose();this.light.removeFromParent();this.light.target.removeFromParent();}
}

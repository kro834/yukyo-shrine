import * as THREE from 'three';
import {THROW,type ItemPickup,type PlacedWard,type ThrownBells,type Wards} from './item-bag.ts';
import {lieOn} from './ground-tilt.ts';
import type {GroundHeight} from './relief.ts';
import {THROWN,throwOffset} from './relics/motion.ts';
import type {Relics} from './relics/relics.ts';
import {bellRadius,ringArm,ringGeometry,ringMaterial,ringRest,BELL_RING,RING_OVER,type RingState} from './relics/ring.ts';
/** Height of the bell's middle when it lies on its flange (it touches the floor there), and the seconds in which it goes. */
const BELL_LIES=.055,FADE_SECONDS=1.5;
/** 札の結界 allows four; one more place lets the last one burn while the next is laid. */
const PLACES=5,/** Height of the sheet over the floor. */SHEET_OVER=.016,BURN_SECONDS=1.4;
type Place={readonly sheet:THREE.Mesh;/** Laid down in passing, never twice at the same angle. */readonly turn:number;readonly paper:THREE.MeshStandardMaterial;readonly ring:THREE.Mesh;readonly ink:RingState;ward:PlacedWard|null;/** When it was armed and when it caught fire, in seconds of the place. */armed:number;lit:number;floor:number};
const NOWHERE:readonly {x:number;y:number;z:number}[]=[];
/** Bells and wards: hanging in the corridors, in flight, on the floor, and going up in flames. Thrown bells carry world
 * heights; `ground` takes away the height by which the picture lifts every root object, and tells how the floor slopes.
 * Call `update` after `relics.step`. */
export function createItemMeshes(scene:THREE.Scene,pickups:ItemPickup[],relics:Relics,ground?:GroundHeight){
 const hung=pickups.map(p=>relics.hang(scene,'item-pickup',p.kind,p.kind,p)),flat=ringGeometry(),bellInk=ringMaterial(true),bellRing=new THREE.Mesh(flat,bellInk.material),thrown:THREE.Mesh[]=[],places:Place[]=[],hand=new THREE.Vector3(),[right,down,ahead]=THROWN.hand,slope=new THREE.Quaternion();
 const add=(m:THREE.Mesh,name:string)=>{m.name=name;m.visible=false;scene.add(m);return m;};add(bellRing,'bell-ring');
 const bellMesh=(i:number)=>thrown[i]??(thrown[i]=add(relics.loose('bell'),'item-bell'));
 const newPlace=():Place=>{
  const n=places.length,paper=relics.material(),sheet=add(relics.loose('ward',paper),'item-ward'),{material,state}=ringMaterial(),ring=add(new THREE.Mesh(flat,material),'ward-ring');
  const p:Place={sheet,turn:n*2.1+.3,paper,ring,ink:state,ward:null,armed:NaN,lit:NaN,floor:0};places.push(p);return p;
 };
 // Both are made before the first ward is laid, so that their shaders are ready with those of the house.
 newPlace();
 const known=(w:PlacedWard)=>{for(const p of places)if(p.ward===w)return true;return false;};
 const free=()=>places.find(p=>!p.ward&&Number.isNaN(p.lit))??(places.length<PLACES?newPlace():places.reduce((a,b)=>!b.ward&&(a.ward||b.lit<a.lit)?b:a));
 const lay=(ward:PlacedWard)=>{
  const p=free();lieOn(slope,ground,ward.position.x,ward.position.z,ward.floor);p.ward=ward;p.armed=p.lit=NaN;p.paper.userData.own.relicBurn.value=0;p.ink.burn.value=0;
  p.sheet.position.set(ward.position.x,ward.floor+SHEET_OVER,ward.position.z);p.sheet.rotation.set(-Math.PI/2,p.turn,0,'YXZ');p.sheet.quaternion.premultiply(slope);
  p.ring.position.set(ward.position.x,ward.floor+RING_OVER,ward.position.z);p.ring.quaternion.copy(slope);p.floor=ward.floor;
 };
 let last=0;
 return {
  /** `seconds`: the clock of the place, which stands still while time is stopped. */
  update(seconds:number,bells:ThrownBells,wards:Wards){
   const eye=relics.eye,camera=eye?.camera,sees=(x:number,z:number,floor:number)=>!eye||eye.sees(x,z,floor),again=seconds<last;last=seconds;
   bellRing.visible=false;const ways=bells.items.length?bells.positions():NOWHERE;
   for(let i=0;i<bells.items.length;i++){
    const b=bells.items[i],m=bellMesh(i),{x,y,z}=ways[i],yaw=b.path.landing.x*1.3+b.path.landing.z*.7;m.visible=sees(x,z,b.floor);m.position.set(x,y-(ground?.(x,z,b.floor)??0)+BELL_LIES,z);
    if(!b.landed){
     m.rotation.set(b.t*16,yaw,b.t*5);m.scale.setScalar(1);
     // The path begins at the eye, the hand is below and beside it.
     if(camera&&b.t<THROWN.seconds)m.position.add(hand.set(right,down,ahead).multiplyScalar(throwOffset(b.t)).applyQuaternion(camera.quaternion));
     continue;
    }
    m.rotation.set(0,yaw,.45);m.scale.setScalar(Math.max(0,Math.min(1,(THROW.restSeconds-b.rest)/FADE_SECONDS)));
    if(b.heard&&b.rest<BELL_RING){bellRing.visible=m.visible;bellInk.state.radius.value=bellRadius(b.rest);bellRing.position.set(x,m.position.y-BELL_LIES+RING_OVER,z);lieOn(bellRing.quaternion,ground,x,z,b.floor);}
   }
   for(let i=bells.items.length;i<thrown.length;i++)thrown[i].visible=false;
   for(const w of wards.placed)if(!known(w))lay(w);
   for(const p of places){
    // A new night begins with bare floors; only a ward that has done its work burns.
    if(p.ward&&!wards.placed.includes(p.ward)){p.lit=again||!p.ward.armed?NaN:seconds;p.ward=null;}
    if(again&&!p.ward)p.lit=NaN;
    const burning=(seconds-p.lit)/BURN_SECONDS;if(burning>=1)p.lit=NaN;
    p.sheet.visible=p.ring.visible=(p.ward!==null||burning<1)&&sees(p.sheet.position.x,p.sheet.position.z,p.floor);if(!p.sheet.visible)continue;
    if(p.ward){if(!p.ward.armed)p.armed=NaN;else if(Number.isNaN(p.armed))p.armed=seconds;p.ink.arm.value=ringArm(p.ward.arming);p.ink.rest.value=ringRest(seconds-p.armed);}
    else p.paper.userData.own.relicBurn.value=p.ink.burn.value=1-(1-burning)**2;
   }
  },
  /** Draws one frame with both rings in it, for shaders that must be ready before the first ward. */
  rehearse(camera:THREE.Camera,draw:()=>void){
   const shown=[places[0].ring.material,bellInk.material].map(ink=>{const m=new THREE.Mesh(flat,ink);m.frustumCulled=false;m.position.set(0,-1,-3).applyQuaternion(camera.quaternion).add(camera.position);scene.add(m);return m;});
   try{draw();}finally{for(const m of shown)m.removeFromParent();}
  },
  dispose(){
   for(const m of [...hung,...thrown,bellRing,...places.flatMap(p=>[p.sheet,p.ring])])m.removeFromParent();
   flat.dispose();bellInk.material.dispose();for(const p of places)(p.ring.material as THREE.Material).dispose();
  },
 };
}

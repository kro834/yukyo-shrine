import * as THREE from 'three';
import type {GroundHeight} from '../relief.ts';
import {heldLight} from './finish.ts';
import {PICTURE,SHOW_POSE,TAKE,restingPose,takePose,type KeyRim,type RelicKind,type TakeMode} from './motion.ts';
import {relicShape,type RelicName,type Relics,type Taken} from './relics.ts';

/** Where the picture of a thing stands in the interface: its middle and its height in CSS pixels, or null while it is not on the page. `index`: its place in its row. */
export type TakeSlots=((relic:RelicName,index:number)=>{x:number;y:number;height:number}|null)&{/** Where the round keys lie, or null while nobody touches the screen. */keys?:()=>KeyRim|null};
/** Of the key under the thumb the picture takes this much. */
const KEY=.86;
/** The keys that reach farthest up and inwards. */
const OUTER_KEYS=['stop','burst','kit','use'] as const;
/** Read from the page itself: wherever a phone, the left hand or large letters have moved its picture, there a thing goes. */
export function takeSlots(page:Pick<ParentNode,'querySelector'>):TakeSlots{
 const bag=(slot:'item'|'mirror')=>`.stage:not([data-device=touch]) .dock [data-slot=${slot}] .relic,.stage[data-device=touch] .ring [data-slot=kit]`;
 const picture=(relic:RelicName,index:number)=>{
  if(relic==='blue'||relic==='red'||relic==='gold'){const row=page.querySelector(`.tray [data-c=${relic}]`)?.children;return row?.[Math.min(index,row.length-1)];}
  return page.querySelector(relic==='bell'||relic==='ward'?bag('item'):relic==='mirror'?bag('mirror'):'.note-card .print');
 };
 const slots:TakeSlots=(relic,index)=>{const el=picture(relic,Math.max(0,index)),r=el?.getBoundingClientRect();return el&&r&&r.height>0?{x:r.left+r.width/2,y:r.top+r.height/2,height:r.height*(el.matches('button')?KEY:1)}:null;};
 slots.keys=()=>{
  let left=Infinity,top=Infinity;
  for(const slot of OUTER_KEYS){const r=page.querySelector(`.stage[data-device=touch] .ring [data-slot=${slot}]`)?.getBoundingClientRect();if(r&&r.height>0){left=Math.min(left,r.left);top=Math.min(top,r.top);}}
  return left<Infinity?{left,top}:null;
 };
 return slots;
}

/** A wall can stand closer to the eye than the hand. In steps of a 24-bit depth buffer: enough to pass before one at 15 cm. */
const BEFORE_WALLS=-4e6;
/** In the picture of a thing there is air around it, and the show spot is meant for the thing. */
const AIR=1.2,FADE=.15,NEAREST=-.35,/** Between a walk of 3.4 and a run of 9.2 m/s. */RUNS=6,/** From the floor to the eye, only to tell the storeys apart. */EYE=1.6;
type Waiting={relic:RelicName;kind:RelicKind;index:number;readonly from:THREE.Vector3;size:number;readonly turned:THREE.Quaternion};
const note=():Waiting=>({relic:'blue',kind:'blue',index:0,from:new THREE.Vector3(),size:0,turned:new THREE.Quaternion()});
export type HandView={camera:THREE.PerspectiveCamera;/** CSS pixels. */w:number;h:number;/** Without it a thing fades where it hung; one that has no picture on the page goes into the sleeve. */slots?:TakeSlots;/** Seen or hunted: keep it short. Who runs is shown it shortly in any case. */danger:boolean;lessMotion:boolean;/** Candela of the beam now. */torch:number};
/** A thing that was picked up comes to the hand, is looked at, and goes to its place in the interface. It only follows what
 * the rules have already decided: `update` reads `relics.taken`, so call it after `relics.step`. `ground`: height of the floor
 * at a place, by which the picture lifts every root object; the eye itself carries the hand (`userData.held`). */
export function createHand(scene:THREE.Scene,relics:Relics,ground?:GroundHeight){
 const root=new THREE.Group(),material=relics.material({held:.06}),mesh=new THREE.Mesh(relicShape('blue','far').ties.loop,material),pose=restingPose();
 material.polygonOffset=true;material.polygonOffsetUnits=BEFORE_WALLS;root.name='relic-hand';root.userData.held=true;root.visible=false;root.add(mesh);scene.add(root);
 const now=note(),next=note(),from:[number,number,number]=[0,0,-1],slot:[number,number]=[0,0],plan={mode:'calm' as TakeMode,from,slot,icon:0,size0:0,room:AIR,w:1,h:1,fov:70,keys:null as KeyRim|null};
 const hung=new THREE.Quaternion(),shown=new THREE.Quaternion(),back=new THREE.Quaternion(),turn=new THREE.Euler(),seen=new THREE.Vector3();
 let since=-1,last=NaN,waits=false,fades=false,placed=false;const stood=new THREE.Vector3();
 const keep=(to:Waiting,t:Taken|Waiting)=>{to.relic=t.relic;to.kind=t.kind;to.index=t.index;to.size=t.size;to.turned.copy(t.turned);to.from.copy(t.from);};
 const begin=(v:HandView,mode:TakeMode)=>{
  since=0;plan.mode=mode;plan.keys=v.slots?.keys?.()??null;plan.size0=now.size;fades=v.lessMotion||!v.slots;placed=false;material.opacity=1;
  slot[0]=.8*v.w;slot[1]=1.12*v.h;plan.icon=.09*v.h;
  mesh.geometry=relicShape(now.relic,relics.phone?'mid':'near').ties.loop;root.visible=true;
 };
 /** The place where it hung, as the eye sees it now: whoever walks on while taking it sees it stay on its cord. */
 const look=(camera:THREE.Camera)=>{
  back.copy(camera.quaternion).invert();seen.copy(now.from).sub(camera.position);
  if(ground){const e=camera.position;seen.y+=ground(now.from.x,now.from.z,now.from.y)-ground(e.x,e.z,e.y-EYE);}seen.applyQuaternion(back);
  from[0]=seen.x;from[1]=seen.y;from[2]=Math.min(NEAREST,seen.z);hung.copy(now.turned).premultiply(back);
 };
 return {
  root,
  update(seconds:number,v:HandView){
   const gone=seconds>last?seconds-last:0,dt=Math.min(.1,gone),hurry=v.danger||gone>0&&stood.distanceTo(v.camera.position)>RUNS*gone;last=seconds;stood.copy(v.camera.position);
   if(relics.taken.length){if(since<0){keep(now,relics.taken[0]);begin(v,hurry?'short':'calm');}else{keep(next,relics.taken[0]);waits=true;}}
   else if(since>=0)since+=dt;
   if(since<0)return;
   if(since>=(fades?FADE:TAKE[plan.mode].away)){if(!waits){since=-1;root.visible=false;return;}waits=false;keep(now,next);begin(v,'short');}
   const {camera}=v,[height,middle]=PICTURE[now.kind];root.position.copy(camera.position);root.quaternion.copy(camera.quaternion);look(camera);
   material.userData.own.relicHeld.value=fades||!(v.torch>0)?1:heldLight(v.torch);plan.w=v.w;plan.h=v.h;plan.fov=camera.fov;
   if(fades){material.opacity=1-since/FADE;mesh.position.set(from[0],from[1],from[2]);mesh.quaternion.copy(hung);mesh.scale.setScalar(now.size/height);return;}
   // Its picture may only just come onto the page: asked for until the thing sets off.
   if(!placed&&since<TAKE[plan.mode].seen){const at=v.slots!(now.relic,now.index);if(at){slot[0]=at.x;slot[1]=at.y;plan.icon=at.height;placed=true;}}
   takePose(since,plan,pose);const e=SHOW_POSE[now.kind],scale=pose.size/height,more=Math.max(1,pose.turn),come=Math.min(1,pose.turn);
   mesh.quaternion.copy(hung).slerp(shown.setFromEuler(turn.set(e[0]*more,e[1]*more,e[2]*more)),come);
   // The picture has its middle a little above or below the string hole, about which the thing hangs and turns.
   mesh.position.set(pose.x,pose.y-middle*scale*come,pose.z);mesh.scale.setScalar(scale);
  },
  dispose(){root.removeFromParent();},
 };
}
export type Hand=ReturnType<typeof createHand>;

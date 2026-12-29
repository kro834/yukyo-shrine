import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import type {Vec} from '../sculpt.ts';
import {mix,smooth} from '../sculpt.ts';
import {carry} from '../biped.ts';
import {gait} from '../gait.ts';
import {HEAD,hair,hairBones,hairEnds,hand,mask,neck} from './_errorWatch-head.ts';
import {ANKLE,ELBOW,HEM,HIP,KNEE,SHOULDER,WRIST,collar,cord,leg,robe,sleeve} from './_errorWatch-robe.ts';

const SIDES=[['L',1],['R',-1]] as const,clamp=(x:number)=>x<0?0:x>1?1:x,mirrored=([x,y,z]:Vec,d:number):Vec=>[x*d,y,z];

/** What a body has to remember from one picture to the next: how far the hands stand apart,
 * how many steps it has counted, how far the head has rolled. Its threads belong to it as well, because they stiffen when it stops. */
type Mind={gap:number;phase:number;steps:number;crack:number;roll:number;sag:number;hair:SpringTuning;hem:SpringTuning;fall:SpringTuning};
const minds=new WeakMap<Rig,Mind>();

/** Where an arm is: wrist and elbow direction as at rest in the figure, and how the hand is turned (nod, about the upright, tilt). */
type Hold={wrist:Vec;elbow:Vec;turn:Vec};
const SHUT:Hold={wrist:[.0450,1.281,.303],elbow:[.62,-.78,-.12],turn:[-.03,.30,.050]},PARTED:Hold={wrist:[.219,1.285,.213],elbow:[.96,-.10,-.17],turn:[.05,.62,-.10]},RUN:Hold={wrist:[.238,1.310,.150],elbow:[.96,-.05,-.12],turn:[-.05,.50,-.20]},LAP:Hold={wrist:[.108,.930,-.250],elbow:[.75,-.25,.62],turn:[-1.74,.12,.10]};
const at=new THREE.Vector3(),pole=new THREE.Vector3(),other=new THREE.Vector3(),flat=new THREE.Vector3(),elbow=new THREE.Vector3(),wrist=new THREE.Vector3();
const hold=new THREE.Quaternion(),turn=new THREE.Quaternion(),parent=new THREE.Quaternion(),own=new THREE.Quaternion(),yaw=new THREE.Quaternion(),euler=new THREE.Euler(),UP=new THREE.Vector3(0,1,0),ASIDE=new THREE.Vector3(1,0,0);
const facing=(r:Rig,name:string,out:THREE.Quaternion)=>out.setFromRotationMatrix(r.frames[r.names.indexOf(name)]);
/** Gives a bone a direction in the figure's space whatever its parent does. */
const plumb=(r:Rig,bone:string,above:string,goal:THREE.Quaternion)=>{r.bone(bone).quaternion.copy(facing(r,above,parent).invert()).multiply(goal);};

/** How far the hands stand apart. They part for your lamp alone, and shut within a tenth of a second when it goes out. */
function part(f:Frame,m:Mind){
 const {stride:w,dt}=f,moved=((w.phase-m.phase)%1+1)%1,before=Math.floor(m.steps/6);m.phase=w.phase;if(moved<.5)m.steps+=moved*2;
 // Searching, it peeps for .4 s on every sixth footfall.
 m.crack=f.read!=='search'?0:Math.floor(m.steps/6)>before?.4:Math.max(0,m.crack-dt);
 const goal=f.read==='startle'?1:f.read==='chase'?(f.lost?0:1):f.read==='suspect'?(f.lost?0:f.open):f.read==='look'&&f.left>.2||m.crack>0?.14:0;
 const most=dt*(f.read==='stunned'?16:goal<m.gap?17:8);m.gap+=Math.max(-most,Math.min(most,goal-m.gap));
 const near=f.near>(m.roll>0?.08:.30);m.roll=clamp(m.roll+(near?dt/.35:-dt/.25));m.sag+=((f.read==='giveup'?1:0)-m.sag)*(1-Math.exp(-dt*7));
}
/** Mask upside down, body back to front: it walks backwards, heel first, and what comes towards you is its back. */
export const errorWatch:Design={
 variants:3,
 *build(s,variant){
  s.bone('hips',null,[0,.92,-.05]);s.bone('spine','hips',[0,1.08,-.05]);s.bone('chest','spine',[0,1.28,-.02]);s.bone('neck','chest',[0,1.50,.0]);s.bone('head','neck',HEAD);s.bone('mask','head',[HEAD[0],HEAD[1],HEAD[2]+.05]);hairBones(s);
  for(const [k,d] of SIDES){
   s.bone('arm'+k,'chest',mirrored(SHOULDER,d));s.bone('fore'+k,'arm'+k,mirrored(ELBOW,d));s.bone('hand'+k,'fore'+k,mirrored(WRIST,d));s.bone('sleeve'+k,'fore'+k,mirrored(ELBOW,d));s.bone('sleeve'+k+'b','sleeve'+k,mirrored([ELBOW[0],ELBOW[1]-.21,ELBOW[2]],d));
   s.bone('thigh'+k,'hips',mirrored(HIP,d));s.bone('shin'+k,'thigh'+k,mirrored(KNEE,d));s.bone('foot'+k,'shin'+k,mirrored(ANKLE,d));
  }
  for(const h of HEM){s.bone(h.bone,'hips',h.at);if(h.lower)s.bone(h.lower.bone,h.bone,h.lower.at);}
  yield;robe(s);yield;cord(s);yield;collar(s);yield;neck(s);yield;mask(s,variant);yield;hair(s,variant===2);
  yield;for(const [,d] of SIDES){const torn=variant===1&&d<0;sleeve(s,d,{long:torn?.13:d>0?.37:.34,torn});hand(s,d,mirrored(ELBOW,d),mirrored(WRIST,d));leg(s,d);}
 },
 joints(r){
  const line=other.set(...WRIST).sub(at.set(...SHOULDER)).normalize(),bend=pole.set(...ELBOW).sub(at);bend.addScaledVector(line,-bend.dot(line));
  for(const [k,d] of SIDES){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,-1]);r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[bend.x*d,bend.y,bend.z]);}
  const m:Mind={gap:0,phase:0,steps:0,crack:0,roll:0,sag:0,hair:{stiff:5,keep:.93,gravity:7,limit:.26,floor:.02,clear:.17},hem:{stiff:12,keep:.87,gravity:7,limit:.70,floor:.02,legs:.025},fall:{stiff:2,keep:.82,gravity:9,limit:1.5,floor:.02,legs:.02}};minds.set(r,m);
  for(const h of hairEnds)r.spring(h.bones,h.tip,m.hair);for(const h of HEM)r.spring([h.bone],h.lower?.at??h.tip,m.hem);for(const h of HEM)if(h.lower)r.spring([h.lower.bone],h.tip,m.fall);
 },
 feet:[{x:-HIP[0],z:.05,phase:0},{x:HIP[0],z:.05,phase:.5}],walk:gait(1.06,.167,.54,.012,{plant:.33,roll:.34}),
 pose(f){
  const {rig:r,stride:w}=f,m=minds.get(r)!;part(f,m);
  // Asleep it sits with its breast to the corridor and its mask to the wall, hands on its lap. It rises, and turns, and only then covers the mask.
  const fall=smooth(0,1,clamp(f.stun/.965)),sit=Math.max(smooth(.34,.95,f.sleep),fall),lap=smooth(.26,.80,f.sleep),round=Math.PI*smooth(.05,.62,f.sleep),run=w.run*(1-fall),still=1-f.idle,roll=smooth(0,1,m.roll);
  const lean=-(.07+.105*run)*(1-sit)-.10*fall;
  // It glides: the pelvis goes low enough for its longest step and stays there, and only a stair may move it.
  const low=.575*sit+.04*m.sag+.035*w.moving*(1-sit);carry(f,{low,lean:lean*.5});
  const hips=r.bone('hips'),spine=r.bone('spine'),chest=r.bone('chest'),head=r.bone('head');hips.position.y=Math.max(hips.position.y,r.joint('hips').y-low+Math.min(0,...w.feet.map(foot=>foot.y*foot.bear)));hips.position.x=Math.sin(round)*.02;hips.position.z=Math.cos(round)*.02;
  hips.rotation.y=round+f.lead*.3;spine.rotation.set(lean*.5,f.lead*.3,0);chest.rotation.set(0,f.lead*.4,0);
  // The mask looks up a little, to where a lamp is held. The last metre: the head rolls upright round its own middle.
  head.rotation.set(.52*fall+.10*m.sag-.11*(1-fall)*(1-roll)-roll*(f.quarry?.10+.30*clamp((f.quarry.y-1)/.7):.2),0,Math.PI*roll);head.position.z+=.05*Math.sin(Math.PI*roll)+.02*roll;
  r.solve();
  // The hair hangs by its own weight, a little ahead of the way it goes: like everything here it moves before the body does.
  turn.setFromAxisAngle(ASIDE,-(.08*w.moving+.10*run));yaw.setFromAxisAngle(UP,round+f.lead);plumb(r,'crown','head',hold.copy(turn).multiply(yaw));r.bone('crown').position.z-=.045*roll;r.solve();
  // Rising it turns half round in a third of a second: a skirt left to itself would be thrown over the hip,
  // and one that minds the legs would hang itself up behind them.
  const rising=smooth(0,.12,f.sleep);
  m.hair.keep=mix(.93,.62,still)*(f.sleep>.5?0:1);m.hair.stiff=f.sleep>.5?90:mix(5,60,roll);m.hem.keep=f.sleep>.5?0:mix(.87,.70,still);m.hem.stiff=f.sleep>.5?90:mix(12,60,rising);m.hem.legs=sit>.34||rising===1?-9:mix(.025,-.20,Math.max(rising,smooth(0,.34,sit)));m.fall.legs=m.hem.legs;m.fall.keep=f.sleep>.5?0:mix(.82,.50,still);m.fall.stiff=f.sleep>.5?90:mix(mix(mix(2,12,still),30,smooth(0,.34,sit)),60,rising);m.hair.clear=mix(.17,.12,roll);
  // Sitting, the skirt gathers on the floor and its far side lies over the knees.
  if(sit>0)for(const [i,h] of HEM.entries()){const b=r.bone(h.bone),over=i===2||i===3?sit:0;b.scale.set(1+.10*sit,mix(1,over?.60:.46,sit),1+.10*sit);b.position.z-=.25*over+.06*Math.sin(Math.PI*over);b.position.y+=.11*over;}
  // Getting up it has its feet under itself before the knees carry.
  const folded=f.read==='stunned'?sit:smooth(.60,.98,sit);w.feet.forEach((foot,i)=>{
   const [k,d]=SIDES[1-i],far=(1-foot.bear)*smooth(-.13,-.43,foot.z),p=foot.pitch+.85*far,toe=foot.pitch>0?.155*(1-far):-.045*(1-far),c=Math.cos(p),n=Math.sin(p);
   // Heel first, toe last, and the toes trail: the footfall of a walk that runs backwards in time.
   at.set(foot.x,foot.y+ANKLE[1]*c+toe*n+.18*n*far,foot.z-(toe-toe*c+ANKLE[1]*n)*(1-far));
   // Toes trail farther than heels lead: neither may stray out of its own column of air.
   const out=Math.hypot(at.x,at.z),most=mix(.46,.405,clamp(-at.z/.2));if(out>most){at.x*=most/out;at.z*=most/out;}
   at.lerp(other.set(d*.080,.055,.035),folded);at.y+=.15*Math.sin(Math.PI*folded);at.applyAxisAngle(UP,round);
   pole.set(d*mix(.10,.12,sit),.12*sit,-1).applyAxisAngle(UP,round);hold.setFromEuler(euler.set(-p,-d*.06,0)).slerp(turn.setFromEuler(euler.set(-2.78,d*.18,0)),folded).premultiply(yaw.setFromAxisAngle(UP,round));r.reach('leg'+k,at,pole,hold);
  });
  // Under the hands the mask draws back between the sheets of hair, so that no edge of it shows beside a finger;
  // not before they are there: rising, it still has its whole face.
  const pressing=(1-smooth(0,.10,m.gap))*(1-smooth(0,.06,lap)),face=r.bone('mask');face.position.z-=.045*pressing;face.scale.set(1-.22*pressing,1-.16*pressing,1);
  const g=m.gap,wide=smooth(.02,1,g)**.84,first=smooth(0,.35,g)*(1-smooth(.45,1,g)),swift=run*wide,beat=w.phase+.12*w.walk.cadence(w.speed);
  for(const [k,d] of SIDES){
   const low=d<0?1:0;
   // Shut, the hands belong to the head they cover; apart, to the shoulders.
   const spot=(h:Hold,from:string,out:THREE.Vector3)=>r.at(from,out,mirrored(h.wrist,d)),aim=(h:Hold,from:string,out:THREE.Quaternion)=>out.setFromEuler(euler.set(h.turn[0],h.turn[1]*d,h.turn[2]*d)).premultiply(facing(r,from,own));
   spot(SHUT,'head',at);at.x-=.003*low;at.y+=.007*low+.050*fall;at.z+=.005*low;spot(PARTED,'chest',other).lerp(spot(RUN,'chest',flat),swift);at.lerp(other,wide);at.x+=d*.020*first;
   aim(SHUT,'head',hold);hold.slerp(aim(PARTED,'chest',turn).slerp(aim(RUN,'chest',parent),swift),wide);
   pole.set(...SHUT.elbow).lerp(flat.set(...PARTED.elbow).lerp(other.set(...RUN.elbow),swift),wide);
   if(lap>0){spot(LAP,'chest',other);at.lerp(other,lap);at.x+=Math.cos(round)*d*.30*Math.sin(Math.PI*lap);at.z-=Math.sin(round)*d*.30*Math.sin(Math.PI*lap);hold.slerp(aim(LAP,'chest',turn),lap);pole.lerp(other.set(...LAP.elbow),lap);}
   pole.x*=d;facing(r,'chest',turn);pole.applyQuaternion(turn);r.reach('arm'+k,at,pole,hold);
   // Fingers go first, like someone who looks before he opens a door.
   // Apart they stay half curled, each finger a little more than the one beside it.
   const pressed=(1-wide)*(1-lap),curl=wide*(1-lap);
   r.bone('hand'+k+'-fingers').rotation.set(.20*first-.10*curl-.12*lap-.25*pressed,0,-d*(.34*first-.05*curl+.02*pressed));r.bone('hand'+k+'-tips').rotation.set(.10*first-.34*curl-.20*lap-.12*fall-.20*pressed,0,-d*.10*first);
   r.bone('hand'+k+'-outer').rotation.set(.26*first-.24*curl-.16*lap-.38*pressed,0,-d*(.42*first+.13*curl+.09*pressed));r.bone('hand'+k+'-ends').rotation.set(.10*first-.52*curl-.24*lap-.12*fall-.20*pressed,0,-d*.10*first);
   r.bone('hand'+k+'-thumb').rotation.set(.06*(1-wide)*(d>0?-1:1)-.10*wide,0,-d*mix(.30,-.12,wide));
   // The bag of the sleeve hangs plumb below the elbow whatever the arm does, and swings a tenth of a second before the body.
   r.at('fore'+k,elbow);r.at('hand'+k,wrist);r.at('arm'+k,at);flat.copy(elbow).multiplyScalar(2).sub(at).sub(wrist);const swing=Math.sin((beat+(d>0?0:.5))*Math.PI*2)*w.moving*f.idle,ahead=.06*w.moving+.05*run;
   // On the lap the arm points the other way, and the bag turns with it.
   const aside=Math.atan2(-flat.z*d,flat.x*d),along=Math.atan2(wrist.x-elbow.x,wrist.z-elbow.z)-Math.atan2(d*(WRIST[0]-ELBOW[0]),WRIST[2]-ELBOW[2])-round;yaw.setFromAxisAngle(UP,aside+Math.atan2(Math.sin(along+round-aside),Math.cos(along+round-aside))*lap);plumb(r,'sleeve'+k,'fore'+k,hold.setFromAxisAngle(ASIDE,-ahead-swing*(.10+.03*run)).multiply(yaw));r.bone('sleeve'+k+'b').rotation.x=-ahead*.5-.07*f.idle*w.moving*Math.sin((beat-.06+(d>0?0:.5))*Math.PI*2);
  }
 },
};

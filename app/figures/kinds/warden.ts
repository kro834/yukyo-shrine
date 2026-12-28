import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import {MIDDLE,RIM,buildBell} from './_warden-bell.ts';
import {ANKLE,HIPS,STANCE,THIGH,buildMan,wristOf} from './_warden-man.ts';

const DEG=Math.PI/180,TAU=Math.PI*2,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** Heights of the rim: walking, lifted off the ears, the whole mouth in your face, set down to listen to the floor. */
const WALKING=.70,LIFTED=.95,MOUTH=1.15,FLOOR=.12,LIP=.36;
const WALK=gait(.92,.120,.44,.03);
/** What weight remembers from one picture to the next: where the swing was caught, and what has been taken up or put down. */
type Weight={t:number;fore:number;side:number;held:readonly [number,number]|null;carry:number;lead:number;grip:number;feel:number;hand:'L'|'R'};
const weights=new WeakMap<Rig,Weight>();
const target=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),twist=new THREE.Quaternion(),euler=new THREE.Euler(),spot=new THREE.Vector3(),ALONG=new THREE.Vector3(1,0,0),SPREAD=new THREE.Vector3(0,.44,.90).normalize();
const SIDES=[['R',-1],['L',1]] as const;
/** Inverse of 3t²−2t³: the toolkit eases the waking, the parts of this one need the clock back. */
const unsmooth=(x:number)=>.5-Math.sin(Math.asin(1-2*clamp(x))/3);

/** A swinging foot runs ahead of its next place; under a bell in a corridor it may not come out farther than it will stand. */
const within=(z:number)=>clamp(z,-.50,.37);
/** Pelvis over the feet, never higher than the loaded legs can span from where the hips really are. */
function pelvis(f:Frame,want:number,x:number,z:number,turn:number,lean:number){
 const h=f.rig.bone('hips'),span=2*THIGH*.995,drop=HIPS-ANKLE-2*THIGH;let y=want;
 for(const [i,[,d]] of SIDES.entries()){const foot=f.stride.feet[i];if(!foot.bear)continue;const flat=Math.hypot(within(foot.z)-z,(foot.x-d*STANCE-x)*.8),most=drop+ANKLE+foot.y+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.05,span*span-flat*flat));if(most<y)y+=(most-y)*foot.bear;}
 h.position.set(x,y,z);h.rotation.set(lean,turn,-x*1.2);return y;
}
/** Feet on their footfalls, or drawn up under him inside the bell. */
function legs(f:Frame,tuck:number,squat:number){
 for(const [i,[k,d]] of SIDES.entries()){const foot=f.stride.feet[i],p=foot.pitch*(1-tuck)+.5*tuck,back=p>0?.12:-.045;
  target.set(foot.x,foot.y+ANKLE*Math.cos(p)+back*Math.sin(p),within(foot.z)+back-back*Math.cos(p)+ANKLE*Math.sin(p)+.09*squat*(1-tuck));target.lerp(spot.set(d*.10,.385,.05),tuck);
  pole.set(d*mix(.34,-.02,squat),.4*squat,1);hold.setFromEuler(euler.set(p,d*mix(.16,.05,tuck),0));f.rig.reach('leg'+k,target,pole,hold);}
}
/** One finger: 0 lifted off the beam, 1 hooked over it. */
function finger(r:Rig,k:string,i:number,hooked:number,spread:number){
 r.bone(`finger${k}${i}`).quaternion.setFromAxisAngle(ALONG,-1.25*(1-hooked)).premultiply(twist.setFromAxisAngle(SPREAD,spread));r.bone(`tip${k}${i}`).rotation.x=-.75*(1-hooked);
}

/** 鐘守: a man inside a cracked bell, carrying it by the beam its clapper hung from. The gap under the rim tells what he knows. */
export const warden:Design={
 variants:2,walk:WALK,feet:[{x:-STANCE,z:-.03,phase:0},{x:STANCE,z:-.10,phase:.5}],
 build(s,variant){buildBell(s,variant);buildMan(s);},
 joints(r){
  for(const [k] of SIDES){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[0,0,-1]);}
  r.spring(['rope','ropeEnd'],[.302,RIM+.80,-.143],{stiff:15,keep:.84,gravity:13,limit:.7});
  r.spring(['tail'],[-.066,.60,-.150],{stiff:16,keep:.82,gravity:6,limit:.7,floor:.05});r.spring(['sash'],[.150,.665,.098],{stiff:16,keep:.82,gravity:6,limit:.7,floor:.05});
 },
 pose(f){
  const {rig:r,stride:w,read}=f,phase=w.phase*TAU,bell=r.bone('bell');
  let m=weights.get(r);if(!m||f.t-m.t>.3||f.t<m.t){m={t:f.t,fore:0,side:0,held:null,carry:f.search,lead:0,grip:1,feel:0,hand:'L'};weights.set(r,m);}
  const dt=Math.max(0,f.t-m.t),toward=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-dt*rate));m.t=f.t;
  // Waking, being struck and getting up again are read off the toolkit's own clocks.
  const awake=1.5*unsmooth(1-f.sleep),struck=read==='stunned'?clamp(-Math.log(Math.max(1e-6,1-f.stun))/26/.15)**2:0,rising=read==='stunned'?1:smooth(0,1,clamp(-Math.log(Math.max(1e-9,f.stun))/5/.6)),
   down=Math.max(read==='stunned'?struck:1-rising,1-smooth(.38,1.2,awake)),tuck=Math.max(read==='stunned'?smooth(0,.6,struck):1-smooth(.1,.6,rising),1-smooth(.12,.36,awake)),
   fingers=Math.min(read==='stunned'?1-smooth(0,.35,struck):smooth(.62,1,rising),smooth(1.12,1.5,awake));
  const look=read==='look'?smooth(0,.38,f.since)*smooth(0,.3,f.left):0,open=f.open,heard=f.stand?.why==='heard'||read==='search'||read==='patrol'&&f.e.searchTime>0;
  m.carry=toward(m.carry,heard?1:0,heard?13:5);m.lead=toward(m.lead,read==='patrol'&&!f.stand||f.felt||f.lost?0:1,10);m.grip=toward(m.grip,read==='giveup'?0:1,read==='giveup'?9:5);
  if(f.felt&&f.quarry&&m.feel<.05)m.hand=f.quarry.x>=0?'L':'R';m.feel=toward(m.feel,f.felt&&read==='suspect'?1:0,14);
  // The bell walks the man. It has a beat of its own that comes late behind the steps, and it is caught at the top of it.
  const late=phase-.25*WALK.cadence(w.speed)*TAU,fore=5*DEG*(.86*Math.sin(late)+.14*Math.sin(2*late+.8)),side=3*DEG*Math.sin(late+1.1);
  const calm=f.idle<.55||heard||read==='chase'||read==='trace'||read==='look'||down>.5;
  if(calm)m.held??=[(Math.abs(m.fore)>.3*DEG?Math.sign(m.fore):1)*4.6*DEG,Math.sign(m.side||1)*2.2*DEG];else m.held=null;
  const swing=w.moving*(1-open);m.fore=toward(m.fore,m.held?m.held[0]:fore*swing,m.held?24:32);m.side=toward(m.side,m.held?m.held[1]:side*swing,m.held?24:32);
  const lift=smooth(0,.6,open),carry=m.carry*(1-look),raised=Math.max(lift,carry*(1-down)),near=f.near*(1-look),gone=read==='giveup'?smooth(0,.45,f.since):0;
  const tread=(shift:number)=>{const x=((w.phase*2+shift)%1+1)%1;return (x<.22?smooth(0,.22,x):1-smooth(.22,1,x))*w.moving;};
  let rim=mix(mix(WALKING,LIFTED,raised),MOUTH,near)-.026*tread(-.12)*(1-lift)-.05*gone;rim=mix(mix(rim,FLOOR,look),0,down);
  const upright=1-Math.max(look,down),tilt=(mix(Math.max(12*DEG*carry,24*DEG*open),36*DEG,near)+m.fore*(1-Math.max(open,carry))-7*DEG*gone)*upright+1.1*DEG*down*(f.stun>.01?1:0);
  // The first thing that moves is one side of the rim, by the thickness of a finger.
  const peep=smooth(0,.2,awake)*down*(f.sleep>.001?1:0),roll=(m.side*(1-.75*Math.max(open,carry))+2.5*DEG*m.feel*(m.hand==='L'?-1:1))*upright+(f.stun>.01?2*DEG*down:0)+1.8*DEG*peep+.8*DEG*upright;
  const sway=.024*Math.sin(phase)*w.moving*(1-.4*open)*upright;
  bell.position.set(sway*.5,Math.max(rim+MIDDLE,MIDDLE*Math.cos(tilt)*Math.cos(roll)+LIP*Math.sin(Math.abs(tilt))+LIP*.98*Math.sin(Math.abs(roll))),-.04*near-.02*carry-.06*look);
  bell.rotation.set(-tilt,f.lead*m.lead*(1-down)*mix(.45,1,look),roll);
  // He stands as high as the bell lets him: bent under it while he walks, squatting when it is set down.
  const squat=1-smooth(.28,.62,rim),stand=mix(mix(.80,.88,Math.max(raised,near)),mix(.225,.375,tuck),squat)-.05*tread(0)*(1-lift)-.04*gone,run=w.run*open;
  pelvis(f,stand,sway,mix(mix(-.02,.02,open)+.05*near,mix(-.19,-.09,tuck),squat),.10*Math.sin(phase+1.5)*w.moving,mix(mix(.14,.26,open)+.10*near,.20,squat));
  const b=(n:string)=>r.bone(n).rotation;b('spine').set(.06+.06*run,-.07*Math.sin(phase+1.5)*w.moving,0);b('chest').set(.05+.05*open,-.05*Math.sin(phase+1.5)*w.moving,0);b('neck').x=.05-.10*open;b('head').set(-.42*near,.10*f.lead*look,.05);
  r.solve();legs(f,tuck,squat);
  for(const [k,d] of SIDES){
   const mine=k===m.hand?m.feel:0,has=Math.min(fingers,m.grip),away=(1-smooth(0,.6,has));
   r.at('bell',target,wristOf(d));spot.set(0,.150*away,-.075*away).applyQuaternion(bell.quaternion);target.add(spot);hold.copy(bell.quaternion).multiply(twist.setFromAxisAngle(ALONG,-.5*away));
   if(mine>0){target.lerp(spot.set(d*.20,Math.min(.90,rim-.02),.315),mine);hold.slerp(twist.setFromEuler(euler.set(-1.02,d*.12,0)),mine);}
   pole.set(d*.35,-.1,-1);r.reach('arm'+k,target,pole,hold);
   for(let i=0;i<4;i++){const hooked=smooth(.45+.11*(3-i)*.9,.62+.11*(3-i)*.9+.08,has);finger(r,k,i,Math.min(hooked,1-.92*mine),d*(i-1.5)*.17*mine);}
   r.bone('thumb'+k).rotation.set(-.5*mine-.4*away,0,d*-.5*mine);
  }
  r.solve();
 },
};

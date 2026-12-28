import * as THREE from 'three';
import {bipedBones,bipedLimbs,carry,plantFeet} from '../biped.ts';
import {lookAt,type Design,type Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import type {Walk} from '../stride.ts';
import {ASIDE,head,limbs} from './_normal-body.ts';
import {CORNER,HEM_TIPS,POLE,lapelEdge,frontAt,robe,robeBones} from './_normal-robe.ts';

const SIDES=[['L',1],['R',-1]] as const,TAU=Math.PI*2,HIPS=1.0,STANCE=.085,/** How far the head comes up, and how far below the collar it waits. */RISE=.82;
const clamp=(x:number)=>x<0?0:x>1?1:x;
/** Many small steps under a pole that never bobs, so that the cloth hides them; once the hem is held up, long bounds. */
const plant=(v:number)=>mix(.24,.38,smooth(3.2,7,v)),beat=(v:number)=>2.77-.054*Math.min(9,v);
const PATTER:Walk={cadence:beat,duty:v=>Math.min(.5,2*plant(v)*beat(v)/Math.max(.3,v)),lift:v=>mix(.035,.13,smooth(4,8,v)),reach:.39,roll:.4};
/** What the pose has to remember between frames: gestures that begin and end faster than the shared weights, and the cloth that has to die with `idle`. */
type Memory={run:number;part:number;arm:number;side:number;aim:number;cloth:SpringTuning[]};
const memories=new WeakMap<Rig,Memory>();
const SLEEVE:SpringTuning={stiff:7,keep:.90,gravity:7,limit:.16},HEM:SpringTuning={stiff:8,keep:.90,gravity:7,limit:.9,floor:.015,legs:.055};
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),aim=new THREE.Vector3(),bend=new THREE.Vector3(),hold=new THREE.Quaternion(),q1=new THREE.Quaternion(),from=new THREE.Matrix4(),to=new THREE.Matrix4(),x1=new THREE.Vector3(),x2=new THREE.Vector3();
/** Orientation of a hand by where its fingers point and where its palm looks. */
const grip=(d:number,fingers:Vec,palm:Vec)=>{
 from.makeBasis(x1.set(0,-1,0),x2.set(-d,0,0),v3.set(0,0,-d)).transpose();
 x1.set(fingers[0]*d,fingers[1],fingers[2]).normalize();x2.set(palm[0]*d,palm[1],palm[2]);x2.addScaledVector(x1,-x2.dot(x1)).normalize();v3.crossVectors(x1,x2);
 return hold.setFromRotationMatrix(to.makeBasis(x1,x2,v3).multiply(from));
};
/** The three links of a front corner when a hand holds it, as directions seen from the hips (for the left one; the right one is
 * its mirror): down, round the bottom of the loop, up to the hand. The turns between them carry no twist, like cloth. */
const REST=[0,1,2].map(i=>new THREE.Vector3(0,(i<2?CORNER.at[i+1]:CORNER.tip)-CORNER.at[i],[.006,.003,.003][i]).normalize());
const loop=(ways:readonly Vec[])=>SIDES.map(([,d])=>{const whole=new THREE.Quaternion();return ways.map((way,i)=>{const q=new THREE.Quaternion().setFromUnitVectors(REST[i],new THREE.Vector3(...way).normalize().applyQuaternion(whole.clone().invert()));whole.multiply(q);return d>0?q:new THREE.Quaternion(q.x,-q.y,-q.z,q.w);});});
const LIFT=loop([[.10,-.99,-.05],[.62,-.12,.78],[.02,.98,-.10]]),WIDE=loop([[.30,-.95,.02],[.62,-.05,.78],[.20,.95,.16]]);

function pose(f:Frame){
 const r=f.rig,w=f.stride,b=(n:string)=>r.bone(n),m=memories.get(r)!,snap=f.dt===0,ease=(now:number,goal:number,rate:number)=>snap?goal:now+(goal-now)*(1-Math.exp(-f.dt*rate));
 const {read,since,open,idle,sleep}=f,running=read==='chase'||read==='trace',struck=read==='stunned';
 // A blow cuts the strings: everything falls for a sixth of a second and is a photograph from then on.
 const fallen=struck?clamp(since/.16):f.stun;
 m.run=ease(m.run,running?1:0,running?26:struck?40:9);m.part=ease(m.part,read==='look'||read==='search'?1:0,read==='startle'||struck?30:9);
 const touched=f.felt&&read==='suspect'&&!!f.quarry;if(touched&&m.arm<.05)m.side=f.quarry!.x<0?-1:1;m.arm=ease(m.arm,touched?1:0,11);m.aim=ease(m.aim,open>.35&&!f.lost&&!f.felt?1:0,f.chase>.5?16:9);
 const run=m.run*(1-fallen),part=m.part*(1-run),near=f.near*run,up=smooth(.35,1,open)*(1-part),hook=Math.max(smooth(0,.45,open),part)*(1-run)*(1-fallen),bow=read==='giveup'?smooth(0,.5,since)*(1-smooth(1.7,2,since)):0;
 for(const t of m.cloth){const base=t.floor===undefined?SLEEVE:HEM,quiet=1-idle*(1-fallen);t.keep=mix(base.keep,.30,quiet);t.stiff=mix(base.stiff,34,quiet);}

 carry(f,{low:.020+.085*run+.04*bow+.105*fallen,bob:.012*run,twist:.10*run,lean:.03*run});
 const hips=b('hips'),sunk=Math.max(0,HIPS-.020-hips.position.y),look=f.lead*part;hips.rotation.y+=look*.45+f.lead*.12*(1-part);
 b('spine').rotation.set(.07*run+.05*bow,look*.25,0);b('chest').rotation.set(.075*run+.04*bow-.05*up*(1-run),look*.30+f.lead*.13*(1-part),0);
 // The pole goes first into every corner; it tilts under the hands, rolls in the run and hangs crooked after a blow.
 const step=w.wave(1,.05);b('pole').rotation.set(0,f.lead*.40*(1-part),-.14*up*(1-run)*(1-fallen)+.087*step*run-.192*fallen+.03*bow);
 b('knot').rotation.set(.05*Math.sin(f.t*TAU*.75-.8)*idle*w.moving+.10*run*w.wave(2,.2)-.16*fallen,0,.07*fallen);
 const stir=4*sleep*(1-sleep),swing=Math.sin(f.t*TAU*.75+f.own*TAU);
 for(const [k,d] of SIDES)b('swing'+k).rotation.set(.157*idle*w.moving*(1-run)*Math.sin(f.t*TAU*.75+f.own*TAU-(d>0?0:.45))+.13*stir*swing-.244*fallen,0,d*(.05*run-.03*fallen));

 // The head waits folded in the dark below the collar.
 const down=1-up,neck=b('neck'),skull=b('head');neck.position.y-=RISE*.5*down;skull.position.y-=RISE*.5*down;neck.position.z+=.010*down;
 const sway=(1-run)*up;neck.rotation.set(.10*run-.10*near+.25*down+.35*bow,0,.10*sway);skull.rotation.set(-.12*run*(1-m.aim)+.05*up+.30*bow,0,.145*sway);
 lookAt(f,f.quarry,m.aim*up,[{name:'neck',share:.35},{name:'head',share:.65}],{yaw:.9,pitch:.55});
 // Hands and chest turn the two lapels like the leaves of a door.
 for(const [k,d] of SIDES)b('lapel'+k).rotation.set(0,d*(.30*up*(1-run)+.20*run+.62*part+.62*near+.10*hook),0);

 for(const [k,d] of SIDES){b('thigh'+k).position.x=d*STANCE;const s=b('arm'+k).position;s.x=d*.15;}
 r.solve();plantFeet(f,{knees:.05,turnout:.06});
 // Asleep nothing stands on the floor: the legs are drawn up into the empty skirt.
 if(sleep>.001)for(const [k,d] of SIDES){r.at('foot'+k,v1);aim.set(d*.055,.40,-.035);v1.lerp(aim,smooth(.35,1,sleep));hold.setFromAxisAngle(bend.set(1,0,0),1.25*smooth(.3,.9,sleep));r.reach('leg'+k,v1,bend.set(d*.7,0,.4),hold);}
 corners(f,run,near,part,sleep,fallen,sunk);
 for(const [n] of HEM_TIPS)b(n).position.y+=sunk;
 r.solve();arms(f,run,near,part,hook,up,m);
}
/** The two front corners of the skirt are limbs of their own: pushed by knees and shins from behind, or held by the hands. */
function corners(f:Frame,run:number,near:number,part:number,sleep:number,fallen:number,sunk:number){
 const r=f.rig,push:number[][]=[];
 for(const [k] of SIDES){
  const hinge=r.at('corner'+k,v1),knee=r.at('shin'+k,v2),ankle=r.at('foot'+k,v3);let z=hinge.z,y=hinge.y;const angles:number[]=[];
  // Each link leans out just far enough to pass in front of the leg behind it.
  const need=(p:THREE.Vector3,gap:number)=>Math.atan2(p.z+gap-z,Math.max(.06,y-p.y));
  for(let i=0;i<3;i++){const length=(i<2?CORNER.at[i]-CORNER.at[i+1]:CORNER.at[2]-CORNER.tip);let a=0;
   if(i===0)a=need(knee,.050);else if(i===1)a=Math.max(need(knee,.045)*.5,need(x1.copy(knee).lerp(ankle,.45),.045));else a=Math.max(need(ankle,.034),need(x1.copy(knee).lerp(ankle,.6),.042));
   a=Math.max(0,Math.min(.9,a));angles.push(a);z+=Math.sin(a)*length;y-=Math.cos(a)*length;}
  push.push(angles);
 }
 const kick=.10*Math.sin(Math.PI*clamp((1-sleep)*2.2))*Number(sleep>0&&sleep<1);
 SIDES.forEach(([k,d],n)=>{
  let before=0;for(let i=0;i<3;i++){
   const bone=r.bone('corner'+k+['','b','c'][i]).rotation,both=Math.max(push[n][i],push[1-n][i]*.88),hang=-both*(1-fallen*.6)-kick*(i===0?1:0)+.040*sleep*(i===0?1:0);
   // Hanging, a link is measured from the plumb line; held, it follows the hand.
   const buckle=[-.34,.42,-.12][i]*Math.min(1,sunk*9)*fallen,x=hang+buckle;bone.set(x-before,0,d*[.17,.04,-.02][i]*part);before=x;
   if(run>0)r.bone('corner'+k+['','b','c'][i]).quaternion.slerp(q1.copy(LIFT[n][i]).slerp(WIDE[n][i],near),run);}
  r.bone('corner'+k).position.y+=sunk;});
}
/** Arms are folded away in the chest, hook the collar from inside, reach out of the wrong openings to hold the hem, or feel for what touched them. */
function arms(f:Frame,run:number,near:number,part:number,hook:number,up:number,m:Memory){
 const r=f.rig;
 for(const [k,d] of SIDES){
  const feel=m.side===d?m.arm*(1-run):0,late=d>0?hook:smooth(.12,1,hook),rise=late*(1-feel),grab=mix(1.93,1.80,part)-(d<0?.030:0),fingers=r.bone('hand'+k+'-fingers').rotation,tips=r.bone('hand'+k+'-tips').rotation,thumb=r.bone('hand'+k+'-thumb').rotation,shoulder=r.bone('arm'+k).position;
  // The wrist stays behind the edge of its own lapel, wherever that has been turned.
  const e=lapelEdge(grab);r.at('lapel'+k,aim,[d*(e+.072),grab-.052,frontAt(e,grab)-.030]);v1.set(d*.125,1.40,-.004);v1.lerp(aim,rise);
  shoulder.x=d*mix(mix(.195,.215,rise),.15,Math.max(run,feel));shoulder.y=mix(v1.y,1.80,Math.max(run,feel))-r.joint('chest').y;
  // Out through the slit below the armhole and down to the corner of the hem.
  if(run>0){r.at('corner'+k+'c',v2,[d*(CORNER.x+.01),CORNER.tip+.02,CORNER.z+.01]);v2.x+=d*.004;v2.y+=.055;v2.z-=.050;v1.lerp(v2,run);}
  if(feel>0){v2.set(d*.44,1.10,.16);v1.lerp(v2,feel);}
  r.solve();const out=Math.max(run,feel);
  grip(d,[mix(mix(-.75,-.35,run),.35,feel),mix(mix(.62,-.45,run),-.35,feel),mix(mix(.30,.75,run),.80,feel)],[mix(mix(.05,-.75,run),-.1,feel),mix(-.1,-.35,out),mix(mix(1,-.45,run),-.9,feel)]);
  r.reach('arm'+k,v1,bend.set(d*mix(.12,1.0,out),mix(-1,-.10,out),mix(0,-.18,out)),hold);
  const shut=mix(mix(.25,1.05,late),mix(.95,.55,near),run)*(1-feel);fingers.set(d*0,0,d*shut*(1-.2*up));tips.set(0,0,d*mix(mix(.35,1.55,late),1.15,run)*(1-feel)+d*.10*feel);thumb.set(0,0,d*.5*run);
 }
 r.solve();
}

export const normal:Design={
 variants:2,
 build(s,variant){
  bipedBones(s,{hips:HIPS,spine:1.16,chest:1.40,neck:1.86,head:2.11,shoulder:[ASIDE.arm,1.80,-.01],elbow:[ASIDE.arm,1.51,-.016],wrist:[ASIDE.arm,1.225,.001],stance:ASIDE.leg,knee:.53,kneeZ:.014});
  robeBones(s);robe(s,variant);head(s,variant);limbs(s);
 },
 joints(r){
  bipedLimbs(r);const cloth:SpringTuning[]=[],tune=(t:SpringTuning)=>{const own={...t};cloth.push(own);return own;};
  for(const [k,d] of SIDES)r.spring(['sleeve'+k,'sleeve'+k+'b'],[d*.40,1.20,-.03],tune(SLEEVE));
  for(const [n,tip] of HEM_TIPS)r.spring([n,n+'b'],tip,tune(HEM));
  memories.set(r,{run:0,part:0,arm:0,side:1,aim:0,cloth});
 },
 feet:[{x:-STANCE,z:-.045,phase:0},{x:STANCE,z:-.045,phase:.5}],walk:PATTER,pose,
};

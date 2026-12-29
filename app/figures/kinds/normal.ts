import * as THREE from 'three';
import {bipedBones,bipedLimbs,carry,plantFeet} from '../biped.ts';
import {lookAt,type Design,type Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import type {Walk} from '../stride.ts';
import {ASIDE,head,limbs} from './_normal-body.ts';
import {CORNER,TRAIN,lapelEdge,frontAt,robe,robeBones} from './_normal-robe.ts';

const SIDES=[['L',1],['R',-1]] as const,TAU=Math.PI*2,HIPS=1.0,STANCE=.085,/** How far the head comes up, and how far below the collar it waits. */RISE=.82;
const clamp=(x:number)=>x<0?0:x>1?1:x;
/** Many small steps under a pole that never bobs, so that the cloth hides them; once the hem is held up, long bounds. */
const plant=(v:number)=>mix(.23,.30,smooth(3.2,7,v)),beat=(v:number)=>2.77-.054*Math.min(9,v);
const PATTER:Walk={cadence:beat,duty:v=>Math.min(.5,2*plant(v)*beat(v)/Math.max(.3,v)),lift:v=>mix(.035,.13,smooth(4,8,v)),reach:.31,roll:.4};
/** What the pose has to remember between frames: gestures that begin and end faster than the shared weights, and the cloth that has to die with `idle`. */
type Memory={run:number;part:number;/** How far the head is out; it drops within a tenth of a second and never in one frame. */up:number;/** How far the fingers are on their way to the collar. */hook:number;arm:number;side:number;aim:number;/** Which way each elbow points. */elbow:Record<'L'|'R',THREE.Vector3>;/** Speed and turn as the cloth feels them, late. */pace:number;turn:number;cloth:SpringTuning[]};
const memories=new WeakMap<Rig,Memory>();
const SLEEVE:SpringTuning={stiff:7,keep:.90,gravity:7,limit:.055},HEM:SpringTuning={stiff:9,keep:.88,gravity:7,limit:.10,floor:.015};
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),aim=new THREE.Vector3(),bend=new THREE.Vector3(),hold=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),q1=new THREE.Quaternion(),from=new THREE.Matrix4(),to=new THREE.Matrix4(),x1=new THREE.Vector3(),x2=new THREE.Vector3();
/** Orientation of a hand by where its fingers point and where its palm looks. */
const grip=(d:number,fingers:Vec,palm:Vec)=>{
 from.makeBasis(x1.set(0,-1,0),x2.set(-d,0,0),v3.set(0,0,-d)).transpose();
 x1.set(fingers[0]*d,fingers[1],fingers[2]).normalize();x2.set(palm[0]*d,palm[1],palm[2]);x2.addScaledVector(x1,-x2.dot(x1)).normalize();v3.crossVectors(x1,x2);
 return hold.setFromRotationMatrix(to.makeBasis(x1,x2,v3).multiply(from));
};
/** The three links of a front corner when a hand holds it, as directions seen from the hips (for the left one; the right one is
 * its mirror): down, round the bottom of the loop, up to the hand. The turns between them carry no
 * twist, except where the flaps are opened like curtains. */
const REST=[0,1,2].map(i=>new THREE.Vector3(0,(i<2?CORNER.at[i+1]:CORNER.tip)-CORNER.at[i],[.006,.003,.003][i]).normalize());
const loop=(ways:readonly Vec[],twist:Vec=[0,0,0])=>SIDES.map(([,d])=>{const whole=new THREE.Quaternion();return ways.map((way,i)=>{const q=new THREE.Quaternion().setFromUnitVectors(REST[i],new THREE.Vector3(...way).normalize().applyQuaternion(whole.clone().invert())).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),twist[i]));whole.multiply(q);return d>0?q:new THREE.Quaternion(q.x,-q.y,-q.z,q.w);});});
const LIFT=loop([[.05,-.99,-.04],[.05,-.14,.98],[.03,.99,-.08]]),WIDE=loop([[.42,-.66,.58],[.36,.52,.50],[.15,.95,-.25]],[.45,.35,.25]);
/** Where a point of the held edge ends up, in resting coordinates of the hips. */
const held=(set:readonly THREE.Quaternion[],across:number):Vec=>{const p=new THREE.Vector3(CORNER.x,CORNER.at[0],CORNER.z),whole=new THREE.Quaternion();set.forEach((q,i)=>{whole.multiply(q);p.add(REST[i].clone().multiplyScalar((i<2?CORNER.at[i]-CORNER.at[i+1]:CORNER.at[2]-CORNER.tip)).add(new THREE.Vector3(i===2?across:0,0,0)).applyQuaternion(whole));});return [p.x,p.y,p.z];};
const HAND_LIFT=held(LIFT[0],.10),HAND_WIDE=held(WIDE[0],.10);

function pose(f:Frame){
 const r=f.rig,w=f.stride,b=(n:string)=>r.bone(n),m=memories.get(r)!,snap=f.dt===0,ease=(now:number,goal:number,rate:number)=>snap?goal:now+(goal-now)*(1-Math.exp(-f.dt*rate));
 const {read,since,open,idle,sleep}=f,running=read==='chase'||read==='trace',struck=read==='stunned';
 // A blow cuts the strings: everything falls for a sixth of a second and is a photograph from then on.
 const fallen=struck?clamp(since/.16):f.stun;
 m.run=snap?Number(running):running?Math.min(1,m.run+f.dt/.16):Math.max(0,ease(m.run,0,struck?3:9)-f.dt*.5);m.part=ease(m.part,read==='look'||read==='search'?1:0,read==='startle'||struck?30:9);
 const touched=f.felt&&read==='suspect'&&!!f.quarry;if(touched&&m.arm<.05)m.side=f.quarry!.x<0?-1:1;m.arm=ease(m.arm,touched?1:0,11);m.aim=ease(m.aim,open>.35&&!f.lost&&!f.felt?1:0,f.chase>.5?16:9);
 const grasp=Math.max(smooth(0,.45,open),m.part);m.hook=snap?grasp:Math.max(m.hook-f.dt/.1,Math.min(m.hook+f.dt/.12,grasp));
 const run=smooth(0,1,m.run)*(1-fallen),part=m.part*(1-run),near=f.near*run,rise=smooth(.35,1,open)*(1-part),up=m.up=snap?rise:Math.max(rise,m.up-f.dt/.09),hook=m.hook*(1-run)*(1-fallen),bow=read==='giveup'?smooth(0,.5,since)*(1-smooth(1.7,2,since)):0;
 for(const t of m.cloth){const base=t.floor===undefined?SLEEVE:HEM,quiet=1-idle*(1-fallen);t.keep=mix(base.keep,.30,quiet);t.stiff=mix(base.stiff,34,quiet);}

 carry(f,{low:.020+.085*run+.04*bow+.105*fallen,bob:.012*run,twist:.10*run,lean:.03*run});
 const hips=b('hips'),sunk=Math.max(0,HIPS-.020-hips.position.y),look=f.lead*part;hips.position.z-=.05*run;hips.rotation.y+=look*.45+f.lead*.12*(1-part);
 b('spine').rotation.set(.07*run+.05*bow,look*.25,0);b('chest').rotation.set(.075*run+.04*bow-.05*up*(1-run),look*.30+f.lead*.13*(1-part),0);
 // The pole goes first into every corner; it tilts under the hands, rolls in the run and hangs crooked after a blow.
 const step=w.wave(1,.05),tilt=-.14*up*(1-run)*(1-fallen)+.087*step*run-.192*fallen+.03*bow,lean=hips.rotation.x+b('spine').rotation.x+b('chest').rotation.x;b('pole').rotation.set(0,f.lead*(.40-.18*run)*(1-part),tilt);
 b('knot').rotation.set(.05*Math.sin(f.t*TAU*.75-.8)*idle*w.moving+.10*run*w.wave(2,.2)-.16*fallen,0,.07*fallen);
 const stir=4*sleep*(1-sleep),swing=Math.sin(f.t*TAU*.75+f.own*TAU);
 // Sleeves hang plumb whatever the pole does, stream in the run, and swing late when it starts, stops or turns.
 m.pace=ease(m.pace,w.speed,4);m.turn=ease(m.turn,w.turning,9);const late=Math.max(-.16,Math.min(.16,(w.speed-m.pace)*.035))*idle*(1-fallen);
 for(const [k,d] of SIDES)b('swing'+k).rotation.set(-lean+.157*idle*w.moving*(1-run)*Math.sin(f.t*TAU*.75+f.own*TAU-(d>0?0:.45))+late+.13*run+.13*stir*swing*(1-w.moving)-.244*fallen+d*Math.max(-.05,Math.min(.05,m.turn*.02))*idle,0,-tilt*.92-.03*d*fallen);

 // The head waits folded in the dark below the collar.
 const down=1-up,neck=b('neck'),skull=b('head');neck.position.y-=RISE*.5*down;skull.position.y-=RISE*.5*down;neck.position.z-=.030*down;const folded=1-smooth(0,.35,up);skull.scale.set(1,1-.32*folded,1-.45*folded);
 const sway=(1-run)*up;neck.rotation.set(.10*run-.10*near+.25*down+.35*bow*up,0,.10*sway);skull.rotation.set(-.12*run*(1-m.aim)+.05*up+.30*bow*up,0,.145*sway);
 lookAt(f,f.quarry,m.aim*up,[{name:'neck',share:.35},{name:'head',share:.65}],{yaw:.9,pitch:.55});
 // Hands and chest turn the two lapels like the leaves of a door.
 const leaf=.30*up*(1-run)+.20*run+.48*part+.62*near+.10*hook;for(const [k,d] of SIDES)b('lapel'+k).rotation.set(0,d*leaf,0);

 for(const [k,d] of SIDES){b('thigh'+k).position.x=d*STANCE;const s=b('arm'+k).position;s.x=d*.15;}
 for(const foot of w.feet){
  // A foot in the air is drawn up under the cloth instead of reaching out of it, by degrees as it gives up its load, or it would snap at every toe-off; one that is in the air when the blow comes drops below the hips.
  if(!foot.load){const over=(Math.abs(foot.z)-.33)*(1-foot.bear);if(over>0){foot.z-=Math.sign(foot.z)*over*.85;foot.y+=over*(foot.z>0?.45:.8);}foot.z*=1-.62*fallen;foot.y*=1-.8*fallen;}
  // In a sharp turn a planted foot is left behind; before it drags the leg out sideways it is picked up.
  const far=Math.hypot(foot.x,foot.z);if(far>.42){foot.x*=.42/far;foot.z*=.42/far;foot.y+=(far-.42)*.5;foot.load=0;}
 }
 r.solve();plantFeet(f,{knees:.05,turnout:.06});
 // Under the hanging cloth the feet are drawn in, or pale toes would betray at every step that somebody walks in the empty kimono.
 const bare=Math.min(1,smooth(0,.3,m.run)+part+fallen);for(const [k] of SIDES)r.bone('foot'+k).scale.setScalar(mix(.35,1,bare));
 // Asleep nothing stands on the floor: the legs hang crossed in the empty skirt. Waking, the knees come forward by degrees.
 if(sleep>.001){const over=smooth(0,.45,sleep);for(const [k,d] of SIDES){r.at('foot'+k,v1);aim.set(-d*.035,.17,-.035);v1.lerp(aim,smooth(.35,1,sleep));hold.setFromAxisAngle(bend.set(1,0,0),.9*smooth(.3,.9,sleep));r.reach('leg'+k,v1,bend.set(d*mix(.05,1,over),0,mix(1,.12,over)),hold);}}
 corners(f,run,near,part,sleep,fallen,sunk);train(f,run,sunk,m.turn*idle);
 r.solve();arms(f,run,near,part,hook,leaf,m);
}
/** The two front corners of the skirt are limbs of their own: pushed by knees and shins from behind, or held by the hands. */
function corners(f:Frame,run:number,near:number,part:number,sleep:number,fallen:number,sunk:number){
 const r=f.rig,push:number[][]=[];
 for(const [k] of SIDES){
  const hinge=r.at('corner'+k,v1),knee=r.at('shin'+k,v2),ankle=r.at('foot'+k,v3);let z=hinge.z,y=hinge.y;const angles:number[]=[];
  // Each link leans out just far enough to pass in front of the leg behind it.
  const need=(p:THREE.Vector3,gap:number)=>Math.atan2(p.z+gap-z,Math.max(.06,y-p.y));
  for(let i=0;i<3;i++){const length=(i<2?CORNER.at[i]-CORNER.at[i+1]:CORNER.at[2]-CORNER.tip);let a=0;
   if(i===0)a=need(knee,.070);else if(i===1)a=Math.max(need(knee,.045)*.5,need(x1.copy(knee).lerp(ankle,.45),.066));else a=Math.max(need(ankle,.034),need(x1.copy(knee).lerp(ankle,.6),.052));
   a=Math.max(0,Math.min(.9,a));angles.push(a);z+=Math.sin(a)*length;y-=Math.cos(a)*length;}
  push.push(angles);
 }
 const kick=.10*Math.sin(Math.PI*clamp((1-sleep)*2.2))*Number(sleep>0&&sleep<1);
 SIDES.forEach(([k,d],n)=>{
  let before=0;for(let i=0;i<3;i++){
   const bone=r.bone('corner'+k+['','b','c'][i]).rotation,both=Math.max(push[n][i],push[1-n][i]*.88),hang=-both-kick*(i===0?1:0)+.040*sleep*(i===0?1:0);
   // Hanging, a link is measured from the plumb line; held, it follows the hand.
   const buckle=[-.34,.42,-.12][i]*Math.min(1,sunk*9)*fallen*(1-Math.min(1,push[n][1]*2.2)),x=hang+buckle;bone.set(x-before,0,d*[.17,.04,-.02][i]*part);before=x;
   if(run>0)r.bone('corner'+k+['','b','c'][i]).quaternion.slerp(q1.copy(LIFT[n][i]).slerp(WIDE[n][i],near),run);}
  // On its way up or down the flap is gathered, or it would be thrown out like a skirt in a dance.
  r.bone('corner'+k+'c').scale.y=1-.40*Math.sin(Math.PI*run);
  r.bone('corner'+k).position.y+=sunk;});
}
/** The back of the skirt drags behind the heels and is drawn in and up while the hands hold the front. */
function train(f:Frame,run:number,sunk:number,turn:number){
 const r=f.rig,rest=TRAIN.at.slice(0,3).map(([y,z],i)=>Math.atan2(z-TRAIN.at[i+1][1],y-TRAIN.at[i+1][0])),long=TRAIN.at.slice(0,3).map(([y,z],i)=>Math.hypot(y-TRAIN.at[i+1][0],z-TRAIN.at[i+1][1])),hitch=.17*run,need:number[][]=[];
 for(const [k,d] of SIDES){
  const hinge=r.at('B'+k,v1),knee=r.at('shin'+k,v2),ankle=r.at('foot'+k,v3),heel=r.at('foot'+k,x2,[d*ASIDE.leg,.03,-.052]);let y=hinge.y+sunk+hitch,z=hinge.z;const angles:number[]=[];
  const clear=(p:THREE.Vector3,gap:number)=>Math.atan2(z-p.z+gap,Math.max(.05,y-p.y));
  for(let i=0;i<2;i++){const a=Math.min(.95,i?Math.max(rest[1]*(1-run),clear(ankle,.040),clear(heel,.022),clear(x1.copy(knee).lerp(ankle,.5),.045)):Math.max(rest[0],clear(knee,.055),clear(x1.copy(knee).lerp(ankle,.35),.050)));angles.push(a);z-=Math.sin(a)*long[i];y-=Math.cos(a)*long[i];}
  need.push(angles);
 }
 SIDES.forEach(([k,d],n)=>{
  const a=[0,1].map(i=>Math.max(need[n][i],need[1-n][i]*.85)),first=r.bone('B'+k),far=TRAIN.at[0][1]-long[0]*Math.sin(a[0])-long[1]*Math.sin(a[1]);
  // However far a heel pushes the cloth, its end stays in reach of the body.
  const last=Math.min(rest[2],Math.asin(Math.max(-.2,Math.min(1,(.47+far)/long[2])))),floor=first.position.y+r.bone('hips').position.y+sunk+hitch-Math.cos(a[0])*long[0]-Math.cos(a[1])*long[1]-Math.cos(last)*long[2];
  first.position.y+=sunk+hitch+Math.max(0,.022-floor);first.rotation.set(a[0]-rest[0],0,-turn*.012);r.bone('B'+k+'b').rotation.set(a[1]-rest[1]-a[0]+rest[0],0,-turn*.014);r.bone('B'+k+'c').rotation.set(last-rest[2]-a[1]+rest[1],-turn*.02,0);
  r.bone('S'+k).position.y+=sunk+hitch*.8;});
}
/** Turns the elbow towards where it should be, `most` radians at a time: folded up like this the line of an arm swings round
 * within two frames, and an elbow that only obeyed a fixed direction would flip through the body. */
function elbow(now:THREE.Vector3,shoulder:THREE.Vector3,wrist:THREE.Vector3,want:THREE.Vector3,most:number){
 const line=x2.copy(wrist).sub(shoulder).normalize();want.addScaledVector(line,-want.dot(line)).normalize();now.addScaledVector(line,-now.dot(line)).normalize();
 const angle=Math.atan2(v3.crossVectors(now,want).dot(line),now.dot(want));now.applyAxisAngle(line,Math.max(-most,Math.min(most,angle)));
}
/** Arms are folded away in the chest, hook the collar from inside, reach out of the wrong openings to hold the hem, or feel for what touched them. */
function arms(f:Frame,run:number,near:number,part:number,hook:number,leaf:number,m:Memory){
 const r=f.rig,going=f.read==='chase'||f.read==='trace';r.at('chest',x1,[0,1.4,1]).sub(r.at('chest',x2,[0,1.4,0]));const yaw=Math.atan2(x1.x,x1.z);
 for(const [k,d] of SIDES){
  const feel=m.side===d?m.arm*(1-run):0,late=d>0?hook:smooth(.12,1,hook),rise=late*(1-feel),grab=mix(1.910,1.80,part)-(d<0?.018:0),fingers=r.bone('hand'+k+'-fingers').rotation,tips=r.bone('hand'+k+'-tips').rotation,thumb=r.bone('hand'+k+'-thumb').rotation,shoulder=r.bone('arm'+k).position;
  // The wrist stays behind the edge of its own lapel, wherever that has been turned.
  const e=lapelEdge(grab);r.at('lapel'+k,aim,[d*(e+.057),grab-.031,frontAt(e,grab)-.034]);r.at('chest',v1,[d*.125,1.29,-.030]).lerp(aim,rise);const climb=Math.sin(Math.PI*rise);v1.z-=.012*climb;
  const out=Math.max(run,feel);shoulder.x=d*mix(mix(.195,.215,rise),mix(.19,.25,near),out);shoulder.y=mix(v1.y-r.at('chest',x1).y,1.73-r.joint('chest').y,out);shoulder.z-=(.012+.020*part)*rise*(1-out);
  // Out through the slit below the armhole, on a curve whose middle lies in that slit, and down round the sash to the corner of the hem. They are drawn in again behind the back, out of sight of whoever they were after.
  if(run>0){r.at('hips',v2,[d*mix(HAND_LIFT[0],HAND_WIDE[0],near),mix(HAND_LIFT[1],HAND_WIDE[1],near)+.045,mix(HAND_LIFT[2],HAND_WIDE[2],near)-.030]);
   if(going){r.at('chest',v3,[d*.264,1.60,-.004]).multiplyScalar(2).addScaledVector(v1,-.5).addScaledVector(v2,-.5);v1.multiplyScalar((1-run)**2).addScaledVector(v3,2*run*(1-run)).addScaledVector(v2,run*run);v1.x+=d*.10*Math.sin(Math.PI*run)*smooth(.35,.7,run);}
   else{v3.copy(v1);v1.lerp(v2,run);v1.z=mix(v3.z,v2.z,run**3)-.09*Math.sin(Math.PI*Math.sqrt(run));v1.x+=d*.13*Math.sin(Math.PI*run);}}
  if(feel>0){v2.set(d*.42,1.14,.14);v1.lerp(v2,feel);}
  r.solve();
  // On their way up the fingers point upwards, flat behind the cloth.
  grip(d,[mix(mix(-.92+.70*climb,mix(-.30,.05,near),run),.35,feel),mix(mix(.36+.60*climb,mix(-.80,.10,near),run),-.35,feel),mix(mix(.15-.25*climb,mix(.50,1,near),run),.80,feel)],[mix(mix(.10,-.55,run),-.1,feel),mix(0,-.30,out),mix(mix(1,-.80,run),-.9,feel)]).premultiply(q1.setFromAxisAngle(UP,(d*leaf*rise+yaw)*(1-out)));
  elbow(m.elbow[k],r.at('arm'+k,x1),v1,bend.set(d*mix(.12,1.0,out),-.10-smooth(.4,0,out),-.42*part*(1-out)-.18*out+(going?.35:-.5)*Math.sin(Math.PI*out)).applyAxisAngle(UP,yaw*(1-out)),f.dt?f.dt*36:Math.PI);
  r.reach('arm'+k,v1,m.elbow[k],hold);
  const shut=mix(mix(0,.90,late),mix(.95,.55,near),run)*(1-feel);fingers.set(0,0,-d*shut);tips.set(0,0,-d*mix(mix(mix(0,1.95,late),1.15,run),.10,feel));thumb.set(0,0,-d*.5*run);
  // Eight fingers and nothing else: the thumbs stay flat behind the collar.
  r.bone('hand'+k+'-thumb').scale.setScalar(1-.65*late*(1-out));
 }
 r.solve();
}

export const normal:Design={
 variants:2,
 *build(s,variant){
  bipedBones(s,{hips:HIPS,spine:1.16,chest:1.40,neck:1.86,head:2.11,shoulder:[ASIDE.arm,1.80,-.01],elbow:[ASIDE.arm,1.51,-.016],wrist:[ASIDE.arm,1.225,.001],stance:ASIDE.leg,knee:.53,kneeZ:.014});
  yield;robeBones(s);yield;robe(s,variant);yield;head(s,variant);yield;limbs(s);
 },
 joints(r){
  bipedLimbs(r);const cloth:SpringTuning[]=[],tune=(t:SpringTuning)=>{const own={...t};cloth.push(own);return own;};
  for(const [k,d] of SIDES)r.spring(['sleeve'+k,'sleeve'+k+'b'],[d*.40,1.20,-.03],tune(SLEEVE));
  for(const [k,d] of SIDES)r.spring(['S'+k],[d*.335,.03,-.02],tune(HEM));
  memories.set(r,{run:0,part:0,up:0,hook:0,arm:0,side:1,aim:0,elbow:{L:new THREE.Vector3(.1,-1,0),R:new THREE.Vector3(-.1,-1,0)},pace:0,turn:0,cloth});
 },
 feet:[{x:-STANCE,z:-.045,phase:0},{x:STANCE,z:-.045,phase:.5}],walk:PATTER,pose,
};

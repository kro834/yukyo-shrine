import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth} from '../sculpt.ts';
import {FOOT,PAPER_BACK,paper,stand} from './_danger-stand.ts';
import {COLUMN,HEMS,SASH_ENDS,robe} from './_danger-robe.ts';
import {arm} from './_danger-arm.ts';

const SIDES=[['L',1],['R',-1]] as const,PAPERS=[['paperF',0],['paperL',Math.PI/2],['paperR',-Math.PI/2]] as const,TICK=25*Math.PI/180;

/** A stance: hips, roll, spine, roll, chest, roll, neck and last the stand, each as [y, x, z, nod, tip, width]. */
type Spot=[number,number,number,number,number,number];
type Stance=readonly Spot[];
/** Four joints and the stand are written down; the rolls of cloth between them lie half way unless told otherwise. */
function stance(joints:readonly [y:number,x?:number,z?:number,nod?:number,tip?:number][],rolls:readonly (readonly number[]|null)[]=[]):Stance{
 const full=joints.map(j=>[j[0],j[1]??0,j[2]??0,j[3]??0,j[4]??0,1] as Spot),half=(a:Spot,b:Spot)=>a.map((x,i)=>(x+b[i])/2) as Spot,out:Spot[]=[];
 for(let i=0;i<4;i++){out.push(full[i]);if(i<3)out.push((rolls[i] as Spot|undefined)??half(full[i],full[i+1]));}out.push(full[4]);return out;
}
const WALKING=stance([[.45],[1.05],[1.70],[2.02],[FOOT]],[[.76,0,0,0,0,1],[1.375,0,0,0,0,1],[1.87,0,0,0,0,1]]),
 /** Body .12 and neck .14 higher; the hem stays on the floor. */
 RAISED=stance([[.45],[1.10],[1.82],[2.285],[FOOT+.26]],[[.78,0,0,0,0,1],[1.455,0,0,0,0,1],[2.03,0,0,0,0,.88]]),
 /** It bows: the neck that carried the stand looks at you with its hole while the empty tray is held out. */
 OFFERING=stance([[.45,0,-.03],[1.01,0,-.07,.10],[1.57,0,-.06,.30],[1.89,0,.055,1.02],[1.06,0,.355]],[null,null,[1.755,0,-.02,.62,0,1]]),
 LOW=stance([[.44,0,-.05],[.84,0,-.10,.25],[1.18,0,-.03,.55],[1.42,0,.12,1.15],[.72,0,.355]]),
 /** An offering stand on a heap of red cloth. */
 HEAP=stance([[.356,0,0,.05,.06],[.375,.03,.02,-.20,-.18],[.495,-.02,-.01,.18,.16],[.655],[.70]],[[.365,-.02,.01,.08,-.12,1.22],[.405,.01,.01,-.10,.10,1],[.565,.01,-.01,-.08,-.14,1.34]]),
 KNEELING=stance([[.358,0,-.05,-.10,.03],[.70,.03,.05,-.16,-.05],[1.14,.01,-.02,.22,-.10],[1.385,.03,.05,.52,-.40],[1.43,.035,.07,.44,-.43]],[[.49,.02,.02,.10,-.05,1.18],null,null]);

/** What outlasts a single picture: the box turns by ticks, the hands need their time, the hem swings like a bell, the groping hand and the bow of giving up come and go smoothly. */
type Habit={turn:number;rise:number;felt:number;side:number;down:number;x:number;z:number;vx:number;vz:number};
const habits=new WeakMap<Rig,Habit>();
const E=new THREE.Euler(),V=new THREE.Vector3(),W=new THREE.Vector3(),H=new THREE.Quaternion(),H2=new THREE.Quaternion(),pole=new THREE.Vector3();
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** Where the joints of the column and the stand are in this picture. */
type Place={at:THREE.Vector3;turn:THREE.Quaternion};
const PLACES=new Map<string,Place>([...COLUMN.map(c=>c[0]),'stand'].map(name=>[name,{at:new THREE.Vector3(),turn:new THREE.Quaternion()}]));
/** Places a bone by where it shall be in the figure instead of relative to its parent. */
function put(r:Rig,name:string,parent:string|null,x:number,y:number,z:number,turn:THREE.Euler){
 const b=r.bone(name),own=PLACES.get(name)!;own.at.set(x,y,z);own.turn.setFromEuler(turn);b.position.copy(own.at);b.quaternion.copy(own.turn);
 if(parent){const from=PLACES.get(parent)!;H2.copy(from.turn).invert();b.position.sub(from.at).applyQuaternion(H2);b.quaternion.premultiply(H2);}
 return b;
}
const now=WALKING.map(j=>[...j] as Spot);
function towards(to:Stance,share:(i:number)=>number){now.forEach((j,i)=>{const t=share(i);for(let k=0;k<6;k++)j[k]=mix(j[k],to[i][k],t);});}
/** Seconds since it began to wake, read back from `sleep`. */
const awake=(sleep:number)=>1.5*(.5-Math.sin(Math.asin(clamp(2*sleep-1,-1,1))/3));
function habit(f:Frame){
 const w=f.stride;let h=habits.get(f.rig);const calm=f.read==='search'||f.read==='patrol'&&f.search>.5;
 // Looking round it goes by ticks of 25°, searching by ticks of 30° left, middle, right, one for every second footfall.
 const step=calm?[0,1,0,-1][Math.floor(f.since*w.walk.cadence(4.1))%4]*Math.PI/6*f.idle:0,aim=f.read==='look'?TICK*Math.round(f.lead/TICK):f.lead+step;
 if(!h||f.dt===0){habits.set(f.rig,h={turn:aim,rise:f.open,felt:0,side:1,down:0,x:0,z:0,vx:0,vz:0});return h;}
 const most=(calm||f.read==='look'?4.2:9)*f.dt;h.turn+=clamp(aim-h.turn,-most,most);
 // Struck, the hands let go from wherever they were.
 if(f.read!=='stunned')h.rise+=clamp(f.open-h.rise,-4.5*f.dt,4.8*f.dt);
 const gropes=f.felt&&(f.read==='suspect'||f.read==='startle')&&!!f.quarry;if(gropes&&h.felt<.02)h.side=f.quarry!.x>=0?1:-1;
 h.felt+=clamp((gropes?1:0)-h.felt,-f.dt/.4,f.dt/.3);h.down+=clamp((f.read==='giveup'?1:0)-h.down,-f.dt/.6,f.dt/.5);
 // The hem trails behind the way it goes, overshoots once when it stops and hangs still a quarter of a second later.
 const drag=.40*(w.speed/8.9)**1.5,tx=-w.aside*drag,tz=-w.ahead*drag,n=Math.max(1,Math.ceil(f.dt*240)),dt=f.dt/n;
 for(let i=0;i<n;i++){h.vx+=(330*(tx-h.x)-30*h.vx)*dt;h.vz+=(330*(tz-h.z)-30*h.vz)*dt;h.x+=h.vx*dt;h.z+=h.vz*dt;}
 return h;
}
/** 三方: an offering stand where the head should be, dead level, open to three sides, and empty. */
export const danger:Design={
 walk:gait(.99,.142,.40,.03),
 *build(s){
  robe(s);s.bone('stand','chest',[0,FOOT,0]);yield;stand(s);PAPERS.forEach(([name,yaw],i)=>paper(s,name,yaw,i*3+1));
  yield;for(const [k,d] of SIDES)arm(s,k,d);
 },
 joints(r){
  for(const [k,d] of SIDES)r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[d,.45,0]);
  for(const [name,tip] of SASH_ENDS)r.spring([name],tip,{stiff:11,keep:.86,gravity:8,limit:.8,floor:.02});
 },
 pose(f){
  const {rig:r,stride:w}=f,h=habit(f),t=awake(f.sleep),asleep=(from:number,to:number)=>f.sleep<=0?0:1-smooth(from,to,t),
   // Struck, everything has fallen within .18 s; getting up again takes more than half a second.
   struck=f.read==='stunned'?smooth(0,.18,-Math.log(Math.max(1e-9,1-f.stun))/26):smooth(0,1,f.stun),
   rise=smooth(.06,1,h.rise),low=f.quarry?smooth(1.45,1.15,f.quarry.y):0,near=f.near*(1-struck);
  towards(WALKING,()=>1);towards(RAISED,()=>rise);
  const lean=.105*smooth(.15,.8,w.run)*(1-near);now.forEach((j,i)=>{j[2]+=j[0]*Math.sin(lean);if(i<7)j[3]+=lean;});
  if(near>0){towards(OFFERING,()=>near);if(low>0)towards(LOW,()=>near*low);}
  for(const j of now)j[0]-=.04*h.down*Math.min(1,j[0]/2);
  // It wakes from the stand downwards: the stand goes up level and pulls the cloth after it, the neck close under the box.
  towards(HEAP,i=>{const late=i>5?0:.042*(7-i);return asleep(.12+1.1*late,1.10+.9*late);});towards(KNEELING,()=>struck);
  COLUMN.forEach(([name,parent],i)=>{const [y,x,z,nod,tip,wide]=now[i];put(r,name,parent,x,y,z,E.set(nod,0,tip,'XYZ')).scale.set(wide,i===1?mix(1,.5,clamp((wide-1)/.62)):1,wide);});
  // The stand answers to nobody but the level of the world.
  const [y,x,z,nod,tip]=now[7];put(r,'stand','chest',x,y,z,E.set(nod,h.turn*(1-struck),tip,'XZY'));
  // Under the lifted stand the cloth draws together like a throat, and the hands find room.
  const thin=1-.40*rise*(1-struck)*(1-near);r.bone('neck').scale.set(thin,1,thin);
  // The papers are the last to come up and the first to go; lying down they show the soot of their backs. In the walk they
  // lean into the dark of the box and are no brighter than its wood; when it knows, they stand up.
  const gone=Math.max(smooth(.05,.30,f.sleep),struck,smooth(.02,.3,f.stun),h.down),forward=smooth(0,.4,f.open);
  for(const [name,yaw] of PAPERS){
   const b=r.bone(name),out=(yaw?-.043:.07)*forward*(1-gone)+(yaw?-.016:.010)*(1-forward)*(1-gone)-PAPER_BACK*.4*gone,bow=mix((yaw?1.0:1.20)*(1-forward),Math.PI/2,gone);
   // The two at the sides lie deeper and lean less, or their rims would still be seen from behind through a side window.
   // Leaning, they hang lower than the one in front, so that no paper cuts through another or hides it.
   b.position.x+=Math.sin(yaw)*out;b.position.z+=Math.cos(yaw)*out;b.position.y-=mix((yaw?.038:-.018)*(1-forward),.112,gone);b.rotation.set(yaw?0:bow,0,-Math.sign(yaw)*bow);
  }
  skirts(f,h,Math.max(asleep(.5,1.4),struck),1-struck);arms(f,rise,near,struck,h);
 },
};
/** How far each side of the skirt has slid outwards when it lies on the floor. */
const HEAPED=[.34,.60,.44,.24,.54,.30] as const;
/** The hem: it trails, every hidden footfall sends one low swell up it, and when the hips come down it lies out on the floor. */
function skirts(f:Frame,h:Habit,spread:number,alive:number){
 const {rig:r,stride:w}=f,pace=w.walk.cadence(w.speed),swells=.021*f.idle*w.moving*(1-.5*w.run)*alive,flutter=.10*f.idle*smooth(.3,1,w.run)*alive,x=h.x*alive,z=h.z*alive;
 HEMS.forEach((a,i)=>{
  const sin=Math.sin(a),cos=Math.cos(a),root=r.bone('hem'+i),knee=r.bone('hem'+i+'b'),
   swell=(late:number)=>{let sum=0;for(const home of w.homes){const since=((w.phase+home.phase)%1)/pace-late;if(since>0&&since<.30)sum+=(.65+.35*Math.sign(home.x)*sin)*Math.sin(Math.PI*since/.30)**2;}return sum*swells;},
   above=swell(.13),below=swell(0)-above,wave=flutter*Math.sin((w.phase*2-.16*Math.abs(Math.sin(a/2))+i*.37)*Math.PI*2),lie=spread*HEAPED[i],flat=spread*(1.14+.09*Math.sin(i*1.7))-lie;
  root.position.x+=sin*above;root.position.z+=cos*above;knee.position.x+=sin*below;knee.position.z+=cos*below;
  // Cloth that is pressed against what walks inside gives way less than cloth that blows free.
  const free=.62+.38*Math.max(0,sin*Math.sign(x||1)*Math.min(1,Math.abs(x)*9)+cos*Math.sign(z||1)*Math.min(1,Math.abs(z)*9));
  // The train behind is dragged over the floor instead of blowing up.
  const drags=cos<-.9?.35:1;tilt(root,x*.75*free+sin*lie,z*.75*free+cos*lie);tilt(knee,x*.9*free+sin*flat+x*wave*3,(z*.9*free+z*wave*3)*drags+cos*flat);});
 const sole=r.bone('sole').position;sole.x+=x*.15;sole.z+=z*.15;sole.y=Math.max(sole.y,.035-now[0][0]);
}
/** Swings a hanging bone towards a direction on the floor, by as many radians as that direction is long. */
function tilt(b:THREE.Bone,x:number,z:number){const by=Math.hypot(x,z);if(by>1e-6)b.quaternion.setFromAxisAngle(V.set(-z/by,0,x/by),by);}
/** Where the two wrists are wanted, and how the hands are held there. */
const WANTED:Record<'L'|'R',Place>={L:{at:new THREE.Vector3(),turn:new THREE.Quaternion()},R:{at:new THREE.Vector3(),turn:new THREE.Quaternion()}};
function arms(f:Frame,rise:number,near:number,struck:number,h:Habit){
 const r=f.rig,held=PLACES.get('stand')!,chest=PLACES.get('chest')!,groping=(d:number)=>h.side===d?smooth(0,1,h.felt):0,
  // Who gropes, gropes with one hand; the other stays inside until it is sure.
  reach=(d:number)=>rise*(h.side===d?1:1-smooth(0,.3,h.felt)*(1-smooth(.75,1,rise)));H2.copy(chest.turn).invert();
 for(const [k,d] of SIDES){
  const gropes=groping(d),q=reach(d),{at,turn}=WANTED[k];
  // Out of sight they hang straight down inside the cloth. In the heap there is no room for them: they shrink out of the
  // way, which nobody sees; an elbow through the back of the robe everybody would.
  at.set(d*.075,-.630,.02).applyQuaternion(chest.turn).add(chest.at);turn.identity();
  // The two do not hold alike: its left reaches farther forward and lies flatter.
  // On its way to the box a hand comes out of the side fold low, swings wide and closes from below.
  const grip=W.set(d*.224+.004,-.032+.009*d,.138+.008*d).applyQuaternion(held.turn).add(held.at),b0=(1-q)**2,b1=2*q*(1-q);at.set(b0*at.x+b1*d*.52+q*q*grip.x,b0*at.y+b1*1.52+q*q*grip.y,b0*at.z+b1*.20+q*q*grip.z);
  turn.slerp(H.setFromEuler(E.set(-.50-.09*d,h.turn+d*.12+.05,-d*(Math.PI/2+.02)+.03,'YXZ')),smooth(.15,.9,q));
  if(gropes>0){at.lerp(W.set(d*.30,1.15,.38),gropes);at.x+=d*.20*Math.sin(Math.PI*gropes);at.z-=.10*Math.sin(Math.PI*gropes);turn.slerp(H.setFromEuler(E.set(-1.35,d*.15,-d*.35,'YXZ')),gropes);}
  if(struck>0){at.lerp(W.set(d*.31,.58,.06),struck);turn.slerp(H.setFromEuler(E.set(-.10,d*.3,-d*.06,'YXZ')),struck);}
  // The robe has no shoulders, so nobody can tell where an arm begins: it comes out of its fold as far as it is needed.
  const shoulder=r.bone('arm'+k).position,out=Math.max(smooth(0,.45,q),smooth(0,.5,gropes),struck);shoulder.x=mix(.070,.130,out)*d;shoulder.z=mix(-.035,.0,near);
  V.copy(shoulder).applyQuaternion(chest.turn).add(chest.at);
  const far=V.distanceTo(at),most=r.span('arm'+k)*.985;if(far>most)V.lerp(at,1-most/far);shoulder.copy(V).sub(chest.at).applyQuaternion(H2);
 }
 r.solve();
 for(const [k,d] of SIDES){
  const gropes=groping(d),q=reach(d),{at,turn}=WANTED[k];r.bone('arm'+k).scale.setScalar(mix(1,.3,smooth(0,.12,f.sleep)));
  pole.set(d*q,-.15*q,-(1-q)).lerp(W.set(d*.6,-.2,-.6),Math.max(near*.6,struck,gropes*.7));r.reach('arm'+k,at,pole,turn);
  const hold=q*(1-gropes)*(1-struck),finger=(part:string)=>r.bone('hand'+k+'-'+part).rotation;
  finger('fingers').z=-d*(.10-.10*hold+.22*struck-.16*gropes);finger('tips').z=-d*(.14-.16*hold+.40*struck-.05*gropes);finger('thumb').set(-.25*hold+.3*gropes,0,-d*.15*hold);
 }
}

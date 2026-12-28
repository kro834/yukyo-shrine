import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {bipedBones} from '../biped.ts';
import {gait} from '../gait.ts';
import type {Rig} from '../rig.ts';
import {handOver,mix,smooth,type Stuff,type Vec} from '../sculpt.ts';
import {head,headBones} from './_hatredHotel-head.ts';
import {BOOK,GRIP,WRIST,book,bookBones,hand} from './_hatredHotel-book.ts';
import {coat,leg,shirt,sleeve} from './_hatredHotel-coat.ts';

const SHOULDER:Vec=[.192,1.475,-.005],ELBOW:Vec=[.304,1.190,.032],STANCE=.082,KNEE=.505,ANKLE=.080,TOE=.120,/** His feet meet the floor behind the middle of him: the long shoe in front may not reach farther than the heel behind. */HOME=-.076,APART=.062;
const POLE:Vec=[.105,-.102,-.123],THROAT:Stuff={color:'#a3978a',rough:.6,mottle:.35};
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const v=new THREE.Vector3(),w=new THREE.Vector3(),pole=new THREE.Vector3(),q=new THREE.Quaternion(),p=new THREE.Quaternion(),e=new THREE.Euler(),m=new THREE.Matrix4(),Y=new THREE.Vector3(0,1,0);
/** Rotation that carries one pair of directions (fingers, palm) to another. */
const between=(a:THREE.Vector3,n:THREE.Vector3,b:THREE.Vector3,o:THREE.Vector3)=>{const f=(x:THREE.Vector3,y:THREE.Vector3)=>{const u=x.clone().normalize(),t=y.clone().addScaledVector(u,-y.dot(u)).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,t,u.clone().cross(t)));};return f(b,o).multiply(f(a,n).invert());};
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z),flip=(a:THREE.Vector3)=>V(-a.x,a.y,a.z);
// Shut on his chest: the closed book stands on its lower edge, both hands lie flat over the cover, the right one uppermost.
const SHUT=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0,0,-1),V(1,0,0),V(0,-1,0))),SHUT_AT=V(-.078,1.300,.145);
const OVER={L:between(GRIP.ahead,GRIP.palm,V(-.90,.36,-.03),V(0,.04,-1)),R:between(flip(GRIP.ahead),GRIP.palm,V(.90,.42,-.05),V(0,.02,-1))},OVER_AT={L:V(.118,1.196,.190),R:V(-.110,1.314,.192)};

/** Place in the cycle at which both feet may leave the ground next. */
const READY=.6;
/** 2.9 footfalls a second, .95 m each: longer than anybody walks in a house. Faster than he ever goes, the steps stay as short as the corridor asks. */
const PACE=gait(.52,.338,.66,.03,{plant:.445,roll:.62});
/** 総支配人. The tallest and thinnest man in the house comes towards you at an even walk, holding out the register, which has one empty line. */
export const hatredHotel:Design={
 build(s){
  bipedBones(s,{hips:1.015,spine:1.12,chest:1.32,neck:1.585,head:1.665,neckZ:-.012,headZ:-.002,shoulder:SHOULDER,elbow:ELBOW,wrist:WRIST,stance:STANCE,knee:KNEE,ankle:ANKLE});
  headBones(s);bookBones(s);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('tail'+k,'hips',[d*.075,1.0,-.100]);s.bone('tail'+k+'b','tail'+k,[d*.085,.78,-.130]);s.bone('toe'+k,'foot'+k,[d*STANCE,.022,TOE]);}
  coat(s);shirt(s);head(s);book(s);
  s.limb([[0,1.52,-.012],[0,1.60,-.010]],[.046,.046],{around:12,steps:1,stuff:THROAT,bind:handOver(['chest','neck'],[1.56],.03)});
  for(const [k,d] of [['L',1],['R',-1]] as const){sleeve(s,k,d,ELBOW,WRIST);hand(s,k,d);leg(s,k,d,STANCE,KNEE,ANKLE);}
 },
 joints(r){
  for(const [k,d] of [['L',1],['R',-1]] as const){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[POLE[0]*d,POLE[1],POLE[2]]);r.spring(['tail'+k+'b'],[d*.09,.52,-.150],{stiff:11,keep:.84,gravity:8,limit:.7});}
 },
 feet:[{x:-APART,z:HOME,phase:0},{x:APART,z:HOME,phase:.5}],walk:{...PACE,duty:v=>PACE.duty(v)*mix(1,.36,smooth(3.2,6,v))},
 pose,
};

/** Turning on the spot takes five small steps, begun by the right foot; the body turns evenly over them. */
const STEPS:Record<'L'|'R',readonly (readonly [number,number,number])[]>={R:[[0,.24,.30],[.38,.62,.42],[.76,1,.28]],L:[[.19,.43,.55],[.57,.81,.45]]};
type Sole={at:THREE.Vector3;hold:THREE.Quaternion;knee:THREE.Vector3;pitch:number;bear:number};
const soles:Record<'L'|'R',Sole>={L:{at:V(0,0,0),hold:new THREE.Quaternion(),knee:V(0,0,1),pitch:0,bear:1},R:{at:V(0,0,0),hold:new THREE.Quaternion(),knee:V(0,0,1),pitch:0,bear:1}},SIDES=[['L',1],['R',-1]] as const;
/** Where the ankles belong. He sets the heel down first and rolls over it: at an even walk everybody looks at the feet of a
 * man whose head does not move. Struck, he stands with his heels together, as one does for a bow. */
function step(f:Frame,away:number,turned:number){
 const g=f.stride,slow=1-smooth(2.9,3.6,g.speed),struck=f.read==='stunned';
 // He stands ready with the weight on both feet. In the first picture of a walk the right foot leaves and the left one follows
 // when the step is only half as long: he starts at full pace, and a foot that waited its turn would be left behind.
 // Speed is smoothed, so its first value tells the pace he sets out at; at paces he never walks the first foot stands longer.
 if(!g.moving)g.phase=READY;else if(g.phase>READY&&g.phase<READY+1.6*g.dt&&g.moving<.7)g.phase+=mix(.16,-.36,smooth(3,6,g.speed/(1-Math.exp(-14*g.dt))));
 // Once his heels are together the old stride is forgotten: he goes on from where he is seen to stand.
 if(struck&&f.stun>.9&&g.feet.some(x=>Math.abs(x.z-HOME)>.01))g.sample({brain:{mode:'stunned'}},NaN);
 for(const [k,side] of SIDES){
  const foot=g.feet[k==='L'?1:0],s=soles[k],still=struck?1-f.stun:1,heel=foot.pitch<.01?.32*slow*g.moving*smooth(.10,.36,foot.z):0,p=s.pitch=(foot.pitch-heel)*still,back=p>0?TOE:-.052;let x=mix(side*APART,foot.x,still),z=mix(HOME,foot.z,still),y=foot.y*still,yaw=side*.09;
  // Beyond the longest step the shin folds under him: nothing of him may trail through the wall of a corridor.
  const far=Math.hypot(x,z),most=mix(.35,z>0?.355:.51,slow),give=z>0?.02:mix(.12,.03,slow);let fold=1;if(far>most)fold=mix(1,(most+give*(1-Math.exp((most-far)/give)))/far,foot.load?Math.max(smooth(.01,.25,foot.pitch),smooth(mix(.555,.525,slow),mix(.64,.62,slow),far)):1);
  // A shoe still flat on the floor is drawn after him so little from one picture to the next that nobody sees it slide.
  if(foot.load)fold=Math.min(fold,1-(1-slow)*.022*clamp((far-.37)/.17)/far);x*=fold;z*=fold;
  if(away){let a=Math.PI,up=0;for(const [from,to,share] of STEPS[k]){const t=clamp((turned-from)/(to-from));a-=Math.PI*share*smooth(0,1,t);up+=Math.sin(t*Math.PI);}yaw+=a;y+=.022*up;const c=Math.cos(a),n=Math.sin(a);[x,z]=[x*c+z*n,z*c-x*n];}
  // How far the ankle moves along the foot when that pivots about the ball or about the heel.
  const along=back-back*Math.cos(p)+ANKLE*Math.sin(p);s.at.set(x+Math.sin(yaw)*along,y+ANKLE*Math.cos(p)+back*Math.sin(p),z+Math.cos(yaw)*along);s.bear=mix(1,foot.bear,still);
  s.knee.set(side*.10*Math.cos(away)+Math.sin(away),0,Math.cos(away));s.hold.setFromEuler(e.set(p,yaw,0,'YXZ'));
 }
}
/** When each of them last stood waiting where the corridor ends. */
const waited=new WeakMap<Rig,number>();
/** The pelvis gives way by as much as the longer leg needs; the trunk takes that up again before it reaches the shoulders. */
function pelvis(f:Frame,away:number,bow:number){
 // Turning round he already sinks to the height at which he walks, so his head does not dip when he sets off.
 if(f.arrive>0)waited.set(f.rig,f.t);
 const r=f.rig,h=r.bone('hips'),move=Math.max(f.stride.moving,f.arrive>0?1-smooth(.05,.65,f.arrive):1-smooth(0,.5,f.t-(waited.get(r)??-9))),span=r.span('legL')*.997,twist=.05*f.stride.wave(1,.25),z=mix(-.040,-.008,move)-.150*bow,c=Math.cos(away),n=Math.sin(away);let y=r.joint('thighL').y-.016*move;
 for(const [k,side] of SIDES){const s=soles[k],dx=s.at.x-(side*STANCE*c+z*n),dz=s.at.z-(z*c-side*STANCE*n)+.03*Math.sin(.40*bow),most=s.at.y+Math.sqrt(Math.max(.05,span*span-dx*dx-dz*dz));if(most<y)y+=(most-y)*s.bear;}
 h.position.set(z*n,y+.03,z*c);h.rotation.set(.030*f.ring+.40*bow,away+twist,0,'YXZ');
 const rise=(r.joint('thighL').y-.048*move-y)*(1-bow);for(const [name,share] of [['spine',.4],['chest',.35],['neck',.25]] as const)r.bone(name).position.y+=rise*share;
 return twist;
}
function pose(f:Frame){
 const {rig:r}=f,b=(n:string)=>r.bone(n).rotation,bow=f.stun,asleep=f.sleep,over=f.read==='giveup'?smooth(0,.35,f.since):0,down=Math.max(bow,asleep,over),shut=Math.max(bow,asleep);
 // From four seconds before he begins he stands where the corridor ends, with his back to you.
 const here=f.arrive>0,turned=here?clamp(1-f.arrive/1.5):1-asleep,away=Math.PI*(1-smooth(0,1,turned));
 if(here)f.presence=smooth(0,.4,4-f.arrive);
 const near=smooth(0,1,f.near*(1-shut)),ring=f.ring,low=f.quarry?clamp((1.6-f.quarry.y)/.6):0;
 step(f,away,turned);const twist=pelvis(f,away,bow);
 b('spine').set(-.015+.020*ring+.20*bow+(.03+.05*low)*near,-twist,0);b('chest').set(-.015+.18*bow+(.03+.06*low)*near,0,0);
 // The face: up means he has you, down means he is out. With his back to you, and when he gives you up, he reads the register.
 const reading=here?smooth(.9,1.6,f.arrive):.6*over,apart=here?smooth(.25,.95,f.arrive):0,see=f.quarry?Math.max(f.chase,f.alert)*(1-down)*(here?smooth(.2,.6,turned):1):0,face=lookFor(f,away),yaw=clamp(face.yaw,-1.05,1.05)*see+(f.read==='look'?f.lead:0),pitch=clamp(face.pitch,-.35,.45)*see;
 b('neck').set(.35*pitch+.12*down+.16*reading,.40*yaw,0);b('head').set(.65*pitch+.20*down+.20*reading,.60*yaw,.02);
 for(const [k,d] of SIDES)b('eye'+k).set(clamp(face.pitch-pitch,-.22,.30)*see+.10*down,clamp(face.yaw-yaw,-.45,.45)*see-d*.02,0);
 // The register: tilted to himself while he walks; in the last metre he rolls it over and holds it out to you.
 const book=r.bone('book');v.set(0,mix(1.205,1.425-.29*low,near),mix(.290-.022*apart,.455-.050*low,near)+.02*Math.sin(near*Math.PI)).lerp(SHUT_AT,shut);q.setFromEuler(e.set(mix(-.42,1.02-.22*low,near),0,0,'XYZ')).slerp(SHUT,shut);
 book.position.copy(v).sub(r.joint('chest'));book.quaternion.copy(q);
 // Shutting it, the boards move apart by the thickness of the leaves between them.
 const open=mix(.13,Math.PI/2+.028,shut);for(const [k,d] of SIDES){b('book'+k).z=d*open;r.bone('book'+k).position.x+=d*.0155*shut;}
 b('leaf').z=mix(open,open+.35+.22*Math.sin(f.t*17)+.10*Math.sin(f.t*31),ring*(1-shut));r.bone('leaf').position.x+=.004*shut;
 r.solve();
 for(const [k,d] of SIDES){
  // The wrist belongs to the board it carries. When the book rolls over, each hand turns round the place it pinches and gives way to the edge.
  const board=q.setFromRotationMatrix(m.extractRotation(r.frames[r.names.indexOf('book'+k)])),hold=board.clone().multiply(p.setFromAxisAngle(Y,-d*1.20*near)),goal=v.set(d*(WRIST[0]-.140),WRIST[1]-BOOK[1],WRIST[2]-BOOK[2]-.030).applyQuaternion(hold);
  goal.add(r.at('book'+k,w,[d*.140,BOOK[1],BOOK[2]+.030])).add(w.set(d*.040*near,0,.034*near).applyQuaternion(board));
  if(shut>0){r.at('chest',w,OVER_AT[k].toArray() as unknown as Vec);goal.lerp(w,shut);hold.slerp(p.setFromRotationMatrix(m.extractRotation(r.frames[r.names.indexOf('chest')])).multiply(OVER[k]),shut);}
  // While he waits his elbows are at his sides: from behind he is a coat and nothing else. They come out as he turns.
  pole.set(d*mix(POLE[0],-.050,apart),POLE[1],POLE[2]).applyAxisAngle(Y,away);r.reach('arm'+k,goal,pole,hold);
  const s=soles[k];r.reach('leg'+k,s.at,s.knee,s.hold);b('toe'+k).x=-Math.max(0,s.pitch)*.9;
  // Cloth lies on the leg that goes back; the free half of the tail swings from there by its own weight.
  const hip=r.at('thigh'+k,v),knee=r.at('shin'+k,w),behind=Math.cos(away)*(hip.z-knee.z)+Math.sin(away)*(hip.x-knee.x);b('tail'+k).x=Math.max(0,Math.atan2(behind,hip.y-knee.y))*.96+.10*ring+.02-.34*bow;
 }
 r.solve();
}
const at=new THREE.Vector3();
/** Bearing and pitch of the visitor's eyes seen from his, against the way his body stands. */
function lookFor(f:Frame,away:number){if(!f.quarry)return {yaw:0,pitch:0};at.copy(f.quarry);at.y-=f.rig.joint('head').y+.09;return {yaw:wrap(Math.atan2(at.x,at.z)-away),pitch:-Math.atan2(at.y,Math.max(.35,Math.hypot(at.x,at.z)))};}

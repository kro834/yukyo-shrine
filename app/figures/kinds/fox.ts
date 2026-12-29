import * as THREE from 'three';
import {bipedBones,bipedLimbs} from '../biped.ts';
import type {Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {mix,smooth,type Sculpt,type Vec} from '../sculpt.ts';
import {HEM_TIPS,OVAL,hand,handBones,hemNames,hood,jacket,jacketBones,legs,sleeve,toeBones} from './_fox-body.ts';
import {foxMask} from './_fox-mask.ts';

/** 狐面の影: a stagehand in black, whom everybody has agreed not to see, waits for the dancer he is to hand the fox mask to.
 * The mask is the code: on the back of the head he sleeps, beside the head he is awake, over the face he is out. */
const HANDS=['L','R'] as const,ORBIT=.150,BESIDE=75*Math.PI/180,BACK=Math.PI,TOE=.12,ANKLE=.06,/** The ball of the foot lies this far ahead of the ankle while he stands on his toes. */BALL=.0743,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
type Key='L'|'R';
/** What one of them remembers between two pictures: which foot was in the air when he stopped, how far his head has come. Each foot keeps
 * how far from its footfall it was set down and how high its heel is, because neither may change while it carries him. */
type Memory={t:number;orbit:number;cock:number;yaw:number;extra:number;flick:number;held:number;dip:number;go:number;trail:number;window:number;/** 1 while he goes by touch, and which hand he feels with: he may see you in the middle of it. */feel:number;feeler:number;/** Where he last knew your eyes: how far aside, how much lower than his own. */aside:number;below:number;poise:number;near:number;raise:number;bow:number;/** 1 when he has come to rest on both toes. */tall:number;/** 1 when he hunts and cannot run. */coil:number;shown:number;/** How much of the turn of his hips he is allowed, and how high they may be: both change at a walking pace, whatever the feet do. */twist:number;high:number;air:Key;foot:Record<Key,{x:number;y:number;z:number;turn:number;tip:number;/** Where its stride had it one picture ago and how it was pitched, if it stood. */stood:THREE.Vector4|null;/** The same, whether it stood or swung. */was:THREE.Vector2|null}>;landed:[boolean,boolean];steps:number;skip:number;/** Struck down he is not posed, but he has not been away. */down:boolean};
/** Where the two feet are in this picture: the ground under the ball, and the lift of the heel. */
const set={L:{x:0,y:0,z:0,p:0,/** 1 while he kneels on it. */under:0},R:{x:0,y:0,z:0,p:0,under:0}};
const memories=new WeakMap<Rig,Memory>(),/** The cloth of each one, beside a copy of how it was tuned. */cloths=new WeakMap<Rig,(readonly [SpringTuning,Readonly<SpringTuning>,/** How far it may drop when he is struck: the sash to the floor, the skirt no farther than his seat, the cloth at his nape on to his neck. */number,/** And how hard: he is still after a fifth of a second. */number])[]>();
const recall=(f:Frame):Memory=>{let m=memories.get(f.rig);if(!m||f.t<m.t||f.t-m.t>.35&&!m.down){m={t:f.t,orbit:-f.side*BESIDE,cock:0,yaw:0,extra:0,flick:9,held:0,dip:0,go:f.read==='chase'||f.read==='trace'?1:0,trail:f.read==='chase'||f.read==='trace'?1:0,window:0,feel:0,feeler:1,aside:0,below:0,poise:0,near:0,raise:0,bow:f.read==='giveup'?1:0,tall:f.read==='look'?1:0,coil:0,shown:0,twist:mix(.35,1,f.stride.moving),high:.905,air:'R',foot:{L:{x:0,y:0,z:0,turn:0,tip:.52,stood:null,was:null},R:{x:0,y:0,z:0,turn:0,tip:.52,stood:null,was:null}},landed:[true,true],steps:0,skip:-1,down:false};memories.set(f.rig,m);}m.t=f.t;m.down=f.read==='stunned';return m;};
/** Walks a remembered number towards its goal at a constant rate. */
const toward=(from:number,to:number,most:number)=>Math.abs(to-from)<=most?to:from+Math.sign(to-from)*most;
/** A hand's direction: along the fingers, and which way its back looks. */
const X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),POLE=new THREE.Vector3(),V=new THREE.Vector3(),HOLD=new THREE.Quaternion();
const grip=(d:number,along:Vec,back:Vec,out:THREE.Quaternion)=>{Y.set(...along).normalize().negate();X.set(...back).multiplyScalar(d);X.addScaledVector(Y,-X.dot(Y)).normalize();Z.crossVectors(X,Y);return out.setFromRotationMatrix(M.makeBasis(X,Y,Z));};
/** Spread of the upper and the lower pair of fingers, how far both are closed at the knuckle and beyond, the thumb, and how far the two pairs arch back towards each other. */
type Fingers=readonly [number,number,number,number,number,number?];
class Arm{
 at=new THREE.Vector3();pole=new THREE.Vector3();hold=new THREE.Quaternion();fingers=[0,0,0,0,0,0];/** 1 while the hand only follows its forearm. */loose=0;
 set(d:number,at:Vec,pole:Vec,along:Vec,back:Vec,fingers:Fingers){this.at.set(...at);this.pole.set(...pole);grip(d,along,back,this.hold);this.loose=0;for(let i=0;i<6;i++)this.fingers[i]=fingers[i]??0;}
 /** Lays one gesture over what was there. Given a `fall`, the two are far apart: on its way the hand hangs from the forearm and drops by
  * that much past the hip, as a weight would, because from fingers down to fingers up there is no shortest turn. */
 over(w:number,d:number,at:Vec,pole:Vec,along:Vec,back:Vec,fingers:Fingers,fall?:number){
  if(w<=0)return;this.at.lerp(P.set(...at),w);this.pole.lerp(P.set(...pole),w);this.loose*=1-w;for(let i=0;i<6;i++)this.fingers[i]=mix(this.fingers[i],fingers[i]??0,w);
  if(fall===undefined){this.hold.slerp(grip(d,along,back,Q),w);return;}
  this.at.y-=fall*Math.sin(Math.PI*w);/* The elbows drop on the way, or he would stand there for a moment with folded arms. */this.pole.y-=1.5*Math.sin(Math.PI*w);this.loose=Math.max(this.loose,smooth(0,.45,w)*smooth(1,.55,w));if(w>=.5)grip(d,along,back,this.hold);
 }
}
/** No forearm of flesh turns farther than this against its hand. What is too much the hand gives back, the more the farther it is:
 * so nothing leaps when a gesture passes the half turn, where left and right are the same. */
const TWIST=1.2,ease=(r:Rig,k:Key,loose:number)=>{
 const q=r.bone('hand'+k).quaternion,axis=V.copy(r.joint('hand'+k)).sub(r.joint('fore'+k)).normalize(),turn=2*Math.atan2(q.x*axis.x+q.y*axis.y+q.z*axis.z,q.w),now=Math.atan2(Math.sin(turn),Math.cos(turn)),much=Math.abs(now);
 if(much>TWIST)q.premultiply(Q2.setFromAxisAngle(axis,Math.sign(now)*TWIST*(Math.PI-much)/(Math.PI-TWIST)-now));
 q.slerp(HOLD.identity(),loose);
};
const arm=new Arm();

export const fox:Design={
 variants:2,
 *build(s:Sculpt,variant){
  const d=variant%2?-1:1;
  bipedBones(s,{hips:.91,spine:1.03,chest:1.19,neck:1.475,head:1.545,shoulder:[.170,1.38,0],elbow:[.187,1.10,-.009],wrist:[.190,.848,.019],stance:.062,knee:.46,ankle:ANKLE,kneeZ:.008});
  toeBones(s);for(const k of HANDS)handBones(s,k);s.bone('mask','head',[0,1.66,ORBIT]);jacketBones(s,d);
  yield;legs(s);yield;jacket(s,d);yield;hood(s);for(const k of HANDS){sleeve(s,k,variant%2===1&&k==='L');hand(s,k);}
  yield;foxMask(s,{bone:'mask',at:[0,1.66,ORBIT],broken:d as 1|-1,cracked:variant%2===1,seed:variant*7+3});
 },
 joints(r){
  const list:(readonly [SpringTuning,Readonly<SpringTuning>,number,number])[]=[],tune=(t:SpringTuning,drop:number,weight=40)=>{list.push([t,{...t},drop,weight]);return t;},d=Math.sign(r.joint('sash0').x);cloths.set(r,list);
  bipedLimbs(r);hemNames.forEach((n,i)=>r.spring([n],HEM_TIPS[i],tune({stiff:14,keep:.86,gravity:7,limit:1,legs:.075,floor:.03},.45)));
  r.spring(['sash0','sash1','sash2'],[d*.168,.530,.026],tune({stiff:5,keep:.92,gravity:7,limit:.62,clear:.12,floor:.054},1.7));r.spring(['flap'],[0,1.390,-.150],tune({stiff:16,keep:.84,gravity:5,limit:.7},.95,230));
 },
 feet:[{x:-.02,z:-.025,phase:0},{x:.02,z:-.025,phase:.40}],walk:{...gait(1.12,.139,.42,.12,{plant:.40}),reach:.375},
 pose(f){
  const r=f.rig,w=f.stride,dt=f.dt,b=(n:string)=>r.bone(n),side=f.side,m=recall(f),q=f.quarry;
  // ---- where he is between his states
  const hunts=f.read==='chase'||f.read==='trace',poised=f.read==='suspect'||f.read==='startle',out=f.read==='stunned';
  // Struck, he sinks back on his heels before he folds; getting up, he has his feet under him before he unfolds.
  const struck=out?clamp(-Math.log(Math.max(1e-6,1-f.stun))/26/.172):smooth(.05,.95,f.stun),sink=smooth(0,.70,struck),bend=smooth(.10,1,struck),kneel=smooth(.10,.85,f.sleep),down=Math.max(kneel,struck);
  m.go=toward(m.go,hunts?1:0,dt/.14);if(!out){m.trail=toward(m.trail,hunts?1:0,dt/.26);m.near=toward(m.near,hunts?f.near:0,dt/.20);}m.bow=toward(m.bow,f.read==='giveup'?1:0,dt/.45);m.tall=toward(m.tall,f.read==='look'?1:0,dt/.22);m.coil=toward(m.coil,hunts?1-clamp(w.speed/3):0,dt/.24);m.dip=f.dip>=0?smooth(0,.10,f.dip):Math.max(0,m.dip-dt/.13);
  // The hands rise only out of a suspicion. After a chase `open` sinks slowly, and that must not call them up again.
  if(m.shown<.03){m.feel=f.felt?1:0;m.feeler=q&&q.x<0?-1:1;}else m.feel=toward(m.feel,f.felt||!poised?m.feel:0,dt/.24);
  m.shown=poised?f.open:m.trail===1?0:Math.min(m.shown,f.open);
  const go=smooth(0,1,m.go),fast=clamp(w.speed/5.5),/** The arms leave the window only by way of the run's own gesture, which is laid over it. */raised=smooth(0,.92,m.shown)*(1-down),open=raised*(1-go),search=f.search*(f.read==='search'?1:.6)*(1-go)*(1-open)*(1-down),near=smooth(0,1,m.near),dip=m.dip*(1-down),sorry=smooth(0,1,m.bow)*(1-down),look=f.read==='look'?1:0;
  const far=q?Math.hypot(q.x,q.z):9;m.window=toward(m.window,poised&&far<8.4?1:poised?0:m.window,dt/.24);const window=raised*smooth(0,1,m.window)*(1-smooth(0,1,m.feel)),/* He feels for it at once, not only when he is sure. */felt=smooth(0,.36,m.shown)*smooth(0,1,m.feel)*(1-down);
  // ---- feet: which one stays in the air
  const now=HANDS.map(k=>w.feet[k==='R'?0:1]),aloft=(k:Key)=>k===m.air?m.raise:0;
  if(!poised&&m.raise<.02){const [l,rr]=now;m.air=l.load===rr.load?(l.z<=rr.z?'L':'R'):l.load?'R':'L';}
  const lifted=w.feet[m.air==='R'?0:1];m.poise=toward(m.poise,poised?1:0,poised?dt/.17:1);const settled=smooth(0,1,m.poise);
  // The raised foot comes down only when its next step takes it, so that the run begins off the standing leg.
  m.raise=toward(m.raise,poised||m.raise>0&&hunts&&lifted.load===1&&f.since<.5?1:0,dt/(poised?.17:.11));
  // Struck down he sits on both feet, wherever the run had left them, and gets up from there.
  if(f.stun>.97&&out)w.gather();
  // Every ninth footfall is a skip.
  w.feet.forEach((foot,i)=>{const on=foot.load===1;if(!on&&m.landed[i]){m.steps++;m.skip=m.steps%9===0&&f.read==='patrol'?i:m.skip===i?-1:m.skip;}m.landed[i]=on;});
  const skip=m.skip>=0?w.feet[m.skip].y/.12*f.idle*(1-go):0;
  // When he stands still, his cloth stops with him; when he is struck down, it drops.
  const held=poised||f.read==='sleep'||f.read==='giveup';for(const [t,rest,drop,weight] of cloths.get(r)!){const fallen=f.stun>.02;t.stiff=out?3:held?Math.max(/* Asleep, the sash reaches the floor and would creep there for a second. */f.read==='sleep'?35:20,rest.stiff):rest.stiff;t.keep=held||fallen?.62:rest.keep;t.gravity=fallen?weight:rest.gravity;t.limit=fallen?drop:rest.limit;}
  const heel=mix(mix(mix(.52,.30,go),.40,search),.62,look);
  for(const k of HANDS){
   const d=k==='L'?1:-1,i=k==='R'?0:1,foot=w.feet[i],low=foot.under??0,own=m.foot[k],to=set[k],stands=k!==m.air,free=stands?1-settled:1,up=smooth(0,1,aloft(k)),
    // From his sleep he puts one foot down and then the other; after a blow he snatches both from the floor and under him.
    under=to.under=Math.max(k==='L'?smooth(.50,.88,f.sleep):smooth(.12,.50,f.sleep),out?struck:smooth(.55,.95,f.stun)),leap=out?0:Math.sin(Math.PI*under);if(leap>.01&&f.stun>.02)foot.load=0;
   own.tip=toward(own.tip,poised&&stands?.62:heel,dt*(foot.load?3.5:12));
   // A step that begins late begins in mid-swing. He takes that back and makes it good on the way, or the foot would leap out of its place.
   if(own.stood&&!foot.load){own.x+=own.stood.x-foot.x;own.y+=own.stood.y-(foot.y-low);own.z+=own.stood.z-foot.z;own.turn+=own.stood.w-foot.pitch;}
   // When he stops dead, the goal of a swing falls back by the whole length of the stride. The foot follows only as fast as a leg can.
   else if(own.was&&!foot.load){const x=foot.x-own.was.x,z=foot.z-own.was.y,step=Math.hypot(x,z),much=Math.max(0,step-.006-14*dt)/Math.max(1e-4,step);own.x-=x*much;own.z-=z*much;}
   own.was=(own.was??new THREE.Vector2()).set(foot.x,foot.z);
   own.stood=foot.load?(own.stood??new THREE.Vector4()).set(foot.x,foot.y-low,foot.z,foot.pitch):null;
   if(poised&&stands){own.x=(-d*.012-foot.x)*settled;own.z=(-.040-foot.z)*settled;/* What is left of a late step is forgotten here, unseen, and does not come back with the run. */own.y*=1-settled;own.turn*=1-settled;}else if(!foot.load||!hunts&&!w.moving&&f.since>.3){const k2=Math.exp(-dt*24);own.x*=k2;own.y*=k2;own.z*=k2;own.turn*=k2;}
   to.x=foot.x+own.x;to.z=foot.z+own.z;to.y=low+Math.max(0,foot.y-low+own.y)*free*(m.skip===i?mix(1,1.83,f.idle):1)+(stands&&poised?.028*Math.sin(Math.PI*m.poise):0);to.p=Math.max(0,own.tip+(foot.pitch+own.turn)*free);
   // Left behind, a free foot folds up under him instead of trailing off, and in front it is the knee that rises, not the foot that flies ahead.
   const wide=Math.hypot(to.x,to.z),back=smooth(.12,-.12,to.z),over=Math.max(foot.load?0:wide-.555,Math.max(0,wide-mix(.30,.31,back))*Math.min(1,mix(3.4,2.2,back)*(1-foot.bear))),pull=1-.9*over/Math.max(.1,wide);to.x*=pull;to.z*=pull;to.y+=over*mix(.35,.55,back);to.p+=over*mix(-.8,1.6,back);
   to.x=mix(mix(to.x,d*.030,up),mix(d*.042,d*.070,struck),under);to.y=mix(mix(to.y,.205+.07*open,up),.050,under)+.075*leap;to.z=mix(mix(to.z,-.075,up),mix(-.338,-.47,struck)-BALL,under);to.p=mix(mix(to.p,1.02,up),2.76,under);
  }
  // ---- pelvis and trunk. The pelvis rises as far as the loaded legs let it, and they stand on the ball of the foot.
  const span=r.span('legL')*.992;let high=mix(.905,.925,m.poise)+.045*skip+.010*w.wave(2,.12);
  for(const k of HANDS){const to=set[k],bear=mix(w.feet[k==='R'?0:1].bear,k===m.air?1-m.raise:1,settled)*(k===m.air?1-m.raise:1);if(!bear)continue;const z=to.z+BALL-TOE*Math.cos(to.p)+ANKLE*Math.sin(to.p),x=Math.abs(to.x)+.045,most=to.y+TOE*Math.sin(to.p)+ANKLE*Math.cos(to.p)+.03+Math.sqrt(Math.max(.05,span*span-z*z-x*x));if(most<high)high+=(most-high)*bear;}
  // They sink at once, because a leg is only so long, but they rise like a body.
  high=m.high=Math.min(high,m.high+dt*1.3);m.twist=toward(m.twist,mix(.35,1,poised?1:w.moving),dt*3.8);
  const h=b('hips'),ahead=.52*side*(1-go)*(1-.92*open)*(1-down)*(1-.6*search)*(1-sorry)*(1-look)*m.twist;
  h.position.set(.012*(1-go)*w.wave(1,.02)+(m.air==='R'?.018:-.018)*m.poise-side*.075*dip,high-.030*go*fast-/* Held up in the chase he crouches to leap; who only looks round stands tall. */.12*smooth(0,1,m.coil)*(1-dip)*(1-near)-.05*search-.20*dip-.03*sorry,.015-.025*go*fast);
  h.position.y=mix(mix(h.position.y,.285,kneel),.300,sink);h.position.z=mix(mix(h.position.z,-.200,kneel),-.310,sink);h.position.x*=1-down;
  const lean=.49*go*mix(.45,1,fast)*(1-.55*dip)*(1-.35*near)+.70*search;
  h.rotation.set(mix(mix(lean*.52,0,kneel),.88,bend),mix(.10*go*w.wave(1,.25)+ahead,0,down),mix(side*.26*dip-.016*(1-go)*w.wave(1,.02),0,down));
  b('spine').rotation.set(mix(mix(lean*.26-.03*open,.02,kneel),.56,bend),-ahead*.22-side*.18*dip,side*.12*dip);
  b('chest').rotation.set(mix(mix(lean*.22-.05*open+.10*sorry,.03,kneel),.44,bend),-ahead*.18-.10*go*w.wave(1,.25)-side*.20*dip,side*.10*dip);
  // ---- head: it stays where it looks, whatever the trunk does
  const knows=q&&!f.lost&&!f.felt&&(poised||f.read==='chase')?(poised?smooth(0,.35,f.open):1):0,bearing=q?Math.atan2(q.x,q.z):0;
  m.flick+=dt;if(look){if(m.flick>=.42){m.flick=0;m.held=f.lead;}}else m.flick=9;
  const beat=(f.t+f.own*7)/.9,turnOf=(n:number)=>(Math.floor(n)%2?1:-1)*.52,sweep=mix(turnOf(beat-1),turnOf(beat),smooth(0,.133,beat-Math.floor(beat)));
  const goal=look?m.held:knows?bearing*knows+f.lead*(1-knows):f.lead+sweep*search;
  m.yaw=toward(m.yaw,clamp(goal,-1.31,1.31)*(1-down),dt*(look?8:search>.3?6:13));
  m.extra=toward(m.extra,knows&&f.read==='chase'?clamp(bearing-m.yaw,side>0?-.785:-.14,side>0?.14:.785):0,dt*9);
  m.cock=toward(m.cock,f.felt||down>.1?0:side*(f.open>=.9?-.35:.35*smooth(0,.55,f.open))*(poised?1:0),dt*7);
  const rise=q&&knows?Math.atan2(q.y-1.64,Math.max(.7,far)):0;
  const pitch=mix(mix(-rise*.8*knows+.03*(1-open)+.30*search+1.02*sorry+.05*go,.05,kneel),2.55,bend),roll=(m.cock+.022*Math.sin(f.t*.9+f.own*9)*f.idle*(1-go))*(1-down)-side*.10*dip;
  r.solve();
  // The rest of the way from the chest is shared by neck and head.
  Q.setFromRotationMatrix(r.frames[r.names.indexOf('chest')]).invert().multiply(Q2.setFromEuler(E.set(pitch,m.yaw,roll,'YXZ')));HOLD.identity().slerp(Q,.42);b('neck').quaternion.copy(HOLD);b('head').quaternion.copy(HOLD.invert()).multiply(Q);
  // ---- the mask on its cord
  const wake=mix(mix(BACK,2.0,smooth(1,.74,f.sleep)),BESIDE,smooth(.30,.05,f.sleep));
  m.orbit=f.sleep>.002?-side*wake:toward(m.orbit,struck>.12||out?0:-side*BESIDE,dt*21.8);
  const turned=Math.abs(m.orbit),mask=b('mask'),beside=smooth(.2,1.1,turned),facing=f.sleep>.002?-side*mix(turned,0,smooth(.30,.05,f.sleep)):0;
  mask.position.set(Math.sin(m.orbit)*ORBIT,mask.position.y+.004*beside+.030*open*beside-.010*bend,/* Struck, he presses his face into it, so that the hood covers its sides: while he is down nothing white may show. */Math.cos(m.orbit)*ORBIT+.011*beside*(turned<1.6?1:0)+.030*open-.128*bend);
  mask.rotation.set(/* the ears lie back into the hood */-.06*bend+.10*sorry+.03*f.idle*w.wave(2,.3)*(1-go),facing+(m.extra+side*.07)*beside*(turned<1.6?1:0),(.030*Math.sin(f.t*1.3+f.own*5)*f.idle-side*.05)*beside*(turned<1.6?1:0));
  r.solve();
  // ---- arms
  if(q){m.aside=clamp(q.x,-.3,.3)*.25;m.below=clamp((1.6-q.y)/.6);}
  const oval=r.at('head',new THREE.Vector3(),[0,OVAL.y,OVAL.z]),bare=side>0?'L':'R';
  for(const k of HANDS){
   const d=k==='L'?1:-1,sh=r.at('arm'+k,V),swing=.055*w.wave(1,d>0?.5:0)*f.idle*(1-go);
   arm.set(d,[sh.x+d*.022,sh.y-.526+.010*sorry,sh.z+swing-.012],[d*.35,0,-1],[d*.03,-1,.05+swing],[d,0,-.10],[.02,-.03,.10,.16,0]);
   // On both toes he keeps his balance with his arms, a hand's breadth off the body.
   arm.over(smooth(0,1,m.tall)*(1-down),d,[sh.x+d*.085,sh.y-.500,sh.z-.02],[d*.5,0,-1],[d*.16,-1,.04],[d,.1,-.1],[-.06,.06,.06,.10,-.1]);
   if(m.feeler===d)arm.over(felt,d,[d*.225,1.02,.345],[d*.35,-1,-.5],[d*.30,-.10,.95],[0,1,0],[-.26,.26,-.10,.02,-.3]);
   arm.over(raised*(1-smooth(0,1,m.feel)),d,[d*.205,1.575,.150],[d,-.12,.20],[-d*.18,.92,-.34],[d*.85,.1,.45],[-.08,.08,.22,.28,-.1],0);
   arm.over(window,d,[mix(0,oval.x,.8)+d*.150,oval.y-.015,oval.z+.105+d*.007],[d,-.30,.25],[-d,.10,.02],[0,.04,-1],[-.88,.84,.04,.06,-.30,.62]);
   arm.over(smooth(0,1,m.trail),d,[sh.x+d*.13,sh.y-.37,sh.z-.33],[d,.10,-.6],[d*.12,-.50,-.84],[d*.75,.62,-.1],[-.05,.07,.16,.24,0],.16);
   if(k!==bare)arm.over(dip,d,[d*.115,.80,-.235],[d,0,-.5],[-d*.55,-.75,-.30],[0,.2,-1],[0,0,.20,.30,0]);
   if(k===bare)arm.over(dip,d,[d*.400,1.17,.05],[0,-.4,-1],[d,.02,.10],[0,-1,.1],[-.10,.10,.10,.10,-.2],0);
   const wide=mix(.095,.035,near);arm.over(near*go,d,[clamp(oval.x+m.aside,-.12,.12)+d*(wide+.094),mix(1.56,1.32,m.below),.415+d*.006],[d,-.35,0],[-d,.12,.10],[0,.05,-1],[-.88,.84,.04,.08,-.30,.62],.20);
   arm.over(kneel,d,[d*.105,.250,.045],[d*.34,-.1,-1],[-d*.28,-.42,.86],[d*.18,1,.38],[.02,-.02,.10,.16,0]);
   arm.over(struck,d,[d*.135,.050,.390],[d*.45,.4,-1],[-d*.35,-.05,1],[0,1,.05],[-.05,.05,-.06,.02,-.25]);
   // Fingers that point at the floor need room above it.
   arm.at.y=Math.max(arm.at.y,.048+.19*Math.max(0,-V.set(0,-1,0).applyQuaternion(arm.hold).y));
   r.reach('arm'+k,P.copy(arm.at),POLE.copy(arm.pole),HOLD.copy(arm.hold));ease(r,k,arm.loose);
   const [up,low,close,tips,thumb,arch]=arm.fingers,hn='hand'+k;b(hn+'-u').rotation.set(up,0,d*close);b(hn+'-ut').rotation.set(arch,0,d*tips);b(hn+'-w').rotation.set(low,0,d*close*1.25);b(hn+'-wt').rotation.set(-arch,0,d*tips*1.2);b(hn+'-t').rotation.set(thumb,0,d*close*.8);
  }
  // ---- legs: always on the ball of the foot. Seen from the ankle the ball is a fixed point: heel and ankle turn about it.
  for(const k of HANDS){
   const d=k==='L'?1:-1,to=set[k],p=to.p,yaw=/* On his knees the toes come together behind him. */mix(h.rotation.y*.45+d*.05,d*.20,to.under);
   P.set(0,TOE*Math.sin(p)+ANKLE*Math.cos(p),BALL+ANKLE*Math.sin(p)-TOE*Math.cos(p)).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw).add(V.set(to.x,to.y,to.z));
   POLE.set(d*mix(.05,.02,down)+Math.sin(h.rotation.y)*.8,/* When he gets up, a foot passes in front of a hip that is still low; the knee must stay above it. */.55*down,1);r.reach('leg'+k,P,POLE,HOLD.setFromEuler(E.set(p,yaw,0,'YXZ')));
   b('toe'+k).rotation.x=-p*(1-smooth(1.3,2.3,p))*mix(1,.25,aloft(k));
  }
 },
};

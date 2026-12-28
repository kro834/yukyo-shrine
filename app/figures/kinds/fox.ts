import * as THREE from 'three';
import {bipedBones,bipedLimbs} from '../biped.ts';
import type {Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import type {Rig} from '../rig.ts';
import {mix,smooth,type Sculpt,type Vec} from '../sculpt.ts';
import {HEM_TIPS,OVAL,hand,handBones,hemNames,hood,jacket,jacketBones,legs,sleeve,toeBones} from './_fox-body.ts';
import {foxMask} from './_fox-mask.ts';

/** 狐面の影: a stagehand in black, whom everybody has agreed not to see, waits for the dancer he is to hand the fox mask to.
 * The mask is the code: on the back of the head he sleeps, beside the head he is awake, over the face he is out. */
const HANDS=['L','R'] as const,ORBIT=.150,BESIDE=75*Math.PI/180,BACK=Math.PI,TOE=.12,ANKLE=.06,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
type Key='L'|'R';
/** What one of them remembers between two pictures: which foot was in the air when he stopped, how far his head has come. */
type Memory={t:number;orbit:number;cock:number;yaw:number;extra:number;flick:number;held:number;dip:number;go:number;poise:number;near:number;raise:number;bow:number;seen:number;air:Key;/** How far the standing foot is drawn from its footfall. */dx:number;dz:number;landed:[boolean,boolean];steps:number;skip:number};
const memories=new WeakMap<Rig,Memory>();
const recall=(f:Frame,side:number):Memory=>{let m=memories.get(f.rig);if(!m||f.t-m.t>.35||f.t<m.t){m={t:f.t,orbit:-side*BESIDE,cock:0,yaw:0,extra:0,flick:9,held:0,dip:0,go:f.read==='chase'||f.read==='trace'?1:0,poise:0,near:0,raise:0,bow:f.read==='giveup'?1:0,seen:0,air:'R',dx:0,dz:0,landed:[true,true],steps:0,skip:-1};memories.set(f.rig,m);}m.t=f.t;return m;};
/** Walks a remembered number towards its goal at a constant rate. */
const toward=(from:number,to:number,most:number)=>Math.abs(to-from)<=most?to:from+Math.sign(to-from)*most;
/** A hand's direction: along the fingers, and which way its back looks. */
const X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),Q2=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),POLE=new THREE.Vector3(),V=new THREE.Vector3(),HOLD=new THREE.Quaternion();
const grip=(d:number,along:Vec,back:Vec,out:THREE.Quaternion)=>{Y.set(...along).normalize().negate();X.set(...back).multiplyScalar(d);X.addScaledVector(Y,-X.dot(Y)).normalize();Z.crossVectors(X,Y);return out.setFromRotationMatrix(M.makeBasis(X,Y,Z));};
/** Spread of the upper and the lower pair of fingers, how far both are closed at the knuckle and beyond, the thumb. */
type Fingers=readonly [number,number,number,number,number];
class Arm{
 at=new THREE.Vector3();pole=new THREE.Vector3();hold=new THREE.Quaternion();fingers=[0,0,0,0,0];
 set(d:number,at:Vec,pole:Vec,along:Vec,back:Vec,fingers:Fingers){this.at.set(...at);this.pole.set(...pole);grip(d,along,back,this.hold);fingers.forEach((x,i)=>this.fingers[i]=x);}
 /** Lays one gesture over what was there. */
 over(w:number,d:number,at:Vec,pole:Vec,along:Vec,back:Vec,fingers:Fingers){if(w<=0)return;this.at.lerp(P.set(...at),w);this.pole.lerp(P.set(...pole),w);this.hold.slerp(grip(d,along,back,Q),w);fingers.forEach((x,i)=>this.fingers[i]=mix(this.fingers[i],x,w));}
}
const arm=new Arm();

export const fox:Design={
 variants:2,
 build(s:Sculpt,variant){
  const d=variant%2?-1:1;
  bipedBones(s,{hips:.91,spine:1.03,chest:1.19,neck:1.475,head:1.545,shoulder:[.170,1.38,0],elbow:[.187,1.10,-.009],wrist:[.190,.848,.019],stance:.062,knee:.46,ankle:ANKLE,kneeZ:.008});
  toeBones(s);for(const k of HANDS)handBones(s,k);s.bone('mask','head',[0,1.66,ORBIT]);jacketBones(s,d);
  legs(s);jacket(s,d);hood(s);for(const k of HANDS){sleeve(s,k,variant%2===1&&k==='L');hand(s,k);}
  foxMask(s,{bone:'mask',at:[0,1.66,ORBIT],broken:d as 1|-1,cracked:variant%2===1,seed:variant*7+3});
 },
 joints(r){
  bipedLimbs(r);hemNames.forEach((n,i)=>r.spring([n],HEM_TIPS[i],{stiff:14,keep:.86,gravity:7,limit:1,legs:.06}));
  const d=Math.sign(r.joint('sash0').x);r.spring(['sash0','sash1','sash2'],[d*.168,.530,.026],{stiff:5,keep:.92,gravity:7,limit:1.0,clear:.12});r.spring(['flap'],[0,1.390,-.150],{stiff:16,keep:.84,gravity:5,limit:.7});
 },
 feet:[{x:-.02,z:-.09,phase:0},{x:.02,z:-.09,phase:.40}],walk:gait(1.12,.139,.42,.12),
 pose(f){
  const r=f.rig,w=f.stride,e=f.e as Frame['e']&{swings?:number},dt=f.dt,b=(n:string)=>r.bone(n),side=(f as Frame&{side?:number}).side??((e.id+(e.swings??0))%2?-1:1),m=recall(f,side),q=f.quarry;
  // ---- where he is between his states
  const hunts=f.read==='chase'||f.read==='trace',poised=f.read==='suspect'||f.read==='startle',out=f.read==='stunned';
  const struck=out?smooth(0,.165,-Math.log(Math.max(1e-6,1-f.stun))/26):smooth(.05,.95,f.stun),kneel=smooth(.10,.85,f.sleep),down=Math.max(kneel,struck);
  m.go=toward(m.go,hunts?1:0,dt/.14);m.near=toward(m.near,hunts?f.near:0,dt/.12);m.bow=toward(m.bow,f.read==='giveup'?1:0,dt/.45);m.dip=f.dip>=0&&hunts?smooth(0,.10,f.dip):Math.max(0,m.dip-dt/.13);
  const go=smooth(0,1,m.go),fast=clamp(w.speed/5.5),open=smooth(0,.92,f.open)*(1-go)*(1-down),search=f.search*(f.read==='search'?1:.6)*(1-go)*(1-open)*(1-down),near=smooth(0,1,m.near),dip=m.dip*(1-down),sorry=smooth(0,1,m.bow)*(1-down),look=f.read==='look'?1:0;
  const far=q?Math.hypot(q.x,q.z):9,window=open*smooth(9.2,7.6,far)*(f.felt?0:1),felt=f.felt?open:0;
  // ---- feet: which one stays in the air
  const now=HANDS.map(k=>w.feet[k==='R'?0:1]),aloft=(k:Key)=>k===m.air?m.raise:0;
  if(!poised&&m.raise<.02){const [l,rr]=now;m.air=l.load===rr.load?(l.z<=rr.z?'L':'R'):l.load?'R':'L';}
  const lifted=w.feet[m.air==='R'?0:1],planted=w.feet[m.air==='R'?1:0];
  m.poise=toward(m.poise,poised?1:0,poised?dt/.17:1);
  // The raised foot comes down only when its next step takes it, so that the run begins off the standing leg.
  m.raise=toward(m.raise,poised||m.raise>0&&hunts&&lifted.load===1&&f.since<.5?1:0,dt/(poised?.17:.11));
  if(poised){const a=smooth(0,1,m.poise),sx=m.air==='R'?.012:-.012;m.dx=(sx-planted.x)*a;m.dz=(-.075-planted.z)*a;}else if(planted.load===0||!w.moving){m.dx*=Math.exp(-dt*24);m.dz*=Math.exp(-dt*24);}
  // Every ninth footfall is a skip.
  w.feet.forEach((foot,i)=>{const on=foot.load===1;if(!on&&m.landed[i]){m.steps++;m.skip=m.steps%9===0&&f.read==='patrol'?i:m.skip===i?-1:m.skip;}m.landed[i]=on;});
  const skip=m.skip>=0?w.feet[m.skip].y/.12*f.idle*(1-go):0;
  // ---- pelvis and trunk. The pelvis rises as far as the loaded legs let it, and they stand on the ball of the foot.
  const tip=mix(mix(mix(.52,.30,go),.40,search),.62,Math.max(look,m.poise)),span=r.span('legL')*.992;let high=.925;
  for(const foot of w.feet)if(foot.bear){const p=Math.max(0,tip+foot.pitch),most=foot.y+TOE*Math.sin(p)+ANKLE*Math.cos(p)+.03+Math.sqrt(Math.max(.05,span*span-(foot.z+TOE-TOE*Math.cos(p)+ANKLE*Math.sin(p))**2-.002));if(most<high)high+=(most-high)*foot.bear;}
  const h=b('hips'),ahead=.52*side*(1-go)*(1-.92*open)*(1-down)*(1-.6*search)*(1-sorry)*(1-look)*mix(.35,1,Math.max(w.moving,m.poise));
  h.position.set(.012*(1-go)*w.wave(1,.02)+(m.air==='R'?.018:-.018)*m.poise-side*.075*dip,high-.030*go*fast-.05*search+.010*w.wave(2,.12)+.05*skip-.20*dip-.03*sorry,.02*go*fast);
  h.position.y=mix(mix(h.position.y,.355,kneel),.395,struck);h.position.z=mix(mix(h.position.z,-.075,kneel),-.285,struck);h.position.x*=1-down;
  const lean=.49*go*mix(.45,1,fast)*(1-.55*dip)*(1-.35*near)+.70*search;
  h.rotation.set(mix(mix(lean*.52,0,kneel),1.22,struck),mix(.10*go*w.wave(1,.25)+ahead,0,down),mix(side*.26*dip-.016*(1-go)*w.wave(1,.02),0,down));
  b('spine').rotation.set(mix(mix(lean*.26-.03*open,.02,kneel),.34,struck),-ahead*.22-side*.18*dip,side*.12*dip);
  b('chest').rotation.set(mix(mix(lean*.22-.05*open+.10*sorry,.03,kneel),.24,struck),-ahead*.18-.10*go*w.wave(1,.25)-side*.20*dip,side*.10*dip);
  // ---- head: it stays where it looks, whatever the trunk does
  const knows=q&&!f.lost&&!f.felt&&(poised||f.read==='chase')?(poised?smooth(0,.35,f.open):1):0,bearing=q?Math.atan2(q.x,q.z):0;
  m.flick+=dt;if(look){if(m.flick>=.42){m.flick=0;m.held=f.lead;}}else m.flick=9;
  const beat=(f.t+f.own*7)/.9,turnOf=(n:number)=>(Math.floor(n)%2?1:-1)*.52,sweep=mix(turnOf(beat-1),turnOf(beat),smooth(0,.133,beat-Math.floor(beat)));
  const goal=look?m.held:knows?bearing*knows+f.lead*(1-knows):f.lead+sweep*search;
  m.yaw=toward(m.yaw,clamp(goal,-1.31,1.31)*(1-down),dt*(look?8:search>.3?6:13));
  m.extra=toward(m.extra,knows&&f.read==='chase'?clamp(bearing-m.yaw,side>0?-.785:-.14,side>0?.14:.785):0,dt*9);
  m.cock=toward(m.cock,f.felt||down>.1?0:side*(f.open>=.9?-.35:.35*smooth(0,.55,f.open))*(poised?1:0),dt*7);
  const rise=q&&knows?Math.atan2(q.y-1.64,Math.max(.7,far)):0;
  const pitch=mix(mix(-rise*.8*knows+.03*(1-open)+.30*search+1.02*sorry+.05*go,.05,kneel),2.32,struck),roll=(m.cock+.022*Math.sin(f.t*.9+f.own*9)*f.idle*(1-go))*(1-down)-side*.10*dip;
  r.solve();
  // The rest of the way from the chest is shared by neck and head.
  Q.setFromRotationMatrix(r.frames[r.names.indexOf('chest')]).invert().multiply(Q2.setFromEuler(E.set(pitch,m.yaw,roll,'YXZ')));HOLD.identity().slerp(Q,.42);b('neck').quaternion.copy(HOLD);b('head').quaternion.copy(HOLD.invert()).multiply(Q);
  // ---- the mask on its cord
  const wake=mix(mix(BACK,2.0,smooth(1,.74,f.sleep)),BESIDE,smooth(.30,.05,f.sleep));
  m.orbit=f.sleep>.002?-side*wake:toward(m.orbit,struck>.12||out?0:-side*BESIDE,dt*21.8);
  const turned=Math.abs(m.orbit),mask=b('mask'),beside=smooth(.2,1.1,turned),facing=f.sleep>.002?-side*mix(turned,0,smooth(.30,.05,f.sleep)):0;
  mask.position.set(Math.sin(m.orbit)*ORBIT,mask.position.y+.004*beside,Math.cos(m.orbit)*ORBIT+.011*beside*(turned<1.6?1:0)+.030*open);
  mask.rotation.set(.10*sorry+.03*f.idle*w.wave(2,.3)*(1-go),facing+(m.extra-side*.07)*beside*(turned<1.6?1:0),(.030*Math.sin(f.t*1.3+f.own*5)*f.idle-side*.05)*beside*(turned<1.6?1:0));
  r.solve();
  // ---- arms
  const oval=r.at('head',new THREE.Vector3(),[0,OVAL.y,OVAL.z]),bare=side>0?'L':'R';
  for(const k of HANDS){
   const d=k==='L'?1:-1,sh=r.at('arm'+k,V),swing=.055*w.wave(1,d>0?.5:0)*f.idle*(1-go);
   arm.set(d,[sh.x+d*.022,sh.y-.526+.010*sorry,sh.z+swing-.012],[d*.35,0,-1],[d*.03,-1,.05+swing],[d,0,-.10],[.02,-.03,.10,.16,0]);
   if(felt&&(q?Math.sign(q.x||1):1)===d)arm.over(felt,d,[d*.33,.98,.30],[d,-.2,-.4],[d*.45,-.12,.88],[0,1,0],[-.26,.26,-.10,.02,-.3]);
   arm.over(open*(1-felt),d,[d*.205,1.575,.150],[d,-.12,.20],[-d*.18,.92,-.34],[d*.85,.1,.45],[-.08,.08,.22,.28,-.1]);
   arm.over(window,d,[mix(0,oval.x,.8)+d*.150,oval.y-.015,oval.z+.105+d*.007],[d,-.30,.25],[-d,.10,.02],[0,.04,1],[-.62,.60,.05,.10,-.25]);
   arm.over(go,d,[sh.x+d*.15,sh.y-.36,sh.z-.36],[d,.10,-.6],[d*.15,-.42,-.88],[d*.75,.62,-.1],[-.05,.07,.16,.24,0]);
   if(k===bare)arm.over(dip,d,[d*.455,1.17,.05],[0,-.4,-1],[d,-.02,.10],[0,1,.1],[-.10,.10,-.05,0,-.2]);
   const wide=mix(.095,.035,near);arm.over(near*go,d,[clamp(oval.x+(q?clamp(q.x,-.3,.3)*.25:0),-.12,.12)+d*(wide+.094),mix(1.56,1.32,q?clamp((1.6-q.y)/.6):0),.415+d*.006],[d,-.35,0],[-d,.12,.10],[0,.05,1],[-.62,.60,.04,.12,-.25]);
   arm.over(kneel,d,[d*.105,.440,.115],[d,.1,-.6],[-d*.35,-.25,.9],[d*.25,1,.2],[0,0,.12,.20,0]);
   arm.over(struck,d,[d*.150,.050,.375],[d,.5,-.3],[-d*.35,-.05,1],[0,1,.05],[-.05,.05,-.06,.02,-.25]);
   r.reach('arm'+k,P.copy(arm.at),POLE.copy(arm.pole),HOLD.copy(arm.hold));
   const [up,low,close,tips,thumb]=arm.fingers,hn='hand'+k;b(hn+'-u').rotation.set(up,0,d*close);b(hn+'-ut').rotation.set(0,0,d*tips);b(hn+'-w').rotation.set(low,0,d*close*1.25);b(hn+'-wt').rotation.set(0,0,d*tips*1.2);b(hn+'-t').rotation.set(thumb,0,d*close*.8);
  }
  // ---- legs: always on the ball of the foot
  for(const k of HANDS){
   const d=k==='L'?1:-1,foot=w.feet[k==='R'?0:1],up=smooth(0,1,aloft(k)),stands=k!==m.air;let x=foot.x+(stands?m.dx:0),z=foot.z+(stands?m.dz:0),y=foot.y*(m.skip===(k==='R'?0:1)?mix(1,1.83,f.idle):1)+(stands?.028*Math.sin(Math.PI*m.poise)*(poised?1:0):0),p=Math.max(0,tip+foot.pitch);
   x=mix(x,d*.030,up);y=mix(y,.205,up);z=mix(z,-.115,up);p=mix(p,1.02,up);
   const kx=mix(d*.055,d*.075,struck),kz=mix(-.335,-.47,struck);x=mix(x,kx,down);y=mix(y,.050,down);z=mix(z,kz-TOE,down);p=mix(p,2.76,down);
   const yaw=mix((h.rotation.y*.45+d*.05),-d*.06,down);
   P.set(0,TOE*Math.sin(p)+ANKLE*Math.cos(p),ANKLE*Math.sin(p)-TOE*Math.cos(p)).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw).add(V.set(x,y,z+TOE));
   POLE.set(d*mix(.05,.02,down)+Math.sin(h.rotation.y)*.8,down*-.1,1);r.reach('leg'+k,P,POLE,HOLD.setFromEuler(E.set(p,yaw,0,'YXZ')));
   b('toe'+k).rotation.x=-p*(1-smooth(1.3,2.3,p))*mix(1,.25,up);
  }
 },
};

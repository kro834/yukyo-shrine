import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {handOver,mix,smooth} from '../sculpt.ts';
import {mound,on,plates,rope,SOAKED,wetness} from './_mire-mound.ts';
import {arm,head,lock,palm,scalp,SKULL} from './_mire-flesh.ts';

const SIDES=[['L',1],['R',-1]] as const;
/** Palms are his feet: they take hold beside the chest, one after the other. */
const HAUL=gait(.68,.24,.5,.10,{plant:.24,roll:0}),HOME={x:.17,z:.08};
/** What one of them is in the middle of. The face, the chest and the raised palm answer the lamp each in its own time. */
type Mood={t:number;open:number;dark:number;face:number;rear:number;palm:number;from:readonly [number,number,number];halt:number;lead:number;fierce:number};
const moods=new WeakMap<Rig,Mood>();
const at=new THREE.Vector3(),pole=new THREE.Vector3(),hold=new THREE.Quaternion(),euler=new THREE.Euler(0,0,0,'YXZ');
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
export const mire:Design={
 variants:2,feet:[{x:-HOME.x,z:HOME.z,phase:0},{x:HOME.x,z:HOME.z,phase:.5}],walk:HAUL,
 build(s,variant){
  const k=s.detail<.9?.86:1,m=variant?-1:1;
  s.bone('mud',null,[0,0,0]);s.bone('pelvis','mud',[0,.15,-.18]);s.bone('chest','mud',[0,.24,.08]);s.bone('neck','chest',[0,.30,.18]);s.bone('head','neck',[0,.32,.262]);s.bone('jaw','head',[0,.365,.285]);
  for(let i=0;i<4;i++)s.bone('train'+i,i?'train'+(i-1):'mud',[0,.02,-.22-.10*i]);
  for(const [K,d] of SIDES){s.bone('blade'+K,'chest',[d*.10,.34,.02]);s.bone('arm'+K,'chest',[d*.21,.316,.098]);s.bone('fore'+K,'arm'+K,[d*.452,.222,.074]);s.bone('hand'+K,'fore'+K,[d*.19,.036,.198]);}
  mound(s,k);plates(s,30,3+variant);
  for(const [K,d] of SIDES){arm(s,k,K,d);palm(s,k,'hand'+K,d,[d*.19,.036,.198]);lock(s,d,'lock'+K);}
  s.limb([[0,.27,.06],[0,.312,.17],[0,.345,.24],[0,.37,.28]],[.12,.088,.070,.066],{around:Math.round(14*k),steps:Math.round(8*k),stuff:SOAKED,blend:wetness,bind:handOver(['chest','neck','head'],[.16,.245],.04,'z')});
  head(s,k,m);scalp(s,k,3+variant,on);
  if(!variant)rope(s,k);
 },
 joints(r){
  for(const [K,d] of SIDES){r.limb('arm'+K,'arm'+K,'fore'+K,'hand'+K,[d,.35,-.35]);
   r.spring(['wing'+K,'wing'+K+'b'],[d*.43,.012,.085],{stiff:3,keep:.86,gravity:14,limit:2.6,floor:.008});r.spring(['lock'+K,'lock'+K+'b'],[d*.096,SKULL[1]+.035-(d>0?.25:.21),.319],{stiff:1.2,keep:.93,gravity:11,limit:2.4,floor:.006});}
 },
 pose(f){pose(f);},
};
function mood(f:Frame):Mood{
 let m=moods.get(f.rig);const fresh=!m||f.t<m.t||f.t-m.t>.3;
 if(!m)moods.set(f.rig,m={t:f.t,open:0,dark:9,face:0,rear:0,palm:0,from:[0,0,0],halt:0,lead:1,fierce:0});
 const dt=f.dt,hunts=f.read==='chase'||f.read==='startle',lit=(hunts||f.read==='suspect')&&!f.felt&&!f.lost&&!(f.read==='suspect'&&(f.open<m.open-1e-5||m.dark>0&&f.open<=m.open));
 // The face is there for the lamp alone. While the lamp burns it follows the opening, afterwards everything sinks at its own pace.
 if(lit){m.dark=0;m.face=smooth(0,.8,f.open);m.rear=smooth(0,1,f.open)*(f.read==='chase'?0:1);m.palm=f.read==='chase'?0:smooth(.45,1,f.open);}
 else{if(m.dark===0)m.from=[m.face,m.rear,m.palm];m.dark+=dt*(1+1.5*f.stride.moving);m.face=m.from[0]*(1-smooth(0,.22,m.dark));m.rear=m.from[1]*(1-smooth(.05,.85,m.dark));m.palm=m.from[2]*(1-smooth(.42,1.2,m.dark));}
 if(fresh&&!lit){m.dark=9;m.face=m.rear=m.palm=0;}
 m.open=f.open;m.t=f.t;return m;
}
function pose(f:Frame){
 const r=f.rig,w=f.stride,m=mood(f),b=(n:string)=>r.bone(n),turn=(n:string)=>b(n).rotation,still=f.stun,sleep=f.sleep,flat=Math.max(sleep,still);
 const chase=f.chase*(1-still),step=(w.phase*2+.35)%1,surge=(step<.6?mix(-1,1,smooth(0,.6,step)):mix(1,-1,smooth(.6,1,step)))*w.moving;
 const y=mix(mix(mix(.25,.39,m.rear),.33,chase*(1-m.rear)),mix(.055,.10,still/Math.max(1e-6,sleep+still)),flat)+.012*w.wave(2,.1)*(1-flat);
 b('chest').position.set(0,y,.08+.05*surge-.03*m.rear);turn('chest').set(-.16*m.rear-.05*chase,.10*w.wave(1,.1),.09*w.wave(1,.0));
 b('pelvis').position.y=mix(.15,.06,flat)+.02*m.rear;b('pelvis').position.z=-.18+.035*surge;
 const down=mix(1.22,1.30,flat),pitch=mix(down,-.42,m.face);
 turn('neck').x=pitch*mix(.22,.42,flat)-.2*m.face;turn('head').x=pitch-turn('neck').x-turn('chest').x;
 for(let i=0;i<4;i++)turn('train'+i).y=.16*w.wave(1,-.16*i)-clamp(w.turning*.05,-.2,.2)+.10*Math.sin(i*2.1+f.own*6);
 r.solve();
 w.feet.forEach((foot,i)=>{const [K,d]=SIDES[1-i],raised=d>0?m.palm:0;
  at.set(foot.x,foot.y+.036,foot.z-.02);if(flat)at.lerp(pole.set(d*mix(.40,.47,still),.03,mix(.16,.22,still)),flat);
  pole.set(d,.25,-.35);euler.set(0,-d*.12,0);
  if(raised>0){at.lerp(new THREE.Vector3(d*.33,.97,.20),raised);euler.x=-1.45*raised;}
  r.reach('arm'+K,at,pole,hold.setFromEuler(euler));});
}

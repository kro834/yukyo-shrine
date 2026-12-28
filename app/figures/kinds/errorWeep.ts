import * as THREE from 'three';
import {carry,plantFeet} from '../biped.ts';
import type {Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {mix,smooth,type Sculpt,type Vec} from '../sculpt.ts';
import {mask} from './_errorWeep-face.ts';
import {DEEP,FACE,JOINTS,RING,robe,tail} from './_errorWeep-robe.ts';

/** 哭面. A woman hired to weep at a funeral nobody came to. Three sobs and a long breath: she does not know of you. A sob that
 * stops half-way: she heard you. Her mouth is her ear, and it is only the saw cut between the two halves of a mask. */
const DEG=Math.PI/180,CYCLE={windup:.65,rush:1.10,recover:1.85} as const,WHOLE=3.6;
/** One attitude of the body: metres and radians of the unmirrored figure. `a…` is the arm whose sleeve weeps, `b…` the other. A hand
 * is either somewhere about the body (x,y,z) or, by the share `On`, at a place before the face (fx,fy,fz), which it then never leaves. */
const KEYS=['x','drop','z','tip','bow','side','shrug','pitch','yaw','roll','slot','kneel','ax','ay','az','afx','afy','afz','aOn','apx','apy','apz','aBack','aFan','bx','by','bz','bfx','bfy','bfz','bOn','bpx','bpy','bpz','bBack','bFan'] as const;
type Key=typeof KEYS[number];type Attitude=Record<Key,number>;
const WALK:Attitude={x:-.045,drop:.03,z:-.03,tip:2*DEG,bow:7*DEG,side:12*DEG,shrug:0,pitch:13*DEG,yaw:-3*DEG,roll:8*DEG,slot:.008,kneel:0,
 ax:.13,ay:1.16,az:.32,afx:.045,afy:.075,afz:.125,aOn:1,apx:.85,apy:-.05,apz:.45,aBack:-.10,aFan:0,
 bx:-.27,by:1.02,bz:.22,bfx:-.105,bfy:.075,bfz:.135,bOn:0,bpx:-.55,bpy:-.5,bpz:-.6,bBack:-.10,bFan:0};
const of=(more:Partial<Attitude>,base=WALK):Attitude=>({...base,...more});
const OPEN=of({x:-.035,bow:4*DEG,side:9*DEG,pitch:-7*DEG,yaw:0,roll:4*DEG,slot:.060,aOn:0,apx:1,apy:0,apz:-.2,aBack:0}),
 SEARCH=of({afx:.085,afy:.115,slot:.020,pitch:6*DEG}),
 LOOK=of({afx:.150,afy:.005,afz:-.045,apx:.9,apy:-.5,apz:.1,pitch:2*DEG,yaw:0,roll:13*DEG,slot:.014,aBack:0}),
 GIVEUP=of({shrug:-.04,pitch:44*DEG}),
 WINDUP=of({x:-.01,drop:0,z:-.05,tip:-3*DEG,bow:-9*DEG,side:0,shrug:.03,pitch:-6*DEG,yaw:0,roll:0,slot:.055,afx:.107,afy:.080,afz:.130,apx:.9,apy:-.45,apz:.15,bOn:1,bfx:-.107,bfy:.080,bfz:.130,bpx:-.9,bpy:-.45,bpz:.15,aBack:0,bBack:0}),
 RUSH=of({x:0,drop:.09,z:-.04,tip:11*DEG,bow:17*DEG,side:2*DEG,shrug:.02,pitch:-9*DEG,yaw:0,roll:0,slot:.090,ax:.49,ay:1.60,az:.12,aOn:0,apx:.4,apy:-.8,apz:-.3,bx:-.49,by:1.58,bz:.10,bpx:-.4,bpy:-.8,bpz:-.3,aBack:.15,bBack:.15}),
 RECOVER=of({drop:.10,z:-.12,tip:20*DEG,bow:35*DEG,side:7*DEG,pitch:64*DEG,roll:6*DEG,slot:.010,afx:.03,afy:.05,afz:.115,bx:-.22,by:.86,bz:.30,aBack:.1}),
 TRACE=of({x:-.02,drop:.07,tip:6*DEG,bow:12*DEG,side:4*DEG,pitch:-2*DEG,yaw:0,roll:2*DEG,slot:.060,aOn:0,ax:.32,ay:1.10,az:.10,apx:.6,apy:-.1,apz:-.8,bx:-.33,by:1.08,bz:.08,aBack:0,bBack:0}),
 STUN=of({x:-.02,drop:.36,z:-.22,tip:74*DEG,bow:52*DEG,side:5*DEG,shrug:.02,pitch:128*DEG,yaw:0,roll:4*DEG,slot:.008,kneel:1,ax:-.06,ay:.34,az:.50,aOn:0,apx:1,apy:.1,apz:.2,aBack:112*DEG,bx:.05,by:.31,bz:.50,bpx:-1,bpy:.1,bpz:.2,bBack:108*DEG}),
 SLEEP=of({drop:.54,z:-.26,tip:84*DEG,bow:22*DEG,pitch:112*DEG,ay:.25,by:.22,aBack:108*DEG,bBack:104*DEG},STUN);
/** How long each change takes. Nothing in a hunt eases for longer than .15 s but the breath she draws for it. */
const TAKES={patrol:.5,suspect:.16,startle:.10,windup:.45,rush:.10,recover:.30,trace:.15,look:.35,search:.45,giveup:.5,stunned:.165,felt:.30,sleep:.3,chase:.15} as const;
type Mood=keyof typeof TAKES;
type Memory={mood:Mood|'';at:number;from:Attitude;now:Attitude;goal:Attitude;/** Loose cloth, whose stiffness follows her state. */cloth:SpringTuning[];loose:SpringTuning[];/** How far the skirt trails behind the hips. */lag:THREE.Vector2;speed:THREE.Vector2};
const memories=new WeakMap<Rig,Memory>();
const blend=(out:Attitude,a:Attitude,b:Attitude,t:number,keys:readonly Key[]=KEYS)=>{for(const k of keys)out[k]=mix(a[k],b[k],t);};
const HEAD:readonly Key[]=['pitch','yaw','roll'],ARMS=KEYS.slice(12);
/** One sob: .11 s down, .19 up, 1 at its deepest. */
const sob=(s:number,long=.30)=>{const p=s/long;return p<0||p>1?0:p<.37?smooth(0,.37,p):1-smooth(.37,1,p);};
/** Three sobs in .9 s, then 1.6 s of one breath that sinks and is drawn in again. */
const weeping=(t:number)=>{const s=((t%2.5)+2.5)%2.5;return s<.9?sob(s%.30):.5*smooth(.9,2.1,s)*(1-smooth(2.2,2.5,s));};
const inWeeping=(t:number)=>smooth(.75,1.0,((t%2.5)+2.5)%2.5)*(1-smooth(2.35,2.5,((t%2.5)+2.5)%2.5));

const v=new THREE.Vector3(),w=new THREE.Vector3(),pole=new THREE.Vector3(),target=new THREE.Vector3(),euler=new THREE.Euler(),chest=new THREE.Quaternion(),face=new THREE.Quaternion(),neck=new THREE.Quaternion(),plumb=new THREE.Quaternion(),fore=new THREE.Quaternion();
const turnOf=(r:Rig,name:string,out:THREE.Quaternion)=>out.setFromRotationMatrix(r.frames[r.names.indexOf(name)]);

/** What she is about to do, as an attitude. Returns the mood it belongs to and how long it has lasted. */
function intend(f:Frame,goal:Attitude):{mood:Mood;since:number}{
 const read=f.read,aim=f.quarry?Math.max(-1.15,Math.min(1.15,Math.atan2(f.quarry.x,Math.max(.2,f.quarry.z)))):f.lead,hunting=read==='chase'||read==='startle'||read==='trace';
 let mood:Mood=read,since=f.since;
 if(read==='chase'){mood=f.beat==='recover'?'recover':f.beat??'chase';if(f.beat)since=Math.min(f.into,f.since);blend(goal,mood==='windup'?WINDUP:mood==='recover'?RECOVER:RUSH,WALK,0);}
 else if(read==='trace')blend(goal,TRACE,WALK,0);
 else if(read==='stunned')blend(goal,STUN,WALK,0);
 else if(read==='look')blend(goal,LOOK,WALK,0);
 else if(read==='giveup')blend(goal,GIVEUP,WALK,0);
 else if(read==='search')blend(goal,SEARCH,WALK,0);
 else if(read==='suspect'&&f.felt){
  // She has felt you, not heard you: the face stays in its sleeve and the hand nearer to you goes out at the height of the hips.
  mood='felt';blend(goal,WALK,WALK,0);const near=f.quarry&&f.quarry.x>0;
  if(near){Object.assign(goal,{aOn:0,ax:.33,ay:1.0,az:.36,apx:.6,apy:-.6,apz:-.5,bOn:1,bfx:-.03,bfy:.075,bfz:.125,bpx:-.9,bpy:-.2,bpz:.3});}else Object.assign(goal,{bx:-.34,by:1.0,bz:.38});
 }else{
  // The one opening gesture: first the face comes round, mouth foremost, then the sleeve sinks aside.
  const o=read==='suspect'||read==='startle'?f.open:0;blend(goal,WALK,OPEN,o);blend(goal,WALK,OPEN,smooth(0,.4,o),HEAD);blend(goal,WALK,OPEN,smooth(.15,1,o),ARMS);
 }
 if(read==='look')goal.yaw=f.lead;else if(hunting&&mood!=='recover')goal.yaw=read==='trace'?0:aim;else if(read==='suspect'&&mood!=='felt')goal.yaw=mix(goal.yaw,aim,smooth(0,.4,f.open));
 return {mood,since};
}
/** Sobs, breath and the pull of the last metre, on top of the attitude. */
function weep(f:Frame,mood:Mood,p:Attitude){
 const clock=f.t+f.own*7;let down=0;
 // Whatever she knows less than a third of: she weeps. The sob that is under way when she hears you is held where it is.
 if(mood==='patrol'||mood==='search')down=mix(.5,weeping(clock),f.idle);else if(mood==='suspect'||mood==='felt'||mood==='giveup')down=.5;
 if(mood==='recover'){down=0;for(let i=0;i<4;i++)down=Math.max(down,sob(f.into-.12-i*.40,.40)*1.15);}
 p.drop+=.045*down;p.bow+=6.5*DEG*down;p.pitch+=5*DEG*down;p.shrug+=.04*down*(mood==='giveup'?0:1);
 if(mood==='search')p.roll+=20*DEG*Math.sin(clock*1.9)*inWeeping(clock)*f.idle;
 if(mood==='startle')p.shrug+=.02;
 p.slot=mix(p.slot,.170,f.near);p.pitch-=7*DEG*f.near;
}
export const errorWeep:Design={
 variants:3,
 build(shared,variant){
  const s=variant===1?mirrored(shared):shared;
  s.bone('pool',null,[0,0,0]);s.bone('hips',null,JOINTS.hips);s.bone('spine','hips',JOINTS.spine);s.bone('chest','spine',JOINTS.chest);s.bone('neck','chest',JOINTS.neck);s.bone('head','neck',JOINTS.head);s.bone('jaw','head',[0,FACE[1]-.05,FACE[2]-.05]);
  for(const [k,d] of [['A',1],['B',-1]] as const){
   const m=([x,y,z]:Vec,down=0):Vec=>[x*d,y-down,z],deep=DEEP[k];s.bone('arm'+k,'chest',m(JOINTS.arm));s.bone('fore'+k,'arm'+k,m(JOINTS.fore));s.bone('sling'+k,'fore'+k,m(JOINTS.fore));s.bone('hand'+k,'fore'+k,m(JOINTS.hand));
   s.bone('elbow'+k,'sling'+k,m(JOINTS.fore,.03));s.bone('elbow'+k+'b','elbow'+k,m(JOINTS.fore,deep*.49));s.bone('cuff'+k,'hand'+k,m(JOINTS.hand,.03));s.bone('cuff'+k+'b','cuff'+k,m(JOINTS.hand,deep*.49));
  }
  // The legs are never seen. They are there because cloth has to be walked in. Their names follow the side they stand on.
  for(const [k,x] of [['L',.095],['R',-.095]] as const){const side=variant===1?-x:x;s.bone('thigh'+k,'hips',[side,.91,0]);s.bone('shin'+k,'thigh'+k,[side,.465,.012]);s.bone('foot'+k,'shin'+k,[side,.045,0]);}
  RING.forEach((a,i)=>s.bone('knee'+i,'pool',[Math.sin(a)*.18,.50,Math.cos(a)*.17-.026]));RING.forEach((a,i)=>s.bone('hem'+i,'pool',[Math.sin(a)*.26,.16,Math.cos(a)*.24-.07]));
  s.bone('trainA','pool',[.06,.020,-.20]);s.bone('trainB','trainA',[.08,.020,-.38]);s.bone('hairA','neck',[0,1.405,-.150]);s.bone('hairB','hairA',[0,1.13,-.176]);
  robe(s,{trail:variant===2?0:1,cloth:variant===2?'#57504a':'#6e655a',bare:variant===2});mask(s,variant===1);tail(s);
 },
 joints(r){
  const cloth:SpringTuning[]=[],m=Math.sign(r.joint('armA').x),hangs=(bones:string[],tip:Vec,tune:SpringTuning)=>{cloth.push(tune);r.spring(bones,tip,tune);};
  for(const k of ['L','R'])r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);
  for(const k of ['A','B'] as const){r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[0,0,-1]);for(const [chain,from] of [['elbow','fore'],['cuff','hand']]){const j=r.joint(from+k);hangs([chain+k,chain+k+'b'],[j.x,j.y-DEEP[k]*.97,j.z],{stiff:4,keep:.93,gravity:7,limit:1.0,floor:.03,clear:.27});}}
  hangs(['trainA','trainB'],[m*.09,.020,-.555],{stiff:6,keep:.86,gravity:7,limit:.75,floor:.012});hangs(['hairA','hairB'],[0,.86,-.176],{stiff:5,keep:.90,gravity:7,limit:.8});
  memories.set(r,{mood:'',at:0,from:{...WALK},now:{...WALK},goal:{...WALK},cloth,loose:cloth.map(c=>({...c})),lag:new THREE.Vector2(),speed:new THREE.Vector2()});
 },
 feet:[{x:-.095,z:.02,phase:0},{x:.095,z:.02,phase:.5}],walk:gait(1.30,.106,.52,.015,{plant:.38,roll:.25}),
 beat(e){const s=Math.max(0,e.traitTime)%WHOLE;return s<CYCLE.windup?{beat:'windup',into:s}:s<CYCLE.windup+CYCLE.rush?{beat:'rush',into:s-CYCLE.windup}:{beat:'recover',into:s-CYCLE.windup-CYCLE.rush};},
 pose(f){
  const {rig:r,stride}=f,me=memories.get(r)!,m=Math.sign(r.joint('armA').x),p=me.now,{mood,since}=intend(f,me.goal);
  // Every change starts from wherever the body is and is over after its time, to the frame: then it really stands still.
  if(mood!==me.mood){Object.assign(me.from,me.mood?p:me.goal);me.mood=mood;me.at=f.t-since;}
  const past=f.t-me.at,share=mood==='windup'?1.05*smooth(0,.45,past)-.05*smooth(.45,.53,past):smooth(0,TAKES[mood],past);blend(p,me.from,me.goal,past>TAKES[mood]&&mood!=='windup'?1:share);
  const held={...p};weep(f,mood,p);
  // Asleep, and awake again from the feet up: the first sob comes while she still lies there.
  if(f.sleep>0){const t=1.5*(.5-Math.sin(Math.asin(2*f.sleep-1)/3)),lies=f.sleep>=1?1:1-smooth(.5,1.2,t),first=sob(t-.2);blend(p,p,SLEEP,lies);p.bow-=9*DEG*first*lies;p.drop-=.05*first*lies;}
  const kneel=p.kneel,still=Math.max(1-f.idle,mood==='stunned'||f.sleep>.5?1:0,mood==='windup'?smooth(.40,.50,past):0,mood==='startle'?1:0);
  // Pelvis and trunk.
  const wander=.03*Math.sin(f.t*.8+f.own*5)*stride.moving*f.idle*(1-stride.run),sway=stride.wave(1,.02)*.012;carry(f,{low:p.drop,twist:.06});
  const hips=r.bone('hips');hips.position.x+=(p.x+wander+sway)*m;hips.position.z+=p.z;hips.rotation.set(p.tip,hips.rotation.y,p.side*.18*m);
  r.bone('spine').rotation.set(p.bow*.45,0,p.side*.42*m);r.bone('chest').rotation.set(p.bow*.55,0,p.side*.40*m);for(const k of ['A','B'])r.bone('arm'+k).position.y+=p.shrug;
  r.solve();
  // The head knows only where it wants to look; the neck goes half the way with it, whatever the breast is doing.
  turnOf(r,'chest',chest);face.setFromEuler(euler.set(p.pitch,p.yaw*m,p.roll*m,'YXZ'));neck.copy(chest).slerp(face,.45);r.bone('neck').quaternion.copy(chest.invert()).multiply(neck);r.bone('head').quaternion.copy(neck.invert()).multiply(face);r.bone('jaw').position.y-=p.slot-.008;r.bone('jaw').position.z-=.10*(p.slot-.008);r.bone('jaw').rotation.set(.9*(p.slot-.008),0,m<0?.10+1.6*(p.slot-.008):.25*(p.slot-.008));
  r.solve();
  arm(r,'A',m,p.ax,p.ay,p.az,p.afx,p.afy,p.afz,p.aOn,p.apx,p.apy,p.apz,p.aBack,p.aFan);arm(r,'B',m,p.bx,p.by,p.bz,p.bfx,p.bfy,p.bfz,p.bOn,p.bpx,p.bpy,p.bpz,p.bBack,p.bFan);
  // On her knees the shins lie behind her; the feet stay where the walk has put them, and nobody sees them.
  stride.feet.forEach((foot,i)=>{const k=i?'L':'R';target.set(foot.x,foot.y+.045,foot.z);r.reach('leg'+k,target,pole.set((i?1:-1)*.35,-1.1*kneel,1-1.8*kneel));});
  skirts(f,me,kneel,still,wander*m);
  // Wet hemp hangs loose while she walks and is dead weight the moment anything matters.
  me.cloth.forEach((c,i)=>{const loose=me.loose[i];c.stiff=mix(loose.stiff,i<4?26:34,still);c.keep=mix(loose.keep,.45,still);if(i<4)c.clear=kneel>.02?0:.27;});
  void held;r.solve();
 },
};
/** Puts a hand somewhere and lets its sleeve hang plumb from wrist and elbow, however the forearm lies. */
function arm(r:Rig,k:'A'|'B',m:number,x:number,y:number,z:number,fx:number,fy:number,fz:number,on:number,px:number,py:number,pz:number,back:number,fan:number){
 r.at('head',v,[FACE[0]+fx*m,FACE[1]+fy,FACE[2]+fz]);target.set(x*m,y,z).lerp(v,on);r.reach('arm'+k,target,pole.set(px*m,py,pz));
 r.at('fore'+k,v);r.at('hand'+k,w).sub(v);const rest=r.joint('hand'+k),elbow=r.joint('fore'+k),yaw=Math.atan2(w.x,w.z)-Math.atan2(rest.x-elbow.x,rest.z-elbow.z);
 plumb.setFromEuler(euler.set(back,yaw,fan*m,'XZY'));turnOf(r,'fore'+k,fore).invert().multiply(plumb);r.bone('hand'+k).quaternion.copy(fore);r.bone('sling'+k).quaternion.copy(fore);
}
/** The skirt rides on twelve points that only shift. Knees and feet push it from inside, speed holds it back, and the lower it
 * is the more of it belongs to the floor. */
function skirts(f:Frame,me:Memory,kneel:number,still:number,wander:number){
 const {rig:r,stride}=f,hips=r.bone('hips').position,rate=mix(9,24,still),damp=mix(.42,1,still),steps=Math.max(1,Math.ceil(f.dt*120)),h=f.dt/steps,want=v.set(-stride.speed*stride.aside*.010,0,-stride.speed*stride.ahead*.011);
 for(let i=0;i<steps;i++){me.speed.x+=((want.x-me.lag.x)*rate*rate-2*damp*rate*me.speed.x)*h;me.speed.y+=((want.z-me.lag.y)*rate*rate-2*damp*rate*me.speed.y)*h;me.lag.addScaledVector(me.speed,h);}
 const pool=r.bone('pool');pool.position.set(wander*.4,0,0);const sunk=.94-hips.y;
 RING.forEach((a,i)=>{
  const dx=Math.sin(a),dz=Math.cos(a);let knee=0,hem=0;
  for(const k of ['L','R']){r.at('shin'+k,w);knee=Math.max(knee,w.x*dx+(w.z+.02)*dz+.045-.185);r.at('foot'+k,w);hem=Math.max(hem,w.x*dx+(w.z+.05)*dz+.13-.275);}
  knee*=1-kneel;hem*=1-kneel;const spread=.05*kneel+.10*Math.max(0,sunk-.05)*(1-kneel);
  r.bone('knee'+i).position.x+=dx*(knee+spread)+hips.x*.50+me.lag.x*.8;r.bone('knee'+i).position.z+=dz*(knee+spread)+hips.z*.45+me.lag.y*.8;r.bone('knee'+i).position.y-=sunk*mix(.38,.52,kneel);
  r.bone('hem'+i).position.x+=dx*(hem+spread*.6)+hips.x*.14+me.lag.x;r.bone('hem'+i).position.z+=dz*(hem+spread*.6)+hips.z*.12+me.lag.y;r.bone('hem'+i).position.y-=.07*kneel;
 });
}
/** The same tools for the left hand: whatever is built through it comes out mirrored. */
function mirrored(s:Sculpt):Sculpt{
 const turned=<T,>(f:(p:THREE.Vector3,u:number,v:number)=>T)=>(p:THREE.Vector3,a:number,b:number)=>{p.x=-p.x;const out=f(p,a,b);p.x=-p.x;return out;},twin=Object.create(s) as Sculpt;
 twin.bone=(name,parent,[x,y,z])=>s.bone(name,parent,[-x,y,z]);
 twin.net=o=>s.net({...o,flip:!o.flip,at:(a,b,out)=>{o.at(a,b,out);out.x=-out.x;},bind:typeof o.bind==='function'?turned(o.bind):o.bind,shade:o.shade&&turned(o.shade),
  blend:!o.blend?undefined:(Array.isArray(o.blend[0])?o.blend as Exclude<typeof o.blend,undefined|readonly [never,never]>:[o.blend]).map(l=>[(l as readonly unknown[])[0],turned((l as readonly [unknown,(p:THREE.Vector3,u:number,v:number)=>number])[1])]) as unknown as typeof o.blend});
 return twin;
}

import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth,type Vec} from '../sculpt.ts';
import {APRON,ARM,bend,ELBOW_POLE,head,HIP,JOINT,KNEE_POLE,LEG,limbs,mirror,SHOULDER,SIDES,TAILS,trunk} from './_stalker-body.ts';
import {ankleAt,BALL,foot,hand,HEEL_UP,instepAt,WRIST} from './_stalker-ends.ts';
import {CORNERS,cornerTip,RAG,rag,ragBones} from './_stalker-rag.ts';

/** 拭い子: somebody wipes the corridor at a run, towards you. His face came off on the rag.
 * A posture is a list of numbers; limbs are solved from it, so any two postures blend without a joint coming apart. */
type Posture={
 /** Hips in figure space, then the bearing of every link of the trunk as a turn away from the modelled run: negative straightens him up. */
 hy:number;hz:number;hip:number;spine:number;chest:number;neck:number;head:number;/** Head rolled about its own length: an ear to the floor. */roll:number;/** Turn of rag, hands and head about the vertical. */turn:number;
 /** Rag: middle, tilt (0 on the floor, a quarter turn upright and facing ahead, half a turn face down) and its folded sides. */
 rx:number;ry:number;rz:number;tilt:number;fold:number;/** The edge between his wrists, ridden up against them. */lip:number;
 /** Wrists in the measure of the rag, so that they never let go of it: half distance, height over the cloth (behind it when
  * negative), depth; pitch of the hand against the cloth, how far both hands turn towards each other on it; bent fingers and tips; direction of the elbows. */
 wx:number;wy:number;wz:number;palm:number;inward:number;curl:number;tips:number;ex:number;ey:number;ez:number;
 /** Direction of the knees; slope of the jacket's free front, 0 hanging. */kx:number;ky:number;kz:number;flap:number;
};
type Place={x:number;y:number;z:number;/** Heel up, radians from standing flat. */heel:number;toes:number};
const DEG=Math.PI/180,HOME={x:BALL[0],z:-.22};
/** Trunk from the slope of its links in degrees over the horizontal, tail to crown. */
const slope=(hip:number,spine:number,chest:number,neck:number,head:number)=>({hip:(-17-hip)*DEG,spine:(-28-spine)*DEG,chest:(-35-chest)*DEG,neck:(-29-neck)*DEG,head:(-7.5-head)*DEG});
/** The rag held up by two corners. His hands never leave it: they slide apart to the corners, the fingers stay flat on its face and the thumbs hook behind the edge. */
const lifted=(ry:number,rz:number,tilt=82*DEG)=>({ry,rz,tilt,fold:.70,lip:0,wx:.232,wy:.050,wz:-.156,palm:0,inward:1.22,curl:.05,tips:.18,ex:1,ey:.10,ez:-.25});
const RUN:Posture={hy:JOINT.hips[1]-.022,hz:JOINT.hips[2],hip:0,spine:0,chest:0,neck:0,head:0,roll:0,turn:0,rx:0,ry:RAG[1],rz:RAG[2],tilt:0,fold:0,lip:1.25,wx:WRIST[0],wy:WRIST[1]-RAG[1],wz:WRIST[2]-RAG[2],palm:0,inward:0,curl:0,tips:0,ex:ELBOW_POLE[0],ey:ELBOW_POLE[1],ez:ELBOW_POLE[2],kx:KNEE_POLE[0],ky:KNEE_POLE[1],kz:KNEE_POLE[2],flap:0},
 HUNT:Posture={...RUN,...slope(-17,-28,-33,6,70)},TRACE:Posture={...RUN,...slope(-17,-28,-35,-12,34)},LISTEN:Posture={...RUN,...slope(-17,-30,-41,-44,-14)},
 KNEES={kx:.30,ky:-.55,kz:.9,flap:-.72},
 SIT:Posture={...RUN,...KNEES,hy:.265,hz:-.13,...slope(84,72,42,24,76),...lifted(.58,.335)},
 LOW:Posture={...SIT,...slope(80,66,44,30,72),...lifted(.44,.345)},
 BLOCK:Posture={...RUN,hy:.90,hz:-.20,...slope(-35,-50,-55,-12,58)},
 UP:Posture={...RUN,...slope(82,72,60,52,80),hy:.85,hz:-.12,flap:-.34,...lifted(1.55,.44,84*DEG),ex:1,ey:-.10,ez:-.1},STOOP:Posture={...UP,...slope(66,46,22,22,70),hy:.72,hz:-.20,...lifted(.95,.46,84*DEG)},
 FACE_DOWN={tilt:Math.PI,fold:0,lip:0,inward:0,palm:-Math.PI,wy:-.052,curl:.10,tips:.12},
 BOW:Posture={...RUN,...KNEES,hy:.265,hz:-.15,...slope(50,28,-2,-34,-34),...FACE_DOWN,ry:.012,rz:.43,wx:.105,wz:.085,ex:.9,ey:.2,ez:-.5},
 DOWN:Posture={...RUN,turn:.42,kx:.72,ky:-.42,kz:.8,flap:-.4,hy:.350,hz:-.06,...slope(2,-10,-29,-36,-44),...FACE_DOWN,ry:.014,rz:.24,wx:.085,wz:.07,ex:1,ey:.1,ez:-.45},
 SLEEP:Posture={...RUN,kx:.52,ky:.0,kz:.9,flap:-.6,hy:.327,hz:-.16,...slope(2,-7,-26,-30,-42),...FACE_DOWN,ry:.012,rz:.06,wx:.095,wz:.03,ex:.6,ey:.5,ez:-.6};
const FIELDS=Object.keys(RUN) as (keyof Posture)[],CLOTH=new Set<keyof Posture>(['rx','ry','rz','tilt','fold','lip','ex','ey','ez']),GRIP=new Set<keyof Posture>(['wx','wy','wz','palm','inward','curl','tips']);
/** Trunk and legs follow `q`, the rag follows `late`, the way the hands hold it follows `grip`. */
const between=(a:Posture,b:Posture,q:number,late=q,grip=late)=>{const out={} as Posture;for(const k of FIELDS)out[k]=mix(a[k],b[k],CLOTH.has(k)?late:GRIP.has(k)?grip:q);return out;};
const SOLES:Place={x:.052,y:.058,z:-.385,heel:171*DEG,toes:.25},KNELT:Place={x:.125,y:BALL[1],z:-.27,heel:80*DEG,toes:0};

type Key='sleep'|'run'|'chase'|'sit'|'look'|'bow'|'down';
type Memory={t:number;key:Key;clock:number;span:number;late:number;from:Posture;now:Posture;feet:(Place&{ox:number;oy:number;oz:number;oh:number;sx:number;sy:number;sz:number;sh:number;st:number})[];drift:number;pat:number;hand:number};
/** What one body was doing a moment ago: a change of mind starts from the posture it is in, whatever that is, and is over after a fixed time. */
const memories=new WeakMap<Rig,Memory>();
/** Hems and corners of one body with the tuning they have while he moves. */
const cloths=new WeakMap<Rig,{now:SpringTuning;loose:SpringTuning}[]>();
const remember=(r:Rig)=>{let m=memories.get(r);if(!m){m={t:-9,key:'run',clock:1,span:.1,late:0,from:RUN,now:RUN,feet:SIDES.map(([,d])=>({x:d*HOME.x,y:BALL[1],z:HOME.z,heel:HEEL_UP,toes:0,ox:0,oy:0,oz:0,oh:0,sx:0,sy:0,sz:0,sh:0,st:0})),drift:0,pat:0,hand:1};memories.set(r,m);}return m;};
const keyOf=(f:Frame):Key=>{
 if(f.read==='sleep'||f.sleep>.002&&f.read!=='chase'&&f.read!=='startle'&&f.read!=='stunned')return 'sleep';
 if(f.read==='suspect')return (f.e.trail??0)>0&&f.stride.moving>.3?'run':'sit';
 return f.read==='startle'?'sit':f.read==='chase'||f.read==='trace'?'chase':f.read==='look'?'look':f.read==='giveup'?'bow':f.read==='stunned'?'down':'run';
};
const SPAN:Record<Key,number>={sleep:.3,run:.40,chase:.13,sit:.15,look:.24,bow:.42,down:.13};
const clamp=(x:number,most:number)=>Math.max(-most,Math.min(most,x)),ramp=(a:number,b:number,x:number)=>a<b?smooth(a,b,x):1-smooth(b,a,x);
const bearing=(f:Frame,most:number)=>f.quarry?clamp(Math.atan2(f.quarry.x,f.quarry.z),most):0;

/** The posture a state asks for in this moment. */
const wanted=(f:Frame,key:Key):Posture=>{
 const w=f.stride;
 if(key==='sleep'){
  // Feet, then hips, and what is white about him last of all.
  const s=f.sleep,p=between(SLEEP,RUN,ramp(.86,.30,s),ramp(.36,.03,s));p.hy+=.05*Math.sin(Math.PI*ramp(.86,.30,s));return p;}
 if(key==='down')return DOWN;if(key==='bow')return BOW;
 if(key==='look')return {...LOW,turn:f.lead};
 if(key==='sit'){
  const open=f.felt&&f.read==='suspect'?0:f.open,p=between({...RUN,...slope(-17,-28,-35,-24,2)},SIT,ramp(0,.85,open),ramp(.14,1,open),ramp(.06,.40,open)),up=f.quarry?Math.atan2(f.quarry.y-.6,Math.max(1.5,Math.hypot(f.quarry.x,f.quarry.z))):0;
  p.turn=bearing(f,.7)*open;p.tilt-=clamp(up-8*DEG,.12)*open;
  // The last thing before he comes: the rag is slapped down and he stands like a sprinter in the blocks, without a tremor.
  return f.read!=='startle'?p:between(p,BLOCK,ramp(.30,.18,f.left),ramp(.30,.20,f.left));}
 const head=bearing(f,.6);
 if(key==='chase'){const p=between(f.read==='trace'?TRACE:HUNT,between(STOOP,UP,f.quarry?smooth(1,1.6,f.quarry.y):1),smooth(0,1,f.near));p.turn=f.read==='trace'?0:head;return p;}
 const seek=f.search*f.idle,p=between(between(RUN,HUNT,f.open*.8),LISTEN,seek),a=f.t*5.4+f.own*6;p.roll=seek*(f.own>.5?1.12:-1.12);
 // Half circles while he goes on; small scrubbing rounds on one spot while he has nowhere to go.
 const still=f.idle*(1-w.moving)*(1-seek),x=.25*seek*Math.sin(a)+.030*still*Math.sin(f.t*7.6),z=.045*seek*Math.cos(a*2)+.022*still*Math.cos(f.t*7.6);p.rx+=x;p.rz+=z;
 return p;
};

const EULER=new THREE.Euler(),target=new THREE.Vector3(),pole=new THREE.Vector3(),pivot=new THREE.Vector3(),about=new THREE.Vector3(),turned=new THREE.Quaternion(),parent=new THREE.Quaternion(),own=new THREE.Quaternion(),UPWARD=new THREE.Vector3(0,1,0);
/** Gives a link of the trunk its direction in the figure, whatever its parent does: turn about the vertical, slope, roll. */
const aim=(r:Rig,name:string,slope:number,turn:number,roll=0)=>{own.setFromEuler(EULER.set(slope,turn,roll,'YXZ'));r.bone(name).quaternion.copy(parent.invert()).multiply(own);parent.copy(own);};
/** Height of the thigh's joint over the bone of the hips, which turns with them. */
const IN_HIP=HIP[1]-JOINT.hips[1];
const REST_ANKLE=ankleAt(1),SOLE_UP=new THREE.Vector3(0,REST_ANKLE[1]-BALL[1],REST_ANKLE[2]-BALL[2]);

/** The footfall that belongs to a side; the stride counts the right foot first. */
const stepOf=(f:Frame,i:number)=>f.stride.feet[1-i];
/** While he goes, the feet are where the steps put them; one that carries weight keeps whatever distance it had from there and
 * makes it good in the air. While he stands, they stay on the spot where the glide ended. */
const placeFeet=(f:Frame,m:Memory,live:boolean,fresh:boolean,q:number)=>{
 // In the last metre they come forward under him: he is getting up.
 const key=m.key,under=f.read==='chase'?.15*f.near:0,held=Math.exp(-f.dt*30);
 SIDES.forEach(([,d],i)=>{
  const step=stepOf(f,i),o=m.feet[i],air=1-step.bear,heel=HEEL_UP+.34*air+.17*clamp((HOME.z-step.z)/.33,1)*step.bear,lx=o.x,ly=o.y,lz=o.z;
  if(live){
   const gone=fresh?0:step.load?1:held;o.ox*=gone;o.oy*=fresh?0:held;o.oz=under+(o.oz-under)*gone;o.oh*=fresh?0:Math.exp(-f.dt*18);o.x=step.x+o.ox;o.y=BALL[1]+step.y+o.oy;o.z=step.z+o.oz;o.heel=heel+o.oh;o.toes=.55*air;
   // No leg is quicker than that: a step that starts from a stand or from the middle of a glide makes good the rest on its next one. Getting up, he has less than half of that.
   const far=Math.hypot(o.x-lx,o.y-ly,o.z-lz),most=(m.late&&m.clock<m.span?6:15.5)*f.dt;if(!fresh&&!step.load&&far>most){const k=most/far;o.x=mix(lx,o.x,k);o.y=mix(ly,o.y,k);o.z=mix(lz,o.z,k);o.ox=o.x-step.x;o.oy=o.y-BALL[1]-step.y;o.oz=o.z-step.z;}
  }else{
   // Asleep the soles lie side by side and look up; everywhere else the balls of the feet carry him.
   const wake=ramp(1,.72,f.sleep),settled=key==='sit'?ramp(0,.85,f.open):1,standing=f.read==='startle'?ramp(.18,.30,f.left):1;
   const to:Place=key==='down'?KNELT:key==='sleep'
    ?{x:mix(SOLES.x,HOME.x,wake),y:mix(SOLES.y,BALL[1],wake)+.03*Math.sin(Math.PI*wake),z:mix(SOLES.z,HOME.z,wake),heel:mix(SOLES.heel,HEEL_UP,wake),toes:mix(SOLES.toes,0,wake)-.7*Math.sin(Math.PI*ramp(1,.80,f.sleep))}
    :{x:mix(clamp(Math.abs(o.sx),.2),HOME.x,settled),y:BALL[1],z:mix(Math.max(-.50,Math.min(-.06,o.sz)),HOME.z,settled),heel:mix(HEEL_UP,mix(HEEL_UP,78*DEG,standing),settled),toes:0};
   o.x=mix(o.sx,to.x*d,q);o.y=mix(o.sy,to.y,q);o.z=mix(o.sz,to.z,q);o.heel=mix(o.sh,to.heel,q);o.toes=mix(o.st,to.toes,q);if(fresh){o.x=to.x*d;o.y=to.y;o.z=to.z;o.heel=to.heel;o.toes=to.toes;}
   o.ox=o.x-step.x;o.oy=o.y-BALL[1]-step.y;o.oz=o.z-step.z;o.oh=o.heel-heel;}
 });
};

export const stalker:Design={
 variants:2,
 *build(s,variant){
  const bone=(name:string,up:string|null,at:Vec)=>s.bone(name,up,at);bone('hips',null,JOINT.hips);bone('spine','hips',JOINT.spine);bone('chest','spine',JOINT.chest);bone('neck','chest',JOINT.neck);bone('head','neck',JOINT.head);
  const joints=SIDES.map(([k,d])=>{
   const shoulder=mirror(SHOULDER,d),wrist=mirror(WRIST,d),elbow=bend(shoulder,wrist,ARM,mirror(ELBOW_POLE,d)),hip=mirror(HIP,d),ankle=ankleAt(d),knee=bend(hip,ankle,LEG,mirror(KNEE_POLE,d));
   bone('arm'+k,'chest',shoulder);bone('fore'+k,'arm'+k,elbow);bone('hand'+k,'fore'+k,wrist);bone('thigh'+k,'hips',hip);bone('shin'+k,'thigh'+k,knee);bone('foot'+k,'shin'+k,ankle);return {elbow,wrist,knee,ankle,instep:instepAt(d)};});
  bone('apron','hips',APRON);for(const [name,a,at] of TAILS)bone(name,Math.abs(a)<1?'apron':'hips',at);ragBones(s);
  yield;trunk(s,variant);yield;head(s);SIDES.forEach(([,d],i)=>{limbs(s,d,joints[i],variant);hand(s,d);foot(s,d);});yield;rag(s,variant);
 },
 joints(r){
  for(const [k,d] of SIDES){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,mirror(KNEE_POLE,d));r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,mirror(ELBOW_POLE,d));}
  const hang=(name:string,tip:Vec,loose:SpringTuning)=>{const now={...loose};r.spring([name],tip,now);return {now,loose};};
  cloths.set(r,[...TAILS.map(([name,a,,tip])=>hang(name,tip,{stiff:Math.abs(a)>1?16:20,keep:Math.abs(a)>1?.84:.78,gravity:6,limit:Math.abs(a)>1?.38:.70,floor:.02})),
   ...CORNERS.map(([name,d])=>hang(name,cornerTip(d),{stiff:24,keep:.80,gravity:6,limit:.55,floor:.008}))]);
 },
 feet:[{x:-HOME.x,z:HOME.z,phase:0},{x:HOME.x,z:HOME.z,phase:.5}],
 walk:gait(3.19,.316,.5,.05,{plant:.33,roll:0,flurry:5,glide:v=>mix(.55,.40,smooth(5,8,v))}),
 pose(f){
  // Out of sight for a while he is simply there again. Struck down he is not posed either, a photograph; from that he has to get up.
  const r=f.rig,w=f.stride,m=remember(r),key=keyOf(f),fresh=!(f.t>=m.t&&(f.t-m.t<.16||m.key==='down'));m.t=f.t;
  if(key!==m.key){m.from=m.now;m.late=m.key==='down'&&key==='run'||m.key==='bow'&&key==='run'?.4:0;m.span=m.key==='down'&&key==='run'?.6:key==='chase'&&m.now.hy<.6?.26:SPAN[key];m.clock=0;m.key=key;for(const p of m.feet){p.sx=p.x;p.sy=p.y;p.sz=p.z;p.sh=p.heel;p.st=p.toes;}}
  m.clock=fresh?m.span:m.clock+f.dt;const t=m.clock/m.span,q=smooth(0,1,t),want=wanted(f,key),p=m.now=t>=1?want:between(m.from,want,m.late?smooth(0,.75,t):q,m.late?smooth(m.late,1,t):q);
  const live=key==='run'||key==='chase';
  // In the blocks every muscle is drawn tight and the cloth with it: the last moment before the run is a photograph. So is he when he is struck: no hem falls later than he does.
  const tight=f.read==='startle'?ramp(.27,.18,f.left):key==='down'?ramp(.02,.10,m.clock):0;for(const {now,loose} of cloths.get(r)??[]){now.stiff=mix(loose.stiff,150,tight);now.keep=mix(loose.keep,.05,tight);}
  // Up from his heels the hips go first and take the knees with them, or the shins would be dragged through the floor.
  if(t<1&&live){const first=1-(1-Math.min(1,t/.5))**2;for(const k of ['hy','kx','ky','kz'] as const)p[k]=mix(m.from[k],want[k],first);}
  placeFeet(f,m,live,fresh,q);
  // In a corner the hands lead and the hips swing out behind them.
  const swing=live?clamp(w.turning*.085,.52)*w.moving*(1-f.near):0;m.drift=fresh?0:m.drift+(swing-m.drift)*(1-Math.exp(-f.dt*(Math.abs(swing)>Math.abs(m.drift)?18:9)));
  const twist=.10*(m.feet[0].z-m.feet[1].z),hips=r.bone('hips');pivot.set(p.rx*.3,0,p.rz);
  // He never stands higher than the legs that carry him can reach.
  let hy=p.hy;SIDES.forEach(([,d],i)=>{const o=m.feet[i],a=o.heel-HEEL_UP,y=o.y+SOLE_UP.y*Math.cos(a)-SOLE_UP.z*Math.sin(a),z=o.z+SOLE_UP.y*Math.sin(a)+SOLE_UP.z*Math.cos(a),most=y-IN_HIP*Math.cos(p.hip)+Math.sqrt(Math.max(.01,.775**2-(z-p.hz-IN_HIP*Math.sin(p.hip))**2-(o.x-d*HIP[0])**2));if(live&&most<hy)hy+=(most-hy)*stepOf(f,i).bear;});
  hips.position.set(p.rx*.3,hy,p.hz).sub(pivot).applyAxisAngle(UPWARD,m.drift).add(pivot);
  parent.identity();const lead=p.turn,d0=m.drift;aim(r,'hips',p.hip,d0+twist+lead*.12);aim(r,'spine',p.spine,d0+lead*.28);aim(r,'chest',p.chest,d0*.9+lead*.5-p.rx*.35);aim(r,'neck',p.neck,d0*.5+lead*.78);aim(r,'head',p.head,d0*.3+lead,p.roll);
  const cloth=r.bone('rag');about.set(0,0,p.hz+.06);
  // Turned over it stands on its edge for a moment, like a page; it never dips into the floor.
  cloth.position.set(p.rx,Math.max(p.ry,.012+.145*Math.sin(p.tilt)),p.rz).sub(about).applyAxisAngle(UPWARD,lead*.9).add(about);cloth.quaternion.setFromEuler(EULER.set(p.tilt,lead*.9+m.drift*.35,0,'YXZ'));
  // From the face of the cloth to its back the hands go round the corner, not through.
  const round=Math.max(0,1-(p.wy/.043)**2);
  r.bone('apron').rotation.set(p.flap-p.hip,0,0);r.bone('ragLip').rotation.set(p.lip,0,0);r.bone('ragL').rotation.set(0,0,-p.fold);r.bone('ragR').rotation.set(0,0,p.fold);
  // What touched him in the dark: one palm goes out to that place, the rag does not turn.
  const groping=f.felt&&f.read==='suspect'&&!!f.quarry;if(groping&&m.pat===0)m.hand=f.quarry!.x>=0?1:-1;m.pat=fresh?(groping?1:0):Math.max(0,Math.min(1,m.pat+(groping?1:-1)*f.dt/.30));
  SIDES.forEach(([k],i)=>{r.bone('toes'+k).rotation.x=-(m.feet[i].heel-HEEL_UP)*(m.feet[i].heel>95*DEG?1-smooth(95*DEG,150*DEG,m.feet[i].heel)*.75:1)+m.feet[i].toes;for(const [a,b] of [['-fingers','-tips'],['-little','-end']])r.bone('hand'+k+a).rotation.x=p.curl*(1+.08*(i*2-1)),r.bone('hand'+k+b).rotation.x=p.tips*(1-.06*(i*2-1));r.bone('hand'+k+'-thumb').rotation.set(p.inward*.9,0,0);});
  r.solve();
  SIDES.forEach(([k,d],i)=>{
   const o=m.feet[i],a=o.heel-HEEL_UP;target.copy(SOLE_UP).applyQuaternion(turned.setFromEuler(EULER.set(a,0,0,'YXZ')));target.x+=o.x;target.y+=o.y;target.z+=o.z;pole.set(p.kx*d,p.ky,p.kz);r.reach('leg'+k,target,pole,turned);
   target.set((p.wx+.07*round)*d,p.wy,p.wz-.07*round).applyQuaternion(cloth.quaternion).add(cloth.position);target.y=Math.max(.048,target.y);turned.setFromEuler(EULER.set(p.tilt+p.palm,lead*.9+m.drift*.35,0,'YXZ')).multiply(own.setFromAxisAngle(UPWARD,-d*p.inward));pole.set(p.ex*d,p.ey,p.ez).applyAxisAngle(UPWARD,lead*.6);
   if(d===m.hand&&m.pat>0&&f.quarry){const g=smooth(0,1,m.pat),far=Math.hypot(f.quarry.x,f.quarry.z)||1,x=f.quarry.x/far,z=Math.max(-.1,f.quarry.z/far);target.lerp(pivot.set(SHOULDER[0]*d+x*.33,WRIST[1]-.012+.07*Math.sin(Math.PI*m.pat),SHOULDER[2]+z*.33),g);turned.slerp(own.setFromEuler(EULER.set(0,Math.atan2(x,z)*.85,0,'YXZ')),g);}
   r.reach('arm'+k,target,pole,turned);
  });
 },
};

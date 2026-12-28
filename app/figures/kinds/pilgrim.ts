import * as THREE from 'three';
import {bipedLimbs,plantFeet} from '../biped.ts';
import type {Beat,Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import type {Rig} from '../rig.ts';
import {smooth} from '../sculpt.ts';
import {GRIP,HAT,HEEL,HEM,STAFF,body} from './_pilgrim-body.ts';

/** 枯枝の巡礼. A staff that took root walks, and the one it grew through follows: staff, foot, foot. Boughs bent back
 * are a bow: when they fold away he comes, when he hangs on the staff you go. */
type Attitude={
 /** Middle of the pelvis; forward lean of the trunk, its tilt and its turn, in degrees. */pelvis:number[];trunk:number[];
 /** Pitch and tilt of the log against the world. */head:number[];/** Pitch (front edge down) and tilt of the hat, its shift from the head, and 1 when it hangs on the staff. */hat:number[];
 /** Degrees by which the two fronts of the coat open. */doors:number[];/** 1 on his knees. */kneel:number[];
 /** Left wrist; how closed the hand is; 1 when it holds the staff at that distance from the tip. */left:number[];fist:number[];holds:number[];
 /** Foot of the staff, the point its grip leans towards, 1 while its foot is set down step by step. */tip:number[];grip:number[];steps:number[];
 /** Boughs link by link: tilt from the upright in degrees, to his left and forward. */main:number[];fork:number[];second:number[];
 /** Trembling of the last links in degrees. */shiver:number[];
};
type Channel=keyof Attitude;
/** Tired: he hangs from the staff, the boughs droop. Everything else is told as a difference from this. */
const WALK:Attitude={pelvis:[-.012,.930,-.095],trunk:[14,-2,0],head:[7,3],hat:[0,1.5,0,0,0,0],doors:[0,0],kneel:[0],left:[.248,.835,.060],fist:[.22],holds:[0,1.32],tip:[-.31,0,.05],grip:[-.325,1.10,.20],steps:[1],main:[9,-6, 4,9, -46,60],fork:[40,2, 62,16],second:[-22,4, -56,34, -78,62],shiver:[1.5]};
/** Noticed: straight up, as if sap had risen; hat back, the split wood against the black of its underside, the coat open. */
const OPEN:Partial<Attitude>={pelvis:[0,.968,-.045],trunk:[1,0,0],head:[-9,-3],hat:[-15,-2,0,.012,-.03,0],doors:[21,-21],left:[.300,.900,.075],fist:[-.10],tip:[-.33,0,.13],grip:[-.325,1.12,.13],main:[2,-4, -7,3, 8,-5],second:[-13,-3, -27,2, -20,8],fork:[30,-8, 48,-2],shiver:[0]};
const DRAWN:Partial<Attitude>={pelvis:[0,.800,-.075],trunk:[16,0,0],head:[34,0],hat:[40,0,0,0,-.01,0],doors:[12,-12],left:[0,0,0],fist:[1],holds:[1,.965],tip:[-.05,0,.40],grip:[-.05,1.10,.385],steps:[0],main:[8,-42, 10,-104, 4,-168],second:[-10,-38, -14,-112, -12,-150],fork:[34,-58, 44,-126],shiver:[0]};
const RUSH:Partial<Attitude>={pelvis:[.02,.830,-.140],trunk:[25,3,0],head:[34,0],hat:[40,2,0,0,-.03,0],doors:[14,-14],left:[.245,1.02,.30],fist:[.75],tip:[-.29,.02,-.47],grip:[-.285,.93,.17],steps:[0],main:[-3,12, -2,27, -4,41],second:[-8,16, -12,34, -10,48],fork:[24,10, 34,26],shiver:[.5]};
/** The last metre: they close round the one in front. */
const GRASP:Partial<Attitude>={main:[2,14, 2,52, -14,160],second:[-3,20, 4,66, 14,120],fork:[16,14, 10,70],left:[.20,1.36,.36],fist:[.2]};
/** Spent: he hangs on the staff with both hands, the boughs over his face. */
const SPENT:Partial<Attitude>={pelvis:[0,.860,-.300],trunk:[50,0,0],head:[62,0],hat:[-52,14,.05,-.10,-.17,0],doors:[4,-4],left:[0,0,0],fist:[1],holds:[1,1.34],grip:[-.05,1.08,.36],main:[-4,20, -8,38, -2,164],second:[-2,24, 8,46, 4,172],fork:[14,24, 14,150],shiver:[2.4]};
const FOLLOW:Partial<Attitude>={pelvis:[.01,.860,-.130],trunk:[20,2,0],head:[6,0],hat:[4,2,0,0,-.03,0],doors:[8,-8],left:[.245,1.00,.26],fist:[.5],tip:[-.29,.02,-.47],grip:[-.285,.95,.17],steps:[0],shiver:[.8]};
/** Strings cut: on his knees, the hat on its edge before the face, dead wood fallen down his back. */
const STRUCK:Partial<Attitude>={pelvis:[.02,.330,-.180],trunk:[70,-5,4],head:[96,0],hat:[78,5,.02,-.17,.02,0],doors:[-16,16],kneel:[1],left:[.27,.045,.20],fist:[.35],tip:[-.34,0,.43],grip:[-.41,.90,-.22],steps:[0],main:[30,-104, 60,-128, 96,-10],second:[-30,-100, -70,-118, -92,10],fork:[60,-90, 92,-40],shiver:[0]};
/** A wayside grave: the staff upright, the hat on top of it, below a heap of cloth and dead wood. */
const GRAVE:Partial<Attitude>={pelvis:[.03,.170,-.200],trunk:[52,-20,-10],head:[104,12],hat:[7,-9,0,0,0,1],doors:[-20,20],kneel:[1],left:[.25,.045,.16],fist:[.5],tip:[-.08,0,.14],grip:[-.095,1.11,.13],steps:[0],main:[70,-88, 118,60, 40,82],second:[-88,-60, -96,74, -14,92],fork:[92,30, 60,72],shiver:[0]};
const GIVEN_UP:Partial<Attitude>={pelvis:[-.012,.895,-.105],trunk:[25,-3,0],head:[34,4],hat:[24,2,0,0,-.03,0],doors:[-15,15],shiver:[0]};

const FEET=[{x:.10,z:-.045,phase:.33},{x:-.10,z:-.045,phase:.66}],PACE=gait(.89,.147,.44,.06),WINDUP=.65,RUSHING=1.10,WHOLE=3.6;
const beat=(time:number):{beat:Beat;into:number}=>{const t=Math.max(0,time)%WHOLE;return t<WINDUP?{beat:'windup',into:t}:t<WINDUP+RUSHING?{beat:'rush',into:t-WINDUP}:{beat:'recover',into:t-WINDUP-RUSHING};};
/** Seconds in which what was gives way to what is, and which parts keep their own time: a bow is drawn slowly and let go at once. */
const TURNS:Record<string,number>={sleep:.3,patrol:.55,search:.45,suspect:.22,startle:.12,chase:.14,windup:.12,rush:.15,recover:.20,trace:.15,look:.30,giveup:.45,stunned:.16};
const OWN:Record<string,Partial<Record<Channel,readonly [number,number]>>>={windup:{main:[.02,.42],second:[.06,.44],fork:[.10,.44],hat:[.04,.22],doors:[.02,.20]},recover:{main:[.02,.30],second:[.06,.34],fork:[.04,.32],hat:[.02,.26]}};
type Memory={key:string;since:number;t:number;last:Attitude|null;from:Attitude|null;/** Foot of the staff in the world. */foot:{x:number;z:number;fx:number;fz:number;swing:number;poke:number}|null};
const memories=new WeakMap<Rig,Memory>(),copy=(a:Attitude)=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,[...v]])) as Attitude;
const towards=(a:Attitude,b:Partial<Attitude>,w:number,only?:readonly Channel[])=>{if(w<=0)return;for(const k of only??Object.keys(b) as Channel[]){const to=b[k];if(to)to.forEach((x,i)=>{a[k][i]+=(x-a[k][i])*w;});}};
const D=Math.PI/180,UP=new THREE.Vector3(0,1,0),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),q4=new THREE.Quaternion(),e1=new THREE.Euler(),m1=new THREE.Matrix4(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),axis=new THREE.Vector3(),tip=new THREE.Vector3(),grip=new THREE.Vector3(),along=new THREE.Vector3(),wrist=new THREE.Vector3(),pole=new THREE.Vector3();
/** One bump in the cycle, beginning at a footfall. */
const bump=(f:Frame,phase:number,width=.42)=>{const a=(f.stride.phase+phase)%1;return a<width?Math.sin(Math.PI*a/width)*f.stride.moving:0;};
/** Turn that tips the upright by so many degrees to the left and forward. */
const tilt=(x:number,z:number,out:THREE.Quaternion)=>{const a=Math.hypot(x,z);return a<1e-4?out.identity():out.setFromAxisAngle(axis.set(z/a,0,-x/a),a*D);};
const frameTurn=(r:Rig,name:string,out:THREE.Quaternion)=>out.setFromRotationMatrix(r.frames[r.names.indexOf(name)]);

/** The staff's own footfall. It is no foot of the body, so the stride does not know it: it is set down in the world a
 * third of a cycle before the left foot and stays there while he hangs past it. */
function plantStaff(f:Frame,m:Memory,home:readonly number[],poke:number,out:THREE.Vector3){
 const w=f.stride,s=w.size,yaw=f.e.facing+(f.e.gaze??0)-f.lead,sin=Math.sin(yaw),cos=Math.cos(yaw),p=f.e.position,duty=PACE.duty(w.speed),at=w.phase,to=(x:number,z:number):[number,number]=>[p.x+(x*cos+z*sin)*s,p.z+(z*cos-x*sin)*s];
 if(!m.foot){const [x,z]=to(home[0],home[2]);m.foot={x,z,fx:x,fz:z,swing:-1,poke:1};}
 const k=m.foot,here=()=>{const dx=(k.x-p.x)/s,dz=(k.z-p.z)/s;out.set(dx*cos-dz*sin,0,dx*sin+dz*cos);};here();
 const walking=w.moving>.25,far=Math.hypot(out.x-home[0],out.z-home[2]);
 if(k.swing<0&&(walking?at>=duty||far>.46:far>.10)){k.swing=0;k.fx=k.x;k.fz=k.z;k.poke=-k.poke;}
 if(k.swing>=0){
  k.swing=walking?Math.min(1,Math.max(k.swing,at>=duty?(at-duty)/(1-duty):1)):Math.min(1,k.swing+f.dt/.26);const v=walking?Math.min(.42,w.speed*duty/PACE.cadence(w.speed)/2):0,q=smooth(0,1,k.swing),[tx,tz]=to(home[0]+poke*k.poke+w.aside*v,home[2]+w.ahead*v);
  k.x=k.fx+(tx-k.fx)*q;k.z=k.fz+(tz-k.fz)*q;here();out.y=(walking?.085:.03)*Math.sin(Math.PI*k.swing);if(k.swing>=1)k.swing=-1;
 }
}
/** What he would be doing now if he had been doing it for a while. */
function intent(f:Frame):Attitude{
 const a=copy(WALK),w=f.stride,go=w.moving,run=w.run,down=Math.max(bump(f,.33),bump(f,.66)),pull=bump(f,0,.40);
 if(f.read==='chase'&&f.beat){
  towards(a,f.beat==='windup'?DRAWN:f.beat==='rush'?RUSH:SPENT,1);
  if(f.beat==='rush'){const low=f.quarry?Math.max(0,1.62-f.quarry.y):0;towards(a,GRASP,f.near);a.main[3]+=34*low*f.near;a.second[3]+=34*low*f.near;a.pelvis[1]+=.022*Math.sin((w.phase*2+.1)*Math.PI*2)*go;}
  // The back heaves; nothing else about him has any strength left.
  if(f.beat==='recover'){const heave=Math.sin(f.t*1.6*Math.PI*2);a.pelvis[1]+=.020*heave-.02*down;a.trunk[0]+=2.6*heave;}
 }else if(f.read==='trace'){towards(a,FOLLOW,1);a.pelvis[1]+=.02*Math.sin((w.phase*2+.1)*Math.PI*2)*go;}
 else if(f.read==='stunned')towards(a,STRUCK,1);
 else{
  // Pulled up on the beat of the staff, let down on the two others.
  a.pelvis[1]+=(.030*pull-.035*down)*go;a.pelvis[0]-=.028*pull;a.trunk[0]+=(3.5*down-3*pull)*go;a.trunk[2]-=(9*pull-4*bump(f,.33))*go;a.head[1]+=2.5*pull;a.hat[1]+=1.2*pull;
  a.left[2]+=(.10*Math.sin((w.phase+.15)*Math.PI*2)-.02)*go*(1-run);a.left[1]+=.012*pull;
  for(const b of [a.main,a.fork,a.second])for(let i=1;i<b.length;i+=2)b[i]+=(2.2*down-1.8*pull)*(i>1?1.6:.6)*f.idle;
  const o=f.felt&&f.read==='suspect'?0:f.open;
  if(o>0){const rise=(from:number)=>smooth(from,from+.52,o);towards(a,OPEN,o,['pelvis','trunk','left','fist','tip','grip','shiver','doors']);towards(a,OPEN,rise(.30),['head','hat']);towards(a,OPEN,rise(0),['main']);towards(a,OPEN,rise(.24),['second']);towards(a,OPEN,rise(.48),['fork']);}
  // Touched in the dark: nothing turns; what is nearer to the place goes out to it, the hand or the staff.
  if(f.felt&&f.read==='suspect'&&f.quarry){const x=f.quarry.x,z=f.quarry.z,far=Math.max(.01,Math.hypot(x,z)),k=smooth(0,.30,f.since);if(x>-.2)towards(a,{left:[.19+.30*Math.max(0,x/far),.96,Math.max(.05,.42*z/far)],fist:[-.55]},k);else towards(a,{tip:[-.42,0,.36*z/far]},k);}
  if(f.read==='giveup')towards(a,GIVEN_UP,1);
  if(f.sleep>0){const s=f.sleep,part=(from:number,to:number)=>smooth(from,to,s);towards(a,GRAVE,part(.05,.80),['pelvis','trunk','head','kneel','left','fist']);towards(a,GRAVE,part(.10,.70),['tip','grip','steps']);towards(a,GRAVE,part(.18,.42),['hat']);towards(a,GRAVE,part(0,.72),['main','shiver']);towards(a,GRAVE,part(.04,.80),['second']);towards(a,GRAVE,part(.08,.88),['fork']);towards(a,GRAVE,part(.05,.30),['doors']);}
 }
 a.shiver[0]*=f.beat==='recover'?1:f.idle;return a;
}
/** Every change of mind starts from where he is and is over after a fixed time: no part ever jumps, and still is still. */
function settle(f:Frame,m:Memory,a:Attitude){
 const key=f.beat&&f.read==='chase'?f.beat:f.read,gone=Math.abs(f.t-m.t)>.25;m.t=f.t;m.since+=f.dt;
 if(gone||!m.last){m.from=null;m.since=9;m.foot=null;}
 else if(key!==m.key){const from=copy(m.last);for(const k of Object.keys(a) as Channel[])a[k].forEach((x,i)=>{from[k][i]-=x;});m.from=from;m.since=f.dt;}
 m.key=key;
 if(m.from){let left=false;for(const k of Object.keys(a) as Channel[]){const [from,to]=OWN[key]?.[k]??[0,m.last&&m.last.kneel[0]>.5&&key!=='stunned'&&f.sleep<=0?.6:TURNS[key]??.2],w=1-smooth(from,to,m.since);if(w>0){left=true;m.from[k].forEach((x,i)=>{a[k][i]+=x*w;});}}if(!left)m.from=null;}
 m.last=copy(a);
}
/** Turns a chain of boughs so that every link stands at its own angle to the upright, whatever the back does. */
function boughs(f:Frame,first:string,angles:number[],shiver:number,shift:number){
 const r=f.rig,n=angles.length/2;frameTurn(r,first==='fork'?'main0':'chest',q1).invert();if(f.lead&&first!=='fork')q1.multiply(q2.setFromAxisAngle(UP,f.lead*.3));
 for(let i=0;i<n;i++){const shake=i&&!(first==='second'&&i===2)?shiver*Math.sin((f.t*(f.beat==='recover'?3:4.5)+shift+i*.31)*Math.PI*2)*(i===n-1?1:.45):0;tilt(angles[i*2]+shake*.6,angles[i*2+1]+shake,q3);r.bone(first+i).quaternion.copy(q1).multiply(q3);q1.copy(q3).invert();if(!i&&f.lead)q1.multiply(q2.setFromAxisAngle(UP,f.lead*.3));}
}
/** Orientation whose y lies along `d` and whose z points away from `from`. */
function holdStaff(d:THREE.Vector3,from:THREE.Vector3,at:THREE.Vector3,out:THREE.Quaternion){v3.copy(at).sub(from);v3.addScaledVector(d,-v3.dot(d));if(v3.lengthSq()<1e-4)v3.set(0,0,1).addScaledVector(d,-d.z);v3.normalize();return out.setFromRotationMatrix(m1.makeBasis(v2.crossVectors(d,v3),d,v3));}

export const pilgrim:Design={
 variants:2,build:body,beat:e=>beat(e.traitTime),feet:FEET,walk:PACE,
 joints(r){bipedLimbs(r);for(const {name,tip:at,a} of HEM)r.spring([name,name+'b'],at,{stiff:9,keep:.88,gravity:7,limit:1.15,floor:.02,legs:Math.abs(Math.cos(a))>.3?.06:undefined});},
 pose(f){
  const r=f.rig,b=(n:string)=>r.bone(n),w=f.stride;let m=memories.get(r);if(!m)memories.set(r,m={key:'',since:9,t:-9,last:null,from:null,foot:null});
  const a=intent(f);settle(f,m,a);
  const [lean,side,twist]=a.trunk.map(x=>x*D),kneel=a.kneel[0],hips=b('hips');
  // The pelvis never rises beyond what a loaded leg can span.
  let y=a.pelvis[1];const span=r.span('legL')*.995,ankle=r.joint('footL').y;w.feet.forEach((foot,i)=>{const flat=Math.hypot(foot.z-a.pelvis[2],foot.x-(i?-.1:.1)-a.pelvis[0]),most=.03+ankle+foot.y+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.05,span*span-flat*flat));if(most<y)y+=(most-y)*foot.bear*(1-kneel);});
  hips.position.set(a.pelvis[0],y,a.pelvis[2]);hips.rotation.set(lean*.45,twist*.4+f.lead*.10,side*.5);b('spine').rotation.set(lean*.28,twist*.3+f.lead*.12,side*.3);b('chest').rotation.set(lean*.27,twist*.3+f.lead*.13,side*.2);
  const nod=a.head[0]*D-lean;b('neck').rotation.set(nod*.45,f.lead*.25,a.head[1]*D*.4);b('head').rotation.set(nod*.55,f.lead*.40,a.head[1]*D*.6);
  b('doorL').rotation.y=a.doors[0]*D;b('doorR').rotation.y=a.doors[1]*D;r.solve();
  // Dead wood stands to the world, not to the back it grew through.
  boughs(f,'main',a.main,a.shiver[0],f.own);boughs(f,'second',a.second,a.shiver[0],f.own+.37);r.solve();boughs(f,'fork',a.fork,a.shiver[0],f.own+.61);
  // The staff, and the hand that cannot let go of it.
  tip.fromArray(a.tip);if(a.steps[0]>.001){plantStaff(f,m,a.tip,f.read==='search'?.17:0,v1);v1.y+=a.tip[1];const lag=v1.z-a.tip[2];tip.lerp(v1,a.steps[0]);a.grip[2]+=lag*.42*a.steps[0];a.grip[0]+=(v1.x-a.tip[0])*.45*a.steps[0];}else m.foot=null;
  along.fromArray(a.grip).sub(tip).normalize();grip.copy(tip).addScaledVector(along,GRIP);r.at('armR',v1);holdStaff(along,v1,grip,q4);b('staff').position.copy(grip);b('staff').quaternion.copy(q4);
  // Hat: on the head, or hung on the end of the staff.
  const hat=b('hat'),hung=a.hat[5];r.at('head',v1,HAT);v1.x+=a.hat[2];v1.y+=a.hat[3];v1.z+=a.hat[4];if(hung>0)v1.lerp(v2.copy(tip).addScaledVector(along,STAFF).add(v3.set(.012,-.205,-.012)),hung);hat.position.copy(v1);hat.quaternion.setFromEuler(e1.set(a.hat[0]*D,f.lead*.95,a.hat[1]*D,'YXZ'));
  r.solve();
  wrist.fromArray(HEEL).applyQuaternion(q4).add(grip);r.reach('armR',wrist,pole.set(-.55,-.55,-.65));
  wrist.fromArray(a.left);const holds=a.holds[0];
  if(holds>0){
   // Palm to the wood, thumb up, fingers across it.
   r.at('armL',v1);v2.copy(tip).addScaledVector(along,a.holds[1]);v3.copy(v2).sub(v1);v3.addScaledVector(along,-v3.dot(along)).normalize();const out=axis.crossVectors(along,v3);q3.setFromRotationMatrix(m1.makeBasis(out,v3.negate(),along));v2.sub(v1.set(-.030,-.078,.004).applyQuaternion(q3));wrist.lerp(v2,holds);
  }
  r.reach('armL',wrist,pole.set(.45,-.5,-.75));if(holds>0){frameTurn(r,'foreL',q1);b('handL').quaternion.slerp(q1.invert().multiply(q3),holds);}
  const close=a.fist[0];if(close<0)b('handL').rotation.x-=close*-.5;b('handL-fingers').rotation.z=close*1.25;b('handL-tips').rotation.z=.12+Math.max(0,close)*1.35;b('handL-thumb').rotation.set(close*.35,0,Math.max(0,close)*.5);
  plantFeet(f,{order:['L','R'],knees:.10,turnout:.12});
  if(kneel>0)for(const [k,d] of [['L',1],['R',-1]] as const){const i=d>0?0:1,foot=w.feet[i];v1.set(foot.x,foot.y+ankle,foot.z).lerp(v2.set(d*.13,.055,a.pelvis[2]-.20-(d>0?.03:0)),kneel);r.reach('leg'+k,v1,pole.set(d*.35,-.3*kneel,1),q2.setFromEuler(e1.set(foot.pitch*(1-kneel)+1.25*kneel,d*.12,0,'XYZ')));}
 },
};

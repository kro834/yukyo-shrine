import * as THREE from 'three';
import {bipedLimbs} from '../biped.ts';
import type {Beat,Design,Frame} from '../figure.ts';
import {gait} from '../gait.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {mix,smooth} from '../sculpt.ts';
import {GRIP,HAT,HEEL,HEM,STAFF,body} from './_pilgrim-body.ts';

/** 枯枝の巡礼. A staff that took root walks, and the one it grew through follows: staff, foot, foot. Boughs bent back
 * are a bow: when they fold away he comes, when he hangs on the staff you go. */
type Attitude={
 /** Middle of the pelvis; forward lean of the trunk, its tilt and its turn, in degrees. */pelvis:number[];trunk:number[];
 /** Pitch and tilt of the log against the world. */head:number[];/** Pitch (front edge down) and tilt of the hat, its shift from the head, 1 when it hangs on the staff, and its turn on its own axis in degrees. */hat:number[];
 /** Degrees by which the two fronts of the coat open, and 1 when the left one is wrapped over the right and hides the white. */doors:number[];/** 1 on his knees. */kneel:number[];
 /** Left wrist; how closed the hand is; 1 when it holds the staff at that distance from the tip. */left:number[];fist:number[];holds:number[];
 /** Foot of the staff, the point its grip leans towards, 1 while its foot is set down step by step. */tip:number[];grip:number[];steps:number[];
 /** Boughs link by link: tilt from the upright in degrees, to his left and forward. */main:number[];fork:number[];second:number[];
 /** Trembling of the last links in degrees. */shiver:number[];
};
type Channel=keyof Attitude;
/** Tired: he hangs from the staff, the boughs droop. Everything else is told as a difference from this. */
const WALK:Attitude={pelvis:[-.012,.915,-.095],trunk:[15,-2,0],head:[7,3],hat:[0,1.5,0,0,0,0,0],doors:[0,0,0],kneel:[0],left:[.248,.835,.060],fist:[.22],holds:[0,1.32],tip:[-.31,0,.05],grip:[-.325,1.10,.20],steps:[1],main:[9,-6, 4,9, -46,60],fork:[35,8, 44,50],second:[-20,4, -50,32, -66,60],shiver:[1.5]};
/** Noticed: straight up, as if sap had risen; hat back, the split wood against the black of its underside, the coat open. */
const OPEN:Partial<Attitude>={pelvis:[-.022,.935,-.055],trunk:[1,-3,0],head:[-9,-3],hat:[-15,-2,0,.012,-.03,0,0],doors:[21,-21,0],left:[.300,.900,.075],fist:[-.10],tip:[-.33,0,.13],grip:[-.325,1.12,.13],main:[2,-4, -7,3, 11,-7],second:[-13,-3, -27,2, -20,8],fork:[25,-4, 40,2],shiver:[0]};
const DRAWN:Partial<Attitude>={pelvis:[0,.695,-.055],trunk:[21,0,0],head:[34,0],hat:[40,0,0,0,-.04,0,0],doors:[6,-6,0],left:[0,0,0],fist:[1],holds:[1,.965],tip:[-.05,0,.38],grip:[-.05,1.10,.36],steps:[0],main:[6,0, 14,-136, 8,-176],second:[-12,-9, -28,-126, -10,-172],fork:[75,-47, 20,-168],shiver:[0]};
const RUSH:Partial<Attitude>={pelvis:[.02,.840,-.090],trunk:[28,3,0],head:[32,0],hat:[40,2,0,0,-.06,0,0],doors:[8,-8,0],left:[.285,1.00,.20],fist:[.75],tip:[-.29,.02,-.46],grip:[-.285,.93,.17],steps:[0],main:[-3,14, -2,30, -6,44],second:[-8,16, -12,34, -10,48],fork:[24,10, 34,26],shiver:[.5]};
/** The last metre: they close round the one in front. */
const GRASP:Partial<Attitude>={main:[2,14, 2,52, -14,160],second:[-3,20, 4,66, 14,120],fork:[16,14, 10,70],left:[.27,1.24,.27],fist:[-.25]};
/** Spent: he hangs on the staff with both hands, the boughs over his face. */
const SPENT:Partial<Attitude>={pelvis:[0,.860,-.150],trunk:[50,0,0],head:[66,0],hat:[-52,14,.05,-.10,-.17,0,0],doors:[4,-4,0],left:[0,0,0],fist:[1],holds:[1,.95],tip:[-.16,0,.05],grip:[-.05,1.09,.24],main:[-2,-12, -12,55, -4,174],second:[-4,-10, 10,66, 2,178],fork:[30,36, -14,168],shiver:[2.4]};
const FOLLOW:Partial<Attitude>={pelvis:[.01,.865,-.105],trunk:[20,2,0],head:[6,0],hat:[4,2,0,0,-.03,0,0],doors:[8,-8,0],left:[.300,.92,.10],fist:[.4],tip:[-.29,.02,-.47],grip:[-.285,.95,.17],steps:[0],shiver:[.8]};
/** He has lost them: both hands on the staff before him, the boughs spread like something that listens; only the hat turns. */
const LISTEN:Partial<Attitude>={pelvis:[0,.915,-.095],trunk:[11,0,0],head:[2,0],hat:[0,0,0,0,0,0,0],doors:[6,-6,0],left:[0,0,0],fist:[1],holds:[1,1.31],tip:[-.05,0,.33],grip:[-.05,1.11,.30],steps:[0],main:[3,-4, 10,-6, 26,-12],second:[-25,0, -38,6, -26,16],fork:[42,4, 48,12],shiver:[0]};
/** Strings cut: on his knees, the hat on its edge before the face, dead wood fallen down his back. */
const STRUCK:Partial<Attitude>={pelvis:[.02,.330,-.250],trunk:[64,-5,4],head:[118,0],hat:[80,5,.02,-.04,-.03,0,170],doors:[0,0,1],kneel:[1],left:[.27,.052,.20],fist:[0],tip:[-.31,0,.30],grip:[-.37,.96,-.04],steps:[0],main:[24,-92, 30,-156, 30,-165],second:[-14,-100, -34,-126, -50,-130],fork:[18,-56, 12,-168],shiver:[0]};
/** A wayside grave: the staff upright, the hat on top of it, below a heap of cloth and dead wood. */
const GRAVE:Partial<Attitude>={pelvis:[-.02,.225,-.280],trunk:[86,-22,-6],head:[116,-24],hat:[7,-9,0,0,0,1,0],doors:[0,0,1],kneel:[1],left:[.19,.075,.02],fist:[-.1],tip:[-.05,0,.17],grip:[-.135,1.11,.10],steps:[0],main:[60,-92, -30,-157, -40,86],second:[-67,-97, -128,-64, -150,-30],fork:[50,-124, -60,-104],shiver:[0]};
const GIVEN_UP:Partial<Attitude>={pelvis:[-.012,.895,-.150],trunk:[27,-3,0],head:[34,4],hat:[24,2,0,0,-.05,0,0],doors:[-15,15,0],shiver:[0]};

/** A loaded foot is let go before it is farther off than the corridor allows, in a corner too. */
const FEET=[{x:.10,z:-.085,phase:.33},{x:-.10,z:-.085,phase:.66}],PACE={...gait(.89,.147,.44,.06,{plant:.33}),reach:.315},WINDUP=.65,RUSHING=1.10,WHOLE=3.6;
const beat=(time:number):{beat:Beat;into:number}=>{const t=Math.max(0,time)%WHOLE;return t<WINDUP?{beat:'windup',into:t}:t<WINDUP+RUSHING?{beat:'rush',into:t-WINDUP}:{beat:'recover',into:t-WINDUP-RUSHING};};
/** Seconds in which what was gives way to what is, and which parts keep their own time: a bow is drawn slowly and let go at once. */
const TURNS:Record<string,number>={sleep:.3,patrol:.55,search:.45,suspect:.22,startle:.12,chase:.14,windup:.12,rush:.15,recover:.20,trace:.15,look:.30,giveup:.45,stunned:.16};
const OWN:Record<string,Partial<Record<Channel,readonly [number,number]>>>={rush:{main:[0,.132],second:[.01,.13],fork:[.01,.13]},windup:{main:[.02,.32],second:[.03,.33],fork:[.02,.36],hat:[.04,.22],doors:[.02,.20]},recover:{main:[0,.17],second:[.01,.18],fork:[0,.17],trunk:[.06,.30],hat:[.02,.26],tip:[0,.27],grip:[0,.27]},stunned:{trunk:[0,.13],pelvis:[0,.14],main:[0,.12],second:[0,.12],fork:[0,.13],tip:[0,.18],grip:[0,.18],hat:[0,.185]}};
/** How much later each link of a bough starts. A whip goes from the root outward; folding away, the ends turn down first,
 * or they would sweep the whole corridor. */
const LAG:Record<string,Partial<Record<Channel,readonly number[]>>>={rush:{main:[0,.028,.056],second:[0,.028,.056],fork:[.02,.048]},windup:{main:[.08,.11,0],second:[.08,.11,0],fork:[.09,0]},recover:{main:[.12,.10,0],second:[.12,.10,0],fork:[.10,0]},trace:{main:[0,.02,.10],second:[0,.04,.10],fork:[.03,.10]},stunned:{main:[.06,.03,0],second:[.06,.03,0],fork:[.05,0]}},WOOD=new Set<string>(['main','fork','second']);
type Place={x:number;y:number;z:number};
type Memory={key:string;since:number;/** Seconds the change takes at least: longer the deeper he knelt, fixed when it begins, or the rest of the way would snap. */rise:number;t:number;last:Attitude|null;from:Attitude|null;/** Foot of the staff in the world. */foot:{x:number;z:number;fx:number;fz:number;swing:number;time:number;armed:boolean;poke:number}|null;/** Where he was; how far his feet have come home since he stopped, now and one picture ago; where each foot is, and how far
  * that is from its footfall, in the world. */x:number;z:number;rest:number;before:number;stood:Place[];off:Place[]};
const memories=new WeakMap<Rig,Memory>(),hems=new WeakMap<Rig,SpringTuning[]>(),copy=(a:Attitude)=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,[...v]])) as Attitude;
const towards=(a:Attitude,b:Partial<Attitude>,w:number,only?:readonly Channel[])=>{if(w<=0)return;for(const k of only??Object.keys(b) as Channel[]){const to=b[k];if(to)to.forEach((x,i)=>{a[k][i]+=(x-a[k][i])*w;});}};
const D=Math.PI/180,UP=new THREE.Vector3(0,1,0),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),q4=new THREE.Quaternion(),e1=new THREE.Euler(),m1=new THREE.Matrix4(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),axis=new THREE.Vector3(),tip=new THREE.Vector3(),grip=new THREE.Vector3(),along=new THREE.Vector3(),wrist=new THREE.Vector3(),pole=new THREE.Vector3();
/** A left hand that lies on the floor, palm down. */
const FLAT=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,.25,Math.PI/2)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+.12,0,0)));
/** A link that hangs down can be told as a turn forward or back. Takes the one from which the new place is nearer; links
 * that are less than `keep` degrees from the upright are left as they are. */
const nearer=(from:number[],to:number[],keep:number)=>{for(let i=0;i<from.length;i+=2){const l=Math.hypot(from[i],from[i+1]),k=1-360/Math.max(1,l),x=from[i]*k,z=from[i+1]*k;if(l>keep&&Math.hypot(x-to[i],z-to[i+1])<Math.hypot(from[i]-to[i],from[i+1]-to[i+1])){from[i]=x;from[i+1]=z;}}};
/** One bump in the cycle, beginning at a footfall. */
const bump=(f:Frame,phase:number,width=.42)=>{const a=(f.stride.phase+phase)%1;return a<width?Math.sin(Math.PI*a/width)*f.stride.moving:0;};
/** Turn that tips the upright by so many degrees to the left and forward. */
const tilt=(x:number,z:number,out:THREE.Quaternion)=>{const a=Math.hypot(x,z);return a<1e-4?out.identity():out.setFromAxisAngle(axis.set(z/a,0,-x/a),a*D);};
const frameTurn=(r:Rig,name:string,out:THREE.Quaternion)=>out.setFromRotationMatrix(r.frames[r.names.indexOf(name)]);

/** A place on the floor as he sees it, forward z and left x in his own measure, and back again. The body turns later than
 * `facing`, and only the stride remembers by how much once that is more than `lead` may be. */
const heading=(f:Frame)=>f.yaw,
 seen=(f:Frame,x:number,z:number):[number,number]=>{const s=f.stride.size,a=heading(f),dx=(x-f.e.position.x)/s,dz=(z-f.e.position.z)/s;return [dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)];},
 inWorld=(f:Frame,x:number,z:number):[number,number]=>{const s=f.stride.size,a=heading(f);return [f.e.position.x+(x*Math.cos(a)+z*Math.sin(a))*s,f.e.position.z+(z*Math.cos(a)-x*Math.sin(a))*s];};
/** The staff's own footfall. It is no foot of the body, so the stride does not know it: it is set down in the world a
 * third of a cycle before the left foot and stays there while he hangs past it. */
function plantStaff(f:Frame,m:Memory,home:readonly number[],poke:number,out:THREE.Vector3){
 const w=f.stride,duty=PACE.duty(w.speed),at=w.phase;
 if(!m.foot){const [x,z]=inWorld(f,home[0],home[2]);m.foot={x,z,fx:x,fz:z,swing:-1,time:.2,armed:false,poke:1};}
 const k=m.foot,here=()=>{const [x,z]=seen(f,k.x,k.z);out.set(x,0,z);};here();
 const walking=m.rest<=0&&w.moving>0,far=Math.hypot(out.x-home[0],out.z-home[2]),pace=PACE.cadence(w.speed);if(k.swing<0&&at<duty)k.armed=true;
 if(k.swing<0&&(walking?k.armed&&at>=duty||far>.46:far>.10)){k.swing=0;k.fx=k.x;k.fz=k.z;k.poke=-k.poke;k.armed=false;k.time=walking?Math.max(.5*(1-duty),at>=duty?1-at:0)/pace:.14;}
 if(k.swing>=0){
  k.swing=Math.min(1,k.swing+f.dt/(walking?k.time:Math.min(k.time,.14)));const v=walking?Math.min(.42,w.speed*duty/pace/2):0,q=smooth(0,1,k.swing),[tx,tz]=inWorld(f,home[0]+poke*k.poke+w.aside*v,home[2]+w.ahead*v);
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
  if(f.felt&&f.read==='suspect'&&f.quarry){const x=f.quarry.x,z=f.quarry.z,far=Math.max(.01,Math.hypot(x,z)),k=smooth(0,.30,f.since);if(x>-.2)towards(a,{left:[Math.max(.17,.39*x/far),.96,Math.max(.05,.39*z/far)],fist:[-.55]},k);else towards(a,{tip:[-.42,0,.36*z/far]},k);}
  if(f.read==='look')towards(a,LISTEN,1);else if(f.read==='giveup')towards(a,GIVEN_UP,1);
  if(f.sleep>0){const s=f.sleep,part=(from:number,to:number)=>smooth(from,to,s);towards(a,GRAVE,part(.05,.80),['pelvis','trunk','head','kneel','left','fist']);towards(a,GRAVE,part(.10,.70),['tip','grip','steps']);towards(a,GRAVE,part(.18,.42),['hat']);towards(a,GRAVE,part(0,.5),['shiver']);for(const k of ['main','second','fork'] as const)a[k].forEach((x,i)=>{const n=k==='fork'?(i>>1)+1:i>>1;a[k][i]=x+(GRAVE[k]![i]-x)*part(.48-.21*n,.84-.24*n);});towards(a,GRAVE,part(.05,.30),['doors']);}
 }
 a.shiver[0]*=f.beat==='recover'?1:f.idle;return a;
}
/** Dead wood on the back of one who gets up: first it draws in from the side, then link after link stands up, or it would sweep the corridor's wall. Shares of the rise: sideways, then each link. */
const UNFOLD:readonly (readonly number[])[]=[[0,.45],[0,.70],[.25,1],[.35,1]];
/** Every change of mind starts from where he is and is over after a fixed time: no part ever jumps, and still is still.
 * A struck body is not posed until it stirs again, so that gap is no absence: he gets up from his knees. */
function settle(f:Frame,m:Memory,a:Attitude){
 const key=f.beat&&f.read==='chase'?f.beat:f.read,gone=Math.abs(f.t-m.t)>.25&&m.key!=='stunned';m.t=f.t;m.since+=f.dt;
 if(gone||!m.last){m.from=null;m.since=9;m.foot=null;}
 else if(key!==m.key){const from=copy(m.last);for(const k of Object.keys(a) as Channel[]){if(WOOD.has(k))nearer(from[k],a[k],key==='stunned'?100:1);a[k].forEach((x,i)=>{from[k][i]-=x;});}m.from=from;m.since=f.dt;m.rise=key==='stunned'||f.sleep>0?0:.6*m.last.kneel[0];}
 m.key=key;
 if(m.from){let left=false;const unfold=m.rise>.1&&!OWN[key];for(const k of Object.keys(a) as Channel[]){const [from,to]=OWN[key]?.[k]??[0,Math.max(m.rise,TURNS[key]??.2)],lag=LAG[key]?.[k];m.from[k].forEach((x,i)=>{const late=lag?.[i>>1]??0,[start,end]=unfold&&WOOD.has(k)?UNFOLD[i%2?1+(i>>1):0].map(share=>share*m.rise):[from+late,to+late],w=1-smooth(start,end,m.since);if(w>0){left=true;a[k][i]+=x*w;}});}if(!left)m.from=null;}
 m.last=copy(a);
}
/** Turns a chain of boughs so that every link stands at its own angle to the upright, whatever the back does. */
function boughs(f:Frame,first:string,angles:number[],shiver:number,shift:number){
 const r=f.rig,n=angles.length/2;frameTurn(r,first==='fork'?'main0':'chest',q1).invert();if(f.lead&&first!=='fork')q1.multiply(q2.setFromAxisAngle(UP,f.lead*.3));
 for(let i=0;i<n;i++){const shake=i&&!(first==='second'&&i===2)?shiver*Math.sin((f.t*(f.beat==='recover'?3:4.5)+shift+i*.31)*Math.PI*2)*(i===n-1?1:.45):0;tilt(angles[i*2]+shake*.6,angles[i*2+1]+shake,q3);r.bone(first+i).quaternion.copy(q1).multiply(q3);q1.copy(q3).invert();if(!i&&f.lead)q1.multiply(q2.setFromAxisAngle(UP,f.lead*.3));}
}
/** Orientation whose y lies along `d` and whose z points away from `from`. */
function holdStaff(d:THREE.Vector3,from:THREE.Vector3,at:THREE.Vector3,out:THREE.Quaternion){v3.copy(at).sub(from);v3.addScaledVector(d,-v3.dot(d));if(v3.lengthSq()<1e-4)v3.set(0,0,1).addScaledVector(d,-d.z);v3.normalize();return out.setFromRotationMatrix(m1.makeBasis(v2.crossVectors(d,v3),d,v3));}

/** Both legs. A foot that bears stands exactly where it fell; behind him it rolls up onto its toes instead of trailing
 * off. When he stops, his feet leave the common beat and come home at once, one after the other; on his knees the shins lie
 * flat under him. From wherever a foot stood then it walks on: it stays there until its next step takes it back to the beat. */
function legs(f:Frame,m:Memory,a:Attitude,kneel:number){
 // Standing, both feet stay where they are; if he turns on the spot they follow in small steps.
 let hold=false;if(m.rest===1&&m.before===1&&!kneel){const far=Math.max(...m.stood.map((p,i)=>{const [x,z]=seen(f,p.x,p.z);return Math.hypot(x-FEET[i].x,z-FEET[i].z);}));hold=far<.06;if(!hold&&far<.8){m.before=0;m.rest=Math.min(.99,f.dt/.24);}}
 const r=f.rig,ankle=r.joint('footL').y,h=a.pelvis[1]-.05,under=a.pelvis[2]+Math.sqrt(Math.max(.01,.23-h*h))-.425;f.stride.feet.forEach((foot,i)=>{
  const d=i?-1:1,k=i?'R':'L',off=m.off[i],stood=m.stood[i];let [x,z]=seen(f,stood.x,stood.z),y=stood.y,p=foot.pitch;
  if(m.rest>0){
   // What is left of the way is shortened by the share that the time left has lost.
   const from=i?.45:0,to=i?1:.55,was=smooth(from,to,m.before),home=smooth(from,to,m.rest),share=hold?0:was<1?(home-was)/(1-was):1,down=kneel*smooth(0,1,m.rest),lift=.03*Math.min(1,6*Math.hypot(x-FEET[i].x,z-FEET[i].z))*Math.sin(Math.PI*home);
   x=mix(mix(x,FEET[i].x,share),d*.13+a.pelvis[0]*.6,down);z=mix(mix(z,FEET[i].z,share),under-(i?0:.03),down);stood.y*=1-share;y=stood.y+lift;p*=1-home;
  }else{
   if(m.before>0){const [fx,fz]=inWorld(f,foot.x,foot.z),near=Math.hypot(x-foot.x,z-foot.z)<.8?1:0;off.x=(stood.x-fx)*near;off.z=(stood.z-fz)*near;off.y=(y-foot.y)*near;}
   const l=Math.hypot(off.x,off.z),keep=l<1e-4?0:foot.load?Math.max(0,1-.45*f.dt/l):Math.exp(-15*f.dt);off.x*=keep;off.z*=keep;off.y*=Math.exp(-15*f.dt);
   const [fx,fz]=inWorld(f,foot.x,foot.z);[x,z]=seen(f,fx+off.x,fz+off.z);stood.y=y=foot.y+off.y;
  }
  [stood.x,stood.z]=inWorld(f,x,z);
  p+=Math.min(1,7*Math.max(0,-.515-z))*(1-kneel);const heel=p>0?.12:-.045;v1.set(x,y+ankle*Math.cos(p)+heel*Math.sin(p)+.04*smooth(.4,1.1,p),z+heel-heel*Math.cos(p)+ankle*Math.sin(p));
  // Nothing of him is ever farther out than the corridor allows.
  const out=Math.hypot(v1.x,v1.z),most=(foot.load?.528:.50)-.12*Math.max(smooth(0,.2,v1.z),kneel);if(out>most){const k2=(most+(out-most)*.05)/out;v1.x*=k2;v1.z*=k2;v1.y+=(out-most)*.7;}
  v1.y=mix(v1.y,.062,kneel)+(m.rest?.50:.30)*kneel*(1-kneel);
  r.reach('leg'+k,v1,pole.set(d*(.10+.16*kneel),0,1),q2.setFromEuler(e1.set(p*(1-kneel)+2.95*kneel,d*.12,0,'XYZ')));});
}

export const pilgrim:Design={
 variants:2,build:body,beat:e=>beat(e.traitTime),feet:FEET,walk:PACE,
 joints(r){bipedLimbs(r);hems.set(r,HEM.map(({name,tip:at,a})=>{const tune:SpringTuning={stiff:9,keep:.88,gravity:7,limit:Math.cos(a)>.5?.42:Math.cos(a)<-.5?.15:.20,floor:.08,legs:Math.cos(a)<-.5?undefined:.07};r.spring([name,name+'b'],at,tune);return tune;}));},
 /** Bent double he drags the staff along, its foot ahead of him and close above the floor: his hand has grown to it. It tips first and
  * comes down after that, or its foot would have to fly out from under him. */
 bent(f,share){
  const r=f.rig,staff=r.bone('staff');r.at('armR',v1);along.set(0,1,0).applyQuaternion(staff.quaternion).lerp(v2.set(-.04,.16,-1).normalize(),share*(2-share)).normalize();grip.copy(staff.position).lerp(v2.set(v1.x-.05,.27,v1.z+.08),share*share);
  // Its foot slides along the boards while the hand goes down, never through them.
  const steep=Math.min(1,Math.max(.05,(grip.y-.02)/r.joint('staff').y)),flat=Math.sqrt(along.x*along.x+along.z*along.z);if(along.y>steep){const k=flat>1e-4?Math.sqrt(1-steep*steep)/flat:0;along.set(k?along.x*k:0,steep,k?along.z*k:-Math.sqrt(1-steep*steep));}
  holdStaff(along,v1,grip,q4);staff.position.copy(grip);staff.quaternion.copy(q4);wrist.fromArray(HEEL).applyQuaternion(q4).add(grip);r.reach('armR',wrist,pole.set(-1,.2,-.6));
 },
 pose(f){
  const r=f.rig,b=(n:string)=>r.bone(n),w=f.stride;let m=memories.get(r);if(!m)memories.set(r,m={key:'',since:9,rise:0,t:-9,last:null,from:null,foot:null,x:NaN,z:NaN,rest:1,before:1,stood:FEET.map(()=>({x:0,y:0,z:0})),off:FEET.map(()=>({x:0,y:0,z:0}))});
  const here=f.e.position,walks=f.dt>0&&Math.hypot(here.x-m.x,here.z-m.z)/f.dt>.04;m.x=here.x;m.z=here.z;m.before=m.rest;m.rest=walks?0:Math.min(1,m.rest+f.dt/(f.read==='stunned'?.16:.24));
  const a=intent(f);settle(f,m,a);
  const [lean,side,twist]=a.trunk.map(x=>x*D),kneel=a.kneel[0],hips=b('hips');
  // The pelvis never rises beyond what a loaded leg can span.
  let y=a.pelvis[1];const span=r.span('legL')*.995,ankle=r.joint('footL').y;w.feet.forEach((foot,i)=>{const own=m.rest>0,at=m.stood[i],[x,z]=own?seen(f,at.x,at.z):[foot.x,foot.z],flat=Math.min(z>0?.56:.46,Math.hypot(z-a.pelvis[2],x-(i?-.1:.1)-a.pelvis[0])),most=.03+ankle+(own?at.y:foot.y)+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.05,span*span-flat*flat));if(most<y)y+=(most-y)*(own?1:foot.bear)*(1-kneel);});
  hips.position.set(a.pelvis[0],y,a.pelvis[2]);hips.rotation.set(lean*mix(.12,0,kneel),twist*.4+f.lead*.10,side*.3);b('spine').rotation.set(lean*mix(.46,.36,kneel),twist*.3+f.lead*.12,side*.4);b('chest').rotation.set(lean*mix(.42,.64,kneel),twist*.3+f.lead*.13,side*.3);
  const nod=a.head[0]*D-lean;b('neck').rotation.set(nod*.45,f.lead*.25,a.head[1]*D*.4);b('head').rotation.set(nod*.55,f.lead*.40,a.head[1]*D*.6);
  b('doorL').rotation.y=a.doors[0]*D;b('doorR').rotation.y=a.doors[1]*D;b('doorL').position.x-=.14*a.doors[2];b('doorL').position.z+=.014*a.doors[2];
  if(kneel>0){const lap=kneel*(Math.atan2(.42,Math.max(.05,y-.05))+lean*.36);b('lapL').rotation.x=b('lapR').rotation.x=-lap-.15*kneel;}
  r.solve();
  // Dead wood stands to the world, not to the back it grew through.
  boughs(f,'main',a.main,a.shiver[0],f.own);boughs(f,'second',a.second,a.shiver[0],f.own+.37);r.solve();boughs(f,'fork',a.fork,a.shiver[0],f.own+.61);
  // The staff, and the hand that cannot let go of it.
  tip.fromArray(a.tip);if(a.steps[0]>.001){plantStaff(f,m,a.tip,f.read==='search'?.17:0,v1);v1.y+=a.tip[1];const lag=v1.z-a.tip[2];if(m.foot!.swing>=0&&v1.z<-.40){v1.y+=(-.40-v1.z)*.5;v1.z=-.40+(v1.z+.40)*.2;}tip.lerp(v1,a.steps[0]);const loose=a.steps[0]*(1-.75*a.holds[0]);a.grip[2]+=lag*.34*loose;a.grip[0]+=(v1.x-a.tip[0])*.45*loose;}else m.foot=null;
  const reach=Math.hypot(tip.x,tip.z);if(reach>.54){tip.x*=.54/reach;tip.z*=.54/reach;}
  along.fromArray(a.grip).sub(tip).normalize();v1.copy(tip).addScaledVector(along,STAFF);const top=Math.hypot(v1.x,v1.z);if(top>.575){v1.x*=.575/top;v1.z*=.575/top;along.copy(v1).sub(tip).normalize();}grip.copy(tip).addScaledVector(along,GRIP);r.at('armR',v1);holdStaff(along,v1,grip,q4);b('staff').position.copy(grip);b('staff').quaternion.copy(q4);
  // Hat: on the head, or hung on the end of the staff.
  const hat=b('hat'),hung=a.hat[5];r.at('head',v1,HAT);v1.x+=a.hat[2];v1.y+=a.hat[3];v1.z+=a.hat[4];if(hung>0)v1.lerp(v2.copy(tip).addScaledVector(along,STAFF).add(v3.set(.012,-.205,-.012)),hung);hat.quaternion.setFromEuler(e1.set(a.hat[0]*D,f.lead*.95,a.hat[1]*D,'YXZ'));
  // Whatever it does, no point of its rim leaves the width of the corridor.
  for(let i=0;i<24;i++){const u=i*Math.PI/6;v2.set(Math.sin(u)*.47,0,Math.cos(u)*.47).applyQuaternion(hat.quaternion).add(v1);const out=Math.hypot(v2.x,v2.z);if(out>.575){v1.x-=v2.x*(1-.575/out);v1.z-=v2.z*(1-.575/out);}}
  if(a.hat[6])hat.quaternion.multiply(q2.setFromAxisAngle(UP,a.hat[6]*D));
  hat.position.copy(v1);
  r.solve();
  wrist.fromArray(HEEL).applyQuaternion(q4).add(grip);r.reach('armR',wrist,pole.set(-.55,-.55,-.65).lerp(v2.set(-.70,-.30,-.40),kneel));
  wrist.fromArray(a.left);const holds=a.holds[0];
  if(holds>0){
   // Palm to the wood, thumb up, fingers across it.
   r.at('armL',v1);v2.copy(tip).addScaledVector(along,a.holds[1]);v3.copy(v2).sub(v1);v3.addScaledVector(along,-v3.dot(along)).normalize();const out=axis.crossVectors(along,v3);q3.setFromRotationMatrix(m1.makeBasis(out,v3.negate(),along));v2.sub(v1.set(-.030,-.078,.004).applyQuaternion(q3));wrist.lerp(v2,holds);
  }
  r.reach('armL',wrist,pole.set(.45,-.5,-.75).lerp(v2.set(.95,-.45,-.10),holds).lerp(v2.set(.70,1,.10),kneel));if(holds>0||kneel>0){if(kneel>0)q3.copy(FLAT);frameTurn(r,'foreL',q1);b('handL').quaternion.slerp(q1.invert().multiply(q3),Math.max(holds,kneel));}
  const close=a.fist[0];if(close<0)b('handL').rotation.x-=close*-.5;b('handL-fingers').rotation.z=-close*1.40;b('handL-tips').rotation.z=-.08-Math.max(0,close)*1.35;b('handL-thumb').rotation.set(-close*.20,0,-Math.max(0,close)*.6);
  // When he goes still his clothes do too.
  const calm=Math.max(1-f.idle,kneel,f.beat==='windup'?smooth(.12,.28,f.into):0);for(const tune of hems.get(r)!){tune.stiff=9+26*calm;tune.floor=mix(.08,.02,kneel);}
  legs(f,m,a,kneel);
  // Near the floor the hem crumples, over a lifted knee it rides up, and on his knees its fronts lie along the thighs.
  const k=Math.min(1-.03*w.moving-.11*w.run,Math.hypot(y,.17*kneel)/.80),knee=[r.at('shinL',v1).z,r.at('shinR',v2).z],rides=1-.20*smooth(.18,.38,Math.max(...knee));
  for(const {name,a:at} of HEM){const front=Math.cos(at)>.2;b(name).scale.y=mix(k,.80,front?kneel:0);b(name+'b').scale.y=mix(k*(front?rides:1),.80,front?kneel:0);}
 },
};

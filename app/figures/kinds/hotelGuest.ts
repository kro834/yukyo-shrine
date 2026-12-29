import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {bipedBones,bipedLimbs,carry} from '../biped.ts';
import {gait} from '../gait.ts';
import {mix,smooth,type Sculpt,type Vec} from '../sculpt.ts';
import {HEADS,guestHead} from './_hotelGuest-head.ts';
import {CASE_SIZE,GRIP,forearm,guestHand,handBones,legAndFoot,roomKey,suitcase} from './_hotelGuest-body.ts';
import {COAT_ROWS,HER_ROWS,JACKET_ROWS,PADDED,UNDER_ROWS,YUKATA,COAT,band,coat,coatCollar,coatSleeve,coatTrim,cotton,jacket,jacketBand,jacketSleeve,sash,sheet,sleeve,soaked,yukata,yukataBand,yukataSleeve} from './_hotelGuest-cloth.ts';

/** 帰らない宿泊者. Somebody stands where the corridor ends, face to the wall. A back can be passed, a face cannot. */
const SHOULDER:Vec=[.165,1.365,-.018],ELBOW:Vec=[.205,1.085,-.032],WRIST:Vec=[.222,.842,.006],ANKLE=.075,STANCE=.085;
/** Where the grip of the suitcase hangs beside him, and the finger the key hangs from. */
const HANDLE:Vec=[-.362,.700,.004],HOOK:Vec=[.219,.724,.036];
const FEET=[{x:-.092,z:.005,phase:0},{x:.092,z:.005,phase:.55}];
const TAU=Math.PI*2,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;

function* body(s:Sculpt,variant:number){
 bipedBones(s,{hips:.90,spine:1.045,chest:1.180,neck:1.415,head:1.505,chestZ:-.012,neckZ:-.018,headZ:-.004,shoulder:SHOULDER,elbow:ELBOW,wrist:WRIST,stance:STANCE,knee:.480,ankle:ANKLE,kneeZ:.012});
 for(const k of ['L','R'] as const){s.bone('hem'+k,'shin'+k,[k==='L'?.10:-.10,.40,0]);if(variant!==1)s.bone('sleeve'+k,'fore'+k,[k==='L'?.232:-.232,1.000,-.036]);}
 yield;guestHead(s,HEADS[variant]);yield;
 for(const [k,d] of [['L',1],['R',-1]] as const){guestHand(s,k,[WRIST[0]*d,WRIST[1],WRIST[2]],variant?1.06:.95);forearm(s,k,[ELBOW[0]*d,ELBOW[1],ELBOW[2]],[WRIST[0]*d,WRIST[1]+.02,WRIST[2]]);}
 // One slipper only, and never on the same foot.
 yield;legAndFoot(s,'L',STANCE,ANKLE,variant===1?'shoe':variant?'bare':'slipper');legAndFoot(s,'R',STANCE,ANKLE,variant===1?'shoe':variant?'slipper':'bare');
 const key=variant?1:-1;roomKey(s,[HOOK[0]*key,HOOK[1],HOOK[2]]);
 if(variant===1){
  const wet=soaked();sheet(s,yukata,{rows:UNDER_ROWS,stripes:11,stuff:YUKATA,blend:cotton(0),turned:true});band(s,yukata,{...yukataBand(1.10,1.16),steps:20});
  yield;sheet(s,coat,{rows:COAT_ROWS,columns:37,edge:.014,stuff:COAT,blend:wet,turned:true});band(s,coat,coatCollar(wet));coatTrim(s);
  yield;sleeve(s,'L',coatSleeve(1,wet));sleeve(s,'R',coatSleeve(-1,wet));suitcase(s,HANDLE);
 }else{
  const cloth=cotton(variant?0:1);sheet(s,yukata,{rows:variant?HER_ROWS.filter(y=>y<1.12||y>1.24):HER_ROWS,stripes:variant?13:15,stuff:YUKATA,blend:cloth,turned:true});yield;band(s,yukata,yukataBand(1.03,1.10));sash(s);
  if(!variant){sleeve(s,'L',yukataSleeve(1,cloth));sleeve(s,'R',yukataSleeve(-1,cloth));}
  else{
   for(const [k,d] of [['L',1],['R',-1]] as const){const y=yukataSleeve(d,cloth);sleeve(s,k,{...y,rows:y.rows.slice(0,4),seam:0});sleeve(s,k,jacketSleeve(d));}
   yield;sheet(s,jacket,{rows:JACKET_ROWS,columns:27,edge:.020,stuff:PADDED,turned:true});band(s,jacket,jacketBand());
  }
 }
}

/** What a body remembers from one picture to the next: how far head and shoulders have come round, and which way. */
type Memory={/** When he was last drawn: after a gap nothing is eased, he simply stands as he stands. */seen:number;head:number;chest:number;way:number;since:number;out:number;own:number;grip:number;/** Where the eyes are, sideways and down. */look:number;down:number;/** How far the face hangs, where it aims, how the head is tipped, and how far he has sunk when he gives up: nothing of it ever snaps. */bow:number;aim:number;tip:number;sunk:number;/** How far each foot has already come home when he stops. */home:[number,number];/** Where each foot points in the house, and how far the hips have been let go. */toes:[number,number];round:number;/** Which way the whole figure faced. */heading:number;/** Shared with the springs: what hangs comes to rest at once when he does. */key:SpringTuning;sleeve:SpringTuning;hem:SpringTuning};
const memories=new WeakMap<Rig,Memory>();
const memory=(r:Rig)=>{let m=memories.get(r);if(!m){m={seen:-9,head:0,chest:0,way:0,since:0,out:0,own:0,grip:0,look:0,down:0,bow:0,aim:0,tip:0,sunk:0,home:[0,0],toes:[0,0],round:0,heading:0,key:{stiff:2,keep:.97,gravity:9.8,limit:.6},sleeve:{stiff:7,keep:.88,gravity:8,limit:1.0,floor:.03},hem:{stiff:14,keep:.85,gravity:7,limit:.22,floor:.02}};memories.set(r,m);}return m;};
/** As far as a neck and as far as a back can turn. Beyond that he would be a monster, and the house would lose its rule. */
const NECK=80*Math.PI/180,BACK=50*Math.PI/180;
const v=new THREE.Vector3(),w=new THREE.Vector3(),target=new THREE.Vector3(),pole=new THREE.Vector3(),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),euler=new THREE.Euler(),AXIS=new THREE.Vector3(0,1,0);
const follow=(from:number,to:number,rate:number,most:number,dt:number)=>{const step=(to-from)*(1-Math.exp(-rate*dt));return from+Math.max(-most*dt,Math.min(most*dt,step));};
const turned=(x:number,y:number,z:number,out:THREE.Quaternion)=>out.setFromEuler(euler.set(x,y,z,'YZX'));

function pose(f:Frame){
 const r=f.rig,s=f.stride,m=memory(r),b=(n:string)=>r.bone(n).rotation,read=f.read,dt=f.dt,idle=f.idle,cased=r.has('case'),old=!cased&&r.joint('key').x>0,key=Math.sign(r.joint('key').x),K=key>0?'L':'R',O=key>0?'R':'L',stun=f.stun,sleep=f.sleep,snap=f.t-m.seen>.3;m.seen=f.t;
 // Waking: the head first, then a hand to the floor, then up in two attempts.
 const sit=sleep>0?1-(.45*smooth(.80,.55,sleep)-.30*smooth(.55,.44,sleep)+.85*smooth(.42,.10,sleep)):0;
 const knows=read==='suspect'||read==='startle'||read==='chase',hunts=read==='chase',standing=f.stand!==null&&!knows;
 // The key is let go or taken up. Trace and search: the key before his own eyes, then the wall beside him, in turn.
 const searching=read==='trace'||read==='search',round=f.since%3.2,studies=searching&&round%1.6<.8;
 m.out=follow(m.out,hunts?1:0,9,5,dt);m.own=follow(m.own,studies?1:0,8,4,dt);m.grip=follow(m.grip,read==='suspect'||read==='startle'?1:f.idle<.6&&read==='patrol'?1:0,22,20,dt);
 m.key.stiff=mix(40,2,idle);m.key.keep=mix(.70,.97,idle);m.sleeve.keep=mix(.66,.88,idle);m.hem.keep=mix(.55,.85,idle);
 // ---- which way round. Once he has begun to turn over one shoulder he does not change his mind.
 m.since=read==='suspect'||read==='startle'?m.since+dt:0;let to=f.lead;
 if(Math.abs(to)>2.3&&m.way&&Math.sign(to)!==m.way)to+=m.way*TAU;else if(Math.abs(to)>.25)m.way=Math.sign(to);else m.way=0;
 if(f.quarry&&hunts)to=Math.atan2(f.quarry.x,f.quarry.z);
 const face=f.felt&&!hunts?0:knows?smooth(0,.38,f.open):0,back=f.felt&&!hunts?0:hunts?1:knows?smooth(.38,.77,f.open)*smooth(.21,.40,m.since):0;
 let chest=clamp(to*.55,-BACK,BACK)*back,head=clamp(to-chest,-NECK,NECK)*face;
 if(read==='look'){head=clamp(to,-NECK,NECK);chest=head*.25;head-=chest;}
 else if(searching&&!studies)head=(round>1.6?-1:1)*1.05*smooth(.0,.15,round%1.6-.8);
 // What the hips do under him is taken back above them at once, so the face stays on you while the rest comes round.
 const heading=r.bone('hips').parent!.parent!.rotation.y,spun=snap||!knows||hunts?0:Math.atan2(Math.sin(heading-m.heading),Math.cos(heading-m.heading));m.heading=heading;m.chest=clamp(m.chest-spun*.4,-BACK,BACK);m.head=clamp(m.head-spun*.6,-NECK,NECK);
 m.chest=snap?chest:follow(m.chest,chest,11,4.2,dt);m.head=snap?head:follow(m.head,head,14,6.5,dt);
 // ---- trunk
 m.round=read==='startle'?m.round:read==='suspect'?clamp(m.round+(f.open>.76&&m.since>.30?dt/.9:0)):0;
 const slack=(1-stun)*(1-sit),sway=.030*Math.sin(f.t*TAU*.12+f.own*6)*idle*slack,step=s.wave(1,.02),stoop=old?.21:0,quick=read==='stunned'?70:knows&&!hunts?30:9,ease=(from:number,to:number)=>snap?to:follow(from,to,quick,quick,dt);
 carry(f,{low:.055*s.moving+(old?.030:.004),sway:.016,twist:.07,lean:.01});
 const hips=r.bone('hips'),up=up1(face,f);
 m.sunk=ease(m.sunk,read==='giveup'?1:0);hips.position.y-=.032*m.sunk;
 // She has stood here so long that all her weight has gone into the slippered leg, and the shoulders have sunk after it.
 const tired=cased||old?0:slack*(1-.35*s.moving);hips.position.x+=.034*tired;hips.position.y-=.012*tired;
 if(sit>0)hips.position.lerp(v.set(0,cased?.560:.132,cased?-.05:-.205),sit);
 // Struck, he goes down between his feet, wherever the step had left them: close together he squats, far apart he drops on one knee.
 const apart=smooth(.10,.34,Math.abs(s.feet[0].z-s.feet[1].z));if(stun>0)hips.position.lerp(v.set(0,mix(.190,.355,apart),mix((s.feet[0].z+s.feet[1].z)/2-.175,Math.min(s.feet[0].z,s.feet[1].z)+.075,apart)),stun);
 const crouched=Math.max(sit*(cased?.35:1),stun);
 b('hips').x+=sit*(cased?.22:-.12)+stun*(cased?.12:.10);b('hips').z+=sway*.35+.075*tired+(cased?.030*slack+.10*stun:0);
 b('spine').set(.02+.045*tired+.05*m.sunk+stoop*.45+sit*(cased?.36:.30)+stun*(cased?.30:.38),m.chest*.45-.03*step,sway*.45+(cased?.035*slack+.26*stun:-.012-.030*tired));
 b('chest').set(.03+.050*tired+stoop*.55+sit*(cased?.34:.34)+stun*(cased?.34:.44)+.05*m.out,m.chest*.55-.04*step,-sway*.25+.020*slack+.035*tired+(cased?.24*stun:0));
 // Face up: he has you. Face down: he is out.
 const bow=mix(old?.22:.40,0,up)+(standing?.06:0)-(old?.26*up:0)+(read==='giveup'?.18:0);
 m.bow=ease(m.bow,bow);m.aim=ease(m.aim,aim(f,up));m.tip=ease(m.tip,.05*(1-up)+.13*up*-key*(hunts?1:.35));const hangs=m.bow*(1-.33*Math.max(sit,stun))-.05*m.own;
 b('neck').set(hangs*.45+sit*.20+stun*(cased?.30:.24),m.head*.38,-.03+.05*m.out*key);b('head').set(hangs*.55+sit*.28+stun*(cased?.34:.28)+m.aim,m.head*.62,m.tip);
 // The eyes are there before the head is, and stay on you while it follows.
 const seeks=knows||hunts?clamp(to-m.head-m.chest-b('hips').y,-.50,.50):read==='look'||searching?clamp((head-m.head)*1.5,-.45,.45):0;
 m.look=snap?seeks:follow(m.look,seeks,32,16,dt);m.down=snap?0:follow(m.down,.30*m.own+(knows?0:.10)*idle,12,6,dt);
 for(const k of ['L','R'])b('eye'+k).set(m.down,m.look*(1-stun)*(1-sit),0);
 r.solve();
 // ---- feet: one drags its slipper, the bare one is set down with care
 // A sole that carries weight keeps the direction in which it was put down.
 const ankle=r.joint('footL').y,slip=r.has('slipper')?Math.sign(r.joint('slipper').x):0,yaw=b('hips').y;
 s.feet.forEach((foot,i)=>{const side=i?1:-1,k=i?'L':'R',drag=side===slip,rear=stun*apart*(foot.z<s.feet[1-i].z?1:0),p=foot.pitch*(drag?.55:.9)*(1-crouched)+rear*.75,ground=foot.under??0,lift=ground+(foot.y-ground)*(drag?.10:cased?.8:1),back=p>0?.12:-.045;
  // A step that only brings him to a stand is short, and in full stride no foot swings farther than it will land.
  const home=m.home[i]=foot.load||snap?0:clamp(m.home[i]+dt*(s.speed<.2?6:-10)),done=smooth(0,1,home),from=Math.hypot(foot.x,foot.z),short=foot.load||from<.347?1:(.347+(from-.347)*.3)/from;
  const turn=m.toes[i]=snap?heading:foot.load&&s.moving<.5?m.toes[i]:m.toes[i]+Math.atan2(Math.sin(heading-m.toes[i]),Math.cos(heading-m.toes[i]))*(1-Math.exp(-dt*(6+40*home+30*s.moving))),toes=clamp(Math.atan2(Math.sin(turn-heading),Math.cos(turn-heading)),-1.1,1.1)*(1-crouched);
  target.set(mix(foot.x*short,FEET[i].x,done)+side*(.025*crouched),lift*(1-done)+ankle*Math.cos(p)+back*Math.sin(p),mix(foot.z*short,FEET[i].z,done)+sit*(cased?.21:.185)+back-back*Math.cos(p)+ankle*Math.sin(p));
  r.reach('leg'+k,target,pole.set(side*mix(.10,cased?.34:.14,crouched),crouched*.9-rear*1.3,1),turned(p,side*(.13+.05*crouched)+yaw*.3*(1-foot.load)+toes,0,q));
  if(drag)r.bone('slipper').rotation.x=p>0?-p*.72:0;});
 // ---- arms
 const body=m.chest+yaw;
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const mine=k===K;r.at('arm'+k,v);
  // Arms hang from the shoulder, whatever the back does; nothing swings but a hand's breadth of sway.
  target.set(d*(cased&&!mine?.176:.057),cased&&!mine?-.496:-.522,.024+.012*step*d).applyAxisAngle(AXIS,body);target.add(v);target.y+=old?.012:0;
  turned(0,body-d*(cased&&!mine?0:standing?1.25:.55),d*.04,q);pole.set(d*.25,0,-1).applyAxisAngle(AXIS,body);
  if(mine){
   const near=f.near*m.out,eye=f.quarry?clamp(f.quarry.y,.9,1.55):1.45;
   if(m.out>0){w.set(d*mix(.10,.205,near),mix(1.16,Math.max(1.02,eye-.02),near),mix(.335,.330,near)).applyAxisAngle(AXIS,m.chest+clamp(to-m.chest,-.4,.4));target.lerp(w,m.out);q.slerp(turned(-1.42-.10*near,m.chest,d*mix(1.25,1.10,near),q2),m.out);pole.lerp(w.set(d*.45,-1,-.25),m.out);}
   if(m.own>0){r.at('head',w,[0,1.60,.0]);w.y-=.115;w.z+=.235;w.x+=d*.075;target.lerp(w,m.own);q.slerp(turned(-1.9,0,d*1.1,q2),m.own);pole.lerp(w.set(d*.5,-1,-.1),m.own);}
   if(f.felt&&f.quarry&&knows&&!hunts){const a=Math.atan2(f.quarry.x,f.quarry.z),on=f.open;w.set(Math.sin(a)*.45,.95,Math.cos(a)*.45);target.lerp(w,on);q.slerp(turned(-1.3,a,d*1.2,q2),on);pole.lerp(w.set(d*.5,-1,-.2),on);}
   if(stun>0){target.lerp(w.set(d*.17,.430,.415),stun);q.slerp(turned(-1.35,0,d*1.25,q2),stun);pole.lerp(w.set(d*.5,-1,-.1),stun);}
   if(sit>0){target.lerp(w.set(d*.045,cased?.600:.545,cased?.355:.130),sit);q.slerp(turned(-.30,-d*1.15,0,q2),sit);pole.lerp(w.set(d*.8,-.7,-.2),sit);}
  }else{
   if(sit>0){target.lerp(w.set(d*.060,cased?.580:.515,cased?.375:.150),sit);q.slerp(turned(-.45,-d*1.05,0,q2),sit);pole.lerp(w.set(d*.8,-.7,-.2),sit);
    // The hand goes to the floor beside him before he comes up.
    const prop=smooth(.80,.66,sleep)*smooth(.10,.32,sleep);if(prop>0){target.lerp(w.set(d*.33,.115,-.10),prop);q.slerp(turned(-.2,d*.3,d*.75,q2),prop);}}
   if(stun>0){target.lerp(cased?w.set(d*.300,.565,.115):w.set(d*.130,.330,.215),stun);q.slerp(cased?turned(-1.45,-d*.7,d*.3,q2):turned(-.5,-d*1.0,0,q2),stun);pole.lerp(w.set(d*.8,-.6,-.2),stun);}
  }
  r.reach('arm'+k,target,pole,q);
  // ---- fingers
  const h=handBones(k),carries=cased&&!mine?1-stun*.45:0,grip=mine?m.grip*(1-m.out):0,spread=f.felt&&knows&&mine&&!hunts?f.open:0;
  b(h.fingers).set(0,0,-d*(mine?mix(.62,1.15,grip)-.45*spread:mix(.34,1.02,carries)));b(h.tips).set(0,0,-d*(mine?mix(1.15,1.45,grip)-.7*spread:mix(.42,1.50,carries)));b(h.thumb).set(mine?.10:mix(0,.40,carries),0,-d*(mine?mix(.25,.75,grip):mix(.05,.70,carries)));
 }
 r.solve();
 // ---- the key hangs from the crook of his finger, upright whatever the hand does; closed fingers pull it up into the palm
 const h=handBones(K),hook=r.bone('hook');r.at(h.tips,hook.position,[HOOK[0]*key-.006*key,HOOK[1]-.006,HOOK[2]]);if(m.grip>0){r.at(h.hand,v,[WRIST[0]*key-.020*key,WRIST[1]-.068,WRIST[2]+.012]);v.y+=.030;hook.position.lerp(v,m.grip*.8);}
 q.setFromRotationMatrix(r.frames[r.names.indexOf(h.hand)]);v.set(0,0,1).applyQuaternion(q);hook.rotation.set(0,mix(mix(body+key*.35,m.chest,m.out),0,stun),0);
 if(cased)carryCase(f,r,O,sit,stun,body);
 r.solve();
}
/** 0 while his face is down, 1 when it has you. */
const up1=(face:number,f:Frame)=>f.read==='chase'?1:f.read==='look'||f.read==='trace'||f.read==='search'?.75:face;
/** The head finds your eyes, whether you stand or crouch. */
const aim=(f:Frame,up:number)=>f.quarry&&!f.felt?-clamp(Math.atan2(f.quarry.y-1.60,Math.max(.6,Math.hypot(f.quarry.x,f.quarry.z))),-.45,.25)*up:0;
/** The suitcase never leaves his right hand: it hangs level under the grip; asleep he sits on it, struck he sets it down and bows over it. */
function carryCase(f:Frame,r:Rig,k:string,sit:number,stun:number,body:number){
 const c=r.bone('case'),d=k==='L'?1:-1,h=handBones(k);r.at(h.fingers,v,[WRIST[0]*d-.022*d,WRIST[1]-.112,WRIST[2]+.002]);
 const away=(sit>0?sit:stun),low=GRIP+CASE_SIZE[1]*2;c.position.copy(v);
 if(sit>0)c.position.lerp(w.set(0,low+.002,-.055),sit);else if(stun>0)c.position.lerp(w.set(d*.300,low+.002,.060),stun);
 c.rotation.set(.045*f.stride.wave(1,.1)*(1-away),sit>0?mix(body,Math.PI/2,sit):mix(body,d*-.12,stun),.020*f.stride.wave(1,.3)*(1-away));
}

export const hotelGuest:Design={
 variants:3,
 // Her measure is the measure of all three: he is a head taller, the old man half a head shorter.
 heights:[1,1.06,.94],
 build:body,
 joints(r){
  bipedLimbs(r);const m=memory(r);
  for(const [k,d] of [['L',1],['R',-1]] as const){
   r.spring(['hem'+k],[d*.10,.20,0],m.hem);
   if(r.has('sleeve'+k))r.spring(['sleeve'+k],[d*.236,.885,-.110],m.sleeve);
  }
  const at=r.joint('key');r.spring(['key'],[at.x,at.y-.165,at.z],m.key);
 },
 feet:FEET,
 walk:gait(.43,.42,.66,.02,{plant:.35,roll:.2}),
 // Only his head comes round at first. The hips and the feet stay as they stood until the shoulders have followed.
 hold:f=>f.felt?0:f.read==='startle'?1:f.read==='suspect'?1-smooth(0,1,memory(f.rig).round):0,
 pose,
 bent(f,share){
  const r=f.rig,cased=r.has('case'),key=Math.sign(r.joint('key').x),h=handBones(key>0?'L':'R'),hook=r.bone('hook');r.at(h.tips,v,[HOOK[0]*key-.006*key,HOOK[1]-.006,HOOK[2]]);hook.position.lerp(v,share);
  if(!cased)return;const k=key>0?'R':'L',d=-key,c=r.bone('case'),low=GRIP+CASE_SIZE[1]*2+.01,away=(f.sleep>0||f.stun>0)?0:share,held=handBones(k);if(!away)return;
  r.at('arm'+k,w);r.at(held.hand,v);v.set(mix(v.x,w.x+d*.10,away),mix(v.y,Math.max(v.y,low+.115),away),mix(v.z,w.z+.10,away));r.reach('arm'+k,v,pole.set(d,.1,-.7));
  r.at(held.fingers,v,[WRIST[0]*d-.022*d,WRIST[1]-.112,WRIST[2]+.002]);c.position.lerp(v.setY(Math.max(v.y,low)),away);euler.setFromQuaternion(c.quaternion,'YXZ');c.rotation.set(mix(euler.x,0,away),euler.y,mix(euler.z,0,away),'XYZ');
 },
};

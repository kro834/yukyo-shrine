import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {handOver,mix,smooth} from '../sculpt.ts';
import {litter,mound,on,plates,rope,SOAKED,wetness} from './_mire-mound.ts';
import {arm,head,lock,palm,scalp} from './_mire-flesh.ts';

const SIDES=[['L',1],['R',-1]] as const,LOCKS=[['L',1,.27],['R',-1,.23],['P',1,.19],['Q',-1,.22]] as const;
/** Palms are his feet: they take hold beside the chest, one after the other. */
const HAUL=gait(.68,.24,.5,.10,{plant:.24,roll:0}),HOME={x:.17,z:.08},WRIST=.036;
/** What one of them is in the middle of. Face, chest and raised palm answer the lamp each in its own time, so they need a
 * clock of their own: `dark` counts since it went out, `from` is where they were then. */
type Mood={fresh:boolean;t:number;dark:number;face:number;rear:number;palm:number;from:[number,number,number];halt:number;/** Seconds since he stopped, or -1; `hands` are his palms as they were last drawn on the floor, `rest` where they stopped. */stood:number;hands:THREE.Vector3[];rest:THREE.Vector3[];jaw:number;ask:number;/** Which arm stays out when he suspects, 1 his left; 0 when he stops for another reason. */lead:number;pat:number;wipe:number;feel:number;sag:number;run:number;launch:number;/** Where the roots of the locks were a moment ago. */trail:THREE.Vector3[]};
const moods=new WeakMap<Rig,Mood>(),at=new THREE.Vector3(),pole=new THREE.Vector3(),goal=new THREE.Vector3(),hold=new THREE.Quaternion(),other=new THREE.Quaternion(),euler=new THREE.Euler();
const DOWN=new THREE.Vector3(0,-1,0),turned=(r:Rig,name:string,out:THREE.Quaternion)=>out.setFromRotationMatrix(r.frames[r.names.indexOf(name)]);
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,dice=(n:number)=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x);};
export const mire:Design={
 variants:2,feet:[{x:-HOME.x,z:HOME.z,phase:0},{x:HOME.x,z:HOME.z,phase:.5}],walk:HAUL,
 *build(s,variant){
  const k=s.detail<.9?.82:1,m=variant?-1:1;
  s.bone('mud',null,[0,0,0]);s.bone('pelvis','mud',[0,.15,-.18]);s.bone('chest','mud',[0,.24,.08]);s.bone('neck','chest',[0,.30,.18]);s.bone('head','neck',[0,.32,.262]);s.bone('jaw','head',[0,.365,.285]);
  for(let i=0;i<4;i++)s.bone('train'+i,i?'train'+(i-1):'mud',[0,.02,-.22-.10*i]);
  for(const [K,d] of SIDES){s.bone('blade'+K,'chest',[d*.10,.34,.02]);s.bone('arm'+K,'chest',[d*.21,.316,.098]);s.bone('fore'+K,'arm'+K,[d*.452,.222,.074]);s.bone('hand'+K,'fore'+K,[d*.19,.036,.198]);}
  yield;mound(s,k);yield;plates(s,k,3+variant);yield;litter(s,11+variant);
  yield;for(const [K,d] of SIDES){arm(s,k,K,d);palm(s,k,'hand'+K,d,[d*.19,.036,.198],(d>0)!==!!variant);}
  yield;for(const [n,d,long] of LOCKS)lock(s,d,'lock'+n,long,n==='L'||n==='R');
  yield;s.limb([[0,.255,.05],[0,.306,.165],[0,.345,.24],[0,.37,.28]],[.085,.068,.052,.052],{around:Math.round(12*k),steps:Math.round(7*k),stuff:SOAKED,blend:wetness,bind:handOver(['chest','neck','head'],[.16,.245],.04,'z')});
  yield;head(s,k,m);yield;scalp(s,k,3+variant,on);
  yield;if(!variant)rope(s,k);
 },
 joints(r){for(const [K,d] of SIDES)r.limb('arm'+K,'arm'+K,'fore'+K,'hand'+K,[d,.35,-.35]);},
 pose,
};
function mood(f:Frame):Mood{
 let m=moods.get(f.rig);const fresh=!m||f.t<m.t||f.t-m.t>.3,dt=f.dt;
 if(!m)moods.set(f.rig,m={fresh,t:0,dark:9,face:0,rear:0,palm:0,from:[0,0,0],halt:0,stood:-1,hands:[new THREE.Vector3(),new THREE.Vector3()],rest:[new THREE.Vector3(),new THREE.Vector3()],jaw:0,ask:0,lead:0,pat:0,wipe:0,feel:0,sag:0,run:0,launch:9,trail:LOCKS.map(()=>new THREE.Vector3())});
 // He sees nothing but a burning lamp, so attention that falls means it has gone out.
 const runs=f.read==='chase',lit=(runs||f.read==='startle'||f.read==='suspect')&&!f.felt&&!f.lost;
 if(lit){// He follows the light as fast as a man can, however suddenly it falls on him. Hunting, the raised palm comes down first.
  const rise=(from:number,to:number,time:number)=>from+clamp(to-from,-dt/time,dt/time);m.dark=0;m.face=rise(m.face,runs?1:smooth(.02,.75,f.open),.20);m.rear=rise(m.rear,smooth(0,.95,f.open),.28);m.launch=runs?m.launch+dt:0;m.palm=rise(m.palm,runs?0:smooth(.45,1,f.open),.28);}
 else{if(m.dark===0){m.from[0]=m.face;m.from[1]=m.rear;m.from[2]=m.palm;}
  // If he has to go on, the hand comes down sooner: he walks on it.
  m.dark+=dt*(1+1.5*f.stride.moving);m.face=m.from[0]*(1-smooth(0,.22,m.dark));m.rear=m.from[1]*(1-smooth(.05,.85,m.dark));m.palm=m.from[2]*(1-smooth(.45,1.18,m.dark));if(!runs)m.launch=0;}
 if(fresh&&!lit){m.dark=9;m.face=m.rear=m.palm=0;}
 m.fresh=fresh;
 const to=(from:number,on:boolean,rate:number)=>fresh?+on:from+(+on-from)*(1-Math.exp(-dt*rate)),stands=f.read==='suspect'||f.read==='startle'||f.read==='look'||f.read==='giveup';
 // Stopping, a palm stays where the haul has brought it and comes down there. It must not creep home afterwards: he is still.
 if(!stands)m.stood=-1;else if(m.stood<0){m.stood=fresh?1:0;m.rest.forEach((p,i)=>{if(fresh)p.set(f.stride.homes[i].x,WRIST,f.stride.homes[i].z);else p.copy(m!.hands[i]);});m.lead=f.read!=='suspect'?0:m.rest[0].z>m.rest[1].z?-1:1;}else m.stood+=dt;
 m.halt=stands?1:to(m.halt,false,14);m.jaw+=((f.read==='startle'||runs?m.face:m.face*.35)-m.jaw)*(fresh?1:1-Math.exp(-dt*24));m.ask=fresh?f.near:Math.min(f.near,m.ask+dt/.22);m.pat=to(m.pat,f.read==='look',9);m.wipe=to(m.wipe,f.read==='search',5);m.feel=to(m.feel,f.felt&&f.open>0&&f.read!=='chase',11);m.sag=to(m.sag,f.read==='giveup',5);m.run=to(m.run,runs,12);
 m.t=f.t;return m;
}
/** Closes the hand: `knuckle` and `tip` in radians, `spread` fans the fingers. */
function fingers(r:Rig,hand:string,d:number,knuckle:number,tip:number,spread:number,open:(finger:number)=>number=()=>0){
 (['a','b','c'] as const).forEach((n,i)=>{const free=1-open(i);r.bone(hand+n).rotation.set(knuckle*free*(1+.12*i),d*(i-1)*spread,0);r.bone(hand+n+'2').rotation.x=tip*free*(1+.1*i);});
 r.bone(hand+'t').rotation.set(knuckle*.4*(1-open(0)),-d*spread*1.2+d*.5*(1-open(0))*Math.min(1,knuckle),0);r.bone(hand+'t2').rotation.y=d*.5*tip*(1-open(0));
}
/** Wet hair has weight and no spring in it: a lock hangs plumb, trails a little behind the head and lies down where the
 * floor begins. */
function hang(f:Frame,m:Mood,i:number){
 const r=f.rig,[n,d,long]=LOCKS[i],root=r.at('lock'+n,at),was=m.trail[i];was.lerp(root,m.fresh?1:1-Math.exp(-f.dt*13));
 const x=(was.x-root.x)*2.2+d*.05,z=(was.z-root.z)*2.2-.45*m.run*f.stride.moving*(1-f.stun)-.06*f.stride.moving;let room=root.y-.012;
 const fall=(length:number,out:THREE.Quaternion)=>{const way=goal.set(x,-1,z).normalize(),deep=clamp(room/length,.02,1);if(-way.y>deep){const flat=Math.sqrt(1-deep*deep)/Math.hypot(d*.35,.94);way.set(d*.35*flat,-deep,-.94*flat);}room+=way.y*length;return out.setFromUnitVectors(DOWN,way);};
 turned(r,'head',hold).invert();const upper=fall(long*.48,other);r.bone('lock'+n).quaternion.copy(hold).multiply(upper);hold.copy(upper).invert();r.bone('lock'+n+'b').quaternion.copy(hold).multiply(fall(long*.52,other));
}
function pose(f:Frame){
 const r=f.rig,w=f.stride,m=mood(f),b=(n:string)=>r.bone(n),turn=(n:string)=>b(n).rotation,run=m.run*(1-f.stun),flat=Math.max(f.sleep,f.stun),struck=f.stun/Math.max(1e-6,f.stun+f.sleep);
 // Waking runs from below: the rope draws tight, the mound gathers, the head comes last.
 const woke=1-f.sleep,rope=smooth(.0,.06,woke),mass=Math.max(1-smooth(.03,.80,woke),f.stun),up=1-flat,rear=m.rear*(1-run)*up,face=m.face*up,palm=m.palm*up;
 // One haul: he braces and pulls through six tenths of it and stops for the rest, so the body surges against its own mean.
 const step=(w.phase*2+.30)%1,surge=(step<.6?mix(-1,1,smooth(0,.6,step)):mix(1,-1,smooth(.6,1,step)))*w.moving,heave=Math.sin(step*Math.PI*2)*w.moving,thrown=run*bump((m.launch-.10)/.06);
 const tall=mix(.25,.36,run)+(.39-.25)*rear-.105*m.pat-.045*m.sag-.09*thrown+mix(.012,.035,run)*heave,y=mix(tall,mix(.062,.105,struck),mass),side=w.wave(1,.02);
 const far=clamp(w.turning*.10,-.3,.3),sees=f.quarry&&face>0?f.quarry:null,nod=sees?clamp(Math.atan2(sees.y-.5,Math.max(.4,Math.hypot(sees.x,sees.z))),-.1,.62):.12,yaw=sees?clamp(Math.atan2(sees.x,Math.max(.05,sees.z)),-.8,.8)*face:0;
 b('chest').position.set(0,y,.08+mix(.05,.03,run)*surge-.035*rear);turn('chest').set((-.20*rear-.10*run+.05*heave)*up+.05*mass,(.10+.06*run)*w.wave(1,.12)+far+.10*palm,(.08*side+.13*palm*(1-run))*up);
 b('pelvis').position.set(.02*w.wave(1,.35),mix(.15,.055,mass)+.015*heave*run,-.18+.035*surge);turn('pelvis').y=-.10*w.wave();
 const pitch=mix(1.37,-nod,face),look=yaw+(f.lead*(1-face)*.55+.9*m.pat*f.lead)*up;
 turn('neck').set(mix(pitch*.20-.10*face,.44,mass),look*.45,0);turn('head').set(pitch-turn('neck').x-turn('chest').x,look*.55,.10*face*(1-run)+.22*f.stun);
 turn('jaw').x=.16*m.jaw*up;
 // The train takes the way the hips took, one link after the other; the rope comes one beat later still.
 for(let i=0;i<4;i++)turn('train'+i).y=(.17*w.wave(1,-.15*(i+1))-.7*far)*up+.07*Math.sin(i*2.3+f.own*6);
 if(r.has('rope0'))for(let i=0;i<3;i++)turn('rope'+i).y=(.22*w.wave(1,-.75-.12*i)-.5*far)*up+[.55,-.95,.80][i]*(1-rope)+.10*Math.sin(i*1.9+f.own*8);
 const loads=w.walk.duty(w.speed);
 // A blade rises where the arm bears his weight.
 for(const [K,d] of SIDES)b('blade'+K).position.y+=(.012+.018*d*w.wave(1,.30))*w.moving*up+.012*rear-.03*mass;
 r.solve();LOCKS.forEach((_,i)=>hang(f,m,i));
 w.feet.forEach((foot,i)=>{const K=i?'L':'R',d=i?1:-1,hand='hand'+K,home=w.homes[i],cycle=(w.phase+home.phase)%1,held=cycle<loads,s=held?cycle/loads:(cycle-loads)/(1-loads),go=w.moving;
  // Hooked fingers drag at the end of a haul, hang while the arm swings and are flat again before they strike.
  const hook=held?smooth(.55,1,s)*go:(1-smooth(0,.45,s))*go,air=held?0:Math.sin(Math.PI*s)*go,wide=m.wipe*air,reach=raises(r,K)?palm:0,begs=raises(r,K)?m.ask*(1-f.sleep):0;
  const bend=.25*hook+.18*air*(1-m.wipe),ahead=foot.z-.02+.05*run;
  // At full speed the swinging hand would run far ahead of him; he is not that long.
  at.set(foot.x+d*.30*wide,foot.y*(1-.8*m.wipe)+WRIST,ahead>.38?.38+(ahead-.38)*.3:ahead);euler.set(bend,-d*(.10+.7*wide),0);hold.setFromEuler(euler);pole.set(d,.10,-.35);
  let knuckle=.06*go+.25*hook+.24*air*(1-m.wipe),tip=.06+.58*hook+.22*air*(1-m.wipe),spread=.05+.10*m.halt;
  if(m.halt>.002){// Suspecting, one arm stays out in the middle of its haul, as far as it goes.
   const q=smooth(0,.20,m.stood<0?1:m.stood),p=m.rest[i],out=d===m.lead?(raises(r,K)?.35:1):0;goal.set(mix(p.x,d*mix(clamp(Math.abs(p.x),.14,.26),.31,out),q),mix(p.y,WRIST,q),mix(p.z,mix(clamp(p.z,-.02,.30),.44,out),q));at.lerp(goal,m.halt);}
  m.hands[i].copy(at);
  if(m.pat>.002){// Both palms search the floor where the light was, three strokes a second, beyond the rim of his own mud.
   const beat=f.t*3+f.own*7,n=Math.floor(beat),mine=(n+i)%2===0?n:n-1,p=Math.min(1,(beat-mine)/2*2.4),q=smooth(0,.8,p),x=(k:number)=>d*(.14+.26*dice(k*3.1+i)),z=(k:number)=>.35+.13*dice(k*5.7+i+.4);
   goal.set(mix(x(mine-2),x(mine),q),WRIST+.07*Math.sin(Math.PI*Math.min(1,p/.85))**1.4,mix(z(mine-2),z(mine),q));at.lerp(goal,m.pat);spread=mix(spread,.16,m.pat);}
  if(m.feel>.002&&f.quarry&&(f.quarry.x>=0)===(d>0)){goal.set(d*.36,WRIST,.40);at.lerp(goal,m.feel);at.y+=.06*Math.sin(Math.PI*m.feel);other.setFromEuler(euler.set(0,d*.35,0));hold.slerp(other,m.feel);spread=mix(spread,.26,m.feel);knuckle*=1-m.feel;tip*=1-m.feel;}
  if(reach>.001){// Out to the side and up, then open towards the light, one finger after the other.
   goal.set(d*mix(.40,.33,reach),mix(.40,.965,smooth(0,1,reach)),mix(.30,.21,reach));const lift=smooth(0,.35,reach);at.lerp(goal,lift);at.x+=d*.20*Math.sin(Math.PI*lift);other.setFromEuler(euler.set(-1.42,d*.10,-d*.10));hold.slerp(other,smooth(.05,.75,reach));pole.lerp(goal.set(d,-.15,-.25),reach);
   knuckle=mix(knuckle,.55,reach);tip=mix(tip,.75,reach);spread=mix(spread,.13,reach);}
  if(begs>.001){// Palm up along the floor: he asks for the lamp.
   goal.set(d*.10,.17,.50);at.lerp(goal,begs);other.setFromEuler(euler.set(-.12,-d*.12,d*Math.PI*.96));hold.slerp(other,begs);pole.lerp(goal.set(d,-.35,-.2),begs);knuckle=mix(knuckle,-.42,begs);tip=mix(tip,-.10,begs);spread=mix(spread,.10,begs);}
  if(mass>.001){// Asleep one hand lies under his face and the other is turned back into the mud, so that nothing pale shows; struck, both are thrown wide.
   goal.set(d*mix(d>0?.13:.43,.50,struck),.030,mix(d>0?.17:-.20,d>0?.31:.22,struck));at.lerp(goal,mass);other.setFromEuler(euler.set(.03,d*mix(d>0?-.45:2.6,.9,struck),0));hold.slerp(other,mass);pole.lerp(goal.set(d,-.42,d>0?-.4*(1-struck):.25-.6*struck),mass);knuckle=mix(knuckle,mix(d>0?0:.15,.12,struck),mass);tip=mix(tip,mix(d>0?.05:.18,.18,struck),mass);spread=mix(spread,.12*struck,mass);}
  // Whatever the fingers do, their tips stay on the floor and not in it.
  const tilt=mix(bend,.03,mass);at.y=Math.max(at.y,(1-Math.max(reach,begs))*(WRIST-.004+.086*Math.sin(tilt)+.046*Math.sin(tilt+knuckle*1.12)+.052*Math.sin(tilt+(knuckle+tip)*1.1)));
  fingers(r,hand,d,knuckle,tip,spread,n=>reach>.001?smooth(.40+.09*n,.80+.09*n,reach):0);
  r.reach('arm'+K,at,pole,hold);
  // The web hangs straight down from the elbow. On the floor it folds together, in the air it is a rag.
  const wing=b('wing'+K),elbow=r.at('fore'+K,goal);turned(r,'arm'+K,wing.quaternion).invert().multiply(other.setFromEuler(euler.set(.10*w.wave(1,i*.5)*f.idle,0,0)));wing.scale.y=clamp((elbow.y-.004)/.20,.05,1);});
}
/** The first of them raises his left, the second his right: that one has lost his rope. */
const raises=(r:Rig,K:string)=>(K==='L')===r.has('rope0'),bump=(x:number)=>Math.exp(-x*x);

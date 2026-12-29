import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {gait} from '../gait.ts';
import {mix,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {EYE,head} from './_hotelStaff-head.ts';
import {ANKLE,COTTON,ELBOW,FOOT,HIP,KNEE,LEG,OVER,PELVIS,SHOULDER,WRIST,jacket,leg,sleeve} from './_hotelStaff-uniform.ts';

// 夜勤の係員. The man the note speaks of. He was sent to look after a guest and still does: he bows lower than any manual
// asks, and with the bow still held only his face comes up. Face up: he has you. Face down: he is out.
const BARE:Stuff={color:'#b9ae9c',rough:.55,mottle:.3},NAIL:Stuff={color:'#a3978a',rough:.35,mottle:0};

/** How a hand is held: where its fingers point and where its back faces. */
const X=new THREE.Vector3(),YY=new THREE.Vector3(),Z=new THREE.Vector3(),BASIS=new THREE.Matrix4();
const held=(side:number,fingers:Vec,back:Vec)=>{YY.set(...fingers).normalize().negate();X.set(...back).multiplyScalar(side);X.addScaledVector(YY,-X.dot(YY)).normalize();Z.crossVectors(X,YY);return new THREE.Quaternion().setFromRotationMatrix(BASIS.makeBasis(X,YY,Z));};
/** The hands are modelled as they are clasped, so a hold is the turn from there. */
const clasped={L:held(1,[-.90,-.42,.05],[0,.08,1]),R:held(-1,[.90,-.42,.05],[0,.08,1])},both=(fingers:Vec,back:Vec)=>({L:held(1,fingers,back).multiply(clasped.L.clone().invert()),R:held(-1,[-fingers[0],fingers[1],fingers[2]],[-back[0],back[1],back[2]]).multiply(clasped.R.clone().invert())});
const CLASP=both([-.90,-.42,.05],[0,.08,1]),THIGHS=both([-.10,-.97,.12],[.12,.10,1]),SIDES=both([0,-1,.04],[1,0,.12]),TUG=both([-.10,-.98,-.05],[.35,0,1]),OFFER=both([.22,.10,1],[0,-1,.1]),CURL={L:new THREE.Vector3(0,0,1).applyQuaternion(clasped.L),R:new THREE.Vector3(0,0,-1).applyQuaternion(clasped.R)};

/** Only the backs of the gloves are clean. Palms, edges and wrists are grey from the brass he polishes, so that from behind nothing
 * on them is white. `u` runs round a hand or a finger, .25 is its back. */
const worn=(u:number)=>1-.26*smooth(.70,-.10,Math.sin(u*Math.PI*2));
/** A hand in a cotton glove a little too large. `bare` is the hand without it: thinner, with nails. The fingers lie side by
 * side; nobody ever taught him to spread them. Described as if it hung down: a out of its back, b up the arm, c to the thumb. */
function glove(s:Sculpt,k:'L'|'R',d:number,bare:boolean,fine:number){
 const wrist=s.joint('hand'+k),turn=clasped[k],g=bare?.90:1,stuff=bare?BARE:COTTON,name='hand'+k,v=new THREE.Vector3(),knuckle=-.088,mid=-.134;
 const place=(a:number,b:number,c:number,out:THREE.Vector3)=>out.set(d*a,b,c).applyQuaternion(turn).add(wrist),at=(a:number,b:number,c:number):Vec=>place(a,b,c,v).toArray(),along=(p:THREE.Vector3)=>v.copy(p).sub(wrist).dot(DOWN[k]);
 s.bone(name+'-fingers',name,at(0,knuckle,.002));s.bone(name+'-tips',name+'-fingers',at(-.004,mid,.002));s.bone(name+'-thumb',name,at(-.004,-.030,.030));
 // One skin from the wrist down to the roots of the fingers; the first two rows lie inside the sleeve and follow the arm.
 const sleeve_=[[-.034,.0255,.0270],[-.014,.0250,.0268]] as const,palm=[[.004,.0215,.0275,.001],[-.016,.0205,.0290,.002],[-.036,.0208,.0375,.004],[-.062,.0184,.0415,.002],[-.082,.0152,.0412,.0],[-.096,.0075,.0370,-.001]] as const,into=new THREE.Vector3(d*.051,.008,-.045).normalize(),side=new THREE.Vector3(),deep=new THREE.Vector3();
 s.net({nu:Math.round(13*fine),nv:sleeve_.length+palm.length-1,exact:true,closed:true,flip:d<0,ends:[false,true],stuff,shade:(_p,u,v)=>bare?1:worn(u)*mix(.82,1,smooth(.20,.55,v)),bind:(p,_u,v)=>{const j=Math.round(v*(sleeve_.length+palm.length-1));if(j<2)return 'cuff'+k;const t=smooth(knuckle+.018,knuckle-.008,along(p));return [[name,1-t],[name+'-fingers',t]];},at:(u,v,out)=>{
  const j=Math.round(v*(sleeve_.length+palm.length-1)),a=u*Math.PI*2,sin=Math.sin(a),cos=Math.cos(a);
  if(j<2){const [q,rx,rz]=sleeve_[j];side.set(d,0,0).applyQuaternion(turn);side.addScaledVector(into,-side.dot(into)).normalize();deep.crossVectors(into,side).multiplyScalar(-d);out.copy(wrist).addScaledVector(into,-q).addScaledVector(side,sin*rx*g).addScaledVector(deep,cos*rz*g);return;}
  const [b,rx,rz,c]=palm[j-2],bump=sin>0&&j>5?.0024*Math.cos((cos*rz-.001)/.0197*Math.PI*2)*(j===6?1:.6):0;place((sin*rx+bump-(sin<0&&j>3&&j<7?.0025*sin*sin:0))*g,b,(c+cos*rz)*g,out);}});
 // A finger: root, first joint, a slight thickening at the second, a blunt end. The little one curls furthest.
 const digit=(rows:readonly (readonly [number,number])[],path:(q:number)=>Vec,r:number,bind:Bind)=>s.net({nu:7,nv:rows.length-1,exact:true,closed:true,flip:d<0,ends:[false,true],stuff,bind,shade:(_p,u,v)=>mix(.78,1,smooth(0,.35,v))*(bare?1:worn(u)),at:(u,v,out)=>{
  const [q,w]=rows[Math.round(v*(rows.length-1))],[a0,b0,c0]=path(q),[a1,b1,c1]=path(q+.02),l=Math.hypot(a1-a0,b1-b0,c1-c0),ta=(a1-a0)/l,tb=(b1-b0)/l,a=u*Math.PI*2,sin=Math.sin(a)*r*w,cos=Math.cos(a)*r*w,tc=(c1-c0)/l;
  place(a0-tb*sin,b0+ta*sin+tc*cos,c0+cos,out);}});
 const FINGER=[[-.08,1],[.20,1],[.42,.96],[.50,1.02],[.74,.92],[.91,.84],[.985,.58]] as const;
 ([[.088,.0112,.0290,.012],[.098,.0116,.0096,.015],[.091,.0112,-.0098,.019],[.073,.0100,-.0280,.025]] as const).forEach(([l,w,c,curl],i)=>{
  const path=(q:number):Vec=>[(i===1?.003:i===3?-.003:.001)*g-curl*q*q,knuckle+.004-l*q*(1-.04*q),(c-(c-.001)*.20*q)*g];
  digit(FINGER,path,w*g,p=>{const t=smooth(mid+.010,mid-.010,along(p));return [[name+'-fingers',1-t],[name+'-tips',t]];});
  if(bare){const [a,b,cc]=path(.86);s.ball(at(a+w*g*.62,b,cc),[.0055,.0065,.0055],{around:7,steps:3,stuff:NAIL,bind:name+'-tips'});}
 });
 digit([[-.05,.9],[.22,1.05],[.50,.95],[.60,1],[.86,.84],[.98,.5]],q=>[-.004-.020*q,-.014-.094*q,.018+.040*q-.010*q*q],.0136*g,p=>{const t=smooth(-.022,-.042,along(p));return [[name,1-t],[name+'-thumb',t]];});
 // Three seams on the back; the wrist is closed with one button.
 if(!bare){for(const c of [.0165,0,-.0165])s.strand([at(.0212,-.030,c*.8),at(.0192,-.056,c),at(.0166,-.080,c*1.10)],.0012,.0010,{steps:2,flat:.7,stuff:COTTON,bind:name,occlusion:.3});s.ball(at(-.0215,-.012,.004),[.0055,.0055,.0055],{around:7,steps:4,stuff:COTTON,bind:name});}
}
const FOREARM={L:new THREE.Vector3(WRIST[0]-ELBOW[0],WRIST[1]-ELBOW[1],WRIST[2]-ELBOW[2]).normalize(),R:new THREE.Vector3(ELBOW[0]-WRIST[0],WRIST[1]-ELBOW[1],WRIST[2]-ELBOW[2]).normalize()};
const DOWN={L:new THREE.Vector3(0,1,0).applyQuaternion(clasped.L),R:new THREE.Vector3(0,1,0).applyQuaternion(clasped.R)};

type Shoe={x:number;y:number;z:number;pitch:number;bear:number;/** How far the drawn foot stands from its footfall. */ox:number;oz:number;/** Where it was when he halted. */fx:number;fz:number;/** The footfall in the last picture, and whether it bore him. */lz:number;down:boolean};
/** What the body remembers of its own last picture, so that no change of mind is a jump. */
type Memory={bend:number;lift:number;near:number;felt:number;stop:number;look:number;give:number;/** Seconds since he halted, and the point of the step he halted in. */halt:number;phase:number;first:number;/** Both feet are home and the stride has them again: it takes the small steps of a turn on the spot. */home:boolean;struck:boolean;/** Footfalls of a search, and how long he still listens to the side. */falls:number;listen:number;shoes:readonly Shoe[]};
const HOME=[-FOOT,FOOT],memories=new WeakMap<Rig,Memory>(),shoe=():Shoe=>({x:0,y:0,z:0,pitch:0,bear:1,ox:0,oz:0,fx:0,fz:0,lz:0,down:true});
/** The feet are planted by the stride; only halting is his own. He closes like a man who has been drilled: the hind foot,
 * then the other, both home within .3 s, and struck they come together at once. A loaded foot is never drawn along. */
function footing(f:Frame,m:Memory){
 const w=f.stride,struck=f.read==='stunned',walking=!struck&&w.phase!==m.phase;m.phase=w.phase;
 if(walking){if(m.halt){
  // The ground went by under a standing footfall: that is how far he has come in this picture.
  let gone=0;w.feet.forEach((foot,i)=>{const by=m.shoes[i].lz-foot.z;if(foot.load&&by<.12)gone=Math.max(gone,by);});m.shoes.forEach((s,i)=>{s.ox=s.x-w.feet[i].x;s.oz=s.z-(gone||w.speed*f.dt)-w.feet[i].z;});}m.halt=0;m.home=false;}else{if(!m.halt||struck&&!m.struck){m.halt=0;m.home=false;m.first=w.feet[0].z+m.shoes[0].oz<w.feet[1].z+m.shoes[1].oz?0:1;m.shoes.forEach((s,i)=>{s.fx=w.feet[i].x+s.ox;s.fz=w.feet[i].z+s.oz;});}m.halt+=f.dt;if(!struck&&(m.halt<=f.dt&&!m.struck||m.halt>.34&&w.feet.every((foot,i)=>foot.load===1&&Math.hypot(foot.x-HOME[i],foot.z)<.05)))m.home=true;}
 const settled=m.home;m.struck=struck;
 // Searching he turns his head to a door at every eighth footfall and does not slow down for it.
 const seeking=f.read==='search'||f.read==='patrol'&&f.search>.5;if(!seeking)m.falls=m.listen=0;m.listen-=f.dt;
 w.feet.forEach((foot,i)=>{const s=m.shoes[i],down=foot.load>0;let up=0,q=0;if(down&&!s.down&&seeking&&++m.falls%8===0)m.listen=.8;s.down=down;
  if(walking||settled){
   // Setting off, the stride may already count on a foot that still stands beside the other. That one catches up in a low,
   // slow step, and the other does not overtake it before: his first two steps are short.
   const far=Math.hypot(s.ox,s.oz),creep=foot.load&&!settled,keep=creep?far&&Math.max(0,1-.64*f.dt/far):Math.exp(-f.dt*14);s.ox*=keep;s.oz*=keep;if(creep)up=.018*smooth(0,.12,far);
   const other=w.feet[1-i],late=Math.hypot(m.shoes[1-i].ox,m.shoes[1-i].oz);if(!foot.load&&other.load&&late>.12)s.oz=Math.min(s.oz,other.z-Math.sqrt(late*late-.0144)-.02-foot.z);
  }
  else{const late=struck||i===m.first?0:.13;q=smooth(late,late+.16,m.halt);up=.026*Math.sin(Math.PI*q)*Math.min(1,Math.hypot(s.fx-HOME[i],s.fz)*5);s.ox=mix(s.fx,HOME[i],q)-foot.x;s.oz=mix(s.fz,0,q)-foot.z;}
  s.x=foot.x+s.ox;s.z=foot.load?foot.z+s.oz:Math.min(foot.z+s.oz,.40);s.y=mix(foot.y,0,q)+up;s.pitch=foot.pitch*(1-q);s.bear=Math.max(foot.bear,q);s.lz=foot.z;});
}
const smoother=(x:number)=>x*x*(3-2*x),clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** Seconds since he began to wake, read back from the fading sleep. */
const awake=(sleep:number)=>1.5*(.5-Math.sin(Math.asin(clamp(2*sleep-1,-1,1))/3));
const plant=(r:Rig,shoes:readonly Shoe[])=>shoes.forEach((s,i)=>{const d=i?1:-1,p=s.pitch,back=p>0?.12:-.045;target.set(s.x,s.y+ANKLE*Math.cos(p)+back*Math.sin(p),s.z+back-back*Math.cos(p)+ANKLE*Math.sin(p));r.reach(i?'legL':'legR',target,pole.set(0,0,1),hold.setFromEuler(euler.set(p,d*.10,0)));});
const BOW=63*Math.PI/180,LOW=82*Math.PI/180;
const hold=new THREE.Quaternion(),lean=new THREE.Quaternion(),target=new THREE.Vector3(),spot=new THREE.Vector3(),slack=new THREE.Vector3(),pole=new THREE.Vector3(),euler=new THREE.Euler();

export const hotelStaff:Design={
 variants:2,
 *build(s,variant){
  const fine=s.detail<1?.80:1,mirrored=([x,y,z]:Vec,d:number):Vec=>[x*d,y,z];
  s.bone('hips',null,[0,PELVIS,0]);s.bone('spine','hips',[0,1.02,0]);s.bone('chest','spine',[0,1.20,-.005]);s.bone('neck','chest',[0,1.452,-.012]);s.bone('head','neck',[0,1.530,.002]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('eye'+k,'head',[d*EYE[0],EYE[1],EYE[2]]);s.bone('arm'+k,'chest',mirrored(SHOULDER,d));s.bone('fore'+k,'arm'+k,mirrored(ELBOW,d));s.bone('cuff'+k,'fore'+k,mirrored(WRIST,d));s.bone('hand'+k,'fore'+k,[d*WRIST[0],WRIST[1],WRIST[2]+OVER[k]]);s.bone('thigh'+k,'hips',[d*FOOT,HIP,0]);s.bone('shin'+k,'thigh'+k,[d*FOOT,KNEE,.012]);s.bone('foot'+k,'shin'+k,[d*FOOT,ANKLE,0]);}
  s.bone('flapF','spine',[0,.945,.06]);s.bone('flapB','spine',[0,.945,-.06]);
  yield;jacket(s,variant?4:5,fine);
  for(const [k,d] of [['L',1],['R',-1]] as const){
   sleeve(s,k,d,fine);yield;leg(s,k,d,fine);const bare=variant===1&&d<0;
   glove(s,k,d,bare,fine);
  }
  yield;head(s,variant?-1:1);
 },
 joints(r){
  for(const [k,d] of [['L',1],['R',-1]] as const){
   r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);
   // The arm is modelled bent: its hinge is square to shoulder, elbow and wrist as they rest.
   const s=new THREE.Vector3(...SHOULDER),n=new THREE.Vector3(...WRIST).sub(s).normalize(),p=new THREE.Vector3(...ELBOW).sub(s);p.addScaledVector(n,-p.dot(n)).normalize();r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[d*p.x,p.y,p.z]);
  }
 },
 feet:[{x:-FOOT,z:0,phase:0},{x:FOOT,z:0,phase:.5}],walk:gait(.50,.42,.58,.03,{plant:.385,roll:.40}),
 pose(f){
  const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation,read=f.read,old=memories.get(r),stun=clamp(f.stun*1.02)**1.3;
  const wake=f.sleep>0?awake(f.sleep):1.5,clasp=smooth(.75,1.3,wake),tug=smooth(.12,.36,wake)*(1-smooth(.72,.95,wake));
  // The bow is all that `open` drives: down until .45, held, and from .55 on only the face comes up out of it.
  const felt=f.felt&&read==='suspect',down=read==='startle'?1:read==='suspect'&&!felt?smooth(0,.45,f.open):0,up=read==='startle'||read==='chase'?1:read==='suspect'?smooth(.55,1,f.open):0;
  const goal={bend:down,lift:up,near:read==='chase'?f.near:0,felt:felt?1:0,stop:f.stand?.why==='stop'||old&&old.listen>0?1:0,look:read==='look'?1:0,give:read==='giveup'?1:0},m:Memory=old??{...goal,halt:9,phase:w.phase,first:0,home:true,struck:false,falls:0,listen:0,shoes:[shoe(),shoe()]};
  if(old){
   // Up out of the bow in .35 s while he is already coming; down as fast as he notices, but a back has weight.
   old.bend=Math.min(Math.max(goal.bend,old.bend-f.dt/.35),old.bend+f.dt*6);
   const glide=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-f.dt*rate));old.lift=read==='chase'?1:glide(old.lift,goal.lift,22);old.near=glide(old.near,goal.near,12);old.felt=glide(old.felt,goal.felt,12);old.stop=glide(old.stop,goal.stop,9);old.look=glide(old.look,goal.look,9);old.give=glide(old.give,goal.give,6);
  }else memories.set(r,m);
  footing(f,m);
  const bend=read==='chase'?smoother(m.bend):m.bend,trunk=mix(BOW*bend,LOW,stun),fold=trunk/BOW,free=1-stun;
  // Pelvis: behind the heels in the bow, ahead of the middle of the step in the walk. It rises and falls over the legs as
  // it must; the small of the back takes that up, and from the belt upwards he moves as if on rails.
  const back=.18*Math.min(1.35,Math.sin(trunk)/Math.sin(BOW)),pace=clamp((w.speed-1)/1.3),ahead=mix(.045,.070,pace)*w.moving*free,hips=r.bone('hips'),level=mix(.004,mix(.034,.046,pace),w.moving*free);
  let y=PELVIS-mix(.004,.012,w.moving*free);m.shoes.forEach(foot=>{if(!foot.bear)return;const roll=Math.max(0,foot.pitch),reach=foot.z+roll*.13-(ahead-back),most=PELVIS-HIP+ANKLE+foot.y+roll*.11+Math.sqrt(Math.max(.2,(LEG*.998)**2-reach*reach));if(most<y)y+=(most-y)*foot.bear;});y=Math.min(y,PELVIS-.040*stun);
  hips.position.set(0,y,ahead-back);hips.rotation.set(trunk*.84,0,0);b('spine').set(trunk*.10,0,0);b('chest').set(trunk*.06+.05*m.give,0,0);r.bone('spine').position.y+=(PELVIS-level-y)*w.moving*free;
  // Shoulders sink when he gives up; nothing else about him changes but where his face is.
  for(const k of ['L','R'])r.bone('arm'+k).position.y-=.022*m.give;
  // The face goes where he looks. In the bow it is gone, then it alone returns.
  const lead=f.lead*free,side=Math.abs(f.lead)>.12?Math.sign(f.lead):f.side,nod=m.look*7*Math.PI/180*(1-smooth(0,.2,Math.abs(f.left-.2))),listen=m.stop*free;
  const raise=m.lift*fold*free,hang=Math.min(1,fold)*(1-m.lift)*free,yaw=lead*(1-m.stop)+side*35*Math.PI/180*listen;
  b('neck').set(.26*hang-.42*raise+.06*f.sleep+.22*m.give+nod*.4+.12*stun,yaw*.38,-side*.05*listen);b('head').set(.34*hang-.74*raise+.05*f.sleep+.34*m.give+nod*.6+.14*stun,yaw*.62,-side*.055*listen);
  // His eyes finish what the neck does not do: out of the bow he looks up from under his brows.
  const gazeUp=f.quarry?Math.atan2(f.quarry.y-1.6+.18*bend,Math.max(.7,f.quarry.z)):0,eyes=clamp(trunk-1.16*raise+gazeUp*m.lift,-.2,.30)*free*(m.lift>.02?1:0);
  for(const k of ['L','R'])b('eye'+k).set(-eyes*.8,clamp(yaw*.25,-.2,.2),0);
  // Skirts of the jacket: the front one lies on the thighs, the back one is drawn over the seat; in the walk each gives way to its leg.
  let step=0,trail=0;for(const foot of m.shoes){step=Math.max(step,foot.z-ahead);trail=Math.max(trail,ahead-foot.z-.06);}b('flapF').set(-trunk*1.18-.85*step,0,0);b('flapB').set(-trunk*.22+.95*trail*w.moving*free,0,0);
  r.solve();plant(r,m.shoes);
  lean.setFromEuler(euler.set(trunk,0,0));
  for(const [k,d] of [['L',1],['R',-1]] as const){
   // Clasped before the belly, left on right, resting on each other; the place rides with the jacket.
   r.at('spine',target,[d*WRIST[0],WRIST[1],WRIST[2]+OVER[k]]);hold.copy(lean).multiply(CLASP[k]);pole.set(d*.9,-.5,-.75);
   const go=(at:THREE.Vector3,how:THREE.Quaternion,weight:number)=>{if(weight<=0)return;target.lerp(at,weight);hold.slerp(how,weight);};
   // Bowing he lays his hands on his thighs; struck, his arms hang straight down from the shoulders to the knees.
   if(fold>0){r.at('thigh'+k,spot,[d*.078,.715,.108]);if(stun>0){r.at('arm'+k,slack);spot.lerp(slack.set(slack.x-d*.030,slack.y-.475,slack.z-.03),stun);}go(spot,THIGHS[k],smooth(.05,.95,Math.min(1,fold)));pole.lerp(spot.set(d*.30,.45,-1),Math.min(1,fold));}
   if(clasp<1){const s=1-clasp;go(spot.set(d*.232,.842,.020),SIDES[k],s);pole.lerp(spot.set(d*.25,0,-1),s);if(tug>0){const pull=smooth(.40,.62,wake)*(1-smooth(.62,.74,wake));go(spot.set(d*.115,.925-.022*pull,.150),TUG[k],tug);}}
   // The nearer hand goes out as if to take a coat; in the last metre the right one: this way, please.
   const reachOut=m.felt*(d===(f.quarry?Math.sign(f.quarry.x)||1:1)?1:0);if(reachOut>.001)go(spot.set(d*.16,.98,.38),OFFER[k],reachOut);
   if(d<0&&m.near>.001)go(spot.set(-.12,1.12,.385),OFFER[k],m.near*free);
   if(reachOut>.001||d<0&&m.near>.001)pole.lerp(spot.set(d*.35,-1,-.45),d<0?Math.max(reachOut,m.near*free):reachOut);
   r.reach('arm'+k,target,pole,hold);
   // The wrist inside the sleeve takes half of the hand's turning, or the glove would be wrung where it comes out.
   const q=r.bone('hand'+k).quaternion,n=FOREARM[k],turned=2*Math.atan2(q.x*n.x+q.y*n.y+q.z*n.z,q.w);r.bone('cuff'+k).quaternion.setFromAxisAngle(n,.55*Math.atan2(Math.sin(turned),Math.cos(turned)));
   const ease=Math.min(1,fold),flat=Math.max(reachOut,d<0?m.near:0);const curl=(part:string,angle:number)=>r.bone('hand'+k+part).quaternion.setFromAxisAngle(CURL[k],angle);curl('-fingers',mix(.04+.12*ease,-.06,flat));curl('-tips',mix(.05+.16*ease,.0,flat));
  }
 },
};

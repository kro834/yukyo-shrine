import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {plantFeet} from '../biped.ts';
import {gait} from '../gait.ts';
import {hand} from '../hand.ts';
import {KURO} from '../palette.ts';
import {mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {EYE,head,profile} from './_hotelStaff-head.ts';

// 夜勤の係員. The man the note speaks of. He was sent to look after a guest and still does: he bows lower than any manual
// asks, and with the bow still held only his face comes up. Face up: he has you. Face down: he is out.
const CLOTH:Stuff={color:'#1d2421',rough:.76,weave:.7,mottle:.35},TROUSER:Stuff={color:'#1b1f1e',rough:.80,weave:.7,mottle:.4},SEAM:Stuff={color:'#121715',rough:.85,weave:.5},BRASS:Stuff={color:'#5e4a24',rough:.5,metal:.6,mottle:.5},PLATE:Stuff={color:'#6e5a30',rough:.2,metal:.55,mottle:.15},
 COTTON:Stuff={color:'#c4bba8',rough:.95,weave:.5,mottle:.25},SHOE:Stuff={color:'#14110f',rough:.22,mottle:.2},SOLE:Stuff={color:'#0f0d0c',rough:.7},BARE:Stuff={color:'#b9ae9c',rough:.55,mottle:.3},NAIL:Stuff={color:'#a3978a',rough:.35,mottle:0};

/** Hip, knee and ankle: a leg long enough to step out without the pelvis sinking. */
const HIP=.905,KNEE=.485,ANKLE=.078,LEG=HIP-ANKLE,FOOT=.066,PELVIS=.90;
const SHOULDER:Vec=[.185,1.365,-.005],ELBOW:Vec=[.240,1.083,-.012],WRIST:Vec=[.071,1.037,.150];

// The jacket as a surface that buttons, plate and seams can be laid on: half width, front and back of the midline by height.
const Y=[.815,.86,.92,1.0,1.1,1.2,1.3,1.36,1.40,1.43,1.455],girth=profile(Y,[.181,.181,.176,.168,.172,.182,.188,.178,.150,.108,.070]),chestLine=profile(Y,[.119,.122,.121,.117,.121,.126,.121,.109,.094,.077,.062]),backLine=profile(Y,[-.120,-.124,-.121,-.107,-.105,-.113,-.123,-.122,-.112,-.093,-.080]);
const onJacket=(a:number,y:number,off:number,out:THREE.Vector3)=>{const s=Math.sin(a),c=Math.cos(a),f=chestLine(y),b=backLine(y);return out.set((girth(y)+off)*Math.sign(s)*Math.abs(s)**.86,y,(c>0?f+off:-b+off)*Math.sign(c)*Math.abs(c)**.9);};
const TRUNK:Bind=p=>{
 const hang=smooth(.965,.85,p.y),front=smooth(-.05,.05,p.z),spine=smooth(.96,1.08,p.y),chest=smooth(1.13,1.27,p.y);
 return [['flapF',hang*front],['flapB',hang*(1-front)],['hips',(1-hang)*(1-spine)],['spine',spine*(1-chest)],['chest',chest]];
};
function jacket(s:Sculpt,buttons:number,fine:number){
 const p=new THREE.Vector3(),q=new THREE.Vector3(),at=(a:number,y:number,off:number):Vec=>{onJacket(a,y,off,p);return [p.x,p.y,p.z];};
 // The hem is turned in: the net begins inside, comes round the edge and climbs to the collar.
 const rows=profile([0,.05,.09,.13,.40,.72,.86,1],[.90,.83,.815,.83,1.0,1.26,1.375,1.455]);
 s.net({nu:Math.round(38*fine),nv:Math.round(25*fine),closed:true,flip:true,stuff:CLOTH,bind:TRUNK,blend:[KURO,(_p,_u,v)=>v<.06?1:0],at:(u,v,out)=>{
  const a=(u-.5)*Math.PI*2,y=rows(v),inside=smooth(.10,.05,v);onJacket(a,y,-.011*inside+.0035*(noise(a*1.3+4,y*7)-.5)*smooth(.1,.2,v),out);
  // Left over right, as living men button it.
  if(!inside&&a>-.10&&a<1.2)out.z+=.0028;
 }});
 const edge=[1.45,1.40,1.30,1.18,1.05,.93,.818].map(y=>at(-.115,y,.002));s.strand(edge,.0030,.0030,{steps:12,flat:.6,stuff:CLOTH,bind:TRUNK});
 for(const a of [.62,-.62])s.strand([1.18,1.08,.96,.87].map(y=>at(a,y,-.0004)),.0016,.0016,{steps:5,flat:.5,stuff:SEAM,bind:TRUNK});
 s.strand([1.44,1.36,1.2,1.0,.9,.82].map(y=>at(Math.PI,y,.0002)),.0020,.0024,{steps:8,flat:.5,stuff:SEAM,bind:TRUNK});
 for(let i=0;i<buttons;i++){const y=1.392-i*.372/(buttons-1);onJacket(.0,y,.0035,p);onJacket(0,y+.01,.0035,q);s.ball([.004+.0015*noise(i*3.1,2),y,p.z+.0035],[.0105,.0105,.0050],{around:9,steps:4,turn:[-Math.atan2(q.z-p.z,.01),0,0],stuff:BRASS,bind:TRUNK});}
 // His name plate. Polished every night, and nothing on it.
 onJacket(.62,1.285,.005,p);s.slab([p.x,p.y,p.z],[.070,.018,.0035],{bevel:.0012,turn:[-.03,.50,-.02],stuff:PLATE,bind:TRUNK});
 // Stand collar with a rounded gap at the throat, and 3 mm of a clean inner one.
 const collar=(top:number,r:number,thick:number,stuff:Stuff,gap:number)=>s.net({nu:Math.round(24*fine),nv:5,exact:true,stuff,bind:'chest',flip:true,at:(u,v,out)=>{
  const j=Math.round(v*5),a=gap+(Math.PI*2-gap*2)*u,back=(1-Math.cos(a))/2,h=[0,.6,1,1,.6,.1][j],w=j<3?thick:0,round=1-.35*smooth(.10,.0,Math.min(u,1-u))*(h>.9?1:0);
  out.set(Math.sin(a)*(r+w),mix(1.432,1.452,back)+top*h*round,-.012+Math.cos(a)*(r+w-.002));}});
 collar(.040,.0625,.0045,CLOTH,.07);collar(.0435,.0605,.0012,COTTON,.10);
}
/** Sleeve, cuff and the lining one sees from below. The elbow is bent as he always holds it: hands clasped before him. */
function sleeve(s:Sculpt,k:string,d:number,fine:number){
 const m=(x:number,y:number,z:number):Vec=>[d*x,y,z],bind:Bind=(_p,_u,v)=>{const a=smooth(.02,.13,v),f=smooth(.50,.64,v);return [['chest',1-a],['arm'+k,a*(1-f)],['fore'+k,f]];};
 s.loft([{at:m(.140,1.372,-.008),rx:.046,rz:.040},{at:m(.186,1.352,-.008),rx:.062,rz:.050},{at:m(.212,1.27,-.010),rx:.061,rz:.050},{at:m(.228,1.18,-.014),rx:.056,rz:.047},{at:m(.240,1.10,-.012),rx:.052,rz:.045},{at:m(.231,1.060,.014),rx:.050,rz:.044},{at:m(.192,1.052,.058),rx:.047,rz:.043},{at:m(.135,1.046,.106),rx:.042,rz:.040},{at:m(.086,1.040,.143),rx:.0375,rz:.0365},{at:m(.0845,1.0398,.144),rx:.0345,rz:.0335},{at:m(.105,1.042,.128),rx:.032,rz:.031}],
  {around:Math.round(14*fine),steps:Math.round(24*fine),stuff:CLOTH,bind,blend:[KURO,(_p,_u,v)=>smooth(.955,.975,v)],folds:{depth:.045,count:5,seed:d*2+5,from:.2,to:.9,twist:1.4},
  push:(p,u,v)=>{const near=Math.exp(-(((v-.555)/.075)**2)),inner=.5+.5*Math.sin(u*Math.PI*2+(d>0?2.4:.7));p.y+=near*.0055*Math.sin(v*88)*inner;}});
}
function leg(s:Sculpt,k:string,d:number,fine:number){
 const bind:Bind=p=>{const hip=smooth(p.z<0?.80:.855,p.z<0?.93:.925,p.y),thigh=smooth(KNEE-.05,KNEE+.05,p.y);return [['hips',hip],['thigh'+k,(1-hip)*thigh],['shin'+k,(1-hip)*(1-thigh)]];};
 s.loft([{at:[d*.066,.10,.004],rx:.053,rz:.064},{at:[d*.066,.050,.008],rx:.060,rz:.073},{at:[d*.066,.042,.009],rx:.064,rz:.078},{at:[d*.066,.055,.009],rx:.0655,rz:.0795},{at:[d*.066,.25,-.004],rx:.0655,rz:.074},{at:[d*.067,KNEE,.004],rx:.068,rz:.075},{at:[d*.071,.70,.000],rx:.077,rz:.089},{at:[d*.074,.82,-.004],rx:.088,rz:.100},{at:[d*.072,.90,-.002],rx:.094,rz:.108},{at:[d*.066,.97,0],rx:.090,rz:.100}],
  {around:Math.round(16*fine),steps:Math.round(24*fine),level:true,stuff:TROUSER,bind,blend:[KURO,(_p,_u,v)=>v<.05?1:0],push:(p,u,v)=>{
   // The pressed crease, front and back; above the shoe the cloth breaks once.
   const fold=Math.abs(Math.cos(u*Math.PI*2))**14*smooth(.86,.6,v);p.z+=Math.sign(p.z)*.0075*fold;if(p.y<.2){const front=smooth(-.03,.06,p.z);p.y+=.016*front*smooth(.12,.05,p.y);p.z+=.006*front*Math.sin(p.y*46)*smooth(.2,.1,p.y);}}});
 const shoe=(z:number,w:number,h:number,x=0)=>({at:[d*(.067+x),.009+h/2,z] as Vec,rx:w,rz:h/2,round:.82});
 s.loft([shoe(-.067,.020,.046),shoe(-.058,.029,.062),shoe(-.02,.033,.082),shoe(.045,.036,.076),shoe(.090,.042,.056,.001),shoe(.135,.0455,.043,.003),shoe(.170,.039,.036,.001),shoe(.189,.025,.029,-.002),shoe(.197,.009,.018,-.003)],{around:12,steps:Math.round(13*fine),stuff:SHOE,bind:'foot'+k,ends:[true,true],push:p=>{p.y=Math.max(p.y,.009);}});
 const sole=(z:number,w:number,x=0)=>({at:[d*(.067+x),.006,z] as Vec,rx:w,rz:.006,round:.1});
 s.loft([sole(-.071,.021),sole(-.060,.031),sole(-.02,.034),sole(.045,.0345),sole(.090,.0435,.001),sole(.135,.0475,.003),sole(.170,.041,.001),sole(.191,.027,-.002),sole(.200,.010,-.003)],{around:8,steps:9,stuff:SOLE,bind:'foot'+k,ends:[true,true]});
}

/** How a hand is held: where its fingers point and where its back faces. */
const X=new THREE.Vector3(),YY=new THREE.Vector3(),Z=new THREE.Vector3(),BASIS=new THREE.Matrix4();
const held=(side:number,fingers:Vec,back:Vec)=>{YY.set(...fingers).normalize().negate();X.set(...back).multiplyScalar(side);X.addScaledVector(YY,-X.dot(YY)).normalize();Z.crossVectors(X,YY);return new THREE.Quaternion().setFromRotationMatrix(BASIS.makeBasis(X,YY,Z));};
const both=(fingers:Vec,back:Vec)=>({L:held(1,fingers,back),R:held(-1,[-fingers[0],fingers[1],fingers[2]],[-back[0],back[1],back[2]])});
const CLASP=both([-.74,-.66,.06],[0,.10,1]),KNEES=both([-.10,-.97,.12],[.12,.10,1]),SIDES=both([0,-1,.04],[1,0,.12]),TUG=both([-.10,-.98,-.05],[.35,0,1]),OFFER=both([.22,.10,1],[0,-1,.1]);

/** What the body remembers of its own last picture, so that no change of mind is a jump. */
type Memory={bend:number;lift:number;near:number;felt:number;stop:number;look:number;give:number};
const memories=new WeakMap<Rig,Memory>();
const smoother=(x:number)=>x*x*(3-2*x),clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
/** Seconds since he began to wake, read back from the fading sleep. */
const awake=(sleep:number)=>1.5*(.5-Math.sin(Math.asin(clamp(2*sleep-1,-1,1))/3));
const BOW=47*Math.PI/180,LOW=80*Math.PI/180;
const hold=new THREE.Quaternion(),lean=new THREE.Quaternion(),target=new THREE.Vector3(),spot=new THREE.Vector3(),pole=new THREE.Vector3(),euler=new THREE.Euler();

export const hotelStaff:Design={
 variants:2,
 build(s,variant){
  const fine=s.detail<1?.86:1,mirrored=([x,y,z]:Vec,d:number):Vec=>[x*d,y,z];
  s.bone('hips',null,[0,PELVIS,0]);s.bone('spine','hips',[0,1.02,0]);s.bone('chest','spine',[0,1.20,-.005]);s.bone('neck','chest',[0,1.445,-.012]);s.bone('head','neck',[0,1.530,.002]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('eye'+k,'head',[d*EYE[0],EYE[1],EYE[2]]);s.bone('arm'+k,'chest',mirrored(SHOULDER,d));s.bone('fore'+k,'arm'+k,mirrored(ELBOW,d));s.bone('hand'+k,'fore'+k,mirrored(WRIST,d));s.bone('thigh'+k,'hips',[d*FOOT,HIP,0]);s.bone('shin'+k,'thigh'+k,[d*FOOT,KNEE,.012]);s.bone('foot'+k,'shin'+k,[d*FOOT,ANKLE,0]);}
  s.bone('flapF','hips',[0,.945,.06]);s.bone('flapB','hips',[0,.945,-.06]);
  jacket(s,variant?4:5,fine);
  for(const [k,d] of [['L',1],['R',-1]] as const){
   sleeve(s,k,d,fine);leg(s,k,d,fine);const bare=variant===1&&d<0;
   hand(s,{parent:'hand'+k,at:mirrored(WRIST,d),side:d,size:bare?.96:1.02,stuff:bare?BARE:COTTON,nail:bare?NAIL:undefined,curl:.30,spread:.25});
  }
  head(s,variant?-1:1);
 },
 joints(r){
  for(const [k,d] of [['L',1],['R',-1]] as const){
   r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[0,0,1]);
   // The arm is modelled bent: its hinge is square to shoulder, elbow and wrist as they rest.
   const s=new THREE.Vector3(...SHOULDER),n=new THREE.Vector3(...WRIST).sub(s).normalize(),p=new THREE.Vector3(...ELBOW).sub(s);p.addScaledVector(n,-p.dot(n)).normalize();r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,[d*p.x,p.y,p.z]);
  }
 },
 feet:[{x:-FOOT,z:0,phase:0},{x:FOOT,z:0,phase:.5}],walk:gait(.56,.300,.66,.03,{plant:.46,roll:.25}),
 pose(f){
  const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation,read=f.read,old=memories.get(r),stun=smoother(clamp(f.stun*1.02));
  const wake=f.sleep>0?awake(f.sleep):1.5,asleep=1-smooth(.05,.35,wake),clasp=smooth(.75,1.3,wake),tug=smooth(.12,.36,wake)*(1-smooth(.72,.95,wake));
  // The bow is all that `open` drives: down until .45, held, and from .55 on only the face comes up out of it.
  const bows=read==='startle'||read==='suspect'||read==='patrol'&&f.open>.001,down=read==='startle'?1:bows?smooth(0,.45,f.open)*(f.felt&&read==='suspect'?0:1):0,up=read==='startle'?1:bows?smooth(.55,1,f.open):read==='chase'?1:0;
  const goal:Memory={bend:down,lift:up,near:read==='chase'?f.near:0,felt:f.felt&&read==='suspect'?1:0,stop:f.stand?1:0,look:read==='look'?1:0,give:read==='giveup'?1:0},m=old??goal;
  if(old){
   // Up out of the bow in .35 s while he is already coming; down as fast as he notices.
   old.bend=old.bend>goal.bend?Math.max(goal.bend,old.bend-f.dt/.35):goal.bend>old.bend+.25?old.bend+(goal.bend-old.bend)*(1-Math.exp(-f.dt*18)):goal.bend;
   const glide=(from:number,to:number,rate:number)=>from+(to-from)*(1-Math.exp(-f.dt*rate));old.lift=read==='chase'?1:glide(old.lift,goal.lift,22);old.near=glide(old.near,goal.near,12);old.felt=glide(old.felt,goal.felt,12);old.stop=glide(old.stop,goal.stop,9);old.look=glide(old.look,goal.look,9);old.give=glide(old.give,goal.give,6);
  }else memories.set(r,m);
  const bend=read==='chase'?smoother(m.bend):m.bend,trunk=mix(BOW*bend,LOW,stun),fold=trunk/BOW,free=1-stun;
  // Pelvis: behind the heels in the bow, a hand's breadth ahead of the middle of the step in the walk, always at one height.
  const back=.18*Math.min(1.35,Math.sin(trunk)/Math.sin(BOW)),ahead=.045*w.moving,hips=r.bone('hips'),pace=clamp((w.speed-1)/1.4),low=mix(.004,mix(.050,.082,pace),w.moving);
  let y=PELVIS-low;w.feet.forEach(foot=>{if(!foot.bear)return;const reach=foot.z+Math.max(0,foot.pitch)*.13-(ahead-back),most=PELVIS-HIP+ANKLE+foot.y+Math.max(0,foot.pitch)*.11+Math.sqrt(Math.max(.2,(LEG*.998)**2-reach*reach));if(most<y)y+=(most-y)*foot.bear;});
  hips.position.set(0,y,ahead-back);hips.rotation.set(trunk*.80,0,0);b('spine').set(trunk*.13,0,0);b('chest').set(trunk*.07+.05*m.give,0,0);
  // Shoulders sink when he gives up; nothing else about him changes but where his face is.
  for(const k of ['L','R'])r.bone('arm'+k).position.y-=.022*m.give;
  // The face goes where he looks. In the bow it is gone, then it alone returns.
  const lead=f.lead*free,side=Math.abs(f.lead)>.12?Math.sign(f.lead):f.side,nod=m.look*7*Math.PI/180*(1-smooth(0,.2,Math.abs(f.left-.2))),listen=m.stop*free*(f.stand?.why==='stop'||!f.stand?1:.4);
  const raise=m.lift*fold*free,yaw=lead*(1-m.stop)+side*35*Math.PI/180*listen;
  b('neck').set(-.35*raise+.06*f.sleep+.22*m.give+nod*.4-.05*stun,yaw*.38,-side*.05*listen);b('head').set(-.63*raise+.05*f.sleep+.34*m.give+nod*.6-.03*stun,yaw*.62,-side*.055*listen);
  // His eyes finish what the neck does not do: out of the bow he looks up from under his brows.
  const gazeUp=f.quarry?Math.atan2(f.quarry.y-1.6+.18*bend,Math.max(.7,f.quarry.z)):0,eyes=clamp(trunk-.98*raise+gazeUp*m.lift,-.2,.30)*free*(m.lift>.02?1:0);
  for(const k of ['L','R'])b('eye'+k).set(-eyes*.8,clamp(yaw*.25,-.2,.2),0);
  // Skirts of the jacket: the front one lies on the thighs, the back one is drawn over the seat.
  let step=0;for(const foot of w.feet)step=Math.max(step,foot.z-ahead);b('flapF').set(-trunk*.62-.22*step,0,0);b('flapB').set(-trunk*.12,0,0);
  r.solve();plantFeet(f,{knees:.05,turnout:.12});
  lean.setFromEuler(euler.set(trunk,0,0));
  for(const [k,d] of [['L',1],['R',-1]] as const){
   // Clasped before the belly, left on right, resting on each other; the place rides with the jacket.
   r.at('spine',target,[d*WRIST[0],WRIST[1],WRIST[2]+(d>0?.013:-.004)]);hold.copy(lean).multiply(CLASP[k]);pole.set(d*.9,-.5,-.75);
   const go=(at:THREE.Vector3,how:THREE.Quaternion,weight:number)=>{if(weight<=0)return;target.lerp(at,weight);hold.slerp(how,weight);};
   if(fold>0){r.at('thigh'+k,spot,[d*.082,.715,.108]);go(spot,KNEES[k],smooth(.05,.95,Math.min(1,fold)));pole.lerp(spot.set(d,.15,-.5),Math.min(1,fold));}
   if(clasp<1){const s=1-clasp;go(spot.set(d*.262,.835,.012),SIDES[k],s);pole.lerp(spot.set(d*.25,0,-1),s);if(tug>0){const pull=smooth(.40,.62,wake)*(1-smooth(.62,.74,wake));go(spot.set(d*.115,.925-.022*pull,.150),TUG[k],tug);}}
   // The nearer hand goes out as if to take a coat; in the last metre the right one: this way, please.
   const reachOut=m.felt*(d===(f.quarry?Math.sign(f.quarry.x)||1:1)?1:0);if(reachOut>.001)go(spot.set(d*.16,.98,.38),OFFER[k],reachOut);
   if(d<0&&m.near>.001)go(spot.set(-.12,1.12,.385),OFFER[k],m.near*free);
   r.reach('arm'+k,target,pole,hold);
   const ease=Math.min(1,fold),flat=Math.max(reachOut,d<0?m.near:0);b('hand'+k+'-fingers').set(0,0,d*mix(mix(.10,.22,ease),-.04,flat));b('hand'+k+'-tips').set(0,0,d*mix(mix(.12,.26,ease),.02,flat));b('hand'+k+'-thumb').set(0,0,d*.05);
  }
 },
};

import * as THREE from 'three';
import {handOver,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {face,line,mound} from '../relief.ts';
import {DORO_DRY,HADA,HADA_K,HOLE,KINU,ROKUSHO,SHIBU,TSUME} from '../palette.ts';
import {BEAM,RIM} from './_warden-bell.ts';

/** Joints of the ringer as he is modelled: upright on straight legs, both hands on the beam. */
export const HIPS=.98,STANCE=.14,ANKLE=.07,THIGH=.44;
const KNEE=ANKLE+THIGH,HIP=KNEE+THIGH,SHOULDER:Vec=[.17,1.48,-.015],UPPER=.27,FORE=.26;
/** Under the bell there is no light to speak of. Hands and face still return a little, the body between them next to none: what opens is a mouth, not a man. */
const INSIDE=.45,DEEP=.015,DIM:Stuff={...HADA,cavity:INSIDE},ARM:Stuff={...HADA_K,cavity:.16},SKIN:Stuff={...HADA,color:'#645b50',mottle:.5,grain:.26},CLOTH:Stuff={...SHIBU,mottle:.6};
/** The one pale thing about him: fingers that have held bronze for so long that its colour has gone into the nails. */
const PALE:Stuff={...KINU,rough:.60,weave:0,grain:.2,mottle:.18},NAIL:Stuff={...TSUME,color:'#2b382e',rough:.38};
/** Where each hand holds: across from the middle, wrist and knuckles above the beam. */
const GRIP={wrist:[.084,.135,-.036] as Vec,x:{L:[.034,.0625,.0885,.1215],R:[.0290,.0585,.0905,.1165]}};
type Side=keyof typeof GRIP.x;const sideOf=(d:number):Side=>d>0?'L':'R';
export const wristOf=(d:number):Vec=>[d*GRIP.wrist[0],RIM+BEAM.y+GRIP.wrist[1],BEAM.z+GRIP.wrist[2]];
const elbowOf=(d:number):Vec=>{
 const a=new THREE.Vector3(d*SHOULDER[0],SHOULDER[1],SHOULDER[2]),n=new THREE.Vector3(...wristOf(d)).sub(a),far=n.length();n.normalize();const cos=(UPPER*UPPER+far*far-FORE*FORE)/(2*UPPER*far),p=new THREE.Vector3(0,0,-1);p.addScaledVector(n,-p.dot(n)).normalize();
 a.addScaledVector(n,UPPER*cos).addScaledVector(p,UPPER*Math.sqrt(1-cos*cos));return [a.x,a.y,a.z];
};
/** Knuckle, middle joint, last joint and tip of a finger, measured from the middle of the beam (across, up, forward). */
const FINGER=[[0,.057,.006],[0,.020,.0365],[0,-.0135,.0300],[0,-.0315,.0065]] as const;
const REACHES=[[.97,.94],[1,1],[1.02,.97],[.93,.84]];

export function bones(s:Sculpt){
 s.bone('hips',null,[0,HIPS,0]);s.bone('spine','hips',[0,1.10,-.012]);s.bone('chest','spine',[0,1.27,-.035]);s.bone('neck','chest',[0,1.475,-.028]);s.bone('head','neck',[0,1.525,.005]);
 for(const [k,d] of [['L',1],['R',-1]] as const){
  s.bone('arm'+k,'chest',[d*SHOULDER[0],SHOULDER[1],SHOULDER[2]]);s.bone('fore'+k,'arm'+k,elbowOf(d));s.bone('hand'+k,'fore'+k,wristOf(d));
  for(let i=0;i<4;i++){const [a,b]=joints(d,i);s.bone(`finger${k}${i}`,'hand'+k,a);s.bone(`tip${k}${i}`,`finger${k}${i}`,b);}
  s.bone('thumb'+k,'hand'+k,[d*(GRIP.x[k][0]+.018),RIM+BEAM.y+.088,BEAM.z-.026]);
  s.bone('thigh'+k,'hips',[d*STANCE,HIP,0]);s.bone('shin'+k,'thigh'+k,[d*STANCE,KNEE,.010]);s.bone('foot'+k,'shin'+k,[d*STANCE,ANKLE,0]);
 }
 s.bone('tail','hips',[-.045,.86,-.105]);s.bone('sash','hips',[.125,.90,.075]);
}
function joints(d:number,i:number):Vec[]{
 const [long,hook]=REACHES[i],lean=d*(d>0?[-.004,.002,.000,-.005]:[.005,.002,-.005,-.001])[i],high=(i===3?-.006:i===0?-.002:0)+(d<0?.002:0);
 return FINGER.map(([,y,z],j)=>[d*GRIP.x[sideOf(d)][i]+lean*j*.7,RIM+BEAM.y+(j===0?y+high:y*(j>1?hook:long)),BEAM.z+z*(j===3?1+(1-hook)*2.2:1)+(d<0&&i===1&&j===1?.003:0)]);
}
/** Eight fingers over a beam. They are all most visitors ever see of him, so they get the finest net of the whole figure. */
function hands(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  for(let i=0;i<4;i++){
   const [a,b,c,e]=joints(d,i),w=[.0109,.0113,.0110,.0095][i],finger=`finger${k}${i}`,tip=`tip${k}${i}`,at=(p:Vec,q:Vec,t:number):Vec=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
   const root:Vec=[mix(a[0],d*GRIP.wrist[0],.16),a[1]+.013,a[2]-.011];
   // Thin shafts between thick joints: an old man's hands. The tips stay blunt, because eight pale points under a broken edge would be teeth.
   s.loft([[root,.80,.55],[a,.93,.86],[at(a,b,.45),.90,.88],[b,1.07,1.10],[at(b,c,.5),.88,.86],[c,.98,1.0],[at(c,e,.55),.98,.90],[e,.80,.62]].map(([p,rx,rz])=>({at:p as Vec,rx:w*(rx as number),rz:w*(rz as number)})),{around:8,steps:11,ends:[false,true],stuff:PALE,occlusion:.10,
    bind:p=>{if(p.y<b[1]+.004){const t=smooth(.006,-.006,p.y-b[1]);return [[tip,t],[finger,1-t]];}const t=Math.max(.25,smooth(.010,-.010,p.y-a[1]));return [[finger,t],['hand'+k,1-t]];},
    shade:(p,u,v)=>{const fold=Math.max(0,1-Math.abs(v-.45)/.055,.7-Math.abs(v-.71)/.045),front=.5+.5*Math.cos(u*Math.PI*2);return (1-.17*fold*front)*(.86+.14*[1,.55,.8,.2][(i+(d>0?0:2))%4])*(.94+.12*noise(p.x*90,p.y*70,i));},
    // Over the knuckles the paleness gives way to the dim hand it grows out of.
    blend:[[DIM,(_p,_u,v)=>1-smooth(.02,.34,v)],[ROKUSHO,(p,_u,v)=>.34*smooth(.80,1,v)+.14*smooth(.55,.75,noise(p.x*80,p.y*50,3))]]});
   // The nail lies on the back of the last joint, below the beam and a little in front of it. It follows the finger's own cross-section a hair above
   // the skin, or the sides would sink in and leave a ragged edge.
   const out=new THREE.Vector3(0,-(e[2]-c[2]),e[1]-c[1]).normalize().multiplyScalar(-1);if(out.y>0)out.negate();
   s.net({nu:2,nv:s.detail<1?2:3,exact:true,stuff:NAIL,bind:tip,occlusion:.1,at:(u,v,o)=>{const x=(u-.5)*2,t=mix(.40,1.12,v)+.09*x*x*(1-v),wide=mix(1,.78,Math.min(1,t)),high=t<.55?mix(1.02,.92,t/.55):mix(.92,.64,Math.min(1,(t-.55)/.45)),p=at(c,e,t),side=x*Math.min(.66,wide*.80);o.set(p[0]+side*w,p[1],p[2]).addScaledVector(out,w*(high*Math.sqrt(1-(side/wide)**2)+mix(.20,.10,v)));},shade:(_p,_u,v)=>.75+.7*v});
  }
  // Back of the hand: tendons stand up between hollows, and the paleness ends at the knuckles.
  const [wx,wy,wz]=wristOf(d),xs=GRIP.x[k],mid=d*(xs[1]+xs[2])/2,ky=RIM+BEAM.y+.057,kz=BEAM.z+.006;
  s.loft([{at:[wx-d*.002,wy+.026,wz-.013],rx:.0150,rz:.0120},{at:[wx,wy,wz],rx:.0245,rz:.0180},{at:[mix(wx,mid,.4),mix(wy,ky,.40),mix(wz,kz,.36)],rx:.040,rz:.0185},{at:[mix(wx,mid,.8),mix(wy,ky,.78),mix(wz,kz,.72)],rx:.054,rz:.0145},{at:[mid,ky+.002,kz-.001],rx:.0570,rz:.0140},{at:[mid,ky-.013,kz+.001],rx:.0520,rz:.0085}],{around:16,steps:6,ends:[true,true],stuff:DIM,occlusion:.5,bind:'hand'+k,
   push:(p,u,v)=>{const front=Math.max(0,Math.cos(u*Math.PI*2));let t=-1;for(const x of xs)t=Math.max(t,1-Math.abs(p.x-d*mix(GRIP.wrist[0]+(x-GRIP.wrist[0])*.35,x,smooth(.25,.85,v)))/.0085);const k=front*(.0035*t-.001)*smooth(.15,.45,v);p.z+=k*.86;p.y+=k*.4;},
   shade:p=>{let gap=0;for(let i=0;i<3;i++)gap=Math.max(gap,1-Math.abs(p.x-d*(xs[i]+xs[i+1])/2)/.008);return 1-.45*Math.max(0,gap)*smooth(ky+.045,ky+.006,p.y);},
   blend:[[ARM,(_p,_u,v)=>1-smooth(.18,.62,v)],[PALE,(p,u,v)=>.30*smooth(.62,.90,v)*smooth(-.4,.4,Math.cos(u*Math.PI*2))*(.75+.25*noise(p.x*70,p.y*70))]]});
  const tx=xs[0]+.018;s.limb([[d*(tx+.018),RIM+BEAM.y+.104,BEAM.z-.030],[d*tx,RIM+BEAM.y+.066,BEAM.z-.036],[d*(tx-.008),RIM+BEAM.y+.020,BEAM.z-.034],[d*(tx-.014),RIM+BEAM.y-.018,BEAM.z-.020]],[.0135,.0120,.0110,.0065],{around:6,steps:5,stuff:ARM,occlusion:.3,bind:handOver(['thumb'+k,'hand'+k],[RIM+BEAM.y+.088],.012),blend:[PALE,(_p,_u,v)=>.18*smooth(.4,.8,v)]});
 }
}
/** Bare legs that carry too much: calves drawn high, kneecaps like stones, a shin like the edge of a board, green up to the ankle. */
function legs(s:Sculpt){
 const seep=(p:THREE.Vector3)=>smooth(.36,.07,p.y+.09*(noise(p.x*31,p.y*3,p.z*31)-.5)),grime=(p:THREE.Vector3)=>.72*seep(p)*smooth(.25,.6,noise(p.x*37,p.y*8,p.z*37)+.35*seep(p));
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const x=d*STANCE,bind=handOver(['foot'+k,'shin'+k,'thigh'+k],[ANKLE+.012,KNEE],.05);
  s.loft([{at:[x,.040,-.012],rx:.031,rz:.037},{at:[x,.085,-.006],rx:.0300,rz:.0365},{at:[x,.135,-.004],rx:.0255,rz:.0325},{at:[x+d*.005,.22,-.006],rx:.0295,rz:.0380},{at:[x+d*.011,.32,-.016],rx:.0415,rz:.0500},{at:[x+d*.010,.385,-.016],rx:.0435,rz:.0520},{at:[x+d*.003,.455,-.002],rx:.0385,rz:.0440},{at:[x,.512,.010],rx:.0490,rz:.0530},{at:[x+d*.003,.572,.006],rx:.0400,rz:.0470},{at:[x+d*.009,.66,.004],rx:.0460,rz:.0540},{at:[x+d*.008,.78,0],rx:.0545,rz:.0640},{at:[x-d*.016,.94,-.004],rx:.0520,rz:.0700}],{around:12,steps:18,stuff:SKIN,bind,
   push:(p,u)=>{const front=Math.cos(u*Math.PI*2),y=p.y,cap=mound(p.x-x,y,0,.522,.034,.040)*Math.max(0,front),shin=Math.max(0,front)**6*smooth(.10,.16,y)*(1-smooth(.38,.44,y)),calf=Math.max(0,-front)*(mound(0,y,0,.345,1,.105)),
     hollow=Math.abs(Math.sin(u*Math.PI*2))**3*(mound(0,y,0,.472,1,.030)+mound(0,y,0,.590,1,.045)),tendon=Math.max(0,-front)**5*(1-smooth(.12,.20,y))*smooth(.05,.09,y),thigh=Math.max(0,front)**4*mound(0,y,0,.68,1,.12);
    p.z+=.022*cap+.0085*shin-.012*calf-.010*tendon+.006*thigh;p.x-=Math.sign(p.x-x)*.0065*hollow;p.x+=d*.003*calf;p.z+=.0025*(noise(p.x*60,y*22,p.z*60)-.5);},
   shade:(p,u)=>{const front=Math.max(0,Math.cos(u*Math.PI*2)),side=Math.abs(Math.sin(u*Math.PI*2));return (1+.16*mound(0,p.y,0,.522,1,.035)*front)*(1-.34*mound(0,p.y,0,.474,1,.024))*(1-.22*side*mound(0,p.y,0,.56,1,.05))*mix(1,.30,smooth(.58,.82,p.y));},
   blend:[[{...HADA_K,color:'#2f2a22'},p=>.75*smooth(.50,.70,.6*noise(p.x*52,p.y*3.2,p.z*52)+.4*noise(p.x*17,p.y*9,p.z*17)+.10*seep(p))],
    [ROKUSHO,grime],[{...DORO_DRY,rough:.9},p=>.7*smooth(.13,.04,p.y+.03*noise(p.x*40,p.z*40))*smooth(.3,.6,noise(p.x*50,p.y*30,p.z*50))],[{...HADA_K,color:'#171008',cavity:DEEP},p=>smooth(.74,.82,p.y)]]});
  // Ankle bones, the outer one lower.
  for(const e of [1,-1])s.ball([x+e*.0240,.076+(e===d?-.004:.007),-.010-(e===d?.006:0)],[.0105,.0170,.0160],{around:5,steps:3,stuff:SKIN,bind:'foot'+k,blend:[ROKUSHO,()=>.45]});
  // The foot spreads under the load and the toes hold on to the floor.
  s.loft([{at:[x,.030,-.064],rx:.018,rz:.018,round:.9},{at:[x,.033,-.050],rx:.030,rz:.030,round:.8},{at:[x,.040,-.014],rx:.0325,rz:.037,round:.75},{at:[x-d*.001,.036,.024],rx:.0335,rz:.033,round:.75},{at:[x,.029,.062],rx:.0415,rz:.026,round:.7},{at:[x+d*.002,.0215,.098],rx:.0490,rz:.0185,round:.7},{at:[x+d*.003,.0165,.121],rx:.0455,rz:.0120,round:.8}],{around:12,steps:8,ends:[true,true],stuff:SKIN,bind:'foot'+k,
   push:(p,u)=>{const top=Math.max(0,-Math.cos(u*Math.PI*2)),inner=(x-p.x)*d;if(p.y<.02)p.y=Math.max(.0025,p.y+(inner>.008?.012*mound(0,p.z,0,.028,1,.050):0));for(let i=0;i<4;i++)p.y+=.0032*top*Math.max(0,1-Math.abs(p.x-(x+d*(-.026+i*.0175)*mix(.35,1,smooth(0,.1,p.z))))/.006)*smooth(.01,.05,p.z);},
   blend:[[ROKUSHO,p=>.75*grime(p)],[DORO_DRY,p=>.75*smooth(.020,.004,p.y)]]});
  for(let i=0;i<5;i++){const tx=x+d*(-.0345+i*.0178),r=[.0145,.0108,.0102,.0096,.0098][i],l=[.052,.050,.044,.037,.028][i],z=[.106,.112,.108,.100,.088][i];
   s.limb([[tx,.0205,z],[tx-d*.001*i,.0285-(i?0:.004),z+l*.50],[tx-d*.0015*i,i?.0145:.0165,z+l]],[r,r*1.02,r*.70],{around:5,steps:3,ends:[false,true],stuff:SKIN,bind:'foot'+k,shade:(_p,_u,v)=>v>.7?.72:1,blend:[[ROKUSHO,p=>.7*grime(p)],[DORO_DRY,p=>.6*smooth(.016,.004,p.y)],[NAIL,(_p,u,v)=>v>.72&&v<.98&&Math.abs(u-.5)<.2&&i<3?.8:0]]});}
 }
}
/** A robe tucked up for work, soaked and stuck to the thighs: it ends well above the knee, lower on one side, frayed where it was torn off. */
function robe(s:Sculpt){
 const trunk=handOver(['hips','spine','chest'],[1.06,1.22],.06),shade:Stuff={...CLOTH,cavity:DEEP},frayed=(a:number)=>.050+.045*Math.sin(a-.5)+.030*noise(Math.sin(a)*2.4+3,Math.cos(a)*2.4)+.016*noise(a*6.1,4)+.012*noise(a*17,9);
 const skirt:Bind=p=>{const t=smooth(1.0,.82,p.y),side=smooth(-.060,.060,p.x);return [['hips',1-t],['thighL',t*side],['thighR',t*(1-side)]];};
 s.loft([{at:[0,.600,.004],rx:.207,rz:.097},{at:[0,.70,.003],rx:.220,rz:.106},{at:[0,.80,.002],rx:.229,rz:.115},{at:[0,.90,0],rx:.213,rz:.117},{at:[0,.98,-.003],rx:.182,rz:.104},{at:[0,1.05,-.008],rx:.152,rz:.092}],{around:34,steps:8,level:true,folds:{depth:.13,count:13,seed:3,to:.95,twist:.55,sharp:.9},stuff:CLOTH,bind:skirt,
  push:(p,u,v)=>{p.y+=(1-v)**3*frayed(u*Math.PI*2);p.z*=1-.42*Math.exp(-((p.x/.058)**2))*smooth(.92,.76,p.y);p.y+=(1-v)**3*.125*Math.exp(-((p.x/.062)**2));},
  shade:(p,_u,v)=>(.50+.40*noise(p.x*9,p.y*4,p.z*9))*mix(1,.45,Math.exp(-((p.x/.045)**2)))*(v<.04?1.5:1),blend:[[{...CLOTH,rough:.40,wet:.55},(p,u)=>.9*smooth(.82,.70,p.y+.05*noise(u*21,2))],[{...CLOTH,cavity:.42},p=>smooth(.60,.70,p.y)],[shade,p=>smooth(.70,.86,p.y)]]});
 // The inside of the skirt is closed a hand's breadth up; the floor would look straight into it.
 s.loft([{at:[0,.79,0],rx:.165,rz:.070},{at:[0,.87,0],rx:.09,rz:.03}],{around:12,steps:1,level:true,ends:[false,true],flip:true,stuff:HOLE,bind:skirt,push:p=>{p.z*=1-.5*Math.exp(-((p.x/.06)**2));}});
 s.loft([{at:[0,1.02,-.006],rx:.156,rz:.093},{at:[0,1.14,-.014],rx:.141,rz:.091},{at:[0,1.30,-.036],rx:.163,rz:.098},{at:[0,1.42,-.038],rx:.178,rz:.088},{at:[0,1.485,-.032],rx:.142,rz:.066},{at:[0,1.52,-.026],rx:.070,rz:.052}],{around:12,steps:5,level:true,folds:{depth:.08,count:7,seed:6,twist:.8},stuff:shade,bind:trunk});
 s.strip([[-.045,.88,-.112],[-.058,.80,-.132],[-.050,.70,-.138],[-.066,.60,-.130]],v=>.080*(1-.62*v*v)+.035*(noise(v*9,5)-.4),{across:[1,0,.15],thick:.008,steps:8,curl:.16,ragged:.5,stuff:CLOTH,shade:(_p,_u,v)=>.62-.25*v,bind:handOver(['tail','hips'],[.85],.03),blend:[{...CLOTH,rough:.4,wet:.5},(_p,_u,v)=>smooth(.4,1,v)]});
 s.strip([[.128,.93,.070],[.142,.86,.095],[.140,.76,.104],[.150,.665,.098]],v=>.034+.010*noise(v*9,2),{across:[.8,0,-.6],thick:.008,steps:6,curl:.08,ragged:.3,stuff:CLOTH,bind:handOver(['sash','hips'],[.89],.03)});
 for(const [k,d] of [['L',1],['R',-1]] as const){const e=elbowOf(d),w=wristOf(d),m=(a:Vec,b:Vec,t:number):Vec=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)],sh:Vec=[d*SHOULDER[0],SHOULDER[1],SHOULDER[2]];
  const bind:Bind=p=>{const a=p.distanceTo(new THREE.Vector3(...sh)),b=p.distanceTo(new THREE.Vector3(...w)),t=smooth(-.05,.05,a-b),c=smooth(.05,.0,a)*.45;return [['chest',c],['arm'+k,(1-t)*(1-c)],['fore'+k,t]];};
  s.loft([{at:[d*.118,1.478,-.024],rx:.052,rz:.050},{at:sh,rx:.047,rz:.050},{at:m(sh,e,.45),rx:.041,rz:.046},{at:m(sh,e,.62),rx:.040,rz:.047}],{around:7,steps:3,ends:[false,false],folds:{depth:.12,count:5,seed:4,from:.3},stuff:shade,bind});
  s.limb([m(sh,e,.5),m(sh,e,.85),e,m(e,w,.25),m(e,w,.7),w],[.029,.0270,.0285,.0300,.0225,.0190],{around:6,steps:5,ends:[false,false],stuff:ARM,bind,
   // Only the wrist comes out of the dark: an elbow seen from the floor would be a stump with a sleeve beside it.
   blend:[{...HADA_K,color:'#171008',cavity:DEEP},(_p,_u,v)=>1-smooth(.55,.95,v)]});
 }
}
/** He reads the floor inside the rim and never looks up. Only water shows you this. */
function head(s:Sculpt){
 const at:Vec=[.004,1.520,.112],nod=55*Math.PI/180,n=[0,-Math.sin(nod),Math.cos(nod)],up=[0,Math.cos(nod),Math.sin(nod)],put=(x:number,y:number,z:number):Vec=>[at[0]+x,at[1]+up[1]*y+n[1]*z,at[2]+up[2]*y+n[2]*z],bind=handOver(['neck','head'],[1.505],.02);
 // Eyes pressed shut under heavy lids, a mouth without teeth clamped until it turned inwards, everything drawn down by its own weight.
 const both=(x:number,y:number,at:(x:number,y:number,side:number)=>number)=>at(x,y,-1)+at(x,y,1),
  lash=(x:number,y:number)=>both(x,y,(x,y,q)=>line(x,y,[[q*.015,.0085],[q*.026,.0045],[q*.039,.0050],[q*.052,.0110]],.0068,true)),bag=(x:number,y:number)=>both(x,y,(x,y,q)=>line(x,y,[[q*.014,-.004],[q*.028,-.0125],[q*.045,-.0080]],.0065,true)),
  shut=(x:number,y:number)=>line(x,y,[[-.038,-.0740],[-.022,-.0665],[0,-.0675],[.021,-.0670],[.037,-.0755]],.0072,true),
  fold=(x:number,y:number)=>both(x,y,(x,y,q)=>line(x,y,[[q*.016,-.022],[q*.029,-.042],[q*.041,-.080]],.0078,true)),brow=(x:number,y:number)=>line(x,y,[[-.056,.058],[-.02,.053],[.004,.055],[.055,.060]],.006,true)+line(x,y,[[-.048,.075],[0,.071],[.050,.077]],.006,true)+.8*both(x,y,(x,y,q)=>line(x,y,[[q*.0065,.046],[q*.0060,.028]],.005));
 // Baked shadow is coarser than these folds and would lie over them in patches; the hollows are painted by hand instead.
 const plain={detail:s.detail,net:(o:Parameters<Sculpt['net']>[0])=>s.net({...o,occlusion:.1})} as Sculpt;
 face(plain,{at,width:.080,height:.110,curve:.056,turn:[nod,0,.03],nu:s.detail<1?20:22,nv:s.detail<1?26:29,rim:.03,edge:a=>1-.17*Math.max(0,-Math.cos(a))**3+.02*Math.abs(Math.sin(a*2)),stuff:{...DIM,cavity:.36},bind:'head',
  relief:(x,y)=>.010*mound(x,y,0,.074,.075,.044)+both(x,y,(x,y,q)=>.013*mound(x,y,q*.034,.033,.035,.013,q*.24)-.020*mound(x,y,q*.034,.010,.028,.024)+.0135*mound(x,y,q*.034,.0095,.0215,.0145)-.010*mound(x,y,q*.068,.038,.020,.030)+.013*mound(x,y,q*.049,-.012,.025,.019)-.016*mound(x,y,q*.047,-.053,.020,.034,-q*.3)+.0085*mound(x,y,q*.0135,-.031,.0095,.0085))
   +.024*mound(x,y,.001,-.006,.0145,.050)+.010*mound(x,y,.001,-.027,.015,.014)-.0075*lash(x,y)-.004*bag(x,y)-.0065*fold(x,y)-.007*mound(x,y,0,-.066,.034,.014)+.0065*mound(x,y,0,-.055,.028,.009)+.0065*mound(x,y,0,-.080,.026,.009)-.008*shut(x,y)+.013*mound(x,y,0,-.099,.026,.015)-.0042*brow(x,y),
  shade:(x,y)=>1-.72*Math.min(1,lash(x,y)+shut(x,y))-.30*Math.min(1,bag(x,y)+fold(x,y)+brow(x,y))-.20*both(x,y,(x,y,q)=>mound(x,y,q*.034,.020,.030,.016)+mound(x,y,q*.047,-.053,.020,.034)),
  blend:[[{...ROKUSHO,cavity:.36},(x,y)=>.9*line(x,y,[[.030,.110],[.034,.060],[.036,.012],[.043,-.030],[.041,-.075]],.0125,true)],[{...HADA_K,cavity:.30},(x,y)=>.7*smooth(-.070,-.105,y)]]});
 // The skull stays well behind the plate: eyes this deep would let it through.
 const skull=put(0,.006,-.097);s.ball(skull,[.0745,.080,.080],{around:10,steps:5,turn:[.35,0,0],stuff:{...HADA_K,cavity:.13},bind:'head',shade:p=>.8+.3*noise(p.x*30,p.y*30,p.z*30)});
 for(const d of [1,-1])s.net({nu:6,nv:3,closed:true,exact:true,flip:true,stuff:DIM,bind:'head',ends:[false,true],shade:(_p,_u,v)=>v>.8?.5:1,at:(u,v,o)=>{const a=u*Math.PI*2,k=[.75,1,.72,.35][Math.round(v*3)],y=Math.cos(a)*.030*k-.004,z=Math.sin(a)*.015*k-.062;o.set(...put(d*(.073+[0,.008,.012,.004][Math.round(v*3)]),y,z));}});
 s.limb([[0,1.455,-.040],[0,1.505,-.026],[0,1.555,.010]],[.052,.047,.052],{around:8,steps:3,ends:[false,false],stuff:ARM,bind});
}
export function buildMan(s:Sculpt){bones(s);robe(s);legs(s);hands(s);head(s);}

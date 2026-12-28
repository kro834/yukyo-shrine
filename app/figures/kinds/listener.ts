import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import type {Footfall} from '../stride.ts';
import {carry} from '../biped.ts';
import {gait} from '../gait.ts';
import {dice,handOver,hang,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {CHA,DORO_DRY,HADA,HADA_K,KURO} from '../palette.ts';
import {bell,cuppedHand,handBones} from './_listener-hand.ts';
import {ear,hood,sheet} from './_listener-head.ts';

/** 聞き耳. The cloth that was laid over a dead face, gone to look for somebody who still breathes. Both hands stay cupped
 * behind its ears for good, and nothing on it hangs loose, because it must not rustle. */
const ARM=.275,SIDES=[['L',1],['R',-1]] as const,CORD:Stuff={...CHA,color:'#4c4136'},SWEAT:Stuff={...CHA,rough:.5,wet:.35};
const HIPS=.93,ANKLE=.135,/** Ankle to ball of the foot along the floor: the heel is up for good. */BALL=.062,HOME=-.03;
type Arm={shoulder:Vec;elbow:Vec;wrist:Vec;bend:Vec};
/** One shoulder is lower than the other, so one elbow is; the second of the kind has them the other way round. */
const arm=(d:1|-1,high:boolean):Arm=>{
 const S=new THREE.Vector3(d*.132,high?1.428:1.366,.048),W=new THREE.Vector3(d*.170,high?1.700:1.672,.108),n=W.clone().sub(S),far=n.length();n.divideScalar(far);
 const bend=new THREE.Vector3(d,0,high?-.12:.10);bend.addScaledVector(n,-bend.dot(n)).normalize();const E=S.clone().addScaledVector(n,far/2).addScaledVector(bend,Math.sqrt(ARM*ARM-far*far/4));
 return {shoulder:[S.x,S.y,S.z],elbow:[E.x,E.y,E.z],wrist:[W.x,W.y,W.z],bend:[bend.x,bend.y,bend.z]};
};
const ANGLES=[0,1.15,2.25,Math.PI,-2.25,-1.15],HEMS=ANGLES.map((_,i)=>'hem'+i),WAIST=.92,hemAt=(a:number,y:number):Vec=>[Math.sin(a)*mix(.150,.172,smooth(WAIST,.42,y)),y,.02+Math.cos(a)*mix(.120,.165,smooth(WAIST,.42,y))];

function skeleton(s:Sculpt,arms:Record<'L'|'R',Arm>){
 s.bone('hips',null,[0,HIPS,0]);s.bone('spine','hips',[0,1.10,0]);s.bone('chest','spine',[0,1.28,.012]);s.bone('neck','chest',[0,1.465,.040]);s.bone('head','neck',[0,1.665,.128]);s.bone('sheet','head',[0,1.75,.29]);
 for(const [k,d] of SIDES){
  const a=arms[k];s.bone('arm'+k,'chest',a.shoulder);s.bone('fore'+k,'arm'+k,a.elbow);s.bone('hand'+k,'fore'+k,a.wrist);
  s.bone('thigh'+k,'hips',[d*.07,HIPS-.03,0]);s.bone('shin'+k,'thigh'+k,[d*.051,.493,.138]);s.bone('foot'+k,'shin'+k,[d*.07,ANKLE,HOME]);s.bone('toes'+k,'foot'+k,[d*.07,.014,HOME+BALL]);
 }
 ANGLES.forEach((a,i)=>s.bone(HEMS[i],'hips',hemAt(a,WAIST)));
}
function tunic(s:Sculpt,high:number,short:number){
 const drop=hang('hips',HEMS.map(h=>[h]),ANGLES,[WAIST-.05],.10,[0,.02]),trunk=handOver(['hips','spine','chest','neck'],[1.06,1.25,1.468],.05),low=.42+short,r=dice(high+4);
 const torn=(u:number)=>.030*noise(u*13,2.2,high)+.030*smooth(.66,.8,noise(u*6.5,7.7,high)),soil=(p:THREE.Vector3)=>mix(.62,1,smooth(low,low+.35,p.y));
 // Skirt: up the inside from a cap, round the doubled hem, and over the knees that push it out in front.
 s.loft([{at:[0,low+.12,.030],rx:.150,rz:.138},{at:[0,low+.012,.036],rx:.162,rz:.158},{at:[0,low,.036],rx:.168,rz:.164},{at:[0,low+.010,.036],rx:.174,rz:.169},{at:[0,.56,.032],rx:.174,rz:.160},{at:[0,.75,.016],rx:.166,rz:.139},{at:[0,.94,.004],rx:.149,rz:.122},{at:[0,1.05,0],rx:.131,rz:.112},{at:[0,1.10,0],rx:.122,rz:.106}],
  {around:42,steps:17,level:true,ends:[true,false],folds:{depth:.115,count:6,seed:3.3+high,to:.80,twist:.5},stuff:CHA,bind:drop,shade:(p,_u,v)=>v<.17?.35:soil(p),blend:[[KURO,(_p,_u,v)=>1-smooth(.12,.17,v)],[{...CHA,rough:.72,wet:.25},p=>.8*(1-smooth(low+.03,low+.13,p.y-.05*noise(p.x*14,p.z*14)))],[DORO_DRY,p=>.38*smooth(low+.10,low+.13,p.y-.05*noise(p.x*14,p.z*14))*(1-smooth(low+.14,low+.20,p.y-.05*noise(p.x*14,p.z*14)))]],
   push:(p,u)=>{p.y+=torn(u)*(1-smooth(low,low+.13,p.y));}});
 for(let i=s.many(16);i>0;i--){const u=r(),a=u*Math.PI*2,x=Math.sin(a)*.170,z=.036+Math.cos(a)*.165,y=low+torn(u)*.8+.004,l=.012+.018*r();s.strand([[x,y+.012,z],[x*1.01,y-l*.5,z*1.01+.002],[x+.012*(r()-.5),y-l,z+.012*(r()-.5)]],.0022,.0006,{steps:2,flat:.7,stuff:{...CHA,color:'#3b332c'},bind:drop});}
 // Body: shoulder blades drawn together by the raised arms, a spine you could count, sweat where both press through.
 const back=(p:THREE.Vector3)=>smooth(-.02,-.09,p.z),blade=(p:THREE.Vector3)=>Math.max(bell((p.x-.066)/.038)*bell((p.y-1.352-.02*high)/.066),bell((p.x+.066)/.038)*bell((p.y-1.352+.02*high)/.066));
 s.loft([{at:[0,1.09,0],rx:.123,rz:.107},{at:[0,1.13,.001],rx:.127,rz:.110},{at:[0,1.21,.004],rx:.142,rz:.117},{at:[0,1.31,.012],rx:.154,rz:.121},{at:[0,1.39,.028],rx:.160,rz:.114},{at:[0,1.435,.036],rx:.142,rz:.098},{at:[0,1.468,.042],rx:.098,rz:.076},{at:[0,1.492,.050],rx:.066,rz:.062},{at:[0,1.500,.054],rx:.056,rz:.053},{at:[0,1.485,.050],rx:.053,rz:.050}],
  {around:38,steps:16,level:true,folds:{depth:.055,count:9,seed:6,twist:1.6,to:.66},stuff:CHA,bind:trunk,blend:[[SWEAT,p=>Math.max(back(p)*smooth(1.12,1.20,p.y+.06*noise(p.x*16,p.y*7))*(1-smooth(1.40,1.46,p.y))*(.55+.45*blade(p)),smooth(.115,.145,Math.abs(p.x))*smooth(1.17,1.26,p.y)*(1-smooth(1.36,1.42,p.y)))],[DORO_DRY,p=>.30*smooth(1.40,1.45,p.y)*smooth(.35,.7,noise(p.x*30,p.y*12,p.z*30))]],
   push:p=>{const b=back(p);p.y+=high*.24*p.x*smooth(1.22,1.42,p.y)*(1-smooth(1.44,1.48,p.y));if(b>0)p.z-=b*(.017*blade(p)+.007*bell(p.x/.014)*(.6+.4*Math.sin(p.y*150))-.007*bell((Math.abs(p.x)-.026)/.012)*smooth(1.15,1.25,p.y));}});
 // Collar, left over right, worn pale along its fold.
 for(const d of [-1,1])s.strip([[d*.050,1.494,.030],[d*.046,1.478,.100],[d*.020,1.40,.146],[-d*.028,1.27,.138],[-d*.066,1.12,.106]],.044,{across:[.92,0,-.38*d],thick:d>0?.013:.007,curl:.06,steps:11,stuff:CHA,shade:()=>.86,bind:trunk,blend:[{...CHA,color:'#4a4036'},(_p,u)=>.5*Math.max(0,1-Math.abs(u-.5)*7)]});
 // Everything that could swing is tied down: the belt twice round and tucked in, the cord that holds the sleeves crossed behind.
 for(const [y,tilt] of [[1.083,.010],[1.103,-.006]] as const)s.limb(Array.from({length:17},(_,i):Vec=>{const a=i/16*Math.PI*2+.4;return [Math.sin(a)*.1285,y+tilt*Math.cos(a+1)+.002*Math.sin(a*5),Math.cos(a)*.1125];}),[.0085],{around:6,steps:26,stuff:CORD,bind:trunk,shade:(_p,u,v)=>.72+.28*Math.abs(Math.sin(v*110+u*6.28))});
 for(const d of [1,-1])s.limb([[d*.120,1.27,.092],[d*.128,1.36,.098],[d*.118,1.448+d*high*.012,.066],[d*.098,1.452+d*high*.012,.000],[d*.070,1.40,-.100],[0,1.302,-.127],[-d*.072,1.235,-.118],[-d*.128,1.205,-.055],[-d*.150,1.235,.025],[-d*.120,1.27,.092]],[.0072],{around:6,steps:24,stuff:CORD,bind:trunk,shade:(_p,u,v)=>.72+.28*Math.abs(Math.sin(v*105+u*6.28))});
}
function limbs(s:Sculpt,k:'L'|'R',d:1|-1,a:Arm){
 const S=new THREE.Vector3(...a.shoulder),E=new THREE.Vector3(...a.elbow),W=new THREE.Vector3(...a.wrist),up=E.clone().sub(S).normalize(),fore=W.clone().sub(E).normalize(),fold=up.clone().add(fore).normalize(),out=up.clone().sub(fore).normalize(),v=new THREE.Vector3();
 const U=(t:number):Vec=>{v.copy(S).lerp(E,t);return [v.x,v.y,v.z];},F=(t:number):Vec=>{v.copy(E).lerp(W,t);return [v.x,v.y,v.z];};
 const bind:Bind=p=>{const root=smooth(-.055,.045,v.copy(p).sub(S).dot(up)),x=smooth(-.035,.035,v.copy(p).sub(E).dot(fold)),y=smooth(-.030,.012,v.copy(p).sub(W).dot(fore));return [['chest',1-root],['arm'+k,root*(1-x)],['fore'+k,root*x*(1-y)],['hand'+k,root*x*y]];};
 // Sleeve: drawn up and bound above the elbow, bunched before the cord, a torn frill after it.
 const around=new THREE.Vector3();
 s.loft([{at:[d*.060,S.y-.012,.044],rx:.058,rz:.070},{at:U(-.02),rx:.061,rz:.072},{at:U(.26),rx:.060,rz:.064},{at:U(.46),rx:.063,rz:.062},{at:U(.60),rx:.057,rz:.056},{at:U(.685),rx:.0395,rz:.040},{at:U(.73),rx:.047,rz:.048},{at:U(.80),rx:.054,rz:.053}],{around:20,steps:15,ends:[false,true],stuff:CHA,bind,folds:{depth:.23,count:8,seed:d*2+5,from:.55,twist:.8,sharp:.5},blend:[[SWEAT,p=>smooth(.02,-.04,v.copy(p).sub(S).y)*(1-smooth(.02,.12,v.copy(p).sub(S).dot(up)))],[KURO,(_p,u,t)=>t>.999&&u===.5?1:0]],
  // Its weight hangs from the shoulder and from the cord.
  push:(p,u,t)=>{around.copy(p).sub(S);const l=around.dot(up)/ARM;p.y-=.016*Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,l/.68))))*(around.y<l*ARM*up.y?1.5:.3);if(t>.93)p.addScaledVector(up,.016*(noise(u*17,d+4)-.5));}});
 const ring=(t:number,r:number,n:number):Vec[]=>{const c=new THREE.Vector3(...U(t)),x=new THREE.Vector3(0,1,0).addScaledVector(up,-up.y).normalize(),z=x.clone().cross(up);return Array.from({length:n},(_,i):Vec=>{const q=i/(n-1)*Math.PI*4.1;v.copy(c).addScaledVector(x,Math.cos(q)*r).addScaledVector(z,Math.sin(q)*r).addScaledVector(up,.011*(i/(n-1)-.5)*1.6);return [v.x,v.y,v.z];});};
 s.limb(ring(.685,.0425,17),[.0052],{around:5,steps:24,stuff:CORD,bind,shade:(_p,u,t)=>.72+.28*Math.abs(Math.sin(t*60+u*6.28))});
 // Bare from there on: a bony elbow, two cords of tendon to the wrist.
 const inside=new THREE.Vector3(0,0,1).addScaledVector(fore,-fore.z).normalize(),cross=inside.clone().cross(fore);
 s.loft([{at:U(.74),rx:.034,rz:.036},{at:U(.90),rx:.0335,rz:.036},{at:[E.x,E.y,E.z],rx:.036,rz:.035},{at:F(.12),rx:.038,rz:.035},{at:F(.30),rx:.0375,rz:.034},{at:F(.62),rx:.0285,rz:.026},{at:F(.88),rx:.0225,rz:.0195},{at:F(1.0),rx:.0235,rz:.0180},{at:F(1.05),rx:.024,rz:.0175}],{around:14,steps:17,stuff:HADA,bind,ends:[false,false],
  shade:p=>1-.30*bell((v.copy(p).sub(E).dot(fold))/.012)*(v.copy(p).sub(E).dot(out)<0?1:.2),blend:[HADA_K,p=>.8*smooth(.012,.036,v.copy(p).sub(E).dot(out))+.5*smooth(.55,.8,noise(p.x*26,p.y*26,p.z*26))],
  push:p=>{v.copy(p).sub(E);const l=v.dot(fore),o=v.dot(out),tip=bell(v.dot(fold)/.022)*smooth(.012,.034,o);p.addScaledVector(out,.013*tip);if(l>.02){const c=v.dot(cross),i=v.dot(inside),t=l/ARM;if(i>0)p.addScaledVector(inside,(.0034*bell((c-.005)/.004)+.0030*bell((c+.006)/.004))*smooth(.45,.8,t));else p.addScaledVector(inside,-.004*bell((c-.004)/.006)*smooth(.1,.3,t)-.004*bell((t-.95)/.05)*bell((c+.014)/.008));}}});
 // Leg: a dark thigh under the cloth, a kneecap, the edge of the shin, a tendon standing out behind the raised heel.
 const H=new THREE.Vector3(d*.07,HIPS-.03,0),K=new THREE.Vector3(d*.051,.493,.138),A=new THREE.Vector3(d*.07,ANKLE,HOME),shin=A.clone().sub(K).normalize(),front=new THREE.Vector3(0,0,1).addScaledVector(shin,-shin.z).normalize(),knee=H.clone().sub(K).normalize().add(shin.clone().negate()).normalize(),L=(t:number):Vec=>{v.copy(K).lerp(A,t);return [v.x,v.y,v.z];},T=(t:number):Vec=>{v.copy(H).lerp(K,t);return [v.x,v.y,v.z];};
 const across=H.clone().sub(K).normalize().sub(shin).normalize(),leg:Bind=p=>{const x=smooth(-.04,.04,-v.copy(p).sub(K).dot(across)),y=smooth(-.035,.02,v.copy(p).sub(A).dot(shin));return [['thigh'+k,1-x],['shin'+k,x*(1-y)],['foot'+k,x*y]];};
 s.limb([T(-.05),T(.5),T(.92)],[.074,.060,.047],{around:8,steps:4,stuff:KURO,bind:leg});
 s.loft([{at:T(.80),rx:.046,rz:.048},{at:T(.94),rx:.044,rz:.046},{at:L(.05),rx:.0425,rz:.043},{at:L(.18),rx:.037,rz:.041},{at:L(.34),rx:.0385,rz:.044},{at:L(.58),rx:.031,rz:.035},{at:L(.80),rx:.0245,rz:.027},{at:L(.95),rx:.026,rz:.0265},{at:L(1.05),rx:.027,rz:.030}],{around:14,steps:16,stuff:HADA,bind:leg,shade:p=>mix(.55,1,smooth(.50,.40,p.y)),blend:[[HADA_K,p=>.7*smooth(.45,.75,noise(p.x*22,p.y*13,p.z*22))],[DORO_DRY,p=>.75*(1-smooth(.10,.26,p.y+.08*noise(p.x*19,p.y*9,p.z*19)))]],
  push:p=>{v.copy(p).sub(K);const l=v.dot(shin)/.4,x=v.x,f=v.dot(front);if(f>0)p.addScaledVector(front,.011*bell(x/.022)*bell((l+.0)/.07)-.006*bell(x/.03)*bell((l-.115)/.035)+.0045*bell(x/.006)*smooth(.15,.3,l)*(1-smooth(.8,.95,l)));else p.addScaledVector(front,-.010*bell(x/.008)*smooth(.62,.85,l));p.x+=Math.sign(x)*.0075*bell((l-.965+(Math.sign(x)===d?-.02:.02))/.035)*smooth(.012,.024,Math.abs(x));}});
 foot(s,k,d);
}
/** Always on its toes. Measured along the sole: `h` back from the ball of the foot towards the heel, `n` away from the ground side. */
function foot(s:Sculpt,k:'L'|'R',d:1|-1){
 const x=d*.07,z=HOME+BALL,rise=.565,at=(side:number,h:number,n:number):Vec=>[x+side*d,h*Math.sin(rise)+n*Math.cos(rise),z-h*Math.cos(rise)+n*Math.sin(rise)],sole:Stuff={...HADA_K,color:'#4b443d',rough:.7};
 s.loft([{at:at(0,.178,.030),rx:.012,rz:.012},{at:at(0,.170,.031),rx:.024,rz:.024},{at:at(.001,.146,.037),rx:.0285,rz:.036},{at:at(.001,.108,.046),rx:.0275,rz:.040},{at:at(.002,.062,.036),rx:.0305,rz:.027},{at:at(0,.025,.021),rx:.0400,rz:.0185},{at:[x,.0145,z+.004],rx:.0435,rz:.0140},{at:[x,.0125,z+.020],rx:.0420,rz:.0115}],{around:14,steps:11,ends:[true,true],stuff:HADA,bind:(p,_u,v)=>{const t=smooth(.80,.97,v);return [['foot'+k,1-t],['toes'+k,t]];},blend:[[sole,p=>smooth(.018,.004,(p.y*Math.cos(rise)+(p.z-z)*Math.sin(rise)))],[DORO_DRY,p=>.55*smooth(.4,.7,noise(p.x*35,p.y*35,p.z*35))]],
  push:p=>{const n=p.y*Math.cos(rise)+(p.z-z)*Math.sin(rise),h=p.y*Math.sin(rise)-(p.z-z)*Math.cos(rise),side=(p.x-x)*d;if(h>.02&&h<.13&&n>.03)for(const g of [-.018,-.006,.006,.018])p.y+=.0030*bell((side-g*mix(1,.4,h/.13))/.0035);if(n<.02&&h>.04&&h<.12&&side<.01)p.y+=.008*bell((h-.08)/.03);p.y=Math.max(p.y,.0015);}});
 for(const [i,[side,long,w]] of ([[-.029,.046,.0125],[-.0095,.047,.0092],[.0055,.043,.0086],[.0190,.037,.0080],[.0315,.030,.0074]] as const).entries())
  s.limb([[x+side*d,.0135,z+.010],[x+(side*1.04)*d,w+.0075-i*.0008,z+.012+long*.50],[x+(side*1.07)*d,w+.001,z+.012+long*.82],[x+(side*1.08)*d,w*.80,z+.014+long]],[w,w*1.0,w*.95,w*.45],{around:7,steps:5,stuff:HADA,bind:'toes'+k,blend:[sole,p=>.8*smooth(.012,.003,p.y)+.35]});
}

/** What one of them remembers from picture to picture: where its head was, and how many steps it has taken. */
type Habit={at:number;turn:number;roll:number;nod:number;ear:number;half:number;steps:number;side:number};
const habits=new WeakMap<Rig,Habit>(),spot=new THREE.Vector3(),bend=new THREE.Vector3(),hold=new THREE.Quaternion(),face=new THREE.Quaternion(),before=new THREE.Quaternion(),euler=new THREE.Euler(),rot=new THREE.Matrix4();
const clamp=(x:number,a:number,b:number)=>x<a?a:x>b?b:x,HOMES=[{x:-.07,z:HOME,phase:0},{x:.07,z:HOME,phase:.5}];
/** Turns a bone so that it faces `to`, whatever its parents do. */
const aim=(r:Rig,name:string,parent:string,to:THREE.Quaternion,weight:number)=>{if(weight<=0)return;before.setFromRotationMatrix(rot.extractRotation(r.frames[r.names.indexOf(parent)])).invert().multiply(to);r.bone(name).quaternion.slerp(before,weight);};

function pose(f:Frame){
 const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation,run=w.run*f.chase,down=f.stun,bed=f.sleep,o=f.open,high=r.joint('foreL').y>r.joint('foreR').y?1:-1;
 let h=habits.get(r);if(!h)habits.set(r,h={at:-1,turn:0,roll:0,nod:0,ear:0,half:0,steps:0,side:1});
 const fresh=f.dt===0||f.t-h.at>.35,ease=(from:number,to:number,rate:number)=>fresh?to:from+(to-from)*(1-Math.exp(-f.dt*rate));h.at=f.t;
 const half=w.phase<.5?0:1;if(half!==h.half){h.half=half;h.steps++;if(h.steps%4===0)h.side=-h.side;}
 // It hears you first: everything stops with one foot still in the air.
 const heed=(1-f.idle)*smooth(.15,.32,f.alert+f.chase)*(1-down)*(1-bed),listening=f.stand?.why==='listen',seek=f.search*(1-f.chase),still=1-heed;
 const place=f.quarry?Math.atan2(f.quarry.x,f.quarry.z-.15):0,close=smooth(0,.4,o),toYou=f.lost?0:clamp(place,-1.3,1.3),touched=f.felt&&f.quarry!==null&&f.chase<.5,near=place<0?-1:1;
 // The cloth goes where the eyes would; by touch alone it is the nearer ear that goes there, and the cloth turns away.
 const turn=down>.5||bed>.5?0:listening?Math.sign(f.lead||1)*Math.PI/2:touched?clamp(place-near*1.31,-1.31,1.31):mix(f.lead,toYou,f.quarry?close:0)+(f.read==='search'||seek>.5?h.side*.44:0);
 h.turn=ease(h.turn,turn,listening?13:f.read==='look'?30:11);h.roll=ease(h.roll,down>.5||bed>.5?0:f.read==='look'?-clamp(f.lead/.6,-1,1)*.35:seek>.5?-h.side*.52*seek:0,f.read==='look'?9:7);h.ear=ease(h.ear,touched?near:0,12);h.nod=ease(h.nod,f.read==='giveup'?1:0,5);
 const breath=smooth(.70,.95,o)*(1-down),let_go=smooth(.55,.85,f.near),lung=Math.sin(f.t*1.7+f.own*6)*f.idle*(1-f.chase)*(1-(listening?1:0))*(1-bed);

 // Asleep it kneels folded over its knees; waking, the legs unfold before the back, and the cloth comes round last.
 const kneel=smooth(.18,.86,bed),fold=smooth(.10,.92,bed),laid=smooth(.05,.93,bed),low=.015+.045*run+.485*down+.60*kneel;
 carry(f,{low,sway:.014*(1-run*.5)*still,twist:(.09+.10*run)*(1-down),lean:.03+.20*run+.50*down});
 const hips=r.bone('hips');hips.position.x+=heed*.026*high*-1;hips.position.z=-.045*run-.105*down-.25*kneel;hips.rotation.x+=1.05*fold;
 // The head keeps its height to a few millimetres while hips and knees work under it: it is carrying what it hears.
 const lost=clamp(r.joint('hips').y-low-hips.position.y,0,.10)*(1-down)*(1-kneel);r.bone('chest').position.y+=lost*.5;r.bone('neck').position.y+=lost*.5;
 const lead=h.turn*(1-down);
 b('spine').set(.03+.05*run+.26*down+.42*fold,-hips.rotation.y*.6+lead*.12,.012*high);
 b('chest').set(.03-.02*lung*.5+.05*run+.20*down+.30*fold+.02*h.nod,-hips.rotation.y*.4+lead*(listening?.30:.16),-.02*high);
 if(h.nod>.001)for(const [k] of SIDES)r.bone('arm'+k).position.y-=.04*h.nod;
 const crane=.07*o*(1-down)*(1-bed)+.10*Math.abs(h.ear)*(1-down);
 b('neck').set(-.02-.13*run+.42*down+.25*fold+.30*h.nod,lead*.22,h.roll*.3);r.bone('neck').position.y+=0;
 const head=r.bone('head');head.position.y+=crane*.92;head.position.z+=crane*.39;b('head').set(.02-.15*run+.42*down+.45*h.nod,lead*.50,h.roll*.7);
 r.solve();
 if(bed>0){face.setFromEuler(euler.set(0,0,0));aim(r,'head','neck',face.set(0,0,0,1).multiply(hold.setFromEuler(euler.set(Math.PI*.5,0,0))).multiply(hold.setFromEuler(euler.set(0,high*1.25,0))),laid);r.solve();}
 // Breath held: the cloth goes back through its own face. The last metre: it lets go, and the cloth comes at you.
 r.bone('sheet').position.z+=mix(-.053*breath,.040,let_go*breath)+.0022*(1+lung)*(1-breath)*f.idle;
 hands(f,r,o,down,bed,kneel,run,high,h);
 legs(f,r,heed,down,kneel,high);
}
/** Both hands belong to the head, not to the body: wherever it turns, they stay behind the ears. */
function hands(f:Frame,r:Rig,o:number,down:number,bed:number,kneel:number,run:number,high:number,h:Habit){
 r.solve();const headTurn=face.setFromRotationMatrix(rot.extractRotation(r.frames[r.names.indexOf('head')])).clone(),wide=o*(1-.62*f.chase*run)*(1-down)*(1-bed);
 for(const [k,d] of SIDES){
  const W=r.joint('hand'+k),reach=Math.max(0,h.ear*d)*(1-down),n=handBones(k),under=d===-high;
  // Cupped at .07 from the ear, open at .14; struck, both clap shut over the holes.
  const x=W.x+d*(.062*wide-.030*down),y=W.y+.030*wide+(1.688-W.y)*down,z=W.z+.012*wide+.030*down;
  r.at('head',spot,[x,y,z]);
  if(reach>0&&f.quarry){const far=Math.hypot(f.quarry.x,f.quarry.z)||1;spot.lerp(bend.set(f.quarry.x/far*.42+d*.10,1.02,f.quarry.z/far*.42),reach);}
  const swing=f.idle*(1-f.chase)*(1-bed)*.02*Math.sin(f.t*2.3+d+f.own*5);
  bend.set(d*(1-.55*down),.16*wide-1.0*down-.10*run,(d===high?-.12:.10)-.55*run*.6+.5*down).lerp(euler.set(d,-.5,-.4) as unknown as THREE.Vector3,0);
  if(bed>0)bend.lerp(before2.set(d,.05,under?-.6:.2),kneel);
  hold.setFromEuler(euler.set(-.10*wide,d*(.20*wide-1.15*down),-d*(.16*wide)));hold.premultiply(headTurn);
  r.reach('arm'+k,spot,bend,hold);
  const near=r.bone(n.near).rotation,far=r.bone(n.far).rotation;near.set(-.42*wide+.10*down+swing,0,d*.05*wide);far.set(-.55*wide+.15*down-swing,0,-d*.16*wide);r.bone(n.nearTips).rotation.x=-.52*wide+.2*down;r.bone(n.farTips).rotation.x=-.60*wide+.2*down;r.bone(n.thumb).rotation.set(.35*wide,0,d*.25*wide);
 }
}
const before2=new THREE.Vector3();
/** Tiptoe. A foot in the air comes down early, waits a finger's breadth above the floor, and only then lets the toes touch. */
function legs(f:Frame,r:Rig,heed:number,down:number,kneel:number,high:number){
 const w=f.stride;r.solve();
 w.feet.forEach((foot,i)=>{
  const k=i?'L':'R',d=i?1:-1,step=foot as Footfall&{swing:number;gy:number},ground=(step.gy-f.e.floor)/w.size;let x=foot.x,y=foot.y,z=foot.z,p=Math.max(0,foot.pitch);
  if(!foot.load){const q=step.swing,lift=mix(.035,.10-.035*w.run,w.moving);y=ground+(mix(lift*smooth(0,.28,q),.03,smooth(.34,.66,q)))*(1-smooth(.90,1,q));p=.30*Math.sin(Math.PI*Math.min(1,q*1.1))+p*.6;x=mix(x,HOMES[i].x,down);z=mix(z,HOMES[i].z,down);y=mix(y,ground,down);}
  if(d===high){x=mix(x,d*.052,heed);y=mix(y,ground+.12,heed);z=mix(z,HOME+.075,heed);p=mix(p,.42,heed);}
  if(kneel>0){const go=smooth(d===high?.52:.30,d===high?.86:.66,f.sleep);z=mix(z,-.335,go);y+=.05*Math.sin(Math.PI*go);x=mix(x,d*.085,go);p=mix(p,.55,go);}
  const c=Math.cos(p),n=Math.sin(p);spot.set(x,y+ANKLE*c+BALL*n,z+BALL-BALL*c+ANKLE*n);bend.set(-d*.12*(1-kneel)+d*.10*down,0,1);r.reach('leg'+k,spot,bend,hold.setFromEuler(euler.set(p,d*.06,0)));
  // The toes stay flat on the floor while the heel climbs further, and point while they hang.
  r.bone('toes'+k).rotation.x=foot.load||kneel>.5?-p*.9:.25;
 });
}
export const listener:Design={
 variants:2,feet:HOMES,walk:gait(1.03,.135,.42,.10),pose,
 build(s,variant){
  const high=variant?-1:1,arms={L:arm(1,high>0),R:arm(-1,high<0)};skeleton(s,arms);
  tunic(s,high,variant?.06:0);
  // A long neck of tendons, held forward.
  s.loft([{at:[0,1.440,.036],rx:.058,rz:.054},{at:[0,1.490,.052],rx:.049,rz:.050},{at:[0,1.550,.078],rx:.0445,rz:.046},{at:[0,1.615,.108],rx:.0425,rz:.0435},{at:[0,1.690,.140],rx:.045,rz:.046}],{around:18,steps:8,stuff:HADA_K,bind:handOver(['chest','neck','head'],[1.475,1.600],.055),shade:(p,u)=>1-.3*Math.max(0,Math.cos(u*Math.PI*2-1.0)*Math.cos(u*Math.PI*2+1.0))*smooth(1.64,1.5,p.y),
   push:(p,u)=>{const a=(u<.5?u:u-1)*Math.PI*2,t=smooth(1.46,1.66,p.y),cord=bell((Math.abs(a)-mix(.35,1.35,t))/.20),k=1+.13*cord+.07*bell(a/.25)-.10*bell((Math.abs(a)-mix(.10,.75,t))/.16),cz=mix(.040,.128,smooth(1.44,1.69,p.y));p.x*=k;p.z=cz+(p.z-cz)*k;}});
  hood(s);sheet(s,variant===1);
  for(const [k,d] of SIDES){ear(s,d);limbs(s,k,d,arms[k]);cuppedHand(s,k,arms[k].wrist,[-.06,-.30,d===high?.10:.05]);}
 },
 joints(r){
  for(const [k,d] of SIDES){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[-d*.12,0,1]);const up=r.joint('fore'+k).y>r.joint(k==='L'?'foreR':'foreL').y;r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,arm(d,up).bend);}
  ANGLES.forEach((a,i)=>r.spring([HEMS[i]],hemAt(a,.42),{stiff:14,keep:.85,gravity:7,limit:1.0,floor:.02,legs:.062}));
 },
};

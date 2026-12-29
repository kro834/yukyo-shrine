import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import type {Footfall} from '../stride.ts';
import {carry} from '../biped.ts';
import {gait} from '../gait.ts';
import {dice,handOver,hang,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {CHA,DORO_DRY,HADA,HADA_K,KURO} from '../palette.ts';
import {bell,cuppedHand,handBones,lean} from './_listener-hand.ts';
import {ear,hood,sheet} from './_listener-head.ts';

/** 聞き耳. The cloth that was laid over a dead face, gone to look for somebody who still breathes. Both hands stay cupped
 * behind its ears for good, and nothing on it hangs loose, because it must not rustle. */
const ARM=.275,SIDES=[['L',1],['R',-1]] as const,CORD:Stuff={...CHA,color:'#4c4136'},SWEAT:Stuff={...CHA,rough:.6,wet:.3};
const HIPS=.93,ANKLE=.135,/** Ankle to ball of the foot along the floor: the heel is up for good. */BALL=.062,HOME=-.03;
type Arm={shoulder:Vec;elbow:Vec;wrist:Vec;bend:Vec};
/** One shoulder is lower than the other, so one elbow is; the second of the kind has them the other way round. */
const arm=(d:1|-1,high:boolean):Arm=>{
 const S=new THREE.Vector3(d*.132,high?1.428:1.366,.048),W=new THREE.Vector3(d*.170,high?1.700:1.672,.082),n=W.clone().sub(S),far=n.length();n.divideScalar(far);
 const bend=new THREE.Vector3(d,0,high?-.12:.10);bend.addScaledVector(n,-bend.dot(n)).normalize();const E=S.clone().addScaledVector(n,far/2).addScaledVector(bend,Math.sqrt(ARM*ARM-far*far/4));
 return {shoulder:[S.x,S.y,S.z],elbow:[E.x,E.y,E.z],wrist:[W.x,W.y,W.z],bend:[bend.x,bend.y,bend.z]};
};
const TAU=Math.PI*2,clamp=(x:number,a:number,b:number)=>x<a?a:x>b?b:x;
/** The upper body, belt to collar. The cords lie on the same measures. */
const BODY:readonly {at:Vec;rx:number;rz:number}[]=[{at:[0,1.085,0],rx:.106,rz:.095},{at:[0,1.118,.001],rx:.122,rz:.109},{at:[0,1.16,.002],rx:.126,rz:.111},{at:[0,1.24,.006],rx:.136,rz:.115},{at:[0,1.32,.014],rx:.146,rz:.119},{at:[0,1.39,.028],rx:.154,rz:.113},{at:[0,1.435,.036],rx:.139,rz:.098},{at:[0,1.468,.042],rx:.098,rz:.076},{at:[0,1.492,.050],rx:.066,rz:.062},{at:[0,1.500,.054],rx:.056,rz:.053},{at:[0,1.485,.050],rx:.053,rz:.050}];
/** Bearings of the chains of the skirt; each bends once more where knees and heels push. */
const ANGLES=[0,1.15,2.25,Math.PI,-2.25,-1.15],HEMS=ANGLES.map((_,i)=>['hem'+i,'hem'+i+'b']),WAIST=.92,KNEE=.60,hemAt=(a:number,y:number):Vec=>[Math.sin(a)*mix(.138,.152,smooth(WAIST,.42,y)),y,.02+Math.cos(a)*mix(.118,.165,smooth(WAIST,.42,y))];

function skeleton(s:Sculpt,arms:Record<'L'|'R',Arm>){
 s.bone('hips',null,[0,HIPS,0]);s.bone('spine','hips',[0,1.10,0]);s.bone('chest','spine',[0,1.28,.012]);s.bone('neck','chest',[0,1.465,.040]);s.bone('head','neck',[0,1.665,.128]);s.bone('sheet','head',[0,1.75,.29]);
 for(const [k,d] of SIDES){
  const a=arms[k];s.bone('arm'+k,'chest',a.shoulder);s.bone('fore'+k,'arm'+k,a.elbow);s.bone('hand'+k,'fore'+k,a.wrist);
  s.bone('thigh'+k,'hips',[d*.07,HIPS-.03,0]);s.bone('shin'+k,'thigh'+k,[d*.051,.493,.138]);s.bone('foot'+k,'shin'+k,[d*.07,ANKLE,HOME]);s.bone('toes'+k,'foot'+k,[d*.07,.014,HOME+BALL]);
 }
 // Cloth hangs from the waist, not along the pelvis: this one stays upright however far it bows.
 s.bone('seat','hips',[0,WAIST,0]);ANGLES.forEach((a,i)=>{s.bone(HEMS[i][0],'seat',hemAt(a,WAIST));s.bone(HEMS[i][1],HEMS[i][0],hemAt(a,KNEE));});
}
function tunic(s:Sculpt,high:number,short:number){
 const drop=hang('hips',HEMS,ANGLES,[WAIST-.05,KNEE],.075,[0,.02]),trunk=handOver(['hips','spine','chest'],[1.06,1.25],.05),low=.445+short,r=dice(high+4),hem=new Map<number,Vec>();
 const torn=(p:THREE.Vector3)=>{const a=Math.atan2(p.x,p.z-.03);return .030*noise(a*2.9+9,2.2,high)+.045*smooth(.55,.72,noise(a*2.1+5,7.7,high))+(a<-.44&&a>-1.7?.014:0);},soil=(p:THREE.Vector3)=>mix(.78,1,smooth(low,low+.35,p.y));
 const flap:readonly Vec[]=[[-.060,1.09,.094],[-.063,.94,.116],[-.070,.76,.143],[-.078,.58,.174],[-.081,low+.030,.181]],laid=(y:number)=>{let i=0;while(i<3&&y<flap[i+1][1])i++;const a=flap[i],b=flap[i+1],t=clamp((y-a[1])/(b[1]-a[1]),0,1);return [mix(a[0],b[0],t),mix(a[2],b[2],t)] as const;};
 // Skirt: up the inside from a cap, round the doubled hem, and over the knees that push it out in front.
 s.loft([{at:[0,low+.12,.030],rx:.124,rz:.132},{at:[0,low+.012,.036],rx:.139,rz:.155},{at:[0,low,.036],rx:.152,rz:.169},{at:[0,low+.008,.036],rx:.157,rz:.173},{at:[0,.56,.032],rx:.155,rz:.160},{at:[0,.75,.016],rx:.152,rz:.139},{at:[0,.94,.004],rx:.138,rz:.121},{at:[0,1.04,0],rx:.123,rz:.108},{at:[0,1.10,0],rx:.108,rz:.096}],
  {around:lean(s,44),steps:lean(s,13),level:true,ends:[true,false],folds:{depth:.30,count:9,seed:3.3+high,twist:.25,sharp:.62},stuff:CHA,bind:drop,shade:(p,_u,v)=>v<.15?.35:soil(p),blend:[[KURO,(_p,_u,v)=>1-smooth(.145,.16,v)],[{...CHA,rough:.72,wet:.25},p=>.8*(1-smooth(low+.03,low+.13,p.y-.05*noise(p.x*14,p.z*14)))],[DORO_DRY,p=>.38*smooth(low+.10,low+.13,p.y-.05*noise(p.x*14,p.z*14))*(1-smooth(low+.14,low+.20,p.y-.05*noise(p.x*14,p.z*14)))]],
   // Where the left front lies on it there is no valley, or the flap would bridge it like a board.
   push:(p,u,v)=>{if(v>.17&&p.z>.05){const [x,z]=laid(p.y);p.z=mix(p.z,Math.max(p.z,z-.009),smooth(.060,.024,Math.abs(p.x-x)));}p.y+=torn(p)*(1-smooth(low,low+.13,p.y));const at=hem.get(u);if(v<.3&&(!at||p.y<at[1]))hem.set(u,[p.x,p.y,p.z]);}});
 // The left front lies over the right and ends in a doubled edge; under it the hem is shorter.
 s.strip(flap,v=>mix(.020,.030,v),{across:[.89,0,.46],thick:.008,curl:.05,steps:9,stuff:CHA,shade:p=>.86*soil(p),bind:drop,blend:[{...CHA,color:'#4a4036'},(_p,u)=>.45*Math.max(0,1-Math.abs(u-.5)*7)]});
 // Threads grow from the hem as it came out, folds and tears included, or some would hang in the air beside it.
 const edge=[...hem.values()];for(let i=s.many(12);i>0;i--){const [x,y,z]=edge[Math.floor(r()*edge.length)],l=.012+.018*r();s.strand([[x,y+.006,z],[x*1.01,y-l*.5,z+.002],[x+.012*(r()-.5),y-l,z+.012*(r()-.5)]],.0022,.0006,{steps:2,flat:.7,stuff:{...CHA,color:'#3b332c'},bind:drop});}
 const worn:Vec[]=[];
 // Body: shoulder blades drawn together by the raised arms, a spine you could count, sweat where both press through.
 const back=(p:THREE.Vector3)=>smooth(-.02,-.09,p.z),blade=(p:THREE.Vector3)=>Math.max(bell((p.x-.066)/.038)*bell((p.y-1.352-.02*high)/.066),bell((p.x+.066)/.038)*bell((p.y-1.352+.02*high)/.066));
 s.loft(BODY,
  {around:lean(s,28),steps:lean(s,13),level:true,folds:{depth:.09,count:7,seed:6,twist:-.7,to:.60},stuff:CHA,bind:trunk,blend:[[SWEAT,p=>Math.max(back(p)*smooth(1.12,1.20,p.y+.06*noise(p.x*9,p.y*5))*(1-smooth(1.40,1.46,p.y))*(.55+.45*blade(p)),smooth(.115,.145,Math.abs(p.x))*smooth(1.17,1.26,p.y)*(1-smooth(1.36,1.42,p.y)))],[DORO_DRY,p=>.30*smooth(1.40,1.45,p.y)*smooth(.35,.7,noise(p.x*30,p.y*12,p.z*30))],[HADA_K,p=>smooth(.05,.07,p.z)*smooth(.004,-.004,Math.abs(p.x)-(p.y-1.345)*.42)]],
   push:p=>{const b=back(p),a=Math.atan2(p.x,p.z);
    // Pulled up out of the belt by the arms it blouses over it, unevenly, and hangs in slanting folds from both armpits.
    const slack=.013*bell((p.y-1.142-.016*Math.sin(a*2+high))/.030)*(.5+noise(Math.sin(a)*1.6+5,Math.cos(a)*1.6,high))+.0055*Math.sin(Math.abs(p.x)*62+p.y*44+Math.sign(p.x)*.9)*smooth(.03,.07,Math.abs(p.x))*smooth(1.17,1.22,p.y)*(1-smooth(1.32,1.38,p.y)),k=1+slack/Math.max(.05,Math.hypot(p.x,p.z));p.x*=k;p.z*=k;p.y+=high*.24*p.x*smooth(1.22,1.42,p.y)*(1-smooth(1.44,1.48,p.y));if(b>0)p.z-=b*(.017*blade(p)+.007*bell(p.x/.014)*(.6+.4*Math.sin(p.y*150))-.007*bell((Math.abs(p.x)-.026)/.012)*smooth(1.15,1.25,p.y));worn.push([Math.atan2(p.x,p.z-.03),p.y,Math.hypot(p.x,p.z-.03)]);}});
 // Collar and cords lie on the cloth as it came out, folds included: bearing, height and distance from the axis of every point of it.
 const hug=([x,y,z]:Vec,off=.0042):Vec=>{const a=Math.atan2(x,z-.03);let sum=0,far=0;for(const [b,h,r] of worn){const w=1/(((Math.atan2(Math.sin(a-b),Math.cos(a-b))*.12)**2+(y-h)**2)**2+1e-9);sum+=w;far+=w*r;}far=far/sum+off;return [Math.sin(a)*far,y,.03+Math.cos(a)*far];};
 // Collar, left over right: the right one goes under where they cross. Worn along the fold, and between them a breastbone.
 for(const d of [-1,1])s.strip(d>0?[[.052,1.492,.022],[.052,1.474,.094],...[[.030,1.415,.140],[.012,1.375,.146],[-.006,1.335,.146],[-.024,1.268,.138],[-.040,1.20,.130],[-.054,1.145,.118]].map(([x,y,z]):Vec=>[x,y,hug([x,y,z],.0085)[2]]),[-.064,1.10,.104]]:[[-.052,1.490,.022],[-.052,1.468,.094],[-.031,1.412,.137],hug([-.002,1.348,.137],.0010)],.040,{across:[.92,0,-.38*d],thick:d>0?.012:.008,curl:.06,steps:d>0?10:6,stuff:CHA,shade:()=>.84,bind:trunk,blend:[{...CHA,color:'#4a4036'},(_p,u)=>.5*Math.max(0,1-Math.abs(u-.5)*7)]});
 // Round the nape, where it has been soaked and dried for years, it is one band.
 s.strip([[.057,1.484,.056],[.050,1.494,.018],[.026,1.500,-.004],[0,1.502,-.009],[-.028,1.500,-.004],[-.050,1.493,.018],[-.057,1.482,.056]],.036,{across:[0,.95,.30],thick:.011,curl:.05,steps:8,stuff:CHA,shade:()=>.80,bind:trunk,blend:[DORO_DRY,p=>.4*smooth(1.497,1.512,p.y)]});
 // Everything that could swing is tied down: the belt twice round and tucked in, the cord that holds the sleeves crossed behind.
 for(const [y,tilt] of [[1.078,.010],[1.096,-.006]] as const)s.limb(Array.from({length:17},(_,i):Vec=>{const a=i/16*Math.PI*2-.55;return [Math.sin(a)*.1160,y+tilt*Math.cos(a+1)+.002*Math.sin(a*5),Math.cos(a)*.1040];}),[.0085],{around:4,steps:lean(s,16),stuff:CORD,bind:trunk,shade:(_p,u,v)=>.72+.28*Math.abs(Math.sin(v*110+u*6.28))});
 for(const d of [1,-1]){const way=new THREE.CatmullRomCurve3(([[d*.136,1.308,.050],[d*.125,1.350,.083],[d*.112,1.405,.080],[d*.098,1.446+d*high*.022,.055],[d*.088,1.456+d*high*.020,.012],[d*.078,1.428+d*high*.014,-.050],[d*.045,1.390,-.10],[0,1.342,-.12],[-d*.056,1.303,-.11],[-d*.112,1.286,-.06],[-d*.138,1.290,.005],[-d*.136,1.312,.052]] as Vec[]).map(p=>new THREE.Vector3(...p)));
  s.limb(Array.from({length:31},(_,i)=>{const p=way.getPoint(i/30);return hug([p.x,p.y,p.z]);}),[.0070],{around:4,steps:lean(s,24),ends:[false,false],stuff:CORD,bind:trunk,shade:(_p,u,v)=>.72+.28*Math.abs(Math.sin(v*105+u*6.28))});}
}
function limbs(s:Sculpt,k:'L'|'R',d:1|-1,a:Arm){
 const S=new THREE.Vector3(...a.shoulder),E=new THREE.Vector3(...a.elbow),W=new THREE.Vector3(...a.wrist),up=E.clone().sub(S).normalize(),fore=W.clone().sub(E).normalize(),fold=up.clone().add(fore).normalize(),out=up.clone().sub(fore).normalize(),v=new THREE.Vector3();
 const U=(t:number):Vec=>{v.copy(S).lerp(E,t);return [v.x,v.y,v.z];},F=(t:number):Vec=>{v.copy(E).lerp(W,t);return [v.x,v.y,v.z];};
 const bind:Bind=p=>{const root=smooth(-.055,.045,v.copy(p).sub(S).dot(up)),x=smooth(-.035,.035,v.copy(p).sub(E).dot(fold)),y=smooth(-.030,.012,v.copy(p).sub(W).dot(fore));return [['chest',1-root],['arm'+k,root*(1-x)],['fore'+k,root*x*(1-y)],['hand'+k,root*x*y]];};
 // Sleeve: drawn up and bound above the elbow, bunched before the cord, a torn frill after it.
 const around=new THREE.Vector3();
 s.loft([{at:[d*.072,S.y-.030,.044],rx:.036,rz:.050},{at:U(-.02),rx:.056,rz:.067},{at:U(.22),rx:.053,rz:.058},{at:U(.42),rx:.054,rz:.055},{at:U(.58),rx:.050,rz:.050},{at:U(.685),rx:.0375,rz:.038},{at:U(.73),rx:.043,rz:.044},{at:U(.80),rx:.049,rz:.048}],{around:lean(s,15),steps:lean(s,12),ends:[false,true],stuff:CHA,bind,folds:{depth:.23,count:8,seed:d*2+5,from:.55,twist:.8,sharp:.5},blend:[[SWEAT,p=>smooth(.02,-.04,v.copy(p).sub(S).y)*(1-smooth(.02,.12,v.copy(p).sub(S).dot(up)))],[KURO,(_p,u,t)=>t>.999&&u===.5?1:0]],
  // Its weight hangs from the shoulder and from the cord.
  push:(p,u,t)=>{around.copy(p).sub(S);const l=around.dot(up)/ARM,under=around.addScaledVector(up,-l*ARM).y;const q=u*TAU,c=Math.cos(q),n=Math.sin(q),wring=Math.sin(Math.max(0,l+.2)**1.6*23+1.4*Math.sin(q+d)+2.4*noise(c*1.2+4,n*1.2,d));p.addScaledVector(around.normalize(),(.0062*Math.sign(wring)*Math.abs(wring)**.7*smooth(0,.35,l)+.024*(noise(l*6,c*1.4+3,n*1.4+d)-.5))*smooth(-.1,.1,l)*(1-smooth(.56,.66,l)));p.y-=.018*Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,l/.68))))*(under<0?1.5:.3);if(t>.93)p.addScaledVector(up,.030*(noise(c*1.5+4,n*1.5,d+4)-.5)-.022*bell(Math.atan2(Math.sin(q-2.4*d),Math.cos(q-2.4*d))/.3));}});
 const ring=(t:number,r:number,n:number):Vec[]=>{const c=new THREE.Vector3(...U(t)),x=new THREE.Vector3(0,1,0).addScaledVector(up,-up.y).normalize(),z=x.clone().cross(up);return Array.from({length:n},(_,i):Vec=>{const q=i/(n-1)*Math.PI*4.1;v.copy(c).addScaledVector(x,Math.cos(q)*r).addScaledVector(z,Math.sin(q)*r).addScaledVector(up,.011*(i/(n-1)-.5)*1.6);return [v.x,v.y,v.z];});};
 s.limb(ring(.685,s.detail<1?.0475:.0405,17),[.0052],{around:4,steps:lean(s,18),stuff:CORD,bind,shade:(_p,u,t)=>.72+.28*Math.abs(Math.sin(t*60+u*6.28))});
 // Bare from there on: a bony elbow, two cords of tendon to the wrist.
 const inside=new THREE.Vector3(0,0,1).addScaledVector(fore,-fore.z).normalize(),cross=inside.clone().cross(fore);
 s.loft([{at:U(.74),rx:.031,rz:.033},{at:U(.88),rx:.0285,rz:.031},{at:[E.x,E.y,E.z],rx:.032,rz:.031},{at:F(.12),rx:.0335,rz:.0305},{at:F(.30),rx:.0340,rz:.0300},{at:F(.60),rx:.0235,rz:.0210},{at:F(.86),rx:.0165,rz:.0148},{at:F(.96),rx:.0152,rz:.0130},{at:F(1.04),rx:.0100,rz:.0085}],{around:lean(s,14),steps:lean(s,14),stuff:HADA,bind,ends:[false,false],
  shade:p=>1-.30*bell((v.copy(p).sub(E).dot(fold))/.012)*(v.copy(p).sub(E).dot(out)<0?1:.2),blend:[[HADA_K,p=>.8*smooth(.012,.036,v.copy(p).sub(E).dot(out))+.6*smooth(.50,.72,noise(p.x*26,p.y*26,p.z*26))],[DORO_DRY,p=>.55*smooth(.52,.74,noise(p.x*60+3,p.y*11,p.z*60))*smooth(.2,.9,v.copy(p).sub(E).dot(fore)/ARM)]],
  push:p=>{v.copy(p).sub(E);const l=v.dot(fore),o=v.dot(out),tip=bell(v.dot(fold)/.022)*smooth(.012,.034,o);p.addScaledVector(out,.013*tip);if(l>.02){const c=v.dot(cross),i=v.dot(inside),t=l/ARM;if(i>0)p.addScaledVector(inside,(.0052*bell((c-.007)/.0045)+.0044*bell((c+.008)/.0045)-.0026*bell(c/.004))*smooth(.40,.75,t));else p.addScaledVector(inside,-.0055*bell((c-.004)/.008)*smooth(.05,.25,t)*(1-smooth(.7,.95,t))-.0065*bell((t-.96)/.05)*bell((c+.014)/.009));}}});
 // Leg: a dark thigh under the cloth, a kneecap, the edge of the shin, a tendon standing out behind the raised heel.
 const H=new THREE.Vector3(d*.07,HIPS-.03,0),K=new THREE.Vector3(d*.051,.493,.138),A=new THREE.Vector3(d*.07,ANKLE,HOME),shin=A.clone().sub(K).normalize(),front=new THREE.Vector3(0,0,1).addScaledVector(shin,-shin.z).normalize(),knee=H.clone().sub(K).normalize().add(shin.clone().negate()).normalize(),L=(t:number):Vec=>{v.copy(K).lerp(A,t);return [v.x,v.y,v.z];},T=(t:number):Vec=>{v.copy(H).lerp(K,t);return [v.x,v.y,v.z];};
 const across=H.clone().sub(K).normalize().sub(shin).normalize(),leg:Bind=p=>{const x=smooth(-.04,.04,-v.copy(p).sub(K).dot(across)),y=smooth(-.035,.02,v.copy(p).sub(A).dot(shin));return [['thigh'+k,1-x],['shin'+k,x*(1-y)],['foot'+k,x*y]];};
 s.limb([T(-.05),T(.5),T(.87)],[.046,.047,.042],{around:7,steps:3,stuff:KURO,bind:leg});
 s.loft([{at:T(.80),rx:.046,rz:.048},{at:T(.94),rx:.044,rz:.046},{at:L(.05),rx:.0425,rz:.043},{at:L(.18),rx:.035,rz:.040},{at:L(.34),rx:.0375,rz:.046},{at:L(.58),rx:.0295,rz:.036},{at:L(.80),rx:.0215,rz:.0255},{at:L(.95),rx:.0235,rz:.0265},{at:L(1.05),rx:.027,rz:.030}],{around:lean(s,12),steps:lean(s,11),stuff:HADA,bind:leg,shade:p=>mix(.55,1,smooth(.50,.40,p.y)),blend:[[HADA_K,p=>.7*smooth(.45,.75,noise(p.x*22,p.y*13,p.z*22))],[DORO_DRY,p=>Math.max(.75*(1-smooth(.10,.26,p.y+.08*noise(p.x*19,p.y*9,p.z*19))),.5*smooth(.5,.72,noise(p.x*55,p.y*9,p.z*55)))]],
  push:p=>{v.copy(p).sub(K);const l=v.dot(shin)/.4,x=v.x,f=v.dot(front);if(f>0)p.addScaledVector(front,.011*bell(x/.022)*bell((l+.0)/.07)-.007*bell(x/.03)*bell((l-.115)/.035)+(.0065*bell(x/.009)-.0050*bell((Math.abs(x)-.020)/.008))*smooth(.15,.3,l)*(1-smooth(.75,.92,l)));else p.addScaledVector(front,-.012*bell(x/.009)*smooth(.55,.80,l)-.007*bell((x-d*.010)/.016)*bell((l-.36)/.16));p.x+=Math.sign(x)*.0100*bell((l-.965+(Math.sign(x)===d?-.02:.02))/.035)*smooth(.012,.024,Math.abs(x));}});
 foot(s,k,d);
}
/** Always on its toes. Measured along the sole: `h` back from the ball of the foot towards the heel, `n` away from the ground side. */
function foot(s:Sculpt,k:'L'|'R',d:1|-1){
 const x=d*.07,z=HOME+BALL,rise=.565,at=(side:number,h:number,n:number):Vec=>[x+side*d,h*Math.sin(rise)+n*Math.cos(rise),z-h*Math.cos(rise)+n*Math.sin(rise)],sole:Stuff={...HADA_K,color:'#4b443d',rough:.7};
 s.loft([{at:at(0,.178,.030),rx:.012,rz:.012},{at:at(0,.170,.031),rx:.024,rz:.024},{at:at(.001,.146,.037),rx:.0285,rz:.036},{at:at(.001,.108,.046),rx:.0275,rz:.040},{at:at(.002,.062,.036),rx:.0305,rz:.027},{at:at(0,.025,.021),rx:.0400,rz:.0185},{at:[x,.0145,z+.004],rx:.0435,rz:.0140},{at:[x,.0125,z+.020],rx:.0420,rz:.0115}],{around:lean(s,12),steps:lean(s,9),ends:[true,true],stuff:HADA,bind:(p,_u,v)=>{const t=smooth(.80,.97,v);return [['foot'+k,1-t],['toes'+k,t]];},blend:[[sole,p=>smooth(.018,.004,(p.y*Math.cos(rise)+(p.z-z)*Math.sin(rise)))],[DORO_DRY,p=>.55*smooth(.4,.7,noise(p.x*35,p.y*35,p.z*35))]],
  push:p=>{const n=p.y*Math.cos(rise)+(p.z-z)*Math.sin(rise),h=p.y*Math.sin(rise)-(p.z-z)*Math.cos(rise),side=(p.x-x)*d;if(h>.02&&h<.13&&n>.03)for(const g of [-.018,-.006,.006,.018])p.y+=.0030*bell((side-g*mix(1,.4,h/.13))/.0035);if(n<.02&&h>.04&&h<.12&&side<.01)p.y+=.008*bell((h-.08)/.03);p.y=Math.max(p.y,.0015);}});
 for(const [i,[side,long,w]] of ([[-.029,.046,.0125],[-.0095,.047,.0092],[.0055,.043,.0086],[.0190,.037,.0080],[.0315,.030,.0074]] as const).entries())
  s.limb([[x+side*d,.0135,z+.010],[x+(side*1.04)*d,w+.0075-i*.0008,z+.012+long*.50],[x+(side*1.07)*d,w+.001,z+.012+long*.82],[x+(side*1.08)*d,w*.80,z+.014+long]],[w,w*1.0,w*.95,w*.45],{around:6,steps:3,ends:[false,true],stuff:HADA,bind:'toes'+k,blend:[sole,p=>.8*smooth(.012,.003,p.y)+.35]});
}

/** What one of them remembers from picture to picture: where its head was, and how many steps it has taken. */
type Habit={at:number;turn:number;roll:number;nod:number;ear:number;half:number;steps:number;side:number};
const habits=new WeakMap<Rig,Habit>(),spot=new THREE.Vector3(),bend=new THREE.Vector3(),tucked=new THREE.Vector3(),hold=new THREE.Quaternion(),face=new THREE.Quaternion(),before=new THREE.Quaternion(),groping=new THREE.Quaternion(),euler=new THREE.Euler(),rot=new THREE.Matrix4();
const HOMES=[{x:-.07,z:HOME,phase:0},{x:.07,z:HOME,phase:.5}];
/** Turns a bone so that it faces `to`, whatever its parents do. */
const aim=(r:Rig,name:string,parent:string,to:THREE.Quaternion,weight:number)=>{if(weight<=0)return;before.setFromRotationMatrix(rot.extractRotation(r.frames[r.names.indexOf(parent)])).invert().multiply(to);r.bone(name).quaternion.slerp(before,weight);};

function pose(f:Frame){
 const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation,run=w.run*f.chase,down=f.stun**1.6,bed=f.sleep,o=f.open,high=r.joint('foreL').y>r.joint('foreR').y?1:-1;
 let h=habits.get(r);if(!h)habits.set(r,h={at:-1,turn:0,roll:0,nod:0,ear:0,half:0,steps:0,side:1});
 const fresh=f.dt===0||f.t-h.at>.35,ease=(from:number,to:number,rate:number)=>fresh||Math.abs(to-from)<.0005?to:from+(to-from)*(1-Math.exp(-f.dt*rate));h.at=f.t;
 const half=w.phase<.5?0:1;if(half!==h.half){h.half=half;h.steps++;if(h.steps%4===0)h.side=-h.side;}
 // It hears you first: everything stops with one foot still in the air.
 const heed=(1-f.idle)*smooth(.15,.32,f.alert+f.chase)*(1-down)*(1-bed),listening=f.stand?.why==='listen',seek=f.search*(1-f.chase),still=1-heed;
 const place=f.quarry?Math.atan2(f.quarry.x,f.quarry.z-.15):0,close=smooth(0,.4,o),toYou=f.lost?0:clamp(place,-1.3,1.3),touched=f.felt&&f.quarry!==null&&f.chase<.5,near=place<0?-1:1;
 // The cloth goes where the eyes would; by touch alone it is the nearer ear that goes there, and the cloth turns away.
 const turn=down>.5||bed>.5?0:listening?Math.sign(f.lead||1)*Math.PI/2:touched?clamp(place-near*1.31,-1.31,1.31):mix(f.lead,toYou,f.quarry?close:0)+(f.read==='search'||seek>.5?h.side*.44:0);
 h.turn=ease(h.turn,turn,listening?13:f.read==='look'?30:11);h.roll=ease(h.roll,down>.5||bed>.5?0:f.read==='look'?-clamp(f.lead/.6,-1,1)*.35:seek>.5?-h.side*.52*seek:0,f.read==='look'?9:7);h.ear=ease(h.ear,touched?near:0,12);h.nod=ease(h.nod,f.read==='giveup'?1:0,5);
 const breath=smooth(.70,.95,o)*(1-down),let_go=smooth(.55,.85,f.near),lung=Math.sin(f.t*1.7+f.own*6)*f.idle*(1-f.chase)*(1-(listening?1:0))*(1-bed);

 // Asleep it kneels folded over its knees; waking, the legs unfold before the back, and the cloth comes round last.
 const kneel=smooth(.18,.86,bed),fold=smooth(.10,.92,bed),laid=smooth(.05,.93,bed),low=.015+.045*run+.37*down+.525*kneel;
 // A long step costs height: the pelvis comes down as far as the leg that is left behind needs.
 const dip=Math.max(...w.feet.map((q,i)=>q.bear*(HIPS-.03-ANKLE-Math.sqrt(Math.max(.25,.678-(q.x-HOMES[i].x)**2-(q.z+.045*run)**2)))))*(1-down)*(1-kneel);
 carry(f,{low:Math.max(low,dip),sway:.014*(1-run*.5)*still,twist:(.09+.10*run)*(1-down),lean:.03+.20*run+.36*down});
 const hips=r.bone('hips');hips.position.x+=heed*.026*high*-1;hips.position.z=-.045*run-.26*f.stun-.287*kneel-.62*fold*(1-fold);hips.rotation.x+=1.05*fold;b('seat').x=-hips.rotation.x*.9-.12*kneel;
 // The head keeps its height to a few millimetres while hips and knees work under it: it is carrying what it hears.
 const lost=clamp(r.joint('hips').y-low-hips.position.y,0,.10)*(1-down)*(1-kneel);r.bone('chest').position.y+=lost*.5;r.bone('neck').position.y+=lost*.5;
 const lead=h.turn*(1-down);
 b('spine').set(.03+.05*run+.20*down+.42*fold,-hips.rotation.y*.6+lead*.12,.012*high);
 b('chest').set(.03-.02*lung*.5+.05*run+.16*down+.54*fold+.02*h.nod,-hips.rotation.y*.4+lead*(listening?.30:.16),-.02*high);
 if(h.nod>.001)for(const [k] of SIDES)r.bone('arm'+k).position.y-=.04*h.nod;
 const crane=.07*o*(1-down)*(1-bed)+.10*Math.abs(h.ear)*(1-down);
 b('neck').set(-.02-.13*run+.34*down-.20*fold+.30*h.nod,lead*.22,h.roll*.3);
 const head=r.bone('head');head.position.y+=crane*.92;head.position.z+=crane*.39;b('head').set(.02-.15*run+.52*down+.45*h.nod,lead*(listening?.36:.50),h.roll*.7);
 r.solve();
 if(bed>0){aim(r,'head','neck',face.setFromEuler(euler.set(1.95,high*1.0,0)),laid);r.solve();}
 // Breath held: the cloth goes back through its own face. The last metre: it lets go, and the cloth comes at you.
 r.bone('sheet').position.z+=mix(-.053*breath,.040,let_go*breath)+.0022*(1+lung)*(1-breath)*f.idle;
 hands(f,r,o,down,bed,kneel,run,high,h);
 legs(f,r,heed,down,kneel,high);
}
/** Both hands belong to the head, not to the body: wherever it turns, they stay behind the ears. */
function hands(f:Frame,r:Rig,o:number,down:number,bed:number,kneel:number,run:number,high:number,h:Habit){
 r.solve();const headTurn=face.setFromRotationMatrix(rot.extractRotation(r.frames[r.names.indexOf('head')])).clone(),wide=o*(1-.62*f.chase*run)*(1-down)*(1-bed);
 for(const [k,d] of SIDES){
  const W=r.joint('hand'+k),reach=Math.max(0,h.ear*d)*(1-down),n=handBones(k),under=d===-high,spread=Math.max(wide,reach);
  // Cupped at .07 from the ear, open at .14; struck, both clap shut over the holes.
  const x=W.x+d*(.062*wide-.030*down),y=W.y+.030*wide-.030*bed+(1.688-W.y)*down,z=W.z+.012*wide+.030*down-.030*bed;
  r.at('head',spot,[x,y,z]);

  const swing=f.idle*(1-f.chase)*(1-bed)*.02*Math.sin(f.t*2.3+d+f.own*5);
  bend.set(d*(1-.55*down),.16*wide-1.0*down-.10*run,(d===high?-.12:.10)-.55*run*.6+.5*down);
  if(bed>0)bend.lerp(tucked.set(d,.05,under?-.6:.2),kneel);
  hold.setFromEuler(euler.set(-.10*wide,d*(.20*wide-1.15*down),-d*(.40*wide)));hold.premultiply(headTurn);
  // Touched, the nearer hand lets go of its ear and feels for you at the height of a hip, fingers first.
  if(reach>0&&f.quarry){const to=Math.atan2(f.quarry.x,f.quarry.z);spot.lerp(tucked.set(Math.sin(to)*.335+d*.09,1.10,Math.cos(to)*.335),reach);bend.lerp(tucked.set(d*.7,-.4,-.8),reach);hold.slerp(groping.setFromEuler(euler.set(.80,to,d*.16,'YXZ')),reach);euler.order='XYZ';}
  r.reach('arm'+k,spot,bend,hold);
  const near=r.bone(n.near).rotation,far=r.bone(n.far).rotation;near.set(-.34*spread+.10*down+swing,0,0);far.set(-.14*spread+.15*down-swing,0,-d*.03*spread);r.bone(n.nearTips).rotation.x=-.50*spread+.2*down;r.bone(n.farTips).rotation.x=-.24*spread+.2*down;r.bone(n.thumb).rotation.set(.35*wide-.15*reach,-d*1.05*reach,d*.25*wide);
 }
}
/** Tiptoe. A foot in the air comes down early, waits a finger's breadth above the floor, and only then lets the toes touch. */
function legs(f:Frame,r:Rig,heed:number,down:number,kneel:number,high:number){
 const w=f.stride;r.solve();
 w.feet.forEach((foot,i)=>{
  const k=i?'L':'R',d=i?1:-1,step=foot as Footfall&{swing:number;gy:number},ground=(step.gy-f.e.floor)/w.size;let x=foot.x,y=foot.y,z=foot.z,p=Math.max(0,foot.pitch);

  if(!foot.load){const q=step.swing,lift=mix(.035,.10-.035*w.run,w.moving);y=ground+(mix(lift*smooth(0,.28,q),.03,smooth(.34,.66,q)))*(1-smooth(.90,1,q));p=.30*Math.sin(Math.PI*Math.min(1,q*1.1))+p*.6;y=mix(y,ground,down);
   // A leg spans this much and no more; round a corner the foot it leaves behind is torn along.
   const home=heed*smooth(.32,.66,q);x=mix(x,HOMES[i].x,home);z=mix(z,HOME,home);y=mix(y,ground,home);const off=Math.hypot(x-HOMES[i].x,z-HOME),most=z>HOME?.42:mix(.45,.33,smooth(0,.3,q));if(off>most){x=mix(HOMES[i].x,x,most/off);z=mix(HOME,z,most/off);}}
  if(d===high){
   // Once the body moves off, a foot that bears weight stays where it stands.
   const held=heed*(foot.load?1-smooth(.04,.14,Math.abs(foot.z-HOME)):1);x=mix(x,d*.052,held);y=mix(y,ground+.12,held);z=mix(z,HOME+.075,held);p=mix(p,.42,held);
  }
  if(kneel>0){const go=smooth(d===high?.52:.30,d===high?.86:.66,f.sleep);z=mix(z,-.425,go);y+=.05*Math.sin(Math.PI*go);x=mix(x,d*.062,go);p=mix(p,.55,go);}
  const c=Math.cos(p),n=Math.sin(p);spot.set(x,y+ANKLE*c+BALL*n,z+BALL-BALL*c+ANKLE*n);bend.set(-d*.12*(1-kneel)+d*.10*down,-1.2*kneel,1);r.reach('leg'+k,spot,bend,hold.setFromEuler(euler.set(p,d*.06,0)));
  // The toes stay flat on the floor while the heel climbs further, and point while they hang.
  r.bone('toes'+k).rotation.x=foot.load||kneel>.5?-p*.9:Math.min(.25,(y-ground)*18-p);
 });
}
export const listener:Design={
 variants:2,feet:HOMES,walk:gait(1.03,.135,.42,.10,{plant:.345}),pose,
 *build(s,variant){
  const high=variant?-1:1,arms={L:arm(1,high>0),R:arm(-1,high<0)};skeleton(s,arms);
  yield;tunic(s,high,variant?.06:0);
  // A long neck of tendons, held forward.
  yield;s.loft([{at:[0,1.440,.036],rx:.056,rz:.052},{at:[0,1.490,.052],rx:.043,rz:.044},{at:[0,1.550,.078],rx:.0370,rz:.0385},{at:[0,1.615,.108],rx:.0365,rz:.0380},{at:[0,1.690,.140],rx:.040,rz:.042}],{around:lean(s,18),steps:lean(s,7),stuff:HADA_K,bind:handOver(['chest','neck','head'],[1.475,1.600],.055),shade:(p,u)=>1-.3*Math.max(0,Math.cos(u*Math.PI*2-1.0)*Math.cos(u*Math.PI*2+1.0))*smooth(1.64,1.5,p.y),
   push:(p,u)=>{const a=(u<.5?u:u-1)*Math.PI*2,t=smooth(1.46,1.66,p.y),cord=bell((Math.abs(a)-mix(.38,1.35,t))/.26),k=1+.24*cord+.12*bell(a/.26)-.08*bell((Math.abs(a)-mix(.9,.75,t))/.2),cz=mix(.040,.128,smooth(1.44,1.69,p.y));p.x*=k;p.z=cz+(p.z-cz)*k;}});
  yield;hood(s);yield;sheet(s,variant===1);
  yield;for(const [k,d] of SIDES){ear(s,d);limbs(s,k,d,arms[k]);cuppedHand(s,k,arms[k].wrist,[-.06,-.30,d===high?.10:.05]);}
 },
 joints(r){
  for(const [k,d] of SIDES){r.limb('leg'+k,'thigh'+k,'shin'+k,'foot'+k,[-d*.12,0,1]);const up=r.joint('fore'+k).y>r.joint(k==='L'?'foreR':'foreL').y;r.limb('arm'+k,'arm'+k,'fore'+k,'hand'+k,arm(d,up).bend);}
  ANGLES.forEach((a,i)=>r.spring(HEMS[i],hemAt(a,.44),{stiff:17,keep:.80,gravity:7,limit:.8,floor:.02,legs:.062}));
 },
};

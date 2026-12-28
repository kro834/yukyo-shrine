import * as THREE from 'three';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';
import {BENI,DORO_DRY,HADA_K,KURO,hem} from '../palette.ts';

/** Heavy silk of the old stage, gone dull; breeches of the same bolt, never washed. */
const SILK:Stuff={color:'#2a1f1a',rough:.70,weave:.9,grain:.2,mottle:.45},BREECHES:Stuff={color:'#2a221c',rough:.82,weave:.9,mottle:.5},SOCK:Stuff={color:'#57504a',rough:.92,weave:1,mottle:.5,grain:.2};
const clamp=(x:number)=>x<0?0:x>1?1:x,TAU=Math.PI*2;
export const SHOULDER:Vec=[.205,1.45,0],ELBOW:Vec=[.430,1.205,.091],WRIST:Vec=[.161,1.252,.285];
/** Joints of a leg at rest, already bent: toes, knees and chest point to -z, away from where it goes. */
export const HIP:Vec=[.095,.89,-.05],KNEE:Vec=[.095,.482,-.240],ANKLE:Vec=[.095,.085,-.05];
/** Bearings of the hem's chains, their upper joints and their ends. The two at the back of the picture lie over the knees: they
 * have a second link, so that the cloth breaks there and falls again instead of standing out like a board. */
export const BREAK=.480,HEM=[0,1.22,2.55,-2.55,-1.22].map((a,i)=>({bone:'hem'+i,lower:i===2||i===3?{bone:'hem'+i+'b',at:[Math.sin(a)*.264,BREAK,-.020-Math.abs(Math.cos(a))*.206] as Vec}:null,at:(i===2||i===3?[Math.sin(a)*.22,.87,-.020+Math.cos(a)*.155]:[Math.sin(a)*.23,.80,-.020+Math.cos(a)*(Math.cos(a)>0?.145:.175)]) as Vec,tip:[Math.sin(a)*.275,.385,-.020+Math.cos(a)*(Math.cos(a)>0?.165:.215)] as Vec,bearing:a}));

/** A flat band whose width may turn from point to point: collars, ties. */
function band(s:Sculpt,path:readonly (readonly [Vec,Vec])[],wide:number,thick:number,o:{steps:number;ends?:boolean}&Skin){
 const line=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p[0])),false,'centripetal'),side=new THREE.Vector3(),out=new THREE.Vector3(),a=new THREE.Vector3(),n=path.length-1;
 s.net({nu:6,nv:o.steps,exact:true,closed:true,ends:[true,true],stuff:o.stuff,bind:o.bind,blend:o.blend,shade:o.shade,occlusion:o.occlusion,at:(u,v,p)=>{
  const q=Math.min(n-1e-6,v*n),i=Math.floor(q),t=line.getTangent(v);side.set(...path[i][1]).lerp(a.set(...path[i+1][1]),q-i);side.addScaledVector(t,-side.dot(t)).normalize();out.crossVectors(side,t).normalize();
  const k=Math.round(u*6)%6,x=[-.5,.32,.5,.5,.32,-.5][k],back=k>2?-1:1;line.getPoint(v,p);p.addScaledVector(side,x*wide).addScaledVector(out,-back*thick*(Math.abs(x)===.5?.42:.62));}});
}

/** One real fold: where its crest starts, how it drifts on the way down, how wide it grows. Steep on one side, long on the other. */
type Fold=readonly [bearing:number,drift:number,from:number,wide:number,deep:number];
const CORD=.945;
/** Above the cord the cloth is dragged from the shoulder blades and the arms; below it every pleat starts at the cord. */
const DRAG:readonly Fold[]=[[.30,.30,1.42,.24,.030],[.72,-.35,1.38,.22,.026],[-.36,-.22,1.40,.26,.034],[-.86,.40,1.44,.22,.028],[1.35,-.20,1.30,.30,.022],[-1.40,.10,1.34,.28,.024],[2.10,.20,1.36,.32,.024],[2.85,-.10,1.40,.26,.020],[-2.15,-.15,1.36,.30,.024],[-2.80,.15,1.32,.26,.022]];
const PLEAT:readonly Fold[]=[[.08,-.10,CORD,.13,.030],[.44,.16,CORD,.19,.052],[.83,.10,CORD,.16,.036],[1.20,.22,CORD,.19,.040],[1.75,.05,CORD,.26,.032],[2.35,-.04,CORD,.25,.034],[2.85,.06,CORD,.20,.026],[-.30,-.06,CORD,.17,.046],[-.66,-.20,CORD,.20,.054],[-1.12,-.10,CORD,.18,.036],[-1.62,-.12,CORD,.25,.034],[-2.20,.02,CORD,.26,.030],[-2.75,-.08,CORD,.22,.032]];
const crest=(folds:readonly Fold[],bearing:number,y:number,rise:number)=>{let sum=0;for(const [a,drift,from,wide,deep] of folds){if(y>from)continue;const fall=from-y,w=wide*(.62+.62*fall),d=Math.atan2(Math.sin(bearing-a-drift*fall),Math.cos(bearing-a-drift*fall))/w;if(d<-1||d>.55)continue;const t=d<0?1+d:1-d/.55;sum=Math.max(sum,deep*smooth(0,rise,fall)*t*t*(3-2*t));}return sum;};
const drape=(bearing:number,y:number)=>y>CORD?crest(DRAG,bearing,y,.30)*smooth(CORD,CORD+.07,y):crest(PLEAT,bearing,y,.42)+.004*smooth(CORD-.06,CORD,y);
/** Half widths and middle of the robe by height. Everything that lies on the cloth asks it where the cloth is. */
const CUT:readonly (readonly [y:number,rx:number,rz:number,z:number])[]=[[.392,.294,.222,-.068],[.47,.288,.218,-.068],[.60,.274,.208,-.064],[.80,.246,.177,-.046],[.925,.214,.140,-.02],[CORD,.208,.136,-.02],[.975,.226,.148,-.02],[1.03,.234,.152,-.02],[1.18,.216,.143,-.02],[1.32,.206,.142,-.012],[1.42,.194,.142,-.006],[1.49,.168,.130,.004],[1.54,.130,.112,.014],[1.566,.108,.098,.018]];
/** The left side of the robe lies over the right one, as the living wear it. Its edge crosses the breast here. */
const lapel=(y:number)=>y>1.33?mix(-.024,-.086,(y-1.33)/.145):y>1.15?mix(.042,-.024,(y-1.15)/.18):mix(.092,.042,(y-.965)/.185);
/** A point `lift` above the cloth of the breast, which faces away from the visitor. */
const breast=(x:number,y:number,lift:number):Vec=>{
 let i=0;while(i<CUT.length-2&&y>CUT[i+1][0])i++;const A=CUT[i],B=CUT[i+1],t=clamp((y-A[0])/(B[0]-A[0])),[rx,rz,z]=[1,2,3].map(k=>mix(A[k],B[k],t)),q=Math.max(-.98,Math.min(.98,x/rx)),pz=z-rz*Math.sqrt(1-q*q),r=Math.hypot(x,pz+.02)||1,k=1+(drape(Math.atan2(x,pz+.02),y)-.022*smooth(1.3,.6,y)+lift)/r;
 return [x*k,y,(pz+.02)*k-.02];
};
const skirt:Bind=p=>{
 const a=Math.atan2(p.x,p.z+.020),front=p.z<-.02?smooth(.15,-.45,Math.cos(a)):0,loose=1-smooth(mix(.68,.80,front),mix(.92,.945,front),p.y),waist=smooth(.98,1.12,p.y),chest=smooth(1.14,1.34,p.y),out:[string,number][]=[['hips',(1-loose)*(1-waist)],['spine',waist*(1-chest)],['chest',chest]];if(loose<=0)return out;
 // In front of a thigh and behind it the cloth goes along with the leg, or the knee would come through it.
 const side=clamp(.5+p.x/.11),along=loose*(p.z<-.02?smooth(.50,.72,p.y)*front:.80*smooth(.40,.60,p.y)*smooth(.15,.6,Math.cos(a))),left=loose-along;out.push(['thighL',along*side],['thighR',along*(1-side)]);
 const near=HEM.map(h=>[h.bone,Math.max(0,1-Math.abs(Math.atan2(Math.sin(a-h.bearing),Math.cos(a-h.bearing)))/1.42)] as const).sort((x,y)=>y[1]-x[1]).slice(0,2),sum=near[0][1]**1.6+near[1][1]**1.6;for(const [bone,w] of near){const share=left*w**1.6/sum,fallen=bone==='hem2'||bone==='hem3'?smooth(BREAK+.045,BREAK-.045,p.y):0;out.push([bone,share*(1-fallen)]);if(fallen)out.push([bone+'b',share*fallen]);}
 return out.sort((x,y)=>y[1]-x[1]).slice(0,4);
};
/** The robe: one closed skin from the cap inside the hem, round its doubled edge, up to the collar and down again inside. */
export function robe(s:Sculpt){
 const low=s.detail<.7,ring=(y:number,rx:number,rz:number,z:number)=>({at:[0,y,z] as Vec,rx,rz}),inside=(v:number)=>v<.10||v>.968;
 s.loft([ring(.485,.200,.160,-.064),ring(.44,.262,.196,-.066),ring(.390,.284,.212,-.068),ring(.380,.292,.220,-.068),...CUT.map(([y,rx,rz,z])=>ring(y,rx,rz,z)),ring(1.572,.100,.092,.018),ring(1.520,.092,.084,.012)],{around:low?32:40,steps:low?22:27,level:true,ends:[true,true],stuff:SILK,bind:skirt,
  shade:(p,u,v)=>inside(v)?.55:mix(.30,1.15,smooth(0,.036,drape(u*TAU,p.y)))*(1-.45*Math.exp(-(((p.y-CORD)/.022)**2)))*mix(.80,1,smooth(.38,.60,p.y)),
  blend:[...hem(SILK,{top:.60,rough:.50,wet:.35,tide:.5,seed:3}),[KURO,(p,_u,v)=>inside(v)?1:p.z<0?smooth(1.27,1.33,p.y)*smooth(.004,-.012,Math.abs(p.x)-(p.y-1.27)*.36):0],[DORO_DRY,(p,_u,v)=>inside(v)?0:.30*smooth(1.42,1.55,p.y)*smooth(.35,.7,noise(p.x*26,p.y*20,p.z*26))]],
  push:(p,u,v)=>{const a=u*TAU,inner=inside(v)?.6:1,d=drape(a,p.y)*inner+(p.z<-.02&&v>.10?.013*smooth(lapel(p.y)+.012,lapel(p.y)-.012,p.x)*smooth(1.40,1.28,p.y)*smooth(.94,.97,p.y):0),r=Math.hypot(p.x,p.z+.02)||1,k=1+(d-.022*smooth(1.3,.6,p.y))/r;p.x*=k;p.z=(p.z+.02)*k-.02;
   // The hem was never straight: it rises at the side vents and hangs lower at the left back; the left shoulder has given way.
   const edge=1-smooth(.38,.62,p.y);p.y+=edge*(.050*Math.exp(-(((Math.abs(a>Math.PI?a-TAU:a)-1.62)/.30)**2))-.018*Math.sin(a+.6)+.010*(noise(a*4,1.3)-.5));p.y-=.014*smooth(1.35,1.5,p.y)*smooth(-.05,.15,p.x);}});
}

/** The collar is pulled wide at the hump and crosses on the breast, on the far side of the picture. One centimetre of its
 * lining looks out along the neck. */
export function collar(s:Sculpt){
 const bind:Bind=p=>{const up=smooth(1.14,1.34,p.y),neck=.35*smooth(1.50,1.56,p.y);return [['spine',1-up],['chest',up*(1-neck)],['neck',up*neck]];};
 const shoulder=(d:number,lift:number):(readonly [Vec,Vec])[]=>[[[d*.112,1.558,-.022],[-d*.5,1,.1]],[breast(d*.086,1.475,lift+.004),[-d*.9,.55,.35]],[breast(d*.024,1.33,lift),[-d,.42,0]]];
 // The band of the under side goes out of sight where the upper side begins.
 const under:(readonly [Vec,Vec])[]=[...shoulder(1,.014),[breast(-.006,1.262,.006),[-1,.38,0]],[breast(-.020,1.215,-.028),[-1,.36,0]]],upper:(readonly [Vec,Vec])[]=[...shoulder(-1,.024),[breast(lapel(1.15),1.15,.026),[1,.36,0]],[breast(lapel(.965),.965,.022),[1,.34,0]]];
 band(s,[...upper.reverse(),[[-.122,1.556,.056],[.85,1,0]],[[-.104,1.512,.126],[.1,1,.35]],[[0,1.460,.158],[0,1,.35]],[[.102,1.516,.126],[-.1,1,.35]],[[.119,1.561,.058],[-.85,1,0]],...under],.062,.014,{steps:s.detail<.7?24:32,stuff:SILK,bind,shade:p=>.75+.45*noise(p.x*30,p.y*30,p.z*30),blend:[BENI,(_p,u)=>Math.round(u*6)%6===2||Math.round(u*6)%6===3?1:0]});
}

/** Two turns of flat cord hold the robe at the hips; its ends hang where the breast is, on the far side. */
export function cord(s:Sculpt){
 const ring=(y:number,out:number):Vec[]=>Array.from({length:13},(_,i)=>{const a=i/12*TAU+Math.PI;return [Math.sin(a)*(.208+out),y+.006*Math.sin(a*2+y*40),-.020+Math.cos(a)*(.136+out)] as Vec;}),tie:Stuff={...KURO,rough:.80};
 for(const [y,out] of [[CORD+.006,.006],[CORD-.012,.009]] as const)s.strip(ring(y,out),.017,{across:[0,1,0],thick:.009,steps:s.detail<.7?14:16,stuff:tie,bind:'hips'});
 for(const d of [1,-1])s.strip([breast(d*.008,CORD,.014),breast(d*.026,.87,.016),breast(d*.036,.77,.014),breast(d*.034,.71-.05*d,.014)],.020,{across:[1,0,0],thick:.006,steps:5,stuff:tie,bind:skirt});
}

/** A wide sleeve: the arm lies along its upper edge and the bag hangs below, wrapped round the elbow. `d` is 1 at +x. */
export function sleeve(s:Sculpt,d:number,o:{long:number;torn?:boolean}){
 const k=d>0?'L':'R',low=s.detail<.7,seed=d>0?2.3:7.9,mouth=o.torn?.24:.60,along=(a:Vec,b:Vec,t:number):Vec=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const line=new THREE.CatmullRomCurve3(([[.070,1.553,.010],[.138,1.526,.004],[SHOULDER[0]+.002,SHOULDER[1]+.018,SHOULDER[2]],along(SHOULDER,ELBOW,.5),ELBOW,along(ELBOW,WRIST,mouth*.5),along(ELBOW,WRIST,mouth)] as Vec[]).map(p=>new THREE.Vector3(...p)),false,'centripetal');
 const c=new THREE.Vector3(),t=new THREE.Vector3(),edge=.85,bones=['sleeve'+k,'sleeve'+k+'b'];
 // The rows crowd at the mouth, so that one centimetre of lining shows there and not a hand's breadth; inside
 // they stand where the outer ones stand, or the cloth would cut through its own lining.
 const where=(v:number)=>v<.80?v/.80*.986:v<edge?mix(.986,1,(v-.80)/.05):v<.90?mix(1,.986,(v-edge)/.05):mix(.986,.8628,(v-.90)/.10);
 const drop=(q:number)=>o.long*smooth(.30,.60,q)*(1-.10*smooth(.90,1,q)**2)+.02*Math.sin(q*9+seed)*smooth(.4,.6,q);
 /** Depth below the top of the arm for a point of the section, 0…1 from top to lower edge. */
 const deep=(u:number)=>(1-Math.cos(u*TAU))/2;
 const pipes=(q:number,h:number)=>{const x=q*3.1+.10*Math.sin(h*7+seed);return Math.sin(x*TAU+seed)*.62+.38*Math.sin(x*TAU*1.7+seed*2+h*2);};
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  // A torn one ends in threads just below the elbow.
  const q=where(v)-(o.torn?.085*noise(u*14,seed)*smooth(.62,.80,v):0),inner=(low?.014:.007)*smooth(edge,.90,v)+.004*smooth(.90,1,v);line.getPointAt(q,c);line.getTangentAt(Math.min(.999,q),t);const flat=Math.hypot(t.x,t.z)||1,nx=t.z/flat,nz=-t.x/flat,r=mix(.050,.060,smooth(0,.35,q))-.010*smooth(.75,1,q),D=drop(q)+r,whole=r+D-inner*2,e=deep(u)*whole,h=clamp((e-r)/o.long),side=u<.5?1:-1;
  const bag=mix(.030,.020,smooth(0,1,h))+.010*Math.sin(q*13+seed*2),sunk=e+inner*(low?smooth(0,.02,e):1),wide=(sunk<r?r*Math.sqrt(Math.max(0,1-(1-sunk/r)**2)):mix(r,bag,smooth(r,r+.13,sunk)))*Math.sqrt(clamp((whole-e)/.016))**.9-inner*.85+.012*h*Math.sin(q*17+seed)*smooth(.32,.5,q),crease=.0085*Math.sin(q*34+e*30+seed)*smooth(.10,.24,q)*(1-smooth(.62,.80,q)),fold=.030*smooth(.05,.9,h)*pipes(q,h)*smooth(.32,.5,q);
  // Deep inside the lining closes like a pocket; a flat lid would cut through the bends of the cloth.
  const off=(v>.99?0:Math.max(mix(.007,.002,smooth(edge,.90,v)),wide+crease)*side)+fold;out.set(d*(c.x+nx*off),c.y+r-inner-e,c.z+nz*off);
 };
 const bind:Bind=(p,u,v)=>{const q=where(v),r=.055,h=deep(u)*(drop(q)+r+r),hang=smooth(.045,.20,h)*smooth(.36,.56,q),lower=smooth(.20,.34,h),elbow=smooth(.60,.80,q),arm=smooth(.10,.30,q);
  return hang>.02?([[bones[0],hang*(1-lower)],[bones[1],hang*lower],['arm'+k,(1-hang)*(1-elbow)],['fore'+k,(1-hang)*elbow]] as [string,number][]):[['chest',1-arm],['arm'+k,arm*(1-elbow)],['fore'+k,arm*elbow]];};
 // Phones keep every row, or none would stand on the edge and the lining would show a hand's breadth; with fewer
 // points round the sleeve it lies deeper, or the long flat sides would cut through it.
 s.net({nu:low?10:18,nv:20,exact:true,closed:true,flip:d<0,ends:[true,false],stuff:SILK,bind,at,
  shade:(p,u,v)=>{const q=where(v),h=clamp(deep(u)*(drop(q)+.11)/(o.long+.11)),side=u<.5?1:-1;return (v>.93?.55:1)*(1-.42*smooth(.1,.6,h)*smooth(.1,-.8,pipes(q,h)*side))*mix(1,.85,h);},
  blend:[[BENI,(_p,_u,v)=>1-smooth(.012,.040,Math.abs(v-edge))],[KURO,(_p,_u,v)=>smooth(.875,.89,v)],[{...SILK,rough:.46,wet:.3},(_p,u,v)=>v>edge?0:.7*smooth(.86,.99,deep(u))],[DORO_DRY,(p,u,v)=>v>edge?0:.35*smooth(.10,.0,deep(u))*smooth(.4,.7,noise(p.x*24,p.y*24,p.z*24))]] as Layer[]});
}

/** Breeches, their tie below the knee, the thin shin and the split-toed sock. What the visitor sees of them is calf and heel. */
export function leg(s:Sculpt,d:number){
 const k=d>0?'L':'R',low=s.detail<.7,x=(a:number)=>d*a,along=(t:number):Vec=>[x(HIP[0]),mix(KNEE[1],ANKLE[1],t),mix(KNEE[2],ANKLE[2],t)],bones=(p:THREE.Vector3):readonly (readonly [string,number])[]=>{const a=smooth(KNEE[1]+.05,KNEE[1]-.05,p.y),b=smooth(.115,.085,p.y);return [['thigh'+k,1-a],['shin'+k,a*(1-b)],['foot'+k,b]];};
 // Slim where the cloth lies over them: a full thigh would come through the skirt at every raised knee.
 s.loft([{at:[x(.080),.90,-.030],rx:.064,rz:.058},{at:[x(.092),.70,-.104],rx:.060,rz:.044},{at:[x(.096),.55,-.180],rx:.060,rz:.046},{at:along(.06),rx:.066,rz:.056},{at:along(.17),rx:.062,rz:.060},{at:along(.215),rx:.045,rz:.045}],{around:low?9:10,steps:low?7:8,ends:[true,true],folds:{depth:.16,count:9,seed:d+4,from:.3,twist:.4},stuff:BREECHES,bind:bones,blend:hem(BREECHES,{top:.60,rough:.4,wet:.5,tide:.4,seed:5})});
 s.loft([{at:along(.200),rx:.049},{at:along(.225),rx:.051},{at:along(.250),rx:.046}],{around:low?7:9,steps:2,ends:[true,true],stuff:KURO,bind:'shin'+k});
 const knot=along(.225);for(const [a,l] of [[.020,.115],[-.012,.085]] as const)s.strand([[knot[0]+x(a),knot[1],knot[2]+.046],[knot[0]+x(a*1.8),knot[1]-l*.45,knot[2]+.066],[knot[0]+x(a*2.6),knot[1]-l,knot[2]+.070]],.0075,.0050,{steps:4,flat:.4,stuff:KURO,bind:'shin'+k});
 s.limb([along(.19),along(.40),along(.62),along(.84),along(1.02)],[.043,.0465,.040,.0315,.034],{around:low?8:9,steps:low?7:8,stuff:HADA_K,bind:bones,blend:[[SOCK,p=>1-smooth(.150,.175,p.y)],[DORO_DRY,p=>.45*(1-smooth(.12,.26,p.y+.05*noise(p.x*40,p.z*40)))]]});
 const foot=(z:number,a:number):Vec=>[x(HIP[0]+a),0,ANKLE[2]+z];
 s.loft([{at:foot(.046,0),rx:.012,rz:.016},{at:foot(.040,0),rx:.027,rz:.034},{at:foot(.012,0),rx:.0335,rz:.048},{at:foot(-.030,.001),rx:.0345,rz:.046},{at:foot(-.080,.003),rx:.041,rz:.032},{at:foot(-.128,.004),rx:.044,rz:.022},{at:foot(-.150,.004),rx:.038,rz:.016}].map((r,i)=>({...r,at:[r.at[0],[.030,.036,.052,.052,.034,.024,.019][i],r.at[2]] as Vec})),{around:low?8:10,steps:low?7:9,ends:[true,true],stuff:SOCK,bind:'foot'+k,push:p=>{p.y=Math.max(p.y,.004);},shade:p=>mix(.55,1,smooth(.0,.05,p.y))});
 // The great toe stands apart: a sock made for the thong of a sandal nobody put out.
 for(const [a,w,l] of [[-.021,.0165,.196],[.016,.0245,.186]] as const)s.limb([[x(HIP[0]+a),.022,ANKLE[2]-.128],[x(HIP[0]+a*1.05),.021,ANKLE[2]-.160],[x(HIP[0]+a*1.0),.015,ANKLE[2]-l]],[w,w*.98,w*.55],{around:low?6:7,steps:4,flat:.8,stuff:SOCK,bind:'foot'+k,shade:p=>mix(.55,1,smooth(.0,.04,p.y))});
}

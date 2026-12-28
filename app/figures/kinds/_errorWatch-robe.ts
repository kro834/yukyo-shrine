import * as THREE from 'three';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';
import {BENI,DORO_DRY,HADA_K,KURO,hem} from '../palette.ts';

/** Heavy silk of the old stage, gone dull; breeches of the same bolt, never washed. */
const SILK:Stuff={color:'#2a1f1a',rough:.50,weave:.6,grain:.2,mottle:.45},BREECHES:Stuff={color:'#2a221c',rough:.82,weave:.9,mottle:.5};
const clamp=(x:number)=>x<0?0:x>1?1:x,TAU=Math.PI*2;
export const SHOULDER:Vec=[.205,1.45,0],ELBOW:Vec=[.437,1.269,.15],WRIST:Vec=[.157,1.264,.305];
/** Joints of a leg at rest, already bent: toes, knees and chest point to -z, away from where it goes. */
export const HIP:Vec=[.095,.89,-.05],KNEE:Vec=[.095,.482,-.240],ANKLE:Vec=[.095,.085,-.05];
/** Bearings of the hem's chains, their upper joints and their ends. The two at the back of the picture hang over the knees. */
export const HEM=[0,1.22,2.55,-2.55,-1.22].map((a,i)=>({bone:'hem'+i,at:[Math.sin(a)*.23,.80,-.020+Math.cos(a)*(Math.cos(a)>0?.145:.175)] as Vec,tip:[Math.sin(a)*.275,.385,-.020+Math.cos(a)*(Math.cos(a)>0?.165:.215)] as Vec,bearing:a}));

/** A flat band whose width may turn from point to point: collars, ties. */
function band(s:Sculpt,path:readonly (readonly [Vec,Vec])[],wide:number,thick:number,o:{steps:number;ends?:boolean}&Skin){
 const line=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p[0])),false,'centripetal'),side=new THREE.Vector3(),out=new THREE.Vector3(),a=new THREE.Vector3(),n=path.length-1;
 s.net({nu:6,nv:o.steps,exact:true,closed:true,ends:[true,true],stuff:o.stuff,bind:o.bind,blend:o.blend,shade:o.shade,occlusion:o.occlusion,at:(u,v,p)=>{
  const q=Math.min(n-1e-6,v*n),i=Math.floor(q),t=line.getTangent(v);side.set(...path[i][1]).lerp(a.set(...path[i+1][1]),q-i);side.addScaledVector(t,-side.dot(t)).normalize();out.crossVectors(side,t).normalize();
  const k=Math.round(u*6)%6,x=[-.5,0,.5,.5,0,-.5][k],back=k>2?-1:1;line.getPoint(v,p);p.addScaledVector(side,x*wide).addScaledVector(out,-back*thick*(x?.42:.62));}});
}

/** One real fold: where its crest starts, how it drifts on the way down, how wide it grows. Steep on one side, long on the other. */
type Fold=readonly [bearing:number,drift:number,from:number,wide:number,deep:number];
const DRAPE:readonly Fold[]=[[.33,.10,1.36,.30,.034],[.78,.30,1.30,.27,.026],[-.40,-.02,1.33,.33,.036],[-.92,-.26,1.40,.26,.028],[1.45,.20,1.10,.30,.024],[-1.52,-.12,1.02,.32,.026],[2.15,-.05,1.30,.34,.030],[2.80,.12,1.18,.30,.026],[-2.10,.10,1.22,.32,.028],[-2.72,-.08,1.34,.34,.030],[0,.02,.86,.17,.014]];
const drape=(bearing:number,y:number)=>{let sum=0;for(const [a,drift,from,wide,deep] of DRAPE){if(y>from)continue;const fall=from-y,w=wide*(.42+.72*fall),d=Math.atan2(Math.sin(bearing-a-drift*fall),Math.cos(bearing-a-drift*fall))/w;if(d<-1||d>.62)continue;const t=d<0?1+d:1-d/.62;sum+=deep*smooth(0,.55,fall)*t*t*(3-2*t);}return sum;};
const skirt:Bind=p=>{
 const loose=1-smooth(.68,.92,p.y),waist=smooth(.98,1.12,p.y),chest=smooth(1.14,1.34,p.y),out:[string,number][]=[['hips',(1-loose)*(1-waist)],['spine',waist*(1-chest)],['chest',chest]];if(loose<=0)return out;
 const a=Math.atan2(p.x,p.z+.020),near=HEM.map(h=>[h.bone,Math.max(0,1-Math.abs(Math.atan2(Math.sin(a-h.bearing),Math.cos(a-h.bearing)))/1.42)] as const).sort((x,y)=>y[1]-x[1]).slice(0,2),sum=near[0][1]**1.6+near[1][1]**1.6;for(const [bone,w] of near)out.push([bone,loose*w**1.6/sum]);
 return out.sort((x,y)=>y[1]-x[1]).slice(0,4);
};
/** The robe: one closed skin from the cap inside the hem, round its doubled edge, up to the collar and down again inside. */
export function robe(s:Sculpt){
 const low=s.detail<.7,ring=(y:number,rx:number,rz:number,z=-.02,x=0)=>({at:[x,y,z] as Vec,rx,rz}),inside=(v:number)=>v<.115||v>.968;
 s.loft([ring(.485,.190,.140),ring(.44,.246,.168),ring(.388,.258,.178),ring(.380,.268,.186),ring(.392,.274,.190),ring(.60,.272,.180),ring(.80,.250,.160),ring(1.00,.228,.146),ring(1.18,.214,.142),ring(1.32,.206,.142,-.012),ring(1.42,.192,.140,-.006),ring(1.485,.158,.128,.006),ring(1.530,.118,.108,.016),ring(1.538,.108,.100,.018),ring(1.49,.098,.090,.012)],{around:low?34:46,steps:low?24:32,level:true,ends:[true,true],stuff:SILK,bind:skirt,
  shade:(p,u,v)=>inside(v)?.55:mix(.60,1.05,smooth(0,.030,drape(u*TAU,p.y)))*mix(.80,1,smooth(.38,.60,p.y)),
  blend:[...hem(SILK,{top:.62,rough:.24,wet:.6,tide:.5,seed:3}),[KURO,(_p,_u,v)=>inside(v)?1:0],[DORO_DRY,(p,_u,v)=>inside(v)?0:.30*smooth(1.40,1.53,p.y)*smooth(.35,.7,noise(p.x*26,p.y*20,p.z*26))]],
  push:(p,u,v)=>{const a=u*TAU,inner=inside(v)?.6:1,d=drape(a,p.y)*inner,r=Math.hypot(p.x,p.z+.02)||1,k=1+(d-.012*smooth(1.3,.6,p.y))/r;p.x*=k;p.z=(p.z+.02)*k-.02;
   // The hem was never straight: it rises at the side vents and hangs lower at the left back; the left shoulder has given way.
   const edge=1-smooth(.38,.62,p.y);p.y+=edge*(.050*Math.exp(-(((Math.abs(a>Math.PI?a-TAU:a)-1.62)/.30)**2))-.018*Math.sin(a+.6)+.010*(noise(a*4,1.3)-.5));p.y-=.014*smooth(1.35,1.5,p.y)*smooth(-.05,.15,p.x);}});
}

/** The collar is pulled wide at the hump and crosses on the breast, on the far side of the picture. */
export function collar(s:Sculpt){
 const bind:Bind=p=>{const up=smooth(1.14,1.34,p.y),neck=.35*smooth(1.50,1.56,p.y);return [['spine',1-up],['chest',up*(1-neck)],['neck',up*neck]];};
 const path:readonly (readonly [Vec,Vec])[]=[[[-.120,1.02,-.148],[1,.5,.1]],[[-.070,1.20,-.166],[1,.45,0]],[[.010,1.36,-.163],[1,.5,0]],[[.080,1.475,-.110],[.8,.7,.5]],[[.121,1.525,-.020],[.5,1,.1]],[[.128,1.512,.060],[.5,1,0]],[[.098,1.468,.128],[.2,1,.35]],[[0,1.435,.158],[0,1,.35]],
  [[-.100,1.462,.128],[-.2,1,.35]],[[-.131,1.505,.058],[-.5,1,0]],[[-.120,1.518,-.022],[-.5,1,.1]],[[-.082,1.470,-.110],[-.8,.7,.5]],[[-.018,1.355,-.158],[-1,.5,0]],[[.055,1.20,-.158],[-1,.45,0]],[[.110,1.05,-.142],[-1,.5,.1]]];
 band(s,path,.054,.013,{steps:s.detail<.7?24:36,stuff:SILK,bind,shade:p=>.75+.45*noise(p.x*30,p.y*30,p.z*30)});
 // The lining looks out one centimetre above it.
 const shift=path.map(([[x,y,z],w])=>{const n=new THREE.Vector3(...w).normalize();return [[x*.965+n.x*.024,y+n.y*.024,(z+.02)*.965-.02+n.z*.024] as Vec,w] as const;});
 band(s,shift,.024,.008,{steps:s.detail<.7?24:36,stuff:BENI,bind});
}

/** A wide sleeve: the arm lies along its upper edge and the bag hangs below, wrapped round the elbow. `d` is 1 at +x. */
export function sleeve(s:Sculpt,d:number,o:{long:number;torn?:boolean}){
 const k=d>0?'L':'R',low=s.detail<.7,seed=d>0?2.3:7.9,mouth=o.torn?.36:.60,along=(a:Vec,b:Vec,t:number):Vec=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
 const line=new THREE.CatmullRomCurve3(([[.070,1.525,.006],[.135,1.500,.002],[SHOULDER[0],SHOULDER[1]+.005,SHOULDER[2]],along(SHOULDER,ELBOW,.5),ELBOW,along(ELBOW,WRIST,mouth*.5),along(ELBOW,WRIST,mouth)] as Vec[]).map(p=>new THREE.Vector3(...p)),false,'centripetal');
 const c=new THREE.Vector3(),t=new THREE.Vector3(),edge=.84,bones=['sleeve'+k,'sleeve'+k+'b'];
 const where=(v:number)=>v<edge?v/edge:1-(v-edge)/(1-edge)*.17;
 const drop=(q:number)=>o.long*smooth(.30,.60,q)*(1-.10*smooth(.90,1,q)**2)+.02*Math.sin(q*9+seed)*smooth(.4,.6,q);
 /** Depth below the top of the arm for a point of the section, 0…1 from top to lower edge. */
 const deep=(u:number)=>(1-Math.cos(u*TAU))/2;
 const pipes=(q:number,h:number)=>{const x=q*3.1+.10*Math.sin(h*7+seed);return Math.sin(x*TAU+seed)*.62+.38*Math.sin(x*TAU*1.7+seed*2+h*2);};
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  const q=where(v),inner=v>edge?.007:0;line.getPointAt(q,c);line.getTangentAt(Math.min(.999,q),t);const flat=Math.hypot(t.x,t.z)||1,nx=t.z/flat,nz=-t.x/flat,r=mix(.050,.060,smooth(0,.35,q))-.010*smooth(.75,1,q),D=drop(q)+r,whole=r+D-inner*2,e=deep(u)*whole,h=clamp((e-r)/o.long),side=u<.5?1:-1;
  const bag=mix(.030,.020,smooth(0,1,h))+.010*Math.sin(q*13+seed*2),wide=(e<r?r*Math.sqrt(Math.max(0,1-(1-e/r)**2)):mix(r,bag,smooth(r,r+.13,e)))*Math.sqrt(clamp((whole-e)/.016))**.9-inner*.7,fold=(.030*smooth(.05,.9,h)*pipes(q,h)+.012*h*side*Math.sin(q*17+seed))*smooth(.32,.5,q);
  const off=Math.max(.003,wide)*side+fold;out.set(d*(c.x+nx*off),c.y+r-inner-e,c.z+nz*off);
 };
 const bind:Bind=(p,u,v)=>{const q=where(v),r=.055,h=deep(u)*(drop(q)+r+r),hang=smooth(.045,.20,h)*smooth(.36,.56,q),lower=smooth(.20,.34,h),elbow=smooth(.60,.80,q),arm=smooth(.10,.30,q);
  return hang>.02?([[bones[0],hang*(1-lower)],[bones[1],hang*lower],['arm'+k,(1-hang)*(1-elbow)],['fore'+k,(1-hang)*elbow]] as [string,number][]):[['chest',1-arm],['arm'+k,arm*(1-elbow)],['fore'+k,arm*elbow]];};
 s.net({nu:low?20:26,nv:low?18:26,closed:true,flip:d<0,ends:[true,true],stuff:SILK,bind,at,
  shade:(p,u,v)=>{const q=where(v),h=clamp(deep(u)*(drop(q)+.11)/(o.long+.11)),side=u<.5?1:-1;return (v>edge+.02?.55:1)*(1-.42*smooth(.1,.6,h)*smooth(.1,-.8,pipes(q,h)*side))*mix(1,.85,h);},
  blend:[[BENI,(_p,_u,v)=>smooth(edge-.022,edge-.010,v)*(1-smooth(edge+.012,edge+.022,v))],[KURO,(_p,_u,v)=>smooth(edge+.012,edge+.022,v)],[{...SILK,rough:.28,wet:.5},(_p,u,v)=>v>edge?0:.7*smooth(.86,.99,deep(u))],[DORO_DRY,(p,u,v)=>v>edge?0:.35*smooth(.10,.0,deep(u))*smooth(.4,.7,noise(p.x*24,p.y*24,p.z*24))]] as Layer[]});
}

/** Forearm between sleeve mouth and wrist: dead skin, with the ink run a hand's breadth up it. */
export function forearm(s:Sculpt,d:number,ink:Stuff){
 const k=d>0?'L':'R',p=(t:number):Vec=>[d*mix(ELBOW[0],WRIST[0],t),mix(ELBOW[1],WRIST[1],t),mix(ELBOW[2],WRIST[2],t)];
 s.limb([p(.05),p(.45),p(.80),p(1.02)],[.044,.040,.029,.0255],{around:s.detail<.7?8:12,steps:s.detail<.7?7:10,stuff:HADA_K,occlusion:.8,bind:(_q,_u,v)=>[['fore'+k,1-smooth(.90,1,v)],['hand'+k,smooth(.90,1,v)]],blend:[ink,(q,_u,v)=>smooth(.60,.74,v+.22*(noise(q.x*60,q.y*60,q.z*22)-.5))]});
}

/** Breeches, their tie below the knee, the thin shin and the split-toed sock. What the visitor sees of them is calf and heel. */
export function leg(s:Sculpt,d:number){
 const k=d>0?'L':'R',low=s.detail<.7,x=(a:number)=>d*a,along=(t:number):Vec=>[x(HIP[0]),mix(KNEE[1],ANKLE[1],t),mix(KNEE[2],ANKLE[2],t)],bones=(p:THREE.Vector3):readonly (readonly [string,number])[]=>{const a=smooth(KNEE[1]+.05,KNEE[1]-.05,p.y),b=smooth(.115,.085,p.y);return [['thigh'+k,1-a],['shin'+k,a*(1-b)],['foot'+k,b]];};
 s.loft([{at:[x(.090),.92,-.045],rx:.092,rz:.100},{at:[x(.102),.70,-.135],rx:.100,rz:.100},{at:[x(.100),.52,-.215],rx:.094,rz:.088},{at:along(.06),rx:.086,rz:.080},{at:along(.17),rx:.070,rz:.068},{at:along(.215),rx:.045,rz:.045}],{around:low?12:16,steps:low?9:13,ends:[true,true],folds:{depth:.16,count:9,seed:d+4,from:.3,twist:.4},stuff:BREECHES,bind:bones,blend:hem(BREECHES,{top:.60,rough:.4,wet:.5,tide:.4,seed:5})});
 s.loft([{at:along(.200),rx:.049},{at:along(.225),rx:.051},{at:along(.250),rx:.046}],{around:low?8:12,steps:3,ends:[true,true],stuff:KURO,bind:'shin'+k});
 const knot=along(.225);for(const [a,l] of [[.020,.115],[-.012,.085]] as const)s.strand([[knot[0]+x(a),knot[1],knot[2]+.046],[knot[0]+x(a*1.8),knot[1]-l*.45,knot[2]+.066],[knot[0]+x(a*2.6),knot[1]-l,knot[2]+.070]],.0075,.0050,{steps:4,flat:.4,stuff:KURO,bind:'shin'+k});
 s.limb([along(.19),along(.40),along(.62),along(.84),along(1.02)],[.043,.0465,.040,.0315,.034],{around:low?9:14,steps:low?8:12,stuff:HADA_K,bind:bones,blend:[DORO_DRY,p=>.75*(1-smooth(.12,.26,p.y+.05*noise(p.x*40,p.z*40)))]});
 const foot=(z:number,a:number):Vec=>[x(HIP[0]+a),0,ANKLE[2]+z];
 s.loft([{at:foot(.046,0),rx:.012,rz:.016},{at:foot(.040,0),rx:.027,rz:.034},{at:foot(.012,0),rx:.0335,rz:.048},{at:foot(-.030,.001),rx:.0345,rz:.046},{at:foot(-.080,.003),rx:.041,rz:.032},{at:foot(-.128,.004),rx:.044,rz:.022},{at:foot(-.150,.004),rx:.038,rz:.016}].map((r,i)=>({...r,at:[r.at[0],[.030,.036,.052,.052,.034,.024,.019][i],r.at[2]] as Vec})),{around:low?9:12,steps:low?9:12,ends:[true,true],stuff:HADA_K,bind:'foot'+k,push:p=>{p.y=Math.max(p.y,.004);},shade:p=>mix(.55,1,smooth(.0,.05,p.y))});
 // The great toe stands apart: a sock made for the thong of a sandal nobody put out.
 for(const [a,w,l] of [[-.021,.0165,.196],[.016,.0245,.186]] as const)s.limb([[x(HIP[0]+a),.022,ANKLE[2]-.128],[x(HIP[0]+a*1.05),.021,ANKLE[2]-.160],[x(HIP[0]+a*1.0),.015,ANKLE[2]-l]],[w,w*.98,w*.55],{around:low?6:8,steps:low?4:5,flat:.8,stuff:HADA_K,bind:'foot'+k,shade:p=>mix(.55,1,smooth(.0,.04,p.y))});
}

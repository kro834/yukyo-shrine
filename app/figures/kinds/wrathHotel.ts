import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {lookAt} from '../figure.ts';
import {line} from '../relief.ts';
import {bipedBones,bipedLimbs} from '../biped.ts';
import {gait} from '../gait.ts';
import {DORO_DRY,KURO,SUSU,dust} from '../palette.ts';
import type {Rig} from '../rig.ts';
import {handOver,mix,noise,smooth,type Layer,type Ring,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {head,rows,spend} from './_wrathHotel-head.ts';
import {workHand} from './_wrathHotel-hands.ts';

/** 釜焚き, the man who feeds the boiler. Nothing about him is wrong. He walks towards you, wiping his hands on his apron,
 * and he has been wiping them for a very long time. */
const SHIRT:Stuff={color:'#3a3934',rough:.92,weave:1,mottle:.45},SWEAT:Stuff={color:'#2b2a26',rough:.60,weave:1,mottle:.3},TROUSER:Stuff={color:'#2a2624',rough:.9,weave:1,mottle:.4},BOOT:Stuff={color:'#171412',rough:.45,mottle:.3},SOLE:Stuff={color:'#1b1816',rough:.85},ASH:Stuff={color:'#6b655c',rough:.97},
 CANVAS:Stuff={color:'#8f8878',rough:.94,weave:1,mottle:.4},BLACKENED:Stuff={color:'#3a3934',rough:.92,weave:.9,grain:.42,mottle:.45},/* Coal and fat rubbed into cloth: the weave still shows, and a dull shine lies on it. */GREASE:Stuff={color:'#231e1b',rough:.66,weave:.6,grain:.42,mottle:.3},WEBBING:Stuff={color:'#6a6454',rough:.92,weave:1,mottle:.45},SCORCH:Stuff={color:'#2a1c14',rough:.95},ARM:Stuff={color:'#a3978a',rough:.56,mottle:.35},COAL:Stuff={color:'#231e1b',rough:.74,mottle:.35},STUBBLE:Stuff={color:'#4b4742',rough:.9,grain:.4,mottle:.3},BRASS:Stuff={color:'#4a3c22',rough:.5,metal:.6};
const SIDES=[['L',1],['R',-1]] as const,TAU=Math.PI*2;
/** How far the shirt gapes at the throat: the button went first, then the shape. */
const throat=(x:number,z:number)=>z<=0?0:.050*Math.exp(-(((x-.003)/z/.36)**2));
/** Folds of a shirt that is too tight over the back and too loose above the belt: rays out of the armpits, sagging rings over the hips. */
const slack=(x:number,y:number,z:number)=>{const a=Math.abs(x),dx=.235-a,dy=y-1.30,r=Math.hypot(dx,dy),ray=Math.abs(Math.sin(Math.atan2(dy,dx+.04)*3.6+Math.sin(z*9+x*4)*.8)),ring=Math.abs(Math.sin(y*30+Math.sin(x*11+z*7)*1.3+.6)),arm=smooth(.26,.05,r),low=smooth(1.17,1.03,y);return mix(mix(.8,1-(1-ray)**1.5,arm),1-(1-ring)**1.5,low*.8);};
/** The trunk under the shirt: a heavy belly, a rounded back, shoulders that have carried coal. */
const TRUNK:readonly Ring[]=[{at:[0,.955,.008],rx:.196,rz:.148},{at:[0,1.00,.012],rx:.210,rz:.160},{at:[0,1.08,.014],rx:.220,rz:.168},{at:[0,1.20,.004],rx:.229,rz:.163},{at:[0,1.31,-.010],rx:.238,rz:.157},{at:[0,1.395,-.022],rx:.232,rz:.143},{at:[0,1.455,-.026],rx:.188,rz:.120},{at:[0,1.500,-.018],rx:.128,rz:.100},{at:[0,1.538,-.006],rx:.077,rz:.080}];
const trunkAt=rows(TRUNK.map(r=>[r.at[1],r.rx,r.rz!,r.at[2]])),/* The net is fine where the shirt shows, on the chest above the apron and between the straps behind, and coarse under the arms. */trunkAcross=spend(t=>{const b=Math.abs(t-.5)*2;return b>.72?1.6:b>.42?.82:.95;}),trunkUp=spend(t=>{const y=trunkAt(t,0);return y>1.27&&y<1.49?1.55:.8;});
/** Cloth that has been slept in: soft valleys between flat facets. */
const crumple=(x:number,y:number,z:number)=>Math.abs(2*noise(x*10+4,y*8,z*10)-1)**.8;
/** A sleeve is wrung by the arm in it: folds run round it aslant, close together at the elbow, and open towards the shoulder. */
const wrung=(a:number,v:number)=>{const n=v*v*2.4+v*2.2+.20*Math.sin(a+.6)+.13*Math.sin(a*2+v*4),one=Math.abs(Math.sin(n*Math.PI));return mix(.75,1-(1-one)**1.6,smooth(.12,.45,v));};
/** The apron cloth: height, half its width along the cloth, and the half axes of the body it lies on. */
const CLOTH:readonly (readonly number[])[]=[[1.335,.148,.240,.168],[1.25,.160,.241,.174],[1.14,.196,.238,.186],[1.03,.228,.230,.187],[.94,.236,.234,.188],[.78,.240,.262,.190],[.56,.245,.296,.196],[.36,.252,.318,.204]];
const section=(y:number)=>{let i=0;while(i<TRUNK.length-2&&y>TRUNK[i+1].at[1])i++;const A=TRUNK[i],B=TRUNK[i+1],q=Math.max(0,Math.min(1,(y-A.at[1])/(B.at[1]-A.at[1])));return [mix(A.rx,B.rx,q),mix(A.rz!,B.rz!,q),mix(A.at[2],B.at[2],q)];};
/** A point of the shirt at a place across and a height, before or behind; or, over the shoulder, at a place across and a depth. */
const onShirt=(x:number,y:number,side:number,off=.004):Vec=>{const [rx,rz,z]=section(y);return [x,y,z+side*(rz*Math.sqrt(Math.max(.02,1-(x/rx)**2))+off)];},overShoulder=(x:number,z:number,off=.005):Vec=>{let lo=1.30,hi=1.53;for(let i=0;i<18;i++){const y=(lo+hi)/2,[rx,rz,c]=section(y);if((x/rx)**2+((z-c)/rz)**2<1)lo=y;else hi=y;}return [x,lo+off,z];};
/** Moves a point along the slope of the trunk until it lies `off` above the shirt. */
const slope=new THREE.Vector3(),fill=(x:number,y:number,z:number)=>{const [rx,rz,c]=section(y);return (x/rx)**2+((z-c)/rz)**2-1;};
const lay=(p:THREE.Vector3,off:number)=>{for(let i=0;i<6;i++){const g=fill(p.x,p.y,p.z),e=.002;slope.set(fill(p.x+e,p.y,p.z)-g,fill(p.x,p.y+e,p.z)-g,fill(p.x,p.y,p.z+e)-g).divideScalar(e);const steep=slope.length();p.addScaledVector(slope.divideScalar(steep),off-g/steep);}return p;};
const cloth=(y:number,c:number)=>{let i=0;while(i<CLOTH.length-2&&y<CLOTH[i+1][0])i++;const q=Math.max(0,Math.min(1,(y-CLOTH[i][0])/(CLOTH[i+1][0]-CLOTH[i][0])));return mix(CLOTH[i][c],CLOTH[i+1][c],q);};
/** Folds of heavy canvas: it hangs in pipes from the waist, is dragged towards the strap corners and the ties, and is smooth where the hands go. */
const drape=(s:number,y:number)=>{
 const low=smooth(.98,.52,y),pipes=.018*Math.sin(s*31+.8+1.6*noise(y*2.2,4))+.008*Math.sin(s*52+2.1+y*3)+.005*Math.sin(s*17-1);
 let h=low*pipes*(.5+.8*low)+.007*(noise(s*17+3,y*10,1)-.5)+.0045*(noise(s*41,y*23,8)-.5);
 for(const d of [1,-1]){const x=s*d;// Rays from the tie at the hip and from the corner of the bib.
  const hx=.232-x,hy=y-1.03,hr=Math.hypot(hx,hy),ha=Math.atan2(hy,hx);h+=.0065*Math.sin(ha*9+d)*smooth(.30,.05,hr)*smooth(.0,.03,hr);
  const bx=.135-x,by=1.325-y,br=Math.hypot(bx,by),ba=Math.atan2(bx,by);h+=.0055*Math.sin(ba*11+d*2)*smooth(.26,.06,br)*smooth(.0,.03,br);}
 return h;
};
const apronAt=(s:number,y:number,out:THREE.Vector3,off=0)=>{const rx=cloth(y,2)+off,rz=cloth(y,3)+off,a=s/Math.sqrt((rx*rx+rz*rz)/2);return out.set(rx*Math.sin(a),y,rz*Math.cos(a)+.006);};
/** Where a palm lies during a stroke, along the cloth from the middle and in height: down and outwards, 0…1. */
const stroke=(q:number):[number,number]=>[mix(.062,.152,q**1.2),mix(1.125,.975,q)];
/** The hands have drawn their road into the canvas: four fingers wide, darkest where the stroke ends. */
const road=(s:number,y:number,wide=1)=>{const q=Math.max(0,Math.min(1,(1.15-y)/.25)),[x]=stroke(q),off=(Math.abs(s+.004)-x)/(.054*wide),ends=smooth(1.21,1.12,y+.03*noise(s*38,2))*smooth(.75-.10*(wide-1),.92,y+.11*(noise(s*46,7)-.5));return smooth(0,.55,1-off*off)*ends*(.42+.58*Math.abs(Math.sin(off*4.4+.6)))*(.66+.6*noise(s*26+y*9,y*5,3));};
const burns=[[.118,.640,.012],[.090,.606,.008],[-.071,.728,.009],[-.146,.545,.014]] as const;
const LAPS=[['apronL',.150],['apronC',0],['apronR',-.150]] as const,LAP_TOP=.930,LAP_KNEE=.625,HEM=.36,/** Forward tilt of the pelvis. */LEAN=.03;
/** The lower apron hangs from three hinges at the waist and bends once more at the knee. */
const lap=(p:THREE.Vector3,anchor:string):[string,number][]=>{
 const t=smooth(LAP_TOP+.05,LAP_TOP-.07,p.y),u=smooth(LAP_KNEE+.12,LAP_KNEE-.12,p.y),l=smooth(.015,.150,p.x),r=smooth(-.015,-.150,p.x),share=[l,1-l-r,r],a=share[0]>share[2]?0:2,out:[string,number][]=[[anchor,1-t]];
 for(const i of [1,a]){out.push([LAPS[i][0],t*(1-u)*share[i]],[LAPS[i][0]+'b',t*u*share[i]]);}return out;
};
/** The homes of the feet lie behind him: a heel can rise to reach back, but nothing helps a straight leg to reach forward. */
const HOMES=[{x:-.10,z:-.10,phase:0},{x:.10,z:-.10,phase:.5}],PACE=gait(.52,.338,.66,.03,{plant:.42,roll:.3});
type Weigh=(q:THREE.Vector3,u:number,v:number)=>[string,number][];
const spine=handOver(['hips','spine','chest','neck'],[.99,1.20,1.515],.06) as Weigh;

export const wrathHotel:Design={
 heights:[1],
 *build(s:Sculpt){
  // Phones: large nets are thinned once more, the folds they carry are broad enough for it.
  const thin=(n:number)=>Math.round(n*(s.detail<1?.86:1));
  bipedBones(s,{hips:.92,spine:1.03,chest:1.22,neck:1.49,head:1.585,neckZ:-.012,headZ:.022,shoulder:[.232,1.395,-.018],elbow:[.285,1.115,-.034],wrist:[.312,.850,.010],stance:.095,knee:.485,ankle:.085});
  for(const [name,x] of LAPS){s.bone(name,'hips',[x,LAP_TOP,.150]);s.bone(name+'b',name,[x*1.06,LAP_KNEE,.170]);}
  for(const [k,d] of SIDES){s.bone('roll'+k,'fore'+k,[d*.299,.98,-.011]);s.bone('bend'+k,'arm'+k,[d*.285,1.115,-.034]);s.bone('drag'+k,'spine',[d*.105,1.0,.185]);}
  const p=new THREE.Vector3();
  // Shirt, pressed in where the straps cross it, sweated through between the shoulders.
  const strapped=(x:number,y:number,z:number)=>{if(Math.abs(y-1.026)<.034)return 1;if(z>-.03)return 1-smooth(.030,.056,Math.abs(Math.abs(x)-.132));return Math.max(...[1,-1].map(d=>smooth(0,.32,line(x,y,[[d*.128,1.46],[d*.092,1.375],[d*.020,1.245],[-d*.075,1.130],[-d*.165,1.035]],.060))));};
  // On the chest the straps drag the cloth away from the buttons in slanting folds: -1 valley, 1 ridge.
  const tug=(x:number,y:number,z:number)=>smooth(.04,.08,z)*smooth(1.27,1.33,y)*smooth(1.505,1.45,y)*smooth(.018,.048,Math.abs(x))*(1-strapped(x,y,z))*Math.sin(Math.abs(x)*50+y*54+(x>0?1.4:0)+3.2*noise(x*8,y*7));
  yield;s.net({nu:thin(38),nv:thin(23),closed:true,flip:true,stuff:SHIRT,bind:p=>{const arm=smooth(.165,.250,Math.abs(p.x))*smooth(1.26,1.38,p.y)*.55,k=p.x>0?'armL':'armR',w=spine(p,0,0);return [...w.map(([n,q])=>[n,q*(1-arm)] as const),[k,arm]];},
   at:(u,v,p)=>{const a=trunkAcross(u)*TAU,t=trunkUp(v);p.set(Math.sin(a)*trunkAt(t,1),trunkAt(t,0),Math.cos(a)*trunkAt(t,2)+trunkAt(t,3));const d=(.034*(slack(p.x,p.y,p.z)-.5)+.020*(crumple(p.x,p.y,p.z)-.5)+.006*(noise(p.x*31,p.y*24,p.z*31)-.5))*(p.z>.06&&p.y<1.34?.3:1)*(1-strapped(p.x,p.y,p.z))-.007*strapped(p.x,p.y,p.z)+.013*tug(p.x,p.y,p.z),n=Math.hypot(p.x,p.z*1.3)||1;p.x+=p.x/n*d;p.z+=p.z/n*d;p.y-=throat(p.x,p.z)*smooth(1.44,1.538,p.y);},shade:p=>.30+.52*slack(p.x,p.y,p.z)+.42*crumple(p.x,p.y,p.z)+.30*tug(p.x,p.y,p.z),
   blend:[[SWEAT,p=>p.z>0?0:.9*smooth(.12,.05,Math.abs(p.x+.01)+.05*noise(p.x*20,p.y*14))*smooth(1.08,1.22,p.y)],dust(p=>smooth(1.36,1.46,p.y)*smooth(.06,.14,Math.abs(p.x)),.55),[SUSU,p=>.42+.40*smooth(.3,.8,noise(p.x*11,p.y*9,p.z*11))]]});
  // Collar band without a collar, its button long gone: the pit of the throat shows.
  yield;s.loft([{at:[0,1.485,-.010],rx:.089,rz:.092},{at:[0,1.522,-.008],rx:.0875,rz:.091},{at:[0,1.552,-.004],rx:.0835,rz:.087},{at:[0,1.557,-.004],rx:.0800,rz:.083},{at:[0,1.550,-.004],rx:.0760,rz:.079},{at:[0,1.505,-.006],rx:.0780,rz:.081}],{around:26,steps:6,level:true,stuff:SHIRT,bind:handOver(['chest','neck'],[1.565],.05),push:p=>{const f=throat(p.x,p.z);p.y-=f+.002*Math.sin(p.x*40+p.z*30);p.x*=1+.10*f/.05;},blend:[SUSU,p=>.40+.45*smooth(1.535,1.557,p.y)]});
  yield;s.loft([{at:[0,1.47,-.018],rx:.090,rz:.086},{at:[0,1.53,-.008],rx:.0715,rz:.0715},{at:[0,1.585,.001],rx:.0650,rz:.0665},{at:[0,1.640,.004],rx:.0655,rz:.0665}],{around:24,steps:8,level:true,push:p=>{
   // Two cords from behind the ears to the pit of the throat, the knot of the larynx, and the hollow of the nape between its muscles.
   const b=Math.atan2(p.x,p.z),a=Math.abs(b),t=smooth(1.495,1.625,p.y),cord=.0075*Math.exp(-(((a-mix(.20,1.75,t))/.24)**2))-.0050*Math.exp(-((a/.30)**2))*smooth(1.545,1.50,p.y),knot=.0085*Math.exp(-((a/.22)**2)-((p.y-1.553)/.016)**2),nape=.0050*Math.exp(-(((a-2.72)/.26)**2))-.0045*Math.exp(-(((a-3.1416)/.22)**2)),e=cord+knot+nape,n=Math.hypot(p.x,p.z)||1;p.x+=p.x/n*e;p.z+=p.z/n*e;},stuff:ARM,occlusion:.7,bind:handOver(['chest','neck','head'],[1.50,1.59],.035),
   blend:[[SUSU,(p,u)=>{const a=u*TAU;return Math.min(.92,.35+.5*noise(p.x*40,p.y*60,p.z*40)+.6*Math.max(0,Math.sin(p.y*210+Math.sin(a*2)))**6);}],/* The crop grows down the nape and thins out there. */[STUBBLE,p=>.92*smooth(.006,-.030,p.z)*smooth(1.532+.022*Math.min(1,Math.abs(p.x)/.06),1.584,p.y+.012*(noise(p.x*60,p.y*60)-.5))]]});
  // Placket: a doubled strip with three buttons, two of them his own.
  s.strip([[.005,1.488,.101],[.004,1.45,.117],[.002,1.38,.137],[0,1.30,.154]],.032,{thick:.009,steps:8,stuff:SHIRT,bind:spine,blend:[SUSU,()=>.42]});
  for(const [y,z] of [[1.452,.120],[1.385,.140]] as const)s.ball([.003,y,z],[.0065,.0065,.003],{around:7,steps:4,stuff:{color:'#4b463d',rough:.5},bind:spine});
  // Trousers, broken over the boots, grey with ash from below.
  yield;s.loft([{at:[0,1.012,.008],rx:.207,rz:.156},{at:[0,.94,.0],rx:.203,rz:.156},{at:[0,.86,-.006],rx:.194,rz:.143},{at:[0,.785,-.004],rx:.150,rz:.112},{at:[0,.750,0],rx:.070,rz:.070}],{around:24,steps:6,level:true,ends:[false,true],stuff:TROUSER,bind:p=>{const t=.75*smooth(.93,.77,p.y)*smooth(.01,.09,Math.abs(p.x));return [['hips',1-t],[p.x>0?'thighL':'thighR',t]];}});
  for(const [k,d] of SIDES){
   s.loft([{at:[d*.094,.915,-.004],rx:.096,rz:.136},{at:[d*.099,.80,-.004],rx:.098,rz:.132},{at:[d*.098,.62,.010],rx:.085,rz:.098},{at:[d*.097,.485,.012],rx:.077,rz:.087},{at:[d*.097,.34,-.004],rx:.076,rz:.086},{at:[d*.098,.20,-.012],rx:.074,rz:.083},{at:[d*.099,.135,-.006],rx:.080,rz:.094},{at:[d*.099,.105,.002],rx:.076,rz:.096},{at:[d*.099,.120,0],rx:.060,rz:.074}],{around:thin(16),steps:thin(15),level:true,stuff:TROUSER,bind:handOver(['hips','thigh'+k,'shin'+k,'foot'+k],[.875,.487,.105],.05),
    push:(p,u)=>{const a=u*TAU,x=p.x-d*.098,n=Math.hypot(x,p.z)||1,break_=.010*Math.sin(p.y*92+Math.cos(a+d)*2.2)*smooth(.30,.16,p.y)*smooth(.09,.13,p.y),knee=.006*Math.sin(p.y*70+Math.sin(a)*2)*smooth(.62,.52,p.y)*smooth(.36,.46,p.y),e=break_+knee+.008*(noise(p.x*18,p.y*9,p.z*18+d)-.5);p.x+=x/n*e;p.z+=p.z/n*e;},
    blend:[[DORO_DRY,p=>.55*smooth(.34,.12,p.y+.10*noise(p.x*18,p.z*18,d))],[KURO,(_p,_u,v)=>v>.985?1:0]]});
   // Boots: a flat last with a toe cap that has been kicked against iron, on a thick nailed sole.
   const last=(low:number,high:number,t:number,u:number,out:THREE.Vector3,grow:number,shape:readonly [number,number,number])=>{const a=u*TAU,[f,b,w]=shape,c=Math.cos(a),sn=Math.sin(a),z=(c>0?f:b)*Math.sign(c)*Math.abs(c)**.80,ball=1+.10*smooth(.02,.10,z)-.12*smooth(.02,-.05,z);out.set(d*.099+(w*ball+grow)*Math.sign(sn)*Math.abs(sn)**.72+d*.012*smooth(-.04,.12,z),mix(low,high,t),z+Math.sign(c)*grow*Math.abs(c));};
   const shapes=[[.026,.192,.080,.049],[.044,.194,.082,.050],[.060,.180,.081,.048],[.076,.130,.079,.044],[.094,.082,.076,.042],[.125,.056,.072,.045],[.175,.052,.070,.047]] as const;
   s.net({nu:thin(20),nv:thin(8),closed:true,flip:true,stuff:BOOT,bind:'foot'+k,at:(u,v,out)=>{const q=v*(shapes.length-1),i=Math.min(shapes.length-2,Math.floor(q)),t=q-i,A=shapes[i],B=shapes[i+1];last(A[0],B[0],t,u,out,.0012*Math.sin(u*31),[mix(A[1],B[1],t),mix(A[2],B[2],t),mix(A[3],B[3],t)]);out.y+=.010*smooth(.12,.19,out.z)*(1-v)-/* the vamp has broken where the toes bend */.0045*Math.abs(Math.sin(out.z*95+d))**2*smooth(.035,.055,out.z)*smooth(.125,.100,out.z)*smooth(.2,.5,v);},
    blend:[[{color:'#211d1a',rough:.82,mottle:.3},p=>.95*smooth(.30,.62,noise(p.x*46,p.y*34,p.z*38+d))],[ASH,(p,_u,v)=>.55*smooth(.5,.0,v)*noise(p.x*60,p.y*50,p.z*60)+.35*smooth(.15,.45,v)*smooth(.10,.15,p.z)*noise(p.x*80,3,p.z*80)],[{color:'#4a4038',rough:.8},p=>.8*smooth(.165,.188,p.z)*smooth(.3,.7,noise(p.x*70,p.y*70,2))]]});
   s.net({nu:20,nv:2,closed:true,flip:true,ends:[true,false],stuff:SOLE,bind:'foot'+k,at:(u,v,out)=>{last(.001,.029,v,u,out,.0045-.002*Math.abs(v-.5),[.192,.080,.049]);out.y+=.007*smooth(.13,.20,out.z);},blend:[ASH,p=>.5*noise(p.x*50,p.y*90,p.z*50)]});
   // Sleeve, rolled three times above the elbow, and the bare arm that comes out of it.
   const joint=handOver(['chest','arm'+k,'fore'+k],[1.415,1.113],.030) as Weigh,limbs=(q:THREE.Vector3,u:number,v:number)=>{const t=smooth(.120,.205,Math.abs(q.x)),w=joint(q,u,v);return [['chest',w[0][1]+(1-t)*w[1][1]],['arm'+k,w[1][1]*t],['fore'+k,w[2][1]]] as [string,number][];};
   s.loft([{at:[d*.095,1.385,-.022],rx:.048,rz:.070},{at:[d*.165,1.398,-.022],rx:.070,rz:.088},{at:[d*.219,1.354,-.021],rx:.066,rz:.081},{at:[d*.249,1.266,-.024],rx:.059,rz:.070},{at:[d*.268,1.185,-.028],rx:.058,rz:.066}],{around:thin(20),steps:thin(13),stuff:SHIRT,bind:limbs,
    push:(q,u,v)=>{const a=u*TAU,e=(.019*(wrung(a*d,v)-.5)+.013*(crumple(q.x,q.y,q.z)-.5)*(1-.6*v)+.006*(noise(q.x*22,q.y*17,q.z*22+d)-.5))*smooth(1,.84,v);q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;},shade:(q,u,v)=>.36+.50*wrung(u*TAU*d,v)+.34*crumple(q.x,q.y,q.z),blend:[[SUSU,q=>.42+.40*smooth(.3,.8,noise(q.x*11,q.y*9,q.z*11))],dust(q=>smooth(1.37,1.44,q.y),.6)]});
   s.loft([{at:[d*.268,1.196,-.027],rx:.046,rz:.054},{at:[d*.268,1.214,-.027],rx:.066,rz:.074},{at:[d*.270,1.199,-.028],rx:.070,rz:.078},{at:[d*.272,1.183,-.029],rx:.066,rz:.074},{at:[d*.274,1.169,-.030],rx:.070,rz:.078},{at:[d*.276,1.153,-.031],rx:.066,rz:.075},{at:[d*.276,1.150,-.031],rx:.060,rz:.068},{at:[d*.271,1.186,-.029],rx:.040,rz:.044}],{around:thin(16),steps:thin(9),stuff:SHIRT,bind:'arm'+k,push:(q,u)=>{const a=u*TAU;/* The crook of the arm has shoved it up in front. */q.y+=.006*Math.sin(a*2+d)+.011*Math.cos(a);const e=.004*Math.sin(a*3+q.y*110+d);q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;},blend:[SUSU,(q,_u,v)=>Math.max(.35+.4*noise(q.x*40,q.y*60,q.z*40),smooth(.80,.90,v))]});
   const skin:Layer[]=[[COAL,(q,u)=>{const t=smooth(1.03,.900,q.y+.060*(noise(q.x*38+d*4,q.y*30,q.z*38)-.5)+.012*Math.sin(u*TAU*2));return Math.max(t,.16+.62*smooth(.38,.80,noise(q.x*42,q.y*24,q.z*42+d)),.55*smooth(1.11,1.14,q.y));}]];
   s.loft([{at:[d*.268,1.195,-.028],rx:.050,rz:.054},{at:[d*.279,1.140,-.033],rx:.049,rz:.052},{at:[d*.287,1.095,-.034],rx:.050,rz:.053},{at:[d*.293,1.045,-.026],rx:.051,rz:.054},{at:[d*.299,.980,-.012],rx:.044,rz:.048},{at:[d*.305,.915,0],rx:.033,rz:.040},{at:[d*.311,.860,.009],rx:.0245,rz:.033},{at:[d*.313,.828,.012],rx:.0170,rz:.0265}],{around:thin(14),steps:thin(15),ends:[false,true],stuff:ARM,occlusion:.7,bind:q=>{/* A half-turned bone fills the elbow, which two bones alone would crease like a hose. */const a=smooth(1.063,1.163,q.y),h=1-smooth(.834,.902,q.y),t=1-smooth(.950,1.050,q.y);return [['arm'+k,a*a],['bend'+k,2*a*(1-a)],['fore'+k,(1-a)*(1-a)*(1-t)*(1-h)],['roll'+k,(1-a)*(1-a)*t*(1-h)],['hand'+k,h]];},blend:skin,
    push:(q,u,v)=>{const a=u*TAU,e=.0035*Math.max(0,Math.cos(a*2+.8))*smooth(.75,.45,v)*smooth(.2,.4,v)+.0022*Math.max(0,Math.sin(a*4+d))*smooth(.55,.85,v)+/* point of the elbow */.0085*Math.max(0,-Math.cos(a))**3*smooth(.040,.010,Math.abs(q.y-1.112));q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;}});
   workHand(s,[d*.312,.845,.011],d,'hand'+k,d<0?1:.22);
  }
  /** Where the furnace has eaten into the hem, near his left knee: how much of it is gone. */
  const eaten=(a:number)=>.034*Math.max(0,1-((a-.70)/.21)**2)*(.35+1.1*noise(a*17+2,4));
  // The apron. One piece of canvas, its edges turned in, a doubled hem, one patch, five holes that sparks have eaten.
  const wide=spend(t=>{const a=Math.abs(t*2-1);return a>.93?1.4:a>.2&&a<.78?1.35:.85;}),long=spend(t=>t>.19&&t<.50?1.75:t>.95||t<.03?1.5:.8),spread=(u:number)=>Math.max(-1,Math.min(1,(u*2-1)/.955)),fall=(v:number)=>Math.max(0,Math.min(1,(v-.018)/.964)),turned=(u:number,v:number)=>Math.max(Math.abs(u*2-1)>.956?1:0,v<.017||v>.983?1:0),
   place=(u:number,v:number,out:THREE.Vector3)=>{const a=spread(u),t=fall(v),bite=eaten(a)+.010*noise(a*7+3,5)+.012*Math.sin(a*2+1),top=1.335-.022*(1-a*a)-.004*Math.sin(a*5),y=mix(top,HEM+bite,t),h=cloth(y,1)*(1-.006*noise(y*30,a>0?2:9)),sl=a*h,edge=turned(u,v),seam=.0035*Math.max(smooth(HEM+.062,HEM+.055,y-bite),smooth(top-.040,top-.034,y),smooth(.945,.965,Math.abs(a))),patch=.0030*smooth(.054,.050,Math.abs(sl+.112))*smooth(.066,.062,Math.abs(y-.700)),f=drape(sl,y)+seam+patch;apronAt(sl,y,out,f-edge*.010);return [sl,y,a] as const;},
   on=(f:(sl:number,y:number,a:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>f(...place(wide(u),long(v),p));
  const pinned=(q:THREE.Vector3):[string,number][]=>[...(q.y<1.0?lap(q,'hips'):spine(q,0,0)),...SIDES.map(([k,d])=>['drag'+k,.8*Math.max(0,1-((q.x-d*.105)/.10)**2-((q.y-1.0)/.13)**2)*smooth(.88,.97,q.y)] as [string,number])];
  yield;s.net({nu:thin(38),nv:thin(34),flip:false,stuff:CANVAS,occlusion:.8,at:(u,v,out)=>{place(wide(u),long(v),out);},
   bind:pinned,
   shade:on((sl,y,a)=>(1-.42*smooth(.003,-.016,drape(sl,y)))*(1-.35*smooth(.0035,.001,Math.abs(y-HEM-.066)))*(1-.3*smooth(.004,.001,Math.abs(Math.abs(a)-.935)))),
   blend:[[ASH,on((sl,y)=>.35*smooth(.3,.7,noise(sl*8,y*5,6)))],[BLACKENED,on((sl,y)=>Math.max(.97*smooth(.70,.43,y+.30*(noise(sl*24+4,y*3)-.5)),.45*smooth(.50,.78,noise(sl*9+1,y*8,2)),.35*smooth(1.27,1.34,y),.62*Math.min(1,road(sl,y,1.7))))],[GREASE,on((sl,y)=>Math.max(.95*Math.min(1,road(sl,y)*1.15),.94*smooth(.56,.42,y+.20*(noise(sl*30+1,y*3)-.5))))],
    [SCORCH,on((sl,y)=>Math.max(...burns.map(([x,b,r])=>.85*smooth(r*2.1,r*.8,Math.hypot(sl-x,y-b)*(1+.5*noise(sl*90,y*90))))))],[SUSU,on((sl,y,a)=>Math.max(...burns.map(([x,b,r])=>.8*smooth(r*1.0,r*.3,Math.hypot(sl-x,y-b))),.9*smooth(.030,.004,y-HEM-eaten(a))*smooth(.50,.62,a)))]]});
  // Its inside is what one sees when he hides his face in it: cleaner than the front, stained where the sweat came through.
  yield;s.net({nu:thin(14),nv:thin(12),flip:true,stuff:CANVAS,occlusion:.8,at:(u,v,out)=>{const a=1.90*(u-.5),y=mix(1.300,HEM+.018+eaten(a),v),sl=a*cloth(y,1);apronAt(sl,y,out,.8*drape(sl,y)-mix(.027,.010,smooth(.86,.95,Math.abs(a))));},bind:pinned,blend:[BLACKENED,(q,u)=>.55*smooth(.35,.75,noise(q.x*11,q.y*7,5))+.7*smooth(.66,.42,q.y)+.3*smooth(.46,.5,Math.abs(u-.5))]});
  /** Webbing two fingers wide that lies on the shirt wherever its path leads. */
  const middle=new THREE.Vector3(),aside=new THREE.Vector3(),webbing=(points:readonly Vec[],steps:number,off:number,bind:Weigh)=>{const path=new THREE.CatmullRomCurve3(points.map(q=>new THREE.Vector3(...q)),false,'centripetal');
   s.net({nu:4,nv:thin(steps),exact:true,flip:true,stuff:WEBBING,bind,shade:(_q,u)=>u===0||u===1?.45:1,blend:[SUSU,q=>.25+.45*noise(q.x*24,q.y*24,q.z*24)],at:(u,v,out)=>{const q=[-1,-.90,0,.90,1][Math.round(u*4)];lay(path.getPoint(v,middle),.004);aside.crossVectors(path.getTangent(v),slope).normalize();out.copy(middle).addScaledVector(aside,q*.0215*(1+.12*(noise(v*19+7,q<0?3.3:8.1)-.5)));lay(out,Math.abs(q)===1?.0035:off);}});};
  // Straps over the shoulders, crossed on the back, sewn to the ties; the knot sits left of the spine, where his hand finds it.
  for(const d of [1,-1]){
   webbing([[d*.128,1.300,.150],onShirt(d*.132,1.375,1),overShoulder(d*.133,.062),overShoulder(d*.132,-.022),overShoulder(d*.124,-.085),onShirt(d*.092,1.375,-1),onShirt(d*.020,1.245,-1),onShirt(-d*.075,1.130,-1),onShirt(-d*.165,1.035,-1)],22,d>0?.0125:.0105,
    (q,u,v)=>spine(q,u,v).map(([n,x])=>[n==='neck'?'chest':n,x]));
   s.ball([d*.129,1.318,.156],[.0085,.0085,.004],{around:9,steps:5,stuff:BRASS,bind:'chest'});
   webbing([[d*.200,1.030,.086],[d*.222,1.029,.030],[d*.208,1.027,-.050],onShirt(d*.140,1.023,-1),onShirt(d>0?.036:-.040,1.020,-1),onShirt(.026,1.019,-1)],14,d>0?.0135:.0115,spine);}
  const tail=handOver(['hips','spine'],[.975],.030);s.ball([.028,1.018,-.178],[.026,.021,.015],{around:10,steps:7,turn:[0,0,.4],stuff:WEBBING,bind:'spine',push:q=>{q.z-=.006*Math.sin(q.x*160+q.y*120);}});
  s.strip([[.020,1.012,-.180],[.006,.945,-.188],[-.006,.870,-.180],[.004,.795,-.166]],.034,{thick:.005,ragged:.3,curl:.1,stuff:WEBBING,bind:tail});s.strip([[.040,1.010,-.180],[.062,.955,-.184],[.066,.890,-.176]],.034,{thick:.005,ragged:.3,curl:-.1,stuff:WEBBING,bind:tail});
  yield;head(s,[0,1.678,.020],'head');
 },
 joints(r){bipedLimbs(r);},
 feet:HOMES,
 // He never goes faster than 4.4 m/s. Should he be moved faster, his feet leave the floor sooner instead of reaching farther.
 walk:{...PACE,duty:v=>PACE.duty(v)*mix(1,.36,smooth(4.4,7.5,v))},
 pose,
};

type Memory={wipe:number;t:number;/** Both feet stand and may leave when they like. */still:boolean;/** How much he walked a picture ago. */going:number;/** 0 upright, 1 sunk into the walk. */pace:number;angle:number[];speed:number[]};
const memory=new WeakMap<Rig,Memory>();
const v=new THREE.Vector3(),pole=new THREE.Vector3(),target=new THREE.Vector3(),hold=new THREE.Quaternion(),body=new THREE.Quaternion(),round=new THREE.Quaternion(),swing=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),inverse=new THREE.Matrix4(),grid=new THREE.Matrix4(),rest=new THREE.Matrix4(),a1=new THREE.Vector3(),a2=new THREE.Vector3(),a3=new THREE.Vector3(),palm=new THREE.Vector3(),fingers=new THREE.Vector3(),along=new THREE.Vector3(),euler=new THREE.Euler();
/** Turns a hand so that its palm faces one way and its fingers point another, seen from the trunk. */
const grip=(side:number,facing:THREE.Vector3,point:THREE.Vector3,out:THREE.Quaternion)=>{
 a2.copy(point).normalize();a1.copy(facing).addScaledVector(a2,-facing.dot(a2)).normalize();a3.crossVectors(a1,a2);grid.makeBasis(a1,a2,a3);
 a1.set(-side,0,0);a2.set(0,-1,0);a3.crossVectors(a1,a2);rest.makeBasis(a1,a2,a3).transpose();return out.setFromRotationMatrix(grid.multiply(rest));
};
/** Where a sole stands, how far it is tilted and turned, whether its heel may leave the floor and how much weight is on it; right, left. */
const soles=[0,1].map(()=>({at:new THREE.Vector3(),pitch:0,yaw:0,free:0,bear:0}));
/** The ankle over a sole that rocks about its heel or its ball, and the steeper it stands, about the tip of the toe cap. */
const ankleOf=(r:Rig,s:typeof soles[number],out:THREE.Vector3)=>{const ankle=r.joint('footL').y,p=s.pitch,back=p>0?mix(.12,.180,smooth(.1,.7,p)):-.07;return out.set(s.at.x,s.at.y+ankle*Math.cos(p)+back*Math.sin(p),s.at.z+back-back*Math.cos(p)+ankle*Math.sin(p)).applyAxisAngle(UP,s.yaw);};
const frameOf=(r:Rig,name:string)=>r.frames[r.names.indexOf(name)];
function pose(f:Frame){
 const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation;let m=memory.get(r);
 if(!m||f.dt===0||f.t<m.t||f.t-m.t>.3){m={wipe:m?.wipe??f.own,t:f.t,still:m?.still||!w.moving,going:0,pace:w.moving,angle:[0,0,0,0,0,0],speed:[0,0,0,0,0,0]};memory.set(r,m);}m.t=f.t;const fresh=f.dt===0;m.pace+=(w.moving-m.pace)*(1-Math.exp(-f.dt*(w.moving<m.pace?24:5)));
 // Down on his heels, the face in the apron: struck, or asleep. Everything else is the walk.
 const down=Math.max(/* His weight has to get going first. */f.stun**1.5,f.arrive>0?0:smooth(0,1,f.sleep)),up=1-down,low=f.read==='giveup'?1:0,near=smooth(0,1,f.near)*up;m.wipe=(m.wipe+f.dt*.55*f.idle*up)%1;
 // He has his back to you until 1.5 s before he comes, then turns on the spot: head, shoulders, feet one after the other.
 const q=1-Math.min(1,f.arrive/1.5),away=f.arrive>0?Math.PI*(1-smooth(.10,.86,q)):0,early=f.arrive>0?-.75*smooth(.02,.20,q)*smooth(.90,.55,q):0;
 // From a stand the left foot leaves at once and the right one a fifth of a second later. In step with a walk under way it would be left behind.
 // When he halts, a foot in the air comes down at once and the other one is drawn up with a short step. Left to itself that takes up to two thirds of a second.
 if(w.moving<m.going)for(const foot of w.feet as (typeof w.feet[number]&{time:number})[])foot.time=Math.min(foot.time,.14);m.going=w.moving;
 // Down with his feet together the old stride is forgotten: he walks on from where he is seen to squat.
 if(f.read==='stunned'&&f.stun>.9&&w.feet.some((foot,i)=>Math.abs(foot.z-HOMES[i].z)>.01))w.sample({brain:{mode:'stunned'}},NaN);
 // Feet: on their footfalls, or drawn together under him when he goes down, or stepping round in the turn.
 const pull=f.read==='stunned'?down:0;
 w.feet.forEach((foot,i)=>{
  const s=soles[i],d=i?1:-1,step=(from:number,to:number)=>smooth(from,to,q),first=d>0?step(.10,.32):step(.30,.52),then=d>0?step(.50,.72):step(.70,.92),turning=f.arrive>0;
  s.yaw=turning?Math.PI*(1-(d>0?.5*first+.5*then:.72*first+.28*then)):0;let x=mix(foot.x,HOMES[i].x,pull),z=mix(foot.z,HOMES[i].z,pull);
  // A foot in the air does not lead one that lands, and neither toe cap nor heel leaves the breadth of a corridor, also when he is turned about sharply over a standing foot.
  if(!foot.load&&z>.32)z=.32+(z-.32)*.15;for(let n=0;n<4;n++){const far=Math.hypot(Math.abs(x)+.045,z>-.055?z+.180:z-.045),k=far>.575?.575/far:1;x*=k;z*=k;}
  s.at.set(x,mix(foot.y,0,pull)+(turning?.030*(Math.sin(Math.PI*first)+Math.sin(Math.PI*then)):0),z);
  // Heel first, and the toe comes down while he walks over it. A heel that may rise already rises as early as the leg needs it to.
  s.pitch=mix(foot.pitch,.50,Math.max(f.stun,down))-(z>.10?1.2*(z-.10)*up:0);s.free=foot.load&&foot.pitch<.01?0:1;s.bear=foot.bear*up;
 });
 // The pelvis rides level, as if he were wheeled. Where a flat foot is left far behind it has to give way; the trunk takes that up again, so that the head knows nothing of it.
 const hips=r.bone('hips'),turnOut=.10+.32*down,span=r.span('legL')*.997,level=mix(mix(.912,.870,m.pace)+.0025*w.wave(2,.12),.390,down),dropHip=r.joint('hips').y-r.joint('thighL').y;
 hips.position.set(.016*w.wave(1,.02)*up,level,mix(-.060*(1-m.pace),-.150,down)-/* His seat goes back before it goes up. */.26*down*up).applyAxisAngle(UP,away);let give=0;
 soles.forEach((s,i)=>{const d=i?1:-1;v.set(d*r.joint('thighL').x,0,0).applyAxisAngle(UP,away).add(hips.position);for(let n=0;s.free&&s.at.z<-.1&&s.pitch<1.1&&n<24&&ankleOf(r,s,target).distanceTo(a1.set(v.x,level-dropHip,v.z))>span;n++)s.pitch=Math.max(0,s.pitch)+.05;
  ankleOf(r,s,target);const flat=Math.hypot(target.x-v.x,target.z-v.z),most=target.y+Math.sqrt(Math.max(.05,span*span-flat*flat))+dropHip;give=Math.max(give,Math.min(.12,(level-most)*s.bear));});
 hips.position.y-=give;for(const [name,share] of [['spine',.4],['chest',.35],['neck',.25]] as const)r.bone(name).position.y+=give*share;
 hips.rotation.set(LEAN+.27*down,.07*w.wave(1,.25)*up,-.022*w.wave(1,.02)*up);hips.quaternion.premultiply(round.setFromAxisAngle(UP,away));
 // Each palm presses down and outwards in one half of the time and comes back up on its back in the other; the trunk goes with it a little.
 const ph=(k:number)=>(m!.wipe+(k>0?.5:0))%1,press=(k:number)=>{const t=ph(k);return smooth(0,.06,t)*smooth(.52,.46,t);},work=(press(1)-press(-1))*up,breath=.006*Math.sin(f.t*1.5)*f.idle;
 b('spine').set(.02+.24*down+breath,-.05*w.wave(1,.25),.010*work);b('chest').set(.035+.30*down+.05*low-breath,-.05*w.wave(1,.25)-.030*work-.10*near,-.014*work);
 const drop=(1-f.open)*.30*(1-low)*up+.42*low;
 b('neck').set(.02+.16*down+drop*.45,0,0);b('head').set(.055+.10*down+drop*.55,early,0);
 // Trunk and shoulders may turn; the face does not. It stays level and stays on you.
 const twist=(b('spine').y+b('chest').y+w.wave(1,.25)*.07)*up,lean=(b('spine').x+b('chest').x+LEAN)*up;b('neck').y-=twist*.5;b('head').y-=twist*.5;b('neck').x-=lean*.5;b('head').x-=lean*.5;b('neck').z-=(b('spine').z+b('chest').z)*up;
 if(f.quarry&&!away)lookAt(f,f.quarry,f.open*up,[{name:'neck',share:.4},{name:'head',share:.6}],{yaw:1.1,pitch:.55});else if(!f.felt){b('neck').y+=f.lead*.4*up;b('head').y+=f.lead*.6*up;}
 r.solve();
 soles.forEach((s,i)=>{const d=i?1:-1;hold.setFromEuler(euler.set(s.pitch,d*turnOut,0)).premultiply(swing.setFromAxisAngle(UP,s.yaw));r.reach(i?'legL':'legR',ankleOf(r,s,target),pole.set(d*(.14+.5*down),.25*down,1).applyAxisAngle(UP,(away+s.yaw)/2),hold);});
 // Hands.
 body.setFromRotationMatrix(frameOf(r,'spine'));
 for(const [k,d] of SIDES){
  const t=ph(d),onto=t<.5?smooth(0,1,t/.5):1-smooth(0,1,(t-.56)/.40),over=smooth(.50,.60,t)*smooth(1,.92,t),[sx,sy]=stroke(onto);
  // Low on the stroke the cloth is already pushed forward by the knee; the hand goes with it.
  const swung=Math.max(0,Math.min(.8,m.angle[d>0?0:4]))*smooth(1.04,.95,sy)*up,rx=cloth(sy,2),rz=cloth(sy,3),a=d*sx/Math.sqrt((rx*rx+rz*rz)/2),inward=mix(.66,.34,onto);
  // The whole palm lies on the round of the belly on the way down. On the way back it only lifts off and tips on its edge: nobody sees yet what it looks like.
  a2.set(Math.sin(a)/rx,0,Math.cos(a)/rz).normalize();apronAt(d*sx,sy,v,.022+.030*over+.035*swung);along.set(-d*inward*a2.z,-Math.sqrt(1-inward*inward),d*inward*a2.x).addScaledVector(a2,.55*swung).normalize();
  palm.copy(a2).negate();if(over>0)palm.applyAxisAngle(along,d*over*.50);
  v.addScaledVector(along,-.062);r.at('spine',target,[v.x,v.y,v.z]);grip(d,palm,along,hold).premultiply(body);pole.set(d*.80,-.55,-.50).applyQuaternion(body);
  if(d<0&&near>0){// He offers the right hand. It is clean.
   /* To somebody who crouches he holds it lower, or only its black back would be seen. */target.lerp(a1.set(-.10,f.quarry?mix(1.05,1.20,smooth(1.05,1.5,f.quarry.y)):1.20,.375),near);palm.set(.06,1,.34);along.set(.16,-.30,1);swing.copy(grip(d,palm,along,round));hold.slerp(swing,near);pole.lerp(a1.set(-.55,-1,-.40),near);}
  if(down>0){r.at('head',a2,[d*.052,1.690,.156]);palm.set(-d*.30,0,-1).applyQuaternion(swing.setFromRotationMatrix(frameOf(r,'head')));along.set(-d*.26,1,-.06).applyQuaternion(swing);a2.addScaledVector(along,-.075).addScaledVector(palm,-.026);target.lerp(a2,down);swing.copy(grip(d,palm,along,round));hold.slerp(swing,down);pole.lerp(a1.set(d*.55,-1,-.15),down);}
  if(f.felt&&d===(f.quarry&&f.quarry.x<0?-1:1)){const out=smooth(0,.35,f.open);/* The hand nearer to the place goes out, the wiping stays with the other. */target.lerp(a1.set(d*.24,.95,.33),out);swing.copy(grip(d,palm.set(-d*.3,-1,.15),along.set(d*.10,-.10,1),round));hold.slerp(swing,out);}
  if(low){target.lerp(a1.set(d*.24,.84,.10),smooth(0,.5,f.since));grip(d,palm.set(-d,0,0),along.set(0,-1,.1),round);hold.slerp(round,smooth(0,.5,f.since));}
  r.reach('arm'+k,target,pole,hold);
  // The forearm takes half of what the hand turns, as two bones side by side do.
  const h=r.bone('hand'+k).quaternion;r.bone('bend'+k).quaternion.identity().slerp(r.bone('fore'+k).quaternion,.5);const axis=a3.copy(r.joint('hand'+k)).sub(r.joint('fore'+k)).normalize(),dot=h.x*axis.x+h.y*axis.y+h.z*axis.z;swing.set(axis.x*dot,axis.y*dot,axis.z*dot,h.w).normalize();r.bone('roll'+k).quaternion.identity().slerp(swing,.55);
  const flat=press(d)*up,offer=d<0?near:0;b('hand'+k+'-fingers').set(0,0,-d*mix(mix(.34,.16,Math.max(flat,down)),.02,offer));b('hand'+k+'-tips').set(0,0,-d*mix(mix(.46,.18,Math.max(flat,down)),.12,offer));b('hand'+k+'-thumb').set(0,0,-d*.10);
  // The canvas goes with the palm for as long as it is pressed.
  r.bone('drag'+k).position.add(v.set(d*.010,-.020,.002).multiplyScalar(press(d)*onto*up));
 }
 hang(f,m,down,fresh,away);
 if(f.arrive>0)f.presence=smooth(4,3.6,f.arrive);
}
const corner=new THREE.Vector3(),SPOTS=new Float64Array(24),FROM:[number,number,number]=[0,0,0];
/** Points down the front of each leg that push the apron; `SPOTS` holds where they are now, height and depth of up to twelve. */
const SHANKS=(['L','R'] as const).map(k=>[['thigh'+k,.70,.02],['thigh'+k,.58,.02],['shin'+k,.485,.02],['shin'+k,.36,0],['shin'+k,.22,-.01],['shin'+k,.12,0]] as [string,number,number][]);
/** How far a link of this length has to stand out from `ya,za` to pass the first `count` of them. */
const needed=(count:number,s:number,ya:number,za:number,length:number)=>{let a=0;for(let i=0;i<count;i+=2){const d=ya-SPOTS[i],g=SPOTS[i+1]-za,far=Math.max(.06,Math.sqrt(d*d+g*g));a=Math.max(a,(Math.atan2(g,Math.max(.03,d))+Math.asin(Math.min(.9,s/far)))*(1-smooth(length-.02,length+.07,far))*smooth(.02,.10,d));}return Math.min(1.25,a);};
/** The lower apron: pushed forward at once by thigh, knee and shin, coming back late under its own weight. When he is down it is drawn up over the knees to the face. */
function hang(f:Frame,m:Memory,down:number,fresh:boolean,away:number){
 const r=f.rig,falls=f.read==='stunned',/* The cloth goes up at an even pace and is at his face after .15 s, before he is frozen; it comes down behind his hands. */fold=falls?Math.min(1,-Math.log(Math.max(1e-6,1-f.stun))/3.9):smooth(.35,.95,down),held=falls?fold:smooth(.55,.97,down),clip=(x:number)=>Math.max(-1,Math.min(1,x));inverse.copy(frameOf(r,'hips')).invert();const joint=r.joint('hips');
 LAPS.forEach(([name,x],i)=>{
  // The thighs come up under it faster than it can fold: it is pushed off them at the waist for that moment.
  const hinge=r.bone(name).position,wasY=hinge.y,wasZ=hinge.z;if(falls){hinge.z+=.050*smooth(0,.2,down)*smooth(1,.6,down);}
  const top=r.joint(name),long=LAP_TOP-LAP_KNEE;let one=0,two=-.5;
  let count=0;const slack=x===0?.085:.108;
  for(let l=x<0?1:0;l<(x>0?1:2);l++)for(let k=0;k<6;k++){const [bone,y,z]=SHANKS[l][k];FROM[0]=r.joint(bone).x;FROM[1]=y;FROM[2]=z;r.at(bone,corner,FROM).applyMatrix4(inverse).add(joint);SPOTS[count++]=corner.y;SPOTS[count++]=corner.z;}
  
  /* A knee below the bend still pushes the whole sheet. */one=Math.max(needed(count,slack,top.y,top.z,long),.9*needed(count,slack,top.y,top.z,top.y-HEM));const ky=top.y-Math.cos(one)*long,kz=top.z+Math.sin(one)*long+.02;two=needed(count,slack,ky,kz,LAP_KNEE-HEM+.03);two=Math.min(Math.max(two,one*.25),one+.55);
  if(fold>0){
   // Drawn up, the canvas goes straight from the tie at the waist to his brow. It is longer than that and sags in front of the knees.
   const l1=long,l2=LAP_KNEE-HEM-.01;r.at('head',a2,[x*.45,x?1.722:1.745,x?.092:.124]).applyMatrix4(inverse).add(joint);let dy=a2.y-1.03,dz=a2.z-.185,far=Math.hypot(dy,dz);
   const ty=1.03+dy/far*.105,tz=.185+dz/far*.105;r.bone(name).position.y+=(ty-top.y)*fold;r.bone(name).position.z+=(tz-top.z)*fold;r.bone(name).position.x-=x*.16*fold;r.bone(name+'b').position.x-=x*.30*fold;r.bone(name+'b').scale.x=mix(1,.56,fold);
   dy=a2.y-ty;dz=a2.z-tz;far=Math.min(Math.hypot(dy,dz),(l1+l2)*.999);const line=Math.atan2(dz,-dy),sag=Math.acos(clip((l1*l1+far*far-l2*l2)/(2*l1*far)));let up2=Math.atan2(Math.sin(line)*far-Math.sin(line-sag)*l1,Math.cos(line)*far-Math.cos(line-sag)*l1);if(up2<0)up2+=TAU;
   one=mix(one,line-sag,fold);two=mix(two,up2,fold);
  }
  [one,two].forEach((goal,j)=>{const n=i*2+j,rate=mix(28,j?11:14,f.idle*(1-down)),soft=mix(1,j?.62:.72,f.idle*(1-down));
   if(fresh){m.angle[n]=goal;m.speed[n]=0;}else{const steps=Math.max(1,Math.ceil(f.dt*240)),h=f.dt/steps;for(let s=0;s<steps;s++){m.speed[n]+=((goal-m.angle[n])*rate*rate-2*soft*rate*m.speed[n])*h;m.angle[n]+=m.speed[n]*h;}if(m.angle[n]<goal-.03){m.angle[n]=Math.min(goal-.03,m.angle[n]+18*f.dt);m.speed[n]=Math.max(0,m.speed[n]);}}
   m.angle[n]=mix(m.angle[n],goal,held);m.speed[n]*=1-held;});
  // However it swings, the canvas stays above the floor and within a corridor's breadth.
  if(fold<1){const nod=LEAN+.34*down,low=LAP_KNEE-HEM;r.at(name,corner);/* The hinge has been moved since the last solving. */corner.z+=(hinge.z-wasZ)*Math.cos(nod)+(hinge.y-wasY)*Math.sin(nod);corner.y+=(hinge.y-wasY)*Math.cos(nod)-(hinge.z-wasZ)*Math.sin(nod);const room=(x?.500:.555)-corner.x*Math.sin(away)-corner.z*Math.cos(away);let a=m.angle[i*2]-nod,b=m.angle[i*2+1]-nod;
   // A link that hangs or stands too far out is taken back; one that has to pass through there on its way up or down does so at once.
   const within=(x:number,most:number,goal:number)=>x<=most||x>=Math.PI-most?x:goal<Math.PI/2?Math.max(most,x-45*f.dt):Math.min(Math.PI-most,x+30*f.dt);
   a=within(a,Math.asin(clip((room-.03)/long)),one-nod);b=within(b,Math.asin(clip((room-Math.sin(a)*long)/low)),two-nod);b=Math.max(b,Math.acos(clip((corner.y-Math.cos(a)*long-.03)/low)));m.angle[i*2]=a+nod;m.angle[i*2+1]=b+nod;
   // Snatched up, it passes the level faster than it could be held back: there the canvas bunches instead of standing out at full length.
   if(fold>0)r.bone(name+'b').position.y+=Math.min(.16,Math.max(0,Math.sin(a)*long+Math.sin(b)*low-room)/Math.max(.55,Math.sin(a)));}
  r.bone(name).rotation.x=-m.angle[i*2];r.bone(name+'b').rotation.set(-(m.angle[i*2+1]-m.angle[i*2]),0,-Math.sign(x)*.20*fold);
 });
 r.solve();
}

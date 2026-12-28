import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import {lookAt} from '../figure.ts';
import {bipedBones,bipedLimbs,carry} from '../biped.ts';
import {gait} from '../gait.ts';
import {DORO_DRY,HOLE,KURO,SUSU,dust} from '../palette.ts';
import type {Rig} from '../rig.ts';
import {handOver,mix,noise,smooth,type Layer,type Ring,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {head} from './_wrathHotel-head.ts';
import {workHand} from './_wrathHotel-hands.ts';

/** 釜焚き, the man who feeds the boiler. Nothing about him is wrong. He walks towards you, wiping his hands on his apron,
 * and he has been wiping them for a very long time. */
const SHIRT:Stuff={color:'#3a3934',rough:.92,weave:1,mottle:.45},SWEAT:Stuff={color:'#2b2a26',rough:.60,weave:1,mottle:.3},TROUSER:Stuff={color:'#2a2624',rough:.9,weave:1,mottle:.4},BOOT:Stuff={color:'#171412',rough:.45,mottle:.3},SOLE:Stuff={color:'#1b1816',rough:.85},ASH:Stuff={color:'#6b655c',rough:.97},
 CANVAS:Stuff={color:'#8f8878',rough:.94,weave:1,mottle:.4},BLACKENED:Stuff={color:'#3a3934',rough:.9,weave:.8,mottle:.3},WEBBING:Stuff={color:'#6a6454',rough:.92,weave:1,mottle:.45},SCORCH:Stuff={color:'#2a1c14',rough:.95},ARM:Stuff={color:'#a3978a',rough:.56,mottle:.35},COAL:Stuff={color:'#231e1b',rough:.74,mottle:.35},BRASS:Stuff={color:'#4a3c22',rough:.5,metal:.6};
const SIDES=[['L',1],['R',-1]] as const,TAU=Math.PI*2;
/** The trunk under the shirt: a heavy belly, a rounded back, shoulders that have carried coal. */
const TRUNK:readonly Ring[]=[{at:[0,.86,.004],rx:.196,rz:.146},{at:[0,.96,.010],rx:.208,rz:.158},{at:[0,1.08,.014],rx:.220,rz:.168},{at:[0,1.20,.004],rx:.229,rz:.163},{at:[0,1.31,-.010],rx:.238,rz:.157},{at:[0,1.395,-.022],rx:.232,rz:.143},{at:[0,1.455,-.026],rx:.188,rz:.120},{at:[0,1.500,-.018],rx:.122,rz:.098},{at:[0,1.535,-.004],rx:.086,rz:.086}];
/** The apron cloth: height, half its width along the cloth, and the half axes of the body it lies on. */
const CLOTH:readonly (readonly number[])[]=[[1.335,.148,.238,.158],[1.25,.160,.240,.166],[1.14,.196,.238,.183],[1.03,.228,.230,.187],[.94,.236,.234,.188],[.78,.240,.262,.190],[.56,.245,.296,.196],[.36,.252,.318,.204]];
const cloth=(y:number,c:number)=>{let i=0;while(i<CLOTH.length-2&&y<CLOTH[i+1][0])i++;const q=Math.max(0,Math.min(1,(y-CLOTH[i][0])/(CLOTH[i+1][0]-CLOTH[i][0])));return mix(CLOTH[i][c],CLOTH[i+1][c],q);};
/** Folds of heavy canvas: it hangs in pipes from the waist, is dragged towards the strap corners and the ties, and is smooth where the hands go. */
const drape=(s:number,y:number)=>{
 const low=smooth(.98,.52,y),pipes=.013*Math.sin(s*31+.8+1.6*noise(y*2.2,4))+.007*Math.sin(s*58+2.1+y*3)+.005*Math.sin(s*17-1);
 let h=low*pipes*(.5+.8*low)+.007*(noise(s*17+3,y*10,1)-.5)+.0045*(noise(s*41,y*23,8)-.5);
 for(const d of [1,-1]){const x=s*d;// Rays from the tie at the hip and from the corner of the bib.
  const hx=.232-x,hy=y-1.03,hr=Math.hypot(hx,hy),ha=Math.atan2(hy,hx);h+=.0065*Math.sin(ha*9+d)*smooth(.30,.05,hr)*smooth(.0,.03,hr);
  const bx=.135-x,by=1.325-y,br=Math.hypot(bx,by),ba=Math.atan2(bx,by);h+=.0055*Math.sin(ba*11+d*2)*smooth(.26,.06,br)*smooth(.0,.03,br);}
 return h;
};
const apronAt=(s:number,y:number,out:THREE.Vector3,off=0)=>{const rx=cloth(y,2)+off,rz=cloth(y,3)+off,a=s/Math.sqrt((rx*rx+rz*rz)/2);return out.set(rx*Math.sin(a),y,rz*Math.cos(a)+.006);};
/** Where a palm lies during a stroke, along the cloth from the middle and in height: down and outwards, 0…1. */
const stroke=(q:number):[number,number]=>[mix(.052,.158,q**1.25),mix(1.105,.895,q)];
/** The hands have drawn their road into the canvas: four fingers wide, darkest where the stroke ends. */
const road=(s:number,y:number)=>{const q=Math.max(0,Math.min(1,(1.12-y)/.24)),[x]=stroke(q),off=(Math.abs(s+.004)-x)/.052,ends=smooth(1.19,1.10,y)*smooth(.80,.885,y);return Math.max(0,1-off*off)*ends*(.62+.38*Math.abs(Math.sin(off*6.2+y*5)))*(.75+.5*noise(s*60,y*9,3));};
const burns=[[.118,.640,.013],[-.071,.728,.008],[-.150,.545,.017],[.030,1.215,.007],[.162,.455,.010]] as const;
const LAPS=[['apronL',.150],['apronC',0],['apronR',-.150]] as const,LAP_TOP=.930,LAP_KNEE=.625,HEM=.36;
/** The lower apron hangs from three hinges at the waist and bends once more at the knee. */
const lap=(p:THREE.Vector3,anchor:string):[string,number][]=>{
 const t=smooth(LAP_TOP+.05,LAP_TOP-.07,p.y),u=smooth(LAP_KNEE+.07,LAP_KNEE-.07,p.y),l=smooth(.015,.150,p.x),r=smooth(-.015,-.150,p.x),share=[l,1-l-r,r],a=share[0]>share[2]?0:2,out:[string,number][]=[[anchor,1-t]];
 for(const i of [1,a]){out.push([LAPS[i][0],t*(1-u)*share[i]],[LAPS[i][0]+'b',t*u*share[i]]);}return out;
};
const spine=handOver(['hips','spine','chest','neck'],[.99,1.20,1.515],.06);

export const wrathHotel:Design={
 heights:[1],
 build(s:Sculpt){
  bipedBones(s,{hips:.92,spine:1.03,chest:1.22,neck:1.49,head:1.585,neckZ:-.012,headZ:.022,shoulder:[.232,1.395,-.018],elbow:[.285,1.115,-.034],wrist:[.312,.850,.010],stance:.095,knee:.485,ankle:.085});
  for(const [name,x] of LAPS){s.bone(name,'hips',[x,LAP_TOP,.150]);s.bone(name+'b',name,[x*1.06,LAP_KNEE,.170]);}
  for(const [k,d] of SIDES){s.bone('roll'+k,'fore'+k,[d*.299,.98,-.011]);s.bone('drag'+k,'spine',[d*.105,1.0,.185]);}
  const p=new THREE.Vector3();
  // Shirt, pressed in where the straps cross it, sweated through between the shoulders.
  const strapped=(x:number,y:number,z:number)=>{if(z>0)return 0;let q=0;for(const d of [1,-1]){const at=mix(-.205,.125,smooth(1.02,1.45,y)*.5+.5*(y-1.02)/.43)*d;q=Math.max(q,1-smooth(.018,.040,Math.abs(x-at)));}return q;};
  s.loft(TRUNK,{around:40,steps:24,level:true,stuff:SHIRT,bind:p=>{const arm=smooth(.165,.250,Math.abs(p.x))*smooth(1.26,1.38,p.y)*.55,k=p.x>0?'armL':'armR',w=spine(p,0,0) as [string,number][];return [...w.map(([n,q])=>[n,q*(1-arm)] as const),[k,arm]];},
   push:(p,u)=>{const a=u*TAU,out=.0075*(noise(p.x*13,p.y*11,p.z*13+4)-.5)+.004*(noise(p.x*31,p.y*24,p.z*31)-.5),pull=.006*Math.sin((p.y-1.33)*46+Math.abs(p.x)*38)*smooth(.10,.20,Math.abs(p.x))*smooth(1.12,1.24,p.y)*smooth(1.42,1.34,p.y),sag=.006*Math.sin(p.y*58+Math.sin(a*3)*1.6)*smooth(1.14,1.02,p.y),d=out+pull+sag-.007*strapped(p.x,p.y,p.z),n=Math.hypot(p.x,p.z*1.3)||1;p.x+=p.x/n*d;p.z+=p.z/n*d;},
   blend:[[SWEAT,p=>p.z>0?0:.9*smooth(.12,.05,Math.abs(p.x+.01)+.05*noise(p.x*20,p.y*14))*smooth(1.08,1.22,p.y)],dust(p=>smooth(1.36,1.46,p.y)*smooth(.06,.14,Math.abs(p.x)),.55),[SUSU,p=>.6*smooth(1.0,.9,p.y)]]});
  // Collar band without a collar, its button long gone: the pit of the throat shows.
  s.loft([{at:[0,1.505,-.012],rx:.092,rz:.092},{at:[0,1.528,-.006],rx:.083,rz:.086},{at:[0,1.548,-.002],rx:.080,rz:.083},{at:[0,1.550,-.002],rx:.074,rz:.077},{at:[0,1.515,-.004],rx:.074,rz:.077}],{around:26,steps:6,level:true,stuff:SHIRT,bind:handOver(['chest','neck'],[1.55],.05),push:(p,u)=>{const f=Math.max(0,Math.cos(u*TAU))**6;p.y-=.040*f;p.z+=.006*f;},blend:[SUSU,p=>.6*smooth(1.535,1.552,p.y)]});
  s.limb([[0,1.47,-.012],[0,1.53,-.002],[0,1.585,.016],[0,1.635,.022]],[.078,.072,.069,.066],{around:22,steps:10,flat:1.02,stuff:ARM,occlusion:.7,bind:handOver(['chest','neck','head'],[1.50,1.59],.035),
   blend:[SUSU,(p,u)=>{const a=u*TAU;return Math.min(.92,.35+.5*noise(p.x*40,p.y*60,p.z*40)+.6*Math.max(0,Math.sin(p.y*210+Math.sin(a*2)))**6);}]});
  // Placket: a doubled strip with three buttons, two of them his own.
  s.strip([[.004,1.503,.084],[.003,1.45,.112],[.002,1.38,.134],[0,1.30,.152]],.032,{thick:.007,steps:8,stuff:SHIRT,bind:spine});
  for(const [y,z] of [[1.462,.112],[1.392,.135]] as const)s.ball([.003,y,z],[.0065,.0065,.003],{around:7,steps:4,stuff:{color:'#4b463d',rough:.5},bind:spine});
  // Trousers, broken over the boots, grey with ash from below.
  s.loft([{at:[0,1.0,.006],rx:.206,rz:.150},{at:[0,.90,.002],rx:.202,rz:.152},{at:[0,.80,0],rx:.186,rz:.140},{at:[0,.755,0],rx:.120,rz:.100}],{around:26,steps:7,level:true,ends:[false,true],stuff:TROUSER,bind:p=>{const t=.75*smooth(.93,.77,p.y)*smooth(.01,.09,Math.abs(p.x));return [['hips',1-t],[p.x>0?'thighL':'thighR',t]];}});
  for(const [k,d] of SIDES){
   s.loft([{at:[d*.096,.90,0],rx:.092,rz:.118},{at:[d*.099,.78,.004],rx:.096,rz:.116},{at:[d*.098,.62,.010],rx:.085,rz:.098},{at:[d*.097,.485,.012],rx:.077,rz:.087},{at:[d*.097,.34,-.004],rx:.076,rz:.086},{at:[d*.098,.20,-.012],rx:.074,rz:.083},{at:[d*.099,.135,-.006],rx:.080,rz:.094},{at:[d*.099,.105,.002],rx:.076,rz:.096},{at:[d*.099,.120,0],rx:.060,rz:.074}],{around:18,steps:20,level:true,stuff:TROUSER,bind:handOver(['hips','thigh'+k,'shin'+k,'foot'+k],[.875,.487,.105],.05),
    push:(p,u)=>{const a=u*TAU,x=p.x-d*.098,n=Math.hypot(x,p.z)||1,break_=.010*Math.sin(p.y*92+Math.cos(a+d)*2.2)*smooth(.30,.16,p.y)*smooth(.09,.13,p.y),knee=.006*Math.sin(p.y*70+Math.sin(a)*2)*smooth(.62,.52,p.y)*smooth(.36,.46,p.y),e=break_+knee+.008*(noise(p.x*18,p.y*9,p.z*18+d)-.5);p.x+=x/n*e;p.z+=p.z/n*e;},
    blend:[[DORO_DRY,p=>.55*smooth(.34,.12,p.y+.10*noise(p.x*18,p.z*18,d))],[KURO,(_p,_u,v)=>v>.985?1:0]]});
   // Boots: a flat last with a toe cap that has been kicked against iron, on a thick nailed sole.
   const last=(low:number,high:number,t:number,u:number,out:THREE.Vector3,grow:number,shape:readonly [number,number,number])=>{const a=u*TAU,[f,b,w]=shape,c=Math.cos(a),sn=Math.sin(a),z=(c>0?f:b)*Math.sign(c)*Math.abs(c)**.80,ball=1+.10*smooth(.02,.10,z)-.12*smooth(.02,-.05,z);out.set(d*.099+(w*ball+grow)*Math.sign(sn)*Math.abs(sn)**.72+d*.012*smooth(-.04,.12,z),mix(low,high,t),z+Math.sign(c)*grow*Math.abs(c));};
   const shapes=[[.026,.192,.080,.049],[.044,.194,.082,.050],[.060,.180,.081,.048],[.076,.130,.079,.044],[.094,.082,.076,.042],[.125,.056,.072,.045],[.175,.052,.070,.047]] as const;
   s.net({nu:22,nv:9,closed:true,flip:true,stuff:BOOT,bind:'foot'+k,at:(u,v,out)=>{const q=v*(shapes.length-1),i=Math.min(shapes.length-2,Math.floor(q)),t=q-i,A=shapes[i],B=shapes[i+1];last(A[0],B[0],t,u,out,.0012*Math.sin(u*31),[mix(A[1],B[1],t),mix(A[2],B[2],t),mix(A[3],B[3],t)]);out.y+=.010*smooth(.12,.19,out.z)*(1-v);},
    blend:[[ASH,(p,_u,v)=>.55*smooth(.5,.0,v)*noise(p.x*60,p.y*50,p.z*60)+.35*smooth(.15,.45,v)*smooth(.10,.15,p.z)*noise(p.x*80,3,p.z*80)],[{color:'#4a4038',rough:.8},p=>.8*smooth(.165,.188,p.z)*smooth(.3,.7,noise(p.x*70,p.y*70,2))]]});
   s.net({nu:22,nv:3,closed:true,flip:true,ends:[true,false],stuff:SOLE,bind:'foot'+k,at:(u,v,out)=>{last(.001,.029,v,u,out,.0045-.002*Math.abs(v-.5),[.192,.080,.049]);out.y+=.007*smooth(.13,.20,out.z);},blend:[ASH,p=>.5*noise(p.x*50,p.y*90,p.z*50)]});
   // Sleeve, rolled three times above the elbow, and the bare arm that comes out of it.
   const joint=handOver(['chest','arm'+k,'fore'+k],[1.415,1.113],.030),limbs=(q:THREE.Vector3,u:number,v:number)=>{const t=smooth(.120,.205,Math.abs(q.x)),w=joint(q,u,v) as [string,number][];return [['chest',(w[0][1])*1+(1-t)*w[1][1]],['arm'+k,w[1][1]*t],['fore'+k,w[2][1]]] as [string,number][];};
   s.loft([{at:[d*.130,1.428,-.022],rx:.062,rz:.090},{at:[d*.200,1.402,-.022],rx:.076,rz:.090},{at:[d*.243,1.340,-.020],rx:.073,rz:.084},{at:[d*.260,1.250,-.024],rx:.066,rz:.075},{at:[d*.272,1.185,-.028],rx:.064,rz:.071}],{around:20,steps:13,stuff:SHIRT,bind:limbs,
    push:(q,u,v)=>{const a=u*TAU,e=.0075*Math.sin(v*21+Math.sin(a+d)*2.4)*smooth(.10,.35,v)+.006*(noise(q.x*22,q.y*17,q.z*22+d)-.5);q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;},blend:[dust(q=>smooth(1.38,1.45,q.y),.6)]});
   s.loft([{at:[d*.268,1.205,-.027],rx:.063,rz:.070},{at:[d*.268,1.208,-.027],rx:.073,rz:.080},{at:[d*.271,1.190,-.028],rx:.077,rz:.083},{at:[d*.273,1.172,-.029],rx:.073,rz:.080},{at:[d*.275,1.158,-.030],rx:.075,rz:.081},{at:[d*.277,1.144,-.031],rx:.071,rz:.076},{at:[d*.277,1.142,-.031],rx:.058,rz:.062},{at:[d*.273,1.170,-.029],rx:.050,rz:.054}],{around:20,steps:16,stuff:SHIRT,bind:'arm'+k,push:(q,u)=>{const a=u*TAU;q.y+=.007*Math.sin(a*2+d)+.004*Math.sin(a*5);const e=.004*Math.sin(a*7+q.y*160);q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;},blend:[SUSU,(q,_u,v)=>Math.max(.45*noise(q.x*40,q.y*60,q.z*40),smooth(.86,.97,v))]});
   const skin:Layer[]=[[COAL,(q,u)=>{const t=smooth(1.02,.905,q.y+.060*(noise(q.x*38+d*4,q.y*30,q.z*38)-.5)+.012*Math.sin(u*TAU*2));return Math.max(t,.70*smooth(.48,.80,noise(q.x*42,q.y*24,q.z*42+d)),.55*smooth(1.11,1.14,q.y));}]];
   s.loft([{at:[d*.268,1.195,-.028],rx:.050,rz:.054},{at:[d*.279,1.140,-.033],rx:.049,rz:.052},{at:[d*.287,1.095,-.034],rx:.050,rz:.053},{at:[d*.293,1.045,-.026],rx:.051,rz:.054},{at:[d*.299,.980,-.012],rx:.044,rz:.048},{at:[d*.305,.915,0],rx:.033,rz:.040},{at:[d*.311,.860,.009],rx:.0255,rz:.034},{at:[d*.313,.835,.012],rx:.0235,rz:.032}],{around:16,steps:16,ends:[false,true],stuff:ARM,occlusion:.7,bind:handOver(['arm'+k,'fore'+k,'roll'+k,'hand'+k],[1.113,1.000,.868],.034),blend:skin,
    push:(q,u,v)=>{const a=u*TAU,e=.0035*Math.max(0,Math.cos(a*2+.8))*smooth(.75,.45,v)*smooth(.2,.4,v)+.0022*Math.max(0,Math.sin(a*4+d))*smooth(.55,.85,v);q.x+=d*Math.sin(a)*e;q.z+=Math.cos(a)*e;}});
   workHand(s,[d*.312,.845,.011],d,'hand'+k,d<0?1:.22);
  }
  // The apron. One piece of canvas, its edges turned in, a doubled hem, one patch, five holes that sparks have eaten.
  const spread=(u:number)=>Math.max(-1,Math.min(1,(u*2-1)/.955)),fall=(v:number)=>Math.max(0,Math.min(1,(v-.018)/.964)),turned=(u:number,v:number)=>Math.max(Math.abs(u*2-1)>.956?1:0,v<.017||v>.983?1:0),
   place=(u:number,v:number,out:THREE.Vector3)=>{const a=spread(u),t=fall(v),bite=.055*Math.max(0,1-((a-.74)/.17)**2)**.6+.010*noise(a*7+3,5)+.012*Math.sin(a*2+1),top=1.335-.022*(1-a*a)-.004*Math.sin(a*5),y=mix(top,HEM+bite,t),h=cloth(y,1)*(1-.006*noise(y*30,a>0?2:9)),sl=a*h,edge=turned(u,v),seam=.0035*Math.max(smooth(HEM+.062,HEM+.055,y-bite),smooth(top-.040,top-.034,y),smooth(.945,.965,Math.abs(a))),patch=.0030*smooth(.054,.050,Math.abs(sl+.112))*smooth(.066,.062,Math.abs(y-.700)),f=drape(sl,y)+seam+patch;apronAt(sl,y,out,f-edge*.010);return [sl,y,a] as const;},
   on=(f:(sl:number,y:number,a:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>f(...place(u,v,p));
  s.net({nu:46,nv:44,flip:false,stuff:CANVAS,occlusion:.8,at:(u,v,out)=>{place(u,v,out);},
   bind:q=>{if(q.y<1.0)return [...lap(q,'hips'),...SIDES.map(([k,d])=>['drag'+k,.8*Math.max(0,1-((q.x-d*.105)/.10)**2-((q.y-1.0)/.13)**2)*smooth(.90,.97,q.y)] as [string,number])];return [...(spine(q,0,0) as [string,number][]),...SIDES.map(([k,d])=>['drag'+k,.8*Math.max(0,1-((q.x-d*.105)/.10)**2-((q.y-1.0)/.13)**2)] as [string,number])];},
   shade:on((sl,y,a)=>(1-.28*smooth(.002,-.012,drape(sl,y)))*(1-.35*smooth(.0035,.001,Math.abs(y-HEM-.066)))*(1-.3*smooth(.004,.001,Math.abs(Math.abs(a)-.935)))),
   blend:[[ASH,on((sl,y)=>.35*smooth(.3,.7,noise(sl*8,y*5,6)))],[BLACKENED,on((sl,y)=>Math.max(.95*smooth(.60,.37,y+.13*noise(sl*16+4,y*7)),.40*smooth(.55,.80,noise(sl*9+1,y*8,2)),.35*smooth(1.27,1.34,y)))],[COAL,on((sl,y)=>.96*Math.min(1,road(sl,y)*1.15))],
    [SCORCH,on((sl,y)=>Math.max(...burns.map(([x,b,r])=>.9*smooth(r*1.9,r*.9,Math.hypot(sl-x,y-b)))))],[SUSU,on((sl,y,a)=>Math.max(...burns.map(([x,b,r])=>smooth(r*1.05,r*.6,Math.hypot(sl-x,y-b))),.9*smooth(.030,.004,y-HEM-.055*Math.max(0,1-((a-.74)/.17)**2)**.6)*smooth(.50,.62,a)))]]});
  // Straps over the shoulders, crossed on the back, sewn to the ties; the knot sits left of the spine, where his hand finds it.
  for(const d of [1,-1]){
   s.strip([[d*.128,1.315,.146],[d*.138,1.395,.128],[d*.140,1.470,.062],[d*.136,1.492,-.030],[d*.112,1.430,-.142],[d*.040,1.300,-.180],[-d*.075,1.150,-.172],[-d*.190,1.030,-.088]],.043,{across:[1,0,0],thick:.006,steps:26,ragged:.12,stuff:WEBBING,bind:(q,u,v)=>{const w=spine(q,u,v) as [string,number][],a=.3*smooth(1.40,1.47,q.y);return [...w.map(([n,x])=>[n==='neck'?'chest':n,x*(1-a)] as const),[q.x>0?'armL':'armR',a*.4],['chest',a*.6]];},blend:[SUSU,q=>.55*noise(q.x*30,q.y*30,q.z*30)]});
   s.ball([d*.129,1.318,.156],[.0085,.0085,.004],{around:9,steps:5,stuff:BRASS,bind:'chest'});
   s.strip([[d*.196,1.030,.092],[d*.222,1.028,.030],[d*.216,1.026,-.050],[d*.140,1.022,-.134],[d*.030,1.018,-.166]],.040,{across:[0,1,0],thick:.006,steps:12,ragged:.15,stuff:WEBBING,bind:spine,blend:[SUSU,q=>.5*noise(q.x*30,q.y*30,q.z*30)]});}
  s.ball([.028,1.018,-.172],[.026,.021,.015],{around:10,steps:7,turn:[0,0,.4],stuff:WEBBING,bind:'spine',push:q=>{q.z-=.006*Math.sin(q.x*160+q.y*120);}});
  s.strip([[.020,1.012,-.180],[.006,.945,-.188],[-.006,.870,-.180],[.004,.795,-.166]],.034,{thick:.005,ragged:.3,curl:.1,stuff:WEBBING,bind:'hips'});s.strip([[.040,1.010,-.180],[.062,.955,-.184],[.066,.890,-.176]],.034,{thick:.005,ragged:.3,curl:-.1,stuff:WEBBING,bind:'hips'});
  head(s,[0,1.678,.020],'head');
 },
 joints(r){bipedLimbs(r);},
 feet:[{x:-.10,z:.0,phase:0},{x:.10,z:.0,phase:.5}],
 walk:gait(.52,.338,.66,.03,{plant:.46,roll:.3}),
 pose,
};

type Memory={wipe:number;t:number;angle:number[];speed:number[]};
const memory=new WeakMap<Rig,Memory>();
const v=new THREE.Vector3(),pole=new THREE.Vector3(),target=new THREE.Vector3(),hold=new THREE.Quaternion(),body=new THREE.Quaternion(),round=new THREE.Quaternion(),swing=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),inverse=new THREE.Matrix4(),grid=new THREE.Matrix4(),rest=new THREE.Matrix4(),a1=new THREE.Vector3(),a2=new THREE.Vector3(),a3=new THREE.Vector3(),palm=new THREE.Vector3(),fingers=new THREE.Vector3(),along=new THREE.Vector3();
/** Turns a hand so that its palm faces one way and its fingers point another, seen from the trunk. */
const grip=(side:number,facing:THREE.Vector3,point:THREE.Vector3,out:THREE.Quaternion)=>{
 a2.copy(point).normalize();a1.copy(facing).addScaledVector(a2,-facing.dot(a2)).normalize();a3.crossVectors(a1,a2);grid.makeBasis(a1,a2,a3);
 a1.set(-side,0,0);a2.set(0,-1,0);a3.crossVectors(a1,a2);rest.makeBasis(a1,a2,a3).transpose();return out.setFromRotationMatrix(grid.multiply(rest));
};
const frameOf=(r:Rig,name:string)=>r.frames[r.names.indexOf(name)];
function pose(f:Frame){
 const {rig:r,stride:w}=f,b=(n:string)=>r.bone(n).rotation;let m=memory.get(r);
 if(!m||f.dt===0||f.t<m.t||f.t-m.t>.3){m={wipe:m?.wipe??f.own,t:f.t,angle:[0,0,0,0,0,0],speed:[0,0,0,0,0,0]};memory.set(r,m);}m.t=f.t;const fresh=f.dt===0;
 // Down on his heels, the face in the apron: struck, or asleep. Everything else is the walk.
 const down=Math.max(f.stun,smooth(0,1,f.sleep)),up=1-down,low=f.read==='giveup'?1:0,near=smooth(0,1,f.near)*up;m.wipe=(m.wipe+f.dt*.55*f.idle*up)%1;
 // He has his back to you until 1.5 s before he comes, then turns on the spot: head, shoulders, feet one after the other.
 const q=1-Math.min(1,f.arrive/1.5),away=f.arrive>0?Math.PI*(1-smooth(.10,.86,q)):0,early=f.arrive>0?-.75*smooth(.02,.20,q)*smooth(.90,.55,q):0;
 carry(f,{low:.035,bob:.006,sway:.016,twist:.07,lean:.03});
 const hips=r.bone('hips'),turnOut=.10+.32*down;hips.position.y=mix(hips.position.y,.395,down);hips.position.z=mix(hips.position.z,-.090,down);hips.rotation.x+=.34*down;hips.quaternion.premultiply(round.setFromAxisAngle(UP,away));
 // Each palm presses down and outwards in one half of the time and comes back up on its back in the other; the trunk goes with it a little.
 const ph=(k:number)=>(m!.wipe+(k>0?.5:0))%1,press=(k:number)=>{const t=ph(k);return smooth(0,.06,t)*smooth(.52,.46,t);},work=(press(1)-press(-1))*up,breath=.006*Math.sin(f.t*1.5)*f.idle;
 b('spine').set(.02+.30*down+breath,-.05*w.wave(1,.25),.010*work);b('chest').set(.035+.42*down+.05*low-breath,-.05*w.wave(1,.25)-.030*work-.10*near,-.014*work);
 const drop=(1-f.open)*.30*(1-low)*up+.42*low;
 b('neck').set(.02+.34*down+drop*.45,.03*w.wave(1,.25)*0,0);b('head').set(.055+.46*down+drop*.55,early,0);
 // Trunk and shoulders may turn; the face does not. It stays level and stays on you.
 const twist=(b('spine').y+b('chest').y+w.wave(1,.25)*.07)*up,lean=(b('spine').x+b('chest').x+.03)*up;b('neck').y-=twist*.5;b('head').y-=twist*.5;b('neck').x-=lean*.5;b('head').x-=lean*.5;b('neck').z-=(b('spine').z+b('chest').z)*up;
 if(f.quarry&&!away)lookAt(f,f.quarry,f.open*up,[{name:'neck',share:.4},{name:'head',share:.6}],{yaw:1.1,pitch:.35});else if(!f.felt){b('neck').y+=f.lead*.4*up;b('head').y+=f.lead*.6*up;}
 r.solve();
 // Feet: on their footfalls, or drawn together under him when he goes down, or stepping round in the turn.
 w.feet.forEach((foot,i)=>{
  const k=i?'L':'R',d=i?1:-1,step=(from:number,to:number)=>smooth(from,to,q),first=d>0?step(.10,.32):step(.30,.52),then=d>0?step(.50,.72):step(.70,.92),yaw=f.arrive>0?Math.PI*(1-(d>0?.5*first+.5*then:.72*first+.28*then)):0,lift=f.arrive>0?.030*(Math.sin(Math.PI*first)+Math.sin(Math.PI*then)):0;
  const pitch=mix(foot.pitch,.62,down),back=pitch>0?.12:-.045,x=mix(foot.x,d*.115,down),z=mix(foot.z,-.03+.02*d,down),y=mix(foot.y,0,down)+lift,ankle=r.joint('footL').y;
  target.set(x,y+ankle*Math.cos(pitch)+back*Math.sin(pitch),z+back-back*Math.cos(pitch)+ankle*Math.sin(pitch)).applyAxisAngle(UP,yaw);
  hold.setFromEuler(euler.set(pitch,d*turnOut,0)).premultiply(swing.setFromAxisAngle(UP,yaw));r.reach('leg'+k,target,pole.set(d*(.14+.5*down),.25*down,1).applyAxisAngle(UP,(away+yaw)/2),hold);
 });
 // Hands.
 body.setFromRotationMatrix(frameOf(r,'spine'));
 for(const [k,d] of SIDES){
  const t=ph(d),onto=t<.5?smooth(0,1,t/.5):1-smooth(0,1,(t-.56)/.40),over=smooth(.50,.60,t)*smooth(1,.92,t),[sx,sy]=stroke(onto),lift=.012+.020*Math.sin(Math.PI*Math.min(1,Math.max(0,(t-.48)/.14)))+.012*over;
  apronAt(d*sx,sy,v,lift+.016);along.set(-d*(.50-.25*onto),-.86,.10).normalize();
  // Palm on the cloth on the way down, the back of the hand on the way up.
  palm.set(-d*.15,-.10,-1);if(over>0)palm.applyAxisAngle(along,d*over*2.35);
  v.addScaledVector(along,-.062);r.at('spine',target,[v.x,v.y,v.z]);grip(d,palm,along,hold).premultiply(body);pole.set(d,-.28,-.42).applyQuaternion(body);
  if(d<0&&near>0){// He offers the right hand. It is clean.
   target.lerp(a1.set(-.10,1.20,.405),near);palm.set(.10,1,.12);along.set(.18,.10,1);swing.copy(grip(d,palm,along,round));hold.slerp(swing,near);pole.lerp(a1.set(-1,-.7,-.4),near);}
  if(down>0){r.at('head',a2,[d*.052,1.652,.150]);palm.set(-d*.25,.1,-1).applyQuaternion(swing.setFromRotationMatrix(frameOf(r,'head')));along.set(-d*.22,1,.10).applyQuaternion(swing);a2.addScaledVector(along,-.10).addScaledVector(palm,-.03);const up2=along.clone();target.lerp(a2,down);swing.copy(grip(d,palm,up2,round));hold.slerp(swing,down);pole.lerp(a1.set(d*.9,-.8,.1),down);}
  if(f.felt&&d>0){/* The hand nearer to the place goes out, the wiping stays with the other. */target.lerp(a1.set(.30,.95,.40),f.open);}
  if(low){target.lerp(a1.set(d*.24,.84,.10),smooth(0,.5,f.since));grip(d,palm.set(-d,0,0),along.set(0,-1,.1),round);hold.slerp(round,smooth(0,.5,f.since));}
  r.reach('arm'+k,target,pole,hold);
  // The forearm takes half of what the hand turns, as two bones side by side do.
  const h=r.bone('hand'+k).quaternion,axis=a3.copy(r.joint('hand'+k)).sub(r.joint('fore'+k)).normalize(),dot=h.x*axis.x+h.y*axis.y+h.z*axis.z;swing.set(axis.x*dot,axis.y*dot,axis.z*dot,h.w).normalize();r.bone('roll'+k).quaternion.identity().slerp(swing,.55);
  const flat=press(d)*up,offer=d<0?near:0;b('hand'+k+'-fingers').set(0,0,-d*mix(mix(.42,.10,flat),-.10,Math.max(offer,0))-d*.25*down*0);b('hand'+k+'-tips').set(0,0,-d*mix(mix(.55,.16,flat),.02,offer));b('hand'+k+'-thumb').set(0,0,-d*.10);
  // The canvas goes with the palm for as long as it is pressed.
  r.bone('drag'+k).position.add(v.set(d*.010,-.020,.002).multiplyScalar(press(d)*onto*up));
 }
 hang(f,m,down,fresh);
 if(f.arrive>0)f.presence=smooth(4,3.6,f.arrive);
}
const euler=new THREE.Euler(),corner=new THREE.Vector3();
/** The lower apron: pushed forward at once by thigh, knee and shin, coming back late under its own weight. When he is down it is drawn up over the knees to the face. */
function hang(f:Frame,m:Memory,down:number,fresh:boolean){
 const r=f.rig;inverse.copy(frameOf(r,'hips')).invert();const joint=r.joint('hips');
 LAPS.forEach(([name,x],i)=>{
  const top=r.joint(name),long=LAP_TOP-LAP_KNEE;let one=0,two=-.5;
  const legs=x===0?['L','R']:[x>0?'L':'R'],spots:number[][]=[];
  for(const k of legs){const slack=x===0?.055:.092;for(const [bone,y,z] of [['thigh'+k,.70,.02],['thigh'+k,.58,.02],['shin'+k,.485,.02],['shin'+k,.36,0],['shin'+k,.22,-.01],['shin'+k,.12,0]] as const){r.at(bone,corner,[r.joint(bone).x,y,z]).applyMatrix4(inverse).add(joint);spots.push([corner.y,corner.z,slack]);}}
  const need=(ya:number,za:number,length:number)=>{let a=0;for(const [y,z,s] of spots){const d=ya-y,g=z-za,far=Math.hypot(d,g);if(d<.02||far>length+.03||far<.05)continue;a=Math.max(a,Math.atan2(g,d)+Math.asin(Math.min(.9,s/far)));}return a;};
  one=need(top.y,top.z,long);const ky=top.y-Math.cos(one)*long,kz=top.z+Math.sin(one)*long+.02;two=need(ky,kz,LAP_KNEE-HEM+.03);two=Math.max(two,one*.25);
  one=mix(one,1.72,down);two=mix(two,3.05,down);
  [one,two].forEach((goal,j)=>{const n=i*2+j,rate=mix(19,j?11:14,f.idle*(1-down)),soft=mix(1,j?.62:.72,f.idle*(1-down));
   if(fresh){m.angle[n]=goal;m.speed[n]=0;}else{const steps=Math.max(1,Math.ceil(f.dt*240)),h=f.dt/steps;for(let s=0;s<steps;s++){m.speed[n]+=((goal-m.angle[n])*rate*rate-2*soft*rate*m.speed[n])*h;m.angle[n]+=m.speed[n]*h;}if(down>.5)m.angle[n]=goal;else if(m.angle[n]<goal-.03){m.angle[n]=goal-.03;m.speed[n]=Math.max(0,m.speed[n]);}}});
  r.bone(name).rotation.x=-m.angle[i*2];r.bone(name+'b').rotation.x=-(m.angle[i*2+1]-m.angle[i*2]);
 });
 r.solve();
}

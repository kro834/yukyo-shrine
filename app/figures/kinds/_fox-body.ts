import * as THREE from 'three';
import {HADA,KURO,TSUME,hem} from '../palette.ts';
import {hang,mix,noise,pleat,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** The stagehand under the mask: hood with a cloth front, wrapped jacket, bound leggings, split-toed shoes. Everything is the
 * same black cotton, so one part is told from the next by how rough it is and by where it is pulled tight. */
const TIGHT:Stuff={...KURO,rough:.80},TAPE:Stuff={...KURO,color:'#26211f',rough:.66},BELT:Stuff={...KURO,rough:.70},VEIL:Stuff={color:'#1d1917',rough:.98,weave:1,cavity:.8,mottle:.15},SOLE:Stuff={color:'#57504a',rough:.92,weave:.4,mottle:.5},DUST:Stuff={color:'#3a332c',rough:.97,weave:.6};
type Table=readonly (readonly number[])[];
/** Straight interpolation in a table whose first column runs up or down. */
const row=(t:Table,x:number,k:number)=>{const s=Math.sign(t[1][0]-t[0][0]);let i=0;while(i<t.length-2&&(x-t[i+1][0])*s>0)i++;const q=Math.max(0,Math.min(1,(x-t[i][0])/(t[i+1][0]-t[i][0])));return mix(t[i][k],t[i+1][k],q);};
const L=(p:THREE.Vector3)=>p.x>0?'L':'R';
/** How much the cloth at a shoulder goes with a raised arm. */
const lift=(p:THREE.Vector3)=>.62*smooth(.095,.175,Math.abs(p.x))*smooth(1.29,1.38,p.y);
const trunk:Bind=p=>{const a=smooth(.98,1.09,p.y),b=smooth(1.13,1.25,p.y),l=lift(p);return [['hips',1-a],['spine',a*(1-b)],['chest',a*b*(1-l)],['arm'+L(p),a*b*l]];};

// ---- hood and the cloth where a face belongs
/** Height, half width, half depth, middle, how deep the folds are. */
const HOOD:Table=[[1.787,.002,.003,-.014,0],[1.783,.030,.040,-.012,0],[1.772,.053,.071,-.009,0],[1.750,.0735,.0985,-.006,.02],[1.718,.0840,.1140,-.004,.03],[1.680,.0885,.1200,-.002,.03],[1.640,.0885,.1210,-.002,.03],[1.600,.0850,.1180,-.004,.05],[1.565,.0790,.1080,-.006,.08],[1.538,.0690,.0880,-.008,.13],[1.514,.0600,.0690,-.008,.17],[1.500,.0610,.0690,-.008,.17],[1.486,.0720,.0760,-.007,.14],[1.468,.0960,.0880,-.006,.11],[1.448,.1230,.1000,-.006,.09],[1.428,.1450,.1090,-.007,.07],[1.412,.1575,.1140,-.008,.06]];
export const OVAL={y:1.66,z:.0885,w:.058,h:.085} as const;
export function hood(s:Sculpt){
 const seam=(x:number,w=.006)=>Math.exp(-((x/w)**2)),bind:Bind=p=>{const h=smooth(1.515,1.560,p.y),n=smooth(1.462,1.512,p.y),l=lift(p)*.9;return [['head',h],['neck',n*(1-h)],['chest',(1-n)*(1-l)],['arm'+L(p),(1-n)*l]];};
 s.net({nu:38,nv:HOOD.length+5,closed:true,stuff:KURO,bind,at:(u,v,out)=>{
  const a=u*Math.PI*2,si=Math.sin(a),co=Math.cos(a),n=HOOD.length-1,q=v*n,i=Math.min(n-1,Math.floor(q)),k=q-i,get=(c:number)=>mix(HOOD[i][c],HOOD[i+1][c],k);let y=get(0);
  const deep=get(4),f=pleat(a,v*2,{depth:1,count:y>1.5?11:9,seed:3.4,twist:.5}),r=1-deep*f;
  // Cloth sags over the cord at the nape, and one side is pulled lower than the other.
  const bag=.013*smooth(-.35,-.95,co)*smooth(1.535,1.575,y)*smooth(1.66,1.59,y);
  let x=get(1)*Math.sign(si)*Math.abs(si)**.94*r,z=get(3)+get(2)*Math.sign(co)*Math.abs(co)**.90*r-bag;
  z+=.0035*seam(x)*(co>0?smooth(1.75,1.765,y):-smooth(1.55,1.60,y));if(y>1.77)y+=.0025*seam(x,.008);
  // The front is stretched flat round the opening: nothing under it is shaped like a face.
  const o=Math.hypot(x/(OVAL.w+.012),(y-OVAL.y)/(OVAL.h+.012));if(co>0)z=mix(z,Math.min(z,OVAL.z-.004),smooth(1.12,.98,o));
  if(v>.999){y+=.012*noise(a*2.2+4,1.5)-.010-.026*smooth(.75,.97,co)-.022*smooth(-.6,-.95,co);z+=.012*co;}
  out.set(x,y+.004*x/.15*smooth(1.5,1.45,y),z);},
  shade:(p,u,v)=>(1-.34*pleat(u*Math.PI*2,v*2,{depth:1,count:11,seed:3.4,twist:.5})*smooth(1.60,1.52,p.y))*(1-.25*seam(p.x,.004)*smooth(1.70,1.76,p.y)),blend:[DUST,p=>.35*smooth(1.735,1.785,p.y)*noise(p.x*40,p.z*40)]});
 // The veil: flat, a hand's breadth of nothing, with the one seam that joins its two halves.
 s.net({nu:11,nv:15,flip:true,stuff:VEIL,bind:'head',occlusion:.2,at:(u,v,out)=>{const a=u*2-1,b=v*2-1,x=a*Math.sqrt(1-b*b/2)*(OVAL.w+.002),y=b*Math.sqrt(1-a*a/2)*(OVAL.h+.002);out.set(x,OVAL.y+y,OVAL.z-.0035+.0022*seam(x-.0035-.0025*Math.sin(y*30),.0050));},
  shade:p=>1-.45*seam(p.x-.0085-.0025*Math.sin((p.y-OVAL.y)*30),.0035)});
 // Rolled edge of the opening.
 s.net({nu:5,nv:30,closed:true,flip:true,stuff:{...KURO,rough:.86},bind:'head',occlusion:.7,at:(u,v,out)=>{const a=v*Math.PI*2,b=u*Math.PI*2,r=.0050+.0014*noise(Math.sin(a)*3+5,Math.cos(a)*3),w=OVAL.w+.0025+r*Math.cos(b),h=OVAL.h+.0025+r*Math.cos(b);out.set(Math.sin(a)*w,OVAL.y+Math.cos(a)*h,OVAL.z+.0005+r*Math.sin(b));}});
 // Loose cloth that covers the nape and the knot.
 s.net({nu:9,nv:9,stuff:KURO,bind:(_p,_u,v)=>[['head',1-smooth(.05,.4,v)],['flap',smooth(.05,.4,v)]],at:(u,v,out)=>{const a=(u-.5)*2,wide=mix(.066,.078,v)*(1+.06*noise(v*4,a)),bend=a*mix(1.02,.85,v),y=1.628-.235*v-(v>.95?.018*noise(a*4+2,7):0);out.set(Math.sin(bend)*wide,y,-.112+.050*(1-Math.cos(bend))-.028*smooth(0,.35,v)-.010*v+.006*Math.sin(a*8+v*3)*v);}});
 // The cord the mask hangs on goes round brow and nape, so that the mask can slide along it to where it is wanted.
 s.net({nu:4,nv:30,closed:true,stuff:{...KURO,rough:.6},bind:'head',at:(u,v,out)=>{const a=v*Math.PI*2,b=u*Math.PI*2,si=Math.sin(a),co=Math.cos(a),y=1.732+.026*co,rx=row(HOOD,y,1)+.0010+.0022*Math.cos(b),rz=row(HOOD,y,2)+.0010+.0022*Math.cos(b);out.set(si*rx,y+.0022*Math.sin(b),row(HOOD,y,3)+co*rz);}});
}

// ---- jacket
const TORSO:Table=[[1.030,.1130,.0930],[1.058,.1225,.1000],[1.092,.1250,.1025],[1.160,.1345,.1080],[1.240,.1530,.1130],[1.310,.1660,.1130],[1.370,.1700,.1060],[1.405,.1650,.0980],[1.432,.1420,.0880],[1.458,.1020,.0760],[1.482,.0640,.0600]];
const torso=(a:number,y:number,off:number,out:THREE.Vector3)=>{const si=Math.sin(a),co=Math.cos(a),low=smooth(1.27,1.07,y),r=1-.085*low*pleat(a+(1.06-y)*1.6,0,{depth:1,count:8,seed:2.2})-.022*(1-low)*noise(a*2.4+y*9,y*17,3);
 return out.set(row(TORSO,y,1)*Math.sign(si)*Math.abs(si)**.92*r+off*si,y,row(TORSO,y,2)*Math.sign(co)*Math.abs(co)**.88*r+off*co);};
const HEMS=[.10,1.10,2.15,-3.05,-2.05,-1.00] as const,hemName=(i:number)=>'hem'+i;
const skirt:Bind=hang('hips',HEMS.map((_,i)=>[hemName(i)]),HEMS,[.965],.075);
const SKIRT:Table=[[1.050,.1130,.0940],[1.010,.1310,.1080],[.955,.1450,.1170],[.880,.1560,.1240],[.800,.1650,.1300],[.700,.1700,.1300]];
export function jacketBones(s:Sculpt,d:number){
 HEMS.forEach((a,i)=>s.bone(hemName(i),'hips',[Math.sin(a)*.135,1.00,Math.cos(a)*.110]));
 s.bone('sash0','hips',[d*.118,1.035,.030]);s.bone('sash1','sash0',[d*.150,.880,.034]);s.bone('sash2','sash1',[d*.164,.710,.030]);s.bone('flap','head',[0,1.600,-.128]);
}
export const HEM_TIPS=HEMS.map(a=>[Math.sin(a)*.170,.700,Math.cos(a)*.130] as Vec),hemNames=HEMS.map((_,i)=>hemName(i));
export function jacket(s:Sculpt,d:number){
 const v3=new THREE.Vector3();
 s.net({nu:36,nv:13,closed:true,flip:true,stuff:KURO,bind:trunk,at:(u,v,out)=>{torso(u*Math.PI*2,mix(1.030,1.482,v),0,out);},shade:(p,u)=>1-.42*smooth(1.27,1.07,p.y)*pleat(u*Math.PI*2+(1.06-p.y)*1.6,0,{depth:1,count:8,seed:2.2}),
  blend:[DUST,(p,u)=>.30*smooth(1.36,1.45,p.y)*noise(p.x*30,p.z*30)*(1-.6*Math.abs(Math.cos(u*6.283)))]});
 // Collar bands, his left over his right as the living wear it; doubled cloth with a real edge.
 for(const k of [-1,1])s.net({nu:4,nv:16,stuff:{...KURO,rough:.84},bind:trunk,flip:k<0,at:(u,v,out)=>{const a=k*mix(.98,-.42,smooth(-.1,1.05,v)),y=mix(1.468,1.050,v),w=[-1,-.92,.0,.92,1][Math.round(u*4)],high=(u===0||u===1?.0005:.0085)+(k>0?.004:0);torso(a+k*w*.155*mix(.9,1,v),y+w*.010,high,out);}});
 // Skirt: one length of cloth laid round the hips and over itself in front. Its lower corner hangs.
 const from=.50,sweep=-(Math.PI*2+.95),fold={depth:1,count:6,seed:4.1,twist:.18};
 s.net({nu:50,nv:10,flip:true,stuff:KURO,bind:skirt,at:(u,v,out)=>{const a=from+sweep*u,inner=v>.93,t=Math.min(1,v/.9),over=.013*smooth(.80,.90,u)-.006*smooth(.10,.0,u);let y=mix(1.050,.700,t);const f=pleat(a,t,fold),r=1-(.05+.13*t)*smooth(0,.12,t)*f;y+=(noise(a*1.7+3,2)-.5)*.022*t-.022*t*smooth(.90,1,u);
   const w=row(SKIRT,y,1)*r+over-(inner?.012:0),z=row(SKIRT,y,2)*r+over-(inner?.012:0);out.set(Math.sin(a)*w,inner?y+.020:y,Math.cos(a)*z);},
  shade:(p,u,v)=>(1-.45*pleat(from+sweep*u,v,fold)*smooth(1.05,.95,p.y))*(v>.95?.6:1),blend:hem(KURO,{top:.0,tide:0})});
 // Nobody looks up into him: cloth is drawn across the opening.
 s.net({nu:18,nv:2,closed:true,flip:true,stuff:{...KURO,cavity:.35},bind:skirt,at:(u,v,out)=>{const a=u*Math.PI*2,k=1-v*.98;out.set(Math.sin(a)*.150*k,.790+.05*v,Math.cos(a)*.115*k);}});
 // The belt is a cloth wound twice and twisted; its end hangs from the knot.
 s.net({nu:34,nv:5,closed:true,flip:true,stuff:BELT,bind:'hips',at:(u,v,out)=>{const a=u*Math.PI*2,b=(v-.5)*Math.PI*.98,wrap=.004*Math.cos((v*5+u*3)*Math.PI),y=1.045+.021*Math.sin(b)+.007*Math.sin(a+d*.8);out.set(Math.sin(a)*(.1165+.0095*Math.cos(b)+wrap*.6),y,Math.cos(a)*(.0965+.0095*Math.cos(b)+wrap*.6));},shade:(_p,u,v)=>.72+.28*Math.cos((v*5+u*3)*Math.PI)});
 s.ball([d*.124,1.040,.030],[.017,.024,.022],{around:9,steps:6,stuff:BELT,bind:'hips',turn:[.3,0,d*.5],push:p=>{const n=noise(p.x*150,p.y*150,p.z*150);p.x+=(n-.5)*.012;p.y+=(n-.5)*.010;}});
 s.net({nu:6,nv:4,closed:true,flip:d<0,stuff:BELT,bind:'sash0',at:(u,v,out)=>{const a=v*Math.PI*1.1-.2,b=u*Math.PI*2;out.set(d*(.130+.030*Math.sin(a)+.004*Math.cos(b)),1.040+.034*Math.cos(a),.018+.016*Math.sin(b)-.014*v);}});
 const sash:Bind=(_p,_u,v)=>{const a=smooth(.22,.42,v),b=smooth(.56,.76,v);return [['sash0',1-a],['sash1',a*(1-b)],['sash2',b]];};
 for(const face of [1,-1])s.net({nu:5,nv:15,stuff:BELT,bind:sash,flip:(face>0)===(d>0),at:(u,v,out)=>{const c=(u-.5)*2,w=.035*mix(.42,1,smooth(0,.30,v))*(1+.07*Math.sin(v*9)),curl=.008*c*c+.005*Math.sin(c*5+v*4)*(1-v*.4);out.set(d*(mix(.128,.168,Math.sin(v*1.45))-curl+face*(Math.abs(c)>.9?.0004:.0024)),1.030-.50*v+(v>.99?.012*noise(c*3,4.4)-.006:0),.031+c*w+.004*Math.sin(v*6));},
  shade:(_p,u,v)=>.80+.20*Math.cos(u*9+v*5)});
}

// ---- arms
const ARM:readonly Vec[]=[[.070,1.418,-.004],[.120,1.412,-.004],[.158,1.392,-.002],[.176,1.335,0],[.182,1.240,-.003],[.186,1.150,-.007],[.187,1.100,-.009],[.188,1.040,-.004],[.190,.950,.008],[.190,.862,.019]],THICK=[.050,.056,.0555,.0500,.0455,.0430,.0440,.0410,.0350,.0310];
export function sleeve(s:Sculpt,k:'L'|'R',rolled:boolean){
 const d=k==='L'?1:-1,m=([x,y,z]:Vec):Vec=>[d*x,y,z],bind:Bind=p=>{const y=p.y,x=Math.abs(p.x),a=Math.max(smooth(1.435,1.365,y)*smooth(.095,.165,x),smooth(1.36,1.31,y)),b=smooth(1.145,1.055,y),c=smooth(.875,.850,y);return [['chest',1-a],['arm'+k,a*(1-b)],['fore'+k,a*b*(1-c)],['hand'+k,a*b*c]];};
 const end=rolled?7:ARM.length,skinned=(p:THREE.Vector3,v:number)=>smooth(1.34,1.26,p.y)*(1+.9*Math.exp(-(((p.y-1.10)/.055)**2))+1.1*smooth(.93,.875,p.y))*(v<1?1:0);
 // A sleeve this narrow creases across the arm: at the elbow, and where it is pushed up above the wrist.
 s.loft(ARM.slice(0,end).map((at,i)=>({at:m(at),rx:THICK[i],rz:THICK[i]*(i<3?1.10:1.02)})),{around:13,steps:rolled?17:25,ends:[false,true],stuff:KURO,bind,push:(p,u,v)=>{const a=u*Math.PI*2,n=noise(Math.sin(a)*1.6+d*4,p.y*46+Math.cos(a)*1.4,Math.cos(a)*1.3+8)-.52,r=n*.0155*skinned(p,v),ax=d*row([[1.4,.17],[1.1,.187],[.86,.19]],p.y,1);p.x+=Math.sign(p.x-ax)*Math.min(1,Math.abs(p.x-ax)/.03)*r;p.z+=Math.max(-1,Math.min(1,p.z/.03))*r;},
  shade:(p,u,v)=>{const a=u*Math.PI*2;return 1-.55*smooth(.55,.25,noise(Math.sin(a)*1.6+d*4,p.y*46+Math.cos(a)*1.4,Math.cos(a)*1.3+8))*Math.min(1,skinned(p,v));}});
 if(!rolled)return;
 s.net({nu:7,nv:14,closed:true,stuff:{...KURO,rough:.86},bind:p=>[['arm'+k,smooth(1.07,1.13,p.y)],['fore'+k,smooth(1.13,1.07,p.y)]],at:(u,v,out)=>{const a=v*Math.PI*2,b=u*Math.PI*2,r=.0125+.004*noise(Math.sin(a)*2+3,Math.cos(a)*2),R=.041+r*Math.cos(b);out.set(d*.187+Math.sin(a)*R,1.092+.020*Math.sin(b)+.006*Math.cos(a),-.008+Math.cos(a)*R);}});
 s.limb([m([.187,1.10,-.009]),m([.188,1.02,-.003]),m([.190,.94,.009]),m([.190,.862,.019])],[.0330,.0345,.0265,.0205],{around:10,steps:9,stuff:HADA,ends:[true,false],bind});
}
/** A long hand in a cloth guard: only the fingers are bare. The fore and middle finger move as one pair, the ring and little finger
 * as the other, because the window he looks through is made between them. Bones: `handL-u` and its tip, `handL-w` and its tip, the thumb. */
export function handBones(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,x=d*.190,h='hand'+k;s.bone(h+'-u',h,[x,.757,.037]);s.bone(h+'-ut',h+'-u',[x,.710,.040]);s.bone(h+'-w',h,[x,.760,-.001]);s.bone(h+'-wt',h+'-w',[x,.716,-.004]);s.bone(h+'-t',h,[x-d*.004,.812,.046]);
}
const FINGERS=[{z:.0480,long:.096,wide:.0079,out:.0045},{z:.0275,long:.107,wide:.0083,out:.0012},{z:.0075,long:.100,wide:.0078,out:-.0022},{z:-.0110,long:.079,wide:.0067,out:-.0062}] as const;
export function hand(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,x=d*.190,h='hand'+k,skin:Stuff={...HADA,rough:.58},near=(p:THREE.Vector3,w:number)=>{const t=smooth(.772,.752,p.y),q=smooth(.012,.024,p.z);return [[h,1-t],[h+'-u',t*q],[h+'-w',t*(1-q)*w]] as [string,number][];};
 s.loft([{at:[x,.872,.019],rx:.0215,rz:.0245},{at:[x,.850,.020],rx:.0205,rz:.0260},{at:[x-d*.001,.822,.021],rx:.0215,rz:.0340},{at:[x-d*.001,.790,.020],rx:.0180,rz:.0400},{at:[x,.762,.019],rx:.0140,rz:.0405},{at:[x+d*.001,.750,.019],rx:.0085,rz:.0370}],{around:12,steps:8,level:true,ends:[false,true],stuff:{...KURO,rough:.86},bind:p=>near(p,1),
  // The guard ends in a point over the knuckles, held by a loop; tendons lift it.
  push:(p,_u,v)=>{const back=(p.x-x)*d>0?1:0;if(v>.7)p.y+=(1-back)*.012-.006*back*Math.cos((p.z-.018)*60);p.x+=back*d*.0016*Math.cos((p.z-.048)*305)*smooth(.35,.8,v);}});
 FINGERS.forEach((f,i)=>{const pair=i<2?'-u':'-w',top=.768-[.001,-.003,-.001,.005][i],curl=[.16,.12,.16,.24][i],pts:Vec[]=[0,.24,.46,.60,.80,.93,1].map(t=>[x-d*(.002+f.long*curl*t*t*1.35),top-f.long*t*(1-.10*t*curl),f.z+f.out*t*2.2+Math.sin(t*3+i)*.0012]);
  // Knuckles are wider than the bones between them.
  const r=[1.04,.90,1.05,.86,.90,.74,.40].map(q=>q*f.wide);s.limb(pts,r,{around:7,steps:11,flat:.94,stuff:skin,bind:p=>{const t=smooth(pts[2][1]+.007,pts[2][1]-.007,p.y);return [[h+pair,1-t],[h+pair+'t',t]];},
   shade:(_p,_u,v)=>1-.22*Math.max(Math.exp(-(((v-.46)/.035)**2)),Math.exp(-(((v-.79)/.03)**2))),blend:[{...skin,color:'#51483f'},(p,_u,v)=>.55*smooth(.62,1,v)+.35*smooth(.10,0,v)+.2*noise(p.x*90,p.y*90,p.z*90)]});
  const a=pts[4],b=pts[6];s.net({nu:4,nv:3,exact:true,stuff:TSUME,bind:h+pair+'t',flip:d>0,at:(u,v,out)=>{const c=(u-.5)*2,w=f.wide*mix(.66,.50,v),e=v*1.22;out.set(mix(a[0],b[0],e)+d*(f.wide*mix(.80,.36,v)*Math.sqrt(1-.55*c*c)+.0006),mix(a[1],b[1],e)-.0015*(1-c*c)*v,mix(a[2],b[2],e)+c*w);}});});
 const th:Vec[]=[[x-d*.003,.834,.038],[x-d*.008,.806,.056],[x-d*.013,.782,.067],[x-d*.017,.757,.073],[x-d*.020,.740,.076]];
 s.limb(th,[.0135,.0110,.0098,.0090,.0048],{around:7,steps:8,stuff:skin,bind:p=>{const t=smooth(.036,.054,p.z);return [[h,1-t],[h+'-t',t]];},blend:[{...KURO,rough:.86},(_p,_u,v)=>smooth(.42,.34,v)]});
}

// ---- legs
const HIP=.062,LEG:Table=[[.905,.0555,.0600,0],[.840,.0530,.0580,0],[.700,.0475,.0515,.002],[.560,.0425,.0450,.004],[.480,.0415,.0435,.010],[.435,.0405,.0410,.008],[.400,.0400,.0420,-.004],[.330,.0405,.0455,-.013],[.250,.0355,.0400,-.010],[.170,.0300,.0325,-.004],[.105,.0280,.0300,0],[.060,.0300,.0330,.002]];
const leg=(d:number,y:number,a:number,off:number,out:THREE.Vector3)=>{const n=(noise(Math.sin(a)*1.5+d*3,y*34,Math.cos(a)*1.5)-.5)*.010*(.5+Math.exp(-(((y-.47)/.07)**2))*1.2)*smooth(.36,.42,y);return out.set(d*HIP+Math.sin(a)*(row(LEG,y,1)+off+n),y,row(LEG,y,3)+Math.cos(a)*(row(LEG,y,2)+off+n));};
export function toeBones(s:Sculpt){for(const [k,d] of [['L',1],['R',-1]] as const)s.bone('toe'+k,'foot'+k,[d*HIP,.014,.120]);}
export function legs(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const bind:Bind=p=>{const a=smooth(.505,.425,p.y),b=smooth(.095,.060,p.y);return [['thigh'+k,1-a],['shin'+k,a*(1-b)],['foot'+k,b]];},soil=(p:THREE.Vector3)=>.55*smooth(.17,.05,p.y)*(.4+.9*noise(p.x*50,p.y*30,p.z*50));
  s.net({nu:12,nv:19,closed:true,stuff:TIGHT,bind,at:(u,v,out)=>{leg(d,mix(.905,.060,v),u*Math.PI*2,0,out);},blend:[DUST,soil]});
  // Two tapes cross on shin and calf and are tied off under the knee.
  for(const turn of [1,-1])s.net({nu:3,nv:24,stuff:TAPE,bind,flip:turn<0,at:(u,v,out)=>{const c=[-1,-.82,.82,1][Math.round(u*3)],a=turn*(.35+v*5.6*Math.PI/1.6)+(d>0?0:.5),y=mix(.092,.408,v)+c*.0125;leg(d,y,a-turn*c*.10,Math.abs(c)>.9?-.001:.0032+(turn>0?.0018:0),out);},blend:[DUST,p=>soil(p)*.8]});
  s.net({nu:14,nv:3,closed:true,stuff:TAPE,bind,at:(u,v,out)=>{const a=u*Math.PI*2;leg(d,.424-.024*v+.004*Math.sin(a*2),a,v===0||v===1?-.001:.0052,out);}});
  // Split-toed shoe: heel, arch, ball, and the two lobes.
  const F:Table=[[-.057,.0130,.052,.028],[-.049,.0245,.072,.0],[-.028,.0300,.096,0],[.004,.0310,.094,0],[.036,.0325,.070,0],[.070,.0375,.053,0],[.100,.0425,.042,0],[.122,.0440,.036,0]],foot:Bind=p=>{const t=smooth(.106,.134,p.z);return [['foot'+k,1-t],['toe'+k,t]];},sole:[Stuff,(p:THREE.Vector3)=>number]=[SOLE,p=>smooth(.0135,.0095,p.y)],ink=(z:number)=>smooth(-.06,.12,z);
  s.net({nu:13,nv:10,closed:true,ends:[true,true],stuff:TIGHT,bind:foot,at:(u,v,out)=>{const a=u*Math.PI*2,z=mix(-.057,.122,v),w=row(F,z,1),t=row(F,z,2),b=row(F,z,3),si=Math.sin(a),co=Math.cos(a);out.set(d*(HIP+.004*ink(z))+Math.sign(si)*Math.abs(si)**.8*w*(co<0?1:.92),Math.max(.0025,mix(b,t,.5+.5*Math.sign(co)*Math.abs(co)**.75)),z);},blend:[[DUST,soil],sole]});
  for(const [x,w,long] of [[-.0245,.0170,.060],[.0165,.0245,.047]])s.net({nu:9,nv:5,closed:true,ends:[true,true],stuff:TIGHT,bind:'toe'+k,at:(u,v,out)=>{const a=u*Math.PI*2,si=Math.sin(a),co=Math.cos(a),r=[1.02,1.04,1,.86,.62,.25][Math.round(v*5)]??1,z=.114+long*[0,.3,.55,.78,.94,1][Math.round(v*5)];out.set(d*(HIP+.004+x-(x>0?.006*v*v:0))+si*w*r,Math.max(.0025,.0165+co*.0185*mix(1,.62,v)*Math.max(.4,r)),z-(x>0?Math.max(0,si*d)*.016*v:0));},blend:[[DUST,soil],sole]});
 }
}

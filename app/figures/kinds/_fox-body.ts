import * as THREE from 'three';
import {HADA,KURO,TSUME} from '../palette.ts';
import {hang,mix,noise,pleat,smooth,type Bind,type Folds,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** The stagehand under the mask: hood with a cloth front, wrapped jacket, bound leggings, split-toed shoes. All of it is the
 * same black cotton, so a part is told from the next by where it is pulled tight, by how rough it is, and by age: the crests of
 * old folds have faded, the valleys never saw the light. */
const /** Seen along one's own torch, black cotton is lit by its sheen alone; this much of it is lost between the fibres. */COTTON:Stuff={...KURO,cavity:.62},TIGHT:Stuff={...KURO,rough:.80},TAPE:Stuff={...KURO,rough:.72,cavity:.80},BELT:Stuff={...KURO,rough:.70,cavity:.80},CORD:Stuff={...KURO,rough:.6},GUARD:Stuff={...KURO,rough:.86,cavity:.80},
 /** Cloth, not a hole: thick threads run down it, but it gives back less than the hood round it, or his face would be a grey lid. */VEIL:Stuff={color:'#1d1917',rough:.98,weave:1,grain:.44,cavity:.42,mottle:.15},SOLE:Stuff={color:'#57504a',rough:.92,weave:.4,mottle:.5},FADED:Stuff={color:'#3b3430',rough:.97,weave:1,mottle:.3},SKIN:Stuff={...HADA,rough:.58};
type Table=readonly (readonly number[])[];
/** Straight interpolation in a table whose first column runs up or down. */
const row=(t:Table,x:number,k:number)=>{const s=Math.sign(t[1][0]-t[0][0]);let i=0;while(i<t.length-2&&(x-t[i+1][0])*s>0)i++;const q=Math.max(0,Math.min(1,(x-t[i][0])/(t[i+1][0]-t[i][0])));return mix(t[i][k],t[i+1][k],q);};
/** Large plain cloth gives up more of its net on phones than faces and fingers do. */
const few=(s:Sculpt,n:number)=>s.detail<1?Math.round(n*.84):n;
const L=(p:THREE.Vector3)=>p.x>0?'L':'R',bell=(x:number,w:number)=>Math.exp(-((x/w)**2)),TAU=Math.PI*2;
/** Paints folds: what lies in a valley is dark, what stands out has gone grey. The dye has kept in
 * the broad faces (`dye`), so that belt, bands and seams stand out from them and a torch does not turn him into canvas. */
const aged=(valley:(p:THREE.Vector3,u:number,v:number)=>number,fade=.6,dye=.64):{shade:Layer[1];blend:Layer}=>({shade:(p,u,v)=>dye*(1-.76*valley(p,u,v)),blend:[FADED,(p,u,v)=>fade*(1-valley(p,u,v))**5*(.15+.95*noise(p.x*19+3,p.y*13,p.z*19))]});
/** How much the cloth at a shoulder goes with a raised arm. */
const lift=(p:THREE.Vector3)=>.62*smooth(.095,.175,Math.abs(p.x))*smooth(1.27,1.36,p.y);
const trunk:Bind=p=>{const a=smooth(.98,1.09,p.y),b=smooth(1.13,1.25,p.y),l=lift(p);return [['hips',1-a],['spine',a*(1-b)],['chest',a*b*(1-l)],['arm'+L(p),a*b*l]];};

// ---- jacket
const TORSO:Table=[[1.030,.1130,.0930],[1.058,.1200,.0990],[1.092,.1215,.1010],[1.160,.1270,.1040],[1.240,.1400,.1080],[1.310,.1520,.1080],[1.365,.1570,.1030],[1.400,.1500,.0960],[1.430,.1290,.0870],[1.458,.0930,.0750],[1.482,.0630,.0600]];
/** Folds rise from the belt and run out over the ribs; two long ones are pulled from the shoulder across to the hip. */
const RISE:Folds={depth:1,count:9,seed:2.2,sharp:.55},drag=(a:number,y:number)=>smooth(.055,0,Math.abs(Math.atan2(Math.sin(a-.95+(1.40-y)*5.2),Math.cos(a-.95+(1.40-y)*5.2)))*.16)*smooth(1.06,1.16,y)*smooth(1.42,1.36,y)+smooth(.05,0,Math.abs(Math.atan2(Math.sin(a+2.3-(1.38-y)*4.4),Math.cos(a+2.3-(1.38-y)*4.4)))*.16)*smooth(1.08,1.2,y)*smooth(1.42,1.36,y);
const gathered=(a:number,y:number)=>Math.max(smooth(1.30,1.06,y)*pleat(a+(1.06-y)*1.9,0,RISE),.75*drag(a,y));
const torso=(a:number,y:number,off:number,out:THREE.Vector3)=>{const si=Math.sin(a),co=Math.cos(a),r=1-.165*gathered(a,y)-.020*noise(si*2.4+y*9,y*17,co*2.4+3);
 return out.set(row(TORSO,y,1)*Math.sign(si)*Math.abs(si)**.92*r+off*si,y,row(TORSO,y,2)*Math.sign(co)*Math.abs(co)**.88*r+off*co);};
/** Lower edge of the hood's cape by bearing: a tongue in front, a longer one behind, short over the shoulders. */
const cape=(a:number)=>1.392-.060*smooth(.62,1,Math.cos(a))-.062*smooth(.45,1,-Math.cos(a))+.012*(noise(Math.sin(a)*2.2+4,1.5,Math.cos(a)*2.2)-.5);
const HEMS=[.10,1.10,2.15,-3.05,-2.05,-1.00] as const,hemName=(i:number)=>'hem'+i;
const skirt:Bind=hang('hips',HEMS.map((_,i)=>[hemName(i)]),HEMS,[.965],.075);
const SKIRT:Table=[[1.050,.1140,.0950],[1.010,.1310,.1090],[.955,.1410,.1160],[.880,.1475,.1205],[.800,.1520,.1240],[.700,.1560,.1260]];
export function jacketBones(s:Sculpt,d:number){
 HEMS.forEach((a,i)=>s.bone(hemName(i),'hips',[Math.sin(a)*.135,1.00,Math.cos(a)*.110]));
 s.bone('sash0','hips',[d*.118,1.035,.030]);s.bone('sash1','sash0',[d*.150,.880,.034]);s.bone('sash2','sash1',[d*.164,.710,.030]);s.bone('flap','head',[0,1.600,-.128]);
}
export const HEM_TIPS=HEMS.map(a=>[Math.sin(a)*.161,.700,Math.cos(a)*.127] as Vec),hemNames=HEMS.map((_,i)=>hemName(i));
export function jacket(s:Sculpt,d:number){
 const body=aged((p,u)=>gathered(u*TAU,p.y));
 // Under the edge of the cape and beside the collar no light gets in.
 const under=(p:THREE.Vector3,u:number)=>{const gap=cape(u*TAU)-p.y;return 1-.8*(gap>-.01?smooth(.065,0,gap):1);};
 s.net({nu:few(s,42),nv:few(s,9),closed:true,flip:true,stuff:COTTON,bind:trunk,at:(u,v,out)=>{const a=u*TAU,y=mix(1.030,1.455,v);/* Under the cape it draws in, or it would show through the bottom of the folds. */torso(a,y,-.016*smooth(0,.035,y-cape(a)),out);},shade:(p,u,v)=>body.shade(p,u,v)*under(p,u),blend:body.blend});
 // Collar: his left over his right as the living wear it, so that the right band dives under the left one.
 for(const k of [-1,1])s.net({nu:5,nv:k>0?13:7,stuff:GUARD,bind:trunk,flip:k<0,at:(u,v,out)=>{const t=k>0?v:v*.60,a=k*mix(1.02,-.52,smooth(-.12,1.04,t)),y=mix(1.440,1.046,t),i=Math.round(u*5),w=[-1.12,-1,-.9,.9,1,1.12][i],high=[-.002,.0045,.0080,.0080,.0045,-.002][i]+(k>0?.0035:0)-.014*smooth(1.372,1.400,y);torso(a+k*w*.150*mix(.85,1.05,t),y+w*.011,high,out);},
  shade:(_p,u,v)=>(1-.5*bell(Math.abs(u-.5)-.5,.12))*(k<0?1-.6*smooth(.6,1,v):1)*mix(.6,1,smooth(0,.22,v)),blend:[FADED,(p,u)=>.55*bell(Math.abs(u-.5)-.32,.10)*noise(p.x*40,p.y*22,p.z*40)]});
 // Skirt: one length of cloth laid round the hips and over itself in front. Its lower corner hangs.
 const from=.62,sweep=-(TAU+1.05),fold:Folds={depth:1,count:6,seed:4.1,twist:.20,sharp:.5},deep=(a:number,t:number)=>pleat(a,t,fold)*smooth(0,.10,t),tailor=aged((_p,u,v)=>deep(from+sweep*u,Math.min(1,v/.9)),.7);
 s.net({nu:few(s,45),nv:few(s,8),flip:true,stuff:COTTON,bind:skirt,at:(u,v,out)=>{const a=from+sweep*u,inner=v>.95,t=Math.min(1,v/.9),over=.014*smooth(.84,.93,u)-.006*smooth(.10,0,u),r=1-(.07+.17*t)*deep(a,t),y=mix(1.050,.705,t)+(noise(a*1.7+3,2)-.5)*.026*t-.040*t*t*smooth(.86,1,u)+.022*t*smooth(.7,1,Math.cos(a-1.7));
   const w=row(SKIRT,y,1)*r+over-(inner?.011:0),z=row(SKIRT,y,2)*r+over-(inner?.011:0);out.set(Math.sin(a)*w,inner?y+.018:y,Math.cos(a)*z);},
  shade:(p,u,v)=>tailor.shade(p,u,v)*(v>.95?.45:1)*mix(.42,1,smooth(0,.20,v))*(1-.5*bell(u-.835,.018)),blend:[tailor.blend,[FADED,(p,u,v)=>.6*Math.max(bell(v-.9,.05),bell(u-1,.02))*noise(p.x*45,p.z*45)]]});
 // Nobody looks up into him: cloth is drawn across the opening.
 s.net({nu:14,nv:2,closed:true,flip:true,stuff:{...KURO,cavity:.35},bind:skirt,at:(u,v,out)=>{const a=u*TAU,k=1-v*.98;out.set(Math.sin(a)*.138*k,.800+.05*v,Math.cos(a)*.108*k);}});
 // The belt is a cloth wound twice and twisted; its end hangs from the knot.
 const twist=(u:number,v:number)=>.5+.5*Math.cos((v*4+u*9)*Math.PI);
 s.net({nu:few(s,22),nv:5,closed:true,flip:true,stuff:BELT,bind:'hips',at:(u,v,out)=>{const a=u*TAU,b=(v-.5)*Math.PI,y=1.046+.0245*Math.sin(b)+.008*Math.sin(a+d*.8),r=.0125*Math.cos(b)+.0050*twist(u,v);out.set(Math.sin(a)*(.1165+r),y,Math.cos(a)*(.0970+r));},shade:(_p,u,v)=>.45+.55*twist(u,v)});
 s.ball([d*.127,1.040,.032],[.019,.026,.025],{around:7,steps:5,stuff:BELT,bind:'hips',turn:[.3,0,d*.5],push:p=>{const n=noise(p.x*150,p.y*150,p.z*150);p.x+=(n-.5)*.014;p.y+=(n-.5)*.012;},shade:p=>.55+.6*noise(p.x*150,p.y*150,p.z*150)});
 const sash:Bind=(_p,_u,v)=>{const a=smooth(.22,.42,v),b=smooth(.56,.76,v);return [['sash0',1-a],['sash1',a*(1-b)],['sash2',b]];},roll=(c:number,v:number)=>Math.sin(c*4.6+v*3.2)*(1-v*.45);
 for(const face of [1,-1])s.net({nu:4,nv:9,stuff:BELT,bind:sash,flip:(face>0)===(d>0),at:(u,v,out)=>{const c=(u-.5)*2,w=.035*mix(.45,1,smooth(0,.30,v))*(1+.07*Math.sin(v*9)),curl=.007*c*c+.0065*roll(c,v);out.set(d*(mix(.130,.168,Math.sin(v*1.45))-curl+face*(Math.abs(c)>.9?.0004:.0024)),1.030-.50*v+(v>.99?.012*noise(c*3,4.4)-.006:0),.031+c*w+.004*Math.sin(v*6));},
  shade:(_p,u,v)=>.70+.30*roll((u-.5)*2,v),blend:[FADED,(p,u,v)=>.5*Math.max(bell(Math.abs(u-.5)-.5,.08),smooth(.9,1,v))*noise(p.y*60,p.z*60)]});
}

// ---- hood and the cloth where a face belongs
/** Height, half width, half depth, middle, how deep the folds are; from the crown to the cord that ties it at the neck. */
const HOOD:Table=[[1.788,.002,.003,-.016,0],[1.783,.030,.041,-.014,0],[1.770,.052,.068,-.011,.0],[1.748,.0715,.0940,-.007,.02],[1.716,.0830,.1120,-.004,.03],[1.680,.0880,.1200,-.002,.03],[1.640,.0880,.1210,-.002,.04],[1.600,.0850,.1180,-.004,.08],[1.565,.0800,.1090,-.006,.13],[1.538,.0720,.0900,-.008,.19],[1.516,.0640,.0730,-.008,.24],[1.506,.0615,.0700,-.008,.24],[1.494,.0690,.0750,-.007,.22],[1.474,.0890,.0860,-.006,.19]],CAPE=5;
export const OVAL={y:1.66,z:.0885,w:.058,h:.085} as const;
/** The cloth in the opening is stretched round the head like the rest: flat to whoever stands before him, no lid from the side. */
const front=(x:number,y:number)=>OVAL.z+.0085-4.2*x*x-1.5*Math.max(0,y-OVAL.y)**2;
/** No opening cut by hand is an ellipse: it is drawn in towards the jaw and hangs a little to one side. */
const slack=(a:number)=>1+.020*Math.sin(a*2+.7)+.014*Math.sin(a*3+2.1),jaw=(y:number)=>1-.15*smooth(.45,-1,(y-OVAL.y)/OVAL.h);
export function hood(s:Sculpt){
 const bind:Bind=p=>{const h=smooth(1.518,1.560,p.y),n=smooth(1.455,1.505,p.y),l=lift(p)*.9;return [['head',h],['neck',n*(1-h)],['chest',(1-n)*(1-l)],['arm'+L(p),(1-n)*l]];};
 const NECK:Folds={depth:1,count:8,seed:3.4,sharp:.55},n=HOOD.length-1,all=n+CAPE,valley=(a:number,v:number)=>pleat(a,0,NECK)*(v*all<=n?row(HOOD.map((r,i)=>[i,r[4]]),v*all,1)*4.2:mix(.8,.35,(v*all-n)/CAPE)),worn=aged((_p,u,v)=>valley(u*TAU,v),.65,.72);
 s.net({nu:few(s,34),nv:few(s,all),closed:true,stuff:{...COTTON,cavity:.76},bind,at:(u,v,out)=>{
  const a=u*TAU,si=Math.sin(a),co=Math.cos(a),q=v*all;
  if(q>n){const t=Math.min(1,(q-n)/(CAPE-1)),tuck=q>all-.5,y=mix(1.474,cape(a),t);/* It lies over the head of the sleeve, so it has to stand off farther there. */torso(a,y,.0135+(s.detail<1?-.004:.0030)*smooth(.55,.9,Math.abs(si))*smooth(.2,.6,t)-.017*pleat(a,0,NECK)*mix(1,.6,t)-(tuck?.009:0),out);const g=HOOD[n],k=smooth(.55,0,t),r=1-g[4]*pleat(a,0,NECK);out.x=mix(out.x,si*g[1]*r,k);out.z=mix(out.z,g[3]+co*g[2]*r,k);if(tuck)out.y+=.006;return;}
  const i=Math.min(n-1,Math.floor(q)),k=q-i,get=(c:number)=>mix(HOOD[i][c],HOOD[i+1][c],k);let y=get(0);const r=1-get(4)*pleat(a,0,NECK);
  // Cloth sags over the cord at the nape; the crown is two pieces sewn into a ridge.
  const bag=.015*smooth(-.35,-.95,co)*smooth(1.535,1.575,y)*smooth(1.66,1.59,y);let x=get(1)*Math.sign(si)*Math.abs(si)**.94*r,z=get(3)+get(2)*Math.sign(co)*Math.abs(co)**.90*r-bag;
  if(co<0)z-=.0045*bell(x,.007)*smooth(1.55,1.60,y);if(y>1.74)y+=(.0085*bell(x,.016)-.004*bell(Math.abs(x)-.03,.014))*smooth(1.74,1.775,y);
  // The front is stretched flat round the opening: nothing under it is shaped like a face.
  const o=Math.hypot(x/(OVAL.w+.012)/jaw(y),(y-OVAL.y)/(OVAL.h+.012));if(co>0)z=mix(z,Math.min(z,front(x,y)-mix(.004,.012,smooth(.97,.86,o))),smooth(1.12,.98,o));out.set(x,y,z);},
  shade:(p,u,v)=>worn.shade(p,u,v)*(v*all>all-.5?.4:1)*(1-.45*bell(Math.abs(p.x)-.0085,.0045)*(p.z<0?smooth(1.55,1.6,p.y):smooth(1.75,1.765,p.y))),
  blend:[worn.blend,[FADED,(p,u,v)=>Math.max(.55*smooth(1.725,1.785,p.y)*noise(p.x*30,p.z*30),.6*bell(v*all-all+1,.6)*noise(u*40,3))]]});
 // Neck cord, wound twice, with its ends tucked in at the side.
 s.net({nu:5,nv:few(s,18),closed:true,stuff:CORD,bind:'neck',at:(u,v,out)=>{const a=v*TAU,b=u*TAU,r=.0052*(1+.25*Math.cos(2*b+v*TAU)),w=.0590;out.set(Math.sin(a)*(w+r*Math.cos(b)),1.508+.0062*Math.sin(b)*1.35+.005*Math.cos(a),-.008+Math.cos(a)*(.0685+r*Math.cos(b)));},shade:(_p,u)=>.6+.4*Math.abs(Math.cos(u*TAU))});
 // The veil: flat, a hand's breadth of nothing, with the one seam that joins its two halves.
 s.net({nu:8,nv:9,flip:true,stuff:VEIL,bind:'head',occlusion:.2,at:(u,v,out)=>{const a=u*2-1,b=v*2-1,x=a*Math.sqrt(1-b*b/2),y=b*Math.sqrt(1-a*a/2),k=slack(Math.atan2(x,y)),Y=OVAL.y+y*(OVAL.h*k+.002),X=x*(OVAL.w*k+.002)*jaw(Y);out.set(X,Y,front(X,Y)-.0035);},shade:(_p,u,v)=>.80-.25*smooth(.55,1,Math.hypot(u*2-1,v*2-1))});
 s.net({nu:3,nv:9,stuff:{...VEIL,rough:.9},bind:'head',occlusion:.2,at:(u,v,out)=>{const y=OVAL.y+mix(.0835,-.0835,v),c=Math.round(u*3),x=.0035+.0022*Math.sin((y-OVAL.y)*30)+[-.0042,-.0012,.0012,.0030][c];out.set(x,y,front(x,y)-.0035+[.0002,.0022,.0018,-.0002][c]);},shade:(_p,u)=>u<.2||u>.9?.5:1.15});
 // Rolled edge of the opening.
 s.net({nu:4,nv:few(s,28),closed:true,flip:true,stuff:GUARD,bind:'head',occlusion:.7,at:(u,v,out)=>{const a=v*TAU,b=u*TAU,r=.0034+.0026*noise(Math.sin(a)*3+5,Math.cos(a)*3),k=slack(a),w=OVAL.w*k+.0025+r*Math.cos(b),h=OVAL.h*k+.0025+r*Math.cos(b);const y=OVAL.y+Math.cos(a)*h,x=Math.sin(a)*w*jaw(y);out.set(x,y,front(x,y)+.0005+r*Math.sin(b));},shade:(p,u)=>(Math.cos(u*TAU)<-.5?.45:1)*(.8+.4*noise(p.x*90,p.y*60)),blend:[FADED,(p,u)=>.6*smooth(.4,1,Math.sin(u*TAU))*noise(p.x*60,p.y*60)]});
 // Loose cloth that covers the nape and the knot.
 const pull=(a:number,v:number)=>.5+.5*Math.sin(a*8.5+v*2),flap=aged((_p,u,v)=>pull((u-.5)*2,v)*v,.6);
 s.net({nu:10,nv:7,flip:true,stuff:COTTON,bind:(_p,_u,v)=>[['head',1-smooth(.05,.45,v)],['flap',smooth(.05,.45,v)]],at:(u,v,out)=>{const a=(u-.5)*2,bend=a*mix(1.02,.80,v),wide=mix(.086,.152,v**1.4),y=1.655-.285*v+.024*a*a*v-(v>.95?.016*noise(a*4+2,7):0);out.set(Math.sin(bend)*wide,y,-.010-Math.cos(bend)*(mix(.120,.114,v)+.014*smooth(0,.3,v)-.013*pull(a,v)*v));},shade:flap.shade,blend:[flap.blend,[FADED,(p,_u,v)=>.5*smooth(.86,1,v)*noise(p.x*50,p.y*50)]]});
 // The cord the mask hangs on goes round brow and nape, so that the mask can slide along it to where it is wanted.
 s.net({nu:3,nv:few(s,28),closed:true,stuff:CORD,bind:'head',at:(u,v,out)=>{const a=v*TAU,b=u*TAU,si=Math.sin(a),co=Math.cos(a),y=1.732+.026*co,rx=row(HOOD,y,1)+.0032+.0026*Math.cos(b),rz=row(HOOD,y,2)+.0032+.0026*Math.cos(b);out.set(si*rx,y+.0024*Math.sin(b),row(HOOD,y,3)+co*rz);}});
}

// ---- arms
const ARM:readonly Vec[]=[[.070,1.372,-.004],[.112,1.367,-.004],[.149,1.345,-.002],[.171,1.300,0],[.181,1.220,-.003],[.186,1.150,-.007],[.187,1.100,-.009],[.188,1.045,-.004],[.190,.960,.008],[.190,.900,.014],[.190,.868,.018]],THICK=[.043,.0465,.0465,.0440,.0395,.0395,.0425,.0405,.0335,.0310,.0275];
export function sleeve(s:Sculpt,k:'L'|'R',rolled:boolean){
 const d=k==='L'?1:-1,m=([x,y,z]:Vec):Vec=>[d*x,y,z],bind:Bind=p=>{const y=p.y,x=Math.abs(p.x),a=Math.max(smooth(1.415,1.345,y)*smooth(.095,.165,x),smooth(1.34,1.29,y)),b=smooth(1.145,1.055,y),c=smooth(.880,.852,y);return [['chest',1-a],['arm'+k,a*(1-b)],['fore'+k,a*b*(1-c)],['hand'+k,a*b*c]];};
 // A sleeve this narrow creases across the arm, slantwise: pulled from the armpit, broken at the elbow, pushed up above the wrist.
 const crease=(p:THREE.Vector3,u:number)=>{const a=u*TAU*d;return 1-smooth(0,.30,Math.abs(noise(Math.sin(a)*1.3+d*4+2,p.y*21+Math.cos(a-.6)*1.5,5)-.5)*1.7);},where=(y:number)=>.35+.65*bell(y-1.09,.075)+.75*smooth(.98,.89,y)+.6*bell(y-1.27,.05);
 const old=aged((p,u)=>Math.min(1,crease(p,u)*where(p.y)),.55),end=rolled?7:ARM.length;
 s.loft(ARM.slice(0,end).map((at,i)=>({at:m(at),rx:THICK[i],rz:THICK[i]*(i<3?1.08:1.02)})),{around:few(s,11),steps:few(s,rolled?13:21),ends:[false,true],stuff:COTTON,bind,push:(p,u)=>{const ax=d*row([[1.4,.150],[1.30,.171],[1.1,.187],[.86,.19]],p.y,1),r=(.0045-.0135*crease(p,u))*where(p.y)*smooth(1.37,1.30,p.y);p.x+=Math.max(-1,Math.min(1,(p.x-ax)/.04))*r;p.z+=Math.max(-1,Math.min(1,p.z/.04))*r;},
  shade:(p,u,v)=>old.shade(p,u,v)*(1-.45*smooth(1.30,1.36,p.y)*smooth(.155,.115,Math.abs(p.x))),blend:[old.blend,[FADED,p=>.75*bell(p.y-1.095,.030)*smooth(0,-.03,p.z)]]});
 if(!rolled)return;
 s.net({nu:7,nv:13,closed:true,stuff:GUARD,bind:p=>[['arm'+k,smooth(1.07,1.13,p.y)],['fore'+k,smooth(1.13,1.07,p.y)]],at:(u,v,out)=>{const a=v*TAU,b=u*TAU,r=.0125+.004*noise(Math.sin(a)*2+3,Math.cos(a)*2),R=.041+r*Math.cos(b);out.set(d*.187+Math.sin(a)*R,1.092+.020*Math.sin(b)+.006*Math.cos(a),-.008+Math.cos(a)*R);},shade:(_p,u,v)=>.65+.35*Math.sin(u*TAU*2+v*9)});
 s.limb([m([.187,1.10,-.009]),m([.188,1.02,-.003]),m([.190,.94,.009]),m([.190,.862,.019])],[.0330,.0345,.0265,.0205],{around:9,steps:8,stuff:HADA,ends:[true,false],bind,/* An arm that never sees the sun must not outshine the mask. */shade:(p,_u,v)=>.80-.25*bell(v-.05,.12)-.16*noise(p.x*26,p.y*17,p.z*26)});
}
/** A long hand in a cloth guard: only the fingers are bare. Fore and middle finger move as one pair, ring and little finger as the
 * other, because the window he looks through is made between them. Bones: `handL-u` and its tip, `handL-w` and its tip, the thumb. */
export function handBones(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,x=d*.190,h='hand'+k;s.bone(h+'-u',h,[x,.760,.037]);s.bone(h+'-ut',h+'-u',[x-d*.004,.712,.039]);s.bone(h+'-w',h,[x,.762,-.001]);s.bone(h+'-wt',h+'-w',[x-d*.004,.718,-.004]);s.bone(h+'-t',h,[x-d*.004,.812,.046]);
}
const FINGERS=[{z:.0480,long:.098,wide:.0076,out:.0045},{z:.0275,long:.110,wide:.0080,out:.0012},{z:.0075,long:.103,wide:.0075,out:-.0022},{z:-.0110,long:.081,wide:.0064,out:-.0062}] as const;
/** Height, half width, half depth of the palm; the guard comes out of the sleeve, ends at the sixth ring, and bare skin begins under it. */
const PALM:Table=[[.900,.0290,.0300],[.872,.0225,.0262],[.850,.0200,.0255],[.828,.0190,.0325],[.803,.0170,.0375],[.788,.0158,.0395],[.7865,.0132,.0372],[.766,.0128,.0392],[.752,.0075,.0350]];
export function hand(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,x=d*.190,h='hand'+k,tendon=(z:number)=>FINGERS.reduce((m,f)=>Math.max(m,bell(z-f.z,.0062)),0);
 s.net({nu:few(s,14),nv:PALM.length-1,closed:true,exact:true,ends:[false,true],stuff:GUARD,bind:p=>{const t=smooth(.770,.752,p.y),q=smooth(.012,.024,p.z),w=smooth(.846,.884,p.y);return [['fore'+k,w],[h,(1-t)*(1-w)],[h+'-u',t*q],[h+'-w',t*(1-q)]];},at:(u,v,out)=>{const [y,rx,rz]=PALM[Math.round(v*8)],a=u*TAU,si=Math.sin(a),co=Math.cos(a),i=Math.round(v*8),z=.0195+rz*Math.sign(co)*Math.abs(co)**.85,back=si*d>0;
   // The guard runs out in a point over the middle finger, where a loop holds it; tendons lift it.
   out.set(x+rx*Math.sign(si)*Math.abs(si)**.8+(back?d*.0032*tendon(z)*smooth(2,6,i):d*.004*Math.abs(si)*smooth(2,5,i)),y+(i===5||i===6?(back?-.016*bell(z-.026,.015)+.004:.010):i>6?.009-.015*bell(z-.026,.027):0),z);},
  shade:(p,u,v)=>{const i=Math.round(v*8),back=Math.sin(u*TAU)*d>0;return (back?mix(1,.55+.45*tendon(p.z),smooth(3,6,i)):.7)*(i===6?.45:1)*(i===8?.6:1);},blend:[[SKIN,(_p,_u,v)=>v*8>5.5?1:0],[FADED,(p,_u,v)=>.7*bell(v*8-5,.5)*noise(p.z*90,p.y*90)]]});
 FINGERS.forEach((f,i)=>{const pair=i<2?'-u':'-w',top=.776-[.001,.005,.003,-.006][i],curl=[.16,.12,.16,.24][i],pts:Vec[]=[0,.24,.46,.60,.80,.93,1].map(t=>[x-d*(.0015+f.long*curl*t*t*1.35),top-(f.long+.008)*t*(1-.10*t*curl),f.z+f.out*t*2.2+Math.sin(t*3+i)*.0012]);
  // Knuckles are wider than the bones between them.
  const r=[1.36,.96,1.16,.88,1.02,.82,.34].map(q=>q*f.wide);s.limb(pts,r,{around:7,steps:9,flat:.94,stuff:SKIN,bind:p=>{/* A finger bends in an arc, not at one hinge. */const t=smooth(pts[2][1]+.017,pts[2][1]-.021,p.y);const root=smooth(.784,.768,p.y);return [[h,1-root],[h+pair,root*(1-t)],[h+pair+'t',root*t]];},
   shade:(_p,_u,v)=>(1-.35*Math.max(bell(v-.46,.035),bell(v-.79,.03)))*mix(.55,1,smooth(0,.12,v)),blend:[{...SKIN,color:'#453d36'},(p,_u,v)=>.42*smooth(.62,1,v)+.35*noise(p.x*90,p.y*90,p.z*90)]});
  const a=pts[4],b=pts[6];s.net({nu:4,nv:3,exact:true,stuff:TSUME,bind:h+pair+'t',flip:d>0,at:(u,v,out)=>{const c=(u-.5)*2,w=f.wide*mix(.66,.50,v),e=v*1.22;out.set(mix(a[0],b[0],e)+d*(f.wide*mix(.84,.40,v)*Math.sqrt(1-.55*c*c)+.0006),mix(a[1],b[1],e)-.0015*(1-c*c)*v,mix(a[2],b[2],e)+c*w);}});});
 const th:Vec[]=[[x-d*.003,.834,.038],[x-d*.008,.806,.056],[x-d*.013,.782,.067],[x-d*.017,.757,.073],[x-d*.020,.738,.076]];
 s.limb(th,[.0135,.0108,.0094,.0088,.0045],{around:6,steps:7,stuff:SKIN,bind:p=>{const t=smooth(.036,.054,p.z);return [[h,1-t],[h+'-t',t]];},shade:(_p,_u,v)=>1-.35*bell(v-.52,.04),blend:[[{...SKIN,color:'#453d36'},(_p,_u,v)=>.6*smooth(.7,1,v)],[GUARD,(_p,_u,v)=>smooth(.40,.34,v)]]});
}

// ---- legs
const HIP=.062,LEG:Table=[[.905,.0570,.0620,0],[.840,.0575,.0640,0],[.700,.0610,.0680,.002],[.570,.0660,.0720,.006],[.500,.0705,.0760,.011],[.468,.0690,.0740,.010],[.446,.0580,.0610,.007],[.424,.0420,.0440,.003],[.330,.0395,.0445,-.012],[.250,.0350,.0395,-.010],[.170,.0300,.0325,-.004],[.105,.0280,.0300,0],[.060,.0310,.0340,.002]];
/** Full trousers, gathered by the tie under the knee and hanging over it; below, everything is bound to the shin. */
const blouse=(a:number,y:number)=>pleat(a+(y-.45)*1.1,0,{depth:1,count:8,seed:1.3,sharp:.55})*mix(.45,1,smooth(.78,.50,y))*smooth(.415,.43,y),leg=(d:number,y:number,a:number,off:number,out:THREE.Vector3)=>{const r=1-.23*blouse(a+d,y),n=(noise(Math.sin(a)*1.5+d*3,y*17,Math.cos(a)*1.5)-.5)*.014*smooth(.44,.50,y);return out.set(d*HIP+Math.sin(a)*(row(LEG,y,1)*r+off+n),y,row(LEG,y,3)+Math.cos(a)*(row(LEG,y,2)*r+off+n));};
export function toeBones(s:Sculpt){for(const [k,d] of [['L',1],['R',-1]] as const)s.bone('toe'+k,'foot'+k,[d*HIP,.014,.120]);}
export function legs(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const bind:Bind=p=>{/* The seat stays with the pelvis, or it would come out of the skirt when he bows. */const seat=smooth(.79,.89,p.y),a=smooth(.505,.425,p.y),b=smooth(.095,.060,p.y);return [['hips',seat],['thigh'+k,(1-a)*(1-seat)],['shin'+k,a*(1-b)],['foot'+k,b]];},soil:Layer=[FADED,p=>.30*smooth(.16,.05,p.y)*noise(p.x*50,p.y*30,p.z*50)],worn=aged((p,u)=>blouse(u*TAU+d,p.y),.6);
  s.net({nu:few(s,14),nv:few(s,17),closed:true,stuff:COTTON,bind,at:(u,v,out)=>{leg(d,mix(.905,.060,v**.88),u*TAU,0,out);},shade:(p,u,v)=>worn.shade(p,u,v)*mix(.35,1,smooth(.80,.62,p.y))*mix(.42,1,smooth(.405,.45,p.y)),blend:[worn.blend,[FADED,p=>.75*bell(p.y-.500,.035)*smooth(.03,.06,p.z)],soil]});
  // Two tapes cross on shin and calf and are tied off under the knee.
  for(const turn of [1,-1])s.net({nu:3,nv:14,stuff:TAPE,bind,flip:turn<0,at:(u,v,out)=>{const c=[-1,-.82,.82,1][Math.round(u*3)],a=turn*(.35+v*11)+(d>0?0:.5),y=mix(.092,.405,v)+c*.0165;leg(d,y,a-turn*c*.12,Math.abs(c)>.9?-.001:.0055+(turn>0?.0026:0),out);},shade:(_p,u)=>u<.1||u>.9?.15:.95,blend:soil});
  s.net({nu:11,nv:3,closed:true,stuff:TAPE,bind,at:(u,v,out)=>{const a=u*TAU;leg(d,.421-.024*v+.004*Math.sin(a*2),a,v===0||v===1?-.001:.0060,out);},shade:(_p,_u,v)=>v===0||v===1?.35:1});
  // Split-toed shoe: heel, arch, ball, and the two lobes, laced shut up to the ankle.
  const F:Table=[[-.057,.0130,.052,.028],[-.049,.0245,.072,0],[-.028,.0300,.098,0],[.004,.0315,.098,0],[.036,.0335,.074,0],[.070,.0385,.058,0],[.100,.0425,.047,0],[.122,.0435,.041,0]],foot:Bind=p=>{const t=smooth(.106,.134,p.z);return [['foot'+k,1-t],['toe'+k,t]];},sole:Layer=[SOLE,p=>smooth(.0135,.0095,p.y)];
  s.net({nu:11,nv:8,closed:true,ends:[true,true],stuff:TIGHT,bind:foot,at:(u,v,out)=>{const a=u*TAU,z=mix(-.057,.122,v),si=Math.sin(a),co=Math.cos(a);out.set(d*(HIP+.004*smooth(-.06,.12,z))+Math.sign(si)*Math.abs(si)**.8*row(F,z,1)*(co<0?1:.90),Math.max(.0025,mix(row(F,z,3),row(F,z,2),.5+.5*Math.sign(co)*Math.abs(co)**.75)),z);},shade:p=>(1-.6*bell(p.y-.0155,.004))*mix(.62,.85,noise(p.x*60,p.y*60,p.z*24)),blend:[soil,sole]});
  for(const [off,w,long] of [[-.0205,.0215,.050],[.0195,.0250,.046]])s.net({nu:8,nv:5,closed:true,ends:[true,true],stuff:TIGHT,bind:'toe'+k,at:(u,v,out)=>{const a=u*TAU,si=Math.sin(a),co=Math.cos(a),i=Math.round(v*5),r=[.88,1,1.02,.93,.74,.20][i];out.set(d*(HIP+.004+off-(off>0?.006*v*v:0))+si*w*r,Math.max(.0025,.0185+co*.0215*mix(1,.72,v)*Math.max(i>4?.2:.45,r)),.108+(long+.004)*[0,.3,.55,.79,.94,1][i]-(off>0?Math.max(0,si*d)*.018*v*r:0));},shade:(p,u)=>.72*(1-.6*bell(p.y-.0155,.004))*(1-.8*smooth(.4,.95,Math.sin(u*TAU)*d*(off<0?1:-1))),blend:[soil,sole]});
 }
}

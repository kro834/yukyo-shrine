import * as THREE from 'three';
import {handOver,mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound,pit} from '../relief.ts';
import {KAMI_NO_KE} from '../palette.ts';

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,bell=(x:number)=>Math.exp(-x*x);
/** Phones get coarser nets than the shared rule alone gives them. */
export const lean=(s:Sculpt,n:number)=>Math.round(n*(s.detail<1?.86:1));
/** The same for nets that keep their own count. */
export const few=(s:Sculpt,n:number)=>Math.round(n*(s.detail<1?.66:1));
/** A smooth line through stations `[place, value, value …]`, read at a place. */
export const through=(rows:readonly (readonly number[])[],at:number,k=1)=>{
 const n=rows.length,up=rows[n-1][0]>rows[0][0]?1:-1;let i=0;while(i<n-2&&(at-rows[i+1][0])*up>0)i++;
 const slope=(j:number)=>{const a=rows[Math.max(0,j-1)],b=rows[Math.min(n-1,j+1)];return (b[k]-a[k])/(b[0]-a[0]);},a=rows[i],b=rows[i+1],h=b[0]-a[0],t=clamp((at-a[0])/h),q=t*t,c=q*t;
 return (2*c-3*q+1)*a[k]+(c-2*q+t)*slope(i)*h+(3*q-2*c)*b[k]+(c-q)*slope(i+1)*h;
};
/** The living skin of the hotel, one step greyer than it should be, and what lies in its hollows. */
export const SKIN:Stuff={color:'#a3978a',rough:.55,mottle:.22},HOLLOW:Stuff={color:'#6e6157',rough:.6,mottle:.2},LIP:Stuff={color:'#8c6f62',rough:.42,mottle:.2},DARK:Stuff={color:'#0e0908',rough:.8,cavity:.35},HAIR:Stuff={...KAMI_NO_KE,color:'#1c1714',rough:.46,wet:.35,grain:.45};

/** What tells the three heads apart. */
export type Head={jaw:number;brow:number;nose:number;/** Depth of folds and hollows. */age:number;/** Beard shadow. */beard:number;/** The mouth has nothing behind it. */gums:number;/** Eyebrows: their thickness. */brows:number;/** Fullness of the lips and girth of the neck. */lips:number;neck:number;/** How far the cheeks and sockets have fallen in. */sunk:number;hair:'knot'|'swept'|'cropped'};
export const HEADS:readonly Head[]=[
 {jaw:.91,brow:.05,nose:.70,age:.85,beard:0,gums:0,brows:.40,lips:1.35,neck:.85,sunk:.55,hair:'knot'},
 {jaw:1.12,brow:1.25,nose:1.18,age:1.0,beard:1,gums:0,brows:1.35,lips:.75,neck:1.06,sunk:1,hair:'swept'},
 {jaw:.97,brow:.8,nose:1.10,age:1.9,beard:.40,gums:1,brows:.8,lips:.6,neck:.92,sunk:1.1,hair:'cropped'},
];
/** Middle of the face, middle of the skull, its half sizes. */
const MID=1.585,CY=1.610,CZ=.006,RX=.0745,RY=.0935,RZ=.0975,ARC=.072,EYE=[.0312,.0025] as const,BALL=.0128;
/** Half width and depth of the front below the brow; above it the skull itself is the face. */
const FRONT=[[-.114,.022,.066],[-.106,.0375,.0835],[-.095,.0468,.0890],[-.082,.0522,.0866],[-.066,.0572,.0902],[-.045,.0618,.0905],[-.020,.0688,.0898],[.004,.0712,.0905],[.022,.0728,.0958],[.040,.0735,.0962]];
const front=(y:number,k:1|2)=>{const h=(y+MID-CY)/RY,ball=Math.sqrt(Math.max(0,1-Math.abs(h)**2.3))*(k===1?RX:RZ);return y>.04?ball:mix(through(FRONT,y,k),ball,smooth(.024,.04,y));};
/** The edge of the jaw, by bearing. */
const jaw=(a:number)=>through([[0,-.1110],[.20,-.1107],[.50,-.1070],[.90,-.0965],[1.20,-.0815],[1.42,-.0610],[1.60,-.0400],[2.4,-.0340]],Math.abs(a));
/** Everything the years and the wait have done to a face. x follows the skin sideways, y is height above its middle. */
function features(x:number,y:number,w:Head){
 const m=Math.abs(x),g=w.age,n=w.nose,side=Math.sign(x)||1,off=x+.0012*smooth(.01,-.04,y);
 let h=.0014*(noise(x*42+3,y*42,2.2)-.5)+.0010*(noise(x*17,y*17,7)-.5);
 // Brow, sockets, cheekbones, sunken cheeks.
 h+=.0034*w.brow*mound(m,y,.027,.0230,.030,.0105,-.26)+.0016*mound(x,y,0,.034,.020,.014)-.0075*mix(.55,1,w.sunk)*mound(m,y,.0300,.0035,.0245,.0205)-.0032*mound(m,y,.0135,.0070,.0095,.0125);
 h+=.0040*mound(m,y,.0455,-.0165,.0235,.0135,-.22)-(.0036+.0020*g)*w.sunk*mound(m,y,.0470,-.0510,.0270,.0340,.18)+.0026*mound(m,y,.0275,-.0300,.0180,.0180);
 h-=(.0012+.0016*g)*mound(m,y,.0640,.0330,.0180,.0230);
 // Nose: a bridge that is not quite straight, tip, wings, and the edge under it.
 const under=smooth(-.0478,-.0425,y+.0012*Math.cos(clamp(off/.013,-1,1)*3)),bridge=bell(off/mix(.0098,.0066,smooth(-.032,.010,y)))*smooth(.026,.006,y);
 h+=under*n*(bridge*mix(.0195,.0062,smooth(-.034,.016,y))+.0052*mound(off,y,0,-.0345,.0108,.0105)+.0066*mound(m,y,.0118,-.0376,.0076,.0082))+.0008*bell((y-.001)/.007)*bridge;
 h-=.0045*pit(m,y,.0062,-.0432,.0040,.0025);
 // Mouth: philtrum, two lips that do not quite meet, the corners, the fold under it, chin.
 const slack=.0006*side,ly=y-slack*smooth(0,.02,m);
 h+=.0022*mound(x,y,0,-.0650,.0360,.0230)-.0060*w.gums*mound(x,y,0,-.0650,.0270,.0130)-.0011*bell(x/.0024)*smooth(-.0585,-.053,y)*smooth(-.043,-.049,y);
 h+=(1-.55*w.gums)*w.lips*(.0019*line(x,ly,[[-.0285,-.0650],[-.0150,-.0632],[-.0065,-.0612],[0,-.0622],[.0065,-.0612],[.0150,-.0632],[.0285,-.0650]],.0062,true)+.0021*line(x,ly,[[-.0270,-.0664],[-.012,-.0714],[0,-.0722],[.012,-.0714],[.0270,-.0664]],.0074,true));
 h-=.0058*slit(x,y)+.0013*mound(m,ly,.0275,-.0655,.0055,.0055);
 h+=-.0019*line(x,y,[[-.020,-.0822],[0,-.0845],[.020,-.0822]],.0095,true)+(.0040+.0030*w.gums)*mound(x,y,0,-.0985,.0190,.0135);
 // Folds from the nose to the corners of the mouth and on to the chin, bags, tear troughs, two lines on the forehead.
 h-=.0016*g*line(m,y,[[.0150,-.0350],[.0215,-.0460],[.0275,-.0600],[.0290,-.0700]],.0068,true)+.0012*g*line(m,y,[[.0285,-.0720],[.0275,-.0860],[.0230,-.0960]],.0050,true);
 h+=.0017*g*line(m,y,[[.0190,-.0110],[.0300,-.0148],[.0420,-.0108]],.0056,true)-.0015*g*line(m,y,[[.0165,-.0100],[.0250,-.0205],[.0390,-.0215]],.0048,true);
 for(const [at,bend,deep] of [[.0560,.0030,1],[.0690,-.0020,.8]] as const)h-=.00095*deep*(.6+.4*g)*line(x,y,[[-.036,at+.002],[-.012,at+bend*.4],[.012,at+bend],[.038,at-.001]],.0034,true);
 h-=.0008*g*(.5*line(m,y,[[.0055,.0320],[.0062,.0210]],.0030)+line(m,y,[[.0500,.0030],[.0590,.0070]],.0026,true)+line(m,y,[[.0500,-.0010],[.0600,-.0040]],.0026,true)+line(m,y,[[.0490,-.0055],[.0570,-.0130]],.0024,true));
 // Slack skin along the jaw.
 return h+.0032*g*mound(m,y,.0530,-.0800,.0180,.0120,.6);
}
/** The gap between the lips, a little wider on one side. */
const slit=(x:number,y:number)=>clamp(1-Math.abs(y+.0668-.0005*x/.02-2.2*x*x)/(.0029*(1-Math.min(1,Math.abs(x)/.0252)**2.2)+1e-5))**.7;
const socket=(x:number,y:number)=>pit(Math.abs(x),y,EYE[0],EYE[1]-.0004,.0172,.0112,0,.30);
/** A point of the face: `x` along the skin, `y` above the middle, `lift` off the surface. */
function skinAt(x:number,y:number,w:Head,out:THREE.Vector3,lift=0){
 const a=x/ARC,sin=Math.sin(a),cos=Math.cos(a),wide=mix(1,w.jaw,smooth(-.02,-.075,y)),rx=front(y,1)*wide,rz=cos>0?front(y,2):.078,h=features(x,y,w)+lift;
 return out.set(rx*sin+h*sin*.8,MID+y,CZ+rz*cos+h*Math.max(.25,Math.abs(cos))*(cos<-.2?-1:1));
}
/** Where hair begins to show through the skin, 0…1: temples, the line above the forehead. */
const HAIRLINE=[[0,.0800],[.028,.0785],[.050,.0690],[.062,.0540],[.079,.0270],[.0966,-.0030],[.112,-.0260],[.130,-.0300]] as const;
const roots=(x:number,y:number,w:Head)=>{const m=Math.abs(x),edge=through(HAIRLINE,m)+(w.hair==='swept'?.007*bell((m-.042)/.016):w.hair==='knot'?-.006*bell(m/.05):0);return smooth(edge-.006,edge+.005,y+(w.hair==='knot'?.0025:.007)*(noise(x*260,y*30,4)-.5));};
/** What colours the skin; the lids share it, so no seam shows where they begin. */
const tones=(w:Head,x:(u:number,v:number)=>number,y:(u:number,v:number)=>number):readonly Layer[]=>{
 const on=(f:(x:number,m:number,y:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>{const a=x(u,v);return f(a,Math.abs(a),y(u,v));};
 return [
  [HOLLOW,on((a,m,b)=>Math.max(.78*mound(m,b,.0290,-.0095,.0215,.0135),.62*mound(m,b,.0160,.0030,.0110,.0140),.60*w.sunk*mound(m,b,.0480,-.0540,.0230,.0300),.62*w.age*line(m,b,[[.0150,-.0350],[.0215,-.0460],[.0280,-.0640]],.0046,true),.45*mound(m,b,.0640,.0330,.0200,.0240),.22*bell((b+.0838)/.004)*bell(a/.016)))],
  [{...LIP,rough:.5},on((_a,m,b)=>.42*Math.max(mound(m,b,.0110,-.0380,.0100,.0090),mound(0,b,0,-.0330,1,.0090)*bell(m/.009),.5*mound(m,b,.0430,-.0200,.0200,.0150)))],
  [LIP,on((a,_m,b)=>.78*(1-.5*w.gums)*Math.max(line(a,b,[[-.0280,-.0652],[-.0150,-.0632],[-.0065,-.0612],[0,-.0622],[.0065,-.0612],[.0150,-.0632],[.0280,-.0652]],.0048,true),line(a,b,[[-.0265,-.0664],[-.011,-.0709],[0,-.0716],[.011,-.0709],[.0265,-.0664]],.0060,true)))],
  [{color:'#4a443e',rough:.62},on((a,m,b)=>w.beard*.74*smooth(-.044,-.058,b+.10*Math.max(0,m-.02))*smooth(.078,.060,m)*(.55+.45*noise(a*210,b*210,1)))],
  [{color:'#241e1a',rough:.6},on((a,m,b)=>Math.min(1,.95*w.brows)*line(m,b,[[.0130,.0238],[.0230,.0266],[.0345,.0250],[.0490,.0162]],.0030+.0016*w.brows,true)*(.68+.32*noise(a*330,b*140,5)))],
  [{...HAIR,color:'#120f0d'},on((a,_m,b)=>w.hair==='cropped'?0:.96*roots(a,b,w))],
  [DARK,on((a,m,b)=>Math.max(slit(a,b),.9*pit(m,b,.0062,-.0436,.0036,.0022)))],
 ];
};
/** Rows lie close where a face is read, at the mouth and the eyes, and wide on the forehead. */
const ROWS=(()=>{const n=240,sum=[0];for(let i=0;i<n;i++){const y=mix(-.1135,.106,(i+.5)/n);sum.push(sum[i]+(y>.05?.55:1)*(1+1.5*bell((y+.0665)/.0085)+.55*bell((y-.002)/.014)+.6*bell((y+.0435)/.006)));}
 return (t:number)=>{const at=t*sum[n];let i=0;while(i<n-1&&sum[i+1]<at)i++;return (i+(at-sum[i])/(sum[i+1]-sum[i]))/n;};})();
const spread=(u:number)=>{const s=u*2-1;return .0595*s+.0375*s*Math.abs(s)**4+.030*s*Math.abs(s)**9;};

/** Head and neck on the bones head and neck, with the two eyes on bones of their own. */
export function guestHead(s:Sculpt,w:Head){
 const bind='head',x=(u:number)=>spread(u),RIM=.105,round=(v:number)=>Math.min(1,(1-v/RIM)/.62)*Math.PI/2,y=(u:number,v:number)=>{const a=x(u)/ARC,low=jaw(a);return v<RIM?low-.0062*Math.sin(round(v)):mix(low,.106,ROWS((v-RIM)/(1-RIM)));};
 s.net({nu:lean(s,36),nv:lean(s,48),flip:true,stuff:SKIN,bind,blend:tones(w,x,y),
  // The slit and the nostrils swallow light; everything else is shaped by the lamp.
  shade:(_p,u,v)=>(1-.9*slit(x(u),y(u,v)))*(w.hair==='cropped'?1:1-.4*roots(x(u),y(u,v),w))*(v<RIM*.5?.55+.9*v/RIM:1),
  at:(u,v,out)=>{const a=x(u),b=y(u,v);skinAt(a,b,w,out,-.0125*socket(a,b));if(v<RIM){const t=smooth(.55,1,1-v/RIM),k=1-.085*(1-Math.cos(round(v)))-.36*t;out.x*=k;out.z=CZ+(out.z-CZ)*k;out.y+=.010*t;}
   // Behind the jaw the skin goes in to the neck; without that one looks into the head below the ear.
   const tuck=smooth(.95,1,Math.abs(u*2-1))*smooth(-.012,-.032,b);out.x*=1-.42*tuck;out.z-=.004*tuck;}});
 for(const d of [1,-1])eye(s,w,d);
 for(const d of [1,-1])ear(s,d);
 neck(s,w);
 if(w.hair==='cropped')cropped(s);else combed(s,w);
}
const SCLERA:Stuff={color:'#8f8a80',rough:.24},IRIS:Stuff={color:'#241a14',rough:.10},PUPIL:Stuff={color:'#070606',rough:.08};
/** Eyeball, upper and lower lid. The lids stand a little too far open, and the left pair a millimetre farther. */
function eye(s:Sculpt,w:Head,d:number){
 const side=d>0?'L':'R',c=new THREE.Vector3();skinAt(d*EYE[0],EYE[1],w,c);const at:Vec=[c.x-d*.0006,MID+EYE[1],c.z-BALL+.0016],rings=[0,.19,.24,.44,.47,.54,1.05];s.bone('eye'+side,'head',at);
 s.net({nu:few(s,13),nv:rings.length-1,exact:true,closed:true,flip:true,occlusion:.25,stuff:SCLERA,bind:'eye'+side,blend:[[HOLLOW,(_p,_u,v)=>.6*smooth(.72,.95,v)],[{...IRIS,color:'#120e0c'},(_p,_u,v)=>v<.60?1:0],[IRIS,(_p,_u,v)=>v>.2&&v<.45?.9:0],[PUPIL,(_p,_u,v)=>v<.2?1:0]],
  at:(u,v,out)=>{const b=rings[Math.round(v*(rings.length-1))],a=u*Math.PI*2,r=BALL+.0007*smooth(.5,.2,b);out.set(at[0]+Math.sin(a)*Math.sin(b)*r,at[1]+Math.cos(a)*Math.sin(b)*r,at[2]+Math.cos(b)*r);}});
 const open=d>0?.0010:0,old=.0011*Math.max(0,w.age-1);
 for(const up of [1,-1]){
  // From the line where lid meets eye, over its edge, up to the fold, and under the skin beyond.
  const margin=(q:number)=>{const k=Math.max(0,1-Math.abs(q+(up>0?.10:-.12))**2.3);return EYE[1]+.0011*q-.0006+(up>0?(.0067+open*.7-old)*k**.80:-(.0077+open*.3+old*.4)*k**.88);},fold=(q:number)=>EYE[1]+(up>0?.0010+.0122*Math.max(0,1-(q/1.32)**2)**.6:-.0010-.0112*Math.max(0,1-(q/1.32)**2)**.6),K=[0,.10,.42,.80,1.04,1.50];
  const spot=(u:number,v:number):[number,number,number]=>{const k=K[Math.round(v*5)],q=(u*2-1)*mix(1,1.38,smooth(.2,1.2,k)),m=margin(clamp(q,-1,1)),f=fold(q);return [d*(EYE[0]+q*.0147),mix(m,f,k),k];};
  s.net({nu:few(s,11),nv:5,exact:true,flip:(up>0)===(d>0),stuff:SKIN,bind:'head',occlusion:.5,
   blend:[...tones(w,(u,v)=>spot(u,v)[0],(u,v)=>spot(u,v)[1]),[{color:up>0?'#1f1714':'#6b4a42',rough:.45},(_p,_u,v)=>v<.3?(up>0?.92:.6):0],[HOLLOW,(_p,_u,v)=>up>0&&v>.5&&v<.7?.28:.10]],
   at:(u,v,out)=>{const [a,b,k]=spot(u,v);skinAt(a,b,w,out,k>1.2?-.0006:k>1?.0005:.0002);
    // Over the ball the lid follows the ball, not the face.
    const dx=out.x-at[0],dy=out.y-at[1],r=BALL+(k===0?.0001:k<.2?.0019:.0021-.0009*k),q=r*r-dx*dx-dy*dy,ball=at[2]+Math.sqrt(Math.max(0,q)),on=smooth(1.05,.55,k)*smooth(0,.00004,q);if(k<=1.1)out.z=mix(out.z-(k<.2?.0010:0),Math.max(ball,k<.2?ball:out.z),on);}});
 }
}
function ear(s:Sculpt,d:number){
 const turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,d*(Math.PI/2-.25),0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,d*-.15))),W=.0168,H=.0315;
 // `b` runs backwards from the face, `y` up. The rim rolls over, the bowl is a real hollow.
 const relief=(b:number,y:number)=>.0052*line(b,y,[[-.0060,.0030],[-.0118,.0120],[-.0070,.0245],[.0030,.0280],[.0122,.0200],[.0136,.0050],[.0098,-.0100]],.0066)+.0026*line(b,y,[[-.0020,.0190],[.0052,.0110],[.0062,-.0010],[.0010,-.0120]],.0060)-.0062*pit(b,y,-.0030,-.0010,.0088,.0130,.15,.3)+.0032*mound(b,y,-.0118,-.0020,.0055,.0070)+.0030*mound(b,y,-.0030,-.0235,.0100,.0090);
 const spot=(u:number,v:number):[number,number,number]=>{const p=(u*2-1),q=(v*2-1),over=Math.max(0,Math.max(Math.abs(p),Math.abs(q))-.88)/.12,k=Math.max(1,Math.max(Math.abs(p),Math.abs(q))/.88)*.88,a=p/k,b=q/k,x=a*Math.sqrt(1-b*b/2),y=b*Math.sqrt(1-a*a/2);return [x*W*(1+.16*y)*(y<0?1+.14*y*Math.abs(y):1),y*H*(y<0?.93:1),over];};
 s.net({nu:lean(s,10),nv:lean(s,11),flip:d>0,stuff:SKIN,bind:'head',blend:[[HOLLOW,(_p,u,v)=>{const [b,y]=spot(u,v);return .8*pit(b,y,-.003,-.001,.009,.012,.15,.6)+.3;}],[LIP,(_p,u,v)=>{const [b,y,o]=spot(u,v);return .35*Math.max(o,smooth(.010,.016,Math.hypot(b,y*.5)));}]],
  at:(u,v,out)=>{const [b,y,over]=spot(u,v);out.set(d*b*(1-.1*over),y*(1-.05*over),(1-over)*(relief(b,y)+.0030)-over*.0050+.0030*smooth(0,.016,b));out.applyQuaternion(turn);out.x+=d*.0765;out.y+=MID-.0060;out.z+=-.0085;}});
}
/** Neck with the two cords that run to the breastbone, the hollow between them, and the two that hold the head from behind. */
function neck(s:Sculpt,w:Head){
 const g=w.age,k=w.neck,b=handOver(['chest','neck','head'],[1.435,1.525],.045);
 s.loft([{at:[0,1.205,.004],rx:.140,rz:.086},{at:[0,1.305,-.006],rx:.148,rz:.086},{at:[0,1.368,-.014],rx:.140,rz:.076},{at:[0,1.405,-.017],rx:.098*k,rz:.0665},{at:[0,1.436,-.016],rx:.0640*k,rz:.0590*k},{at:[0,1.475,-.009],rx:.0550*k,rz:.0560*k},{at:[0,1.520,-.002],rx:.0550*k,rz:.0620*k},{at:[0,1.555,.000],rx:.0600*k,rz:.0670*k}],{around:lean(s,20),steps:lean(s,11),level:true,stuff:SKIN,bind:b,
  blend:[[HOLLOW,(p,u)=>{const c=Math.cos(u*Math.PI*2);return clamp(.55*bell(p.x/.012)*bell((p.y-1.392)/.016)*(c>0?1:0)+.35*smooth(1.47,1.55,p.y)+.3*g*(c>0?bell((Math.abs(p.x)-.010)/.006)*smooth(1.42,1.46,p.y):0));}],[HAIR,(p,u)=>Math.cos(u*Math.PI*2)<-.2?.9*smooth(1.500,1.522,p.y+.010*noise(p.x*240,p.y*20,2)):0]],
  push:p=>{const m=Math.abs(p.x);
   if(p.z>.0){const cord=line(m,p.y,[[.052,1.545],[.036,1.470],[.012,1.400]],.0085),bone=line(m,p.y,[[.012,1.394],[.055,1.399],[.105,1.412]],.0085);p.z+=.0050*cord+.0055*bone-.0070*bell(p.x/.010)*bell((p.y-1.392)/.014)-.0040*bell((m-.055)/.025)*bell((p.y-1.415)/.010)+.0028*bell(p.x/.012)*bell((p.y-1.462)/.022)*(w.jaw>1?1.8:1)+.0022*g*bell((m-.009)/.0045)*smooth(1.42,1.45,p.y)-.0022*bell(p.x/.012)*smooth(1.40,1.33,p.y);}
   else p.z-=.0040*bell((m-.020)/.010)*smooth(1.40,1.44,p.y)-.0036*bell(p.x/.010)*smooth(1.41,1.45,p.y)+(p.y<1.42&&p.y>1.36?.0045*bell(p.x/.010)*bell((p.y-1.408)/.010):0);
  }});
}
/** Seven places along the edge of the hair on her left, from the middle of the forehead round the ear to the nape, and the
 * direction each lock takes over the skull on its way to the nape. */
const EDGE:readonly (readonly number[])[]=[[0,0,.0610,.0790],[.16,.030,.0605,.0715],[.30,.050,.0545,.0600],[.42,.0600,.0370,.0510],[.54,.0690,.0110,.0350],[.66,.0735,-.0150,.0170],[.76,.0735,-.0020,-.0060],[.86,.0705,-.0560,-.0140],[.93,.0620,-.0730,-.0320],[1,.0480,-.0880,-.0560]];
const COURSE:readonly (readonly number[])[]=[[0,0,1,-.25],[.3,.42,.86,-.28],[.54,.86,.42,-.32],[.76,.94,.05,-.42],[1,.7,-.5,-.7]];
const H1=new THREE.Vector3(),H2=new THREE.Vector3(),H3=new THREE.Vector3();
/** Point on the hair: `u` across from ear to ear, `v` from the edge back to the nape, `off` above the skull. */
function lock(u:number,v:number,off:number,end:Vec,out:THREE.Vector3){
 const s=u*2-1,m=Math.abs(s),d=s<0?-1:1;H1.set(d*through(EDGE,m,1),through(EDGE,m,2),through(EDGE,m,3));H1.set(H1.x/RX,H1.y/RY,H1.z/RZ).normalize();
 H2.set(d*through(COURSE,m,1),through(COURSE,m,2),through(COURSE,m,3)).normalize();H3.set((end[0]+d*m*.030)/RX,(end[1]-CY)/RY,(end[2]-CZ)/RZ).normalize();
 const a=(1-v)**2,b=2.2*v*(1-v),c=v*v;out.set(H1.x*a+H2.x*b+H3.x*c,H1.y*a+H2.y*b+H3.y*c,H1.z*a+H2.z*b+H3.z*c).normalize();
 // Below the bulge of the skull the locks lie on the neck, not on the ball the skull would go on to be.
 const low=smooth(-.35,-.85,out.y);return out.set(out.x*(RX*(1-.22*low)+off),CY+out.y*(RY+off*.9),CZ+out.z*(RZ*(1-.10*low)+off));
}
/** Wet hair combed back from the face. Its first row lies just above the skin, which is wider than the skull below it by two
 * millimetres: a sheet that dived under the skin there would come out again in teeth. Then grooves of the comb, ends drawn together at the nape or lying on the collar. */
function combed(s:Sculpt,w:Head){
 const knot=w.hair==='knot',end:Vec=knot?[0,1.527,-.086]:[0,1.505,-.080],comb=(u:number,v:number)=>{const n=(u*2-1)*21+1.4*noise(u*9,v*2.2,3);return Math.abs(Math.cos(n*Math.PI*.5));},body=(u:number,v:number)=>smooth(-.02,.42,v)*(knot?.0120:.0070)*mix(1,knot?.6:.62,smooth(.55,1,v))+(knot?.0050*bell((Math.abs(u*2-1)-.60)/.17)*bell((v-.34)/.24):0)+.0022;
 s.net({nu:lean(s,32),nv:lean(s,12),flip:true,stuff:HAIR,bind:'head',shade:(_p,u,v)=>.45+.75*comb(u,v)**1.3,occlusion:.6,
  at:(u,v,out)=>{const ragged=v===0?(knot?.0015:.0045)*(noise(u*60,3)-.5):0;lock(u,Math.max(0,v+ragged),body(u,v)-.0042*(1-comb(u,v))*smooth(.06,.45,v),end,out);}});
 if(knot){
  // She has twisted it up herself, without a mirror: flat, too low, a little to one side.
  s.ball([.006,1.545,-.089],[.0370,.0310,.0290],{around:lean(s,14),steps:lean(s,8),turn:[.15,0,.35],stuff:HAIR,bind:'head',push:p=>{const a=Math.atan2(p.y-1.545,p.x-.006),r=Math.hypot(p.x-.006,p.y-1.545),t=.0034*Math.sin(a*2+r*230);p.z-=t;p.x+=.0016*Math.sin(a*5);},shade:p=>{const a=Math.atan2(p.y-1.545,p.x-.006),r=Math.hypot(p.x-.006,p.y-1.545);return .75+.4*Math.sin(a*2+r*230);}});
  // What has come loose sticks to her neck behind the ears: from in front it is all that tells that the hair is long.
  for(const [x,z,l,r] of [[.063,-.020,.118,.0100],[.056,-.036,.100,.0085],[-.063,-.022,.108,.0095],[-.057,-.036,.122,.0080]] as const)s.strand([[x,1.566,z],[x*.95,1.530,z-.002],[x*.86,1.566-l*.68,z+.004],[x*.98,1.566-l,z+.012]],r,.0012,{steps:4,flat:.38,stuff:HAIR,bind:handOver(['chest','neck','head'],[1.435,1.51],.03)});
 }else{
  // Too long at the nape: rooted under the hem of the hair, some locks end in points on the neck, some run down into the wet collar.
  for(let i=0;i<9;i++){const q=(i+.5+.7*(noise(i*5.3,4)-.5))/9*2-1,x=q*.050,z=-.074+.032*q*q,l=.026+.066*noise(i*3.7,1)**1.5;s.strand([[x*.96,1.566,z-.002],[x,1.566-l*.35,z-.003],[x*1.03+.003*Math.sin(i*2.4),1.566-l*.7,z-.004],[x*1.02+.006*Math.sin(i*1.7),1.566-l,z-.004]],.0085+.0065*noise(i*2.3,7),.0008,{steps:5,flat:.35,stuff:HAIR,bind:'head'});}
 }
}
/** Shorn weeks ago and thin on top: the skull itself, with the hair as a shadow in the skin. */
function cropped(s:Sculpt){
 const end:Vec=[0,1.500,-.074],thin=(p:THREE.Vector3)=>smooth(1.650,1.682,p.y)*smooth(-.095,-.030,p.z);
 s.net({nu:lean(s,24),nv:lean(s,13),flip:true,stuff:HAIR,bind:'head',occlusion:.6,blend:[[SKIN,(p,_u,v)=>1-smooth(.10,.40,v)*(1-.80*thin(p))*(.76+.16*(noise(p.x*60,p.y*60,p.z*60)-.5))],
   // The hollow of the temple runs on under the stubble, or the edge of it would show as a cap.
   [HOLLOW,p=>.35*mound(Math.abs(ARC*Math.atan2(p.x/.0735,(p.z-CZ)/.0965)),p.y-MID,.0640,.0330,.0200,.0240)]],
  at:(u,v,out)=>{lock(u,v,.0017+.0022*smooth(0,.38,v),end,out);}});
}

import * as THREE from 'three';
import {handOver,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {DORO_DRY,HADA_K} from '../palette.ts';
import {HOLLOW,LIP,SKIN,lean,through} from './_hotelGuest-head.ts';

const bell=(x:number)=>Math.exp(-x*x),TAU=Math.PI*2;
const NAIL:Stuff={color:'#5f564e',rough:.24},WET_SKIN:Stuff={...HADA_K,rough:.36,wet:.35};
/** Index to little finger: place across the palm, height of the knuckle, whole length, radius, how far it bends by itself. */
const FINGERS=[[.0290,-.0870,.0690,.0086,.10],[.0095,-.0915,.0770,.0089,.17],[-.0100,-.0880,.0715,.0083,.24],[-.0285,-.0800,.0560,.0074,.33]] as const;
export type HandBones={hand:string;fingers:string;tips:string;thumb:string};
export const handBones=(k:string):HandBones=>({hand:'hand'+k,fingers:'fingers'+k,tips:'tips'+k,thumb:'thumb'+k});
/** A slack hand hanging from the wrist, thumb in front, palm towards the body: three finger bones, tendons, knuckles, nails.
 * Turning `fingers` and `tips` about z by `-side*angle` closes it. */
export function guestHand(s:Sculpt,k:'L'|'R',wrist:Vec,wide=1){
 const d=k==='L'?1:-1,b=handBones(k),at=(a:number,y:number,z:number):Vec=>[wrist[0]+d*a,wrist[1]+y,wrist[2]+z];
 s.bone(b.fingers,b.hand,at(.001,-.086,0));s.bone(b.tips,b.fingers,at(-.007,-.121,0));s.bone(b.thumb,b.hand,at(-.004,-.030,.026));
 const worn=(p:THREE.Vector3)=>.35*smooth(.45,.8,noise(p.x*60,p.y*60,p.z*60)),across=(p:THREE.Vector3)=>p.z-wrist[2],down=(p:THREE.Vector3)=>p.y-wrist[1];
 s.loft([{at:at(0,.040,-.002),rx:.0175*wide,rz:.0235*wide},{at:at(0,.004,0),rx:.0165*wide,rz:.0260*wide},{at:at(-.002,-.022,.003),rx:.0195*wide,rz:.0325*wide},{at:at(-.003,-.052,.003),rx:.0180*wide,rz:.0385*wide},{at:at(-.001,-.080,.001),rx:.0135*wide,rz:.0390*wide},{at:at(0,-.0935,0),rx:.0080*wide,rz:.0350*wide}],{around:lean(s,14),steps:lean(s,7),level:true,ends:[true,true],stuff:SKIN,
  bind:p=>{const t=smooth(-.070,-.098,down(p));return [[b.hand,1-t],[b.fingers,t]];},blend:[[HOLLOW,worn],[LIP,p=>.35*(d*(p.x-wrist[0])>0?1:0)*smooth(-.070,-.086,down(p))]],
  push:p=>{const z=across(p),y=down(p);if(d*(p.x-wrist[0])>0){let h=0;for(const [c,n] of FINGERS)h+=.0021*line(z,y,[[c*.35,.005],[c*.97,n]],.0048)+.0036*mound(z,y,c,n+.003,.0085,.0105)-.0016*mound(z,y,c-.010,n+.006,.0045,.014);p.x+=d*h;}
   else p.x-=d*(.0075*mound(z,y,.021,-.036,.019,.030)+.0045*mound(z,y,-.024,-.042,.015,.032)-.0030*mound(z,y,-.002,-.055,.012,.024));}});
 FINGERS.forEach(([c,y,l,r,bend],i)=>{
  const w=r*wide,points:Vec[]=[at(-.001,y+.014,c*.96)],size=[w*.98];let a=bend,px=-.001,py=y+.003,pz=c;const lift=(1.5-i)*.045;
  // Thick at the joints, thin between them, round at the end.
  for(const [part,more,radius] of [[.42,.0,1.00],[.27,.34,.98],[.20,.26,.86],[.11,.12,.34]] as const){points.push(at(px,py,pz));size.push(w*(part===.42?1.06:part===.27?1.02:part===.20?.92:.80));a+=more;const n=l*part;px-=Math.sin(a)*n;py-=Math.cos(a)*n;pz+=lift*n;if(part===.11){points.push(at(px,py,pz));size.push(w*radius);}}
  const cut=wrist[1]-.121-(.0915+y)*-.6;
  s.limb(points,size,{around:6,steps:lean(s,7),ends:[false,true],stuff:SKIN,bind:p=>{const t=smooth(cut+.009,cut-.009,p.y),root=smooth(wrist[1]+y+.012,wrist[1]+y-.010,p.y);return [[b.hand,1-root],[b.fingers,root*(1-t)],[b.tips,root*t]];},blend:[[HOLLOW,(_p,_u,v)=>.45*smooth(.72,1,v)+.25*bell((v-.52)/.05)],[LIP,(_p,_u,v)=>.25*bell((v-.50)/.06)]]});
  const tip=points[4],end=points[5];s.net({nu:2,nv:2,exact:true,flip:d>0,stuff:NAIL,bind:b.tips,at:(u,v,out)=>{const q=u*2-1,t=mix(.06,.94,v);out.set(mix(tip[0],end[0],t)+d*w*(.87-.22*q*q-.34*v),mix(tip[1],end[1],t)+.0008,mix(tip[2],end[2],t)+q*w*.60*(1-.25*v));}});
 });
 s.limb([at(-.001,-.018,.018),at(-.006,-.036,.036),at(-.012,-.058,.050),at(-.016,-.074,.0565),at(-.0205,-.092,.0600),at(-.0225,-.101,.0605)],[.0125*wide,.0132*wide,.0098*wide,.0104*wide,.0082*wide,.0036*wide],{around:lean(s,7),steps:lean(s,6),ends:[false,true],stuff:SKIN,blend:[[HOLLOW,(_p,_u,v)=>.4*smooth(.75,1,v)]],bind:p=>{const t=smooth(.024,.042,across(p));return [[b.hand,1-t],[b.thumb,t]];}});
 s.net({nu:2,nv:2,exact:true,flip:d<0,stuff:NAIL,bind:b.thumb,at:(u,v,out)=>{const q=u*2-1;out.set(...at(mix(-.0145,-.0185,v)+q*.0052,mix(-.078,-.1005,v),mix(.0655,.0660,v)-.0014*q*q));}});
}
/** A forearm that comes out of a sleeve. */
export function forearm(s:Sculpt,k:'L'|'R',elbow:Vec,wrist:Vec){const m=(t:number):Vec=>[mix(elbow[0],wrist[0],t),mix(elbow[1],wrist[1],t),mix(elbow[2],wrist[2],t)];
 s.limb([m(.15),m(.45),m(.8),m(1)],[.0385,.0350,.0245,.0215],{around:lean(s,9),steps:lean(s,5),ends:[true,false],stuff:SKIN,blend:[[HOLLOW,(_p,_u,v)=>.45*(1-smooth(.2,.7,v))]],bind:'fore'+k});}

export type Foot='bare'|'slipper'|'shoe';
const SLIPPER:Stuff={color:'#4a4136',rough:.72,mottle:.45},SOLE:Stuff={color:'#2b241d',rough:.85,mottle:.4},SHOE:Stuff={color:'#1f1a17',rough:.26,wet:.5,mottle:.4};
/** Lower leg and foot, wet to the calf. A slipper has a bone of its own: it stays behind when the heel leaves it. */
export function legAndFoot(s:Sculpt,k:'L'|'R',x:number,ankle:number,kind:Foot){
 const d=k==='L'?1:-1,X=d*x,bind='foot'+k;
 s.loft([{at:[X,.475,.014],rx:.050,rz:.052},{at:[X+d*.002,.370,-.004],rx:.0475,rz:.0530},{at:[X+d*.002,.270,-.002],rx:.0400,rz:.0440},{at:[X,.165,.000],rx:.0290,rz:.0325},{at:[X,.110,-.002],rx:.0300,rz:.0370},{at:[X,.070,.000],rx:.0320,rz:.0440}],{around:lean(s,9),steps:lean(s,6),level:true,stuff:SKIN,blend:[[WET_SKIN,p=>.35+.55*smooth(.36,.10,p.y+.05*noise(p.x*30,p.z*30))],[DORO_DRY,p=>.4*bell((p.y-.17-.03*noise(p.x*40,p.z*40))/.012)]],bind:handOver([bind,'shin'+k],[ankle+.01],.022),
  push:p=>{const q=d*(p.x-X);p.z+=.0035*bell(q/.010)*smooth(.14,.22,p.y);p.x+=d*(q>0?.0065*mound(p.z,p.y,-.004,ankle+.004,.013,.014):-.0075*mound(p.z,p.y,.002,ankle+.011,.014,.015));p.z-=p.z<-.02?.003*bell(q/.008)*smooth(.2,.14,p.y):0;}});
 if(kind==='shoe'){
  s.loft([{at:[X,.030,-.078],rx:.018,rz:.024},{at:[X,.040,-.066],rx:.031,rz:.038},{at:[X,.050,-.025],rx:.036,rz:.052},{at:[X,.049,.020],rx:.0375,rz:.050},{at:[X+d*.002,.037,.070],rx:.043,rz:.036},{at:[X+d*.002,.030,.115],rx:.0455,rz:.028},{at:[X,.026,.150],rx:.038,rz:.022},{at:[X-d*.003,.021,.176],rx:.018,rz:.012}],{around:lean(s,12),steps:lean(s,10),ends:[true,true],stuff:SHOE,blend:[[SOLE,p=>p.y<.017?1:0],[DORO_DRY,p=>.4*bell((p.y-.022)/.006)*noise(p.x*50,p.z*50)]],bind,push:p=>{p.y=Math.max(p.y,.003);p.y+=.003*bell((p.z-.085)/.006)*(p.y>.03?-1:0)+.0035*bell((p.z-.128)/.012)*(p.y>.03?1:0);}});
  return;
 }
 // Heel, arch, instep, ball; the inner edge stays off the floor.
 const at=(a:number,y:number,z:number):Vec=>[X-d*a,y,z],slip=kind==='slipper';
 s.loft([{at:at(0,.030,-.060),rx:.014,rz:.018},{at:at(0,.036,-.050),rx:.0255,rz:.0320},{at:at(0,.045,-.022),rx:.0310,rz:.0415},{at:at(.001,.048,.018),rx:.0325,rz:.0440},{at:at(.003,.038,.060),rx:.0365,rz:.0345},{at:at(.004,.027,.100),rx:.0425,rz:.0245},{at:at(.004,.019,.128),rx:.0420,rz:.0150}],{around:lean(s,10),steps:lean(s,7),ends:[true,true],stuff:SKIN,bind,blend:[[WET_SKIN,()=>.9],[DORO_DRY,p=>.5*smooth(.022,.008,p.y)+.3*bell((p.y-.034)/.007)*noise(p.x*70,p.z*70)]],
  push:p=>{const a=-d*(p.x-X);if(p.y<.02&&!slip)p.y+=.012*smooth(.004,.026,a)*bell((p.z-.030)/.038);p.y=Math.max(p.y,slip?.0135:.0035);if(p.y>.03)p.y+=.0022*(bell((a-.012)/.005)+.8*bell((a-.000)/.005)+.7*bell((a+.013)/.005))*smooth(.02,.06,p.z)*smooth(.13,.10,p.z);}});
 if(!slip)for(const [a,z,l,r] of [[.0270,.116,.0480,.0125],[.0075,.124,.0375,.0088],[-.0085,.121,.0335,.0083],[-.0225,.113,.0300,.0080],[-.0345,.100,.0270,.0078]] as const){
  const big=r>.01;s.limb([at(a,.020,z-.012),at(a*1.02,.0195,z+l*.30),at(a*1.03,big?.0165:.0150,z+l*.62),at(a*1.03-(big?.004:0),big?.0135:.0098,z+l*.90),at(a*1.03-(big?.004:0),big?.0120:.0080,z+l)],[r*.92,r*.94,r*.90,r*.98,r*.45],{around:lean(s,6),steps:4,flat:.92,ends:[false,true],stuff:SKIN,bind,blend:[[WET_SKIN,()=>.9],[NAIL,(_p,u,v)=>v>.80&&Math.cos(u*TAU)<-.55?.8:0]]});
 }else{
  // Hotel slipper: a flat sole and a band of cracked vinyl, trodden down by everybody who came before.
  const b=s.bone('slipper',bind,[X,.012,.105]);
  s.loft([{at:at(0,.0075,-.082),rx:.014,rz:.0060},{at:at(0,.0075,-.070),rx:.0290,rz:.0065},{at:at(0,.0070,-.030),rx:.0360,rz:.0065},{at:at(0,.0065,.040),rx:.0385,rz:.0060},{at:at(.003,.0065,.110),rx:.0490,rz:.0060},{at:at(.004,.0080,.155),rx:.0440,rz:.0060},{at:at(.004,.0100,.178),rx:.0210,rz:.0050}],{around:lean(s,8),steps:lean(s,8),ends:[true,true],stuff:SLIPPER,bind:b,blend:[[SOLE,p=>p.y<.007?1:.35*smooth(.030,.014,Math.abs(p.x-X))*smooth(-.02,-.06,p.z)]]});
  s.net({nu:lean(s,10),nv:lean(s,6),flip:true,stuff:SLIPPER,bind:b,blend:[[SOLE,(p,_u,v)=>Math.max(v>.93?.7:0,.7*smooth(.55,.7,noise(p.x*55,p.y*40,p.z*110)))]],at:(u,v,out)=>{const z=mix(.176,.036,v),t=(u*2-1),wide=through([[.036,.0425],[.10,.0525],[.14,.0490],[.165,.0345],[.176,.0190]],z),tall=through([[.036,.0985],[.06,.0850],[.10,.0620],[.128,.0450],[.152,.0355],[.170,.0250],[.176,.0130]],z);out.set(X-d*.004-wide*Math.sin(t*1.72)/Math.sin(1.57),.0075+(tall-.0075)*Math.max(0,Math.cos(t*1.57))**.72,z+.012*t*t*v-(v>.95?.003:0));}});
 }
}

const TAG:Stuff={color:'#6e655a',rough:.45,grain:.5,mottle:.3},RUBBED:Stuff={color:'#5c5248',rough:.20,mottle:.1},METAL:Stuff={color:'#4c463c',rough:.42,metal:.55,mottle:.4};
/** The room key: ring, key, and the tag, whose number has been rubbed away by one thumb over many years. */
export function roomKey(s:Sculpt,at:Vec){
 s.bone('hook',null,at);s.bone('key','hook',at);const [x,y,z]=at,bind='key';
 // The ring hangs edge on under the finger; tag and key hang from it, each turned a little its own way.
 const ring:Vec[]=Array.from({length:9},(_,i)=>{const a=i/8*TAU;return [x+.0010*Math.sin(a*2),y-.0125+Math.cos(a)*.0150,z+Math.sin(a)*.0150];});
 s.limb(ring,[.00135],{around:4,steps:lean(s,9),ends:[false,false],stuff:METAL,bind});
 const top=y-.0235,H=.140,W=.0350,D=.0120;
 s.net({nu:lean(s,14),nv:lean(s,9),closed:true,ends:[true,true],stuff:TAG,bind,blend:[[RUBBED,p=>.9*mound(p.x-x,p.y,0,top-.083,.0135,.040)],[{color:'#1a1512',rough:.9,cavity:.2},p=>Math.hypot(p.x-x,p.y-top+.012)<.0042?1:0],[HOLLOW,(p,u)=>.5*bell((Math.abs(p.x-x)-W/2)/.0015)*noise(p.y*160,u*3)]],
  at:(u,v,out)=>{const a=u*TAU,si=Math.sin(a),co=Math.cos(a),end=Math.min(v,1-v),near=smooth(0,.10,end)*.28+.72*Math.sqrt(Math.min(1,end/.045+.02)),px=Math.sign(si)*Math.abs(si)**.42*W/2,pz=Math.sign(co)*Math.abs(co)**.42*D/2,yy=top-H*v,dent=.0022*mound(px,yy,.0005,top-.083,.0125,.037)+.0012*mound(px,yy,.004,top-.060,.007,.010);
   out.set(x+px*mix(.78,1,near)-(si>.6?.0016*smooth(.75,.95,noise(v*31,5)):0),yy,z+(pz-Math.sign(pz)*(Math.abs(co)>.5?dent:0))*mix(.7,1,near));}});
 s.slab([x+.0065,y-.0600,z+.0125],[.0060,.0560,.0024],{bevel:.0008,turn:[.06,.1,.10],stuff:METAL,bind});
 s.ball([x+.0035,y-.0305,z+.0112],[.0115,.0095,.0017],{around:8,steps:4,turn:[.06,.1,.1],stuff:METAL,bind});
 s.slab([x+.0135,y-.0810,z+.0136],[.0085,.0100,.0020],{bevel:.0006,turn:[.06,.1,.10],stuff:METAL,bind});
}
const CASE:Stuff={color:'#352116',rough:.50,grain:.4,mottle:.5},RUBBED_CASE:Stuff={color:'#5c4631',rough:.82,mottle:.4},LATCH:Stuff={color:'#4a4338',rough:.38,metal:.6,mottle:.4},LABEL:Stuff={color:'#6e655a',rough:.9,mottle:.5};
/** Half sizes of the suitcase, and how far under its handle the lid lies. */
export const CASE_SIZE=[.0825,.23,.19] as const,GRIP=.040;
/** Pressed cardboard with patched corners, swollen by the rain, a label nobody has written on. `at` is the middle of the grip. */
export function suitcase(s:Sculpt,at:Vec){
 s.bone('case',null,at);const [hx,hy,hz]=CASE_SIZE,bind='case',cy=at[1]-GRIP-hy,[x,,z]=at;
 // Both shells in one: the seam between lid and bottom runs round the narrow sides.
 for(const d of [1,-1])s.net({nu:lean(s,11),nv:lean(s,12),exact:false,flip:d>0,stuff:CASE,bind,
  blend:[[{...CASE,wet:.6,rough:.32},p=>.9*smooth(cy-hy*.45,cy-hy*.95,p.y+.05*noise(p.z*20,d))],[RUBBED_CASE,p=>{const c=smooth(.070,.052,Math.hypot(hy-Math.abs(p.y-cy),hz-Math.abs(p.z-z)));return Math.max(.85*c,.55*smooth(.012,.0,Math.min(hy-Math.abs(p.y-cy),hz-Math.abs(p.z-z)))*noise(p.y*60,p.z*60,d));}],[DORO_DRY,p=>.5*smooth(.6,.75,noise(p.y*9,p.z*9,d*3))*smooth(cy,cy-hy,p.y)]],
  at:(u,v,out)=>{const over=Math.max(Math.abs(u*2-1),Math.abs(v*2-1)),k=over>.86?.86/over:1,a=(u*2-1)*k/.86,b=(v*2-1)*k/.86,side=smooth(.86,1,over),corner=Math.hypot(Math.max(0,Math.abs(a)*hz-hz+.028),Math.max(0,Math.abs(b)*hy-hy+.028)),pull=corner>.028?.028/corner:1,az=Math.sign(a)*(Math.abs(a)*hz>hz-.028?hz-.028+(Math.abs(a)*hz-hz+.028)*pull:Math.abs(a)*hz),by=Math.sign(b)*(Math.abs(b)*hy>hy-.028?hy-.028+(Math.abs(b)*hy-hy+.028)*pull:Math.abs(b)*hy);
   const swell=.0065*mound(az,by,.02*d,-.03,.18,.21)-.0050*mound(az,by,-.05*d,.07,.09,.08)+.0018*(corner>.004||Math.hypot(hy-Math.abs(by),hz-Math.abs(az))<.055?1:0);
   out.set(x+d*mix(hx-.004+swell,.0015,side**1.6),cy+by*(1-.008*side),z+az*(1-.008*side));}});
 // A strip of tin over the seam, two latches, the grip on its two ears.
 for(const e of [-1,1]){s.slab([x+.004,cy+hy+.002,z+e*.115],[.030,.009,.024],{bevel:.003,stuff:LATCH,bind});s.slab([x,cy+hy+.010,z+e*.060],[.020,.026,.012],{bevel:.003,turn:[e*.25,0,0],stuff:LATCH,bind});}
 s.limb([[x,at[1]-.020,z-.060],[x,at[1]-.003,z-.047],[x,at[1]+.001,z],[x,at[1]-.003,z+.047],[x,at[1]-.020,z+.060]],[.0065,.0095,.0115,.0095,.0065],{around:7,steps:8,stuff:CASE,bind,blend:[[RUBBED_CASE,(_p,_u,v)=>.6*bell((v-.5)/.25)]]});
 s.strip([[x-.014,at[1]-.030,z-.060],[x-.052,at[1]-.052,z-.068],[x-hx-.004,cy+hy-.060,z-.075],[x-hx-.011,cy+hy-.135,z-.078]],v=>.054*(v<.3?.22:1),{across:[0,.05,1],thick:.003,steps:7,stuff:LABEL,bind});
}

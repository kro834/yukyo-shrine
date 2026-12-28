import * as THREE from 'three';
import {DORO_DRY,HADA_K,TSUME} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {handOver,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {GRIME,hull,lean,SKIN,SOLE} from './_stalker-body.ts';

/** Hands lie flat on the rag, fingers ahead; feet stand on their toes with the heel up. */
export const WRIST:Vec=[.112,.060,.312],BALL:Vec=[.13,.020,-.44],HEEL_UP=.96;
const NAIL:Stuff={...TSUME,color:'#2a231c',rough:.34};
/** Round at the wrist, so that no cut end shows when the hand turns away from the arm; in front it dives under the knuckles, so that the fingers grow out of it. */
const PALM=hull([[.0600,-.0165,.0050,.004,.004],[.0590,-.0110,.0160,.012,.011],[.057,.002,.0232,.020,.0155],[.044,.022,.0310,.027,.0165],[.0345,.050,.0375,.019,.0150],[.0290,.077,.0400,.0140,.0088],[.0262,.090,.0385,.0115,.0045],[.0238,.0965,.0365,.0080,.0026],[.0228,.1000,.0340,.0030,.0018]],.84);
/** Knuckles across the hand from index to little finger: place, length, direction. Nobody's fingers are parallel. */
const FINGERS=[[-.0285,.0865,.072,-.13],[-.0095,.0900,.080,-.02],[.0095,.0880,.074,.07],[.0275,.0810,.057,.21]] as const;
/** Lines of the palm's net: on the back of the hand one along every tendon and every hollow between two of them, few underneath. */
const TENDONS=[.034,.0275,.0185,.0095,0,-.0095,-.019,-.0285,-.0345].map(x=>Math.PI-Math.sign(x)*Math.asin((Math.abs(x)/.040)**1.19)),BEARINGS=[0,.55,1.05,1.45,...TENDONS,-1.45,-1.05,-.55,0].map((a,i)=>i>12?a+Math.PI*2:a);
/** One hand of a man who has pushed cloth over boards all his life: flat palm, thick joints, tendons standing out. */
export function hand(s:Sculpt,side:number){
 const q=lean(s),K=side>0?'L':'R',H='hand'+K,at=(a:number,b:number,c:number):Vec=>[WRIST[0]*side+side*a,b,WRIST[2]+c],n=new THREE.Vector3();
 s.bone(H+'-fingers',H,at(0,.027,.088));s.bone(H+'-tips',H+'-fingers',at(0,.029,.122));
 // The little finger is a third shorter: bent about the joints of the others it would stand off the hand.
 s.bone(H+'-little',H,at(.0275,.027,.079));s.bone(H+'-end',H+'-little',at(.0325,.028,.103));s.bone(H+'-thumb',H,at(-.026,.034,.020));
 const fine=s.detail>=1,lines=BEARINGS.length-1;s.net({nu:fine?lines:17*q,nv:fine?10:9*q,exact:fine,closed:true,flip:side>0,ends:[true,true],stuff:SKIN,bind:handOver([H,H+'-fingers'],[.70],.10,'v'),
  at:(u,v,out)=>{const a=fine?BEARINGS[Math.round(u*lines)]:u*Math.PI*2;PALM.at(a,v,0,out);const x=out.x,c=out.z,top=smooth(.1,-.35,Math.cos(a));let h=0,web=0;
   FINGERS.forEach(([k,to],i)=>{h+=top*(.0030*line(x,c,[[k*.34,.004],[k*.72,.045],[k,to-.022]],.0068)+.0016*mound(x,c,k,to-.006,.0105,.0125)-(i<3?.0042*mound(x,c,k+.0095,to-.004,.0062,.022):0));if(i<3)web=Math.max(web,mound(x,0,k+.0093,0,.0062,1));});
   h+=top*.0014*line(x,c,[[.018,.010],[.004,.038],[.016,.062]],.0040);
   // Between two knuckles the skin is drawn back: the fingers part behind the edge of the hand.
   out.y+=h;out.z-=.013*web*smooth(.066,.100,c);out.set(side*out.x+WRIST[0]*side,Math.max(.0135,out.y),out.z+WRIST[2]);},
  shade:(p,_u,v)=>{const x=(p.x-WRIST[0]*side)*side,c=p.z-WRIST[2];let k=1;FINGERS.forEach(([f,to],i)=>{k*=1-(i<3?.42*mound(x,c,(f+FINGERS[i+1][0])/2,(to+FINGERS[i+1][1])/2-.004,.0060,.034):0)-.16*mound(x,c,f,to-.010,.008,.006);});return k*(1-.18*line(v,0,[[.17,0]],.05));},
  // The spots stay larger than the net's cells: finer ones turn into triangles.
  blend:[[HADA_K,p=>.55*smooth(.3,.8,noise(p.x*27,p.y*14,p.z*21))],[GRIME,p=>.62*smooth(.036,.014,p.y)+.50*smooth(.25,.80,noise(p.x*20+9,p.y*14,p.z*17))]]});
 FINGERS.forEach(([k,to,len,dir],i)=>{
  const far=H+(i<3?'-tips':'-end'),bent=(i===3&&side>0?.09:0)+.02*Math.sin(i*5+side*2),point=(t:number,b:number):Vec=>at(k+Math.sin(dir+bent*t)*len*t,b,to-.010+Math.cos(dir)*(len+.010)*t),r=[1,1.05,1,.86][i],rise=.0015*Math.sin(i*2.4+side);
  // Each finger begins inside the hand and is its own knuckle: it comes up through the back of the hand, not out from under an edge.
  const path=[point(-.30,.0215),point(-.01,.0286),point(.22,.0288),point(.42,.0300+rise),point(.58,.0265+rise),point(.76,.0232),point(.90,.0208),point(1,.0196)];
  s.limb(path,[.0070*r,.0097*r,.0078*r,.0089*r,.0072*r,.0076*r,.0066*r,.0040*r],{around:6,steps:8*q,flat:.92,stuff:SKIN,bind:handOver([H+(i<3?'-fingers':'-little'),far],[.55],.07,'v'),
   shade:(_p,u,v)=>1-.30*Math.max(0,-Math.cos(u*Math.PI*2))*(line(v,0,[[.54,0]],.029)+line(v,0,[[.58,0]],.025)+.8*line(v,0,[[.81,0]],.025)),blend:[[HADA_K,(_p,_u,v)=>.5*smooth(.55,1,v)],[GRIME,p=>.70*smooth(.026,.013,p.y)+.35*smooth(.45,.7,noise(p.x*50,p.y*40,p.z*40))]]});
  const tip=point(.97,.0245),bed=point(.80,.0296),w=.0050*r;s.net({nu:2,nv:2,exact:true,flip:side<0,stuff:NAIL,bind:far,at:(u,v,out)=>{const e=(u-.5)*2;n.set(mix(bed[0],tip[0],v)+side*e*w*(1-.12*v),mix(bed[1],tip[1],v)-.0022*e*e+.0006*Math.sin(v*Math.PI),mix(bed[2],tip[2],v));out.copy(n);},blend:[DORO_DRY,(_p,u,v)=>.35*(1-v)+.3*Math.abs(u-.5)]});});
 const thumb=[at(-.014,.036,.006),at(-.031,.033,.026),at(-.0445,.0300,.045),at(-.0530,.0245,.062),at(-.0575,.0215,.077),at(-.0585,.0200,.084)];
 s.limb(thumb,[.0125,.0132,.0100,.0108,.0088,.0050],{around:8,steps:9*q,flat:.9,stuff:SKIN,bind:handOver([H,H+'-thumb'],[.30],.14,'v'),shade:(_p,u,v)=>1-.28*Math.max(0,-Math.cos(u*Math.PI*2))*line(v,0,[[.62,0]],.05),blend:[HADA_K,(_p,_u,v)=>.45*smooth(.6,1,v)]});
 s.net({nu:2,nv:2,exact:true,flip:side<0,stuff:NAIL,bind:H+'-thumb',at:(u,v,out)=>{const e=(u-.5)*2,t=mix(.62,.98,v);out.set(...at(-.0545-.004*t+e*.0062,.0318-.0062*v-.0024*e*e,.060+.0235*v));}});
}

const TURN=new THREE.Quaternion().setFromEuler(new THREE.Euler(HEEL_UP,0,0)),PIVOT=new THREE.Vector3(0,.012,.115),spot=new THREE.Vector3();
/** A point of the foot as it stands flat (outwards, up, ahead of the ankle) in the resting posture, heel up. */
const stand=(side:number,a:number,b:number,c:number,out=spot)=>{out.set(0,b,c).sub(PIVOT).applyQuaternion(TURN);out.x=side*(BALL[0]+a);out.y+=BALL[1];out.z+=BALL[2];return out;};
export const ankleAt=(side:number):Vec=>{const p=stand(side,0,.070,0);return [p.x,p.y,p.z];};
/** Where the shin has run out: it turns over the ankle and sinks into the back of the foot. */
export const instepAt=(side:number):Vec=>{const p=stand(side,-.002,.040,.036);return [p.x,p.y,p.z];};
const FOOT=hull([[.034,-.058,.009,.010,.012],[.034,-.052,.0205,.027,.020],[.039,-.031,.0265,.037,.040],[.042,-.005,.0275,.040,.040],[.039,.026,.0270,.029,.036],[.031,.060,.0325,.025,.026],[.023,.092,.0410,.021,.018],[.0190,.114,.0425,.0185,.0125],[.0175,.129,.0370,.0130,.0090],[.0170,.137,.0280,.0060,.0050]],.82);
/** Toes from the big one outwards: place, length, thickness, direction. Spread, because they have to hold on wet boards. */
const TOES=[[-.0275,.047,.0125,-.20],[-.0085,.043,.0088,-.05],[.0080,.037,.0083,.08],[.0225,.031,.0078,.20],[.0345,.026,.0076,.38]] as const;
export function foot(s:Sculpt,side:number){
 const q=lean(s),K=side>0?'L':'R',B='foot'+K,T='toes'+K,p=new THREE.Vector3();s.bone(T,B,[BALL[0]*side,BALL[1]+.002,BALL[2]+.004]);
 const wrinkle=(x:number,c:number)=>line(x,c,[[-.030,.066],[.004,.058],[.034,.070]],.0045)+.8*line(x,c,[[-.026,.036],[.002,.030],[.026,.040]],.0040)+.7*line(x,c,[[-.034,.092],[-.006,.083],[.020,.094],[.040,.088]],.0040)+.6*line(x,c,[[-.012,.012],[.004,.050],[-.004,.080]],.0036)+.6*line(x,c,[[-.022,-.018],[.0,-.024],[.022,-.016]],.0040);
 s.net({nu:15*q,nv:12*q,closed:true,flip:side>0,ends:[true,true],stuff:SKIN,bind:handOver([B,T],[.875],.05,'v'),
  at:(u,v,out)=>{const a=u*Math.PI*2;FOOT.at(a,v,0,p);const x=p.x,c=p.z,under=smooth(-.1,.5,Math.cos(a));
   // The inner side of the sole is hollow; heel, ball and the outer edge carry him.
   let b=p.y+under*(.013*mound(x,c,-.018,.034,.030,.046)-.0030*mound(x,c,-.022,.100,.022,.024)-.0022*mound(x,c,.016,.102,.026,.022)-.0030*mound(x,c,0,-.026,.026,.028)+.0011*wrinkle(x,c));
   b+=smooth(.1,-.4,Math.cos(a))*.0022*(line(x,c,[[-.004,.012],[-.020,.070],[-.027,.110]],.005)+line(x,c,[[.0,.014],[.0,.070],[-.008,.110]],.004)+line(x,c,[[.004,.014],[.016,.066],[.022,.108]],.004));
   stand(side,x*(1+.10*mound(c,0,.0,0,.03,1)),b,c,out);},
  shade:(_p,u,v)=>{FOOT.at(u*Math.PI*2,v,0,p);return Math.cos(u*Math.PI*2)>0?1-.42*Math.min(1,wrinkle(p.x,p.z)):1;},
  blend:[[SOLE,(_p,u)=>smooth(-.12,.35,Math.cos(u*Math.PI*2))],[{...SOLE,color:'#6a6158'},(_p,u,v)=>{FOOT.at(u*Math.PI*2,v,0,p);return smooth(.3,.7,Math.cos(u*Math.PI*2))*(.75*mound(p.x,p.z,0,-.028,.024,.026)+.75*mound(p.x,p.z,-.006,.102,.040,.024));}]]});
 for(const [k,len,r,dir] of TOES){stand(side,k,.016,.122);const x=spot.x,y=spot.y+.001,z=spot.z,dx=side*Math.sin(dir),dz=Math.cos(dir),lift=.004+r*.35,at=(t:number,h:number):Vec=>[x+dx*len*t,h,z+dz*len*t];
  s.limb([at(-.16,y+.004),at(.22,y+lift+.004),at(.55,r+.0045),at(.84,r+.0004),at(1,r-.0008)],[r*.98,r*.92,r*.86,r*1.0,r*.52],{around:5,steps:4*q,flat:.92,stuff:SKIN,bind:T,blend:[[SOLE,(_p,u,v)=>Math.max(smooth(0,.5,Math.cos(u*Math.PI*2)),.35*smooth(.6,1,v))],[HADA_K,(_p,_u,v)=>.5*smooth(.30,.0,v)]]});
  s.net({nu:2,nv:1,exact:true,flip:side<0,stuff:NAIL,bind:T,at:(u,v,out)=>{const e=(u-.5)*2,c=at(mix(.70,.98,v),r*mix(1.93,1.42,v)-.0016*e*e+.0008);out.set(c[0]+side*e*r*.62*Math.cos(dir),c[1],c[2]-e*r*.62*Math.sin(dir));}});}
}

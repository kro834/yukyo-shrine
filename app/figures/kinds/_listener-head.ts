import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {CHA,HADA_K,HOLE,KAMI_NO_KE,KURO,MOMEN} from '../palette.ts';
import {bell,lean} from './_listener-hand.ts';

const TAU=Math.PI*2,signed=(x:number,power:number)=>Math.sign(x)*Math.abs(x)**power;
/** The hood as rings from its inside over the front edge to the back of the skull: z, half width, top, bottom, and how round
 * its upper and lower half are (1 an ellipse, towards 0 a box). Its front stands .035 proud of the cloth: that edge, not a
 * trick of the light, is what takes the white away beside its field of view. */
const RINGS=[[.226,.002,1.752,1.748,1,1],[.236,.082,1.898,1.594,.66,.30],[.318,.0905,1.893,1.580,.62,.27],[.3265,.0960,1.8970,1.5755,.62,.27],[.319,.1015,1.903,1.571,.62,.29],[.292,.1040,1.914,1.574,.66,.36],[.245,.1005,1.919,1.600,.76,.60],[.195,.0965,1.915,1.632,.88,.85],[.145,.0925,1.901,1.655,1,1],[.103,.0815,1.873,1.678,1,1],[.074,.0560,1.832,1.714,1,1],[.0640,.002,1.777,1.773,1,1]] as const,LAST=RINGS.length-1;
const ring=(v:number,i:number)=>{const q=Math.max(0,Math.min(LAST-1e-6,v*LAST)),j=Math.floor(q),t=q-j,a=RINGS[Math.max(0,j-1)][i],b=RINGS[j][i],c=RINGS[j+1][i],d=RINGS[Math.min(LAST,j+2)][i];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);};
/** Half width of a ring at a height. */
const across=(v:number,y:number)=>{const top=ring(v,2),low=ring(v,3),h=Math.abs((y-(top+low)/2)/((top-low)/2)),p=y>(top+low)/2?ring(v,4):ring(v,5);return h>=1?0:ring(v,1)*(1-h**(2/p))**(p/2);};
/** Middle of an ear and the way it points: 70° off the face, so that a head turned to the wall aims one down each corridor. */
export const EAR:Vec=[.0960,1.752,.140];
const OUT=70*Math.PI/180;
/** Cotton drawn over a skull by hands: a crooked seam from brow to nape, creases that run to the two ears, dents between. */
const pulled=(p:THREE.Vector3,si:number,seam:number)=>{const far=Math.hypot(p.z-EAR[2],p.y-EAR[1]),k=1+(.0036*Math.sin(Math.atan2(p.y-EAR[1],p.z-EAR[2])*8+Math.sign(si))*smooth(.06,.085,far)*(1-smooth(.10,.17,far))*Math.abs(si)+.004*seam+.010*(noise(p.x*11+3,p.y*9,p.z*13)-.5)*Math.abs(si)+.006*(noise(p.x*26,p.y*17+5,p.z*26)-.5))/.1;p.x*=k;p.y=1.77+(p.y-1.77)*(1+(k-1)*.7);return p;};
/** Where the outside of the hood lies at a depth and height. */
const probe=new THREE.Vector3(),side=(z:number,y:number,d:number)=>{let a=5/LAST,b=1;for(let i=0;i<20;i++){const m=(a+b)/2;if(ring(m,0)>z)a=m;else b=m;}return Math.abs(pulled(probe.set(d*across((a+b)/2,y),y,z),d,0).x);};
export function hood(s:Sculpt){
 const point=(u:number,v:number,out:THREE.Vector3)=>{
  const a=u*TAU,si=Math.sin(a),co=Math.cos(a),top=ring(v,2),low=ring(v,3),half=(top-low)/2,p=co>0?ring(v,4):ring(v,5),x=signed(si,p),y=signed(co,p);out.set(ring(v,1)*x,(top+low)/2+half*y,ring(v,0));
  // Two cheeks like blinkers, but no edge under the chin: there the opening runs back to the throat and the cloth hangs free before it.
  const throat=smooth(-.72,-.97,y)*(1-smooth(.80,.97,Math.abs(x)));if(out.z>.2)out.z=mix(out.z,.2+(out.z-.2)*.18,throat);out.y=mix(out.y,Math.max(out.y,v<.25?1.603:1.597),throat);
  // The edge was cut by eye and has been held by many hands.
  const edge=smooth(.10,.24,v)*(1-smooth(.36,.55,v));out.z+=edge*(.012*(noise(x*2.2+4,y*2.6+2,1)-.62)-.006*bell((y-.1)/.35));out.x*=1+edge*.05*(noise(y*2.4+7,x>0?3:8)-.5);
  return v<.3?out:pulled(out,si,bell(((a>Math.PI?a-TAU:a)-.09-.05*Math.sin(v*9))/.12));};
 s.net({nu:lean(s,30),nv:lean(s,17),closed:true,flip:true,stuff:KURO,bind:'head',at:point,
  shade:(_p,_u,v)=>v<.2?.5:1,blend:[{...KURO,color:'#2e2927'},(p,_u,v)=>.8*bell((v-.29)/.05)*noise(p.x*40,p.y*40,3)],cut:(u,v)=>{point(u,v,probe);return v>.5&&Math.abs(probe.x)>.03&&Math.hypot(probe.z-EAR[2],probe.y-EAR[1])<.070;}});
 // Below the jaw it is gathered around the neck and tied.
 s.loft([{at:[0,1.700,.160],rx:.068,rz:.068},{at:[0,1.662,.140],rx:.058,rz:.060},{at:[0,1.642,.127],rx:.0490,rz:.0500},{at:[0,1.630,.120],rx:.0530,rz:.0545},{at:[0,1.616,.113],rx:.0555,rz:.0565},{at:[0,1.622,.116],rx:.048,rz:.049}],{around:15,steps:6,level:true,folds:{depth:.12,count:12,seed:4},stuff:KURO,bind:'head',push:(p,u)=>{if(p.y<1.634)p.y-=.012*noise(u*19,5.1);}});
 s.limb(Array.from({length:12},(_,i):Vec=>{const a=i/11*TAU*1.04;return [Math.sin(a)*.0525,1.643+.004*Math.cos(a*2),.127+Math.cos(a)*.0535];}),[.0046],{around:4,steps:13,stuff:{...CHA,color:'#4c4136'},bind:'head'});
}
/** An ear eaten into a funnel: the hood gnawed through and turned in, a worn shell of skin, then nothing. */
export function ear(s:Sculpt,d:1|-1){
 const r=dice(d+8),axis=new THREE.Vector3(Math.sin(OUT),0,Math.cos(OUT)),along=new THREE.Vector3(-Math.cos(OUT),0,Math.sin(OUT)),v=new THREE.Vector3(),gnaw=(a:number)=>1+.24*(noise(Math.cos(a)*2.3+d*5,Math.sin(a)*2.3+7,d)-.5)+.07*Math.sin(a*7+d);
 // Radius, height above the hood along the axis, share of the hood's own curve.
 const shells=[[.093,-.004,1],[.076,.0025,1],[.0625,.0080,.75],[.0550,.0085,.55],[.0525,.0025,.45],[.0455,.0005,.3],[.0400,-.0060,.15],[.0335,-.0150,0],[.0230,-.045,0],[.0080,-.085,0]] as const,n=shells.length-1;
 const spot=(a:number,row:number,out:THREE.Vector3)=>{const i=Math.min(n-1,Math.floor(row)),f=row-i,[R,h,own]=shells[i].map((x,j)=>mix(x,shells[i+1][j],f)),ragged=mix(1,gnaw(a),smooth(.4,1.6,row)*(1-smooth(4,7,row))),c=Math.cos(a)*R*ragged*.94,e=Math.sin(a)*R*ragged*1.08;
  // The far rim stands out like the edge of a real ear, the near one lies flat against the cheek; inside, one worn whorl.
  const rear=smooth(-.2,1,-Math.cos(a))*.017*smooth(.3,2,row)*(1-smooth(4.5,7,row)),whorl=.0050*Math.sin(a*2-row*1.9+.6)*smooth(4,5,row)*(1-smooth(6.2,7.2,row));
  v.set(EAR[0]-.004,EAR[1]+e,EAR[2]).addScaledVector(along,c).addScaledVector(axis,h+rear+whorl);const x=side(EAR[2]+c,EAR[1]+e,d)+h;return out.set(d*mix(v.x,x+rear,own),v.y,mix(v.z,EAR[2]+c,own));};
 const skin:Stuff={...HADA_K,color:'#665d52',rough:.5};
 s.net({nu:20,nv:n,closed:true,flip:d<0,ends:[false,true],stuff:KURO,bind:'head',occlusion:.3,at:(u,t,out)=>{spot(u*TAU,t*n,out);},
  shade:(_p,u,t)=>{const row=t*n;return row<3.4?1:(1-.40*Math.max(0,Math.sin(u*TAU*2-row*1.9-.9)))*(1-.6*smooth(5.2,6.8,row));},blend:[[skin,(_p,_u,t)=>smooth(3.45,3.75,t*n)],[HOLE,(_p,u,t)=>smooth(6.1,7.0,t*n+.35*Math.sin(u*TAU+1))]]});
 for(let i=s.many(9);i>0;i--){const a=r()*TAU,p=spot(a,3.6+r()*1.4,new THREE.Vector3()).clone(),q=spot(a+.7*(r()-.5),6+r()*1.2,new THREE.Vector3()).clone(),lift=.012+.016*r(),mid=p.clone().lerp(q,.45).addScaledVector(v.copy(axis).setX(axis.x*d),lift);
  s.strand([[p.x,p.y,p.z],[mid.x,mid.y,mid.z],[mix(mid.x,q.x,.55)+d*.004,mix(mid.y,q.y,.9),mix(mid.z,q.z,.9)]],.0008,.0003,{steps:3,flat:1,stuff:i%3?{...HADA_K,color:'#6e655a',rough:.6}:KAMI_NO_KE,bind:'head',occlusion:.2});}
 // Threads of the gnawed cotton.
 for(let i=s.many(6);i>0;i--){const a=r()*TAU,p=spot(a,2.6,new THREE.Vector3()).clone(),q=spot(a+.25*(r()-.5),4.2,new THREE.Vector3()).clone();s.strand([[p.x,p.y,p.z],[mix(p.x,q.x,.6)+d*.006,mix(p.y,q.y,.6)-.002,mix(p.z,q.z,.6)],[q.x+d*.004,q.y-.006*r(),q.z]],.0012,.0004,{steps:2,flat:.6,stuff:{...KURO,color:'#3a3230'},bind:'head',occlusion:.3});}
}

/** The cloth: cut straight, hung inside the hood, its lower edge free before the throat. */
const BASE=.2885,HALF=.0850,TOP=1.901,LOW=1.600,wide=(y:number)=>y<1.76?HALF:Math.min(HALF,Math.max(.045,across(1.5/LAST,y)-.001)),
 plane=(x:number,y:number)=>BASE+.0075*(1-(x/HALF)**2)*smooth(1.60,1.66,y)+.0020*Math.sin(x*62+1)*smooth(1.78,1.61,y)+.0016*Math.sin(x*41-2)*smooth(1.70,1.88,y);
/** Hollow of cloth drawn into an opening: a taut rim and a bag behind it. */
const drawn=(x:number,y:number,cx:number,cy:number,rx:number,ry:number,turn:number)=>{const c=Math.cos(turn),n=Math.sin(turn),a=((x-cx)*c+(y-cy)*n)/rx,b=((y-cy)*c-(x-cx)*n)/ry,deep=1-Math.hypot(a,b)*(1+.22*(noise(x*48+cx*90,y*48,2)-.5));return .38*smooth(-.45,.50,deep)+.62*smooth(.02,.78,deep);};
const LEFT=(x:number,y:number)=>drawn(x,y,.0335,.032,.033,.0245,-.10),RIGHT=(x:number,y:number)=>drawn(x,y,-.0345,.0245,.031,.0268,.14),MOUTH=(x:number,y:number)=>drawn(x,y,-.003,-.056,.0265,.0395,.05);
/** Folds that the breath pulls taut: six from the mouth to the edges, two from the eyes upwards. */
const PULLS:readonly (readonly (readonly [number,number])[])[]=[[[.017,-.036],[.046,-.020],[.088,-.012]],[[-.019,-.040],[-.050,-.030],[-.089,-.034]],[[.021,-.062],[.052,-.070],[.089,-.092]],[[-.024,-.064],[-.050,-.082],[-.086,-.112]],[[.010,-.090],[.024,-.118],[.032,-.149]],[[-.013,-.090],[-.024,-.116],[-.046,-.149]],[[.040,.050],[.050,.092],[.052,.148]],[[-.036,.046],[-.040,.090],[-.060,.146]]];
/** Whatever stands out must still lie behind the flat cloth, or the blank would not be blank. */
const MOST=.0115,DEEP=.0165,relief=(x:number,y:number)=>{let folds=0;for(const [i,p] of PULLS.entries())folds=Math.max(folds,line(x,y,p,.0085)*(i<6?.0056:.0044)*(1-.45*smooth(.05,.10,Math.hypot(x,y+(i<6?.056:-.03)))));
 const up=.0120*mound(x,y,0,.012,.015,.052)+.0055*mound(x,y,-.001,-.010,.020,.020)+.0060*(mound(x,y,.036,.066,.040,.020,.10)+mound(x,y,-.036,.061,.040,.020,-.16))+.0055*(mound(x,y,.052,-.006,.030,.026)+mound(x,y,-.053,-.010,.030,.027))+.0070*mound(x,y,-.004,-.112,.036,.026)+folds;
 return MOST*Math.tanh(up/MOST)-.032*LEFT(x,y)-.034*RIGHT(x,y)-.036*MOUTH(x,y);};
export function sheet(s:Sculpt,burnt:boolean){
 // The second one's lower left corner was held too near a candle once.
 const char=(x:number,y:number)=>burnt?Math.hypot((x-.094)/.036,(y-LOW+.004)/.046)+.34*(noise(x*90,y*90,4)-.5):9,cut=(u:number,v:number)=>{const y=mix(LOW,TOP,v);return char((u*2-1)*wide(y),y)<1;},
  brown=[{color:'#2a1b12',rough:.95,weave:.6},(p:THREE.Vector3)=>1-smooth(1.02,1.30,char(p.x,p.y))] as const,yellowed=(p:THREE.Vector3)=>1-.08*smooth(.078,.092,Math.abs(p.x))-.05*noise(p.x*14,p.y*9,2);
 const point=(u:number,v:number,out:THREE.Vector3)=>{const y=mix(LOW,TOP,v),x=(u*2-1)*wide(y);out.set(x,y,plane(x,y));
  // The net is drawn to the edge of the burn, or the hole would have the steps of its cells.
  if(burnt){const q=char(x,y);if(q>.6&&q<1.35){out.x=Math.min(HALF,.094+(x-.094)/q);out.y=Math.max(LOW,LOW-.004+(y-LOW+.004)/q);}}},sag=(p:THREE.Vector3)=>{p.y+=(.0055+.05*p.x-.005*noise(p.x*70,3))*smooth(1.66,1.60,p.y);};
 // Blank, folded once across the middle. It hangs from its edges, so its middle has the longest way to go.
 s.net({nu:lean(s,10),nv:lean(s,18),flip:true,stuff:MOMEN,occlusion:.35,cut,blend:[brown],shade:p=>yellowed(p)*(1-.10*bell((p.y-1.7525)/.004)),at:(u,v,out)=>{point(u,v,out);out.z+=.0022*bell((out.y-1.7525)/.007);sag(out);},
  bind:(p,u)=>{const t=mix(.40,1,smooth(0,.16,.5-Math.abs(u-.5))*smooth(0,.05,TOP-p.y)*smooth(-.012,.04,p.y-LOW));return [['sheet',t],['head',1-t]];}});
 // The same cloth when the breath is held. Nothing in it is a hole: it is only drawn into what is behind it. The net is finer in the middle.
 s.net({nu:lean(s,27),nv:lean(s,41),flip:true,stuff:{...MOMEN,rough:.90,weave:.5},occlusion:.25,cut,blend:[brown],bind:'head',at:(u,v,out)=>{const q=u*2-1;point(.5+q*(.80+.20*q*q)/2,v,out);out.z-=DEEP-relief(out.x,out.y-1.75);sag(out);},
  shade:p=>{const x=p.x,y=p.y-1.75;return yellowed(p)*(1-.58*Math.max(LEFT(x,y),RIGHT(x,y),MOUTH(x,y))**1.5);}});
}

import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {CHA,HADA_K,HOLE,KAMI_NO_KE,KURO,MOMEN} from '../palette.ts';
import {bell,lean} from './_listener-hand.ts';

const TAU=Math.PI*2,signed=(x:number,power:number)=>Math.sign(x)*Math.abs(x)**power;
/** The hood as rings from its inside over the front edge to the back of the skull: z, half width, top, bottom, and how round
 * its upper and lower half are (1 an ellipse, towards 0 a box). Its front stands .024 proud of the cloth: that edge, not a
 * trick of the light, is what takes the white away beside its field of view. A few degrees later than the field is wide, because
 * the head is carried far in front of the axis from which the field is measured. The cheeks hang 7 cm lower than the cloth, so
 * that somebody crouching beside it does not see the white from below either. */
const RINGS=[[.226,.002,1.752,1.748,1,1],[.236,.080,1.880,1.572,.70,.36],[.318,.0905,1.870,1.538,.66,.38],[.3265,.0962,1.8755,1.531,.66,.38],[.319,.1015,1.884,1.528,.68,.40],[.290,.1035,1.900,1.536,.74,.48],[.245,.1000,1.914,1.560,.84,.56],[.195,.0970,1.914,1.628,.93,.88],[.145,.0930,1.894,1.652,1,1],[.101,.0815,1.856,1.676,1,1],[.071,.0560,1.815,1.712,1,1],[.0610,.002,1.767,1.763,1,1]] as const,LAST=RINGS.length-1;
const ring=(v:number,i:number)=>{const q=Math.max(0,Math.min(LAST-1e-6,v*LAST)),j=Math.floor(q),t=q-j,a=RINGS[Math.max(0,j-1)][i],b=RINGS[j][i],c=RINGS[j+1][i],d=RINGS[Math.min(LAST,j+2)][i];return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);};
/** Temples wide, jaw narrow; and the whole front leans, brow ahead of chin, as a face does that is bent over somebody. */
const jaw=(y:number)=>1-.17*smooth(1.79,1.585,y),stoop=(y:number,z:number)=>.115*(y-1.765)*smooth(.13,.25,z);
/** Half width of a ring at a height. */
const across=(v:number,y:number)=>{const top=ring(v,2),low=ring(v,3),h=Math.abs((y-(top+low)/2)/((top-low)/2)),p=y>(top+low)/2?ring(v,4):ring(v,5);return h>=1?0:ring(v,1)*(1-h**(2/p))**(p/2)*jaw(y);};
/** Middle of an ear and the way it points: 70° off the face, so that a head turned to the wall aims one down each corridor. */
export const EAR:Vec=[.0960,1.752,.140];
const OUT=70*Math.PI/180,/** The hood ends in this circle round an ear; from there on the ear's own net goes on. */GAP=.050;
/** Creases that run from the ears to the brow, the cheek and the nape: bearing round the ear, half width, height. No two alike. */
const DRAWN=[[2.75,.24,.0050],[2.02,.20,.0036],[1.42,.17,.0058],[.92,.20,.0040],[.44,.15,.0062],[.02,.17,.0044],[-.36,.14,.0060],[-.80,.22,.0034],[-1.45,.20,.0050]] as const;
/** Cotton drawn over a skull by hands: it runs in creases to the two ears, lies in soft arcs over the crown, is gathered at the
 * nape and has a crooked seam from brow to neck. */
const pulled=(p:THREE.Vector3,seam:number,much=1)=>{
 const far=Math.hypot(p.z-EAR[2],p.y-EAR[1]),a=Math.atan2(p.y-EAR[1],p.z-EAR[2]),d=Math.sign(p.x)||1,side=smooth(.025,.06,Math.abs(p.x));let h=0;
 for(const [at,w,high] of DRAWN){const q=a-at-.10*d-.5*(far-.1)*Math.sin(at*3+d);h+=high*(bell(q/w)-.40);}
 h*=side*smooth(.055,.085,far)*(1-smooth(.13,.24,far));
 h+=(1-side)*smooth(1.83,1.885,p.y)*.0034*Math.sin(p.z*96+p.x*22+1.2)+(1-smooth(1.66,1.73,p.y))*(1-smooth(.14,.20,p.z))*.0040*Math.sin(Math.atan2(p.x,.13-p.z)*8+.6);
 h+=.0026*seam+.012*(noise(p.x*11+3,p.y*9,p.z*13)-.5)+.006*(noise(p.x*26,p.y*17+5,p.z*26)-.5);h*=much;if(p.z>.2)h=Math.max(h,-.0025);
 const nx=p.x/.0095,ny=(p.y-1.77)/.022,nz=Math.min(0,p.z-.15)/.011,n=Math.hypot(nx,ny,nz)||1;p.x+=nx/n*h;p.y+=ny/n*h;p.z+=nz/n*h;return p;};
/** Where the outside of the hood lies at a depth and height. */
const probe=new THREE.Vector3(),side=(z:number,y:number,d:number)=>{let a=5/LAST,b=1;for(let i=0;i<20;i++){const m=(a+b)/2;if(ring(m,0)+stoop(y,ring(m,0))>z)a=m;else b=m;}return Math.abs(pulled(probe.set(d*across((a+b)/2,y),y,z),0).x);};
export function hood(s:Sculpt){
 const point=(u:number,v:number,out:THREE.Vector3,whole=false)=>{
  const a=u*TAU,si=Math.sin(a),co=Math.cos(a),top=ring(v,2),low=ring(v,3),half=(top-low)/2,p=co>0?ring(v,4):ring(v,5),x=signed(si,p),y=signed(co,p);out.set(ring(v,1)*x,(top+low)/2+half*y,ring(v,0));
  // Two cheeks like blinkers, one longer than the other, but no edge under the chin: there the opening runs back to the throat and the cloth hangs free before it.
  const throat=smooth(-.62,-.93,y)*(1-smooth(.72,.95,Math.abs(x)));if(out.z>.2)out.z=mix(out.z,.2+(out.z-.2)*.18,throat);out.y=mix(out.y,Math.max(out.y,v<.25?1.603:1.597),throat);
  out.y+=.012*si*smooth(-.4,-1,y)*smooth(.18,.3,out.z);out.x*=jaw(out.y);
  // The edge was cut by eye and has been held by many hands; over the brow it sags.
  const edge=smooth(.10,.24,v)*(1-smooth(.36,.55,v));out.z+=edge*(.012*(noise(x*2.2+4,y*2.6+2,1)-.62)-.006*bell((y-.1)/.35));out.x*=1+edge*.05*(noise(y*2.4+7,x>0?3:8)-.5);out.y-=edge*smooth(.4,.9,y)*(.010*bell((x+.25)/.35)+.008*(noise(x*4+2,5)-.5));
  out.z+=stoop(out.y,out.z);if(v<.22)return out;pulled(out,bell(((a>Math.PI?a-TAU:a)-.09-.05*Math.sin(v*9))/.17),smooth(.22,.36,v));
  if(!whole&&v>.45&&Math.abs(out.x)>.03){const z=out.z-EAR[2],h=out.y-EAR[1],far=Math.hypot(z,h);if(far<GAP){const k=GAP/Math.max(far,1e-4);out.z=EAR[2]+z*k;out.y=EAR[1]+h*k;out.x=Math.sign(out.x)*side(out.z,out.y,Math.sign(out.x));}}
  return out;};
 s.net({nu:lean(s,31),nv:lean(s,20),closed:true,flip:true,stuff:KURO,bind:'head',at:(u,v,out)=>{point(u,v,out);},
  shade:(_p,_u,v)=>v<.2?.5:1,blend:[{...KURO,color:'#2e2927'},(p,_u,v)=>.8*bell((v-.29)/.05)*noise(p.x*40,p.y*40,3)],cut:(u,v)=>{point(u,v,probe,true);return v>.45&&Math.abs(probe.x)>.03&&Math.hypot(probe.z-EAR[2],probe.y-EAR[1])<GAP;}});
 // Below the jaw it is gathered around the neck and tied.
 s.loft([{at:[0,1.700,.160],rx:.068,rz:.068},{at:[0,1.662,.140],rx:.058,rz:.060},{at:[0,1.642,.127],rx:.0480,rz:.0490},{at:[0,1.630,.120],rx:.0520,rz:.0535},{at:[0,1.614,.112],rx:.0540,rz:.0555},{at:[0,1.622,.116],rx:.046,rz:.047}],{around:15,steps:6,level:true,folds:{depth:.12,count:7,seed:4},stuff:KURO,bind:'head',push:(p,u)=>{if(p.y<1.634)p.y-=.014*noise(u*7,5.1);}});
 // A coarser net does not dip as far where it is tied; the cord has to lie farther out there or it would vanish.
 const tied=s.detail<1?.0555:.0500;s.limb(Array.from({length:12},(_,i):Vec=>{const a=i/11*TAU*1.04;return [Math.sin(a)*tied,1.643+.004*Math.cos(a*2),.127+Math.cos(a)*(tied+.001)];}),[.0050],{around:4,steps:13,stuff:{...CHA,color:'#4c4136'},bind:'head'});
}
/** An ear eaten into a funnel: the hood gnawed through and turned in, a worn shell of skin, then nothing. */
export function ear(s:Sculpt,d:1|-1){
 const r=dice(d+8),axis=new THREE.Vector3(Math.sin(OUT),0,Math.cos(OUT)),along=new THREE.Vector3(-Math.cos(OUT),0,Math.sin(OUT)),v=new THREE.Vector3(),
  // Teeth took what they wanted: broad bites, small ones, and in two places a notch down to the skin.
  bite=(a:number,rate:number,z:number)=>noise(Math.cos(a)*rate+d*5,Math.sin(a)*rate+7,z)-.5,off=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)),notch=(a:number)=>bell(off(a,2.3*d+.2)/.24)+.8*bell(off(a,-.7*d-.3)/.17);
 // Radius, height above the hood along the axis, share of the hood's own curve. The outermost ring dives steeply under the cotton.
 const shells=[[.0920,-.0110,1],[.0830,.0030,1],[.0690,.0070,.8],[.0590,.0105,.6],[.0530,.0060,.45],[.0465,-.0010,.3],[.0400,-.0090,.15],[.0325,-.0190,0],[.0225,-.048,0],[.0080,-.088,0]] as const,n=shells.length-1;
 const spot=(a:number,row:number,out:THREE.Vector3)=>{const i=Math.min(n-1,Math.floor(row)),f=row-i,[R,h,own]=shells[i].map((x,j)=>mix(x,shells[i+1][j],f)),rim=smooth(1.2,2.7,row)*(1-smooth(4.2,6.5,row)),
   ragged=1+rim*(.46*bite(a,1.5,d)+.30*bite(a,3.9,d+4)+.20*notch(a))+smooth(4.5,6,row)*(1-smooth(7,8.6,row))*.30*bite(a,1.3,9),q=a+.22*d,c=(Math.cos(a)*.90-.10*Math.sin(q))*R*ragged,e=Math.sin(a)*R*ragged*1.10;
  // The far rim stands out like the edge of a real ear, the near one lies flat against the cheek; inside, one worn whorl.
  const rear=smooth(-.2,1,-Math.cos(a))*.017*smooth(.6,2.2,row)*(1-smooth(4.5,7,row))+rim*(.012*bite(a,2.7,2)-.009*notch(a)),whorl=.0050*Math.sin(a*2-row*1.9+.6)*smooth(4,5,row)*(1-smooth(6.2,7.2,row));
  v.set(EAR[0]-.004,EAR[1]+e,EAR[2]).addScaledVector(along,c).addScaledVector(axis,h+rear+whorl);const x=side(EAR[2]+c,EAR[1]+e,d)+h;return out.set(d*mix(v.x,x+rear,own),v.y,mix(v.z,EAR[2]+c,own));};
 const skin:Stuff={...HADA_K,color:'#665d52',rough:.5};
 s.net({nu:23,nv:n,closed:true,flip:d<0,ends:[false,true],stuff:KURO,bind:'head',occlusion:.3,at:(u,t,out)=>{spot(u*TAU,t*n,out);},
  shade:(_p,u,t)=>{const row=t*n;return row<3.4?1:(1-.40*Math.max(0,Math.sin(u*TAU*2-row*1.9-.9)))*(1-.6*smooth(5.2,6.8,row));},blend:[[skin,(_p,u,t)=>smooth(3.45,3.75,t*n+.5*notch(u*TAU)+.7*bite(u*TAU,3.1,6))],[HOLE,(_p,u,t)=>smooth(5.9,6.9,t*n+.35*Math.sin(u*TAU+1))]]});
 for(let i=s.many(8);i>0;i--){const a=r()*TAU,p=spot(a,3.6+r()*1.4,new THREE.Vector3()).clone(),q=spot(a+.7*(r()-.5),6+r()*1.2,new THREE.Vector3()).clone(),lift=.012+.016*r(),mid=p.clone().lerp(q,.45).addScaledVector(v.copy(axis).setX(axis.x*d),lift);
  s.strand([[p.x,p.y,p.z],[mid.x,mid.y,mid.z],[mix(mid.x,q.x,.55)+d*.004,mix(mid.y,q.y,.9),mix(mid.z,q.z,.9)]],.0008,.0003,{steps:3,flat:1,stuff:i%3?{...HADA_K,color:'#6e655a',rough:.6}:KAMI_NO_KE,bind:'head',occlusion:.2});}
 // Threads of the gnawed cotton.
 for(let i=s.many(6);i>0;i--){const a=r()*TAU,p=spot(a,2.6,new THREE.Vector3()).clone(),q=spot(a+.25*(r()-.5),4.2,new THREE.Vector3()).clone();s.strand([[p.x,p.y,p.z],[mix(p.x,q.x,.6)+d*.006,mix(p.y,q.y,.6)-.002,mix(p.z,q.z,.6)],[q.x+d*.004,q.y-.006*r(),q.z]],.0012,.0004,{steps:2,flat:.6,stuff:{...KURO,color:'#3a3230'},bind:'head',occlusion:.3});}
}

/** The cloth: cut straight, hung inside the hood, its lower edge free before the throat. */
const BASE=.3000,HALF=.0850,TOP=1.869,LOW=1.614,wide=(y:number)=>Math.min(HALF*jaw(y),Math.max(.045,across(1.7/LAST,y)-.003)),
 /** It leans with the hood and hangs from the two corners of the brow: slack swags between them, pipes that open downwards. */
 plane=(x:number,y:number)=>BASE+stoop(y,.3)+.0075*(1-(x/HALF)**2)*smooth(1.60,1.66,y)+.0030*Math.sin(x*mix(58,40,smooth(1.60,1.80,y))+.9+.8*Math.sin(y*9))*smooth(1.82,1.61,y)+.0022*Math.sin((y+3.2*x*x)*66)*smooth(1.75,1.86,y);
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
 // The same cloth when the breath is held. Nothing in it is a hole: it is only drawn into what is behind it. The net is finer in the middle;
 // both cloths share their side edges, or the face would leave the picture sooner than the blank does.
 s.net({nu:lean(s,25),nv:lean(s,38),flip:true,stuff:{...MOMEN,rough:.90,weave:.5},occlusion:.25,cut,blend:[brown],bind:'head',at:(u,v,out)=>{const q=u*2-1;point(.5+q*(.80+.20*q*q)/2,v,out);out.z-=(DEEP-relief(out.x,out.y-1.75))*(1-.78*smooth(.72,.97,Math.abs(out.x)/wide(out.y)));sag(out);},
  shade:p=>{const x=p.x,y=p.y-1.75;return yellowed(p)*(1-.65*Math.max(LEFT(x,y),RIGHT(x,y),MOUTH(x,y))**1.3);}});
}

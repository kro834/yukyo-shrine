import * as THREE from 'three';
import {KINU,KOBOKU,KURO,SHIRAKI,SUMI,dust,hem} from '../palette.ts';
import {dice,mix,noise,pleat,smooth,type Bind,type Sculpt,type Stuff,type Vec,type Weights} from '../sculpt.ts';

/** The mourning kimono of 空蝉 as it is really cut: one length of cloth over each shoulder with a seam down the back, a
 * skirt that closes left over right, sleeves like flat bags on a lacquered pole, two collars, a sash and its drum knot. */
export const POLE={y:1.985,z:-.035,half:.56};
/** Where the front corners of the skirt bend, down to the edge the hands take hold of. */
export const CORNER={x:.06,z:.078,at:[1.12,.70,.54],tip:.03} as const;
const HANGS=[['S',Math.PI/2],['B',2.62]] as const,TURN=Math.PI*2,SIDES=[['L',1],['R',-1]] as const;
const LINING:Stuff={color:'#1f1b1d',rough:.80,weave:.8,mottle:.3},SASH:Stuff={color:'#221c18',rough:.42,weave:.5,mottle:.3},COLLAR:Stuff={color:'#221c18',rough:.62,weave:.8,mottle:.3},BACK_CREST:Stuff={...SHIRAKI,rough:.8,weave:.5,grain:0,mottle:.55},
 LACQUER:Stuff={color:'#3a1712',rough:.34,grain:.7,mottle:.3};
/** Half width, half depth and middle of the panel by height. */
const LEVELS=[[.03,.335,.110,-.02],[.50,.300,.095,-.006],[1.18,.268,.078,0],[1.46,.265,.075,0],[1.78,.270,.070,0],[2.00,.270,.050,0]] as const;
const level=(y:number)=>{let i=0;while(i<LEVELS.length-2&&y>LEVELS[i+1][0])i++;const a=LEVELS[i],b=LEVELS[i+1],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)] as const;};
const soft=(x:number,p:number)=>Math.sign(x)*Math.abs(x)**p;

/** The inner edge of the front, seen from the wearer's left; the right one is its mirror and lies underneath. */
export const lapelEdge=(y:number)=>y>1.60?mix(.030,.104,((y-1.60)/.40)**.92):mix(-.080,.030,(y-1.26)/.34);
/** Depth of the shoulder cloth at a point: a soft box that narrows until it lies over the pole. */
const shoulder=(x:number,y:number,back:boolean)=>{
 const [w,d]=level(y),t=Math.max(0,Math.min(1,(y-1.76)/.215)),s=Math.max(0,Math.min(1,(y-1.970)/.030)),rim=(1-Math.min(1,Math.abs(x/w))**3.2)**.3125;
 const deep=((d-.015)*(1-t)**.6*rim+.015*Math.sqrt(1-s*s)*mix(rim,1,smooth(1.68,1.76,y))),slack=.0045*(noise(x*17+3,y*5,back?7:2)-.5)*(1-t);
 return mix(0,POLE.z,smooth(1.70,1.98,y))+(back?-1:1)*(deep+slack);
};
export const frontAt=(x:number,y:number)=>shoulder(x,y,false);
/** Shoulder cloth hands over to the pole on top and to the lapel that can be turned open in front. */
const upperBind=(k:number):Bind=>p=>{
 const x=Math.abs(p.x),low=1-smooth(1.28,1.48,p.y),pole=smooth(1.88,1.97,p.y)*smooth(.115,.20,x),lapel=smooth(1.50,1.80,p.y)*(1-smooth(.12,.22,k*p.x))*smooth(-.030,.012,p.z)*(1-pole);
 return [['spine',low],['chest',(1-low)*(1-pole)*(1-lapel)],['pole',pole],[k>0?'lapelL':'lapelR',(1-low)*lapel]];
};
/** Which hanging chain carries a point of the skirt. `a` is its bearing from the front, growing towards the side it belongs to. */
const skirtBind=(k:number,a:number,y:number):Weights=>{
 const front=1-smooth(.42,1.35,a),back=smooth(1.70,2.62,a),side=Math.max(0,1-front-back),centre=back*.5*smooth(2.62,Math.PI,a),K=k>0?'L':'R',O=k>0?'R':'L';
 const top=smooth(1.06,1.20,y),knee=smooth(.48,.64,y),c1=smooth(.60,.80,y),c2=smooth(.46,.62,y),out:[string,number][]=[['hips',top]],rest=1-top;
 if(front>0)out.push(['corner'+K,rest*front*c1],['corner'+K+'b',rest*front*(1-c1)*c2],['corner'+K+'c',rest*front*(1-c1)*(1-c2)]);
 for(const [n,w] of [['S'+K,side],['B'+K,back-centre],['B'+O,centre]] as const)if(w>0)out.push([n,rest*w*knee],[n+'b',rest*w*(1-knee)]);
 return out;
};
/** Bones of everything that hangs. Hips, spine, chest and pole come first. */
export function robeBones(s:Sculpt){
 s.bone('pole','chest',[0,POLE.y,POLE.z]);s.bone('knot','spine',[0,1.44,-.09]);
 for(const [k,d] of SIDES){
  s.bone('swing'+k,'pole',[d*.40,POLE.y,POLE.z]);s.bone('sleeve'+k,'swing'+k,[d*.40,1.93,POLE.z]);s.bone('sleeve'+k+'b','sleeve'+k,[d*.40,1.57,-.03]);s.bone('lapel'+k,'chest',[d*.205,1.72,.045]);
  s.bone('corner'+k,'hips',[d*CORNER.x,CORNER.at[0],CORNER.z]);s.bone('corner'+k+'b','corner'+k,[d*CORNER.x,CORNER.at[1],.084]);s.bone('corner'+k+'c','corner'+k+'b',[d*CORNER.x,CORNER.at[2],.087]);
  for(const [n,a] of HANGS){const at=(y:number):Vec=>{const [w,deep,z]=level(y);return [d*Math.sin(a)*w,y,z+Math.cos(a)*deep];};s.bone(n+k,'hips',at(1.12));s.bone(n+k+'b',n+k,at(.56));}
 }
}
/** Free ends of the hanging chains at the hem: beside the legs and on the trailing back. */
export const HEM_TIPS:readonly (readonly [string,Vec])[]=SIDES.flatMap(([k,d])=>[['S'+k,[d*.335,.03,-.02]],['B'+k,[d*.17,.03,-.34]]] as [string,Vec][]);

const N=new THREE.Vector3(),T1=new THREE.Vector3(),T2=new THREE.Vector3(),P=new THREE.Vector3(),Q=new THREE.Vector3();
/** A sewn band between two edge lines, doubled over a thickness so that no edge is ever a sheet of paper. */
function band(s:Sculpt,outer:readonly Vec[],inner:readonly Vec[],thick:number,o:{steps:number;stuff:Stuff;bind:(t:number)=>Bind;shade?:(p:THREE.Vector3,u:number,v:number)=>number}){
 const line=(p:readonly Vec[])=>new THREE.CatmullRomCurve3(p.map(x=>new THREE.Vector3(...x)),false,'centripetal'),O=line(outer),I=line(inner);
 s.net({nu:6,nv:s.detail<.8?Math.round(o.steps*.7):o.steps,exact:true,closed:true,ends:[true,true],stuff:o.stuff,shade:o.shade,bind:(p,u,v)=>{const b=o.bind(v);return typeof b==='function'?b(p,u,v):b;},at:(u,v,out)=>{
  const i=Math.round(u*6)%6,w=[0,.5,1,1,.5,0][i],back=i>2?1:-1;O.getPoint(v,P);I.getPoint(v,Q);O.getTangent(v,T1);T2.copy(Q).sub(P);N.crossVectors(T2,T1).normalize();
  out.copy(P).addScaledVector(T2,w).addScaledVector(N,back*thick/2+(w===.5?thick*.30*back:0));}});
}

function skirt(s:Sculpt,k:(n:number)=>number){
 const under=(y:number)=>mix(.13,.38,smooth(.05,1.15,y)),over=(y:number)=>mix(.19,.41,smooth(.05,1.15,y)),bearing=(u:number,y:number)=>mix(under(y),-TURN-over(y),u);
 // Rows run up the inside of the doubled hem, round its padded roll and up the outside.
 const row=(v:number)=>v<.09?[mix(.15,.034,v/.09),-.013]:v<.13?[.030,-.013*(1-(v-.09)/.04)]:[mix(.036,1.27,((v-.13)/.87)**1.06),0];
 const spot=(u:number,v:number,out:THREE.Vector3)=>{
  const [y,inset]=row(v),edge=Math.max(0,.022-u,u-.978)/.022,q=u<.5?Math.max(u,.022):Math.min(u,.978),a=bearing(q,y),si=Math.sin(a),co=Math.cos(a),[w,d,mid]=level(y),x=w*soft(si,.88),z=d*soft(co,.62);
  const back=Math.max(0,-co),train=smooth(.46,.0,y)**1.7,low=smooth(1.14,.12,y),fold=pleat(q*TURN,y*.35,{depth:1,count:7,seed:5,sharp:.75}),ripple=noise(q*46,y*2.1,4)-.5;
  N.set(x/(w*w),0,z/(d*d)).normalize();const lift=.030*low*(.42-fold)+.010*ripple*mix(.35,1,low)+.012*smooth(.075,.034,y)+inset+(q>.86?.011*smooth(.86,.93,q):-.004*smooth(.14,.07,q))-.011*edge;
  // The trailing back gathers a little and lies flat on the boards behind it.
  out.set((x+N.x*lift)*(1-.16*back*train),y,mid+z+N.z*lift-.32*back**1.4*train);
  const bite=noise(q*31+2,8.3),torn=smooth(.70,.86,bite)*.045+.010*noise(q*90,1.7);out.y+=torn*smooth(.20,.03,y)+.010*back*smooth(.12,.03,y);
  if(edge)out.x+=(u<.5?-1:1)*.024*edge;return fold;
 };
 s.net({nu:k(58),nv:k(23),at:(u,v,out)=>{spot(u,v,out);},stuff:SUMI,bind:(p,u)=>{const a=bearing(u,p.y);return a>-Math.PI?skirtBind(-1,-a,p.y):skirtBind(1,TURN+a,p.y);},
  shade:(p,u,v)=>v<.10?.8:mix(1.06,.62,pleat(u*TURN,p.y*.35,{depth:1,count:7,seed:5,sharp:.75})*smooth(1.14,.12,p.y))*mix(.82,1,smooth(.02,.5,p.y)),
  blend:[...hem(SUMI,{top:.30,wet:.4,tide:.55,seed:3}),[LINING,(_p,_u,v)=>v<.085?1:0]]});
 // Under the sash the skirt is closed by a dark floor, so that nobody looks up into an empty tube.
 s.net({nu:k(16),nv:1,closed:true,ends:[false,true],stuff:KURO,bind:'hips',at:(u,v,out)=>{const a=u*TURN,r=v?.6:.97;out.set(Math.sin(a)*.262*r,1.16,Math.cos(a)*.072*r);}});
}

function upper(s:Sculpt,k:(n:number)=>number){
 for(const [,d] of SIDES){
  const spot=(u:number,v:number,out:THREE.Vector3)=>{
   const h=1-Math.abs(2*v-1),y=mix(1.27,2.0,1-(1-h)**1.35),back=v>.5,[w]=level(y),slit=smooth(1.48,1.52,y)*(1-smooth(1.70,1.74,y));
   const inner=back?.103*smooth(1.958,2.0,y)**.6:lapelEdge(y),x=mix(inner,w-.006*slit,u),z=shoulder(d*x,y,back);
   out.set(d*x,y-.003*Math.sin(x*23)*smooth(1.94,2,y),z+(back?-1:1)*(slit*.012*smooth(.8,1,u)+(d>0?.004:-.006)*(1-smooth(1.62,1.72,y))*(1-smooth(.4,.9,u)))-(back&&u<.09?.0025:0));
  };
  s.net({nu:k(9),nv:k(34),flip:d>0,at:spot,stuff:SUMI,bind:upperBind(d),shade:(p,u,v)=>(v>.5&&u<.02?.45:1)*mix(.88,1.04,noise(p.x*9,p.y*3.2,p.z*9)),blend:dust((p,_u,v)=>smooth(1.965,1.995,p.y)*(.6+.4*Math.abs(2*v-1)),.5)});
  s.net({nu:k(12),nv:1,closed:true,ends:[false,true],stuff:KURO,bind:'chest',at:(u,v,out)=>{const a=u*TURN,r=v?.5:.96;out.set(d*(.005+.128*(1+Math.sin(a)*r)),1.545,Math.cos(a)*.068*r);}});
 }
}

function collars(s:Sculpt){
 const perp=(y:number)=>{const g=(lapelEdge(y+.01)-lapelEdge(y-.01))/.02,l=Math.hypot(1,g);return [-1/l,g/l] as const;},ys=[1.93,1.84,1.74,1.64,1.54,1.44,1.33];
 // `t` walks from the wearer's left front over the nape to the right front.
 const path=(reach:number,lift:number,nape:readonly Vec[],stop:number)=>{
  const side=(d:number)=>ys.filter(y=>y>=stop).map(y=>{const [px,py]=perp(y),x=lapelEdge(y)+px*reach,yy=y+py*reach;return [d*x,yy,frontAt(d*x,Math.min(1.99,yy))+lift+(d>0?.005:-.007)*(1-smooth(1.62,1.74,y))] as Vec;});
  return [...side(1).reverse(),...nape,...[...nape].slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z] as Vec),...side(-1)];
 };
 const bind=(t:number):Bind=>upperBind(t<.5?1:-1),creased=(p:THREE.Vector3)=>mix(.80,1.05,noise(p.x*31,p.y*13,p.z*31));
 band(s,path(-.056,.006,[[.128,1.992,.004],[.092,1.985,-.050],[0,1.966,-.066]],1.3),path(.004,.010,[[.108,2.040,.002],[.078,2.050,-.046],[0,2.048,-.058]],1.3),.010,{steps:46,stuff:COLLAR,bind,shade:creased});
 band(s,path(-.010,-.002,[[.106,2.020,.002],[.076,2.028,-.044],[0,2.024,-.056]],1.5),path(.047,.001,[[.090,2.056,.004],[.064,2.063,-.036],[0,2.061,-.048]],1.5),.012,{steps:40,stuff:KINU,bind,shade:p=>creased(p)*mix(.55,1,smooth(1.5,1.66,p.y))});
}

const crest=(s:Sculpt,k:(n:number)=>number,at:readonly [number,number],r:number,z:(x:number,y:number)=>number,out:number,stuff:Stuff,bind:Bind,picked=false)=>s.net({nu:k(14),nv:k(3),closed:true,ends:[true,false],flip:out>0,stuff,bind,
 shade:(p,_u,v)=>picked?.8+.5*Number(v>.8):mix(.72,1.03,noise(p.x*40,p.y*34,3)),at:(u,v,p)=>{const a=u*TURN,q=r*mix(.02,1,v)*(1+.02*Math.sin(a*3+at[0]*9)),x=at[0]+Math.sin(a)*q,y=at[1]+Math.cos(a)*q;p.set(x,y,z(x,y)+out*(v>.99?0:.0032));}});

function sash(s:Sculpt,k:(n:number)=>number){
 // Wound tight by somebody else's hands: creased along its length, higher at one hip than at the other.
 s.net({nu:k(40),nv:k(9),closed:true,flip:true,stuff:SASH,bind:'spine',shade:(p,_u,v)=>(v<.12||v>.88?.6:1)*mix(.78,1.12,noise(p.x*4,p.y*62,p.z*4)),at:(u,v,out)=>{
  const a=u*TURN,t=Math.max(0,Math.min(1,(v-.1)/.8)),turned=Math.max(0,.1-v,v-.9)/.1,y=mix(1.18,1.46,t)+.010*Math.sin(a+.6)+.006*(noise(u*13,t*2)-.5),[w,d]=level(y),wind=.0045*Math.abs(Math.sin(t*9.4+Math.sin(a*2)*.9))+.006*Math.sin(t*Math.PI);
  const r=.009+wind-.016*turned;out.set((w+r)*soft(Math.sin(a),.86),y,(d+r)*soft(Math.cos(a),.62));}});
 const cord=Array.from({length:17},(_,i)=>{const a=i/16*TURN+.35,[w,d]=level(1.32);return [(w+.021)*soft(Math.sin(a),.86),1.318+.012*Math.sin(a*1.0+2)-.006*Math.cos(a*3),(d+.021)*soft(Math.cos(a),.62)] as Vec;});
 s.limb(cord,[.0062],{around:5,steps:34,flat:.7,ends:[false,false],stuff:COLLAR,bind:'spine'});
 s.ball([.079,1.322,.106],[.017,.012,.010],{around:7,steps:4,stuff:COLLAR,bind:'spine'});
 for(const [x,l] of [[.071,.135],[.090,.105]])s.strand([[x,1.316,.107],[x+.002,1.27,.110],[x-.004,1.316-l,.103]],.0052,.0044,{steps:4,flat:.6,stuff:COLLAR,bind:'spine'});
 // The drum: one broad loop over a pad, its tail tucked up and hanging out below.
 const side:readonly (readonly [number,number])[]=[[1.40,-.080],[1.468,-.092],[1.478,-.128],[1.440,-.166],[1.360,-.184],[1.270,-.176],[1.204,-.150],[1.196,-.116],[1.236,-.100],[1.300,-.096]],path=new THREE.CatmullRomCurve3(side.map(([y,z])=>new THREE.Vector3(0,y,z)));
 const drum=(u:number,v:number,out:THREE.Vector3)=>{const t=Math.max(0,Math.min(1,(u-.06)/.88))*2-1,turned=Math.max(0,.06-u,u-.94)/.06;path.getPoint(v,out);path.getTangent(v,T1);const pinch=1-.05*Math.cos(v*7)*Math.abs(t),wide=.150-.006*Math.sin(v*5);
  out.x=t*wide*pinch-(t>0?1:-1)*.016*turned;const n=.004*(noise(u*9,v*6,3)-.5)-.010*turned-.010*t*t;out.y+=.012*t*Math.sin(v*3)-T1.z*n;out.z+=T1.y*n;};
 s.net({nu:k(11),nv:k(15),flip:true,at:drum,stuff:SASH,bind:'knot',shade:(p,_u,v)=>mix(.78,1.1,noise(p.x*5,p.y*50,p.z*50))*mix(1,.4,smooth(.72,.9,v))});
 for(const d of [1,-1])s.net({nu:1,nv:k(5),stuff:KURO,bind:'knot',flip:d<0,at:(u,v,out)=>out.set(d*.118,mix(1.21,1.455,v),mix(-.090,-.172+.10*Math.abs(v-.45)**2,u))});
 s.strip([[.006,1.225,-.108],[.008,1.17,-.122],[.010,1.095,-.121]],.285,{thick:.009,steps:5,curl:-.02,ragged:.03,stuff:SASH,bind:'knot'});
}

/** A sleeve is a flat bag: folded over the pole, sewn below, open towards the body and at the wrist. */
function sleeve(s:Sculpt,k:(n:number)=>number,d:number,torn:boolean){
 const K=d>0?'L':'R',bottom=torn?1.46:d>0?1.17:1.20,end=.545,seed=d>0?11:23,round=torn?.001:.055;
 const low=(x:number)=>{const c=Math.max(0,x-(end-round))/round;return bottom+round*(1-Math.sqrt(Math.max(0,1-c*c)))-.022*Math.sin(Math.PI*(x-.30)/.26)*(torn?0:1)+(torn?.075*(noise(x*29,seed)-.45)+.05*noise(x*83,seed):.004*noise(x*60,seed));};
 const wave=(x:number,y:number)=>{const h=smooth(1.96,1.30,y),q=(x-.26)/.285*TURN*2+.5*noise(x*8,y*2.4,seed);return (.018*h*Math.sin(q+d*.8+(1.9-y)*1.1)+.008*h*Math.sin(q*1.7+seed)+.0035*Math.sin(x*92+noise(x*30,seed)*4)*smooth(1.62,1.95,y))*smooth(.262,.32,x);};
 const half=(x:number,y:number)=>mix(.021,.0135,smooth(1.80,1.98,y))*mix(1,.25,smooth(low(x)+.05,low(x)+.004,y));
 const bind:Bind=p=>{const x=Math.abs(p.x),held=(1-smooth(.265,.325,x))*smooth(1.60,1.76,p.y),pole=smooth(1.90,1.965,p.y),b=1-smooth(1.44,1.68,p.y);return [['chest',held*(1-pole)],['pole',pole],['sleeve'+K,(1-pole)*(1-held)*(1-b)],['sleeve'+K+'b',(1-pole)*(1-held)*b]];};
 /** Inner edge: sewn to the shoulder above, drawn away from the panel by its own weight below. */
 const inner=(y:number)=>mix(.330,.258,smooth(1.640,1.745,y));
 const spot=(u:number,v:number,out:THREE.Vector3)=>{
  const h=1-Math.abs(2*u-1),back=u>.5,turned=Math.max(0,.045-v,v-.955)/.045,q=Math.max(0,Math.min(1,(v-.045)/.91)),top=POLE.y+.0135;let y=mix(bottom,top,1-(1-h)**1.12);
  const x0=mix(inner(y),end,q);const b=low(x0);y=mix(b,top,Math.max(0,(y-bottom)/(top-bottom)));const x=mix(inner(y),end,q),s1=Math.max(0,(y-1.9715)/.027);
  // Turned-in edges have a thickness; the wrist is sewn shut below a hand's opening.
  const shut=smooth(.86,1,q)*(1-smooth(top-.27,top-.23,y)),t=half(x,y)*Math.sqrt(Math.max(0,1-Math.min(1,s1)**2))*mix(1,.3,shut)-.005*turned;
  out.set(d*(x-(q>.5?1:-1)*.020*turned),y,mix(-.030,POLE.z,smooth(1.7,1.98,y))+wave(x,y)+(back?-1:1)*t);
 };
 s.net({nu:k(torn?22:34),nv:k(13),closed:true,flip:d<0,at:spot,stuff:SUMI,bind,shade:(p)=>mix(.74,1.06,smooth(-.022,.016,(p.z-POLE.z)*1-.0))*mix(.9,1.05,noise(p.x*13,p.y*3,p.z*13)),
  blend:[[LINING,(_p,_u,v)=>v<.02||v>.98?1:0],[{...SUMI,rough:.55,wet:.15},p=>.8*(1-smooth(bottom+.02,bottom+.09+.05*noise(p.x*21,seed),p.y))],dust((p)=>smooth(1.975,1.997,p.y),.45)]});
 for(const x of [.500,.352])s.net({nu:1,nv:k(6),stuff:KURO,bind,at:(u,v,out)=>{const y=mix(low(x)+.012,1.955,v);out.set(d*(x+(y>1.68&&x<.4?-.05:0)),y,-.030+wave(x,y)+(u-.5)*2*half(x,y)*.95);}});
 crest(s,k,[d*.43,torn?1.74:1.70],.041,(x,y)=>mix(-.030,POLE.z,smooth(1.7,1.98,y))+wave(Math.abs(x),y)-half(Math.abs(x),y),-1,BACK_CREST,bind);
 // Threads from the lower edge: the nearest thing to a visitor who holds his breath as it passes.
 const r=dice(seed+2);for(let i=0,n=torn?s.many(13):s.many(7);i<n;i++){const x=mix(.345,.53,r()),y=low(x),z=-.030+wave(x,y),l=(torn?.05:.022)+.055*r()**2;s.strand([[d*x,y+.008,z],[d*(x+.008*(r()-.5)),y-l*.5,z+.012*(r()-.5)],[d*(x+.026*(r()-.5)),y-l,z+.02*(r()-.5)]],.0016,.0007,{steps:3,flat:1,stuff:SUMI,bind});}
}

/** Black-red lacquer over old wood, rubbed through where the sleeves hang, both ends sawn off and split. */
function pole(s:Sculpt){
 const {y,z,half}=POLE,worn=(p:THREE.Vector3)=>smooth(.30,.40,Math.abs(p.x))*smooth(.25,.7,noise(p.x*38,p.y*60,p.z*60)+.25*smooth(.5,.56,Math.abs(p.x)))+smooth(.515,.545,Math.abs(p.x));
 s.limb([[-half+.055,y,z],[-.2,y-.0015,z],[0,y+.001,z],[.2,y-.001,z],[half-.055,y,z]],[.0112,.0108,.0110,.0106,.0112],{around:9,steps:14,stuff:LACQUER,bind:'pole',blend:[KOBOKU,worn]});
 for(const [,d] of SIDES)for(const [dy,dz,long,open] of [[.0050,.0022,0,.0026],[-.0044,-.0030,-.011,-.0034],[.0008,-.0074,-.024,-.0006]])
  s.limb([[d*(half-.075),y+dy*.7,z+dz*.7],[d*(half-.030),y+dy+open*.4,z+dz],[d*(half+long),y+dy+open,z+dz*1.25]],[.0062,.0060,.0036],{around:5,steps:4,flat:.72,stuff:KOBOKU,bind:'pole',blend:[SHIRAKI,(p)=>smooth(half-.035,half+.0,Math.abs(p.x))]});
}

export function robe(s:Sculpt,variant:number){
 // Phones get a coarser cut of the same cloth.
 const fine=s.detail<.8?.86:1,k=(n:number)=>Math.max(1,Math.round(n*fine)),second=variant%2===1;
 skirt(s,k);upper(s,k);collars(s);sash(s,k);pole(s);
 for(const [,d] of SIDES)sleeve(s,k,d,second&&d>0);
 for(const [,d] of SIDES)crest(s,k,[d*.155,1.80],.045,(x,y)=>frontAt(x,y),1,second&&d<0?{...KURO,rough:.98}:KINU,upperBind(d),second&&d<0);
 crest(s,k,[0,1.905],.043,(x,y)=>shoulder(x,y,true)-.002,-1,BACK_CREST,'chest');
}

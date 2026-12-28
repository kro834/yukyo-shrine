import * as THREE from 'three';
import {DORO_DRY,KINU,KOBOKU,KURO,SHIRAKI,SUMI,dust,hem} from '../palette.ts';
import {dice,mix,noise,smooth,type Bind,type Sculpt,type Skin,type Stuff,type Vec,type Weights} from '../sculpt.ts';

/** The mourning kimono of 空蝉 as it is really cut: one length of cloth over each shoulder with a seam down the back, a
 * skirt that closes left over right, sleeves like flat bags on a lacquered pole, two collars, a sash and its drum knot. */
export const POLE={y:1.985,z:-.035,half:.568};
/** Where the front corners of the skirt bend, down to the edge the hands take hold of. */
export const CORNER={x:.06,z:.078,at:[1.12,.70,.54],tip:.03} as const;
/** The trailing back: height and depth of its joints and of its free end, for one of its two chains. */
export const TRAIN={x:.155,at:[[1.12,-.068],[.56,-.095],[.22,-.19],[.03,-.43]]} as const;
const TURN=Math.PI*2,SIDES=[['L',1],['R',-1]] as const;
/** Black silk and hemp give back more lamp than colour: the sash and the black collar are closed a little (`cavity`), or a torch would turn them to tin. */
const CLOTH:Stuff={...SUMI,weave:.7,mottle:.6},LINING:Stuff={color:'#1f1b1d',rough:.80,weave:.3,mottle:.3},SASH:Stuff={color:'#28211c',rough:.56,weave:.22,mottle:.5,cavity:.70},COLLAR:Stuff={color:'#28211c',rough:.66,weave:.5,mottle:.4,cavity:.72},BACK_CREST:Stuff={...SHIRAKI,rough:.8,weave:.5,grain:0,mottle:.55},
 LACQUER:Stuff={color:'#3a1712',rough:.34,grain:.7,mottle:.3};
/** Half width, half depth and middle of the panel by height. */
const LEVELS=[[.03,.335,.110,-.02],[.50,.300,.095,-.006],[1.18,.268,.078,0],[1.46,.265,.075,0],[1.78,.270,.070,0],[2.00,.270,.050,0]] as const;
const level=(y:number)=>{let i=0;while(i<LEVELS.length-2&&y>LEVELS[i+1][0])i++;const a=LEVELS[i],b=LEVELS[i+1],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)] as const;};
const soft=(x:number,p:number)=>Math.sign(x)*Math.abs(x)**p;

/** The inner edge of the front, seen from the wearer's left; the right one is its mirror and lies underneath. */
export const lapelEdge=(y:number)=>y>1.60?mix(.030,.104,((y-1.60)/.40)**.92):mix(-.080,.030,(y-1.26)/.34);
/** 0 on the ridge, 1 in the valley of the long creases by which the cloth above the sash is drawn together. */
const gather=(x:number,y:number,back:boolean)=>(.5-.5*Math.cos(x*TURN/.098+(back?1.3:.4)+1.6*noise(y*2.1,x*4,back?5:1)))**1.5*mix(.3,1,noise(x*13,back?4:1));
/** Depth of the shoulder cloth at a point: a soft box that narrows until it lies over the pole. */
const shoulder=(x:number,y:number,back:boolean)=>{
 const [w,d]=level(y),t=Math.max(0,Math.min(1,(y-1.76)/.215)),s=Math.max(0,Math.min(1,(y-1.970)/.030)),rim=(1-Math.min(1,Math.abs(x/w))**3.2)**.3125;
 const deep=((d-.015)*(1-t)**.6*rim+.015*Math.sqrt(1-s*s)*mix(rim,1,smooth(1.68,1.76,y))),slack=(.013*(noise(x*24+3,y*3.1,back?7:2)-.5)+.006*(noise(x*60,y*7,back?3:9)-.5))*(1-t)+.019*smooth(1.88,1.54,y)*(.45-gather(x,y,back))+.006*smooth(1.60,1.50,y)-.022*smooth(1.485,1.44,y);
 return mix(0,POLE.z,smooth(1.70,1.98,y))+(back?-1:1)*(deep+slack);
};
export const frontAt=(x:number,y:number)=>shoulder(x,y,false);
/** Shoulder cloth hands over to the pole on top and to the lapel that can be turned open in front. */
const upperBind=(k:number):Bind=>p=>{
 const x=Math.abs(p.x),low=1-smooth(1.46,1.68,p.y),pole=smooth(1.88,1.97,p.y)*smooth(.115,.20,x),lapel=smooth(1.50,1.78,p.y)*(1-.55*smooth(1.78,1.98,p.y))*(1-smooth(.12,.22,k*p.x))*smooth(-.052,.044,p.z)*(1-pole);
 return [['spine',low],['chest',(1-low)*(1-pole)*(1-lapel)],['pole',pole],[k>0?'lapelL':'lapelR',(1-low)*lapel]];
};
/** Which hanging chain carries a point of the skirt. `a` is its bearing from the front, growing towards the side it belongs to. */
const skirtBind=(k:number,a:number,y:number):Weights=>{
 const low=smooth(.62,.06,y),front=1-smooth(mix(.42,.26,low),mix(1.35,1.05,low),a),back=smooth(1.70,2.62,a),side=Math.max(0,1-front-back),centre=back*.5*smooth(2.62,Math.PI,a),K=k>0?'L':'R',O=k>0?'R':'L';
 const top=smooth(1.03,1.075,y),c1=smooth(.60,.80,y),c2=smooth(.46,.62,y),out:[string,number][]=[['hips',top]],rest=1-top;
 if(front>0)out.push(['corner'+K,rest*front*c1],['corner'+K+'b',rest*front*(1-c1)*c2],['corner'+K+'c',rest*front*(1-c1)*(1-c2)]);
 if(side>0)out.push(['S'+K,rest*side]);
 const b1=smooth(.48,.64,y),b2=smooth(.15,.30,y);for(const [n,w] of [['B'+K,back-centre],['B'+O,centre]] as const)if(w>0)out.push([n,rest*w*b1],[n+'b',rest*w*(1-b1)*b2],[n+'c',rest*w*(1-b1)*(1-b2)]);
 return out;
};
/** Bones of everything that hangs. Hips, spine, chest and pole come first. */
export function robeBones(s:Sculpt){
 s.bone('pole','chest',[0,POLE.y,POLE.z]);s.bone('knot','spine',[0,1.44,-.09]);
 for(const [k,d] of SIDES){
  s.bone('swing'+k,'pole',[d*.40,POLE.y,POLE.z]);s.bone('sleeve'+k,'swing'+k,[d*.40,1.93,POLE.z]);s.bone('sleeve'+k+'b','sleeve'+k,[d*.40,1.57,-.03]);s.bone('lapel'+k,'chest',[d*.205,1.72,.045]);
  s.bone('corner'+k,'hips',[d*CORNER.x,CORNER.at[0],CORNER.z]);s.bone('corner'+k+'b','corner'+k,[d*CORNER.x,CORNER.at[1],.084]);s.bone('corner'+k+'c','corner'+k+'b',[d*CORNER.x,CORNER.at[2],.087]);
  s.bone('S'+k,'hips',[d*.27,1.12,0]);TRAIN.at.slice(0,3).forEach(([y,z],i)=>s.bone('B'+k+['','b','c'][i],i?'B'+k+['','b'][i-1]:'hips',[d*TRAIN.x,y,z]));
 }
}

const N=new THREE.Vector3(),T1=new THREE.Vector3(),T2=new THREE.Vector3(),P=new THREE.Vector3(),Q=new THREE.Vector3();
/** A sewn band between two edge lines, doubled over a thickness so that no edge is ever a sheet of paper. */
function band(s:Sculpt,outer:readonly Vec[],inner:readonly Vec[],thick:number,o:{steps:number;/** Leaves out the side that lies on the cloth in front, where nobody can look. */lined?:boolean;stuff:Stuff;bind:(t:number)=>Bind;shade?:(p:THREE.Vector3,u:number,v:number)=>number;blend?:Skin['blend']}){
 const line=(p:readonly Vec[])=>new THREE.CatmullRomCurve3(p.map(x=>new THREE.Vector3(...x)),false,'centripetal'),O=line(outer),I=line(inner);
 s.net({nu:6,nv:s.detail<.8?Math.round(o.steps*.7):o.steps,exact:true,closed:true,ends:[true,true],cut:o.lined?(u,v)=>u>.5&&u<.85&&Math.abs(v-.5)>.20:undefined,stuff:o.stuff,shade:o.shade,blend:o.blend,bind:(p,u,v)=>{const b=o.bind(v);return typeof b==='function'?b(p,u,v):b;},at:(u,v,out)=>{
  const i=Math.round(u*6)%6,w=[0,.5,1,1,.5,0][i],back=i>2?1:-1;O.getPoint(v,P);I.getPoint(v,Q);O.getTangent(v,T1);T2.copy(Q).sub(P);N.crossVectors(T2,T1).normalize();
  out.copy(P).addScaledVector(T2,w).addScaledVector(N,back*thick/2+(w===.5?thick*.30*back:0));}});
}

/** Rows of the skirt: up the inside of the doubled hem, round its padded roll, up the outside and over the tuck below the sash. */
const ROWS:readonly (readonly [number,number])[]=[[.16,-.013],[.036,-.013],[.028,-.006],[.034,.004],[.062,.006],[.11,0],[.18,0],[.27,0],[.37,0],[.48,0],[.59,0],[.70,0],[.81,0],[.92,0],[1.01,0],[1.075,.001],[1.083,.012],[1.125,.014],[1.20,.004]];
function skirt(s:Sculpt,k:(n:number)=>number){
 // Most of the columns stand in front, where the cloth is looked at.
 const dense=(u:number)=>u-.056*Math.sin(TURN*u);
 const under=(y:number)=>mix(.10,.38,smooth(.05,1.15,y)),over=(y:number)=>mix(.17,.44,smooth(.0,1.15,y)),bearing=(u:number,y:number)=>mix(under(y),-TURN-over(y),u);
 const row=(v:number)=>{const at=v*(ROWS.length-1),i=Math.min(ROWS.length-2,Math.floor(at)),a=ROWS[i],b=ROWS[i+1];return [mix(a[0],b[0],at-i),mix(a[1],b[1],at-i)] as const;};
 // Folds start at the hips, slant a little and run into each other; the deepest one falls beside the open edge.
 const fold=(u:number,y:number)=>(.5-.5*Math.cos(TURN*(u*12.6+.9*noise(u*5.3,3)+.16*Math.sin(y*2.1+u*11))))**1.3*mix(.50,1.05,noise(u*12.6,y*.8,7));
 s.net({nu:k(52),nv:k(ROWS.length-1),at:(u,v,out)=>{
  const [y,inset]=row(v),c=dense(u),edge=Math.max(0,.014-c,c-.986)/.014,q=c<.5?Math.max(c,.014):Math.min(c,.986),a=bearing(q,y),si=Math.sin(a),co=Math.cos(a),[w,d,mid]=level(y),x=w*soft(si,.88),z=d*soft(co,.62);
  const back=Math.max(0,-co),train=smooth(.46,.0,y)**1.7,low=smooth(1.08,.16,y),front=smooth(.80,.965,q)*low;
  N.set(x/(w*w),0,z/(d*d)).normalize();
  // The flap that lies underneath is smooth and keeps back, or it would come through the valleys of the upper one.
  const covered=q<.5?smooth(-over(y)-.10,-over(y)+.06,a):0,lift=mix(.076*(.60-fold(q,y)),-.016,covered)*low+inset+(q>.86?.012*smooth(.86,.93,q):-.004*smooth(.14,.07,q))-.011*edge+.030*front**2*smooth(.6,.05,y);
  // The trailing back gathers a little and lies flat on the boards behind it.
  out.set((x+N.x*lift)*(1-.16*back*train),y+(y>1.05?.012*Math.sin(a+.8):0),mid+z+N.z*lift-.32*back**1.4*train);
  const bite=noise(q*31+2,8.3),torn=smooth(.70,.86,bite)*.045+.010*noise(q*90,1.7);out.y+=torn*smooth(.20,.03,y)+.010*back*smooth(.12,.03,y);
  if(edge)out.x+=(u<.5?-1:1)*.024*edge;},stuff:CLOTH,bind:(p,u)=>{const a=bearing(dense(u),p.y);return a>-Math.PI?skirtBind(-1,-a,p.y):skirtBind(1,TURN+a,p.y);},
  shade:(p,u,v)=>v<.08?.8:mix(1.14,.08,fold(dense(u),p.y)*smooth(1.10,.75,p.y))*mix(.80,1,smooth(.02,.5,p.y))*(p.y>1.05&&p.y<1.080?.5:1),
  blend:[...hem({...CLOTH,weave:.3},{top:.30,wet:.4,tide:.55,seed:3}),
   // Dried mud, splashed up from the floor by feet that were in a hurry.
   [DORO_DRY,p=>.55*smooth(.56,.80,.7*noise(p.x*13+2,p.y*2.6,p.z*13)+.3*noise(p.x*37,p.y*9,p.z*37))*smooth(1.0,.30,p.y)],[LINING,(_p,_u,v)=>v<.07?1:0]]});
 // Under the sash the skirt is closed by a dark floor, so that nobody looks up into an empty tube.
 s.net({nu:k(16),nv:1,closed:true,ends:[false,true],stuff:KURO,bind:'hips',at:(u,v,out)=>{const a=u*TURN,r=v?.6:.97;out.set(Math.sin(a)*.262*r,1.16,Math.cos(a)*.072*r);}});
}

function upper(s:Sculpt,k:(n:number)=>number){
 for(const [,d] of SIDES){
  const spot=(u:number,v:number,out:THREE.Vector3)=>{
   const h=1-Math.abs(2*v-1),y=mix(1.27,2.0,1-(1-h)**1.35),back=v>.5,[w]=level(y),slit=smooth(1.48,1.52,y)*(1-smooth(1.70,1.74,y));
   const inner=back?.103*smooth(1.984,2.0,y)**.6:lapelEdge(y),x=mix(inner,w-.006*slit,u),z=shoulder(d*x,y,back);
   out.set(d*x,y-.003*Math.sin(x*23)*smooth(1.94,2,y),z+(back?-1:1)*(slit*.012*smooth(.8,1,u)+(d>0?.004:-.006)*(1-smooth(1.62,1.72,y))*(1-smooth(.4,.9,u)))-(back&&u<.09?.0025:0));
  };
  s.net({nu:k(10),nv:k(24),flip:d>0,at:spot,stuff:CLOTH,bind:upperBind(d),shade:(p,u,v)=>(v>.5&&u<.02?.45:1)*mix(1.08,.16,gather(p.x,p.y,v>.5)*smooth(1.90,1.58,p.y)),blend:dust((p,_u,v)=>smooth(1.965,1.995,p.y)*(.6+.4*Math.abs(2*v-1)),.5)});
  s.net({nu:k(12),nv:1,closed:true,ends:[false,true],stuff:KURO,bind:'chest',at:(u,v,out)=>{const a=u*TURN,r=v?.5:.96;out.set(d*(.005+.126*(1+Math.sin(a)*r)),1.472,Math.cos(a)*.066*r);}});
 }
}

function collars(s:Sculpt){
 const perp=(y:number)=>{const g=(lapelEdge(y+.01)-lapelEdge(y-.01))/.02,l=Math.hypot(1,g);return [-1/l,g/l] as const;},ys=[1.92,1.84,1.74,1.64,1.54,1.44,1.33];
 // `t` walks from the wearer's left front over the nape to the right front.
 const path=(reach:number,lift:(y:number)=>number,nape:readonly Vec[],stop:number)=>{
  const side=(d:number)=>ys.filter(y=>y>=stop).map(y=>{const [px,py]=perp(y),x=lapelEdge(y)+px*reach,yy=y+py*reach;return [d*x,yy,frontAt(d*x,Math.min(1.99,yy))+lift(yy)+(d>0?.005:-.007)*(1-smooth(1.62,1.74,y))] as Vec;});
  return [...side(1).reverse(),...nape,...[...nape].slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z] as Vec),...side(-1)];
 };
 const bind=(t:number):Bind=>upperBind(t<.5?1:-1),creased=(p:THREE.Vector3)=>mix(.80,1.05,noise(p.x*31,p.y*13,p.z*31));
 // The black collars go in behind the sash, the white ones behind the black where these cross.
 const under=(y:number)=>.012*smooth(1.478,1.44,y);
 band(s,path(-.056,y=>.006-under(y),[[.128,1.960,.036],[.132,1.988,.006],[.112,1.994,-.032],[.062,1.966,-.062],[0,1.950,-.069]],1.3),path(.004,y=>.010-under(y),[[.092,1.974,.052],[.096,2.006,.026],[.086,2.030,-.006],[.056,2.045,-.040],[0,2.050,-.060]],1.3),.010,{steps:35,lined:true,stuff:COLLAR,bind,shade:creased});
 band(s,path(-.010,y=>-.002-.024*smooth(1.70,1.60,y),[[.097,1.968,.044],[.100,1.996,.020],[.090,2.014,-.008],[.056,2.024,-.038],[0,2.026,-.056]],1.5),path(.047,y=>.001-.024*smooth(1.70,1.60,y),[[.064,1.986,.056],[.074,2.020,.034],[.070,2.044,.002],[.044,2.060,-.032],[0,2.064,-.050]],1.5),.012,{steps:35,stuff:KINU,bind,shade:p=>creased(p)*mix(.55,1,smooth(1.5,1.66,p.y)),
  // Where a neck would have rubbed it is brown with age, and nothing pale is left to be seen from behind.
  blend:[{...KINU,color:'#5d5347',mottle:.6},p=>Math.max(smooth(.022,-.030,p.z)*smooth(1.94,1.98,p.y),.45*smooth(.55,.85,noise(p.x*26,p.y*19,5)))]});
}

const crest=(s:Sculpt,k:(n:number)=>number,at:readonly [number,number],r:number,z:(x:number,y:number)=>number,out:number,stuff:Stuff,bind:Bind,picked=false)=>s.net({nu:k(14),nv:1,closed:true,ends:[true,false],flip:out>0,stuff,bind,
 shade:(p,_u,v)=>picked?.8+.5*Number(v>.8):mix(.62,1.06,noise(p.x*40,p.y*34,3))*(v>.9?.8:1),at:(u,v,p)=>{const a=u*TURN,q=r*mix(.93,1,v)*(1+.02*Math.sin(a*3+at[0]*9)),x=at[0]+Math.sin(a)*q,y=at[1]+Math.cos(a)*q;p.set(x,y,z(x,y)+out*(v>.99?.0015:.0052));}});

function sash(s:Sculpt,k:(n:number)=>number){
 // Wound tight by somebody else's hands: three turns, each lapping over the one above it, higher at one hip than at the other.
 const turns=[[0,-.008],[.02,.013],[.36,.006],[.345,.014],[.69,.007],[.675,.015],[.98,.009],[1,-.008]] as const;
 s.net({nu:s.detail<.8?20:29,nv:7,exact:true,closed:true,flip:true,stuff:SASH,bind:'spine',shade:(p,_u,v)=>[.5,1.05,.45,1.1,.45,1.1,.95,.5][Math.round(v*7)]*mix(.80,1.1,noise(p.x*5,p.y*40,p.z*5)),at:(u,v,out)=>{
  const a=u*TURN,i=Math.round(v*7),y=mix(1.18,1.46,turns[i][0])+.010*Math.sin(a+.6)+.007*Math.sin(a+[0,0,2.4,2.4,4.2,4.2,0,0][i])*Number(i>1&&i<6),[w,d]=level(y);
  const r=turns[i][1]+.003*(noise(u*17,i)-.5);out.set((w+r)*soft(Math.sin(a),.86),y,(d+r)*soft(Math.cos(a),.62));}});
 const cord=Array.from({length:17},(_,i)=>{const a=i/16*TURN+.35,[w,d]=level(1.32);return [(w+.017)*soft(Math.sin(a),.86),1.318+.012*Math.sin(a*1.0+2)-.006*Math.cos(a*3),(d+.017)*soft(Math.cos(a),.62)] as Vec;});
 s.limb(cord,[.0062],{around:4,steps:15,flat:.7,ends:[false,false],stuff:COLLAR,bind:'spine'});
 s.ball([.079,1.322,.106],[.017,.012,.010],{around:7,steps:4,stuff:COLLAR,bind:'spine'});
 for(const [x,l] of [[.071,.135],[.090,.105]])s.strand([[x,1.316,.107],[x+.002,1.27,.110],[x-.004,1.316-l,.103]],.0052,.0044,{steps:4,flat:.6,stuff:COLLAR,bind:'spine'});
 // The drum: one broad loop over a pad, its tail tucked up and hanging out below.
 const side:readonly (readonly [number,number])[]=[[1.40,-.080],[1.468,-.092],[1.478,-.128],[1.440,-.166],[1.360,-.184],[1.270,-.176],[1.204,-.150],[1.196,-.116],[1.236,-.100],[1.300,-.096]],path=new THREE.CatmullRomCurve3(side.map(([y,z])=>new THREE.Vector3(0,y,z)));
 const drum=(u:number,v:number,out:THREE.Vector3)=>{const t=Math.max(0,Math.min(1,(u-.06)/.88))*2-1,turned=Math.max(0,.06-u,u-.94)/.06;path.getPoint(v,out);path.getTangent(v,T1);const pinch=1-.05*Math.cos(v*7)*Math.abs(t),wide=.150-.006*Math.sin(v*5);
  out.x=t*wide*pinch-(t>0?1:-1)*.016*turned;const n=.004*(noise(u*9,v*6,3)-.5)-.010*turned-.010*t*t;out.y+=.012*t*Math.sin(v*3)-T1.z*n;out.z+=T1.y*n;};
 s.net({nu:k(9),nv:k(13),flip:true,at:drum,stuff:SASH,bind:'knot',shade:(p,_u,v)=>mix(.78,1.1,noise(p.x*5,p.y*50,p.z*50))*mix(1,.4,smooth(.72,.9,v))});
 for(const d of [1,-1])s.net({nu:1,nv:k(5),stuff:KURO,bind:'knot',flip:d<0,at:(u,v,out)=>out.set(d*.118,mix(1.21,1.455,v),mix(-.090,-.172+.10*Math.abs(v-.45)**2,u))});
 s.strip([[.006,1.225,-.108],[.008,1.17,-.122],[.010,1.095,-.121]],.285,{thick:.009,steps:5,curl:-.02,ragged:.03,stuff:SASH,bind:'knot'});
}

/** A sleeve is a flat bag: folded over the pole, sewn below, open towards the body and at the wrist. */
function sleeve(s:Sculpt,k:(n:number)=>number,d:number,torn:boolean){
 const K=d>0?'L':'R',bottom=torn?1.46:d>0?1.17:1.20,end=.532,seed=d>0?11:23,round=torn?.001:.055;
 const low=(x:number)=>{const c=Math.max(0,x-(end-round))/round;return bottom+round*(1-Math.sqrt(Math.max(0,1-c*c)))-.022*Math.sin(Math.PI*(x-.30)/.24)*(torn?0:1)+(torn?.075*(noise(x*29,seed)-.45)+.05*noise(x*83,seed):.004*noise(x*60,seed));};
 /** Drapery of a flat bag: two or three pipes of unequal width that start as small gathers on the pole, drift sideways and
  * deepen downwards. None of them sits in the middle, or the bag would look like an arm. The dyed crest is stiffer and stays flat. */
 const wave=(x:number,y:number)=>{const h=smooth(1.99,1.25,y)*(1-.96*Math.exp(-((x-.425)**2+(y-(torn?1.74:1.70))**2)/.0046)),q=(x-.32)/.22,way=TURN*(1.75*q+.26*Math.sin(TURN*q*.9+seed)+(d>0?.12:.62)+(1.9-y)*.55*(q-.35)+.55*noise(x*6,y*1.7,seed));return (.026*h*Math.sin(way)+.008*h*Math.sin(way*2.3+seed+y*3)+.0035*Math.sin(x*92+noise(x*30,seed)*4)*smooth(1.62,1.95,y))*smooth(.262,.32,x);};
 const half=(x:number,y:number)=>mix(.021,.0135,smooth(1.80,1.98,y))*mix(1,.25,smooth(low(x)+.05,low(x)+.004,y));
 const bind:Bind=p=>{const x=Math.abs(p.x),held=(1-smooth(.265,.325,x))*smooth(1.60,1.76,p.y),pole=smooth(1.90,1.965,p.y),b=1-smooth(1.44,1.68,p.y);return [['chest',held*(1-pole)],['pole',pole],['sleeve'+K,(1-pole)*(1-held)*(1-b)],['sleeve'+K+'b',(1-pole)*(1-held)*b]];};
 /** Inner edge: sewn to the shoulder above, drawn away from the panel by its own weight below. */
 const inner=(y:number)=>mix(.330,.258,smooth(1.640,1.745,y))-.010*smooth(1.74,1.78,y);
 const spot=(u:number,v:number,out:THREE.Vector3)=>{
  const h=1-Math.abs(2*u-1),back=u>.5,turned=Math.max(0,.045-v,v-.955)/.045,q=Math.max(0,Math.min(1,(v-.045)/.91)),top=POLE.y+.0135;let y=mix(bottom,top,1-(1-h)**1.12);
  const x0=mix(inner(y),end,q);const b=low(x0);y=mix(b,top,Math.max(0,(y-bottom)/(top-bottom)));const x=mix(inner(y),end+.004*smooth(1.75,1.97,y),q),s1=Math.max(0,(y-1.9715)/.027);
  // Turned-in edges have a thickness; the wrist is sewn shut below a hand's opening.
  const shut=smooth(.86,1,q)*(1-smooth(top-.27,top-.23,y)),t=half(x,y)*Math.sqrt(Math.max(0,1-Math.min(1,s1)**2))*mix(1,.3,shut)*mix(1,smooth(.25,.285,x)*.85+.15,smooth(1.72,1.77,y))-.0105*turned;
  const X=x-(q>.5?1:-1)*.014*turned;out.set(d*X,y,mix(-.030,POLE.z,smooth(1.7,1.98,y))+wave(X,y)+(back?-1:1)*t);
 };
 s.net({nu:k(torn?20:28),nv:k(14),closed:true,flip:d<0,at:spot,stuff:CLOTH,bind,shade:(p,u)=>mix(.18,1.12,smooth(-.024,.022,wave(Math.abs(p.x),p.y)*(u>.5?-1:1)))*mix(.9,1.05,noise(p.x*13,p.y*3,p.z*13)),
  blend:[[LINING,(_p,_u,v)=>v<.02||v>.98?1:0],[{...CLOTH,rough:.55,wet:.15},p=>.8*(1-smooth(bottom+.02,bottom+.09+.05*noise(p.x*21,seed),p.y))],dust(p=>smooth(1.975,1.997,p.y),.45)]});
 s.net({nu:1,nv:k(6),stuff:KURO,bind,at:(u,v,out)=>{const x=.352,y=mix(low(x)+.012,1.955,v);out.set(d*(x+(y>1.68?-.05:0)),y,-.030+wave(x,y)+(u-.5)*2*half(x,y)*.78);}});
 crest(s,k,[d*.425,torn?1.74:1.70],.041,(x,y)=>mix(-.030,POLE.z,smooth(1.7,1.98,y))+wave(Math.abs(x),y)-half(Math.abs(x),y),-1,BACK_CREST,bind);
 // Threads from the lower edge: the nearest thing to a visitor who holds his breath as it passes.
 const r=dice(seed+2);for(let i=0,n=torn?s.many(13):s.many(7);i<n;i++){const x=mix(.345,.505,r()),y=low(x),z=-.030+wave(x,y),l=(torn?.05:.022)+.055*r()**2;s.strand([[d*x,y+.008,z],[d*(x+.008*(r()-.5)),y-l*.5,z+.012*(r()-.5)],[d*(x+.026*(r()-.5)),y-l,z+.02*(r()-.5)]],.0016,.0007,{steps:3,flat:1,stuff:SUMI,bind});}
}

/** Black-red lacquer over old wood, rubbed through where the sleeves hang, both ends sawn off and split. */
function pole(s:Sculpt){
 const {y,z,half}=POLE,worn=(p:THREE.Vector3)=>smooth(.30,.40,Math.abs(p.x))*smooth(.25,.7,noise(p.x*38,p.y*60,p.z*60)+.25*smooth(.5,.56,Math.abs(p.x)))+smooth(.515,.545,Math.abs(p.x));
 s.limb([[-half+.055,y,z],[-.2,y-.0015,z],[0,y+.001,z],[.2,y-.001,z],[half-.055,y,z]],[.0112,.0108,.0110,.0106,.0112],{around:7,steps:8,stuff:LACQUER,bind:'pole',blend:[KOBOKU,worn]});
 for(const [,d] of SIDES)for(const [dy,dz,long,open] of [[.0050,.0022,0,.0026],[-.0044,-.0030,-.011,-.0034],[.0008,-.0074,-.024,-.0006]])
  s.limb([[d*(half-.075),y+dy*.7,z+dz*.7],[d*(half-.030),y+dy+open*.4,z+dz],[d*(half+long),y+dy+open,z+dz*1.25]],[.0062,.0060,.0036],{around:5,steps:2,flat:.72,stuff:KOBOKU,bind:'pole',blend:[SHIRAKI,(p)=>smooth(half-.035,half+.0,Math.abs(p.x))]});
}

export function robe(s:Sculpt,variant:number){
 // Phones get a coarser cut of the same cloth.
 const fine=s.detail<.8?.86:1,k=(n:number)=>Math.max(1,Math.round(n*fine)),second=variant%2===1;
 skirt(s,k);upper(s,k);collars(s);sash(s,k);pole(s);
 for(const [,d] of SIDES)sleeve(s,k,d,second&&d>0);
 for(const [,d] of SIDES)crest(s,k,[d*.166,1.80],.045,(x,y)=>frontAt(x,y),1,second&&d<0?{...KURO,rough:.98}:KINU,upperBind(d),second&&d<0);
 crest(s,k,[0,1.905],.043,(x,y)=>shoulder(x,y,true)-.002,-1,BACK_CREST,'chest');
}

import * as THREE from 'three';
import {HADA,HADA_K,KURO,DORO_DRY,dust} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {dice,handOver,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** He is modelled in the posture he is seen in most: on toes and palms, hips high, head hanging. Whatever stays in that
 * posture is therefore undistorted, and the baked shadow under him is the right one. */
export const JOINT={hips:[0,.73,-.30],spine:[0,.69,-.17],chest:[0,.615,-.03],neck:[0,.50,.135],head:[0,.455,.215]} as const satisfies Record<string,Vec>;
export const SHOULDER:Vec=[.165,.468,.10],HIP:Vec=[.088,.705,-.30],ARM=[.27,.26] as const,LEG=[.38,.40] as const;
export const ELBOW_POLE:Vec=[.85,.35,-.75],KNEE_POLE:Vec=[.55,0,1];
/** Work cloth, the same soaked through, bare skin that never dries, a dirty cord. */
export const CLOTH:Stuff={color:'#2e2a24',rough:.90,weave:1,mottle:.4},SOAKED:Stuff={...CLOTH,rough:.42,wet:.42},SKIN:Stuff={...HADA,rough:.42,wet:.4},SOLE:Stuff={...HADA_K,rough:.42,wet:.6,grain:.62},CORD:Stuff={color:'#5a4b3a',rough:.92,weave:.6,grain:.3,mottle:.7};
const LINING:Stuff={...KURO,mottle:.2},STUBBLE:Stuff={color:'#37322d',rough:.60,wet:.3,mottle:.3},WORN:Stuff={...HADA,rough:.30,wet:.45,mottle:.15};
/** Left is +1. */
export const SIDES=[['L',1],['R',-1]] as const;
export const mirror=([x,y,z]:Vec,side:number):Vec=>[x*side,y,z];
/** Fewer squares on phones than the toolkit takes away by itself. */
export const lean=(s:Sculpt)=>s.detail<1?.86:1;
/** Middle joint of a limb whose ends are known. The solver finds the same place, so the modelled and the solved posture agree. */
export const bend=(from:Vec,to:Vec,[a,b]:readonly [number,number],pole:Vec):Vec=>{
 const s=new THREE.Vector3(...from),n=new THREE.Vector3(...to).sub(s),far=Math.min(a+b-1e-4,n.length());n.normalize();const p=new THREE.Vector3(...pole);p.addScaledVector(n,-p.dot(n)).normalize();
 const cos=(a*a+far*far-b*b)/(2*a*far);s.addScaledVector(n,a*cos).addScaledVector(p,a*Math.sqrt(1-cos*cos));return [s.x,s.y,s.z];
};
/** A smooth line through values at uneven stops. */
const track=(stops:readonly number[],values:readonly number[])=>{
 const last=values.length-1,slope=values.map((_,i)=>{const a=Math.max(0,i-1),b=Math.min(last,i+1);return (values[b]-values[a])/(stops[b]-stops[a]);});
 return (t:number)=>{let i=0;while(i<last-1&&t>stops[i+1])i++;const h=stops[i+1]-stops[i],q=(t-stops[i])/h,q2=q*q,q3=q2*q;return (2*q3-3*q2+1)*values[i]+(q3-2*q2+q)*h*slope[i]+(3*q2-2*q3)*values[i+1]+(q3-q2)*h*slope[i+1];};
};
/** Height and depth of the middle line, half width, and how far the section reaches to the belly and to the back. */
type Row=readonly [y:number,z:number,wide:number,belly:number,back:number];
export type Hull={/** Point at a bearing (0 belly, a quarter turn his left, half a turn the back), a share of the length and a height above the surface. */at:(bearing:number,v:number,lift:number,out:THREE.Vector3)=>THREE.Vector3;length:number};
/** A trunk swept along a line that lies in his middle plane; belly and back are given separately because neither is round. */
export const hull=(rows:readonly Row[],square=1):Hull=>{
 const stops=[0];for(let i=1;i<rows.length;i++)stops.push(stops[i-1]+Math.hypot(rows[i][0]-rows[i-1][0],rows[i][1]-rows[i-1][1]));const length=stops.at(-1)!,share=stops.map(s=>s/length),[y,z,wide,belly,back]=[0,1,2,3,4].map(k=>track(share,rows.map(r=>r[k])));
 return {length,at:(a,v,lift,out)=>{
  const ty=y(Math.min(1,v+.01))-y(Math.max(0,v-.01)),tz=z(Math.min(1,v+.01))-z(Math.max(0,v-.01)),l=Math.hypot(ty,tz),si=Math.sin(a),co=Math.cos(a),s=Math.sign(si)*Math.abs(si)**square,c=Math.sign(co)*Math.abs(co)**square,deep=c*((co>0?belly(v):back(v))+lift);
  return out.set(s*(wide(v)+lift),y(v)-tz/l*deep,z(v)+ty/l*deep);}};
};
const JACKET=hull([[.690,-.235,.116,.080,.078],[.664,-.170,.110,.074,.064],[.633,-.095,.122,.088,.074],[.597,-.012,.138,.106,.088],[.556,.058,.142,.098,.090],[.520,.112,.112,.074,.066],[.495,.146,.074,.054,.050],[.483,.160,.064,.050,.046]],.86);
const SEAT=hull([[.688,-.418,.030,.022,.022],[.692,-.408,.078,.056,.058],[.708,-.376,.118,.088,.086],[.722,-.330,.132,.098,.092],[.712,-.275,.126,.090,.086],[.690,-.228,.110,.076,.074],[.672,-.180,.09,.06,.05]],.92);
const TRUNK:Bind=handOver(['hips','spine','chest','neck'],[-.205,-.065,.135],.05,'z');
const PI=Math.PI,TAU=PI*2,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),v3=()=>new THREE.Vector3();
/** Bearing and share of the jacket's length, laid out flat in metres so that creases keep their width. */
const flat=(a:number,v:number):[number,number]=>[wrap(a-PI)*.128,v*JACKET.length];
const flatLine=(points:readonly (readonly [number,number])[])=>points.map(([a,v])=>[a*.128,v*JACKET.length] as const);
/** The cord that ties the sleeves back: over one shoulder, across the back, under the other arm. Bearings count from the spine. */
const cordOf=(side:number)=>[[side*-2.15,.60],[side*-2.05,.86],[side*-1.15,.965],[side*-.52,.86],[side*-.04,.715],[side*.62,.60],[side*1.30,.475],[side*1.95,.43],[side*2.5,.50]] as const;
/** What the cloth does between hip and armpit: five drawn folds a side, the shoulder blades under it, the cord biting in. */
const creased=(a:number,v:number,cords:readonly number[])=>{
 const [x,y]=flat(a,v),pull=(p:readonly (readonly [number,number])[],w:number,d:number)=>d*line(x,y,flatLine(p),w,true);let h=0;
 for(const d of [1,-1]){const k=d>0?0:.035;
  h+=pull([[d*.22,.02],[d*.62,.30+k],[d*1.05,.66]],.020,.0085)+pull([[d*.68,.0],[d*.98,.34],[d*1.22,.70-k]],.019,.0105)+pull([[d*1.10,.03+k],[d*1.34,.36],[d*1.46,.70]],.021,.010)+pull([[d*1.62,.0],[d*1.72,.32],[d*1.62,.66+k]],.022,.011)+pull([[d*2.25,.05],[d*2.18,.34+k],[d*1.86,.64]],.026,.012);
  h+=.015*mound(x,y,d*.066,.76*JACKET.length+k*.1,.056,.082,d*-.30)+.006*line(x,y,flatLine([[d*.30,.66+k],[d*.52,.80],[d*.80,.88]]),.016,true);}
 h-=.007*line(x,y,flatLine([[0,.06],[.03,.45],[0,.80]]),.030,true)+.0;
 for(const side of cords)h-=.0085*line(x,y,flatLine(cordOf(side)),.024)-.0035*line(x,y,flatLine(cordOf(side).map(([p,q])=>[p,q-.055] as const)),.022);
 return h+.006*(noise(x*19+4,y*13,2.2)-.5);
};
/** A flat ribbon of doubled cloth lying on the jacket: collar and belt. */
const band=(s:Sculpt,path:(t:number)=>readonly [number,number],o:{width:(t:number)=>number;thick:number;lift:number;steps:number;closed?:boolean;stuff:Stuff;shade?:(t:number)=>number})=>{
 const p=v3(),q=v3(),r=v3(),n=v3(),side=v3(),tan=v3(),step=.004;
 s.net({nu:6,nv:o.steps,exact:s.detail>=1,closed:true,ends:o.closed?undefined:[true,true],stuff:o.stuff,bind:TRUNK,shade:(_p,_u,v)=>o.shade?.(v)??1,at:(u,v,out)=>{
  const [a,w]=path(v),[b,x]=path(v+step);JACKET.at(a,w,o.lift,p);JACKET.at(b,x,o.lift,q);JACKET.at(a,w,o.lift+.01,r);n.subVectors(r,p).normalize();tan.subVectors(q,p).normalize();side.crossVectors(tan,n).normalize();
  // A doubled band is thickest along its fold and lies a little open there.
  const k=Math.round(u*6)%6,across=[-.5,.05,.5,.47,.05,-.46][k],up=[.35,.62,.5,-.5,-.5,-.5][k];out.copy(p).addScaledVector(side,across*o.width(v)).addScaledVector(n,up*o.thick);}});
};
/** Frayed thread ends: a few short, bent, uneven fibres. */
export const fray=(s:Sculpt,from:Vec,to:Vec,seed:number,o:{stuff:Stuff;bind:Bind;thick?:number;sag?:number})=>{const r=dice(seed),k=o.thick??.0011,b=(o.sag??.012);s.strand([from,[mix(from[0],to[0],.5)+(r()-.5)*b,mix(from[1],to[1],.5)+(r()-.5)*b,mix(from[2],to[2],.5)+(r()-.5)*b],to],k,k*.45,{steps:2,flat:1,stuff:o.stuff,bind:o.bind});};

export function trunk(s:Sculpt,variant:number){
 const k=lean(s),cords=variant?[1]:[1,-1],p=v3();
 const soaked=(q:THREE.Vector3)=>smooth(.60,.50,q.y+.05*noise(q.x*11,q.z*11,3))*smooth(-.26,-.12,q.z);
 s.net({nu:42*k,nv:21*k,closed:true,flip:true,stuff:CLOTH,bind:TRUNK,
  blend:[[SOAKED,soaked],[LINING,(_q,u,v)=>{const a=Math.abs(wrap(u*TAU));return smooth(.10+.95*Math.max(0,v-.12),.02+.95*Math.max(0,v-.12),a)*smooth(.16,.24,v);}],dust((_q,u)=>smooth(-.55,-.95,Math.cos(u*TAU)),.30)],
  shade:(_q,u,v)=>{const h=creased(u*TAU,v,cords);return mix(.62,1.12,smooth(-.008,.012,h));},
  at:(u,v,out)=>{const a=u*TAU;JACKET.at(a,v,creased(a,v,cords)*smooth(0,.05,v)*smooth(1,.93,v),out);}});
 // The jacket's tail: lies on the seat behind, falls free from the belt in front, slit at both hips.
 const slit=(u:number,v:number)=>v>.42&&Math.min(Math.abs(u-.262),Math.abs(u-.742))<.012+.018*v;
 s.net({nu:40*k,nv:8*k,closed:true,flip:true,stuff:CLOTH,bind:tailBind,cut:slit,blend:[[SOAKED,(q,_u,v)=>.8*smooth(.25,1,v)*smooth(.35,.6,noise(q.x*13,q.y*9,q.z*13))],[DORO_DRY,(q,_u,v)=>.40*smooth(.72,.80,v+.12*noise(q.x*21,q.z*21))*smooth(.98,.86,v)]],
  shade:(_q,u,v)=>mix(.60,1.05,smooth(-.6,.9,Math.sin(u*TAU*7+2*Math.sin(u*TAU*2)+v)))*(v>.93?.5:1),at:(u,v,out)=>tail(u*TAU,v,0,out)});
 const r=dice(11+variant);for(let i=0;i<s.many(14);i++){const a=r()*TAU;tail(a,.86,.002,p);const from:Vec=[p.x,p.y,p.z];tail(a+.06*(r()-.5),.86,.002,p);fray(s,from,[p.x+(r()-.5)*.012,p.y-.012-.012*r(),p.z-.010*r()],i+40,{stuff:CLOTH,bind:tailBind,thick:.0013});}
 band(s,t=>[t*TAU+.3,.035+.012*Math.sin(t*TAU+1)],{width:t=>.034+.006*Math.sin(t*31),thick:.013,lift:.006,steps:26*k,closed:true,stuff:{...KURO,rough:.8},shade:t=>.75+.35*Math.sin(t*47)**2});
 // Collar, left over right, standing off the nape where the head pulls it open.
 const collar=[[.42,.02],[.30,.22],[-.10,.40],[-.62,.66],[-1.25,.90],[-2.2,.985],[-PI,1.0]] as const,t7=collar.map((_,i)=>i/12),ca=track([...t7,...collar.slice(0,-1).map((_,i)=>(i+7)/12)],[...collar.map(c=>c[0]),...collar.slice(0,-1).reverse().map((c,i)=>-TAU-c[0]+(i>3?.38*(i-3):0))]),cv=track([...t7,...collar.slice(0,-1).map((_,i)=>(i+7)/12)],[...collar.map(c=>c[1]),...collar.slice(0,-1).reverse().map(c=>c[1])]);
 band(s,t=>[ca(Math.min(1,t)),Math.min(.985,cv(Math.min(1,t)))],{width:()=>.036,thick:.011,lift:.007,steps:30*k,stuff:{...CLOTH,color:'#262320'},shade:t=>.9+.15*Math.sin(t*60)});
 for(const side of cords){const points=cordOf(side).map(([a,v])=>{JACKET.at(a+PI,v,creased(a+PI,v,cords)+.0045,p);return [p.x,p.y,p.z] as Vec;});
  s.limb(points,[.0056,.0052,.0058,.0054,.0060,.0054,.0056,.0052],{around:5,steps:26,stuff:CORD,bind:TRUNK,shade:(_q,u,v)=>.62+.5*Math.abs(Math.cos((u*TAU+v*150)))});}
 if(variant){const a=cordOf(-1)[2],q=v3();JACKET.at(a[0]+PI,a[1],.006,p);JACKET.at(a[0]+PI+.10,a[1]-.17,.012,q);s.limb([[p.x,p.y,p.z],[(p.x+q.x)/2,(p.y+q.y)/2+.012,(p.z+q.z)/2],[q.x,q.y,q.z]],[.0056,.0052,.0068],{around:5,steps:5,stuff:CORD,bind:TRUNK});for(let i=0;i<4;i++)fray(s,[q.x,q.y,q.z],[q.x+.012*(i-1.5),q.y+.004,q.z-.026],i+70,{stuff:CORD,bind:TRUNK});}
 // Seat of the trousers.
 s.net({nu:26*k,nv:11*k,closed:true,flip:true,ends:[true,true],stuff:CLOTH,bind:'hips',blend:[SOAKED,q=>.7*smooth(.70,.60,q.y+.05*noise(q.x*9,q.z*9))],shade:(_q,u,v)=>1-.45*line((u-.5)*.7,v*.24,[[0,0],[.004,.05],[0,.11]],.014),
  at:(u,v,out)=>{const a=u*TAU;SEAT.at(a,v,-.016*line((u-.5)*.7,v*.24,[[0,0],[.004,.05],[0,.11]],.030)+.006*(noise(Math.sin(a)*3+7,Math.cos(a)*3,v*5)-.5),out);}});
}
/** The free part of the jacket below the belt. The last row turns inwards: a doubled edge, not a sheet of paper. */
const tail=(a:number,v:number,lift:number,out:THREE.Vector3)=>{
 const inside=v>.94,w=Math.min(1,inside?.80:v/.88),front=smooth(-.15,.75,Math.cos(a)),fold=.0065*Math.sin(a*7+2*Math.sin(a*2)+w)+.004*Math.sin(a*12+3),ragged=.022*(noise(Math.sin(a)*6+3,Math.cos(a)*6,4.4)-.4)+(Math.sin(a)>0?.016:0),off=.014+lift+fold*smooth(.05,.6,w)-(inside?.010:0),from=out;
 SEAT.at(a,mix(.90,.27,w)-ragged*1.6*w,off+.012*w,from);const y=from.y,z=from.z,x=from.x;
 // In front nothing carries it: it hangs straight down from the belt.
 SEAT.at(a,.88,off,from);const fall=w*(.135+ragged);out.set(mix(x,from.x*(1+.10*w),front),mix(y,from.y-fall,front),mix(z,from.z-.02*w,front));return out;
};
export const TAILS=[['tailF',.35,[.05,.61,-.225],[.055,.475,-.245]],['tailG',-.35,[-.05,.61,-.225],[-.055,.47,-.245]],['tailL',2.5,[.07,.775,-.25],[.085,.745,-.41]],['tailR',-2.5,[-.07,.775,-.25],[-.085,.735,-.415]]] as const;
const tailBind:Bind=q=>{const down=smooth(-.225,-.33,q.z),low=smooth(.63,.55,q.y),l=smooth(-.05,.05,q.x);const front=low*smooth(-.36,-.30,q.z),back=down*(1-low);return [['hips',Math.max(.0,1-front-back)],['tailF',front*l],['tailG',front*(1-l)],['tailL',back*l],['tailR',back*(1-l)]];};

/** Trouser leg, shin and sleeve and arm of one side. `knee`, `elbow` and the ends are resting joints. */
export function limbs(s:Sculpt,side:number,j:{knee:Vec;ankle:Vec;elbow:Vec;wrist:Vec},variant:number){
 const q=lean(s),K=side>0?'L':'R',at=(a:Vec,b:Vec,t:number,off:Vec=[0,0,0]):Vec=>[mix(a[0],b[0],t)+off[0]*side,mix(a[1],b[1],t)+off[1],mix(a[2],b[2],t)+off[2]],hip=mirror(HIP,side),{knee,ankle,elbow,wrist}=j,shoulder=mirror(SHOULDER,side),seed=side>0?3:8;
 // The leg of the trousers is gathered behind the knee and stiff with water in front of it.
 const short=variant===1,hemAt=short?at(hip,knee,.80):at(knee,ankle,.20);
 const leg=short?[{at:at(hip,knee,-.06,[-.012,.012,-.03]),rx:.066,rz:.072},{at:at(hip,knee,.18,[-.002,-.004,-.014]),rx:.079,rz:.084},{at:at(hip,knee,.46,[0,-.002,-.004]),rx:.070,rz:.074},{at:at(hip,knee,.70),rx:.066,rz:.069},{at:hemAt,rx:.069,rz:.071},{at:at(hip,knee,.795),rx:.060,rz:.062},{at:at(hip,knee,.70),rx:.050,rz:.052}]
  :[{at:at(hip,knee,-.06,[-.012,.012,-.03]),rx:.066,rz:.072},{at:at(hip,knee,.18,[-.002,-.004,-.014]),rx:.078,rz:.083},{at:at(hip,knee,.50,[0,-.002,-.006]),rx:.068,rz:.073},{at:at(hip,knee,.84,[0,.0,-.006]),rx:.060,rz:.064},{at:at(knee,ankle,.03,[0,0,-.006]),rx:.057,rz:.062},{at:hemAt,rx:.066,rz:.068},{at:at(knee,ankle,.195),rx:.058,rz:.060},{at:at(knee,ankle,.10),rx:.046,rz:.048}];
 const cut=[.0,0],bones=['hips','thigh'+K,'shin'+K],rag=(v:number,p:THREE.Vector3)=>{if(v>.80&&v<.94)p.y+=.016*(noise(p.x*40+seed,p.z*40,v)-.5);};void cut;
 s.loft(leg,{around:17*q,steps:15*q,folds:{depth:.10,count:7,seed,from:.12,to:.95,twist:1.6,sharp:.85},stuff:CLOTH,push:(p,_u,v)=>rag(v,p),bind:handOver(short?bones.slice(0,2):bones,short?[.09]:[.075,.60],short?.06:.075,'v'),
  blend:[[SOAKED,(p,_u,v)=>smooth(.44,.36,p.y+.05*noise(p.x*14,p.z*14,seed))*smooth(.98,.9,v)],[DORO_DRY,p=>{const e=.44+.05*(noise(p.x*14,p.z*14,seed)-.5);return .45*smooth(e-.012,e,p.y)*smooth(e+.022,e+.004,p.y);}],[LINING,(_p,_u,v)=>smooth(.90,.93,v)]]});
 // Shin: a sharp edge in front, a thin wet calf behind.
 const bare=short?[{at:at(hip,knee,.60),r:.046},{at:at(hip,knee,.86),r:.046},{at:at(knee,ankle,0,[0,0,-.004]),r:.047}]:[];
 const shin=[...bare,{at:at(knee,ankle,.10),r:.044},{at:at(knee,ankle,.26,[0,.004,-.010]),r:.046},{at:at(knee,ankle,.46,[0,.002,-.008]),r:.039},{at:at(knee,ankle,.74),r:.0275},{at:at(knee,ankle,.93),r:.0265},{at:at(knee,ankle,1.06),r:.024}],n=shin.length-1,start=short?.42:0;
 s.loft(shin.map(({at,r})=>({at,rx:r*.90,rz:r*1.08})),{around:12*q,steps:(short?14:10)*q,ends:[false,true],stuff:SKIN,bind:short?handOver(['thigh'+K,'shin'+K,'foot'+K],[.34,.93],.07,'v'):handOver(['shin'+K,'foot'+K],[.90],.06,'v'),
  push:(p,u,v)=>{const a=wrap(u*TAU),front=Math.max(0,Math.cos(a))**6*smooth(start,start+.2,v)*smooth(.95,.7,v);p.z+=.005*front;const m=line(v,0,[[.915,0]],.055);p.x+=Math.sign(Math.sin(a))*.0055*m*Math.abs(Math.sin(a))**3;},
  shade:(_p,u,v)=>1-.25*Math.max(0,Math.cos(wrap(u*TAU)+.35*Math.sin(v*9)))**9+.10*Math.abs(Math.sin(u*TAU))**5,blend:[HADA_K,(p,_u,v)=>.7*smooth(.75,1,v)+.4*smooth(.4,.7,noise(p.x*26,p.y*14,p.z*26))]});void n;
 // Sleeve, drawn up by the cord and bunched in rings above the elbow, open towards it; a cap closes it from inside.
 const inner:Vec=[.085*side,.545,.072];
 s.loft([{at:inner,rx:.052,rz:.058},{at:[.135*side,.507,.090],rx:.060,rz:.066},{at:at(shoulder,elbow,.05,[.004,.002,0]),rx:.060,rz:.062},{at:at(shoulder,elbow,.24),rx:.056,rz:.058},{at:at(shoulder,elbow,.44),rx:.054,rz:.056},{at:at(shoulder,elbow,.60+.03*side),rx:.062,rz:.066},{at:at(shoulder,elbow,.605+.03*side),rx:.054,rz:.058},{at:at(shoulder,elbow,.50),rx:.030,rz:.032}],
  {around:16*q,steps:15*q,ends:[true,true],folds:{depth:.12,count:6,seed:seed+2,from:.2,to:.93,twist:2.2},stuff:CLOTH,bind:handOver(['chest','arm'+K],[.30],.13,'v'),
   push:(p,u,v)=>{const ring=smooth(.32,.45,v)*smooth(.86,.74,v)*Math.sin(v*62+1.4*Math.sin(u*TAU+seed)+seed);p.y+=.0045*ring;p.x+=side*.0035*ring;if(v>.74&&v<.90)p.addScaledVector(DOWN,.012*(noise(u*17+seed,v)-.5));},
   shade:(_p,u,v)=>1-.35*smooth(.32,.45,v)*smooth(.86,.74,v)*(.5-.5*Math.sin(v*62+1.4*Math.sin(u*TAU+seed)+seed)),blend:[[SOAKED,(p,_u,v)=>.9*smooth(.55,.80,v+.2*(noise(p.x*17,p.y*17,p.z*17)-.5))],[LINING,(_p,_u,v)=>smooth(.86,.89,v)]]});
 // Arm: two bones and what moves them, hardly any flesh.
 s.loft([{at:at(shoulder,elbow,.36),rx:.031,rz:.034},{at:at(shoulder,elbow,.66),rx:.031,rz:.035},{at:at(shoulder,elbow,.90),rx:.028,rz:.031},{at:elbow,rx:.0285,rz:.031},{at:at(elbow,wrist,.16),rx:.032,rz:.0325},{at:at(elbow,wrist,.40),rx:.030,rz:.0275},{at:at(elbow,wrist,.72),rx:.0225,rz:.0195},{at:at(elbow,wrist,.94),rx:.0235,rz:.0170},{at:at(elbow,wrist,1.08),rx:.022,rz:.0150}],
  {around:12*q,steps:17*q,ends:[false,true],stuff:SKIN,bind:handOver(['arm'+K,'fore'+K,'hand'+K],[.40,.955],.055,'v'),
   push:(p,u,v)=>{const a=wrap(u*TAU);const point=line(v,0,[[.40,0]],.10)*Math.max(0,-Math.cos(a-side*.6))**3;p.addScaledVector(BACK,.011*point);const cords=smooth(.60,.82,v)*(Math.abs(Math.cos(a*1.5))**8);p.addScaledVector(BACK,.0025*cords*Math.sign(-Math.cos(a)));},
   shade:(_p,u,v)=>{const a=wrap(u*TAU);return 1+.16*smooth(.55,.8,v)*Math.cos(a*6)-.22*line(v,0,[[.36,0]],.05);},blend:[HADA_K,(p,_u,v)=>.55*smooth(.36,.7,noise(p.x*24+seed,p.y*13,p.z*24))+.35*line(v,0,[[.40,0]],.08)]});
}
const DOWN=new THREE.Vector3(0,-.75,.35),BACK=new THREE.Vector3(0,.35,-.93);

/** Middle of the skull and its own directions while it hangs: crown ahead, face to the floor. */
const SKULL=v3().set(0,.420,.302),CROWN=v3().set(0,-.13,.9915),FACE=v3().set(0,-.9915,-.13);
/** Bearings of the net's lines: close together where the seam runs, wide apart over the ears. */
const seamed=(count:number)=>{const half=Math.max(8,Math.round(count/2)),out:number[]=[0,.028,.062];for(let i=3;i<half-2;i++)out.push(mix(.062,PI-.062,smooth(0,1,(i-2)/(half-4))*.25+.75*(i-2)/(half-4)));out.push(PI-.062,PI-.028,PI);return [...out,...out.slice(1,-1).reverse().map(a=>TAU-a),TAU];};
export function head(s:Sculpt){
 const q=lean(s)*Math.sqrt(s.detail),lines=seamed(38*q),nv=Math.round(27*q),bone=handOver(['chest','neck','head'],[.30,.80],.16,'v');
 // Neck: long, two cords beside the spine and the first bone of the back standing out between them.
 s.loft([{at:[0,.522,.105],rx:.056,rz:.050},{at:[0,.498,.148],rx:.047,rz:.045},{at:[0,.470,.196],rx:.0425,rz:.045},{at:[0,.448,.236],rx:.045,rz:.050},{at:[0,.436,.262],rx:.046,rz:.052}],{around:16*lean(s),steps:10*lean(s),stuff:SKIN,bind:bone,
  push:(p,u,v)=>{const a=wrap(u*TAU-PI);p.addScaledVector(FACE,-.0060*(line(a,0,[[.42,0]],.30)+line(a,0,[[-.42,0]],.30))-.0075*line(a,0,[[0,0]],.26)*line(v,0,[[.22,0]],.13)+.004*line(a,0,[[0,0]],.24)*smooth(.35,.6,v));},shade:(_p,u)=>{const a=wrap(u*TAU-PI);return 1-.30*line(a,0,[[0,0]],.22);},blend:[HADA_K,(_p,_u,v)=>.6*smooth(.55,.0,v)]});
 /** Seam, scalp and the face that has been rubbed away. x to his left, h towards the crown, f towards the face, in metres. */
 const seam=(h:number)=>.0022*Math.sin(h*96)+.0016*Math.sin(h*37+1);
 const shape=(a:number,v:number,out:THREE.Vector3)=>{
  const b=(v-.5)*PI,c=Math.cos(b)**.88,h=Math.sin(b)*(b>0?.104:.112);let x=Math.sin(a)*c*.0735,f=Math.cos(a)*c*(Math.cos(a)>0?.086:.099);
  // Jaw and nape are narrower than the brain; temples and the hollow under the cheekbone sink in.
  const low=smooth(.0,-.10,h),front=smooth(-.2,.5,Math.cos(a));x*=1-.26*low*front-.10*low*(1-front)+.045*mound(h,Math.cos(a),.045,-.35,.07,.7);f*=1-.10*low*(1-front);
  const sx=Math.sign(x);x-=sx*.0055*(mound(h,Math.cos(a),.034,.42,.036,.36)+1.1*mound(h,Math.cos(a),-.052,.40,.032,.34))-sx*.0040*mound(h,Math.cos(a),-.020,.50,.024,.32);
  f+=(Math.cos(a)<0?-1:0)*.0065*mound(x,h,0,.018,.06,.05)-(Math.cos(a)<0?-1:0)*.007*mound(x,h,0,-.072,.07,.04);
  // The face was worn away against the floor: one flat, polished plane with next to nothing left on it.
  if(f>.058)f=.058+.012*(1-Math.exp(-(f-.058)/.012));if(Math.cos(a)>0)f+=.0015*line(x,h,[[-.045,.020],[-.018,.026],[.018,.0245],[.044,.018]],.013)+.0030*mound(x,h,.001,-.018,.011,.034)-.0010*(mound(x,h,.026,.002,.018,.013)+mound(x,h,-.026,.004,.018,.013));
  const groove=line(x-seam(h),0,[[0,0]],.0042)*smooth(-.095,-.06,Math.cos(a)>0?h-.03:h);
  // He is not cast twice from one mould: the left half sits a hair higher.
  const lip=x>0?.0009:0,r=1-(groove*.0020-lip*smooth(.012,.004,Math.abs(x)))/.09;out.copy(SKULL).addScaledVector(CROWN,h*r).addScaledVector(FACE,f*r);out.x=x*mix(1,r,.5)+(Math.abs(x)<.012?seam(h)*smooth(.012,.003,Math.abs(x)):0);return {x,h,f,groove};
 };
 const p=v3(),shaved=(u:number,v:number)=>{const {x,h,f}=shape(lines[Math.round(u*(lines.length-1))],v,p);const back=smooth(.02,-.03,f),edge=mix(.050-.010*Math.abs(x)/.05,-.050,back);return smooth(edge-.012,edge+.016,h+.010*(noise(x*60,h*60,f*60)-.5));};
 s.net({nu:lines.length-1,nv,exact:true,closed:true,flip:true,stuff:SKIN,bind:'head',at:(u,v,out)=>{shape(lines[Math.round(u*(lines.length-1))],v,out);},
  shade:(_q,u,v)=>1-.80*shape(lines[Math.round(u*(lines.length-1))],v,p).groove,blend:[[STUBBLE,(_q,u,v)=>.62*shaved(u,v)],[WORN,(_q,u,v)=>{const {f,h}=shape(lines[Math.round(u*(lines.length-1))],v,p);return .8*smooth(.052,.064,f)*smooth(.075,.045,Math.abs(h+.01));}]]});
 // Ears rubbed down to stubs, neither like the other.
 for(const [,d] of SIDES)s.ball([d*.0715,SKULL.y-.004*CROWN.y+.012,SKULL.z-.006],[.0065,.0100,.0135+.002*d],{around:9,steps:6,stuff:SKIN,bind:'head',turn:[.2,d*.35,0],shade:q=>.55+.5*smooth(.066,.079,Math.abs(q.x)),push:q=>{const x=Math.abs(q.x)-.0715,rim=Math.hypot((q.y-SKULL.y-.012)/.0100,(q.z-SKULL.z+.006)/.0135);if(x>0)q.x+=d*(.0035*smooth(.35,.85,rim)-.004*smooth(.5,.1,rim))*(q.y>SKULL.y?1:.5);}});
}

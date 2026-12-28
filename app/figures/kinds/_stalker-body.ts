import * as THREE from 'three';
import {HADA,HADA_K,KURO,DORO_DRY,dust} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {dice,handOver,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';

/** He is modelled in the posture he is seen in most: on toes and palms, hips high, head hanging. Whatever stays in that
 * posture is therefore undistorted, and the baked shadow under him is the right one. */
export const JOINT={hips:[0,.73,-.30],spine:[0,.69,-.17],chest:[0,.615,-.03],neck:[0,.50,.135],head:[0,.455,.215]} as const satisfies Record<string,Vec>;
export const SHOULDER:Vec=[.165,.468,.10],HIP:Vec=[.088,.705,-.30],ARM=[.27,.26] as const,LEG=[.38,.40] as const;
export const ELBOW_POLE:Vec=[.85,.35,-.75],KNEE_POLE:Vec=[.55,.35,1];
/** Work cloth, the same soaked through, bare skin that never dries, a dirty cord. */
export const CLOTH:Stuff={color:'#2e2a24',rough:.90,weave:1,mottle:.4},SOAKED:Stuff={...CLOTH,rough:.60,wet:.36},/** Skin that is wet all over looks like varnished wood. Most of it is dull and a little wrinkled by water; it shines only where water stands on it (`BEADED`). */
SKIN:Stuff={...HADA,rough:.66,wet:.16,weave:.30,grain:.505},BEADED:Stuff={...HADA_K,rough:.46,wet:.55,weave:.12,grain:.40},SOLE:Stuff={...HADA_K,rough:.42,wet:.6,grain:.62},CORD:Stuff={color:'#5a4b3a',rough:.92,weave:.6,grain:.3,mottle:.7};
export const GRIME:Stuff={color:'#3d342b',rough:.50,wet:.45,mottle:.5,grain:.3};
const LINING:Stuff={...KURO,color:'#141110',rough:1,mottle:.2},STUBBLE:Stuff={color:'#221f1c',rough:.86,wet:.12,mottle:.5,weave:.55,grain:.44},WORN:Stuff={...HADA,rough:.56,wet:.24,mottle:.25,weave:.22,grain:.60};
/** Where the water stands: uneven patches, a hand wide. */
export const beads=(p:THREE.Vector3)=>.75*smooth(.54,.68,noise(p.x*31+2,p.y*17,p.z*31+5));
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
/** Every fold of the work clothes hangs between two points that pull. The lines of a net run along its folds, so that a
 * fold can be as sharp as one row of points. A crest: bearing (the nearest line of the net carries it), half width in rows, height, and where along the net it lives. */
type Crest=readonly [bearing:number,rows:number,height:number,from:number,to:number];
const crests=(list:readonly Crest[],row:number,a:number,v:number)=>{let h=0;for(const [at,rows,height,from,to] of list){const d=Math.abs(wrap(a-Math.round(at/row)*row))/(rows*row);if(d<1&&v>from&&v<to)h+=height*(1-d)*Math.sin(Math.PI*(v-from)/(to-from))**.55;}return h;};
const DRAWN:readonly Crest[]=[[.62,1.6,.0163,.0,.62],[1.12,1.3,.02,.03,.74],[1.60,1.2,.0238,.0,.80],[2.02,1.3,.0187,.02,.70],[2.42,1.4,.0163,.0,.58],[2.80,1.2,.0112,.0,.34],[-.55,1.5,.015,.0,.52],[-1.02,1.3,.0213,.0,.70],[-1.47,1.3,.0187,.05,.78],[-1.86,1.2,.0225,.0,.74],[-2.30,1.4,.0175,.03,.62],[-2.72,1.2,.0125,.0,.40],[.12,2.0,.015,.05,.50],[3.05,1.0,-.0088,.02,.70]];
/** Around the jacket: the lines leave the hip evenly and gather towards the armpit, where the cord holds the cloth. */
const drawn=(a:number,v:number)=>{const w=wrap(a),k=Math.sin(w)**2*smooth(.12,.70,v)*(1-smooth(.80,1,v)),goal=Math.sign(w)*1.72;return w+(goal-w)*.42*k;};
/** What the cloth does between hip and armpit. `w` is the bearing before gathering, `a` the one after. */
const creased=(w:number,a:number,v:number,cords:readonly number[])=>{
 const [x,y]=flat(a,v);let h=crests(DRAWN,TAU/38,w,v)-.004+.010*line(v,0,[[.13,0]],.13)+.0035*Math.sin(w*19)*smooth(.24,.05,v);
 for(const d of [1,-1])h+=.017*mound(x,y,d*.064,(d>0?.76:.79)*JACKET.length,.050,.080,d*-.32);
 h-=.007*line(x,y,flatLine([[0,.10],[.03,.45],[0,.82]]),.030,true);for(const side of cords)h-=.006*line(x,y,flatLine(cordOf(side)),.030);
 return h+.005*(noise(x*19+4,y*13,2.2)-.5);
};
/** A sleeve, a trouser leg, a limb: swept along points, with its own relief. Bearing 0 lies at the back of the leg and at the elbow's side of the arm. */
type Section=readonly [at:Vec,rx:number,rz?:number,turn?:number];
/** Share of the length at which a leg or sleeve turns inwards: its last three sections are the hem, its inner lip and where the lining ends. */
const brimOf=(rings:readonly Section[])=>{let whole=0,out=0;rings.forEach((r,i)=>{if(i)whole+=Math.hypot(...[0,1,2].map(k=>r[0][k]-rings[i-1][0][k]));if(i===rings.length-3)out=whole;});return out/whole;};
export const tube=(s:Sculpt,rings:readonly Section[],o:{around:number;steps:number;ends?:readonly [boolean,boolean];grow:(a:number,v:number)=>number;push?:(p:THREE.Vector3,a:number,v:number)=>void;stuff:Stuff;bind:Bind;shade?:(a:number,v:number,p:THREE.Vector3)=>number;blend?:readonly (readonly [Stuff,(p:THREE.Vector3,a:number,v:number)=>number])[]})=>{
 const stops=[0];for(let i=1;i<rings.length;i++)stops.push(stops[i-1]+Math.hypot(...[0,1,2].map(k=>rings[i][0][k]-rings[i-1][0][k])));const share=stops.map(x=>x/stops.at(-1)!),[x,y,z]=[0,1,2].map(k=>track(share,rings.map(r=>r[0][k]))),rx=track(share,rings.map(r=>r[1])),rz=track(share,rings.map(r=>r[2]??r[1])),turn=track(share,rings.map(r=>r[3]??0));
 const k=lean(s)*Math.sqrt(s.detail),nu=Math.max(6,Math.round(o.around*k)),nv=Math.max(rings.length,Math.round(o.steps*k)),point=(t:number)=>v3().set(x(t),y(t),z(t)),rows=Array.from({length:nv+1},(_,j)=>j/nv),frames:{o:THREE.Vector3;s:THREE.Vector3;f:THREE.Vector3}[]=[];let side=v3().set(1,0,0),last:THREE.Vector3|null=null;
 // Every section given is met exactly by a row of points: a hem that lies between two rows would be cut off.
 for(let i=rings.length-2,to=nv;i>=0;i--){const j=i?Math.max(i,Math.min(to-1,Math.round(share[i]*nv))):0;for(let k=j;k<to;k++)rows[k]=mix(share[i],rows[to],(k-j)/(to-j));to=j;}
 const row=(v:number)=>rows[Math.round(v*nv)],bind=o.bind;
 // Where a hem turns back into the limb the rings keep facing the way they came: turned round with the path they would be mirrored, and the lining would cross the opening.
 for(let j=0;j<=nv;j++){const t=rows[j],tan=point(Math.min(1,t+.012)).sub(point(Math.max(0,t-.012))).normalize();if(last&&tan.dot(last)<.6)tan.copy(last);if(last)side.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(last,tan));side=side.clone().addScaledVector(tan,-side.dot(tan)).normalize();last=tan;frames.push({o:point(t),s:side,f:side.clone().cross(tan)});}
 s.net({nu,nv,exact:true,closed:true,flip:true,ends:o.ends,stuff:o.stuff,bind:typeof bind==='function'?(p,u,v)=>bind(p,u,row(v)):bind,shade:(p,u,v)=>o.shade?.(wrap(u*TAU),row(v),p)??1,blend:o.blend?.map(([stuff,cover])=>[stuff,(p:THREE.Vector3,u:number,v:number)=>cover(p,wrap(u*TAU),row(v))] as const),
  at:(u,q,out)=>{const v=row(q),F=frames[Math.round(q*nv)],a=u*TAU,w=wrap(a),b=a+turn(v),g=o.grow(w,v);out.copy(F.o).addScaledVector(F.s,Math.sin(b)*(rx(v)+g)).addScaledVector(F.f,Math.cos(b)*(rz(v)+g));o.push?.(out,w,v);}});
};
/** A flat ribbon of doubled cloth lying on the jacket: collar and belt. */
const band=(s:Sculpt,path:(t:number)=>readonly [number,number],o:{width:(t:number)=>number;thick:number;lift:number;steps:number;closed?:boolean;stuff:Stuff;shade?:(t:number)=>number})=>{
 const p=v3(),q=v3(),r=v3(),n=v3(),side=v3(),tan=v3(),step=.004;
 s.net({nu:6,nv:o.steps,exact:s.detail>=1,closed:true,flip:true,ends:o.closed?undefined:[true,true],stuff:o.stuff,bind:TRUNK,shade:(_p,_u,v)=>o.shade?.(v)??1,at:(u,v,out)=>{
  const [a,w]=path(v),[b,x]=path(v+step);JACKET.at(a,w,o.lift,p);JACKET.at(b,x,o.lift,q);JACKET.at(a,w,o.lift+.01,r);n.subVectors(r,p).normalize();tan.subVectors(q,p).normalize();side.crossVectors(tan,n).normalize();
  // A doubled band is thickest along its fold and lies a little open there.
  const k=Math.round(u*6)%6,across=[-.5,.05,.5,.47,.05,-.46][k],up=[.35,.62,.5,-.5,-.5,-.5][k];out.copy(p).addScaledVector(side,across*o.width(v)).addScaledVector(n,up*o.thick);}});
};
/** Frayed thread ends: a few short, bent, uneven fibres. */
export const fray=(s:Sculpt,from:Vec,to:Vec,seed:number,o:{stuff:Stuff;bind:Bind;thick?:number;sag?:number;steps?:number})=>{const r=dice(seed),k=o.thick??.0011,b=(o.sag??.012);s.strand([from,[mix(from[0],to[0],.5)+(r()-.5)*b,mix(from[1],to[1],.5)+(r()-.5)*b,mix(from[2],to[2],.5)+(r()-.5)*b],to],k,k*.45,{steps:o.steps??1,flat:1,stuff:o.stuff,bind:o.bind});};

export function trunk(s:Sculpt,variant:number){
 const k=lean(s),cords=variant?[1]:[1,-1],p=v3();
 const soaked=(q:THREE.Vector3)=>smooth(.60,.50,q.y+.05*noise(q.x*11,q.z*11,3))*smooth(-.26,-.12,q.z);
 s.net({nu:38*k,nv:20*k,closed:true,flip:true,stuff:CLOTH,bind:TRUNK,
  blend:[[SOAKED,soaked],[LINING,(_q,u,v)=>{const a=Math.abs(drawn(u*TAU,v));return smooth(.10+.95*Math.max(0,v-.12),.02+.95*Math.max(0,v-.12),a)*smooth(.16,.24,v);}],dust((_q,u)=>smooth(-.55,-.95,Math.cos(u*TAU)),.30)],
  shade:(_q,u,v)=>mix(.36,1.22,smooth(-.011,.019,creased(wrap(u*TAU),drawn(u*TAU,v),v,cords))),
  at:(u,v,out)=>{const a=drawn(u*TAU,v);JACKET.at(a,v,creased(wrap(u*TAU),a,v,cords)*smooth(0,.05,v)*smooth(1,.93,v),out);}});
 // The jacket's tail: lies on the seat behind, falls free from the belt in front, slit at both hips.
 const slit=(u:number,v:number)=>v>.42&&Math.min(Math.abs(u-.262),Math.abs(u-.742))<.012+.018*v;
 s.net({nu:36*k,nv:6*k,closed:true,stuff:CLOTH,bind:tailBind,cut:slit,blend:[[SOAKED,(q,_u,v)=>.8*smooth(.25,1,v)*smooth(.35,.6,noise(q.x*13,q.y*9,q.z*13))],[DORO_DRY,(q,_u,v)=>.40*smooth(.72,.80,v+.12*noise(q.x*21,q.z*21))*smooth(.98,.86,v)]],
  shade:(_q,u,v)=>mix(.50,1.10,smooth(-.8,.9,gather(u*TAU)))*(v>.93?.5:1),at:(u,v,out)=>tail(u*TAU,v,0,out)});
 band(s,t=>[t*TAU+.3,.035+.012*Math.sin(t*TAU+1)],{width:t=>.034+.006*Math.sin(t*31),thick:.013,lift:.006,steps:15*k,closed:true,stuff:{...KURO,rough:.8},shade:t=>.75+.35*Math.sin(t*47)**2});
 // Collar, left over right, standing off the nape where the head pulls it open.
 const collar=[[.42,.02],[.30,.22],[-.10,.40],[-.62,.66],[-1.25,.90],[-2.2,.985],[-PI,1.0]] as const,t7=collar.map((_,i)=>i/12),ca=track([...t7,...collar.slice(0,-1).map((_,i)=>(i+7)/12)],[...collar.map(c=>c[0]),...collar.slice(0,-1).reverse().map((c,i)=>-TAU-c[0]+(i>3?.38*(i-3):0))]),cv=track([...t7,...collar.slice(0,-1).map((_,i)=>(i+7)/12)],[...collar.map(c=>c[1]),...collar.slice(0,-1).reverse().map(c=>c[1])]);
 band(s,t=>[ca(Math.min(1,t)),Math.min(.985,cv(Math.min(1,t)))],{width:()=>.036,thick:.011,lift:.007,steps:18*k,stuff:{...CLOTH,color:'#262320'},shade:t=>.9+.15*Math.sin(t*60)});
 for(const side of cords){const points=cordOf(side).map(([a,v])=>{JACKET.at(a+PI,v,creased(a+PI,a+PI,v,cords)+.0068,p);return [p.x,p.y,p.z] as Vec;});
  s.limb(points,[.0056,.0052,.0058,.0054,.0060,.0054,.0056,.0052],{around:4,steps:17,stuff:CORD,bind:TRUNK,shade:(_q,u,v)=>.62+.5*Math.abs(Math.cos((u*TAU+v*150)))});}
 if(variant){const a=cordOf(-1)[2],q=v3();JACKET.at(a[0]+PI,a[1],.006,p);JACKET.at(a[0]+PI+.10,a[1]-.17,.012,q);s.limb([[p.x,p.y,p.z],[(p.x+q.x)/2,(p.y+q.y)/2+.012,(p.z+q.z)/2],[q.x,q.y,q.z]],[.0056,.0052,.0068],{around:5,steps:5,stuff:CORD,bind:TRUNK});for(let i=0;i<4;i++)fray(s,[q.x,q.y,q.z],[q.x+.012*(i-1.5),q.y+.004,q.z-.026],i+70,{stuff:CORD,bind:TRUNK});}
 // Seat of the trousers.
 s.net({nu:16*k,nv:8*k,closed:true,flip:true,ends:[true,true],stuff:CLOTH,bind:'hips',blend:[SOAKED,q=>.7*smooth(.70,.60,q.y+.05*noise(q.x*9,q.z*9))],shade:(_q,u,v)=>1-.45*line((u-.5)*.7,v*.24,[[0,0],[.004,.05],[0,.11]],.014),
  at:(u,v,out)=>{const a=u*TAU;SEAT.at(a,v,-.016*line((u-.5)*.7,v*.24,[[0,0],[.004,.05],[0,.11]],.030)+.006*(noise(Math.sin(a)*3+7,Math.cos(a)*3,v*5)-.5),out);}});
}
/** Pinched by the belt: uneven pipes, three rows of points wide. */
const gather=(a:number)=>.62*Math.sin(a*8+2.6*Math.sin(a+.6)+1.2*Math.sin(a*3))+.45*Math.sin(a*3+2)+.25*Math.sin(a*13);
/** The free part of the jacket below the belt. The last row turns inwards: a doubled edge, not a sheet of paper. */
const tail=(a:number,v:number,lift:number,out:THREE.Vector3)=>{
 const inside=v>.94,w=Math.min(1,inside?.80:v/.88),front=smooth(-.15,.75,Math.cos(a)),fold=.0088*gather(a),ragged=.022*(noise(Math.sin(a)*6+3,Math.cos(a)*6,4.4)-.4)+(Math.sin(a)>0?.016:0),off=.014+lift+fold*smooth(.05,.6,w)-(inside?.010:0),from=out;
 SEAT.at(a,mix(.90,.27,w)-ragged*1.6*w,off+.012*w,from);const y=from.y,z=from.z,x=from.x;
 // In front nothing carries it: it hangs straight down from the belt.
 SEAT.at(a,.88,off,from);const fall=w*(.205+ragged*1.4);out.set(mix(x,from.x*(1+.34*w),front),mix(y,from.y-fall,front),mix(z,from.z+(.004+.035*w)*front,front));return out;
};
/** The front of the tail hangs from a hinge of its own under the belt: whatever the hips do, it falls towards the floor. */
export const APRON:Vec=[0,.612,-.225];
export const TAILS=[['tailF',.35,[.05,.61,-.225],[.060,.405,-.225]],['tailG',-.35,[-.05,.61,-.225],[-.060,.395,-.225]],['tailL',2.5,[.07,.775,-.25],[.085,.745,-.41]],['tailR',-2.5,[-.07,.775,-.25],[-.085,.735,-.415]]] as const;
const tailBind:Bind=q=>{const down=smooth(-.225,-.33,q.z),low=smooth(.63,.55,q.y),l=smooth(-.05,.05,q.x);const front=low*smooth(-.36,-.30,q.z),back=down*(1-low);return [['hips',Math.max(.0,1-front-back)],['tailF',front*l],['tailG',front*(1-l)],['tailL',back*l],['tailR',back*(1-l)]];};

/** Trouser leg, shin, sleeve and arm of one side. `knee`, `elbow` and the ends are resting joints. */
export function limbs(s:Sculpt,side:number,j:{knee:Vec;ankle:Vec;instep:Vec;elbow:Vec;wrist:Vec},variant:number){
 const K=side>0?'L':'R',at=(a:Vec,b:Vec,t:number,off:Vec=[0,0,0]):Vec=>[mix(a[0],b[0],t)+off[0]*side,mix(a[1],b[1],t)+off[1],mix(a[2],b[2],t)+off[2]],hip=mirror(HIP,side),{knee,ankle,instep,elbow,wrist}=j,shoulder=mirror(SHOULDER,side),seed=side>0?3:8,short=variant===1;
 // Trousers: drawn from the hip to the front of the knee, squeezed into rings behind it, hanging loose below the thigh.
 const legFolds:readonly Crest[]=side>0?[[3.0,1.2,.0188,.04,.60],[2.2,1.1,.0217,.10,.72],[1.3,1.2,.0174,.02,.52],[-2.1,1.1,.0232,.05,.66],[-1.2,1.3,.0174,.10,.70],[.3,1.4,.0145,.06,.46]]:[[2.8,1.1,.0217,.06,.66],[1.8,1.3,.0174,.03,.60],[.9,1.1,.0188,.10,.55],[-2.5,1.2,.0203,.02,.72],[-1.5,1.1,.0232,.08,.62],[-.4,1.4,.0145,.05,.48]];
 const behind=(a:number,v:number,mid:number)=>Math.max(0,Math.cos(a))**.7*smooth(mid-.17,mid-.05,v)*smooth(mid+.13,mid+.03,v)*Math.sin(v*78+1.1*Math.sin(a*2+seed)+seed);
 const hemAt=short?at(hip,knee,.80):at(knee,ankle,.21),end=short?at(hip,knee,.70):at(knee,ankle,.09),mid=short?9:.63;
 const leg:Section[]=short?[[at(hip,knee,-.06,[-.012,.012,-.03]),.062,.070,0],[at(hip,knee,.18,[-.002,-.006,-.014]),.075,.082,.15],[at(hip,knee,.46,[0,-.008,-.006]),.068,.075,.5],[at(hip,knee,.70,[0,-.006,-.004]),.066,.072,.75],[hemAt,.071,.076,.9],[at(hip,knee,.795),.061,.066,.9],[end,.047,.050,.9]]
  :[[at(hip,knee,-.06,[-.012,.012,-.03]),.062,.070,0],[at(hip,knee,.18,[-.002,-.006,-.014]),.074,.081,.15],[at(hip,knee,.50,[0,-.010,-.008]),.063,.074,.5],[at(hip,knee,.84,[0,-.004,-.006]),.054,.062,.85],[at(knee,ankle,.03,[0,0,-.008]),.055,.064,1.0],[hemAt,.067,.073,1.15],[at(knee,ankle,.204),.057,.062,1.15],[end,.043,.046,1.15]];
 // A hem is uneven along the limb only: pushed across it, the cloth would dive into the skin.
 const along=(a:Vec,b:Vec)=>v3().set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),fall=short?along(hip,knee):along(knee,ankle),reach=along(shoulder,elbow);
 const brim=brimOf(leg),legGrow=(a:number,v:number)=>crests(legFolds,TAU/16,a,v)-.004+.0105*behind(a,v,mid)+.0050*Math.max(0,-Math.cos(a+.5))*smooth(.10,.2,v)*smooth(.55,.40,v)*Math.sin(v*64+2*Math.sin(a+seed))+.0035*Math.sin(a*4+seed)*smooth(brim-.16,brim-.02,v)*smooth(brim+.05,brim+.01,v);
 tube(s,leg,{around:16,steps:15,ends:[false,true],grow:legGrow,stuff:CLOTH,push:(p,a,v)=>{if(v>brim-.10&&v<brim+.008)p.addScaledVector(fall,.034*smooth(brim-.10,brim,v)*(.6*noise(Math.sin(a)*2+seed,Math.cos(a)*2,1)+.4*noise(Math.sin(a)*7+seed,Math.cos(a)*7,1)-.5));},bind:handOver(short?['hips','thigh'+K]:['hips','thigh'+K,'shin'+K],short?[.09]:[.075,.67],short?.06:.07,'v'),
  shade:(a,v)=>mix(.36,1.20,smooth(-.012,.018,legGrow(a,v))),
  blend:[[SOAKED,(p,_a,v)=>smooth(.45,.37,p.y+.05*noise(p.x*14,p.z*14,seed))*smooth(brim+.006,brim+.002,v)],[DORO_DRY,p=>{const e=.45+.05*(noise(p.x*14,p.z*14,seed)-.5);return .45*smooth(e-.012,e,p.y)*smooth(e+.022,e+.004,p.y);}],[LINING,(_p,_a,v)=>smooth(brim+.001,brim+.004,v)]]});
 // Lower leg: a sharp shinbone in front, a wrung-out calf, and the tendon that goes down into the heel.
 const shin:Section[]=[...(short?[[at(hip,knee,.60),.043,.046],[at(hip,knee,.86),.044,.047],[at(knee,ankle,0,[0,0,-.004]),.043,.049]] as Section[]:[]),[at(knee,ankle,short?.10:.15,[.001,.001,-.006]),.040,.046],[at(knee,ankle,.27,[.003,.005,-.010]),.0405,.046],[at(knee,ankle,.46,[.002,.004,-.009]),.034,.039],[at(knee,ankle,.70),.0245,.030],[at(knee,ankle,.88,[0,.004,-.008]),.0250,.0330],[at(knee,ankle,.99,[0,.002,-.004]),.0265,.0350],[instep,.015,.013]],from=short?.36:0,to=(v:number)=>(v-from)/(1-from);
 const veins=(a:number,v:number)=>line(a*.035,v*.40,side>0?[[.040,.10],[.052,.18],[.036,.25],[.047,.33]]:[[-.050,.08],[-.038,.17],[-.052,.24],[-.040,.34]],.0065)+.8*line(a*.035,v*.40,[[side*-.060,.14],[side*-.048,.22],[side*-.066,.29]],.0055);
 const shinGrow=(a:number,w:number)=>{const v=to(w);if(v<0)return 0;const front=Math.PI-Math.abs(a);return .0050*line(front,0,[[0,0]],.42)*smooth(.02,.12,v)*smooth(.86,.70,v)-.0030*line(front,0,[[.78,0]],.55)*smooth(.08,.2,v)
   +.0060*mound(v,a,.24,side*-.55,.20,.95)+.0035*mound(v,a,.20,side*.70,.17,.8)-.0060*(line(a,0,[[.95,0]],.60)+line(a,0,[[-.95,0]],.60))*smooth(.58,.76,v)+.0040*line(a,0,[[0,0]],.45)*smooth(.55,.75,v)
   +.0085*(mound(v,a,.885,side*-1.62,.055,.55)+mound(v,a,.915,side*1.50,.055,.52))+.0016*veins(a,v);};
 tube(s,shin,{around:13,steps:short?17:14,ends:[false,true],grow:shinGrow,stuff:SKIN,bind:short?handOver(['thigh'+K,'shin'+K,'foot'+K],[.32,.90],.06,'v'):handOver(['shin'+K,'foot'+K],[.86],.07,'v'),
  shade:(a,w)=>{const v=to(w);return 1-.24*(line(a,0,[[.95,0]],.55)+line(a,0,[[-.95,0]],.55))*smooth(.55,.75,v)+.18*line(Math.PI-Math.abs(a),0,[[0,0]],.35)-.14*veins(a,v);},blend:[[HADA_K,(p,_a,w)=>.30*smooth(.70,1,to(w))+.45*smooth(.4,.7,noise(p.x*26,p.y*14,p.z*26))],[DORO_DRY,(p,_a,w)=>.4*smooth(.62,.8,noise(p.x*40,p.y*40,p.z*40))*smooth(.4,.8,to(w))],[BEADED,p=>.7*beads(p)]]});
 // Sleeve, drawn up by the cord and bunched in rings above the elbow, open towards it; a cap closes it from inside.
 const cuff=.60+.03*side,ringed=(a:number,v:number)=>smooth(.30,.42,v)*smooth(.82,.74,v)*Math.sin(v*70+1.5*Math.sin(a+seed)+.8*Math.sin(a*2)+seed),sleeveFolds:readonly Crest[]=[[side*2.7,1.2,.0189,.02,.50],[side*1.7,1.1,.0162,.06,.56],[side*-2.6,1.2,.0203,.0,.46],[side*-1.5,1.1,.0175,.04,.60],[side*.4,1.3,.0135,.10,.50]];
 const sleeveGrow=(a:number,v:number)=>crests(sleeveFolds,TAU/14,a,v)-.004+.0062*ringed(a,v)+.0030*Math.sin(a*4+seed)*smooth(.72,.82,v);
 const arm:Section[]=[[[.085*side,.545,.072],.050,.055],[[.135*side,.509,.090],.057,.062],[at(shoulder,elbow,.05,[.004,.002,0]),.057,.060],[at(shoulder,elbow,.24),.052,.056],[at(shoulder,elbow,.44),.052,.060],[at(shoulder,elbow,cuff,[.004,-.008,-.004]),.062,.076],[at(shoulder,elbow,cuff+.008,[.004,-.008,-.004]),.055,.068],[at(shoulder,elbow,.50),.029,.031]],lip=brimOf(arm);
 tube(s,arm,
  {around:14,steps:13,ends:[true,true],grow:sleeveGrow,push:(p,a,v)=>{if(v>lip-.12&&v<lip+.008)p.addScaledVector(reach,.045*smooth(lip-.12,lip,v)*(.7*noise(Math.sin(a)*1.6+seed,Math.cos(a)*1.6,2)+.3*noise(Math.sin(a)*6+seed,Math.cos(a)*6,2)-.42));},stuff:CLOTH,bind:handOver(['chest','arm'+K],[.30],.13,'v'),
   shade:(a,v)=>mix(.36,1.18,smooth(-.012,.016,sleeveGrow(a,v))),blend:[[SOAKED,(p,_a,v)=>.9*smooth(.50,.78,v+.2*(noise(p.x*17,p.y*17,p.z*17)-.5))*smooth(lip+.006,lip+.002,v)],[LINING,(_p,_a,v)=>smooth(lip+.001,lip+.004,v)]]});
 // Arm: two bones and what moves them, hardly any flesh. The point of the elbow, the ulna's edge, two tendons at the wrist.
 const armGrow=(a:number,v:number)=>.0095*mound(v,wrap(a-side*.35),.400,0,.055,.75)+.0032*line(wrap(a-side*.75),0,[[0,0]],.42)*smooth(.44,.52,v)*smooth(.96,.88,v)+.0062*mound(v,wrap(a-side*1.15),.895,0,.040,.62)-.0030*(line(wrap(a-side*1.7),0,[[0,0]],.6)+line(wrap(a+side*.5),0,[[0,0]],.55))*smooth(.62,.80,v)
  +.0022*(line(Math.PI-Math.abs(a),0,[[.24,0]],.26))*smooth(.68,.82,v)+.0015*line(a*.026,v*.40,side>0?[[-.050,.19],[-.040,.26],[-.056,.32],[-.046,.38]]:[[.046,.18],[.058,.25],[.042,.31],[.052,.38]],.0055)+.0040*mound(v,wrap(a+side*1.9),.50,0,.13,.9);
 tube(s,[[at(shoulder,elbow,.36),.029,.032],[at(shoulder,elbow,.66),.028,.033],[at(shoulder,elbow,.90),.0265,.0295],[elbow,.0265,.029],[at(elbow,wrist,.16),.0300,.0300],[at(elbow,wrist,.40),.0275,.0250],[at(elbow,wrist,.72),.0205,.0180],[at(elbow,wrist,.94),.0225,.0165],[at(elbow,wrist,1.04),.0220,.0158],[at(elbow,wrist,1.12),.0110,.0080]],
  {around:12,steps:15,ends:[false,true],grow:armGrow,stuff:SKIN,bind:handOver(['arm'+K,'fore'+K,'hand'+K],[.40,.955],.055,'v'),
   shade:(a,v)=>1-.25*line(v,0,[[.355,0]],.04)*Math.max(0,Math.cos(a))-.20*line(Math.PI-Math.abs(a),0,[[0,0]],.16)*smooth(.68,.82,v)+.10*line(wrap(a-side*.75),0,[[0,0]],.35)*smooth(.44,.52,v),blend:[[HADA_K,(p,a,v)=>.55*smooth(.36,.7,noise(p.x*24+seed,p.y*13,p.z*24))+.45*mound(v,a,.40,0,.06,1.2)],[GRIME,(p,a,v)=>smooth(.66,.99,v+.34*(noise(p.x*34,p.y*22+seed,p.z*30)-.5))*(.55+.2*Math.cos(a*2+seed))],[BEADED,p=>.7*beads(p)]]});
}

/** Middle of the skull and its own directions while it hangs: crown ahead, face to the floor. */
const SKULL=v3().set(0,.420,.302),CROWN=v3().set(0,-.13,.9915),FACE=v3().set(0,-.9915,-.13);
/** Bearings of the net's lines: close together where the seam runs, wide apart over the ears. */
const seamed=(count:number)=>{const half=Math.max(8,Math.round(count/2)),out:number[]=[0,.028,.062];for(let i=3;i<half-2;i++)out.push(mix(.062,PI-.062,smooth(0,1,(i-2)/(half-4))*.25+.75*(i-2)/(half-4)));out.push(PI-.062,PI-.028,PI);return [...out,...out.slice(1,-1).reverse().map(a=>TAU-a),TAU];};
export function head(s:Sculpt){
 const q=lean(s)*Math.sqrt(s.detail),lines=seamed(32*q),nv=Math.round(26*q),bone=handOver(['chest','neck','head'],[.30,.80],.16,'v');
 // Neck: long, two cords beside the spine and the first bone of the back standing out between them.
 s.loft([{at:[0,.522,.105],rx:.056,rz:.050},{at:[0,.498,.148],rx:.047,rz:.045},{at:[0,.470,.196],rx:.0425,rz:.045},{at:[0,.448,.236],rx:.045,rz:.050},{at:[0,.436,.262],rx:.046,rz:.052}],{around:14*lean(s),steps:8*lean(s),stuff:SKIN,bind:bone,
  push:(p,u,v)=>{const a=wrap(u*TAU-PI);p.addScaledVector(FACE,-.0060*(line(a,0,[[.42,0]],.30)+line(a,0,[[-.42,0]],.30))-.0075*line(a,0,[[0,0]],.26)*line(v,0,[[.22,0]],.13)+.004*line(a,0,[[0,0]],.24)*smooth(.35,.6,v));},shade:(_p,u)=>{const a=wrap(u*TAU-PI);return 1-.30*line(a,0,[[0,0]],.22);},blend:[HADA_K,(_p,_u,v)=>.6*smooth(.55,.0,v)]});
 /** Seam, scalp and the face that has been rubbed away. x to his left, h towards the crown, f towards the face, in metres. */
 const seam=(h:number)=>.0014*Math.sin(h*96)+.0042*Math.sin(h*31+1)+.0012*Math.sin(h*210);
 const shape=(a:number,v:number,out:THREE.Vector3)=>{
  const b=(v-.5)*PI,c=Math.cos(b)**.88,h=Math.sin(b)*(b>0?.104:.112);let x=Math.sin(a)*c*.0735,f=Math.cos(a)*c*(Math.cos(a)>0?.086:.099);
  // Jaw and nape are narrower than the brain; temples and the hollow under the cheekbone sink in.
  const low=smooth(.0,-.10,h),front=smooth(-.2,.5,Math.cos(a));x*=1-.20*low*front-.10*low*(1-front)+.045*mound(h,Math.cos(a),.045,-.35,.07,.7);f*=1-.10*low*(1-front);
  const sx=Math.sign(x);x-=sx*.0055*(mound(h,Math.cos(a),.034,.42,.036,.36)+1.1*mound(h,Math.cos(a),-.052,.40,.032,.34))-sx*.0040*mound(h,Math.cos(a),-.020,.50,.024,.32);
  f+=(Math.cos(a)<0?-1:0)*.0065*mound(x,h,0,.018,.06,.05)-(Math.cos(a)<0?-1:0)*.007*mound(x,h,0,-.072,.07,.04);
  // No skull is even: a flat place on the right, a bump over the left ear, two folds of loose skin where the neck begins.
  const behind=Math.max(0,-Math.cos(a));f+=.0050*behind*mound(x,h,-.034,.046,.030,.034)+.0030*behind*(line(x,h,[[-.050,-.052],[-.012,-.060],[.050,-.050]],.0085)+.8*line(x,h,[[-.046,-.076],[.010,-.082],[.048,-.074]],.0085));x+=.0045*mound(h,Math.cos(a),.050,-.10,.030,.36)*(x>0?1:.25);
  // The face was worn away against the floor: one flat, polished plane with next to nothing left on it.
  if(f>.058)f=.058+.012*(1-Math.exp(-(f-.058)/.012));if(Math.cos(a)>0)f+=.0022*line(x,h,[[-.045,.018],[-.018,.026],[.018,.0245],[.044,.016]],.015)-.0016*(line(x,h,[[.040,.004],[.046,-.030],[.028,-.066]],.010)+line(x,h,[[-.042,.008],[-.044,-.034],[-.026,-.070]],.010))+.0036*mound(x,h,.001,-.018,.012,.036)-.0024*(mound(x,h,.027,.001,.021,.016)+mound(x,h,-.026,.004,.021,.016))-.0012*mound(x,h,.002,-.058,.026,.009);
  const groove=(.45+.75*noise(h*52,4.7))*line(x-seam(h),0,[[0,0]],.0042)*smooth(-.095,-.06,Math.cos(a)>0?h-.03:h);
  // He is not cast twice from one mould: the left half sits a hair higher.
  const lip=x>0?.0009:0,r=1-(groove*.0020-lip*smooth(.012,.004,Math.abs(x)))/.09;out.copy(SKULL).addScaledVector(CROWN,h*r).addScaledVector(FACE,f*r);out.x=x*mix(1,r,.5)+(Math.abs(x)<.012?seam(h)*smooth(.012,.003,Math.abs(x)):0);return {x,h,f,groove};
 };
 const p=v3(),spots=new Map<number,{x:number;h:number;f:number;groove:number}>(),spotAt=(u:number,v:number)=>{const i=Math.round(u*(lines.length-1)),key=i*100+Math.round(v*nv);let m=spots.get(key);if(!m)spots.set(key,m=shape(lines[i],v,p));return m;};
 // Shaved a few days ago: a hairline with bays over the temples, a point before each ear, an uneven edge in the nape. It tells the eye that this was a man, and where his face should be.
 const shaved=(u:number,v:number)=>{const {x,h,f}=spotAt(u,v),w=Math.abs(x),edge=mix(.044+.016*mound(w,0,.036,0,.022,1)-.036*smooth(.052,.066,w),-.046-.010*mound(w,0,.040,0,.02,1),smooth(.016,-.022,f));return smooth(edge-.004,edge+.012,h+.012*(noise(x*70,h*70,f*70)-.5))*(1-.32*smooth(.60,.74,noise(x*24+3,h*24,f*24)));};
 s.net({nu:lines.length-1,nv,exact:true,closed:true,flip:true,stuff:SKIN,bind:'head',at:(u,v,out)=>{shape(lines[Math.round(u*(lines.length-1))],v,out);},
  shade:(_q,u,v)=>{const {x,h,groove}=spotAt(u,v);return (1-.80*Math.min(1,groove))*(1-.28*smooth(.012,.004,Math.abs(x-seam(h)))*noise(h*70,2.2));},
  blend:[[HADA_K,(q)=>.6*smooth(.42,.66,noise(q.x*34,q.y*26,q.z*30))],[WORN,(_q,u,v)=>{const {f,h}=spotAt(u,v);return .9*smooth(.054,.064,f)*smooth(.080,.050,Math.abs(h+.01));}],
   // The floor left its dirt around the place that touched it, thickest towards the chin and in what is left of the eye sockets.
   [GRIME,(_q,u,v)=>{const {x,h,f}=spotAt(u,v);return (.30+.70*noise(x*52,h*36,3.3))*(.85*smooth(.036,.050,f)*smooth(.066,.056,f)*smooth(.075,.045,h)+.45*smooth(.054,.064,f)*(mound(x,h,.027,.001,.020,.014)+mound(x,h,-.026,.004,.020,.014)+.7*mound(x,h,.002,-.056,.030,.010)));}],
   [BEADED,q=>.8*beads(q)],[STUBBLE,(_q,u,v)=>.96*shaved(u,v)]]});
 // Ears rubbed down to stubs: a broken rim, a shut hollow. Neither is like the other.
 for(const [,d] of SIDES){const y0=SKULL.y+.008,z0=SKULL.z-.012-.003*d;s.ball([d*.0705,y0,z0],[.0075,.0100,.0165+.002*d],{around:9,steps:5,stuff:SKIN,bind:'head',turn:[d*.05+.24,d*.42,0],blend:[HADA_K,q=>smooth(.9,.3,Math.hypot((q.y-y0)/.0100,(q.z-z0)/.0165))],shade:q=>mix(.38,1.05,smooth(.35,.85,Math.hypot((q.y-y0)/.0100,(q.z-z0)/.0165))),
  push:q=>{if((q.x-d*.0705)*d<=0)return;const e=Math.hypot((q.y-y0)/.0100,(q.z-z0)/.0165),broken=smooth(.004,.014,q.z-z0+.4*(q.y-y0))*(d>0?.9:.45);q.x+=d*(.0062*smooth(.30,.75,e)*(1-broken)-.0052*smooth(.55,.05,e));}});}
}

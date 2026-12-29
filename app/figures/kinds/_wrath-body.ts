import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound,pit} from '../relief.ts';
import {ASH,BURNT,CHAR,COAL,TONGUE,along,block,burnt,core,facets,scorched,type Level} from './_wrath-wood.ts';

const STONE:Stuff={color:'#4a463f',rough:.9,grain:.5,mottle:.5};
/** Nothing that was dragged down a flight of steps is true any more: the left shoulder hangs, the joints run in slight waves. */
const askew=(p:THREE.Vector3)=>{
 // Ribs fall from the flank towards the middle.
 p.y+=.40*(Math.min(.32,Math.abs(p.x))-.17)*smooth(1.37,1.44,p.y)*(1-smooth(1.60,1.72,p.y));
 // The cut between breast and belly runs aslant, as the log allowed it; a level one, or an arch, would make a cuirass of it.
 p.y+=.30*p.x*Math.exp(-(((p.y-1.345)/.12)**2))-.028*smooth(0,.12,p.z)*Math.exp(-((p.x/.2)**2))*Math.exp(-(((p.y-1.11)/.10)**2));
 p.y+=-.030*p.x+.022*(noise(p.x*4+2,p.y*2,p.z*4)-.5);p.x+=.010*Math.sin(p.y*5);};
/** Trunk of a gate guardian: a breast that has sunk, the ribs that such figures are carved with, one behind the other like the
 * steps of a stair, and a heavy round belly over the belt; behind, shoulder blades and two bulges over the loins. */
const RIB=.066,LOWEST=1.352,ribs=(a:number,y:number)=>{const q=(y-LOWEST)/RIB,t=q-Math.floor(q);return q<0||q>4?0:smooth(.035,.10,a)*(t<.24?t/.24:(1-t)/.76);},
 RIBBED=[2.015,1.99,1.95,1.89,1.82,1.77,1.715,1.665,...[3,2,1,0].flatMap(i=>[LOWEST+RIB*(i+1),LOWEST+RIB*(i+.24)]),1.345];
const muscle=(x:number,y:number,_z:number,front:number)=>{
 const a=Math.abs(x),f=smooth(-.1,.35,front),side=1-smooth(.15,.75,-front),b=smooth(-.1,.35,-front),slab=Math.min(1,1.8*mound(a,y,.185,1.705,.20,.15));
 return f*(.034*slab-.012*line(a,y,[[.02,1.60],[.11,1.575],[.24,1.585],[.33,1.65]],.030)-.024*line(a,y,[[0,1.90],[0,1.46]],.040)+.074*mound(a,y,0,1.195,.29,.170)-.024*line(a,y,[[0,1.345],[.12,1.355],[.22,1.33]],.026)-.026*pit(a,y,0,1.165,.026,.030))+side*.030*ribs(a,y)
  +b*(.045*mound(a,y,.20,1.69,.15,.15)-.030*line(a,y,[[0,1.90],[0,1.12]],.045)+.028*mound(a,y,.11,1.24,.10,.16)-.014*line(a,y,[[.05,1.52],[.18,1.50],[.33,1.56]],.03));
};
const TRUNK:Record<'chest'|'belly'|'pelvis',readonly Level[]>={
 chest:[[2.015,.120,.112,0,.0],[1.992,.225,.112,0,-.005],[1.955,.300,.140,0,-.005],[1.90,.345,.178],[1.80,.372,.205],[1.66,.360,.212],[1.50,.325,.205],[1.345,.302,.198]],
 belly:[[1.342,.300,.196],[1.22,.302,.205],[1.10,.292,.200]],
 pelvis:[[1.125,.292,.205],[1.112,.325,.238],[1.045,.338,.250],/* From here down it is hollow behind: when it leans into the rush the cloth hangs plumb and needs that room. */[1.030,.302,.200,0,.018],[.92,.270,.165,0,.040],[.85,.19,.125,0,.035]],
};
export function* trunk(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const half=d>0?{from:0,to:Math.PI}:{from:-Math.PI,to:0};
  block(s,{levels:TRUNK.chest,...half,nu:23,nv:16,rows:RIBBED,lean:1.25,bind:'chest'+k,seed:11+d,square:1.12,relief:muscle,warp:askew,ash:.62,chip:.010,cuts:[false,true]});
  yield;block(s,{levels:TRUNK.belly,...half,nu:20,nv:8,lean:1.22,bind:'belly'+k,seed:21+d,square:1.1,relief:muscle,warp:askew,ash:.45,chip:.008,splits:1});
  yield;block(s,{levels:TRUNK.pelvis,...half,nu:15,nv:6,bind:'pelvis'+k,seed:31+d,square:1.1,warp:askew,ash:.6,chip:.012,relief:(x,y,z)=>-.016*Math.abs(Math.sin(Math.atan2(x,z)*7+y*16))*smooth(1.03,1.05,y)});yield;
 }
 core(s,[...TRUNK.chest.slice(3)],'chest',{thin:.125,seed:3,heat:.8,around:14,warp:askew});core(s,[[1.40,.302,.198],...TRUNK.belly.slice(1),[1.02,.29,.2]],'spine',{thin:.120,seed:5,heat:.8,around:14,warp:askew});
 // Neck as thick as the jaw, sunk between the shoulders.
 block(s,{levels:[[2.12,.108,.108,0,.026],[2.04,.120,.118,0,.016],[1.985,.150,.134,0,.006],[1.93,.205,.150,0,0]],from:-Math.PI,to:Math.PI,nu:13,nv:4,bind:'neck',seed:41,cuts:[false,false],ash:.2,relief:(x,y,_z,f)=>f>0?.022*line(Math.abs(x),y,[[.030,1.95],[.080,2.10]],.022)-.012*line(x,y,[[0,1.95],[0,2.1]],.02):0});
}
/** Skirt of carved cloth: drawn tight over the thighs, blown to its right, where it still reaches half way to the knee; on its
 * left the fire has eaten it up to the belt. */
export const PLATES:readonly (readonly [name:string,bearing:number,half:number])[]=[['frontR',-.52,.58],['frontL',.52,.58],['sideL',1.52,.70],['backL',2.60,.60],['backR',-2.60,.70],['sideR',-1.52,.56]];
/** Section of a carved fold: a broad back that ends in an edge, and behind the edge a steep, undercut flank. */
const FOLD=[[0,0],[.24,.62],[.52,.94],[.74,1],[.84,.05]] as const;
/** Where the folds of each board begin. No two are alike: broad where a thigh stands behind the cloth, crowded where it was gathered. */
const GATHERED:Record<string,readonly number[]>={frontR:[0,.46,.68,.86,1],frontL:[0,.17,.38,1],sideL:[0,.55,1],backL:[0,.26,.70,1],backR:[0,.38,.56,1],sideR:[0,.24,.40,1]};
export function skirt(s:Sculpt){
 const section=s.detail<1?FOLD.filter((_,i)=>i!==1):FOLD,m=along(s,6);
 PLATES.forEach(([name,at,half],k)=>{
  const cut=GATHERED[name],n=section.length*(cut.length-1),out=k%2?.014:0,
   column=(u:number)=>{const i=Math.round(u*n),j=Math.min(cut.length-2,Math.floor(i/section.length)),[t,f]=i===n?[1,0]:section[i%section.length],w=cut[j+1]-cut[j];return {q:mix(cut[j],cut[j+1],t),f,w};},
   // Long on its right, gone on its left; teeth of unequal length, because fire climbs in tongues,
   // but never up to the belt: a strip narrower than the cloth is thick would fold through itself.
   low=(q:number)=>{const b=at+half*(2*q-1),gone=smooth(-.35,.75,Math.sin(b+.25));return Math.min(.955+.03*noise(b*6,1.9),mix(.635,.895,gone)+.08*(noise(b*2.3+4,2.3)-.5)+.16*smooth(.50,.78,noise(b*4.3+1.7,7.7))-.07*smooth(.55,.8,noise(b*3.1,3.1))*gone+.10*smooth(.86,1,-Math.cos(b)));},
   row=(v:number)=>{const j=Math.round(v*(m+3));return j<=m?{v:j/m,inner:0}:{v:[1,.62,.20][j-m-1],inner:1};};
  s.net({nu:n,nv:m+3,exact:true,stuff:CHAR,bind:'skirt-'+name,shade:(p,u,v)=>{const c=column(u),w=row(v);return w.inner?.45:scorched(p)*mix(.45,1.1,c.f)*mix(1,.42,smooth(.62,1,w.v));},
   blend:[[COAL,(p,_u,v)=>Math.max(burnt(p.x,p.y,p.z),smooth(.62,.98,row(v).v+.35*(noise(p.x*19,p.y*15,p.z*19)-.5)))],[ASH,(p,u,v)=>{const c=column(u),w=row(v);return w.inner?0:.36*c.f*smooth(.42,.72,noise(p.x*12,p.y*7,p.z*12+5))*(1-w.v*.6);}],[TONGUE,(_p,_u,v)=>row(v).inner]],
   at:(u,J,p)=>{
    const {q,f,w:broad}=column(u),{v,inner}=row(J),a=at+half*(2*q-1),w=a-.32*v*v,edge=u<=0||u>=1,
     // A narrow fold stands high, a broad one lies flat and is crossed by two creases that hang from the hip.
     lift=(.030+.030*smooth(.55,.15,broad))*f*smooth(0,.25,v),crease=broad>.4?.013*Math.sin(v*9.5+q*7+k)*Math.sin(Math.PI*q)*smooth(.1,.35,v):0;
    const thigh=.020*Math.exp(-(((Math.abs(a)-.50)/.34)**2)),
     // Every second board lies underneath: its folds sink before they reach the neighbour, or the two would saw through each other.
     under=k%2?1:smooth(0,.32,Math.min(q,1-q)),push=out+(lift+crease)*under-.026*(1-under)+thigh-(inner&&!edge?.044:0),wide=mix(.300,.352,v**.8)+push,depth=mix(.216,.262,v**.8)+push*(Math.cos(a)<0?.72:1);
    p.set(Math.sin(w)*wide-.035*v**2.2*(.5-.5*Math.sin(w)),mix(1.085,low(q+.06*v),v)+(inner?.008:0),Math.cos(w)*depth);askew(p);}});
 });
}
/** The head of a joint: round timber that fills the cut however far the limb is bent, so that knees and elbows are carved and not
 * strung on a wire. `boss` is the knob that stands out, towards +z or -z. */
function knuckle(s:Sculpt,at:Vec,r:number,bind:string,seed:number,boss:number){
 const nu=along(s,10),nv=along(s,6),q=dice(seed),jit=Float32Array.from({length:nu*(nv+1)},()=>q()-.5);
 facets(s,{nu,nv,bind,seed,ash:.5,shade:()=>.8,at:(i,j,p)=>{const a=i%nu/nu*Math.PI*2,b=(j/nv-.5)*Math.PI,c=Math.cos(b),k=1+.10*jit[j*nu+i%nu]*(j%nv?1:0),front=Math.max(0,Math.cos(a)*Math.sign(boss))*c;p.set(at[0]+Math.sin(a)*c*r*k,at[1]-Math.sin(b)*r*k,at[2]+Math.cos(a)*c*r*k+boss*front**3);}});
}
/** Legs: thigh and shin are each a front and a back board round a dark core. */
export function leg(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,th:readonly Level[]=[[1.03,.108,.115,d*.175,-.005],[.94,.122,.128,d*.185,0],[.78,.112,.118,d*.202,.006],[.655,.097,.102,d*.214,.008],[.588,.091,.096,d*.219,.006]],sh:readonly Level[]=[[.548,.084,.088,d*.221,.002],[.49,.094,.100,d*.223,-.010],[.40,.095,.106,d*.226,-.022],[.27,.073,.082,d*.229,-.016],[.15,.054,.059,d*.230,-.006],[.085,.062,.068,d*.230,-.002]];
 const strain=(x:number,y:number,_z:number,front:number)=>front>0?.018*mound(x*d,y,-.02,.80,.075,.14)+.022*mound(x*d,y,-.045,.68,.045,.06)+.022*line(x*d,y,[[-.012,.54],[.004,.16]],.026)-.010*line(x*d,y,[[.05,.92],[-.03,.68]],.025):.034*mound(x*d,y,.030,.43,.060,.105)+.026*mound(x*d,y,-.040,.405,.050,.095)-.012*line(x*d,y,[[0,.50],[-.004,.34]],.016)+.016*mound(x*d,y,0,.82,.09,.14)-.010*line(x,y,[[0,.95],[0,.64]],.028);
 for(const [part,levels,nv] of [['thigh',th,6],['shin',sh,8]] as const)for(const front of [true,false]){
  const h=Math.PI/2;block(s,{levels,from:front?-h:h,to:front?h:3*h,nu:7,nv,bind:front?part+k+'-front':part+k,seed:(part==='thigh'?51:61)+(front?0:2)+(d>0?0:1),square:1.15,relief:strain,wall:.05,chip:.010,ash:.4,cuts:[part==='shin',true]});
 }
 core(s,th,'thigh'+k,{thin:.045,around:7,heat:.7,seed:7});core(s,sh,'shin'+k,{thin:.040,around:7,heat:.6,seed:9});
 s.ball([d*.172,1.0,0],[.10,.10,.10],{around:9,steps:5,stuff:{...CHAR,color:'#15110f'},bind:'hips'});
 knuckle(s,[d*.22,.560,.003],.086,'shin'+k,71+d,.030);
 foot(s,k,d);
}
function foot(s:Sculpt,k:'L'|'R',d:number){
 // The left one still stands on the piece of rock it was carved with.
 const up=d>0?.036:0,x0=d*.232,r=dice(80+d),spread=d*.10,place=(x:number,y:number,z:number):Vec=>[x0+x+z*spread*.6,y+up,z];
 const rows=[[-.075,.030,.050,.052],[-.055,.044,.075,.066],[-.005,.050,.120,.070],[.045,.052,.098,.066],[.095,.060,.066,.050],[.130,.066,.046,.034],[.150,.062,.034,.026]];
 const na=along(s,10);facets(s,{nu:na,nv:rows.length+1,bind:'foot'+k,seed:83+d,ash:.55,at:(i,j,p)=>{const end=j===0||j===rows.length+1,q=rows[Math.max(0,Math.min(rows.length-1,j-1))],a=i%na/na*Math.PI*2,si=Math.sin(a),co=Math.cos(a),x=si*q[1]*(end?.35:1)*(1+(si*d>0?.04:0)),y=co>0?.035+co*(q[2]-.035)*(end?.4:1):.035*(1+co*(end?.4:1));
  const c=place(x,Math.max(0,y+.004*Math.sin(i*7.3+j*3.1)),q[0]);p.set(...c);}});
 for(let i=0;i<5;i++){const w=[.021,.0145,.0140,.0135,.0125][i],l=[.052,.048,.042,.034,.026][i],x=d*[-.043,-.012,.013,.036,.056][i],z=.138-[0,.0,.006,.016,.030][i],h=.8+.4*r();
  s.limb([place(x,.022,z-.012),place(x*1.03,.028*h+.002,z+l*.45),place(x*1.06,.013,z+l)],[w,w*1.02,w*.62],{around:s.detail<1?5:6,steps:3,flat:.95,stuff:CHAR,bind:'foot'+k,shade:()=>.8+.4*r(),blend:[ASH,p=>.45*smooth(.022+up,.036+up,p.y)*smooth(.3,.6,noise(p.x*40,p.z*40))]});}
 // Broken off, not cut to the foot: it stands out on the outer side and in front, and one corner is gone.
 const nr=along(s,9);if(d>0)facets(s,{nu:nr,nv:4,bind:'footL',seed:91,stuff:STONE,ash:0,shade:p=>.42+.5*smooth(-.005,.035,p.y)*noise(p.x*30,p.y*50,p.z*30),at:(i,j,p)=>{const a=i%nr/nr*Math.PI*2,k=[0,.88,1.05,.93,0][j],n=Math.min(1.04,.74+.56*noise(Math.sin(a)*2.9+4,Math.cos(a)*2.9,j*.5))-.20*Math.exp(-(((a-.9)/.35)**2)),bump=j===1?.007*(noise(i*1.7,3.3)-.5):0;p.set(x0+.016+Math.sin(a)*.106*k*n,[.041,.041,.019,.0,.0][j]+bump,.034+Math.cos(a)*(Math.cos(a)<0?.125:.165)*k*n);}});
}
/** The one arm that is left, and where the other one burnt through. */
export function* arms(s:Sculpt){
 const swell=(x:number,y:number,_z:number,front:number)=>.022*mound(x,y,0,1.75,.12,.10)+(front>0?.020*mound(x,y,.01,1.56,.07,.10):.016*mound(x,y,.0,1.58,.07,.12))-.012*line(x,y,[[-.09,1.67],[0,1.625],[.09,1.66]],.022)+.018*mound(x,y,-.02,1.23,.07,.10);
 block(s,{levels:[[1.900,.030,.030,-.352],[1.880,.072,.080,-.354],[1.83,.098,.105,-.357],[1.76,.106,.112,-.364],[1.64,.092,.096,-.386],[1.50,.084,.088,-.413],[1.388,.075,.079,-.434]],from:-Math.PI,to:Math.PI,nu:13,nv:9,bind:'armR',seed:101,square:1.1,relief:swell,cuts:[false,true],ash:.7,chip:.012,wall:.05});
 core(s,[[1.60,.09,.09,-.394],[1.37,.075,.08,-.438]],'armR',{thin:.030,around:7,heat:.6});knuckle(s,[-.44,1.36,0],.071,'foreR',105,-.022);
 const fore:readonly Level[]=[[1.342,.072,.076,-.439],[1.25,.084,.088,-.432],[1.14,.072,.076,-.420],[1.04,.056,.060,-.408],[.985,.052,.056,-.401]];
 for(const front of [true,false]){yield;const h=Math.PI/2;block(s,{levels:fore,from:front?-h:h,to:front?h:3*h,nu:7,nv:8,bind:front?'foreR':'foreR-back',seed:front?111:113,square:1.15,relief:swell,wall:.04,chip:.010,ash:.4});}
 core(s,fore,'foreR',{thin:.030,around:7,heat:.8,seed:4});
 yield;
 // The stump is hollow at its end, like the rest of it.
 block(s,{levels:[[1.895,.034,.034,.350],[1.870,.078,.082,.352],[1.80,.102,.108,.360],[1.68,.092,.096,.402],[1.59,.084,.088,.434]],from:-Math.PI,to:Math.PI,nu:12,nv:6,bind:'armL',seed:121,square:1.1,relief:swell,cuts:[false,true],ash:.7,chip:.016,wall:.05});
 block(s,{levels:[[1.582,.080,.084,.437],[1.53,.074,.078,.456],[1.485,.066,.070,.466]],from:-Math.PI,to:Math.PI,nu:11,nv:3,bind:'stump',seed:123,cuts:[true,true],ash:.5,chip:.045,wall:.030});
 core(s,[[1.66,.09,.09,.41],[1.52,.074,.074,.458]],'armL',{thin:.034,around:7,heat:.3});
 // What it broke off in: the wall of the hollow limb itself, torn into teeth that are nowhere alike, one long, most short.
 const TORN=[.125,.030,.060,.012,.095,.022,.045,.012,.110,.036,.070,.020],rim=TORN.length;
 facets(s,{nu:rim,nv:3,bind:'stump',seed:127,ash:0,deep:(_i,j)=>j===3?1:0,shade:()=>.75,at:(i,j,p)=>{const a=i%rim/rim*Math.PI*2,l=TORN[i%rim],r=[.070,.068,.060-.10*l,.040][j];p.set(.463+.14*Math.max(0,1.50-[1.53,1.495,1.485-l,1.52][j])+Math.sin(a)*r,[1.53,1.495,1.485-l,1.52][j],Math.cos(a)*r);}});
}
/** The carved scarf: once it flew behind its head, now it lies across the shoulders. Four pieces, front and back, white with
 * ash and burnt gesso wherever nothing has struck it. This is the line one reads at forty metres. */
const SCARF:readonly (readonly [from:number,to:number])[]=[[-.500,-.262],[-.258,-.012],[-.008,.232],[.236,.462]];
/** Its two edges by the way across: at the neck and outside, height and distance from the axis, in front and behind. Over the shoulder it leaves a gap, and through that the arm goes up. */
type Edge=readonly (readonly [x:number,innerY:number,innerZ:number,outerY:number,outerZ:number])[];
const FRONT:Edge=[[-.52,1.985,.012,1.880,.050],[-.42,1.985,.040,1.862,.128],[-.30,1.992,.060,1.848,.196],[-.15,1.998,.100,1.836,.252],[0,1.985,.128,1.822,.278],[.15,1.992,.102,1.830,.256],[.30,1.982,.060,1.846,.198],[.40,1.965,.040,1.842,.130],[.48,1.945,.012,1.838,.050]],
 BACK:Edge=[[-.52,1.985,.008,1.880,.055],[-.42,1.985,.040,1.866,.140],[-.30,1.995,.060,1.850,.196],[-.15,2.010,.086,1.842,.226],[0,2.015,.100,1.836,.236],[.15,2.008,.086,1.838,.226],[.30,1.985,.060,1.845,.194],[.40,1.965,.040,1.842,.138],[.48,1.945,.010,1.838,.050]];
const between=(t:Edge,x:number,c:1|2|3|4)=>{let i=0;while(i<t.length-2&&x>t[i+1][0])i++;return mix(t[i][c],t[i+1][c],smooth(0,1,(x-t[i][0])/(t[i+1][0]-t[i][0]))*.5+.5*(x-t[i][0])/(t[i+1][0]-t[i][0]));};
/** One carved fold from its crease to the next: how far across, and how high. Two cuts of a broad chisel up to the edge, which is a
 * row twice over so that it stays an edge, and one steep cut down; anything rounder is a quilt. */
const RIDGE:readonly (readonly [at:number,high:number])[]=[[0,.05],[.40,.62],[.74,1],[.74,1],[1,.04]],FOLDS=3;
/** What has been struck off the scarf, in front and behind: where along it, how far across, and how large. Few and large, at the joints
 * and on the edges, so that the line stays a line. */
const STRUCK:readonly (readonly (readonly [x:number,w:number,rx:number,rw:number])[])[]=[[[-.455,.98,.080,.38],[-.235,.0,.070,.26],[-.015,.98,.085,.34],[.262,.96,.085,.36],[.445,.10,.070,.40]],[[-.40,.98,.105,.46],[-.10,.0,.080,.28],[.06,1.0,.090,.40],[.29,.45,.075,.36],[.46,1.0,.070,.50]]];
export function scarf(s:Sculpt){
 const inner=new THREE.Vector3(),outer=new THREE.Vector3(),over=new THREE.Vector3(),ridge=s.detail<1?[RIDGE[0],[.40,.70],[.74,1],RIDGE[4]] as const:RIDGE,nv=along(s,8);
 for(const front of [true,false])SCARF.forEach(([a,b],k)=>{
  const sign=front?1:-1,table=front?FRONT:BACK,torn=(v:number)=>k===0&&v<.01||k===3&&v>.99,bind='scarf'+k,crease=(i:number,x:number)=>i<=0?0:i>=FOLDS?1:(i+.24*Math.sin(x*6+i*2.1+(front?.4:2.2))+.55*x)/FOLDS+.02,
   chip=(w:number,v:number,x:number)=>torn(v)?1:STRUCK[front?0:1].reduce((most,[cx,cw,rx,rw])=>Math.max(most,smooth(1.02,.90,Math.hypot((x-cx)/rx,(w-cw)/rw)+.7*(noise(x*48,w*9,3.5)-.5))),0);
  const at=(w:number,high:number,under:number,v:number,p:THREE.Vector3)=>{
   const x=mix(a,b,v),g=(c:1|2|3|4)=>between(table,x,c),arch=Math.sin(Math.PI*w);inner.set(x,g(1),sign*g(2));outer.set(x,g(3)+.014*Math.sin(x*21+(front?1:3)),sign*g(4));
   p.copy(inner).lerp(outer,w);over.set(0,Math.abs(outer.z-inner.z),sign*(inner.y-outer.y)).normalize();
   p.addScaledVector(over,under?-.020*arch:-.009*chip(w,v,x)+(.022*arch**.7+(.004+.030*high*(.45+.95*noise(x*4.3+w*5,front?1.2:5.2)))*Math.sin(Math.PI*Math.min(1,.16+.80*w))**.5)*(1-.4*smooth(.36,.50,Math.abs(x))));
   // Broken, not cut: long and slanting on its right, short on its left.
   if(torn(v))p.x+=k===0?.050+.070*(w-.6)-.050*(noise(w*5+(front?0:3),1.3)-.4):.040*(noise(w*6+(front?0:3),9.9)-.4)-.030*w;p.y-=.030*p.x;};
  // Every fold is a net of its own: a chisel leaves the crease between two of them sharp.
  for(let i=0;i<FOLDS;i++){const row=(u:number)=>ridge[Math.round(u*(ridge.length-1))],across=(u:number,x:number)=>mix(crease(i,x),crease(i+1,x),row(u)[0]);
   s.net({nu:ridge.length-1,nv,exact:true,flip:front,stuff:BURNT,bind,at:(u,v,p)=>at(across(u,mix(a,b,v)),row(u)[1],0,v,p),
    blend:[[{...ASH,grain:.45},(p,u)=>.30*(1-row(u)[1])+.30*smooth(.45,.8,noise(p.x*9,p.y*13,p.z*13+3))],
     [{...COAL,grain:.45},(_p,u,v)=>Math.max(.42*smooth(.3,0,row(u)[1]),chip(across(u,mix(a,b,v)),v,mix(a,b,v)))]],shade:(_p,u,v)=>1-.45*chip(across(u,mix(a,b,v)),v,mix(a,b,v))});}
  s.net({nu:2,nv,exact:true,flip:!front,stuff:CHAR,bind,at:(u,v,p)=>at(u,0,u>0&&u<1?1:0,v,p)});
  // The faces of the joints, and of the breaks.
  const rows=Array.from({length:FOLDS},(_,i)=>ridge.slice(i?1:0).map(([q,h])=>[i,q,h] as const)).flat();
  for(const v of [0,1])s.net({nu:rows.length-1,nv:1,exact:true,flip:front===(v===1),stuff:CHAR,bind,shade:(_p,_u,d)=>1-.6*d,at:(u,d,p)=>{const [i,q,h]=rows[Math.round(u*(rows.length-1))],x=mix(a,b,v);at(mix(crease(i,x),crease(i+1,x),q),h,d,v,p);}});
 });
}

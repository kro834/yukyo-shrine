import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HOLE} from '../palette.ts';
import {line,mound,pit} from '../relief.ts';
import {ASH,BURNT,CHAR,along,block,core,facets,scorched,type Level} from './_wrath-wood.ts';

const STONE:Stuff={color:'#4a463f',rough:.9,grain:.5,mottle:.5};
/** Nothing that was dragged down a flight of steps is true any more: the left shoulder hangs, the joints run in slight waves. */
const askew=(p:THREE.Vector3)=>{
 // The cut below the breast follows the arch of the ribs in front; a level one would make a suit of armour of it.
 const front=smooth(0,.12,p.z);p.y+=.085*front*Math.exp(-((p.x/.17)**2))*Math.exp(-(((p.y-1.345)/.13)**2))-.028*front*Math.exp(-((p.x/.2)**2))*Math.exp(-(((p.y-1.11)/.10)**2));
 p.y+=-.030*p.x+.022*(noise(p.x*4+2,p.y*2,p.z*4)-.5);p.x+=.010*Math.sin(p.y*5);};
/** Trunk of a gate guardian: slabs of breast, a rib arch, a round belly; behind, shoulder blades and two bulges over the loins. */
const muscle=(x:number,y:number,_z:number,front:number)=>{
 const a=Math.abs(x),f=smooth(-.1,.35,front),b=smooth(-.1,.35,-front),slab=Math.min(1,2.1*mound(a,y,.180,1.715,.205,.165));
 return f*(.043*slab-.018*line(a,y,[[.02,1.585],[.10,1.555],[.24,1.560],[.34,1.63]],.034)-.022*line(a,y,[[0,1.86],[0,1.56]],.035)+.026*line(a,y,[[0,1.505],[.10,1.475],[.20,1.41],[.30,1.35]],.034)+.024*(mound(a,y,.30,1.50,.05,.030,-.5)+mound(a,y,.315,1.435,.05,.030,-.5)+mound(a,y,.31,1.37,.05,.030,-.5))+.062*mound(a,y,.02,1.215,.26,.155)-.020*line(a,y,[[0,1.36],[.13,1.345],[.24,1.29]],.022)-.026*pit(a,y,0,1.19,.026,.034)-.014*line(a,y,[[0,1.30],[0,1.13]],.03))
  +b*(.045*mound(a,y,.20,1.69,.15,.15)-.030*line(a,y,[[0,1.90],[0,1.12]],.045)+.028*mound(a,y,.11,1.24,.10,.16)-.014*line(a,y,[[.05,1.52],[.18,1.50],[.33,1.56]],.03));
};
const TRUNK:Record<'chest'|'belly'|'pelvis',readonly Level[]>={
 chest:[[1.995,.120,.115,0,.0],[1.96,.20,.135,0,-.005],[1.91,.315,.165,0,-.005],[1.80,.372,.205],[1.66,.360,.212],[1.50,.325,.205],[1.345,.302,.198]],
 belly:[[1.342,.300,.196],[1.22,.302,.205],[1.10,.292,.200]],
 pelvis:[[1.125,.292,.205],[1.112,.325,.238],[1.045,.338,.250],[1.030,.305,.218],[.92,.285,.205],[.85,.20,.16]],
};
export function trunk(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const half=d>0?{from:0,to:Math.PI}:{from:-Math.PI,to:0};
  block(s,{levels:TRUNK.chest,...half,nu:24,nv:16,lean:1.25,bind:'chest'+k,seed:11+d,square:1.12,relief:muscle,warp:askew,ash:.62,chip:.010,cuts:[false,true],splits:7});
  block(s,{levels:TRUNK.belly,...half,nu:21,nv:8,lean:1.22,bind:'belly'+k,seed:21+d,square:1.1,relief:muscle,warp:askew,ash:.45,chip:.008,splits:3});
  block(s,{levels:TRUNK.pelvis,...half,nu:15,nv:6,bind:'pelvis'+k,seed:31+d,square:1.1,warp:askew,ash:.6,chip:.012,relief:(x,y,z)=>-.016*Math.abs(Math.sin(Math.atan2(x,z)*7+y*16))*smooth(1.03,1.05,y)});
 }
 core(s,[...TRUNK.chest.slice(2)],'chest',{seed:3,heat:1,around:16,warp:askew});core(s,[[1.40,.302,.198],...TRUNK.belly.slice(1),[1.02,.29,.2]],'spine',{seed:5,around:16,warp:askew});
 // Neck as thick as the jaw, sunk between the shoulders.
 block(s,{levels:[[2.12,.108,.108,0,.026],[2.04,.120,.118,0,.016],[1.985,.150,.134,0,.006],[1.93,.205,.150,0,0]],from:-Math.PI,to:Math.PI,nu:13,nv:4,bind:'neck',seed:41,cuts:[false,false],ash:.2,relief:(x,y,_z,f)=>f>0?.022*line(Math.abs(x),y,[[.030,1.95],[.080,2.10]],.022)-.012*line(x,y,[[0,1.95],[0,2.1]],.02):0});
}
/** Skirt of carved folds, blown to its right, where it still reaches the knee; on its left the fire has eaten it up to the thigh. */
export const PLATES:readonly (readonly [name:string,bearing:number,half:number])[]=[['frontR',-.52,.58],['frontL',.52,.58],['sideL',1.52,.56],['backL',2.60,.60],['backR',-2.60,.60],['sideR',-1.52,.56]];
/** Section of a carved fold: a broad back that ends in an edge, and behind the edge a steep, undercut flank. */
const FOLD=[[0,0],[.24,.62],[.52,.94],[.72,1],[.86,.05]] as const;
export function skirt(s:Sculpt){
 const section=s.detail<1?FOLD.filter((_,i)=>i!==1):FOLD,n=section.length*3,m=along(s,5);
 PLATES.forEach(([name,at,half],k)=>{
  const r=dice(k*7+3),cut=[0,.27+.10*r(),.62+.10*r(),1],notch=.2+.6*r(),out=k%2?.014:0,long=.590+.060*Math.sin(at)+(name==='sideL'?.070:name==='frontL'?.035:name==='sideR'?.045:0),
   column=(u:number)=>{const i=Math.round(u*n),j=Math.min(2,Math.floor(i/section.length)),[t,f]=i===n?[1,0]:section[i%section.length];return {q:mix(cut[j],cut[j+1],t),f};},
   low=(q:number)=>long+.075*noise(q*5+k*5.1,2.3)+.050*noise(q*23+k,7.7)+.085*Math.exp(-(((q-notch)/.10)**2))+.13*smooth(.80,.98,-Math.cos(at+half*(2*q-1))),row=(v:number)=>{const j=Math.round(v*(m+3));return j<=m?{v:j/m,inner:0}:{v:[1,.55,0][j-m-1],inner:1};};
  s.net({nu:n,nv:m+3,exact:true,stuff:CHAR,bind:'skirt-'+name,shade:(p,u,v)=>{const c=column(u),w=row(v);return w.inner?.4:scorched(p)*mix(.45,1.1,c.f)*mix(1,.5,smooth(.75,1,w.v));},
   blend:[[ASH,(p,u,v)=>{const c=column(u),w=row(v);return w.inner?0:.36*c.f*smooth(.42,.72,noise(p.x*12,p.y*7,p.z*12+5))*(1-w.v*.6);}],[HOLE,(_p,_u,v)=>row(v).inner&&row(v).v<1?1:0]],
   at:(u,J,p)=>{
    const {q,f}=column(u),{v,inner}=row(J),a=at+half*(2*q-1),w=a-.26*v*v,edge=u<=0||u>=1,push=out+.050*f*smooth(0,.30,v)-(inner&&!edge?.032:0),wide=mix(.300,.366,v**.8)+push,depth=mix(.216,.288,v**.8)+push;
    p.set(Math.sin(w)*wide-.050*v**2.2*(.5-.5*Math.sin(w)),mix(1.085,low(q)+.035*Math.sin(a),v)-.034*f*v**3+(inner?.008:0),Math.cos(w)*depth);askew(p);}});
 });
 // It is one cloth, tied below the belly: the knot, and the end of it that was blown aside with the folds and lies over them.
 const END=[[0,0],[.16,.75],[.42,1],[.50,.25],[.66,.85],[.88,.95],[1,0]] as const,nc=END.length-1,ne=along(s,6);
 s.net({nu:nc,nv:ne+1,exact:true,stuff:CHAR,bind:'skirt-frontR',shade:(p,u,v)=>scorched(p)*mix(.5,1.15,END[Math.round(u*nc)][1])*(v>=1?.4:1),blend:[[ASH,(p,u)=>.6*END[Math.round(u*nc)][1]*smooth(.35,.62,noise(p.x*13,p.y*8,p.z*13+2))]],
  at:(u,J,p)=>{const [q,f]=END[Math.round(u*nc)],j=Math.round(J*(ne+1)),v=Math.min(1,j/ne),w=mix(-.05,-.48,v**1.4)+mix(.12,.25,v)*(2*q-1),push=mix(.052,.036,v)+.026*f*smooth(0,.25,v)-(j>ne?.022:0);
   p.set(Math.sin(w)*(mix(.300,.366,v**.8)+push)-.03*v*v,mix(1.075,.530+.085*q+.035*noise(q*9,3.1),v)-.026*f*v**3+(j>ne?.010:0),Math.cos(w)*(mix(.216,.288,v**.8)+push));askew(p);}});
 for(const [x,y,z,rx,ry,tilt] of [[.082,1.082,.246,.074,.034,-.20],[-.088,1.060,.246,.066,.038,.34],[-.004,1.066,.262,.036,.042,.1]] as const)s.ball([x,y,z],[rx,ry,.030],{around:9,steps:6,turn:[0,x*2.4,tilt],stuff:CHAR,bind:'hips',shade:p=>scorched(p)*.95,blend:[ASH,p=>.55*smooth(y-.005,y+.030,p.y)],
  push:p=>{p.z+=.008*Math.sin((p.y-y)*150+(p.x-x)*26);p.y+=.006*noise(p.x*40,p.z*40);askew(p);}});
}
/** Legs: thigh and shin are each a front and a back board round a dark core; the knee is a cap over a hole. */
export function leg(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,th:readonly Level[]=[[1.03,.108,.115,d*.175,-.005],[.94,.122,.128,d*.185,0],[.78,.112,.118,d*.202,.006],[.655,.096,.100,d*.214,.008],[.60,.090,.094,d*.219,.008]],sh:readonly Level[]=[[.555,.086,.088,d*.221,.002],[.49,.094,.100,d*.223,-.010],[.40,.095,.106,d*.226,-.022],[.27,.073,.082,d*.229,-.016],[.15,.054,.059,d*.230,-.006],[.085,.062,.068,d*.230,-.002]];
 const strain=(x:number,y:number,_z:number,front:number)=>front>0?.018*mound(x*d,y,-.02,.80,.075,.14)+.022*mound(x*d,y,-.045,.68,.045,.06)+.022*line(x*d,y,[[-.012,.54],[.004,.16]],.026)-.010*line(x*d,y,[[.05,.92],[-.03,.68]],.025):.034*mound(x*d,y,.030,.43,.060,.105)+.026*mound(x*d,y,-.040,.405,.050,.095)-.012*line(x*d,y,[[0,.50],[-.004,.34]],.016)+.016*mound(x*d,y,0,.82,.09,.14)-.010*line(x,y,[[0,.95],[0,.64]],.028);
 for(const [part,levels,nv] of [['thigh',th,6],['shin',sh,8]] as const)for(const front of [true,false]){
  const h=Math.PI/2;block(s,{levels,from:front?-h:h,to:front?h:3*h,nu:7,nv,bind:front?part+k+'-front':part+k,seed:(part==='thigh'?51:61)+(front?0:2)+(d>0?0:1),square:1.15,relief:strain,wall:.05,chip:.010,ash:.4,cuts:[part==='shin',true]});
 }
 core(s,th,'thigh'+k,{thin:.045,around:7,heat:.7,seed:7});core(s,sh,'shin'+k,{thin:.040,around:7,heat:.6,seed:9});
 s.ball([d*.172,1.0,0],[.10,.10,.10],{around:9,steps:5,stuff:{...CHAR,color:'#15110f'},bind:'hips'});s.ball([d*.22,.575,0],[.070,.072,.070],{around:8,steps:5,stuff:{...CHAR,color:'#0c0a09',rough:1},bind:'shin'+k});
 // Knee: a worn boss with two folds under it.
 const kn=along(s,7),kv=along(s,5);facets(s,{nu:kn,nv:kv,bind:'shin'+k,seed:71+d,ash:.7,at:(i,j,p)=>{const a=(i/kn*2-1)*1.35,b=j/kv,l=Math.sin(Math.PI*Math.min(1,.10+.9*b));p.set(d*.221+Math.sin(a)*(.062+.034*l),.640-.125*b+.008*noise(i*3.1,j*2.7+d),.012+Math.cos(a)*(.068+.046*l)-(b>.55&&b<.85?.012:0));}});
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
 const nr=along(s,11);if(d>0)facets(s,{nu:nr,nv:4,bind:'footL',seed:91,stuff:STONE,ash:0,shade:p=>.55+.45*smooth(-.005,.03,p.y),at:(i,j,p)=>{const a=i%nr/nr*Math.PI*2,k=[0,.93,1.06,.98,0][j],n=.86+.30*noise(Math.sin(a)*1.7+4,Math.cos(a)*1.7);p.set(x0+.008+Math.sin(a)*.096*k*n,[.040,.038,.016,.0,.0][j],.035+Math.cos(a)*.168*k*n);}});
}
/** The one arm that is left, and where the other one burnt through. */
export function arms(s:Sculpt){
 const swell=(x:number,y:number,_z:number,front:number)=>.022*mound(x,y,0,1.75,.12,.10)+(front>0?.020*mound(x,y,.01,1.56,.07,.10):.016*mound(x,y,.0,1.58,.07,.12))-.012*line(x,y,[[-.09,1.67],[0,1.625],[.09,1.66]],.022)+.018*mound(x,y,-.02,1.23,.07,.10);
 block(s,{levels:[[1.900,.030,.030,-.352],[1.880,.072,.080,-.354],[1.83,.098,.105,-.357],[1.76,.106,.112,-.364],[1.64,.092,.096,-.386],[1.50,.082,.086,-.413],[1.405,.076,.080,-.431]],from:-Math.PI,to:Math.PI,nu:13,nv:9,bind:'armR',seed:101,square:1.1,relief:swell,cuts:[false,true],ash:.7,chip:.012,wall:.05});
 core(s,[[1.60,.09,.09,-.394],[1.37,.075,.08,-.438]],'armR',{thin:.030,around:7,heat:.6});s.ball([-.44,1.36,0],[.060,.062,.062],{around:8,steps:5,stuff:{...CHAR,color:'#0c0a09',rough:1},bind:'foreR'});
 const fore:readonly Level[]=[[1.335,.074,.078,-.438],[1.25,.084,.088,-.432],[1.14,.072,.076,-.420],[1.04,.056,.060,-.408],[.985,.052,.056,-.401]];
 for(const front of [true,false]){const h=Math.PI/2;block(s,{levels:fore,from:front?-h:h,to:front?h:3*h,nu:7,nv:8,bind:front?'foreR':'foreR-back',seed:front?111:113,square:1.15,relief:swell,wall:.04,chip:.010,ash:.4});}
 core(s,fore,'foreR',{thin:.030,around:7,heat:.8,seed:4});
 // The stump is hollow at its end, like the rest of it.
 block(s,{levels:[[1.895,.034,.034,.350],[1.870,.078,.082,.352],[1.80,.102,.108,.360],[1.68,.092,.096,.402],[1.59,.084,.088,.434]],from:-Math.PI,to:Math.PI,nu:12,nv:6,bind:'armL',seed:121,square:1.1,relief:swell,cuts:[false,true],ash:.7,chip:.016,wall:.05});
 block(s,{levels:[[1.582,.080,.084,.437],[1.53,.074,.078,.456],[1.485,.066,.070,.466]],from:-Math.PI,to:Math.PI,nu:11,nv:3,bind:'stump',seed:123,cuts:[true,true],ash:.5,chip:.045,wall:.030});
 core(s,[[1.66,.09,.09,.41],[1.52,.074,.074,.458]],'armL',{thin:.034,around:7,heat:.3});
 const r=dice(17);for(let i=0;i<6;i++){const a=i/6*Math.PI*2+r()*.5,l=.035+.085*r(),x=.462+Math.sin(a)*.056,z=Math.cos(a)*.060;s.strand([[x-.006,1.535,z*1.02],[x+.002,1.48,z],[x+.010+.012*r(),1.49-l,z*.9+.02*(r()-.5)]],.036+.008*r(),.005,{steps:2,flat:.55,stuff:CHAR,bind:'stump',shade:()=>.7+.5*r()});}
}
/** The carved scarf: once it flew behind its head, now it lies across the shoulders. Four pieces, front and back, white with
 * ash and burnt gesso wherever nothing has struck it. This is the line one reads at forty metres. */
const SCARF:readonly (readonly [from:number,to:number])[]=[[-.500,-.262],[-.258,-.012],[-.008,.232],[.236,.462]];
/** Its two edges by the way across: at the neck and outside, height and distance from the axis, in front and behind. Over the shoulder it leaves a gap, and through that the arm goes up. */
type Edge=readonly (readonly [x:number,innerY:number,innerZ:number,outerY:number,outerZ:number])[];
const FRONT:Edge=[[-.52,1.985,.012,1.880,.050],[-.42,1.985,.040,1.862,.128],[-.30,1.992,.060,1.848,.196],[-.15,1.998,.100,1.836,.252],[0,1.985,.128,1.822,.278],[.15,1.992,.102,1.830,.256],[.30,1.982,.060,1.846,.198],[.40,1.965,.040,1.842,.130],[.48,1.945,.012,1.838,.050]],
 BACK:Edge=[[-.52,1.985,.008,1.880,.055],[-.42,1.985,.040,1.866,.140],[-.30,1.995,.060,1.850,.196],[-.15,2.010,.086,1.842,.226],[0,2.015,.100,1.836,.236],[.15,2.008,.086,1.838,.226],[.30,1.985,.060,1.845,.194],[.40,1.965,.040,1.842,.138],[.48,1.945,.010,1.838,.050]];
const between=(t:Edge,x:number,c:1|2|3|4)=>{let i=0;while(i<t.length-2&&x>t[i+1][0])i++;return mix(t[i][c],t[i+1][c],smooth(0,1,(x-t[i][0])/(t[i+1][0]-t[i][0]))*.5+.5*(x-t[i][0])/(t[i+1][0]-t[i][0]));};
/** One carved fold from its crease to the next: how far across, and how high. It climbs, and drops off sharply like a shingle. */
const RIDGE:readonly (readonly [at:number,high:number])[]=[[0,.05],[.14,.62],[.48,.95],[.86,1],[1,.10]],FOLDS=3;
export function scarf(s:Sculpt){
 const inner=new THREE.Vector3(),outer=new THREE.Vector3(),over=new THREE.Vector3(),ridge=s.detail<1?[RIDGE[0],[.34,.88],RIDGE[3],RIDGE[4]] as const:RIDGE,nv=along(s,8);
 for(const front of [true,false])SCARF.forEach(([a,b],k)=>{
  const sign=front?1:-1,table=front?FRONT:BACK,torn=(v:number)=>k===0&&v<.01||k===3&&v>.99,bind='scarf'+k,crease=(i:number,x:number)=>i<=0?0:i>=FOLDS?1:(i+.16*Math.sin(x*7+(front?.4:2.2))+.55*x)/FOLDS+.02;
  const at=(w:number,high:number,under:number,v:number,p:THREE.Vector3)=>{
   const x=mix(a,b,v),g=(c:1|2|3|4)=>between(table,x,c),arch=Math.sin(Math.PI*w);inner.set(x,g(1),sign*g(2));outer.set(x,g(3)+.014*Math.sin(x*21+(front?1:3)),sign*g(4));
   p.copy(inner).lerp(outer,w);over.set(0,Math.abs(outer.z-inner.z),sign*(inner.y-outer.y)).normalize();
   p.addScaledVector(over,under?-.020*arch:(.022*arch**.7+(.004+.028*high)*Math.sin(Math.PI*Math.min(1,.16+.80*w))**.5)*(1-.4*smooth(.36,.50,Math.abs(x))));
   // Broken, not cut: long and slanting on its right, short on its left.
   if(torn(v))p.x+=k===0?.050+.070*(w-.6)-.050*(noise(w*5+(front?0:3),1.3)-.4):.040*(noise(w*6+(front?0:3),9.9)-.4)-.030*w;p.y-=.030*p.x;};
  // Every fold is a net of its own: a chisel leaves the crease between two of them sharp.
  for(let i=0;i<FOLDS;i++){const row=(u:number)=>ridge[Math.round(u*(ridge.length-1))],across=(u:number,x:number)=>mix(crease(i,x),crease(i+1,x),row(u)[0]);
   s.net({nu:ridge.length-1,nv,exact:true,flip:front,stuff:BURNT,bind,at:(u,v,p)=>at(across(u,mix(a,b,v)),row(u)[1],0,v,p),
    blend:[[ASH,(p,u)=>.5*(1-row(u)[1])+.35*smooth(.45,.8,noise(p.x*9,p.y*13,p.z*13+3))],
     [CHAR,(p,u,v)=>torn(v)?.9:Math.max(.80*smooth(.45,0,row(u)[1]),smooth(.61,.68,noise(p.x*17+5,p.y*22,p.z*22)*.8+.2*noise(p.x*60,p.y*60,p.z*60)+.24*smooth(.74,1,across(u,p.x))+.10*(1-smooth(0,.10,Math.min(v,1-v)))))]]});}
  s.net({nu:2,nv,exact:true,flip:!front,stuff:CHAR,bind,at:(u,v,p)=>at(u,0,u>0&&u<1?1:0,v,p)});
  // The faces of the joints, and of the breaks.
  const rows=Array.from({length:FOLDS},(_,i)=>ridge.slice(i?1:0).map(([q,h])=>[i,q,h] as const)).flat();
  for(const v of [0,1])s.net({nu:rows.length-1,nv:1,exact:true,flip:front===(v===1),stuff:CHAR,bind,shade:(_p,_u,d)=>1-.6*d,at:(u,d,p)=>{const [i,q,h]=rows[Math.round(u*(rows.length-1))],x=mix(a,b,v);at(mix(crease(i,x),crease(i+1,x),q),h,d,v,p);}});
 });
}

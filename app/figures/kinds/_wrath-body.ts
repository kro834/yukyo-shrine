import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound,pit} from '../relief.ts';
import {ASH,BURNT,CHAR,block,core,facets,type Level} from './_wrath-wood.ts';

const STONE:Stuff={color:'#4a463f',rough:.9,grain:.5,mottle:.5};
/** Nothing that was dragged down a flight of steps is true any more: the left shoulder hangs, the joints run in slight waves. */
const askew=(p:THREE.Vector3)=>{p.y+=-.030*p.x+.016*(noise(p.x*4+2,p.y*2,p.z*4)-.5);p.x+=.010*Math.sin(p.y*5);};
/** Trunk of a gate guardian: slabs of breast, a rib arch, a round belly; behind, shoulder blades and two bulges over the loins. */
const muscle=(x:number,y:number,_z:number,front:number)=>{
 const a=Math.abs(x),f=smooth(-.1,.35,front),b=smooth(-.1,.35,-front),slab=Math.min(1,1.7*mound(a,y,.175,1.70,.185,.165));
 return f*(.056*slab-.020*line(a,y,[[.02,1.60],[.10,1.545],[.23,1.555],[.34,1.63]],.034)-.022*line(a,y,[[0,1.86],[0,1.56]],.035)+.026*line(a,y,[[0,1.505],[.10,1.475],[.20,1.41],[.30,1.35]],.034)+.024*(mound(a,y,.30,1.50,.05,.030,-.5)+mound(a,y,.315,1.435,.05,.030,-.5)+mound(a,y,.31,1.37,.05,.030,-.5))+.062*mound(a,y,.02,1.215,.26,.155)-.020*line(a,y,[[0,1.36],[.13,1.345],[.24,1.29]],.022)-.026*pit(a,y,0,1.19,.026,.034)-.014*line(a,y,[[0,1.30],[0,1.13]],.03))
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
  block(s,{levels:TRUNK.chest,...half,nu:23,nv:15,bind:'chest'+k,seed:11+d,square:1.12,relief:muscle,warp:askew,ash:.62,chip:.016,cuts:[false,true]});
  block(s,{levels:TRUNK.belly,...half,nu:20,nv:7,bind:'belly'+k,seed:21+d,square:1.1,relief:muscle,warp:askew,ash:.45,chip:.013});
  block(s,{levels:TRUNK.pelvis,...half,nu:15,nv:6,bind:'pelvis'+k,seed:31+d,square:1.1,warp:askew,ash:.6,chip:.012,relief:(x,y,z)=>-.016*Math.abs(Math.sin(Math.atan2(x,z)*7+y*16))*smooth(1.03,1.05,y)});
 }
 core(s,[...TRUNK.chest.slice(2)],'chest',{seed:3,heat:1,around:16,warp:askew});core(s,[[1.40,.302,.198],...TRUNK.belly.slice(1),[1.02,.29,.2]],'spine',{seed:5,around:16,warp:askew});
 // Neck as thick as the jaw, sunk between the shoulders.
 block(s,{levels:[[2.10,.098,.100,0,.025],[2.02,.108,.112,0,.015],[1.94,.135,.128,0,0]],from:-Math.PI,to:Math.PI,nu:12,nv:3,bind:'neck',seed:41,cuts:[false,false],ash:.2,relief:(x,y,_z,f)=>f>0?.014*line(Math.abs(x),y,[[.035,1.95],[.085,2.10]],.025):0});
}
/** Skirt of carved folds, blown to its right and burnt off in teeth. A plate is one board: folded in front, plain behind. */
export const PLATES:readonly (readonly [name:string,bearing:number,half:number])[]=[['frontR',-.52,.56],['frontL',.52,.56],['sideL',1.52,.54],['backL',2.60,.58],['backR',-2.60,.58],['sideR',-1.52,.54]];
export function skirt(s:Sculpt){
 PLATES.forEach(([name,at,half],k)=>{
  const r=dice(k*7+3),n=Math.max(5,Math.round(10*Math.sqrt(s.detail))),teeth=Array.from({length:n+1},(_,i)=>.045+.115*(i%2?r()*.45:.45+.55*r())),out=k%2?.012:0;
  s.net({nu:n*2,nv:Math.max(4,Math.round(8*Math.sqrt(s.detail))),exact:true,closed:true,stuff:CHAR,bind:'skirt-'+name,
   blend:[[ASH,(p,u,v)=>.55*(u<.5?1:.2)*smooth(.25,.65,noise(p.x*17,p.y*7,p.z*17))*smooth(.35,.95,fold(at+half*(2*Math.min(u,1-u)*2-1),v,k))*(1-.6*v)]],
   shade:(_p,u,v)=>(u<.5?.45+.75*fold(at+half*(4*u-1),v,k):.6)*mix(1,.55,smooth(.75,1,v)),
   at:(u,v,p)=>{const c=Math.round(u*n*2),q=c<=n?c/n:2-c/n,inner=c>n&&c<n*2,i=Math.round(q*n),low=.70+teeth[i]+.05*Math.abs(Math.cos(at)),a=at+half*(2*q-1),y=mix(1.085,low,v),w=a-.26*v*v,f=fold(a,v,k),edge=Math.sin(Math.PI*q)**.4;
    const thick=inner?mix(.030,.008,v)*edge:0,rx=mix(.296,.375,v**.8)+out+.040*f*smooth(0,.35,v)-thick,rz=mix(.212,.300,v**.8)+out+.040*f*smooth(0,.35,v)-thick;p.set(Math.sin(w)*rx,y-.010*f*v,Math.cos(w)*rz);askew(p);}});
 });
}
/** Ridge of a carved fold by bearing: one flank steep, the other long, as a wind from its left would lay them. */
const fold=(a:number,v:number,seed:number)=>{const x=a*5.2+.9*v+.5*Math.sin(a*3+seed),t=x-Math.floor(x);return t<.72?t/.72:(1-t)/.28;};
/** Legs: thigh and shin are each a front and a back board round a dark core; the knee is a cap over a hole. */
export function leg(s:Sculpt,k:'L'|'R'){
 const d=k==='L'?1:-1,th:readonly Level[]=[[1.03,.108,.115,d*.175,-.005],[.94,.122,.128,d*.185,0],[.78,.112,.118,d*.202,.006],[.655,.096,.100,d*.214,.008],[.60,.090,.094,d*.219,.008]],sh:readonly Level[]=[[.555,.090,.092,d*.221,.002],[.48,.092,.096,d*.223,-.008],[.38,.090,.098,d*.226,-.016],[.24,.072,.076,d*.229,-.010],[.125,.064,.068,d*.230,-.004],[.085,.070,.074,d*.230,-.002]];
 const strain=(x:number,y:number,z:number,front:number)=>front>0?.018*mound(x*d,y,-.02,.80,.075,.14)+.022*mound(x*d,y,-.045,.68,.045,.06)+.016*line(x*d,y,[[-.01,.53],[.0,.16]],.030)-.010*line(x*d,y,[[.05,.92],[-.03,.68]],.025):.030*mound(x*d,y,.02,.42,.085,.115)+.016*mound(x*d,y,0,.82,.09,.14)-.010*line(x,y,[[0,.95],[0,.64]],.028)+0*z;
 for(const [part,levels,nv] of [['thigh',th,8],['shin',sh,9]] as const)for(const front of [true,false]){
  const h=Math.PI/2;block(s,{levels,from:front?-h:h,to:front?h:3*h,nu:7,nv,bind:front?part+k+'-front':part+k,seed:(part==='thigh'?51:61)+(front?0:2)+(d>0?0:1),square:1.15,relief:strain,wall:.05,chip:.010,ash:.4,cuts:[part==='shin',true]});
 }
 core(s,th,'thigh'+k,{thin:.045,around:7,heat:.7,seed:7});core(s,sh,'shin'+k,{thin:.040,around:7,heat:.6,seed:9});
 s.ball([d*.172,1.0,0],[.10,.10,.10],{around:9,steps:5,stuff:{...CHAR,color:'#15110f'},bind:'hips'});s.ball([d*.22,.575,0],[.070,.072,.070],{around:8,steps:5,stuff:{...CHAR,color:'#0c0a09',rough:1},bind:'shin'+k});
 // Knee: a worn boss with two folds under it.
 facets(s,{nu:7,nv:5,bind:'shin'+k,seed:71+d,ash:.7,at:(i,j,p)=>{const a=(i/7*2-1)*1.35,b=j/5,l=Math.sin(Math.PI*Math.min(1,.10+.9*b));p.set(d*.221+Math.sin(a)*(.062+.034*l),.640-.125*b+.008*noise(i*3.1,j*2.7+d),.012+Math.cos(a)*(.068+.046*l)-(b>.55&&b<.85?.012:0));}});
 foot(s,k,d);
}
function foot(s:Sculpt,k:'L'|'R',d:number){
 // The left one still stands on the piece of rock it was carved with.
 const up=d>0?.036:0,x0=d*.232,r=dice(80+d),spread=d*.10,place=(x:number,y:number,z:number):Vec=>[x0+x+z*spread*.6,y+up,z];
 const rows=[[-.075,.030,.050,.052],[-.055,.044,.075,.066],[-.005,.050,.120,.070],[.045,.052,.098,.066],[.095,.060,.066,.050],[.140,.066,.046,.034],[.165,.062,.034,.026]];
 facets(s,{nu:10,nv:rows.length+1,bind:'foot'+k,seed:83+d,ash:.55,at:(i,j,p)=>{const end=j===0||j===rows.length+1,q=rows[Math.max(0,Math.min(rows.length-1,j-1))],a=i%10/10*Math.PI*2,si=Math.sin(a),co=Math.cos(a),x=si*q[1]*(end?.35:1)*(1+(si*d>0?.04:0)),y=co>0?.035+co*(q[2]-.035)*(end?.4:1):.035*(1+co*(end?.4:1));
  const c=place(x,Math.max(0,y+.004*Math.sin(i*7.3+j*3.1)),q[0]);p.set(...c);}});
 for(let i=0;i<5;i++){const w=[.021,.0145,.0140,.0135,.0125][i],l=[.052,.048,.042,.034,.026][i],x=d*[-.043,-.012,.013,.036,.056][i],z=.155-[0,.0,.006,.016,.030][i],h=.8+.4*r();
  s.limb([place(x,.022,z-.012),place(x*1.03,.028*h+.002,z+l*.45),place(x*1.06,.013,z+l)],[w,w*1.02,w*.62],{around:6,steps:3,flat:.95,stuff:CHAR,bind:'foot'+k,shade:()=>.8+.4*r(),blend:[ASH,p=>.45*smooth(.022+up,.036+up,p.y)*smooth(.3,.6,noise(p.x*40,p.z*40))]});}
 if(d>0)facets(s,{nu:11,nv:4,bind:'footL',seed:91,stuff:STONE,ash:0,shade:p=>.55+.45*smooth(-.005,.03,p.y),at:(i,j,p)=>{const a=i%11/11*Math.PI*2,k=[0,.93,1.06,.98,0][j],n=.86+.30*noise(Math.sin(a)*1.7+4,Math.cos(a)*1.7);p.set(x0+.008+Math.sin(a)*.096*k*n,[.040,.038,.016,.0,.0][j],.035+Math.cos(a)*.168*k*n);}});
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
 const r=dice(17);for(let i=0;i<8;i++){const a=i/8*Math.PI*2+r()*.5,l=.05+.13*r()**1.5,x=.462+Math.sin(a)*.056,z=Math.cos(a)*.060;s.strand([[x-.006,1.535,z*1.02],[x+.002,1.48,z],[x+.010+.012*r(),1.49-l,z*.9+.02*(r()-.5)]],.017+.008*r(),.0015,{steps:2,flat:.5,stuff:CHAR,bind:'stump',shade:()=>.7+.5*r()});}
}
/** The carved scarf: once it flew behind its head, now it lies across the shoulders. Four pieces, front and back, white with
 * ash and burnt gesso wherever nothing has struck it. This is the line one reads at forty metres. */
export const SCARF:readonly (readonly [from:number,to:number])[]=[[-.500,-.262],[-.258,-.012],[-.008,.232],[.236,.462]];
const spline=(points:readonly (readonly number[])[])=>{const c=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p as Vec)),false,'centripetal');return c;};
const FRONT=spline([[-.52,1.885,.018],[-.44,1.930,.085],[-.33,1.950,.150],[-.17,1.918,.215],[0,1.880,.248],[.16,1.902,.226],[.30,1.940,.160],[.40,1.925,.095],[.48,1.880,.030]]),BACK=spline([[-.52,1.885,-.018],[-.44,1.925,-.100],[-.33,1.950,-.150],[-.17,1.940,-.195],[0,1.925,-.212],[.16,1.932,-.200],[.30,1.938,-.155],[.40,1.915,-.100],[.48,1.880,-.030]]);
export function scarf(s:Sculpt){
 const p0=new THREE.Vector3(),t=new THREE.Vector3(),up=new THREE.Vector3(),out=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
 for(const [front,path] of [[true,FRONT],[false,BACK]] as const){
  const table=Array.from({length:201},(_,i)=>path.getPoint(i/200).x),find=(x:number)=>{let i=0;while(i<199&&table[i+1]<x)i++;return (i+(x-table[i])/(table[i+1]-table[i]))/200;};
  SCARF.forEach(([a,b],k)=>{
   const broken=(v:number)=>k===0&&v<.01?1:k===3&&v>.99?1:0,nv=7,n=15;
   s.net({nu:n,nv,closed:true,flip:front,ends:[true,true],stuff:BURNT,bind:'scarf'+k,
    blend:[[CHAR,(p,u,v)=>{const near=Math.min(v,1-v)*4,low=.5-.5*Math.cos(u*Math.PI*2);return Math.max(broken(v),smooth(.52,.66,noise(p.x*26+5,p.y*30,p.z*26)+.22*(1-smooth(0,.35,near))+.28*smooth(.72,1,low)),.0);}]],
    shade:(p,u,v)=>(.62+.38*ridge(u,p.x))*(broken(v)?.6:1),
    at:(u,v,p)=>{const x=mix(a,b,v),w=find(x);path.getPoint(w,p0);path.getTangent(w,t);out.crossVectors(t,UP).normalize();if(!front)out.negate();up.crossVectors(out,t).normalize();if(up.y<0)up.negate();
     const c=u*Math.PI*2,co=Math.cos(c),si=Math.sin(c),thin=1-.35*smooth(.38,.50,Math.abs(x)),h=(.066+.006*noise(x*9,front?1:5))*thin,d=(.036+.022*ridge(u,x)*(si>0?1:.2))*thin,tear=broken(v)*(.030*(noise(u*9,k*3.3)-.35));
     p.copy(p0).addScaledVector(up,Math.sign(co)*Math.abs(co)**.8*h).addScaledVector(out,Math.sign(si)*Math.abs(si)**.8*d);p.x+=(k===0?-1:1)*tear;p.y-=.030*p.x;}});
  });
 }
}
/** Three folds that run along the scarf and slowly round it. */
const ridge=(u:number,x:number)=>{const q=u*7+x*2.6+.4*Math.sin(x*11),t=q-Math.floor(q);return t<.65?t/.65:(1-t)/.35;};

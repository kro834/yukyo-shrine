import * as THREE from 'three';
import {bipedBones} from '../biped.ts';
import {hand} from '../hand.ts';
import {AI,CHA,DORO_DRY,HADA,HADA_K,KOBOKU,KURO,MOMEN,ROKUSHO,SUSU,TSUME,WARA} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {dice,handOver,mix,noise,pleat,smooth,type Bind,type Ring,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';

/** The body of 枯枝の巡礼: a travelling coat with nobody in it but dead wood. A pilgrim's staff took root, went down
 * through the one who leaned on it and came up again through his back and his hat. */
const BARK:Stuff={color:'#2c241b',rough:.95,grain:.58,mottle:.5},LICHEN:Stuff={...ROKUSHO,mottle:.5},WORN:Stuff={color:'#6e655a',rough:.60,grain:.52,mottle:.4},STRAW:Stuff={color:'#7a6842',rough:.97,grain:.45,mottle:.5},MOSS:Stuff={color:'#3a3f2b',rough:1,mottle:.5},
 /** Its threads are drawn by grain, not weave: with weave the shader also creases cloth, in closed rings that show on white in raking light. */WHITE:Stuff={...MOMEN,mottle:.12,weave:.05,grain:.26},WASHED:Stuff={...MOMEN,color:'#6e655a',mottle:.1},SOAKED:Stuff={...AI,rough:.40,wet:.55},CORD:Stuff={...WARA,color:'#3d3322'};
const TAU=Math.PI*2,D=Math.PI/180;
type Shares=readonly (readonly [string,number])[];
/** Where things are at rest. The poses need the same places. */
export const HAT:Vec=[0,1.83,.02],GRIP=1.12,STAFF=1.50,STAFF_AT:Vec=[-.62,0,.30],/** Wrist of the grown-over hand, seen from the grip. */HEEL:Vec=[-.016,-.004,-.082];
const MAIN:readonly Vec[]=[[.105,1.845,-.195],[.125,2.172,-.215],[.095,2.520,-.200],[.110,2.735,-.190]],FORK:readonly Vec[]=[[.135,2.172,-.215],[.150,2.450,-.205],[.140,2.688,-.215]],SECOND:readonly Vec[]=[[-.115,1.845,-.175],[-.128,2.163,-.180],[-.115,2.373,-.170],[-.125,2.500,-.178]];
/** Smooth interpolation through rows of numbers sorted by their first column. */
const along=(rows:readonly (readonly number[])[],x:number,c:number)=>{
 const up=rows[0][0]<rows[1][0],n=rows.length;let i=0;while(i<n-2&&(up?x>rows[i+1][0]:x<rows[i+1][0]))i++;
 const a=rows[i],b=rows[i+1],h=b[0]-a[0],t=Math.max(0,Math.min(1,(x-a[0])/h)),slope=(k:number)=>{const p=rows[Math.max(0,k-1)],q=rows[Math.min(n-1,k+1)];return (q[c]-p[c])/(q[0]-p[0])*h;},m=slope(i),o=slope(i+1),t2=t*t,t3=t2*t;
 return (2*t3-3*t2+1)*a[c]+(t3-2*t2+t)*m+(3*t2-2*t3)*b[c]+(t3-t2)*o;
};
/** Height, half width, half depth, middle: shoulders of somebody starved, a waist drawn in by a cord, a hem like a bell. */
const COAT=[[1.61,.058,.060,-.004],[1.575,.074,.070,-.004],[1.53,.116,.088,-.004],[1.475,.164,.104,-.004],[1.40,.188,.114,-.002],[1.29,.170,.118,.002],[1.17,.146,.110,.004],[1.055,.128,.102,.004],[.93,.158,.122,.002],[.78,.192,.142,0],[.52,.224,.168,-.005],[.20,.234,.178,-.005]] as const;
/** Half width of the slit in front. */
const SLIT=.060,bearing=(p:{x:number;z:number})=>Math.atan2(p.x,p.z);
const wall=(a:number,y:number):[number,number]=>[Math.sin(a)*along(COAT,y,1),Math.cos(a)*along(COAT,y,2)+along(COAT,y,3)];
/** Depth of the coat's front edge at a height. */
const edgeZ=(y:number,x=SLIT)=>wall(Math.asin(Math.min(.98,x/along(COAT,y,1))),y)[1];
const CHAINS=[['hemFL',.42],['hemOL',.80],['hemL',1.27],['hemB',Math.PI],['hemR',-1.27],['hemOR',-.80],['hemFR',-.42]] as const,TOP=.97,KNEE=.74,TIP=.32;
/** The free ends of the two fronts count as so close together that both ride on whichever thigh is ahead: from the side
 * nobody sees between them. */
export const HEM=CHAINS.map(([name,a])=>{const [x,z]=wall(a,TIP);return {name,a,tip:[Math.abs(a)<.6?x*.38:x,TIP,z] as Vec};});
const RING=[...CHAINS].sort((a,b)=>a[1]-b[1]);
/** The coat hangs from the shoulders; its two fronts are doors, and the front corners of the hem hang from those doors. */
const cloth:Bind=p=>{
 const a=bearing(p),out:[string,number][]=[],low=1-smooth(TOP-.07,TOP+.07,p.y),deep=1-smooth(KNEE-.07,KNEE+.07,p.y),door=(1-smooth(.62,1.25,Math.abs(a)))*(1-smooth(1.34,1.50,p.y)),side=smooth(-.07,.07,p.x),rest=1-low;
 if(rest>0){const s=smooth(.99,1.12,p.y),c=smooth(1.17,1.33,p.y),k=rest*(1-door);out.push(['hips',k*(1-s)],['spine',k*s*(1-c)],['chest',k*c],[side>.5?'doorL':'doorR',rest*door*Math.max(side,1-side)],[side>.5?'doorR':'doorL',rest*door*Math.min(side,1-side)]);}
 if(low>0){let i=RING.length-1;for(let k=0;k<RING.length;k++)if(a>=RING[k][1])i=k;if(a<RING[0][1])i=RING.length-1;const one=RING[i],two=RING[(i+1)%RING.length],span=(two[1]-one[1]+TAU)%TAU,t=smooth(0,1,((a-one[1]+TAU)%TAU)/span);for(const [n,w] of [[one[0],1-t],[two[0],t]] as const)out.push([n,low*w*(1-deep)],[n+'b',low*w*deep]);}
 return out;
};
/** A band of doubled cloth along a path, its face turned towards a normal given at every point. */
function ribbon(s:Sculpt,path:readonly Vec[],faces:readonly Vec[],o:{width:number|((v:number)=>number);thick:number;steps:number}&Skin){
 const line3=new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p)),false,'centripetal'),turn=new THREE.CatmullRomCurve3(faces.map(p=>new THREE.Vector3(...p))),n=new THREE.Vector3(),side=new THREE.Vector3(),w=typeof o.width==='number'?()=>o.width as number:o.width;
 s.net({...o,nu:6,nv:o.steps,exact:s.detail===1,closed:true,ends:[true,true],at:(u,v,out)=>{const t=line3.getTangent(v);turn.getPoint(v,n);n.addScaledVector(t,-n.dot(t)).normalize();side.crossVectors(n,t);const k=Math.round(u*6)%6,x=[-.5,0,.5,.5,0,-.5][k];line3.getPoint(v,out);out.addScaledVector(side,x*w(v)).addScaledVector(n,(k>2?-.5:.5)*o.thick*(x?1:1.25));}});
}
const jitter=(p:THREE.Vector3,k:number,f=22)=>{const x=noise(p.x*f,p.y*f*.6,p.z*f)-.5,y=noise(p.y*f*.6+9,p.z*f,p.x*f)-.5;p.x+=x*k;p.z+=y*k;};
/** Dead wood: a kink and a swelling at every node, thinner between them, lichen where water stands. `path` lists the joints;
 * between two of them it breaks its line `nodes` times. */
function bough(s:Sculpt,path:readonly Vec[],radii:readonly number[],nodes:readonly number[],seed:number,bind:Bind,o:{around?:number;sway?:number;ends?:readonly [boolean,boolean]}={}){
 const r=dice(seed),rings:Ring[]=[];path.forEach((p,i)=>{rings.push({at:p,rx:radii[i]*1.10});const q=path[i+1];if(!q)return;for(let k=1;k<=nodes[i];k++){const t=(k-.25+.5*r())/(nodes[i]+1),l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),d=(o.sway??.075)*l,a=r()*TAU,w=mix(radii[i],radii[i+1],t);rings.push({at:[mix(p[0],q[0],t)+Math.sin(a)*d,mix(p[1],q[1],t),mix(p[2],q[2],t)+Math.cos(a)*d],rx:w*(k%2?1.06:.84)});}});
 s.loft(rings.map(x=>({...x,rz:x.rx*.88})),{around:o.around??7,steps:rings.length-1+Math.round(rings.length*.7),ends:o.ends??[false,true],stuff:BARK,bind,push:(p,u)=>{jitter(p,.013,34);p.y+=.006*Math.sin(u*TAU*2+p.y*40);},shade:p=>.75+.5*noise(p.x*70,p.y*9,p.z*70),blend:[LICHEN,p=>.75*smooth(.56,.72,noise(p.x*17,p.y*11,p.z*17))]});
}
/** Places along a chain of links with the crookedness of something that grew, and its thickness there. */
const between=(a:Vec,b:Vec,t:number,x=0,z=0):Vec=>[mix(a[0],b[0],t)+x,mix(a[1],b[1],t),mix(a[2],b[2],t)+z];

export function bones(s:Sculpt){
 bipedBones(s,{hips:.985,spine:1.10,chest:1.28,neck:1.52,head:1.585,neckZ:.0,headZ:.01,shoulder:[.180,1.455,-.005],elbow:[.212,1.168,-.020],wrist:[.222,.902,.010],stance:.10,knee:.505,ankle:.075});
 s.bone('staff',null,[STAFF_AT[0],GRIP,STAFF_AT[2]]);s.bone('hat',null,HAT);
 s.bone('main0','chest',MAIN[0]);s.bone('main1','main0',MAIN[1]);s.bone('main2','main1',MAIN[2]);s.bone('fork0','main0',FORK[0]);s.bone('fork1','fork0',FORK[1]);
 s.bone('second0','chest',SECOND[0]);s.bone('second1','second0',SECOND[1]);s.bone('second2','second1',SECOND[2]);
 for(const [k,d] of [['L',1],['R',-1]] as const)s.bone('door'+k,'spine',[d*.140,1.10,-.005]);
 // What hangs in front of a leg hangs from the door on that side; when he goes down, it is laid over the thigh.
 for(const [k,d] of [['L',1],['R',-1]] as const)s.bone('lap'+k,'door'+k,[d*.08,.985,-.030]);
 for(const [name,a] of CHAINS){const at=(y:number,k=1):Vec=>{const [x,z]=wall(a,y);return [x*k,y,z*k];};s.bone(name,Math.cos(a)>.2?'lap'+name.slice(-1):'hips',at(TOP,.9));s.bone(name+'b',name,at(KNEE));}
}

function coat(s:Sculpt,longer:number){
 const few=s.detail<1;
 // Six tongues of cloth are left of the hem, each torn at its own slant.
 const shreds=[[.70,.36,.15,.6],[1.46,.42,.21,-.7],[2.30,.44,.12,.4],[3.12,.42,.23,.8],[4.05,.50,.16,-.5],[5.12,.58,.21,.7]] as const,
  hem=(a:number)=>{let most=0;for(const [at,w,long,slant] of shreds){const x=(a-at)/w;if(Math.abs(x)<1)most=Math.max(most,(long+longer)*(1-Math.abs(x)**3)*(.72+.28*slant*x*1.5));}return .530-most+.055*(noise(a*15,3.3)-.5)+.03*(noise(a*41,7.1)-.5);};
 // Roots have gone down his spine and out to the shoulder blades; the cloth is stretched over them.
 const roots=(x:number,y:number)=>Math.max(line(x,y,[[.03,1.42],[.016,1.32],[-.012,1.22],[.008,1.12],[-.004,1.02]],.030),.9*line(x,y,[[.02,1.40],[.070,1.32],[.086,1.20]],.024),.8*line(x,y,[[-.02,1.40],[-.072,1.35],[-.108,1.26]],.022));
 const gather=(a:number,y:number)=>pleat(a,1.1-y,{depth:1,count:8,seed:2,twist:.35,sharp:.6}),slack=(a:number,y:number)=>pleat(a,y,{depth:1,count:5,seed:6,twist:2.6,sharp:.6});
 const depth=(a:number,y:number)=>.25*smooth(1.05,.70,y)*gather(a,y)+.23*smooth(1.05,1.12,y)*(1-smooth(1.33,1.49,y))*slack(a,y)+.06*smooth(1.17,1.10,y)*smooth(1.02,1.07,y)*gather(a*2.6,y);
 // Rows lie close at the shoulders, at the cord and in the torn hem.
 const rows=[[0,1.61],[.10,1.555],[.20,1.49],[.42,1.27],[.56,1.10],[.62,1.05],[.72,.86],[.86,.60],[1,.53]] as const;
 s.net({stuff:AI,bind:cloth,nu:few?48:56,nv:few?17:19,at:(u,v,out)=>{
  const y0=along(rows,v,1),open=Math.asin(Math.min(.97,(SLIT+.012)/along(COAT,y0,1))),a=open+(TAU-2*open)*u,y=v>.86?mix(.60,hem(a),(v-.86)/.14):y0,[x,z]=wall(a,y),k=1-depth(a,y),back=smooth(.02,-.05,z),lifted=Math.max(0,1-Math.hypot((x-.012)/.115,(y-1.475)/.075))**1.5;
  out.set(x*k,y+.014*x/.2*smooth(1.2,1.5,y)+.030*back*lifted,z*k-back*(.017*roots(x,y)+.030*lifted));
 },
  shade:p=>{const a=(bearing(p)+TAU)%TAU;return (1-.62*Math.min(1,3.2*depth(a,p.y)))*(1+.5*smooth(.02,-.05,p.z)*roots(p.x,p.y));},
  blend:[[CHA,p=>.95*smooth(.40,.54,.62*noise(p.x*7+4,p.y*4,p.z*7)+.38*noise(p.x*38,p.y*5,p.z*38)+.30*smooth(1.20,1.50,p.y)+.16*smooth(.02,-.08,p.z)-.14)],[DORO_DRY,p=>.36*smooth(1.40,1.53,p.y)*smooth(.3,.7,noise(p.x*21,p.y*8,p.z*21))],[SOAKED,p=>1-smooth(.42,.62+.12*noise(p.x*9,p.z*9),p.y)],[DORO_DRY,p=>{const at=.600+.12*noise(p.x*9,p.z*9);return .6*smooth(at-.02,at,p.y)*(1-smooth(at+.008,at+.035,p.y));}]],
  cut:(u,v)=>{const y=along(rows,v,1),a=.38+(TAU-.76)*u,x=Math.sin(a)*.17;return Math.cos(a)<0&&((x-.012)/.055)**2+((y-1.50)/.030)**2<1;}});
 // What tore there stands up round the wood.
 for(const [x,y,dx,dy,w] of [[-.050,1.455,-.030,.045,.016],[-.012,1.428,-.008,-.040,.015],[.040,1.435,.018,-.045,.014],[.085,1.470,.040,.035,.015],[.015,1.535,.005,.050,.013]] as const){const z=-Math.sqrt(Math.max(0,1-(x/.19)**2))*.112-.012;s.strand([[x,y,z],[x+dx*.5,y+dy*.5,z-.030],[x+dx,y+dy,z-.034]],w,.003,{steps:2,flat:.25,stuff:AI,bind:'chest'});}
 // Two roots went the other way: down from the knot, out over the cloth beside his spine, and in again above the cord.
 for(const [path,w] of [[[[.030,1.452],[.040,1.395],[.056,1.330],[.030,1.262],[.046,1.185],[.024,1.105]],.0125],[[[-.018,1.440],[-.046,1.385],[-.074,1.318],[-.066,1.255],[-.090,1.195]],.0095]] as const){const n=path.length-1;s.limb(path.map(([x,y],i)=>[x,y,wall(Math.PI-Math.asin(x/along(COAT,y,1)),y)[1]+(i===n?.020:i?-.002:-.020)] as Vec),path.map((_p,i)=>w*(1-.80*i/n)*(i%2?1.2:1)),{around:5,steps:few?6:n+4,stuff:BARK,bind:cloth});}
 // Threads that still hang where the cloth has gone.
 const r=dice(8);for(let i=0;i<9;i+=few?2:1){const a=.55+(TAU-1.1)*(i+.6*r())/9,y=hem(a),[x,z]=wall(a,y),l=.05+.09*r();s.strand([[x*.99,y+.02,z*.99],[x+.01*(r()-.5),y-l*.5,z+.01*(r()-.5)],[x+.03*(r()-.5),y-l,z+.03*(r()-.5)]],.0026,.0012,{steps:2,flat:.8,stuff:SOAKED,bind:cloth});}
 // The doubled edge: up one front, round the nape, down the other. It stands proud of what the slit shows.
 const path:Vec[]=[],faces:Vec[]=[],by=SLIT+.018;for(const d of [1,-1]){const ys=[.60,.78,.93,1.055,1.18,1.31,1.44,1.525],list=ys.map((y,i)=>[d*(y>1.5?.062:by+.008*Math.sin(i*2.3+d*1.4)),y-(d>0&&y<.7?.035:0),edgeZ(y,by)+.004] as Vec),norm=ys.map(y=>[d*.45*(y>1.5?1.5:1),y>1.5?.35:0,1] as Vec);if(d>0){path.push(...list,[.066,1.592,.018],[0,1.622,-.060]);faces.push(...norm,[.9,.35,.15],[0,.3,-1]);}else{path.push([-.064,1.594,.016],...list.reverse());faces.push([-.9,.35,.15],...norm.reverse());}}
 ribbon(s,path,faces,{width:v=>.038+.014*noise(v*17,2),thick:.014,steps:few?26:34,stuff:{...AI,color:'#17212b',rough:.96},bind:cloth,blend:[[CHA,p=>.6*smooth(.4,.7,noise(p.x*8,p.y*11,p.z*8))],[SOAKED,p=>1-smooth(.56,.70,p.y)]]});
 // The back-cloth, worn in front: the one white thing. It lies flat and set back, so that it is gone from the side.
 // Three columns were once written on it; rain has washed them to a grey that nobody can read.
 const strokes=(x:number,y:number)=>{let most=0;for(const [at,from,to] of [[-.034,1.42,.90],[.001,1.50,.78],[.033,1.38,1.00]] as const)most=Math.max(most,(1-smooth(.005,.016,Math.abs(x-at-.004*Math.sin(y*31+at*90))))*smooth(to-.12,to+.10,y)*(1-smooth(from-.02,from+.02,y))*(.35+.65*smooth(.30,.62,noise(y*16+at*300,1.7,2.2))));return most;},
  // It lay folded in a chest for years: two lines down and three across have never gone out of it.
  kept=(x:number,y:number)=>{let most=0;for(const at of [-.052,.050])most=Math.max(most,1-smooth(0,.011,Math.abs(x-at)));for(const at of [1.33,1.06,.80])most=Math.max(most,.8*(1-smooth(0,.020,Math.abs(y-at-.05*x))));return most;},
  sag=(x:number,y:number)=>.5+.5*Math.sin(x*62+2.6*noise(y*2.1,2)+.8*Math.sin(y*5));
 s.net({nu:12,nv:few?20:25,stuff:WHITE,bind:cloth,occlusion:.4,at:(u,v,out)=>{const tear=.030*noise(u*7,5)+.07*smooth(.50,1,u)+.03*noise(u*23,1),y=mix(1.600,.62+tear,v),x=(u-.5)*2*Math.min(.089,along(COAT,y,1)*.78),e=edgeZ(y,by)+.0115-.0205,hidden=smooth(.062,.084,Math.abs(x));out.set(x,y+.022*smooth(.03,0,v),mix(e-.012*smooth(.035,0,v)-(.009*(1-sag(x,y))+.003*kept(x,y))*smooth(1.58,1.45,y),Math.min(e,edgeZ(y,Math.min(.12,Math.abs(x)))-.032),hidden));},
  shade:p=>(.80+.20*sag(p.x,p.y))*(1-.20*kept(p.x,p.y)),
  blend:[[WASHED,p=>.62*strokes(p.x,p.y)],[{...MOMEN,color:'#8b7a5c'},p=>.42*smooth(.50,.66,noise(p.x*17+2,p.y*8,3))],[{...MOMEN,color:'#6b5d47'},p=>.55*Math.max(0,1-Math.abs(p.y-1.02-.05*noise(p.x*20,3)-.03*noise(p.x*60,8))/.014)],[{...MOMEN,color:'#4c4336'},p=>.9*(1-smooth(.64,.80+.10*noise(p.x*30,1),p.y))]]});
 // A cord of straw draws the waist in; it is sewn to the two fronts and never crosses the white.
 const cord:Vec[]=[];for(let i=0;i<=12;i++){const a=.70+(TAU-1.40)*i/12,y=1.056-.010*Math.cos(a)+.006*Math.sin(i*2.1),[x,z]=wall(a,y);cord.push([x*1.03,y,z*1.03-(z<0?.021*roots(x,y):0)]);}
 s.rope(cord,.0095,{strands:2,around:4,steps:22,stuff:CORD,bind:cloth});
 for(const [a,long] of [[.74,.19],[.62,.13]] as const){const [x,z]=wall(a,1.05);s.strand([[x*1.03,1.055,z*1.04],[x*1.09,1.055-long*.45,z*1.12],[x*1.10,1.055-long,z*1.10]],.0070,.0045,{flat:.9,steps:3,stuff:CORD,bind:cloth});}
 // The floor looks up into the hem. This lid lies inside the deepest fold, or it would show as slits in the cloth.
 s.net({nu:18,nv:1,stuff:KURO,bind:cloth,flip:true,at:(u,v,out)=>{const [x,z]=wall(u*TAU,.70);out.set(x*.74*v,.74-.04*v,Math.min(z*.74,edgeZ(.70,by)-.050)*v);}});
}
function arms(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const long=k==='L'?-.055:.075,joint=handOver(['chest','arm'+k,'fore'+k],[1.485,1.168],.045),sleeve:Bind=p=>{const t=smooth(.105,.175,Math.abs(p.x));return p.y>1.36?[['chest',1-t],['arm'+k,t]]:(joint as (p:THREE.Vector3,u:number,v:number)=>Shares)(p,0,0);},
   crease=(p:THREE.Vector3)=>Math.abs(Math.sin(p.y*46+Math.atan2(p.x-d*.21,p.z+.02)*1.5+d+3*noise(p.y*9,d*5)))*smooth(1.46,1.36,p.y);
  // Empty cloth gathers behind the elbow, which is below it once the arm is lifted. The mouth is doubled and closed inside.
  s.loft([{at:[d*.070,1.525,-.004],rx:.040,rz:.068},{at:[d*.138,1.490,-.005],rx:.056,rz:.075},{at:[d*.184,1.405,-.007],rx:.048,rz:.066},{at:[d*.203,1.285,-.018],rx:.040,rz:.062},{at:[d*.213,1.165+Math.max(0,long),-.036],rx:.040,rz:.080},{at:[d*.223,1.045+long,-.056],rx:.037,rz:.114},{at:[d*.224,1.038+long,-.055],rx:.030,rz:.104},{at:[d*.222,1.12+long,-.036],rx:.027,rz:.066}],{around:14,steps:16,level:true,ends:[false,true],folds:{depth:.22,count:5,seed:d*2+7,from:.12,twist:1.7},stuff:AI,bind:sleeve,push:(p,u,v)=>{const c=crease(p)-.5,w=.020*c*(v<.70?1:0);p.x+=Math.sin(u*TAU)*w;p.z+=Math.cos(u*TAU)*w;if(v>.66&&v<.88)p.y-=(d>0?.085:.050)*(noise(u*9+d,1.7)+.5*noise(u*27,4)-.4)*smooth(.66,.78,v);},
   shade:p=>.62+.38*crease(p),blend:[[CHA,p=>.95*smooth(.42,.56,.62*noise(p.x*8,p.y*5+8,p.z*8)+.38*noise(p.x*40,p.y*6,p.z*40)+.30*smooth(1.35,1.5,p.y))],[DORO_DRY,p=>.3*smooth(1.44,1.52,p.y)],[SOAKED,p=>d>0?.8*(1-smooth(.97,1.05,p.y)):0],[KURO,(_p,_u,v)=>smooth(.84,.88,v)]]});
  // Forearm: two bones and a tendon under skin, not a tube.
  const bark=k==='R'?1:0,skin=k==='L'?HADA:HADA_K,wrist:Vec=[d*.222,.902,.010];
  s.loft([{at:[d*.213,1.135,-.016],rx:.021,rz:.027},{at:[d*.216,1.08,-.011],rx:.027,rz:.035},{at:[d*.220,.99,.0],rx:.0205,rz:.0275},{at:[wrist[0],.925,.008],rx:.0170,rz:.0245},{at:[wrist[0],.892,.011],rx:.0185,rz:.0255}],{around:10,steps:8,level:true,ends:[true,true],stuff:skin,bind:handOver(['fore'+k,'hand'+k],[.902],.012),push:p=>{const a=Math.atan2(p.x-d*.219,p.z);p.x+=d*.0026*Math.cos(a*4)*smooth(1.1,1.0,p.y);},blend:[[BARK,p=>bark*smooth(1.17,1.0,p.y+.14*noise(p.x*40,p.y*18,p.z*40)-.02)],/* Up in the sleeve it is dark, also where a bent elbow presses it against the cloth. */[KURO,p=>smooth(1.10+long,1.12+long,p.y)]]});
 }
 hand(s,{parent:'handL',at:[.222,.897,.011],side:1,size:.98,reach:1.28,stuff:HADA,nail:TSUME,curl:.34,spread:1.1});
}
/** The staff and the hand that has grown to it: four fingers closed for good, bark run over them like wax. */
function staff(s:Sculpt){
 const [x,,z]=STAFF_AT,at=(a:number,y:number,c:number):Vec=>[x+a,GRIP+y,z+c],turn:readonly (readonly [number,number,number,number])[]=[[0,.0125,.003,0],[.05,.0145,0,.002],[.18,.0150,.004,-.002],[.40,.0165,-.003,.003],[.62,.0155,.003,.004],[.86,.0170,-.002,-.002],[1.02,.0150,0,0],[1.22,.0150,0,0],[1.30,.0180,.002,-.002],[1.42,.0165,0,.002],[1.45,.0135,0,0],[1.47,.0170,0,0],[1.50,.0120,0,0]];
 s.loft(turn.map(([y,r,a,c])=>({at:[x+a,y,z+c],rx:r}) as Ring),{around:7,steps:20,ends:[true,true],stuff:WORN,bind:'staff',push:p=>jitter(p,.005,30),shade:p=>1-.55*(1-smooth(0,.10,p.y)),blend:[[BARK,p=>.85*Math.max(smooth(.42,.62,noise(p.x*30,p.y*7,p.z*30))*(1-smooth(.75,.95,p.y)),(1-smooth(.07,.20,Math.abs(p.y-GRIP)+.10*(noise(p.x*60,p.y*20,p.z*60)-.5))))],[{...WORN,wet:.7,rough:.4},p=>1-smooth(.10,.30,p.y)]]});
 // The lower end has split into fibres.
 for(const [a,c] of [[.012,.004],[-.010,.010],[.002,-.012]] as const)s.strand([[x+a*.6,.10,z+c*.6],[x+a*1.2,.035,z+c*1.2],[x+a*1.9,.004,z+c*1.9]],.0060,.0022,{steps:2,stuff:{...WORN,wet:.7},bind:'staff'});
 const over=(p:THREE.Vector3)=>smooth(.44,.54,noise(p.x*70,p.y*38,p.z*70)*.8+.30*smooth(-.012,-.036,p.x-x)+.22*smooth(.035,-.03,p.y-GRIP)-.02),skin:Skin={stuff:HADA_K,bind:'staff',blend:[BARK,over]};
 s.loft([{at:at(...HEEL),rx:.0195,rz:.0235},{at:at(-.024,-.001,-.052),rx:.0185,rz:.034},{at:at(-.031,.002,-.018),rx:.0135,rz:.039},{at:at(-.030,.002,.010),rx:.0105,rz:.037}].map(r=>({...r,turn:Math.PI/2}) as Ring),{around:10,steps:6,ends:[true,true],...skin,push:p=>{p.x-=.0035*Math.abs(Math.sin((p.y-GRIP)*150))*smooth(-.06,0,p.z-z);}});
 for(let i=0;i<4;i++){const h=.0310-.0212*i-(i===3?-.002:0),w=[.0086,.0092,.0087,.0074][i],l=[.96,1,.98,.86][i],r=.0150+w;s.limb([at(-.030,h,.000),at(-.0300,h+.001,.021),at(-.017,h,r+.008),at(-.002,h-.001,r+.009),at(r*.86,h-.003,r*.80),at(r*1.08,h-.004,.004),at(r*.98,h-.005,-.013*l),at(r*.55,h-.006,-.024*l)],[w*1.05,w*1.42,w*1.02,w*.92,w*1.26,w*.84,w*.98,w*.50],{around:6,steps:9,...skin,shade:p=>.55+.45*smooth(.0125,.0165,Math.hypot(p.x-x,p.z-z))});}
 s.limb([at(-.010,.030,-.050),at(.012,.045,-.036),at(.030,.044,-.014),at(.031,.036,.010)],[.0130,.0115,.0102,.0062],{around:6,steps:6,...skin});
 for(const [a,h,b,g,c,e,r] of [[-.043,.075,-.044,.020,-.040,-.085,.0058],[-.034,.105,-.043,.010,-.026,-.120,.0048],[-.030,.060,-.036,-.018,-.016,-.150,.0052]] as const)s.limb([at(a*.42,h,.006),at(a,h*.45,.012),at(b,g*.4,.004-.03*Math.abs(g)),at(c,e*.45,.006),at(c*.45,e,.002)],[r*.5,r,r*1.15,r,r*.45],{around:5,steps:8,stuff:BARK,bind:'staff'});
 // Over the fingers too: down the front, and from the thumb round to the little finger.
 s.limb([at(.002,.092,.012),at(-.006,.050,.028),at(-.010,.012,.037),at(-.002,-.026,.035),at(.004,-.070,.018),at(.002,-.115,.008)],[.0030,.0058,.0066,.0058,.0052,.0025],{around:5,steps:8,stuff:BARK,bind:'staff'});
 s.limb([at(.012,.062,-.010),at(.028,.022,.010),at(.030,-.010,.016),at(.014,-.052,.012),at(.006,-.088,.010)],[.0028,.0046,.0052,.0044,.0022],{around:5,steps:7,stuff:BARK,bind:'staff'});
 s.limb([at(-.022,-.016,-.100),at(-.040,-.012,-.060),at(-.044,.004,-.020),at(-.028,.030,.022)],[.0040,.0062,.0060,.0035],{around:5,steps:6,stuff:BARK,bind:'staff'});
 s.strand([at(-.043,.006,-.004),at(-.062,.022,.004),at(-.066,.045,-.002),at(-.082,.066,.006)],.0034,.0010,{steps:3,flat:.9,stuff:BARK,bind:'staff'});
}
function hat(s:Sculpt,variant:number){
 const r=dice(19+variant),[hx,hy,hz]=HAT,W=s.detail<1?50:68,straws=W/2,length=Array.from({length:W+1},()=>1-.030*r()-(r()<.16?.075*r():0)),lift=Array.from({length:W+1},()=>(r()-.5)*.010),tint=Array.from({length:W+1},()=>r()<.13?.34:.62+.38*r()),bite=variant?-2.02:.50,skin:Skin={stuff:STRAW,bind:'hat'};
 const at=(list:readonly number[],a:number)=>{const i=((a/TAU+1)%1)*W,k=Math.floor(i);return mix(list[k],list[(k+1)%W],i-k);},
  rim=(a:number)=>{const q=Math.abs(Math.atan2(Math.sin(a-bite),Math.cos(a-bite)))/.19;return .462*at(length,a)*(1+.014*Math.sin(2*a+.7))-(q<1?.100*(1-q**4)*(.70+.5*noise(a*24,7)):0);};
 // Torn open behind: below the crown a gap that widens to the rim. The crown itself is whole, or the sky would stand where
 // the split wood needs black behind it.
 const gap=(q:number,side:number)=>{const m=q*.46;if(m<.125)return 0;const half=mix(.100,.215,smooth(.05,.44,m))+(side>0?.022:-.006)+.040*(noise(q*11,side*3+5)-.5);return Math.min(Math.acos(.125/m),Math.asin(Math.min(1,half/m)));};
 // Rain and years have let it sag: no two bearings fall alike.
 const high=(q:number,a:number)=>.240*Math.max(0,1-q)**1.10+.030*q*(1-q)*Math.sin(a*3+1)-.016*q*q*(1+Math.sin(a*2-.6))+.006*q**3*Math.sin(a*5+2)+.018*Math.exp(-(((q-.55)/.16)**2+((a+1.1)/.45)**2))*-1.6,
  spot=(u:number,q:number,out:THREE.Vector3)=>{const from=Math.PI-gap(q,1),to=-Math.PI+gap(q,-1),a=mix(from,to,u),m=q*rim(a);out.set(hx+Math.sin(a)*m,hy+high(q,a)+q*q*at(lift,a),hz+Math.cos(a)*m);return a;};
 // One skin: out over the straws, round the rim, back along the sooty inside. Both cut edges close to a line.
 const TOP_ROWS=[0,.11,.235,.50,.525,.765,.79,.978,1],V=TOP_ROWS.length-1,all=V+4,crease=(u:number)=>s.detail===1?Math.round(u*W)%2:.5,sewn=new Set([3,4,5,6]),
  // Straws end where they broke: no course has an even edge, or the hat would be a shell.
  frayed=(u:number,j:number)=>j>2&&j<7?.040*(noise(Math.round(u*W)*.83,(j-1)>>1,4)-.5)*Math.min(1,Math.min(u,1-u)*24):0;
 s.net({nu:W,nv:all,exact:s.detail===1,...skin,flip:true,at:(u,v,out)=>{const j=v*all,top=j<=V+.01,q=top?mix(TOP_ROWS[Math.floor(j)],TOP_ROWS[Math.min(V,Math.floor(j)+1)],j%1):[1,.97,.52,.24,.02][Math.min(4,Math.round(j)-V)],cut=Math.min(1,Math.min(u,1-u)*24);spot(u,q+(top?frayed(u,Math.round(j)):0),out);if(top)out.y+=(.0062*crease(u)*smooth(.05,.3,q)+(sewn.has(Math.round(j))&&Math.round(j)%2?.001:-.004))*cut;else out.y-=(.012+.012*(1-q))*cut;},
  shade:(p,u,v)=>{const j=v*all;return j<=V?Math.min(1,(.62+.38*crease(u))*(sewn.has(Math.round(j))?(Math.round(j)%2?.85:.5):1)*1.12*tint[Math.round(u*W)]):.5;},
  blend:[[MOSS,p=>.9*smooth(.50,.66,noise(p.x*9+3,p.z*9,1.5)+.15*smooth(.05,-.2,p.z))],[DORO_DRY,p=>.5*smooth(.5,.75,noise(p.x*14,p.z*14,6))],[SUSU,(_p,_u,v)=>smooth(V+.1,V+.9,v*all)]]});
 // What is left of the back: one broken tongue of straw between the boughs, sooty inside like the rest.
 s.net({nu:8,nv:3,exact:true,closed:true,flip:true,ends:[false,true],...skin,at:(u,v,out)=>{const k=Math.round(u*8)%8,below=k>4,c=below?8-k:k,m=mix(.095,[.214,.322,.250,.300,.180][c],v),x=mix(-.066,.050,c/4)*(1-.35*v)+.010*v*(c%2?1:-1),a=Math.PI-Math.asin(x/m);out.set(hx+Math.sin(a)*m,hy+high(m/.46,a)+(c%2?.004:-.002)-(below&&c%4?.012:0),hz+Math.cos(a)*m);},
  shade:(_p,u,v)=>[.30,.62,.24,.50,.22][Math.min(Math.round(u*8),8-Math.round(u*8))]*(1-.35*v),blend:[SUSU,(_p,u)=>u>.51&&u<.99?1:0]});
 // Single straws lie on it, loose at one end: nothing else tells the eye how big a straw is.
 for(let i=0;i<46;i+=s.detail<1?2:1){const from=.10+.62*r(),to=Math.min(1.015,from+.20+.24*r()),room=Math.PI-gap(from,1)-.30,a=(r()*2-1)*Math.min(2.7,room),b=a+(r()-.5)*.16,
  m=(q:number,t:number)=>Math.min(.468,q*rim(t)),h=(q:number,t:number)=>hy+high(q,t),bulge=Math.max(0,...[.25,.5,.75].map(t=>h(mix(from,to,t),mix(a,b,t))-mix(h(from,a),h(to,b),t))),on=(q:number,t:number,up:number):Vec=>[hx+Math.sin(t)*m(q,t),h(q,t)+bulge+up,hz+Math.cos(t)*m(q,t)],k=.45+.55*r();
  s.strand([on(from,a,.008),on(to,b,.010+.008*r())],.0030,.0017,{steps:1,flat:.7,stuff:STRAW,bind:'hat',shade:()=>k});}
 // Loose and broken straws along the tear, the bite and the rim.
 for(let i=0;i<18;i+=s.detail<1?2:1){const side=i%2?1:-1,tear=i<9,q=tear?.35+.6*r():.93,a=tear?side*(Math.PI-gap(q,side)-.04):i<14?bite+(r()-.5)*.44:(r()-.5)*5,m=q*rim(a),h=hy+high(q,a)+.002,x=Math.sin(a),z=Math.cos(a),l=.05+.07*r(),t=(r()-.5)*.9;s.strand([[hx+x*m*.9,h+.006,hz+z*m*.9],[hx+x*(m+l*.4),h-.012,hz+z*(m+l*.4)],[hx+x*(m+l)*.98+z*l*t,h-.030-.03*r(),hz+z*(m+l)*.98-x*l*t]].map(p=>{const w=Math.hypot(p[0]-hx,p[2]-hz),k=Math.min(1,.470/w);return [hx+(p[0]-hx)*k,p[1],hz+(p[2]-hz)*k] as Vec;}),.0046,.0016,{steps:2,flat:.5,stuff:STRAW,bind:'hat',shade:()=>.8});}
 for(let i=0;i<9;i++){const a=-2.25+4.5*i/8+.12*(r()-.5),x=Math.sin(a),z=Math.cos(a),y=(q:number)=>hy+high(q,a)-.020-.010*(1-q);s.strand([[hx+x*.05,y(.11),hz+z*.05],[hx+x*.24,y(.52)-.004,hz+z*.24],[hx+x*.435,y(.945)+.004,hz+z*.435]],.0060,.0040,{steps:2,flat:.7,stuff:{...WARA,color:'#33291a'},bind:'hat'});}
 // The pad it rests on, tied in with four cords.
 s.net({nu:12,nv:3,closed:true,stuff:WARA,bind:'hat',at:(u,v,out)=>{const a=u*TAU,b=v*TAU;out.set(hx+Math.sin(a)*(.088+.012*Math.cos(b)),hy-.026+.015*Math.sin(b),hz+Math.cos(a)*(.088+.012*Math.cos(b)));}});
 for(const a of [.9,2.2,-2.2,-.9]){const x=Math.sin(a),z=Math.cos(a);s.strand([[hx+x*.090,hy-.026,hz+z*.090],[hx+x*.300,hy+high(.65,a)-.026,hz+z*.300]],.0050,.0036,{steps:1,flat:.8,stuff:CORD,bind:'hat'});}
}
function log(s:Sculpt){
 const mid:Vec=[0,1.69,.022],split=7*D,half=.122;
 // Squared with an axe and left: eight planes of unequal width, each hewn in two or three blows that stop at different
 // heights. The light falls differently on every one, and that is all the face there is.
 const edges=[.62,1.22,1.80,2.55,3.35,4.20,4.86,5.58],planes=edges.map((e,i)=>{const from=i?edges[i-1]:edges[7]-TAU;return {mid:(from+e)/2,off:[.0725,.0790,.0745,.0800,.0760,.0775,.0730,.0765][i],lean:[-.05,.08,-.06,.05,.09,-.04,.07,-.08][i],step:[.035,-.030,.060,.010,-.050,.045,-.015,.020][i]};});
 // One drying split runs from crown to chin, a little to his left; it wanders, and gapes at the crown.
 const crack=(h:number)=>split+.085*Math.sin(h*19+.6)+.035*Math.sin(h*47),wide=(h:number)=>.050+.055*smooth(-.02,half,h)+.016*Math.sin(h*33+1)-.018*smooth(-.06,-half,h);
 const spot=(a:number,h:number,out:THREE.Vector3)=>{
  const q0=(a%TAU+TAU)%TAU,k=edges.findIndex(e=>q0<e),p=planes[k<0?0:k],q=Math.max(0,1-Math.abs(Math.atan2(Math.sin(a-crack(h)),Math.cos(a-crack(h))))/wide(h));
  const m=(p.off+p.lean*h*.5+.0055*(smooth(p.step-.012,p.step+.012,h)-.5)-.10*Math.max(0,Math.abs(h)-.07))/Math.cos(q0-(k<0?p.mid+TAU:p.mid))+.005*smooth(.0,.10,q)*(1-smooth(.10,.4,q))-.036*smooth(.08,.8,q);
  // The lower end was cut off at a slant with two blows; the upper one is broken.
  const cut=h<-.09?(h+.09)*(.34*Math.sin(a+.9)-.16):h>.09?(h-.09)*(.6*noise(a*2+7,3)+.4*Math.sin(a-1)):0;
  out.set(mid[0]+Math.sin(a)*m,mid[1]+h+cut,mid[2]+Math.cos(a)*m*.96);return {q,blow:Math.max(0,1-Math.abs(h-p.step)/.016)};
 },v3=new THREE.Vector3(),gape=[-.150,-.100,-.066,-.040,-.012,.012,.040,.066,.100,.150],columns=[...gape,...edges.flatMap(e=>s.detail<1?[e-split]:[e-split-.045,e-split+.030]),TAU-.150],U=columns.length-1,nv=s.detail<1?8:13;
 /* Grain under the measure of the lacquer cracks: their closed rings read as scribbles on the one flat face he has. */s.net({stuff:{...KOBOKU,rough:.90,grain:.44},bind:'head',nu:U,nv,exact:true,closed:true,ends:[true,true],at:(u,v,out)=>{const c=columns[Math.min(U-1,Math.round(u*U))],j=v*nv,h=j<.5?half:mix(half,-half,(Math.round(j)-1)/(nv-1));spot(split+c+(Math.abs(c)<.2?(crack(h)-split)*(1-Math.abs(c)/.2):0),h,out);/* It broke off above: the end stands up in splinters, it is no hole. */if(j<.5){out.x=mix(mid[0],out.x,.60);out.z=mix(mid[2],out.z,.60);out.y+=.002+.034*noise(c*8,2.7);}},
  shade:p=>{const h=Math.max(-half,Math.min(half,p.y-mid[1])),{q,blow}=spot(Math.atan2(p.x-mid[0],(p.z-mid[2])/.96),h,v3);return (1-.95*smooth(.10,.6,q))*(.66+.5*noise(p.x*60,p.y*7,p.z*60)+.25*blow);},blend:[[{...KOBOKU,color:'#211b16',rough:.96,grain:.44},p=>.7*smooth(.45,.62,noise(p.x*15+1,p.y*9,p.z*15))],[{...KOBOKU,color:'#5a5045',rough:.94,grain:.44},(_p,_u,v)=>v<.5/nv?.85:0]]});
 // What carries it: the staff's own wood, come up through the collar, two roots wound round it.
 s.loft([{at:[.004,1.44,-.040],rx:.040},{at:[-.004,1.52,-.034],rx:.032},{at:[.004,1.60,-.002],rx:.036}],{around:7,steps:6,stuff:BARK,bind:handOver(['chest','neck','head'],[1.53,1.585],.03),push:p=>jitter(p,.012)});
 for(const d of [1,-1])s.limb([[d*.050,1.45,-.012],[d*.018,1.51,.002],[-d*.026,1.555,.006],[-d*.034,1.60,-.020]],[.013,.012,.0105,.007],{around:5,steps:5,stuff:BARK,bind:handOver(['chest','neck','head'],[1.53,1.585],.03)});
}
function wood(s:Sculpt,variant:number){
 const [m0,m1,m2,m3]=MAIN,[f0,f1,f2]=FORK,[a0,a1,a2,a3]=SECOND,root:Vec=[.012,1.40,-.055];
 // Both stems come out of one knot under the shoulder blades and tear the coat there.
 s.ball([.012,1.455,-.088],[.070,.050,.034],{around:9,steps:5,stuff:BARK,bind:'chest',push:p=>jitter(p,.028,30)});
 bough(s,[root,[.050,1.51,-.128],[.075,1.67,-.155],m0,m1,m2,m3],[.036,.037,.034,.038,.032,.024,.007],[0,1,1,2,2,2],5,handOver(['chest','main0','main1','main2'],[m0[1],m1[1],m2[1]],.045),{around:8});
 bough(s,[root,[-.034,1.51,-.122],[-.070,1.66,-.140],a0,a1,a2,a3],[.030,.029,.024,.026,.021,.015,.006],[0,1,1,2,1,1],11,handOver(['chest','second0','second1','second2'],[a0[1],a1[1],a2[1]],.04));
 const broken=variant===1,forkAt=handOver(['main0','fork0','fork1'],[2.150,f1[1]],.03);
 bough(s,broken?[[.125,2.120,-.212],f0,between(f0,f1,.42,.004)]:[[.125,2.120,-.212],f0,f1,f2],broken?[.026,.024,.019]:[.026,.023,.0175,.005],broken?[0,1]:[0,2,2],23,forkAt);
 if(broken)for(const [x,z,l] of [[.008,.004,.045],[-.008,.006,.030],[.001,-.010,.062]] as const){const e=between(f0,f1,.42);s.strand([[e[0]+x,e[1]-.01,e[2]+z],[e[0]+x*1.6,e[1]+l,e[2]+z*1.6]],.0085,.0010,{steps:1,flat:.4,stuff:{...KOBOKU,rough:.95},bind:'fork0'});}
 // Twigs: rigid on their links, bent at every node, bare; the longer ones carry one of their own.
 const r=dice(41),links:Record<string,readonly [Vec,Vec]>={main0:[m0,m1],main1:[m1,m2],main2:[m2,m3],fork0:[f0,f1],fork1:[f1,f2],second0:[a0,a1],second1:[a1,a2],second2:[a2,a3]};
 for(const [bone,t,a,l,lean] of TWIGS){
  if(broken&&bone.startsWith('fork'))continue;const [p,q]=links[bone],o=between(p,q,t),dir=new THREE.Vector3(Math.sin(a*D)*Math.sin(lean*D),Math.cos(lean*D),Math.cos(a*D)*Math.sin(lean*D)),at=new THREE.Vector3(...o),points:Vec[]=[o],nodes:THREE.Vector3[]=[],thin=.0036+.020*l;
  for(let i=0;i<4;i++){const k=i%2?1:-1;dir.applyAxisAngle(new THREE.Vector3(Math.cos(a*D),0,-Math.sin(a*D)),-(.10+.10*r())*(i?1:0)).applyAxisAngle(new THREE.Vector3(0,1,0),k*(.45+.4*r()));at.addScaledVector(dir,l*[.30,.27,.24,.19][i]);points.push([at.x,at.y,at.z]);nodes.push(at.clone());}
  s.strand(points,thin*1.5,.0016,{steps:s.detail<1?3:5,flat:.85,stuff:BARK,bind:bone});
  if(l>.13&&s.detail===1)for(const [k,turn] of [[0,.9],[1,-1.1]] as const){if(k===0&&l<.17)continue;const n=nodes[k],d=dir.clone().applyAxisAngle(new THREE.Vector3(0,1,0),turn*(r()<.5?1:-1));s.strand([[n.x,n.y,n.z],[n.x+d.x*l*.20,n.y+d.y*l*.18+.008,n.z+d.z*l*.20],[n.x+d.x*l*.34,n.y+d.y*l*.40+.014,n.z+d.z*l*.34]],thin*.75,.0012,{steps:2,flat:.9,stuff:BARK,bind:bone});}
 }
}
const TWIGS:readonly (readonly [string,number,number,number,number])[]=[
 ['main0',.55,200,.10,62],['main0',.86,-60,.16,50],
 ['main1',.22,150,.16,48],['main1',.45,-80,.15,55],['main1',.66,40,.15,52],['main1',.84,-150,.14,40],['main1',.97,100,.15,50],
 ['main2',.25,-120,.16,46],['main2',.48,70,.18,42],['main2',.66,-20,.13,50],['main2',.82,-170,.12,38],['main2',.97,120,.06,40],
 ['fork0',.45,150,.13,56],['fork0',.80,-10,.16,48],['fork1',.35,170,.15,45],['fork1',.62,30,.13,48],['fork1',.95,-100,.10,30],
 ['second0',.60,-160,.12,58],['second1',.20,-30,.18,52],['second1',.60,170,.17,46],['second2',.15,60,.17,46],['second2',.60,-110,.13,40],['second2',.97,10,.10,24],
];
function legs(s:Sculpt){
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const x=d*.10,skin:Skin={stuff:HADA_K,bind:handOver(['thigh'+k,'shin'+k,'foot'+k],[.505,.075],.035)};
  s.loft([{at:[x-d*.004,.85,.004],rx:.045,rz:.053},{at:[x-d*.002,.72,.006],rx:.042,rz:.048},{at:[x,.575,.010],rx:.034,rz:.039},{at:[x,.505,.014],rx:.037,rz:.042},{at:[x,.45,.008],rx:.030,rz:.034},{at:[x-d*.003,.36,-.004],rx:.0290,rz:.037},{at:[x,.22,-.002],rx:.0225,rz:.0265},{at:[x,.115,-.004],rx:.0205,rz:.0245},{at:[x,.070,-.006],rx:.0260,rz:.0320}],{around:9,steps:14,level:true,...skin,push:p=>{const f=p.z-.012;
   // Kneecap, the edge of the shinbone, the two ankle bones.
   p.z+=.012*mound(p.x-x,p.y,0,.512,.030,.034)*(f>0?1:0)+.0065*smooth(.012,0,Math.abs(p.x-x))*(f>0?1:0)*smooth(.12,.2,p.y)*(1-smooth(.40,.46,p.y));p.x+=Math.sign(p.x-x)*.006*mound(p.z,p.y,-.004,p.x*d>x*d?.082:.094,.022,.020);},
   blend:[[SUSU,p=>.5*(1-smooth(.10,.34+.12*noise(p.x*20,p.y*7,p.z*20),p.y))],[DORO_DRY,p=>.4*smooth(.55,.7,noise(p.x*40,p.y*22,p.z*40))]]});
  // Foot: long, flat, four toes in a row and the big one apart, where the thong goes through.
  s.loft([{at:[x,.034,-.058],rx:.018,rz:.018},{at:[x,.040,-.040],rx:.028,rz:.032},{at:[x,.050,.0],rx:.029,rz:.040},{at:[x,.042,.050],rx:.036,rz:.028},{at:[x+d*.006,.031,.100],rx:.036,rz:.0165},{at:[x+d*.012,.026,.135],rx:.032,rz:.0125},{at:[x+d*.014,.023,.158],rx:.025,rz:.0080}],{around:9,steps:8,ends:[true,true],...skin,bind:'foot'+k,push:p=>{if(p.z>.112&&p.y>.022)p.y-=.0075*Math.abs(Math.sin((p.x-x)*d*165+1.0))**3;p.y=Math.max(.0135,p.y);},shade:p=>1-.35*smooth(.10,.14,p.z)*Math.abs(Math.sin((p.x-x)*d*165+1.0))**4});
  s.limb([[x-d*.030,.030,.098],[x-d*.036,.031,.132],[x-d*.034,.025,.163]],[.0135,.0128,.0080],{around:6,steps:3,...skin,bind:'foot'+k});
  // Straw sandal: a plaited sole with worn edges, thong and heel cord.
  s.loft([{at:[x,.0145,.045],rx:.038,rz:.120},{at:[x,.0140,.045],rx:.043,rz:.128},{at:[x,.0030,.045],rx:.043,rz:.128}],{around:12,steps:2,level:true,ends:[true,true],stuff:WARA,bind:'foot'+k,push:(p,u)=>{const e=1+.045*(noise(u*40,d*3)-.5);p.x=x+(p.x-x)*e+d*.006*smooth(.0,.12,p.z);p.z*=e;},shade:p=>.72+.4*Math.abs(Math.sin(p.z*210))});
  for(const e of [1,-1])s.strand([[x-d*.016,.024,.116],[x+e*.020,.062,.060],[x+e*.040,.040,.008],[x+e*.034,.040,-.040]],.0056,.0046,{steps:4,flat:.8,stuff:WARA,bind:'foot'+k});
  s.strand([[x-.034,.040,-.040],[x,.062,-.066],[x+.034,.040,-.040]],.0048,.0048,{steps:3,flat:.8,stuff:WARA,bind:'foot'+k});
 }
}
export function* body(s:Sculpt,variant:number){bones(s);coat(s,variant?.06:0);yield;arms(s);staff(s);yield;hat(s,variant);yield;log(s);wood(s,variant);yield;legs(s);}

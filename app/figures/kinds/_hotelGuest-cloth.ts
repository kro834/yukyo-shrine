import * as THREE from 'three';
import {mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec,type Weights} from '../sculpt.ts';
import {line} from '../relief.ts';
import {DORO_DRY,KURO,hem} from '../palette.ts';
import {few,lean,through} from './_hotelGuest-head.ts';

const TAU=Math.PI*2,bell=(x:number)=>Math.exp(-x*x),clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
type Table=readonly (readonly number[])[];
/** The only mid-tone cloth in the house: a guest is never a black shape. */
export const YUKATA:Stuff={color:'#6b6353',rough:.92,weave:1,mottle:.4},STRIPE:Stuff={color:'#3c3f44',rough:.92,weave:1,mottle:.3},OBI:Stuff={color:'#33373f',rough:.86,weave:1,mottle:.4},COAT:Stuff={color:'#6b6353',rough:.95,weave:.8,mottle:.45},SOAKED:Stuff={color:'#3a3934',rough:.35,weave:.5,wet:.2,mottle:.4},PADDED:Stuff={color:'#3b362f',rough:.93,weave:1,mottle:.45},PADDED_BAND:Stuff={color:'#24211e',rough:.80,weave:.8,mottle:.4},HORN:Stuff={color:'#1d1714',rough:.30,mottle:.2};

/** A garment is one sheet laid round the body: it begins at its outer front edge, runs over her right side, the back and
 * the left side and ends under itself. Right over left: that is how the dead are dressed. */
export type Garment={
 /** Height, half width, half depth, middle of the body under the cloth. */body:Table;
 /** Height and place of the edge that lies on top, and of the one below it. */outer:Table;inner:Table;
 /** How far the cloth stands off, by bearing and height. */fold:(a:number,y:number)=>number;
 /** Unevenness of the lower edge, by bearing. */sag?:(a:number)=>number;
};
const POWER=.90;
/** A point of the garment by bearing (0 in front, a quarter turn to her left), height and distance off the cloth. */
function on(g:Garment,a:number,y:number,off:number,out:THREE.Vector3){
 const s=Math.sin(a),c=Math.cos(a),r=off-g.fold(a,y);return out.set((through(g.body,y,1)+r)*Math.sign(s)*Math.abs(s)**POWER,y,through(g.body,y,3)+(through(g.body,y,2)+r)*Math.sign(c)*Math.abs(c)**POWER);
}
const edge=(g:Garment,rows:Table,y:number)=>{const q=clamp(through(rows,y,1)/through(g.body,y,1),-1,1);return Math.asin(Math.sign(q)*Math.abs(q)**(1/POWER));};
const outerEdge=(g:Garment,y:number)=>edge(g,g.outer,y),innerEdge=(g:Garment,y:number)=>edge(g,g.inner,y);
/** Weights of everything that hangs from her body: the trunk, a little of the arms at the shoulder seam, then both legs, each
 * drawing its own half along, and last a loose edge that arrives after the shins. */
export const worn=(p:THREE.Vector3):Weights=>{
 if(p.y>.96){const a=smooth(1.035,1.10,p.y),b=smooth(1.13,1.24,p.y),w=.5*smooth(.150,.200,Math.abs(p.x))*smooth(1.20,1.33,p.y),t=1-w;return [['hips',(1-a)*t],['spine',a*(1-b)*t],['chest',a*b*t],[p.x>0?'armL':'armR',w]];}
 const legs=smooth(.96,.73,p.y),shin=smooth(.57,.40,p.y),loose=.85*smooth(.40,.21,p.y),split=mix(.10,.040,smooth(.80,.40,p.y)),l=smooth(-split,split,p.x),out:[string,number][]=[['hips',1-legs]];
 for(const [k,w] of [['L',l],['R',1-l]] as const)out.push(['thigh'+k,legs*(1-shin)*w],['shin'+k,legs*shin*(1-loose)*w],['hem'+k,legs*shin*loose*w]);return out;
};
export type SheetOptions={rows:readonly number[];/** How many stripes run up the cloth, or how many plain columns it has. */stripes?:number;columns?:number;/** How thick the edge is. */edge?:number;stuff:Stuff;blend?:readonly Layer[];/** The lowest row is turned in behind the edge. */turned?:boolean};
export function sheet(s:Sculpt,g:Garment,o:SheetOptions){
 // Three columns draw a stripe, so it stays as narrow as it was woven, and a fourth rounds the cloth between two of them.
 const cols:{c:number;dark:boolean;in?:number}[]=[{c:.012,dark:false,in:o.edge??.009},{c:0,dark:false}],n=o.stripes?Math.round(o.stripes*(s.detail<1?.62:1)):0;
 if(n)for(let k=0;k<n;k++){const c=(k+.40+.08*Math.sin(k*2.7))/n;for(const q of [-1,0,1])cols.push({c:c+q*.0044,dark:q===0});cols.push({c:c+.5/n,dark:false});}else{const m=few(s,o.columns??30);for(let k=1;k<m;k++)cols.push({c:k/m,dark:false});}
 cols.push({c:1,dark:false});const rows=s.detail<1?o.rows.filter((_,i)=>i<2||i%3!==1||i===o.rows.length-1):o.rows,nu=cols.length-1,nv=rows.length-1,P=new THREE.Vector3();
 s.net({nu,nv,exact:true,flip:false,stuff:o.stuff,bind:worn,blend:[...(n?[[STRIPE,(_p,u)=>cols[Math.round(u*nu)].dark?.9:0] as Layer]:[]),...(o.blend??[])],
  at:(u,v,out)=>{const col=cols[Math.round(u*nu)],j=Math.round(v*nv),inside=o.turned&&j===0,y=rows[inside?1:j]+(inside?.03:0),a0=outerEdge(g,y),a=a0-col.c*(TAU+a0-innerEdge(g,y)),over=.0105*(1-smooth(.10,.34,col.c))-.002*smooth(.8,1,col.c);
   on(g,a,y,over-(col.in??0)-(inside?.011:0),P);out.copy(P);out.y+=(g.sag?.(a)??0)*smooth(rows[0]+.35,rows[0],y);}});
}
export type BandOptions={/** Heights at which it begins on the upper edge and ends on the lower one. */from:number;to:number;/** Its width by height on the front edges. */width:(y:number)=>number;
 /** The way round the neck from her right to the middle of the nape: free rim, and the seam, by bearing and height on the garment: a collar that floats shows a hole beside the throat. */rim:readonly Vec[];seam:readonly (readonly [number,number])[];thick:number;stuff:Stuff;blend?:readonly Layer[];lift?:number;steps?:number;/** How far the front stands off at the free edge: lapels roll. */roll?:number;top?:number};
/** Collar band or lapel: follows the upper edge to the neck, stands round the nape, and goes down under the other side. */
export function band(s:Sculpt,g:Garment,o:BandOptions){
 const free:THREE.Vector3[]=[],sewn:THREE.Vector3[]=[],lift=o.lift??.006,top=o.top??1.405;
 const side=(which:1|-1,ys:readonly number[])=>{for(const y of ys){const e=which>0?outerEdge:innerEdge,a=e(g,y),over=which>0?.0105:-.001,at=on(g,a,y,over+lift+(o.roll??0),new THREE.Vector3()),near=on(g,e(g,y+.01),y+.01,over+lift,new THREE.Vector3()),t=near.sub(at).normalize(),w=o.width(y),step=on(g,a-which*.02,y,over+lift,new THREE.Vector3()),arc=step.distanceTo(on(g,a,y,over+lift,new THREE.Vector3()))/.02;
   // Square to the edge within the cloth: back along the bearing, and down as far as the edge leans.
   const leanY=Math.hypot(t.x,t.z)*Math.sign(1),upY=Math.max(.35,t.y);free.push(at);sewn.push(on(g,a-which*w*upY/Math.max(.05,arc),y-w*leanY*.85,over+lift*.6,new THREE.Vector3()));}};
 const up=[0,.2,.4,.6,.8,1].map(t=>mix(o.from,top,t)),down=[1,.8,.6,.4,.2,0].map(t=>mix(o.to,top,t));side(1,up);
 const V=(p:Vec,m=1)=>new THREE.Vector3(p[0]*m,p[1],p[2]);free.push(...o.rim.map(p=>V(p)),...o.rim.slice(0,-1).reverse().map(p=>V(p,-1)));[...o.seam,...o.seam.slice(0,-1).reverse().map(([a,y])=>[-a,y] as const)].forEach(([a,y],i)=>sewn.push(on(g,a,y,o.thick+(i?.0015:.0090),new THREE.Vector3())));side(-1,down);
 const A=new THREE.CatmullRomCurve3(free,false,'centripetal'),B=new THREE.CatmullRomCurve3(sewn,false,'centripetal'),a=new THREE.Vector3(),b=new THREE.Vector3(),t=new THREE.Vector3(),n=new THREE.Vector3(),W=[0,.10,.52,1,1,.10],nv=few(s,o.steps??34);
 s.net({nu:6,nv,exact:true,closed:true,ends:[true,true],stuff:o.stuff,blend:o.blend,bind:worn,at:(u,v,out)=>{const k=Math.round(u*6)%6;A.getPoint(v,a);B.getPoint(v,b);A.getTangent(v,t);n.copy(b).sub(a).cross(t).normalize();if(n.x*a.x+n.z*(a.z+.015)<0)n.negate();
  const back=k>3||k===0?1:0;out.copy(a).lerp(b,W[k]).addScaledVector(n,(k===0?-.5:back?-1:0)*o.thick+(k===2?.0025:0));}});
}
export type SleeveOptions={/** From the opening up to the shoulder: height, middle, half thickness, half depth, middle in depth. */rings:Table;stripes?:number;columns?:number;rows:readonly number[];stuff:Stuff;blend?:readonly Layer[];fold:(a:number,y:number)=>number;/** How far the rear corner of the opening hangs down. */drop:number;seam?:number;/** Cloth that swings below the arm; a coat sleeve does not. */loose?:boolean};
export function sleeve(s:Sculpt,k:'L'|'R',o:SleeveOptions){
 const d=k==='L'?1:-1,n=o.stripes?Math.round(o.stripes*(s.detail<1?.62:1)):0,cols:{c:number;dark:boolean}[]=[];
 if(n)for(let i=0;i<n;i++){for(const q of [-1,0,1])cols.push({c:(i+.25)/n+q*.0070,dark:q===0});cols.push({c:(i+.75)/n,dark:false});}else{const m=few(s,o.columns??16);for(let i=0;i<m;i++)cols.push({c:i/m,dark:false});}
 const nu=cols.length,rows=s.detail<1?o.rows.filter((_,i)=>i<2||i%3!==1||i===o.rows.length-1):o.rows,nv=rows.length+1,low=rows[0];
 // Two rows more than it has heights: the hem is turned in and a dark cloth closes it a hand's breadth inside.
 s.net({nu,nv,exact:true,closed:true,flip:d>0,ends:[true,false],stuff:o.stuff,blend:[...(n?[[STRIPE,(_p,u)=>cols[Math.round(u*nu)%nu].dark?.9:0] as Layer]:[]),...(o.blend??[]),[{...KURO,cavity:.3},(_p,_u,v)=>v*nv<.5?1:v*nv<1.5?.4:0]],
  bind:p=>{const m=Math.abs(p.x),arm=p.y<1.25?1:Math.max(smooth(.125,.195,m),smooth(1.31,1.25,p.y)),fore=smooth(1.125,1.005,p.y),mid=through(o.rings,p.y,4),hang=(o.loose?.85:0)*smooth(low+.17,low+.03,p.y)*smooth(mid+.05,mid-.05,p.z);return [['chest',1-arm],['arm'+k,arm*(1-fore)],['fore'+k,arm*fore*(1-hang)],...(hang?[['sleeve'+k,arm*fore*hang] as const]:[])];},
  at:(u,v,out)=>{const j=Math.round(v*nv),inside=j<2,y=inside?(j?low+.004:low+.095):rows[j-2],a=cols[Math.round(u*nu)%nu].c*TAU,c=Math.cos(a),si=Math.sin(a),f=o.fold(a,y)+(inside?(j?.006:.018):0),rx=through(o.rings,y,2)-f,rz=through(o.rings,y,3)-f*1.2,
   lean=Math.atan((through(o.rings,y-.012,1)-through(o.rings,y+.012,1))/.024),q=rx*Math.sign(si)*Math.abs(si)**.85+(o.seam?.0030*bell((y-o.seam)/.012):0);
   // Sections stand across the arm, so the top of the sleeve lies over the shoulder instead of ending as a rim beside it.
   out.set(d*(through(o.rings,y,1)+q*Math.cos(lean)),y+q*Math.sin(lean)-o.drop*smooth(low+.20,low,y)*(.5-.5*c),through(o.rings,y,4)+rz*c);}});
}

/** Where the cloth hangs from: `pull` lines in bearing and height, each a soft ridge or, negative, a furrow. */
type Pull=readonly [amount:number,width:number,points:readonly (readonly [number,number])[]];
const pulls=(list:readonly Pull[])=>(a:number,y:number)=>{let h=0;for(const [amount,width,points] of list)h+=amount*line(a*.17,y,points.map(([b,c])=>[b*.17,c] as const),width,true);return h;};
/** Bearing brought to −π…π, for things that lie at one place of the body. */
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));

const HER:Table=[[.18,.192,.138,.004],[.40,.190,.135,.002],[.60,.189,.134,-.004],[.80,.185,.134,-.014],[.93,.180,.128,-.014],[1.02,.166,.116,-.007],[1.065,.158,.109,-.004],[1.12,.168,.120,.000],[1.21,.181,.124,.002],[1.29,.186,.118,-.007],[1.355,.183,.106,-.016],[1.392,.166,.093,-.020],[1.417,.128,.080,-.022],[1.436,.092,.072,-.022],[1.450,.076,.067,-.022]];
const TOP=pulls([[-.012,.045,[[-1.25,1.36],[-.75,1.26],[-.10,1.13]]],[.010,.040,[[-1.45,1.30],[-1.00,1.20],[-.45,1.11]]],[-.010,.042,[[1.30,1.35],[1.00,1.24],[.75,1.12]]],[.009,.036,[[1.55,1.29],[1.30,1.20],[1.15,1.12]]],
 // The back sags between the shoulder blades and bags over the sash.
 [-.013,.050,[[-2.35,1.34],[-2.75,1.27],[-3.14,1.245]]],[-.013,.050,[[2.30,1.33],[2.70,1.27],[3.14,1.245]]],[-.010,.040,[[-2.10,1.25],[-2.65,1.18],[-3.14,1.165]]],[-.010,.040,[[2.20,1.26],[2.70,1.19],[3.14,1.165]]],[.007,.034,[[-2.2,1.29],[-2.7,1.22],[-3.14,1.205]]],[.007,.034,[[2.2,1.29],[2.7,1.225],[3.14,1.205]]]]);
/** Long uneven folds that grow towards the hem; narrow and flat where the cloth is soaked and clings. */
const skirtFold=(a:number,y:number,cling:number)=>{const t=smooth(.98,.35,y),w=a+.22*Math.sin(a*2+1.3)+.10*(1-t);return t*mix(.013,.020,t)*(.62*Math.abs(Math.sin(w*2.5+.6))**1.5+.38*Math.abs(Math.sin(w*4+2.1+.5*y))**2)*(1-.45*cling)+cling*t*.010;};
const wetSide=(p:THREE.Vector3)=>smooth(.02,.13,p.x+.05*(noise(p.y*7,p.z*9,3)-.5))*smooth(1.02,.78,p.y+.10*noise(p.x*8,p.z*8,1));
export const yukata:Garment={body:HER,
 outer:[[.18,.112],[.60,.106],[.90,.100],[1.06,.090],[1.13,.074],[1.20,.050],[1.28,.012],[1.34,-.025],[1.40,-.052],[1.445,-.064]],
 inner:[[.18,-.112],[.60,-.108],[.90,-.106],[1.06,-.092],[1.13,-.068],[1.20,-.040],[1.28,-.002],[1.34,.031],[1.40,.054],[1.445,.064]],
 fold:(a,y)=>{const b=wrap(a);return y<.98?skirtFold(b,y,smooth(.5,1.5,b)*smooth(2.9,1.9,b)*smooth(.9,.7,y)):-TOP(b,y)+.0050*(Math.abs(Math.sin(b*7+1))*bell((y-1.125)/.030))+.0025*bell(Math.sin(b*.5+Math.PI/2)/.05);},
 sag:a=>{const b=wrap(a);return .010*Math.sin(b*2+.8)-.014*bell((b-1.5)/.7)+.022*bell((a-.55)/.35);}};
export const HER_ROWS=[.215,.216,.260,.350,.440,.53,.63,.74,.85,.95,1.02,1.105,1.15,1.21,1.27,1.32,1.36,1.393,1.424] as const;
export const cotton=(side=1):readonly Layer[]=>[...hem(YUKATA,{top:.34,seed:2,tide:.45}),[{...YUKATA,rough:.30,wet:.6},p=>side*wetSide(p)],[DORO_DRY,p=>.35*smooth(.55,.8,noise(p.x*16,p.y*10,p.z*16))*smooth(1.0,.4,p.y)]];
const NAPE:readonly Vec[]=[[-.074,1.450,.008],[-.080,1.466,-.034],[-.056,1.465,-.083],[0,1.457,-.103]],NAPE_SEAM=[[-1.12,1.420],[-1.70,1.421],[-2.42,1.415],[-Math.PI,1.409]] as const;
/** The band of a yukata, folded double, darker where hands and necks have been. */
export const yukataBand=(from:number,to:number,blend:readonly Layer[]=[]):BandOptions=>({from,to,width:()=>.054,rim:NAPE,seam:NAPE_SEAM,thick:.0075,stuff:{...YUKATA,color:'#4a4a48'},blend,steps:34});
/** A sash wound twice and tied in front by somebody who no longer cared: it sits low, and its ends hang. */
export function sash(s:Sculpt){
 const wide=.092,mid=(a:number)=>1.062-.013*Math.cos(a-.4),P=new THREE.Vector3(),prof=[[-.5,-.004],[-.48,.0065],[-.02,.0060],[.03,.0095],[.48,.007],[.5,-.004]];
 s.net({nu:few(s,24),nv:5,exact:true,closed:true,flip:true,stuff:OBI,bind:worn,blend:[[DORO_DRY,(p)=>.25*smooth(.55,.8,noise(p.x*20,p.y*20,p.z*20))]],at:(u,v,out)=>{const a=u*TAU,[t,off]=prof[Math.round(v*5)],y=mid(a)+t*wide+.004*Math.sin(a*3+1);on(yukata,a,mix(1.062,y,.5),off+.0165+.002*Math.sin(a*5+t*4),P);out.set(P.x,y,P.z);}});
 const lay=(q:Vec):Vec=>q,end=(points:readonly Vec[],w:number)=>s.strip(points.map(lay),v=>w*(.72+.28*smooth(0,.25,v)),{across:[1,.08,-.1],thick:.006,curl:.05,steps:6,stuff:OBI,bind:worn,blend:[[DORO_DRY,(_p,_u,v)=>.4*smooth(.9,1,v)]]});
 end([[.040,1.046,.139],[.055,.985,.143],[.062,.900,.139],[.058,.800,.141],[.060,.742,.143]],.052);end([[.022,1.040,.143],[.012,.970,.150],[.004,.890,.146],[.008,.842,.149]],.050);
 s.strip([[.034,1.052,.144],[.082,1.066,.152],[.122,1.046,.133],[.112,1.020,.136],[.066,1.030,.152],[.036,1.046,.150]],v=>.050-.012*Math.abs(v-.5),{across:[.0,1,.12],thick:.005,steps:8,stuff:OBI,bind:worn});
 s.ball([.030,1.050,.147],[.0215,.0270,.0155],{around:lean(s,8),steps:lean(s,6),turn:[0,.2,.3],stuff:OBI,bind:worn,push:p=>{p.z+=.003*Math.sin(p.y*190+p.x*90);}});
}
/** Yukata sleeve: wide, short, hanging behind the arm rather than around it. */
export const yukataSleeve=(d:number,blend:readonly Layer[]):SleeveOptions=>({loose:true,drop:.030,seam:1.262,stripes:6,stuff:YUKATA,blend,rows:[.890,.930,.98,1.04,1.09,1.14,1.20,1.255,1.30,1.335,1.362,1.386],
 rings:[[.88,.236,.0480,.116,-.036],[.98,.232,.0500,.110,-.034],[1.08,.222,.0535,.100,-.030],[1.18,.208,.0565,.090,-.024],[1.27,.192,.0585,.082,-.019],[1.325,.175,.0575,.076,-.018],[1.365,.147,.0510,.068,-.019],[1.388,.112,.0380,.056,-.020]],
 fold:(a,y)=>{const t=smooth(1.36,1.12,y);return t*(.010*Math.abs(Math.sin(a*1.5+.7*d+y*5))**1.6+.006*Math.abs(Math.sin(a*2+2+d-y*9))**2)-.006*bell((y-1.085+.05*Math.cos(a))/.022)*(1-Math.cos(a)*.6);}});

/** Overcoat: heavy, sodden, buttoned the wrong way round for a man, half a belt at the back. */
const HIS:Table=[[.40,.246,.176,.004],[.60,.238,.168,-.002],[.80,.228,.160,-.012],[.95,.216,.152,-.013],[1.08,.206,.142,-.006],[1.20,.212,.146,.000],[1.30,.214,.138,-.006],[1.360,.206,.120,-.016],[1.400,.180,.102,-.021],[1.426,.134,.086,-.022],[1.446,.098,.076,-.022],[1.460,.082,.070,-.022]];
const COAT_PULL=pulls([[-.012,.060,[[-1.3,1.34],[-.8,1.22],[-.15,1.08]]],[.010,.055,[[1.35,1.34],[1.0,1.22],[.55,1.08]]],[-.012,.060,[[-2.3,1.34],[-2.7,1.22],[-3.0,1.10]]],[-.012,.060,[[2.3,1.34],[2.7,1.22],[3.0,1.10]]],[-.010,.050,[[-1.7,1.05],[-1.3,.85],[-1.1,.60]]]]);
export const coat:Garment={body:HIS,outer:[[.40,.074],[.80,.070],[1.05,.066],[1.14,.050],[1.22,.006],[1.30,-.042],[1.38,-.066],[1.452,-.074]],inner:[[.40,-.080],[1.05,-.080],[1.14,-.060],[1.22,-.006],[1.30,.042],[1.38,.066],[1.452,.074]],
 fold:(a,y)=>{const b=wrap(a),t=smooth(1.05,.45,y);return t*.022*(.6*Math.abs(Math.sin(b*2+.9+.18*Math.sin(b*3)))**1.4+.4*Math.abs(Math.sin(b*3.5+.3))**2)-COAT_PULL(b,y)+.018*smooth(.92,.60,y)*bell((Math.abs(b)-Math.PI)/.045)+.006*bell((y-1.075)/.022)*smooth(1.9,2.4,Math.abs(b));},sag:a=>.010*Math.sin(a*2+2)-.010*bell((wrap(a)+1.5)/.8)};
export const COAT_ROWS=[.420,.421,.460,.54,.63,.72,.81,.90,.98,1.04,1.075,1.11,1.16,1.21,1.26,1.31,1.355,1.395,1.422,1.442,1.457] as const;
export const soaked=():readonly Layer[]=>[[SOAKED,p=>Math.max(1-smooth(.62,.82,p.y+.09*noise(p.x*9,p.z*9,4)),.85*smooth(1.30,1.40,p.y+.06*noise(p.x*14,p.z*14,2)))],[DORO_DRY,p=>.35*smooth(.5,.75,noise(p.x*18,p.y*12,p.z*18))*smooth(.70,.45,p.y)]];
export const coatCollar=(blend:readonly Layer[]):BandOptions=>({from:1.135,to:1.150,top:1.392,width:y=>.012+.070*smooth(1.14,1.27,y),rim:[[-.088,1.452,.022],[-.098,1.498,-.022],[-.070,1.520,-.082],[0,1.522,-.108]],seam:[[-1.12,1.424],[-1.70,1.427],[-2.42,1.421],[-Math.PI,1.415]],thick:.011,stuff:COAT,blend,lift:.007,roll:.010,steps:38});
export const coatSleeve=(d:number,blend:readonly Layer[]):SleeveOptions=>({drop:.008,columns:15,stuff:COAT,blend,rows:[.862,.895,.94,1.00,1.05,1.10,1.16,1.22,1.28,1.325,1.365,1.394],
 rings:[[.84,.223,.0440,.0560,.000],[.95,.219,.0480,.0600,-.010],[1.07,.212,.0540,.0660,-.020],[1.18,.207,.0600,.0720,-.019],[1.27,.196,.0650,.0770,-.017],[1.33,.178,.0650,.0760,-.017],[1.372,.147,.0560,.0680,-.019],[1.396,.108,.0400,.0560,-.020]],
 fold:(a,y)=>.0060*Math.abs(Math.sin(y*38+a*1.0+d))**1.5*bell((y-1.07)/.075)+.0050*Math.abs(Math.sin(a+y*16+2*d))**2*smooth(1.30,1.10,y)-(y<.90&&y>.87?.004:0)});
/** What only the coat has: three buttons, two pocket flaps, the half belt. */
export function coatTrim(s:Sculpt){
 const P=new THREE.Vector3(),Q=new THREE.Vector3();
 for(const y of [1.085,.945,.800]){const a=outerEdge(coat,y)-.16;on(coat,a,y,.0165,P);s.ball([P.x,P.y,P.z],[.0125,.0125,.0050],{around:8,steps:4,turn:[0,a,0],stuff:HORN,bind:worn});}
 for(const d of [1,-1])s.net({nu:5,nv:2,exact:true,flip:true,stuff:COAT,blend:soaked(),bind:worn,at:(u,v,out)=>{const a=d*1.02+(u-.5)*.80,y=.865+.055*v-(u-.5)*.018*d;on(coat,a,y,.0125-.003*v+(v===1?-.008:0),P);out.copy(P);}});
 s.net({nu:lean(s,12),nv:4,exact:true,flip:true,stuff:COAT,bind:worn,at:(u,v,out)=>{const a=Math.PI+(u-.5)*1.9,t=[-.5,-.47,0,.47,.5][Math.round(v*4)],y=1.073+t*.050+.006*Math.sin(u*6);on(coat,a,1.073,.013-.006*Math.cos((u-.5)*1.2)+(Math.abs(t)===.5?-.010:0),Q);out.set(Q.x,y,Q.z);}});
 for(const d of [1,-1]){on(coat,Math.PI+d*.80,1.073,.016,P);s.ball([P.x,P.y,P.z],[.0115,.0115,.0045],{around:8,steps:4,turn:[0,Math.PI+d*.8,0],stuff:HORN,bind:worn});}
}
/** Under the coat he still wears what the house gave him: only its lower edge is seen. */
export const UNDER_ROWS=[.235,.236,.27,.34,.42,.52,.64] as const;

/** Padded jacket of an old man: short, thick, open in front, its cord undone. */
const OLD:Table=[[.76,.222,.166,-.010],[.90,.220,.166,-.014],[1.02,.214,.160,-.016],[1.14,.214,.160,-.016],[1.24,.216,.156,-.020],[1.32,.212,.140,-.026],[1.378,.194,.118,-.030],[1.412,.150,.098,-.029],[1.438,.106,.082,-.027],[1.456,.084,.074,-.026]];
const PADDED_PULL=pulls([[-.014,.055,[[-1.4,1.30],[-.9,1.20],[-.45,1.12]]],[-.014,.055,[[1.4,1.29],[1.0,1.18],[.5,1.10]]],[-.012,.050,[[-2.3,1.30],[-2.8,1.21],[-3.14,1.19]]],[-.012,.050,[[2.3,1.30],[2.8,1.21],[3.14,1.19]]],[-.010,.045,[[-2.2,1.12],[-2.8,1.05],[-3.14,1.04]]],[-.010,.045,[[2.2,1.12],[2.8,1.05],[3.14,1.04]]]]);
export const jacket:Garment={body:OLD,outer:[[.76,-.058],[1.0,-.050],[1.2,-.046],[1.34,-.056],[1.45,-.070]],inner:[[.76,.066],[1.0,.052],[1.2,.046],[1.34,.056],[1.45,.070]],fold:(a,y)=>{const b=wrap(a);return .0075*Math.abs(Math.sin(b*6+.5))**4*smooth(1.30,1.10,y)+.012*smooth(1.0,.78,y)*Math.abs(Math.sin(b*2.5+1))**2-PADDED_PULL(b,y);},sag:a=>.012*Math.sin(a*2)+.012*Math.cos(a)};
export const JACKET_ROWS=[.775,.776,.81,.87,.94,1.01,1.08,1.15,1.22,1.285,1.335,1.376,1.408,1.436] as const;
export const jacketBand=():BandOptions=>({from:.79,to:.79,top:1.40,width:()=>.060,rim:[[-.086,1.462,.006],[-.093,1.480,-.036],[-.068,1.482,-.092],[0,1.476,-.114]],seam:[[-1.12,1.424],[-1.70,1.427],[-2.42,1.420],[-Math.PI,1.413]],thick:.014,stuff:PADDED_BAND,blend:[[DORO_DRY,p=>.3*smooth(.5,.8,noise(p.x*22,p.y*22,p.z*22))]],lift:.006,steps:30});
export const jacketSleeve=(d:number):SleeveOptions=>({loose:true,drop:.020,columns:16,stuff:PADDED,rows:[1.000,1.03,1.07,1.12,1.17,1.22,1.27,1.32,1.366,1.398],rings:[[.98,.234,.0650,.122,-.034],[1.08,.226,.0680,.116,-.032],[1.18,.214,.0700,.103,-.028],[1.27,.199,.0720,.092,-.026],[1.33,.179,.0700,.086,-.026],[1.372,.148,.0600,.074,-.026],[1.400,.108,.0420,.058,-.026]],fold:(a,y)=>smooth(1.36,1.15,y)*(.009*Math.abs(Math.sin(a*1.5+d+y*6))**1.6)-.004*bell((y-1.03)/.02)});

import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,HOLE,KONKURI,KURO,MOMEN,SHIRAKI,SUSU,TSUME,WARA} from '../palette.ts';

/** Half length and half depth of every storey. */
export const W=.37,D=.17;
const CONCRETE:Stuff={...KONKURI,grain:.7,mottle:.6},SOIL:Stuff={...DORO_DRY,color:'#3b332a',grain:.3},TAR:Stuff={...SUSU,rough:.40,mottle:.3},LOAM:Stuff={color:'#4f4538',rough:.97,grain:.4,mottle:.55},FRESH:Stuff={color:'#6b665d',rough:.96,mottle:.45},DUST:Stuff={...SHIRAKI,rough:.97,grain:0,mottle:.15},
 GLAZE:Stuff={color:'#434840',rough:.34,mottle:.35},BED:Stuff={color:'#49433a',rough:.97,mottle:.6},RUST:Stuff={color:'#3a2418',rough:.80,mottle:.5},BRASS:Stuff={color:'#54421f',rough:.46,metal:.55,mottle:.5},PLASTER:Stuff={...MOMEN,weave:0,grain:.42,mottle:.10},SCRATCH:Stuff={color:'#5d5547',rough:.97,mottle:.5},NEWS:Stuff={color:'#6b5d45',rough:.93,grain:.44,mottle:.5},
 STRAW:Stuff={...WARA,color:'#5f5134'},BORDER:Stuff={...KURO,rough:.86},TIMBER:Stuff={...SHIRAKI,color:'#5f5346',grain:.62,mottle:.45},BOARDS:Stuff={...TIMBER,color:'#40362c'},BAMBOO:Stuff={color:'#5a4c33',rough:.6,grain:.4,mottle:.4},PEBBLE:Stuff={color:'#47433d',rough:.7,mottle:.5},PALE:Stuff={color:'#6e685e',rough:.8,mottle:.4};
/** Net sizes follow the detail of the build, a little faster than the toolkit's own nets: phones must land under half. */
export const share=(s:Sculpt)=>(n:number,least=1)=>Math.max(least,Math.round(n*s.detail**.75));

type Spot={x:number;z:number;/** Outward, mitred at the corners so that neighbouring faces share their edge. */nx:number;nz:number;corner:boolean;/** Depth of a spalled bite at the upper and at the lower arris. */bite:readonly [number,number]};
/** A course of the side walls: a board of the mould, a mat, a nosing. It ends at height `to`; `out` is how far it stands out at its lower and upper end. */
export type Band={to:number;out:readonly [number,number];stuff?:Stuff|((face:number)=>Stuff);blend?:readonly Layer[];rows?:number};
export type Storey={bone:string;/** Height of its underside and its thickness. */y:number;thick:number;seed:number;
 /** What is lost at the corners along x and z: front left, back left, back right, front right. */cuts:readonly (readonly [number,number])[];
 /** Faces that were torn instead of cast: 0 front, 1 front left corner, 2 left end, 3, 4 back, 5, 6 right end, 7. */torn?:readonly number[];
 /** Pieces that spalled off an arris: face, place along it 0…1, half width in metres, depth, 1 above and 0 below. */bites?:readonly (readonly [number,number,number,number,number])[];
 stuff:Stuff;bands:readonly Band[];blend?:readonly Layer[];/** Wear of the upper face. */sag?:(x:number,z:number)=>number;
 /** Dust on the upper edge, 0…1. */dust?:number;/** The upper or lower face can be looked at and is no joint. */open?:'above'|'below'};
/** Where the front of a storey stands at a place, for everything that is stuck to it. */
export type Front=(x:number,y:number)=>number;

/** One storey, torn out of a house. Every course, chamfer and facet has its own normals: concrete is known by its crisp,
 * uneven arrises, and by nothing else at five metres. */
export function storey(s:Sculpt,o:Storey):Front{
 const q=share(s),n=(x:number,y:number,z:number)=>noise(x+o.seed*7.7,y,z+o.seed*3.1),torn=new Set(o.torn??[]),[fl,bl,br,fr]=o.cuts,T=o.thick;
 const corners:readonly (readonly [number,number])[]=[[-W+fr[0],D],[W-fl[0],D],[W,D-fl[1]],[W,-D+bl[1]],[W-bl[0],-D],[-W+br[0],-D],[-W,-D+br[1]],[-W,D-fr[1]]];
 const spots:Spot[]=[],starts:number[]=[],normals=corners.map((a,i)=>{const b=corners[(i+1)%8],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6;return [-(b[1]-a[1])/l,(b[0]-a[0])/l,l] as const;}),counts:number[]=[];
 corners.forEach((a,i)=>{const b=corners[(i+1)%8],[fx,fz,l]=normals[i],[px,pz]=normals[(i+7)%8],k=q(torn.has(i)?Math.max(2,l/.036):i===0?11:i===4?7:Math.max(1,l/.06),1),bites=(o.bites??[]).filter(x=>x[0]===i);
  // A bite brings its own four points, so that it has a rim and a floor.
  const stops=Array.from({length:k},(_,j)=>j/k).filter(t=>!t||!bites.some(([,c,w])=>Math.abs(t-c)<w/l+.012/l));for(const [,c,w] of bites)for(const e of [-1,-.45,.5,1])stops.push(c+e*w/l);stops.sort((x,y)=>x-y);
  starts.push(spots.length);counts.push(stops.length);stops.forEach((t,j)=>{const m=j?0:1,nx=fx+px*m,nz=fz+pz*m,r=Math.hypot(nx,nz),deep=(up:number)=>{let d=0;for(const [,c,w,depth,at] of bites)if(at===up&&Math.abs(t-c)<w/l*.8)d=Math.max(d,depth*(.75+.5*n(t*40,up,3)));return d;};
   spots.push({x:mix(a[0],b[0],t),z:mix(a[1],b[1],t),nx:nx/r,nz:nz/r,corner:!j,bite:[deep(1),deep(0)]});});
 });
 const total=spots.length,at=(i:number)=>spots[i%total],faceOf=(i:number)=>{let k=7;while(k&&starts[k]>i%total)k--;return k;};
 // The middle of the front is even: plaster needs a wall. Everywhere else the outline drifts out of true and leans.
 const calm=(x:number,z:number)=>z>D*.6?smooth(.10,.17,Math.abs(x)):1;
 const place=(p:Spot,h:number,face:number,stand:number,out:THREE.Vector3)=>{
  const ragged=torn.has(face)&&!p.corner,t=h/T,y=o.y+h,edge=h<=1e-6||h>=T-1e-6,lean=(t-.5)*.7,c=calm(p.x,p.z);
  let push=stand+.007*(n(p.x*29,y*29,p.z*29)-.5)*c,up=(n(p.x*3.5,1.7,p.z*3.5)-.5)*.010*(edge?1:.4)-(h>=T-.02?(o.sag?.(p.x,p.z)??0):0),along=0;
  // Broken stone: large tilted planes, small ones on them, undercut or overhanging.
  if(ragged){push+=.044*(n(p.x*9,y*8,p.z*9)-.62)+.014*(n(p.x*34,y*30,p.z*34)-.5);along=(n(p.x*41,y*33,p.z*41)-.5)*.026;if(!edge)up+=(n(p.x*37,y*41,p.z*37+5)-.5)*.026;}
  out.set(p.x+p.nx*push-p.nz*along+(n(p.x*2.1,3.3+lean,p.z*2.1)-.5)*.026,y+up,p.z+p.nz*push+p.nx*along+(n(p.x*2.6,8.8+lean,p.z*2.6)-.5)*.024);return out;
 };
 const chip=(p:Spot,above:number)=>Math.max(p.bite[above?0:1],(.0035+.016*smooth(.60,.90,n(p.x*19,above*9.1,p.z*19)))*mix(.35,1,calm(p.x,p.z)));
 const standing=(h:number)=>{let low=0;for(const b of o.bands){if(h<=b.to+1e-6)return mix(b.out[0],b.out[1],(h-low)/(b.to-low));low=b.to;}return o.bands.at(-1)!.out[1];};
 /** The rim of the upper (1) or lower (0) face, behind the chamfer. */
 const rim=(i:number,face:number,up:number,out:THREE.Vector3)=>{const p=at(i),c=chip(p,up),b=p.bite[up?0:1]?.8:1;place(p,up?T:0,face,standing(up?T:0),out);out.x-=p.nx*c*b;out.z-=p.nz*c*b;return out;};
 const wall=(i:number,face:number,h:number,stand:number,out:THREE.Vector3)=>{const p=at(i);return place(p,Math.max(chip(p,0),Math.min(T-chip(p,1),h)),face,stand,out);};
 const settled=o.dust??1,streak=(p:THREE.Vector3)=>1-.42*smooth(.52,.80,n(p.x*17,0,p.z*17))*smooth(o.y-.02,o.y+T*.8,p.y)-.22*smooth(o.y+T*.35,o.y,p.y),powder:Layer=[DUST,p=>settled*smooth(o.y+T-.013,o.y+T-.003,p.y)*smooth(.10,.45,n(p.x*17,5,p.z*17))],own=o.blend??[],skin:Skin={stuff:o.stuff,bind:o.bone,shade:streak,blend:[...own,powder]};
 for(let face=0;face<8;face++){const first=starts[face],k=counts[face],square=(corner:(i:number,j:number,out:THREE.Vector3)=>void,more:Partial<Skin>)=>s.net({nu:1,nv:1,exact:true,flip:true,...skin,...more,at:(u,v,out)=>corner(Math.round(u),Math.round(v),out)});
  let low=0;for(const band of o.bands){const rows=band.rows??q(Math.max(1,(band.to-low)/.05),1),from=low,stuff=typeof band.stuff==='function'?band.stuff(face):band.stuff??o.stuff,blend=[...(band.stuff?[]:own),...(band.blend??[]),powder],level=(v:number)=>mix(from,band.to,v),stand=(v:number)=>mix(band.out[0],band.out[1],v);low=band.to;
   if(!torn.has(face)){s.net({nu:k,nv:rows,exact:true,flip:true,...skin,stuff,blend,at:(u,v,out)=>{wall(first+Math.round(u*k),face,level(v),stand(v),out);}});continue;}
   for(let j=0;j<rows;j++)for(let i=0;i<k;i++)square((a,b,out)=>{const v=(j+b)/rows;wall(first+i+a,face,level(v),stand(v),out);},{stuff,blend:[...blend,[FRESH,(p:THREE.Vector3)=>(band.stuff?.35:.85)*smooth(.25,.6,n(p.x*13,p.y*13,p.z*13))]]});
  }
  for(const up of [0,1])for(let i=0;i<k;i++){const bitten=at(first+i).bite[up?0:1]+at(first+i+1).bite[up?0:1]>.012;
   square((a,b,out)=>{if(up?b:1-b)rim(first+i+a,face,up,out);else wall(first+i+a,face,up?T:0,standing(up?T:0),out);},bitten||torn.has(face)?{stuff:FRESH,blend:up?[powder]:[],shade:p=>.75+.5*n(p.x*60,p.y*60,p.z*60)}:{});}
 }
 const centre=new THREE.Vector3();
 for(const up of [0,1]){const seen=o.open===(up?'above':'below');
  // Between two storeys there is nothing: a hand's breadth in from the edge the surface gives no light back.
  s.net({nu:total,nv:2,exact:true,closed:true,flip:!!up,...skin,blend:[...own,...(up?[[DUST,(_p:THREE.Vector3,_u:number,v:number)=>settled*.8*(1-v)] as Layer]:[]),...(seen?[]:[[HOLE,(_p:THREE.Vector3,_u:number,v:number)=>smooth(0,.5,v)] as Layer])],
   at:(u,v,out)=>{const i=Math.round(u*total);rim(i,faceOf(i),up,out);const k=v<.25?0:v<.75?.22:1;centre.set(0,o.y+(up?T:0)+(seen&&k&&k<1?(n(out.x*30,2,out.z*30)-.5)*.014:0),0);out.lerp(centre,k);if(k)out.y=mix(out.y,centre.y,.6);}});
 }
 const probe=new THREE.Vector3(),spot:Spot={x:0,z:D,nx:0,nz:1,corner:false,bite:[0,0]};
 return (x,y)=>{spot.x=x;const h=Math.max(.004,Math.min(T-.004,y-o.y));return place(spot,h,0,standing(h),probe).z;};
}
/** Stones of the mix that sit half in the surface: low domes looking along `out`. */
export function gravel(s:Sculpt,bind:string,count:number,seed:number,spot:(r:()=>number,at:THREE.Vector3,out:THREE.Vector3)=>void,size:readonly [number,number]=[.006,.014]){
 const r=dice(seed),at=new THREE.Vector3(),out=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),nu=s.detail<1?4:5;
 for(let i=0,all=Math.round(count*s.detail);i<all;i++){spot(r,at,out);out.normalize();a.set(0,1,0).cross(out);if(a.lengthSq()<1e-4)a.set(1,0,0);a.normalize();b.copy(out).cross(a).normalize();const big=mix(size[0],size[1],r()**1.6),turn=r()*9,dark=.75+.5*r(),stuff=r()<.35?PALE:PEBBLE;
  s.net({nu,nv:2,exact:true,closed:true,flip:true,stuff,bind,shade:()=>dark,at:(u,v,p)=>{const w=u*Math.PI*2+turn,k=v<.25?1:v<.75?.72:0,e=big*k*(.8+.4*noise(Math.sin(w)*2+turn,Math.cos(w)*2,turn));p.copy(at).addScaledVector(a,Math.cos(w)*e).addScaledVector(b,Math.sin(w)*e*.8).addScaledVector(out,big*(v<.25?-.5:v<.75?.42:.62));}});}
}
/** What is left of the plaster on the front of one storey. `edge` gives its left and right edge at a height, so that six of
 * them add up to one bar when nothing is left between the storeys. White finish on a brown scratch coat on old newspaper. */
export function remnant(s:Sculpt,bone:string,home:string,front:Front,y:number,thick:number,seed:number,edge:(v:number,side:number)=>number){
 const q=share(s),nu=q(6,4),nv=q(Math.max(5,thick/.0165),4),n=(a:number,b:number)=>noise(a+seed*5.3,b+seed*2.9,seed),PROUD=.0085;
 // Chips break out of all four edges; those at the ends of the storey bite deeper, where the slab was torn through.
 const spot=(u:number,v:number,off:number,grow:number,out:THREE.Vector3)=>{const hang=1-Math.abs(u-.5)*2,cut=(.022*smooth(.45,.85,n(u*7,v>.5?3:9))+.005)*smooth(0,.4,hang),h=v<.01?cut-grow*.5:v>.99?thick-cut+grow*.5:mix(.012,thick-.012,v),l=edge(v,-1)-grow,r=edge(v,1)+grow,x=mix(l,r,u);out.set(x,y+Math.max(.002,Math.min(thick-.002,h)),front(x,y+h)+off+.0022*(n(x*16,h*16)-.5));};
 const loop=2*(nu+nv),walk=(k:number):[number,number]=>{k%=loop;return k<nu?[k/nu,0]:k<nu+nv?[1,(k-nu)/nv]:k<2*nu+nv?[1-(k-nu-nv)/nu,1]:[0,1-(k-2*nu-nv)/nv];};
 s.net({nu,nv,exact:true,flip:true,stuff:PLASTER,bind:bone,occlusion:.3,shade:(p,u)=>1-.16*smooth(.55,.85,n(p.x*31,p.y*17))-.12*smooth(.15,0,Math.min(u,1-u)),at:(u,v,out)=>spot(u,v,PROUD,0,out)});
 s.net({nu:loop,nv:1,exact:true,closed:true,flip:true,stuff:SCRATCH,bind:bone,at:(u,v,out)=>{const k=Math.round(u*loop),[a,b]=walk(k);spot(a,b,v>.5?PROUD:.002,v>.5?0:.003+.016*n((k%loop)*1.7,6)**2,out);}});
 s.net({nu:Math.min(nu,4),nv:Math.min(nv,3),exact:true,stuff:SCRATCH,bind:bone,at:(u,v,out)=>spot(u,v,.002,.004,out)});
 // The newspaper stays with the wall: columns of print nobody can read any more.
 const rows=q(Math.max(3,thick/.03),2);s.net({nu:4,nv:rows,exact:true,flip:true,stuff:NEWS,bind:home,occlusion:.5,shade:p=>.75+.4*n(p.x*40,p.y*9),at:(u,v,out)=>{spot(u,mix(.04,.96,v),.0026,0,out);const side=Math.round(u*4)-2;out.x+=Math.sign(side)*(Math.abs(side)>1?.006+.036*n(v*6.1+(side>0?3:0),7.7)**1.5:0);}});
}
/** A small flat hole that looks to the front. */
const hole=(s:Sculpt,at:Vec,r:number,bind:string)=>s.net({nu:5,nv:1,exact:true,closed:true,flip:true,stuff:HOLE,bind,occlusion:0,at:(u,v,p)=>{const a=u*Math.PI*2+at[0]*50,k=v>.5?0:r*(.75+.5*noise(u*5,at[0]*90));p.set(at[0]+Math.cos(a)*k,at[1]+Math.sin(a)*k*.8,at[2]);}});

/** The six storeys from the ground up. `turned` is the second house: another corner is gone, bath and stairs have changed places. */
export function house(s:Sculpt,levels:readonly {bone:string;y:number;thick:number}[],turned:boolean,plaster:(bone:string,home:string,front:Front,y:number,thick:number,k:number)=>void){
 const m=turned?-1:1,order=turned?[0,2,1,3,4,5]:[0,1,2,3,4,5],small=s.detail<1,mirror=(c:readonly (readonly [number,number])[])=>turned?[c[3],c[2],c[1],c[0]]:c,other=(i:number)=>turned?[0,7,6,5,4,3,2,1][i]:i,faces=(list:readonly number[])=>list.map(other),bites=(list:readonly (readonly [number,number,number,number,number])[])=>list.map(([f,t,...rest])=>[other(f),turned?1-t:t,...rest] as const);
 levels.forEach(({bone,y,thick:T},k)=>{const what=order[k],base={bone,y,thick:T,seed:k+(turned?11:1)};let front:Front;
  const on=(x:number,h:number,off:number):Vec=>[x,y+h,front(x,y+h)+off],pits=(count:number,seed:number)=>{const r=dice(seed);for(let i=0;i<Math.round(count*s.detail);i++){const x=(r()<.5?-1:1)*(.14+r()*.17);hole(s,on(x,.02+r()*(T-.04),.0012),.0022+.0030*r()**2,bone);}};
  if(what===0){
   // Foundation: poured against rough boards into the ground, soil still on it, two bars that somebody bent back.
   front=storey(s,{...base,cuts:mirror([[.075,.05],[.05,.08],[.10,.065],[.055,.045]]),torn:faces([1,2,6,5]),stuff:CONCRETE,bites:bites([[0,.12,.045,.026,1],[0,.84,.055,.034,0],[4,.3,.05,.03,1]]),blend:[[SOIL,p=>.9*smooth(y+T*.62,y+.01,p.y+.09*(noise(p.x*9,p.z*9,3)-.5))]],bands:[{to:.055,out:[.010,.004]},{to:.125,out:[.007,-.001]},{to:T,out:[.004,-.004]}],open:'below',dust:.9});
   gravel(s,bone,26,5,(r,at,out)=>{const end=r()<.5?-1:1,z=(r()-.5)*.22;if(r()<.5){at.set(end*(W-.012),y+.03+r()*.15,z);out.set(end,.1,z*2);}else{const x=end*(.14+r()*.16);at.set(x,y+.015+r()**1.5*.12,front(x,y+.06)-.001);out.set(x*.4,-.1,1);}});pits(9,4);
   if(!turned){const bar=(points:readonly Vec[])=>s.limb(points,[.0072,.0068,.0070,.0066],{around:small?4:6,steps:small?6:10,stuff:RUST,bind:bone,shade:p=>.75+.5*noise(p.x*60,p.y*60,p.z*60)});
    bar([[-.30,y+.135,.085],[-.352,y+.139,.092],[-.386,y+.125,.090],[-.392,y+.072,.080],[-.370,y+.030,.082]]);bar([[-.29,y+.130,-.075],[-.356,y+.128,-.078],[-.392,y+.150,-.070],[-.396,y+.196,-.052],[-.378,y+.222,-.030]]);}
  }else if(what===1){
   // Washroom: one course of tiles is left on the front and round the ends, glazed, with the bed of those that fell.
   front=storey(s,{...base,cuts:mirror([[.045,.06],[.07,.05],[.05,.05],[.065,.055]]),torn:faces([3,7]),stuff:CONCRETE,bites:bites([[0,.80,.04,.024,0],[4,.6,.06,.03,0]]),bands:[{to:.042,out:[-.002,.003],rows:1},{to:.100,out:[-.004,-.004],stuff:BED,rows:1},{to:T,out:[.003,.001],rows:1}]});
   const tile=(x:number,h:number,z:number,turn:number,seed:number)=>{const w=.0500,lean=(noise(seed*3.7,1)-.5)*.10,nod=(noise(seed*2.3,4)-.5)*.10,c=Math.cos(turn),d=Math.sin(turn),b=[-.5,-.45,.45,.5];s.net({nu:3,nv:3,exact:true,flip:true,stuff:GLAZE,bind:bone,shade:()=>.65+.6*noise(seed*5.1,2),at:(u,v,p)=>{const i=Math.round(u*3),j=Math.round(v*3),f=b[i]*w,g=b[j]*w,out=(i%3&&j%3?.0075:-.002)+f*lean+g*nod;p.set(x+f*c+out*d,y+h+g,z-f*d+out*c);}});};
   let i=0;for(const x of [-.296,-.2445,-.193,-.1415,.1415,.193,.2445,.296]){i++;if(i===3||i===6)continue;tile(x,.071,front(x,y+.071)-.0005,0,i);}
   for(const e of [1,-1])for(const z of [-.103,-.0515,0,.0515,.103]){i++;if(i===11||i===17)continue;tile(e*(W-.004+(noise(e*W*2.1+base.seed*7.7,3.3,z*2.1+base.seed*3.1)-.5)*.026),.071,z,e*Math.PI/2,i);}
   gravel(s,bone,6,15,(r,at,out)=>{const x=(r()<.5?-1:1)*(.14+r()*.16);at.set(x,y+.012+r()*.02,front(x,y+.02));out.set(x*.3,-.2,1);});
  }else if(what===2){
   // A step of the stairs: hollowed by feet, its brass edge torn off; the groove with the screw holes is still there.
   front=storey(s,{...base,cuts:mirror([[.06,.045],[.05,.06],[.055,.05],[.05,.07]]),torn:faces([1,3,6]),stuff:CONCRETE,bites:bites([[0,.17,.05,.040,0]]),blend:[[SUSU,p=>p.z>.1?.55*smooth(y+.06,y,p.y):0]],bands:[{to:T-.046,out:[-.004,.001]},{to:T-.040,out:[.002,.020],rows:1},{to:T-.010,out:[.013,.013],stuff:BED,rows:1},{to:T,out:[.020,.016],rows:1}],sag:(x,z)=>.014*smooth(.24,.02,Math.abs(x+.03*m))*smooth(-.15,.12,z)});
   for(const x of [-.285,-.205,.135,.215,.30])hole(s,on(x,T-.025,.0015),.0052,bone);pits(5,9);
   // Where the concrete spalled off below, the bar it was meant to protect has rusted through.
   s.limb([[m*-.300,y+.016,.138],[m*-.235,y+.019,.144],[m*-.165,y+.015,.137]],[.0062],{around:small?4:6,steps:small?3:6,stuff:RUST,bind:bone,shade:p=>.6+.7*noise(p.x*70,p.y*60,p.z*60)});
   s.strip([on(.225*m,T-.022,.004),on(.262*m,T-.024,.006),on(.300*m,T-.036,.020),on(.322*m,T-.068,.026),on(.310*m,T-.096,.014)],.028,{across:[-.2*m,1,.2],thick:.0022,steps:small?4:7,ragged:.25,curl:.10,stuff:BRASS,bind:bone});
  }else if(what===3){
   // A room: floor boards, and on them the edge of a straw mat with its cloth border, one end frayed.
   const long=(face:number)=>face===0||face===4,mat=(face:number)=>long(face)?BORDER:STRAW,laid:Layer=[SOIL,p=>.55*smooth(.35,.65,noise(p.x*5,p.y*420,p.z*5))];
   front=storey(s,{...base,cuts:mirror([[.035,.03],[.05,.035],[.03,.045],[.04,.03]]),stuff:STRAW,bites:bites([[0,.14,.03,.020,0]]),bands:[{to:.014,out:[-.006,-.006],stuff:BOARDS,rows:1},{to:.030,out:[-.001,-.001],stuff:BOARDS,rows:1},{to:.056,out:[.010,.014],blend:[laid],rows:1},{to:T-.010,out:[.018,.017],stuff:mat,blend:[laid],rows:1},{to:T,out:[.016,.010],stuff:mat,rows:1}],dust:.5});
   const r=dice(8+k),ends=s.many(18);for(let i=0;i<ends;i++){const e=i%3?m:-m,z=(r()-.5)*.24,h=.036+r()*.042,far=.012+r()*.030;s.strand([[e*(W-.012),y+h,z],[e*(W+far*.5),y+h+.002,z+(r()-.5)*.010],[e*(W+far),y+h-far*.55*r(),z+(r()-.5)*.03]],.0018,.0007,{steps:2,flat:.8,stuff:STRAW,bind:bone});}
  }else if(what===4){
   // A wall of loam over split bamboo. One end is the door post on which somebody was measured, year after year.
   const post=-m;front=storey(s,{...base,cuts:mirror([[.06,.05],[.045,.07],[.055,.04],[.012,.012]]),torn:faces([1,2,3]),stuff:LOAM,bites:bites([[0,.80,.06,.030,1],[0,.30,.035,.022,0]]),blend:[[STRAW,p=>.45*smooth(.70,.84,noise(p.x*34,p.y*34,p.z*34))]],bands:[{to:.085,out:[.001,.004]},{to:.165,out:[.002,-.003]},{to:T,out:[-.001,.002]}]});
   for(const [z,h,l] of [[-.09,.060,.034],[-.01,.128,.046],[.065,.190,.026],[.03,.055,.018]] as const)s.limb([[m*(W-.07),y+h,z],[m*(W+l*.4),y+h+.002,z],[m*(W+l),y+h-.003,z+.004]],[.0085,.0080,.0070],{around:small?4:6,steps:2,flat:.55,stuff:BAMBOO,bind:bone});
   const half=.0525,x=post*(W-.047),z=D-.043;
   s.slab([x,y+T/2,z],[half*2,T+.006,half*2],{bevel:.005,turn:[.006,.02*m,-.008*m],stuff:TIMBER,bind:bone,shade:p=>1-.25*smooth(.6,.8,noise(p.x*30,p.y*8,p.z*30)),blend:[SHIRAKI,p=>.4*noise(p.x*60,p.y*3,p.z*60)]});
   // Seven lines, closer together the older the child became. They run round the arris, as a ruler laid on a head draws them.
   [.022,.066,.104,.136,.162,.183,.197].forEach((h,i)=>{const tilt=(noise(i*3.3,5)-.5)*.10,long=.034+.012*noise(i*2.1,8),w=.0017,side=post*(W-.047+half+.0012),face=z+half+.0014,t=(d:number)=>y+h+d*tilt;
    const mark=(at:(u:number,v:number,p:THREE.Vector3)=>void)=>s.net({nu:1,nv:1,exact:true,stuff:{...TSUME,rough:.6},bind:bone,occlusion:0,at});
    mark((u,v,p)=>{p.set(side,t(u*long)+(v-.5)*w,z+half-.004-u*long);});mark((u,v,p)=>{p.set(side-post*(.004+u*.022),t(-u*.022)+(v-.5)*w,face);});});
  }else{
   // The roof: tarred felt turned down over the edge and torn, pebbles in the tar, and a corner that is simply not there.
   const under=[1].map(other);front=storey(s,{...base,cuts:mirror([[.20,.13],[.06,.05],[.05,.06],[.06,.05]]),torn:faces([1,5]),stuff:CONCRETE,bites:bites([[0,.25,.05,.030,0],[4,.7,.05,.03,0]]),bands:[{to:.062,out:[.003,-.001]},{to:T,out:[-.001,.001],stuff:face=>under.includes(face)?CONCRETE:TAR}],dust:.22,open:'above'});
   const felt=(fz:number,x0:number,x1:number,seed:number)=>{const nu=share(s)(9,5);s.net({nu,nv:2,exact:true,flip:fz>0,stuff:TAR,bind:bone,shade:p=>.8+.5*noise(p.x*40,p.y*12,seed),at:(u,v,p)=>{const a=mix(x0,x1,u),i=Math.round(u*nu),torn=.050+.045*noise(i*1.3+seed,3)+(i%4===2?.016:0),z=fz>0?front(a,y+.09):-D-.004;p.set(a,y+T+.002-v*torn,z+fz*(.0045+.007*v*noise(i*2.7,seed)));}});};
   felt(1,m>0?-.31:-.17,m>0?.17:.31,4);felt(-1,-.31,.31,9);
   gravel(s,bone,34,21,(r,at,out)=>{const a=r()*Math.PI*2,x=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.5*(W-.022),z=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.5*(D-.020);at.set(x,y+T+.001,z);if(x*m>.15&&z>.02)at.set(m*(.10-r()*.3),y+T+.001,-.05+.1*r());out.set(0,1,0);},[.006,.013]);
   gravel(s,bone,14,33,(r,at,out)=>{const t=.10+.8*r();at.set(m*(W-.20*(1-t)-.016),y+.012+r()*(T-.05),D-.13*t-.012);out.set(.55*m,.1,.83);},[.005,.013]);
  }
  plaster('dash'+(k+1),bone,front,y,T,k);
 });
}

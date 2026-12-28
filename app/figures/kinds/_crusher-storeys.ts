import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,HOLE,KONKURI,KURO,MOMEN,SHIRAKI,SUSU,TSUME,WARA} from '../palette.ts';

/** Half length and half depth of every storey. */
export const W=.37,D=.17;
// Grain stays under a half on everything but loam: above it the shared finish draws its web of old lacquer, and poured stone,
// planed wood and lime do not crack in closed loops.
const CONCRETE:Stuff={...KONKURI,grain:.48,weave:.60,mottle:.55},SOIL:Stuff={...DORO_DRY,color:'#3b332a',grain:.3},TAR:Stuff={...SUSU,rough:.60,mottle:.3},LOAM:Stuff={color:'#4a4034',rough:.97,grain:.56,weave:.6,mottle:.7},FRESH:Stuff={color:'#65615a',rough:.97,grain:.46,weave:.75,mottle:.6},EARTH:Stuff={color:'#57493a',rough:.97,grain:.3,weave:.5,mottle:.7},DUST:Stuff={...SHIRAKI,rough:.97,grain:0,mottle:.15},
 GLAZE:Stuff={color:'#3b4038',rough:.80,mottle:.30},BED:Stuff={color:'#49433a',rough:.97,mottle:.6},RUST:Stuff={color:'#3a2418',rough:.80,mottle:.5},BRASS:Stuff={color:'#54421f',rough:.46,metal:.55,mottle:.5},PLASTER:Stuff={...MOMEN,weave:.22,grain:.49,mottle:.12},SCRATCH:Stuff={color:'#5d5547',rough:.97,mottle:.5},NEWS:Stuff={color:'#6b5d45',rough:.93,mottle:.5},PRINT:Stuff={color:'#3b3226',rough:.95},DAMP:Stuff={color:'#3d3a34',rough:.50,grain:.5,weave:.35,mottle:.4},RUNOFF:Stuff={color:'#4b3424',rough:.90,mottle:.5},TIE:Stuff={color:'#26241f',rough:.97},MORTARED:Stuff={color:'#6a655c',rough:.97,grain:.5,mottle:.4},FISSURE:Stuff={color:'#2f2a22',rough:.97},
 STRAW:Stuff={...WARA,color:'#5f5134'},BORDER:Stuff={...KURO,rough:.86},TIMBER:Stuff={...SHIRAKI,color:'#5f5346',grain:.46,mottle:.45},BOARDS:Stuff={...TIMBER,color:'#40362c'},BAMBOO:Stuff={color:'#5a4c33',rough:.6,grain:.4,mottle:.4},PEBBLE:Stuff={color:'#47433d',rough:.7,mottle:.5},PALE:Stuff={color:'#6b665c',rough:.8,mottle:.4};
/** Net sizes follow the detail of the build, a little faster than the toolkit's own nets: phones must land under half. */
export const share=(s:Sculpt)=>(n:number,least=1)=>Math.max(least,Math.round(n*s.detail**1.3));

type Spot={x:number;z:number;/** Outward, mitred at the corners so that neighbouring faces share their edge. */nx:number;nz:number;corner:boolean;/** Depth of a spalled bite at the upper and at the lower arris. */bite:readonly [number,number]};
/** A course of the side walls: a board of the mould, a mat, a nosing. It ends at height `to`, standing out by `out`, and
 * begins where the one below it ended, so that the wall stays closed. */
export type Band={to:number;out:number;stuff?:Stuff|((face:number)=>Stuff);blend?:readonly Layer[];rows?:number};
export type Storey={bone:string;/** Height of its underside and its thickness. */y:number;thick:number;seed:number;
 /** What is lost at the corners along x and z: front left, back left, back right, front right. */cuts:readonly (readonly [number,number])[];
 /** Faces that were torn instead of cast: 0 front, 1 front left corner, 2 left end, 3, 4 back, 5, 6 right end, 7. */torn?:readonly number[];
 /** Pieces that spalled off an arris: face, place along it 0…1, half width in metres, depth, 1 above and 0 below. */bites?:readonly (readonly [number,number,number,number,number])[];
 stuff:Stuff;/** How far the lowest course stands out at the bottom. */foot?:number;bands:readonly Band[];/** What a fresh break looks like. */fresh?:Stuff;blend?:readonly Layer[];/** Wear of the upper face. */sag?:(x:number,z:number)=>number;
 /** Dust on the upper edge, 0…1. */dust?:number;/** The upper or lower face can be looked at and is no joint; this is what it is made of. */above?:Stuff;below?:Stuff};
/** Where the front (or face 4, the back) of a storey stands at a place, for everything that is stuck to it: the flat of the net
 * itself and not the curve it was sampled from, or thin things would sink into it and float off it by turns. */
export type Front=(x:number,y:number,face?:0|4)=>number;

/** One storey, torn out of a house. Every course, chamfer and facet has its own normals: concrete is known by its crisp,
 * uneven arrises, and by nothing else at five metres. */
export function storey(s:Sculpt,o:Storey):Front{
 const q=share(s),n=(x:number,y:number,z:number)=>noise(x+o.seed*7.7,y,z+o.seed*3.1),torn=new Set(o.torn??[]),[fl,bl,br,fr]=o.cuts,T=o.thick;
 const corners:readonly (readonly [number,number])[]=[[-W+fr[0],D],[W-fl[0],D],[W,D-fl[1]],[W,-D+bl[1]],[W-bl[0],-D],[-W+br[0],-D],[-W,-D+br[1]],[-W,D-fr[1]]];
 const spots:Spot[]=[],starts:number[]=[],normals=corners.map((a,i)=>{const b=corners[(i+1)%8],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6;return [-(b[1]-a[1])/l,(b[0]-a[0])/l,l] as const;}),counts:number[]=[];
 corners.forEach((a,i)=>{const b=corners[(i+1)%8],[fx,fz,l]=normals[i],[px,pz]=normals[(i+7)%8],k=q(torn.has(i)?Math.max(2,l/.036):i===0?11:i===4?9:Math.max(1,l/.06),1),bites=(o.bites??[]).filter(x=>x[0]===i);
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
  let push=stand*c+(p.z<-D*.6?.020:.007)*(n(p.x*(p.z<0?13:29),y*(p.z<0?13:29),p.z*29)-.5)*c,up=(n(p.x*3.5,1.7,p.z*3.5)-.5)*.010*(edge?1:.4)-(h>=T-.02?(o.sag?.(p.x,p.z)??0):0),along=0;
  // Broken stone: large tilted planes, small ones on them, undercut or overhanging.
  if(ragged){push+=.036*(n(p.x*9,y*8,p.z*9)-.62)+.013*(n(p.x*34,y*30,p.z*34)-.5);along=(n(p.x*41,y*33,p.z*41)-.5)*.058;up+=(n(p.x*37,y*41,p.z*37+5)-.5)*(edge?.012:.056);}
  out.set(p.x+p.nx*push-p.nz*along+(n(p.x*2.1,3.3+lean,p.z*2.1)-.5)*.026,y+up,p.z+p.nz*push+p.nx*along+(n(p.x*2.6,8.8+lean,p.z*2.6)-.5)*.024);return out;
 };
 const chip=(p:Spot,above:number)=>Math.max(p.bite[above?0:1],(.0035+.016*smooth(.60,.90,n(p.x*19,above*9.1,p.z*19)))*mix(.35,1,calm(p.x,p.z)));
 const standing=(h:number)=>{let low=0,from=o.foot??0;for(const b of o.bands){if(h<=b.to+1e-6)return mix(from,b.out,(h-low)/(b.to-low));low=b.to;from=b.out;}return from;},fresh=o.fresh??FRESH;
 /** The rim of the upper (1) or lower (0) face, behind the chamfer. */
 const rim=(i:number,face:number,up:number,out:THREE.Vector3)=>{const p=at(i),c=chip(p,up),b=p.bite[up?0:1]?.8:1;place(p,up?T:0,face,standing(up?T:0),out);out.x-=p.nx*c*b;out.z-=p.nz*c*b;return out;};
 const wall=(i:number,face:number,h:number,stand:number,out:THREE.Vector3)=>{const p=at(i);return place(p,Math.max(chip(p,0),Math.min(T-chip(p,1),h)),face,stand,out);};
 const settled=o.dust??1,streak=(p:THREE.Vector3)=>.86*(1-.60*smooth(.48,.74,n(p.x*15,0,p.z*15))*smooth(o.y-.03,o.y+T*.7,p.y))*(1-.38*smooth(o.y+T*.45,o.y,p.y+.05*n(p.x*23,2,p.z*23))),powder:Layer=[DUST,p=>settled*smooth(o.y+T-.013,o.y+T-.003,p.y)*smooth(.10,.45,n(p.x*17,5,p.z*17))],own=o.blend??[],skin:Skin={stuff:o.stuff,bind:o.bone,shade:streak,blend:[...own,powder]};
 for(let face=0;face<8;face++){const first=starts[face],k=counts[face],square=(corner:(i:number,j:number,out:THREE.Vector3)=>void,more:Partial<Skin>)=>s.net({nu:1,nv:1,exact:true,flip:true,...skin,...more,at:(u,v,out)=>corner(Math.round(u),Math.round(v),out)});
  let low=0;for(const band of o.bands){const rows=band.rows??q(Math.max(1,(band.to-low)/.05),1),from=low,stuff=typeof band.stuff==='function'?band.stuff(face):band.stuff??o.stuff,blend=[...(band.stuff?[]:own),...(band.blend??[]),powder],level=(v:number)=>mix(from,band.to,v),stand=(v:number)=>standing(level(v));low=band.to;
   if(!torn.has(face)){s.net({nu:k,nv:rows,exact:true,flip:true,...skin,stuff,blend,at:(u,v,out)=>{wall(first+Math.round(u*k),face,level(v),stand(v),out);}});continue;}
   for(let j=0;j<rows;j++)for(let i=0;i<k;i++)square((a,b,out)=>{const v=(j+b)/rows;wall(first+i+a,face,level(v),stand(v),out);},{stuff,blend:[...blend,[fresh,(p:THREE.Vector3)=>(band.stuff?.35:.85)*smooth(.25,.6,n(p.x*13,p.y*13,p.z*13))]]});
  }
  for(const up of [0,1])for(let i=0;i<k;i++){const bitten=at(first+i).bite[up?0:1]+at(first+i+1).bite[up?0:1]>.012;
   square((a,b,out)=>{if(up?b:1-b)rim(first+i+a,face,up,out);else wall(first+i+a,face,up?T:0,standing(up?T:0),out);},bitten||torn.has(face)?{stuff:fresh,blend:up?[powder]:undefined,shade:p=>.75+.5*n(p.x*60,p.y*60,p.z*60)}:{});}
 }
 const centre=new THREE.Vector3();
 for(const up of [0,1]){const seen=up?o.above:o.below,rings=seen?[0,.13,1]:[0,.30],nv=rings.length-1;
  // Between two storeys there is nothing: a hand's breadth in from the edge the surface gives no light back, and its middle is never seen.
  // What can be seen, roof and underside, is level inside its rim, or raking light would draw a star on it.
  s.net({nu:total,nv,exact:true,closed:true,flip:!!up,...skin,stuff:seen??o.stuff,shade:seen?()=>.9:streak,blend:[...(seen?[]:own),...(up?[[DUST,(_p:THREE.Vector3,_u:number,v:number)=>settled*.55*(1-v)] as Layer]:[]),...(seen?[]:[[HOLE,(_p:THREE.Vector3,_u:number,v:number)=>v<.5?.06:1] as Layer])],
   at:(u,v,out)=>{const i=Math.round(u*total);rim(i,faceOf(i),up,out);const j=Math.round(v*nv);centre.set(0,o.y+(up?T:0),0);out.lerp(centre,rings[j]);if(j)out.y=mix(out.y,centre.y,seen?1:.6);}});
  // The black in the middle needs no more than the eight corners.
  if(!seen)s.net({nu:8,nv:1,exact:true,closed:true,flip:!!up,stuff:HOLE,bind:o.bone,at:(u,v,out)=>{const k=Math.round(u*8)%8;rim(starts[k],k,up,out).lerp(centre.set(0,out.y,0),v<.5?.22:1);out.y=o.y+(up?T-.006:.006);}});
 }
 // The heights of the rows, as the bands above laid them, and with them the drawn net of front and back.
 const levels:number[]=[0];for(const band of o.bands){const low=levels.at(-1)!,rows=band.rows??q(Math.max(1,(band.to-low)/.05),1);for(let j=1;j<=rows;j++)levels.push(mix(low,band.to,j/rows));}
 const drawn=([0,4] as const).map(face=>levels.map(h=>Array.from({length:counts[face]+1},(_,i)=>wall(starts[face]+i,face,h,standing(h),new THREE.Vector3()))));
 return (x,y,face=0)=>{const net=drawn[face?1:0],h=Math.max(0,Math.min(T,y-o.y)),d=face?-1:1;let r=0;while(r<levels.length-2&&h>levels[r+1])r++;
  const across=(row:readonly THREE.Vector3[])=>{let i=0;while(i<row.length-2&&(row[i+1].x-x)*d<0)i++;const a=row[i],b=row[i+1];return mix(a.z,b.z,Math.max(0,Math.min(1,(x-a.x)/((b.x-a.x)||1e-6))));};
  return mix(across(net[r]),across(net[r+1]),(h-levels[r])/(levels[r+1]-levels[r]));};
}
/** Stones of the mix that sit half in the surface: low domes looking along `out`. */
export function gravel(s:Sculpt,bind:string,count:number,seed:number,spot:(r:()=>number,at:THREE.Vector3,out:THREE.Vector3)=>void,size:readonly [number,number]=[.006,.014]){
 const r=dice(seed),at=new THREE.Vector3(),out=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),nu=s.detail<1?4:5;
 for(let i=0,all=Math.round(count*s.detail);i<all;i++){spot(r,at,out);out.normalize();a.set(0,1,0).cross(out);if(a.lengthSq()<1e-4)a.set(1,0,0);a.normalize();b.copy(out).cross(a).normalize();const big=mix(size[0],size[1],r()**1.6),turn=r()*9,dark=.75+.5*r(),stuff=r()<.35?PALE:PEBBLE;
  s.net({nu,nv:big>.0095&&nu>4?2:1,exact:true,closed:true,flip:true,stuff,bind,shade:()=>dark,at:(u,v,p)=>{const w=u*Math.PI*2+turn,k=v<.25?1:v<.75?.72:0,e=big*k*(.8+.4*noise(Math.sin(w)*2+turn,Math.cos(w)*2,turn));p.copy(at).addScaledVector(a,Math.cos(w)*e).addScaledVector(b,Math.sin(w)*e*.8).addScaledVector(out,big*(v<.25?-.5:v<.75?.42:.62));}});}
}
/** What is left of the plaster on the front of one storey. `edge` gives its left and right edge at a height, so that six of
 * them add up to one bar when nothing is left between the storeys. White finish on a brown scratch coat on old newspaper. */
export function remnant(s:Sculpt,bone:string,home:string,front:Front,y:number,thick:number,seed:number,edge:(v:number,side:number)=>number){
 const q=share(s),nu=q(6,4),nv=q(Math.max(5,thick/.0165),4),n=(a:number,b:number)=>noise(a+seed*5.3,b+seed*2.9,seed),PROUD=.0085,lost=dice(seed*29+3),gone=[lost()<.5?-1:1,lost()<.5?1:0,.030+.022*lost()] as const;
 // Plaster breaks in straight, short edges: chips out of all four sides, and one corner that is simply missing.
 const spot=(u:number,v:number,off:number,grow:number,out:THREE.Vector3)=>{const corner=(up:number)=>up===gone[1]?gone[2]*Math.max(0,((u-.5)*2*gone[0]-.25)/.75):0,cut=.017*smooth(.45,.80,noise(u*5.3+seed*3.17,v>.5?3.3:9.1,seed*1.9))+.004+corner(v>.5?1:0),h=v<.01?cut-grow*.5:v>.99?thick-cut+grow*.5:mix(.012+corner(0),thick-.012-corner(1),v),bit=(side:number)=>side*(.012*n(v*23.7+side*4,1.9)-.004),l=edge(v,-1)-bit(-1)-grow,r=edge(v,1)-bit(1)+grow,x=mix(l,r,u);out.set(x,y+Math.max(.002,Math.min(thick-.002,h)),front(x,y+h)+off+.0022*(n(x*16,h*16)-.5));};
 const loop=2*(nu+nv),walk=(k:number):[number,number]=>{k%=loop;return k<nu?[k/nu,0]:k<nu+nv?[1,(k-nu)/nv]:k<2*nu+nv?[1-(k-nu-nv)/nu,1]:[0,1-(k-2*nu-nv)/nv];};
 // Damp has come up from below and run down from the edge above; hands and backs have left it grey in the middle.
 s.net({nu,nv,exact:true,flip:true,stuff:PLASTER,bind:bone,occlusion:.3,shade:(p,u,v)=>1-.13*smooth(.50,.85,n(p.x*37,p.y*23))-.10*smooth(.16,0,Math.min(u,1-u))-.13*smooth(.45,.80,n(p.x*31,2.2))*smooth(.2,1,v),blend:[[SCRATCH,(_p,u,v)=>.42*smooth(.10,0,Math.min(u,1-u,v*.7,(1-v)*.7))]],at:(u,v,out)=>spot(u,v,PROUD,0,out)});
 s.net({nu:loop,nv:1,exact:true,closed:true,flip:true,stuff:SCRATCH,bind:bone,at:(u,v,out)=>{const k=Math.round(u*loop),[a,b]=walk(k);spot(a,b,v>.5?PROUD:.002,v>.5?0:.003+.016*n((k%loop)*1.7,6)**2,out);}});
 s.net({nu:Math.min(nu,4),nv:Math.min(nv,3),exact:true,stuff:SCRATCH,bind:bone,at:(u,v,out)=>spot(u,v,.002,.004,out)});
 // Cracks run in short straight pieces from an edge, fork, and end in nothing.
 const r=dice(seed*13+5),lo=new THREE.Vector3(),hi=new THREE.Vector3(),crack=(from:readonly [number,number],to:readonly [number,number],wide:number,key:number,pieces:number)=>{const way=(i:number)=>[mix(from[0],to[0],i/pieces)+(i%pieces?.030*(n(i*3.7+key,8.3)-.5):0),mix(from[1],to[1],i/pieces)] as const;
  s.net({nu:1,nv:pieces,exact:true,flip:true,stuff:FISSURE,bind:bone,occlusion:0,at:(u,v,out)=>{const i=Math.round(v*pieces),[a,h]=way(i);spot(.5,0,PROUD,0,lo);spot(.5,1,PROUD,0,hi);const at=Math.max(lo.y,Math.min(hi.y,y+h*thick));out.set(a+(u-.5)*wide*(i===pieces?.15:.6+.7*n(i*5.1,key)),at,front(a,at)+PROUD+.0019);}});return way;};
 for(let i=0;i<(s.detail===1?2:1);i++){const x0=(i?1:-1)*(.018+.038*r()),up=(i+seed)%2,long=.55+.40*r(),h0=up?1:0,h1=up?1-long:long,way=crack([x0,h0],[x0+(r()-.5)*.075,h1],.0017,i*7,5);
  if(s.detail===1&&thick>.10)crack(way(2),[way(2)[0]+(i?1:-1)*(.020+.022*r()),mix(way(2)[1],h1,.75)],.0011,i*7+3,3);}
 // The newspaper stays with the wall. Lines of print, which nobody can read any more, stand out where the plaster has gone.
 const rows=q(Math.max(3,thick/.03),2);s.net({nu:7,nv:rows,exact:true,flip:true,stuff:NEWS,bind:home,occlusion:.5,shade:p=>.72+.55*n(p.x*13,p.y*21),blend:[[SCRATCH,p=>.9*smooth(.52,.66,n(p.x*19+7,p.y*17))]],at:(u,v,out)=>{spot(u,mix(.04,.96,v),.0026,0,out);const side=u*2-1;out.x+=side*(Math.abs(side)>.99?.006+.036*n(v*6.1+(side>0?3:0),7.7)**1.5:0);}});
 for(let i=0,all=Math.round(thick/.0140*s.detail);i<all;i++){const h=thick*(i+.5)/all,k=i%3-1,x0=k*.062-.027+.004*r(),x1=x0+.030+.022*r();if(r()<.12)continue;s.net({nu:1,nv:1,exact:true,flip:true,stuff:PRINT,bind:home,occlusion:.5,at:(u,v,out)=>{const x=mix(x0,x1,u),at=y+h+(v-.5)*.0042+x*.05;out.set(x,at,front(x,at)+.0045);}});}
}
/** A small flat hole that looks to the front. */
const hole=(s:Sculpt,at:Vec,r:number,bind:string)=>s.net({nu:5,nv:1,exact:true,closed:true,flip:true,stuff:HOLE,bind,occlusion:0,at:(u,v,p)=>{const a=u*Math.PI*2+at[0]*50,k=v>.5?0:r*(.75+.5*noise(u*5,at[0]*90));p.set(at[0]+Math.cos(a)*k,at[1]+Math.sin(a)*k*.8,at[2]);}});

/** What tells poured stone from everything else: the line where two boards of the mould met, with the skin of cement that ran
 * into it, and the plugged holes of the ties that held them. */
const seam=(s:Sculpt,bone:string,front:Front,face:0|4,h:number,x0:number,x1:number,seed:number)=>{const d=face?-1:1,nu=share(s)(Math.max(2,Math.abs(x1-x0)/.05),1);
 for(const lip of [0,1])s.net({nu,nv:1,exact:true,flip:true,stuff:lip?PALE:FISSURE,bind:bone,occlusion:.4,at:(u,v,p)=>{const x=mix(x0,x1,u),y=h+.0035*(noise(x*23,seed)-.5)+(lip?.0024:0)+(v-.5)*(lip?.0022:.0030)*(.4+1.2*noise(x*47,seed+3));p.set(x,y,front(x,y,face)+d*(lip?.0022:.0010));}});};
const tie=(s:Sculpt,bone:string,front:Front,face:0|4,x:number,h:number)=>{const d=face?-1:1;s.net({nu:s.detail<1?6:9,nv:2,exact:true,closed:true,stuff:TIE,bind:bone,occlusion:.3,blend:[[MORTARED,(_p,_u,v)=>v>.4?.8:0]],at:(u,v,p)=>{const a=u*Math.PI*2,k=v<.25?.0145*(.92+.16*noise(u*7+x*31,h*9)):v<.75?.0095:0;p.set(x+d*Math.sin(a)*k,h+Math.cos(a)*k*.96-(v>.25?.0012:0),0);p.z=front(p.x,p.y,face)+d*.0016;}});};

/** The six storeys from the ground up. `turned` is the second house: another corner is gone, bath and stairs have changed places. */
export function house(s:Sculpt,levels:readonly {bone:string;y:number;thick:number}[],turned:boolean,plaster:(bone:string,home:string,front:Front,y:number,thick:number,k:number)=>void){
 const m=turned?-1:1,order=turned?[0,2,1,3,4,5]:[0,1,2,3,4,5],small=s.detail<1,mirror=(c:readonly (readonly [number,number])[])=>turned?[c[3],c[2],c[1],c[0]]:c,other=(i:number)=>turned?[0,7,6,5,4,3,2,1][i]:i,faces=(list:readonly number[])=>list.map(other),bites=(list:readonly (readonly [number,number,number,number,number])[])=>list.map(([f,t,...rest])=>[other(f),turned?1-t:t,...rest] as const);
 levels.forEach(({bone,y,thick:T},k)=>{const what=order[k],base={bone,y,thick:T,seed:k+(turned?11:1)};let front:Front;
  // Water stands on the joints and creeps down from them: the same grey, darker, and with a dull gloss under a lamp.
  const damp:Layer=[DAMP,p=>.85*smooth(.50,.66,noise(p.x*7.3+k*3.1,p.z*7.3,k*1.7)+.30*(p.y-y)/T-.10)];
  const on=(x:number,h:number,off:number):Vec=>[x,y+h,front(x,y+h)+off],pits=(count:number,seed:number)=>{const r=dice(seed);for(let i=0;i<Math.round(count*s.detail);i++){const x=(r()<.5?-1:1)*(.14+r()*.17);hole(s,on(x,.02+r()*(T-.04),.0012),.0022+.0030*r()**2,bone);}};
  if(what===0){
   // Foundation: poured against rough boards into the ground, soil still on it, two bars that somebody bent back.
   front=storey(s,{...base,cuts:mirror([[.075,.05],[.05,.08],[.10,.065],[.055,.045]]),torn:faces([1,2,6,5]),stuff:CONCRETE,bites:bites([[0,.12,.045,.026,1],[0,.84,.055,.034,0],[4,.3,.07,.045,1],[4,.72,.04,.03,0]]),blend:[damp,[RUNOFF,p=>turned?0:.75*smooth(.30,.36,-p.x)*smooth(y+.145,y+.10,p.y)*smooth(.35,.6,noise(p.z*26,p.x*20,4))],[SOIL,p=>.9*smooth(y+T*.62,y+.01,p.y+.09*(noise(p.x*9,p.z*9,3)-.5))]],foot:.010,bands:[{to:.060,out:-.002},{to:.128,out:.006},{to:T,out:-.004}],below:SOIL,dust:.9});
   gravel(s,bone,19,5,(r,at,out)=>{const end=r()<.5?-1:1,z=(r()-.5)*.22;if(r()<.5){at.set(end*(W-.012),y+.03+r()*.15,z);out.set(end,.1,z*2);}else{const x=end*(.14+r()*.16);at.set(x,y+.015+r()**1.5*.12,front(x,y+.06)-.001);out.set(x*.4,-.1,1);}});pits(9,4);
   for(const h of [.060,.128]){seam(s,bone,front,0,y+h,-.29,-.115,k+h*90);seam(s,bone,front,0,y+h,.115,.29,k+h*70);seam(s,bone,front,4,y+h,.27,-.26,k+h*50);}
   for(const x of [-.225,.205])tie(s,bone,front,0,x,y+.096+x*.02);for(const x of [-.21,.015,.23])tie(s,bone,front,4,x,y+.094);
   if(!turned){const bar=(points:readonly Vec[])=>s.limb(points,[.0072,.0068,.0070,.0066],{around:small?4:6,steps:small?6:10,stuff:RUST,bind:bone,shade:p=>.75+.5*noise(p.x*60,p.y*60,p.z*60)});
    bar([[-.30,y+.135,.085],[-.352,y+.139,.092],[-.386,y+.125,.090],[-.392,y+.072,.080],[-.370,y+.030,.082]]);bar([[-.29,y+.130,-.075],[-.356,y+.128,-.078],[-.392,y+.150,-.070],[-.396,y+.196,-.052],[-.378,y+.222,-.030]]);}
  }else if(what===1){
   // Washroom: one course of tiles is left on the front and round the ends, with the bed of those that fell. The glaze is dull with lime: polished, four of them would light up like windows in a torch.
   front=storey(s,{...base,cuts:mirror([[.045,.06],[.07,.05],[.05,.05],[.065,.055]]),torn:faces([3,7]),stuff:CONCRETE,bites:bites([[0,.80,.04,.024,0],[4,.6,.07,.040,0],[4,.25,.04,.03,1]]),blend:[damp],bands:[{to:.042,out:.003,rows:1},{to:.100,out:.000,stuff:BED,rows:1},{to:T,out:.003,rows:1}]});
   const tile=(x:number,h:number,z:number,turn:number,seed:number)=>{const w=.0505,lean=(noise(seed*3.7,1)-.5)*.24,nod=(noise(seed*2.3,4)-.5)*.24,c=Math.cos(turn),d=Math.sin(turn),dirt=.45+.75*noise(seed*5.1,2),spot=(a:number,b:number,k:number,p:THREE.Vector3)=>{const f=a*w*(k?.90:1),g=b*w*(k?.90:1),out=(k?.0075:-.003)+f*lean+g*nod;p.set(x+f*c+out*d,y+h+g,z-f*d+out*c);},glaze:Skin={stuff:GLAZE,bind:bone,shade:()=>dirt};
    // Each has one flat face, set a little askew: a lamp flashes in one of them and leaves its neighbours dark.
    s.net({nu:1,nv:1,exact:true,flip:true,...glaze,at:(u,v,p)=>spot(u-.5,v-.5,1,p)});s.net({nu:4,nv:1,exact:true,closed:true,flip:true,...glaze,at:(u,v,p)=>{const i=Math.round(u*4)%4;spot([-.5,.5,.5,-.5][i],[-.5,-.5,.5,.5][i],v>.5?1:0,p);}});};
   let i=0;for(const x of [-.296,-.2445,-.193,-.1415,.1415,.193,.2445,.296]){i++;if(i===3||i===6)continue;tile(x,.071,front(x,y+.071)-.0005,0,i);}
   for(const e of [1,-1])for(const z of [-.103,-.0515,0,.0515,.103]){i++;if(i===11||i===17)continue;tile(e*(W-.004+(noise(e*W*2.1+base.seed*7.7,3.3,z*2.1+base.seed*3.1)-.5)*.026),.071,z,e*Math.PI/2,i);}
   gravel(s,bone,6,15,(r,at,out)=>{const x=(r()<.5?-1:1)*(.14+r()*.16);at.set(x,y+.012+r()*.02,front(x,y+.02));out.set(x*.3,-.2,1);});
  }else if(what===2){
   // A step of the stairs: hollowed by feet, its brass edge torn off; the groove with the screw holes is still there.
   front=storey(s,{...base,cuts:mirror([[.06,.045],[.05,.06],[.055,.05],[.05,.07]]),torn:faces([1,3,6]),stuff:CONCRETE,bites:bites([[0,.17,.05,.040,0],[4,.35,.09,.045,1]]),blend:[damp,[SUSU,p=>p.z>.1?.55*smooth(y+.06,y,p.y):0]],foot:-.004,bands:[{to:T-.046,out:.001},{to:T-.040,out:.017,rows:1},{to:T-.010,out:.013,stuff:BED,rows:1},{to:T,out:.017,rows:1}],sag:(x,z)=>.014*smooth(.24,.02,Math.abs(x+.03*m))*smooth(-.15,.12,z)});
   for(const x of [-.285,-.205,.135,.215,.30])hole(s,on(x,T-.025,.0015),.0052,bone);pits(5,9);seam(s,bone,front,4,y+.058,.29,-.29,k*3.3);for(const x of [-.17,.12])tie(s,bone,front,4,x,y+.086);tie(s,bone,front,0,-.24*m,y+.060);
   // Where the concrete spalled off below, the bar it was meant to protect has rusted through.
   s.limb([[m*-.300,y+.016,.138],[m*-.235,y+.019,.144],[m*-.165,y+.015,.137]],[.0062],{around:small?4:6,steps:small?3:6,stuff:RUST,bind:bone,shade:p=>.6+.7*noise(p.x*70,p.y*60,p.z*60)});
   s.strip([on(.225*m,T-.022,.004),on(.262*m,T-.024,.006),on(.300*m,T-.036,.020),on(.322*m,T-.068,.026),on(.310*m,T-.096,.014)],.028,{across:[-.2*m,1,.2],thick:.0022,steps:small?4:7,ragged:.25,curl:.10,stuff:BRASS,bind:bone});
  }else if(what===3){
   // A room: floor boards, and on them the edge of a straw mat with its cloth border, one end frayed.
   const mat=(face:number)=>face===0||face===4?BORDER:STRAW;
   front=storey(s,{...base,cuts:mirror([[.035,.03],[.05,.035],[.03,.045],[.04,.03]]),stuff:STRAW,bites:bites([[0,.14,.03,.020,0],[4,.78,.06,.035,1]]),fresh:BOARDS,foot:-.007,bands:[{to:.030,out:-.003,stuff:BOARDS,rows:1},{to:.036,out:.010,rows:1},{to:.056,out:.015,rows:1},{to:T,out:.012,stuff:mat,rows:1}],dust:.5});
   const r=dice(8+k),ends=s.many(18);for(let i=0;i<ends;i++){const e=i%3?m:-m,z=(r()-.5)*.24,h=.036+r()*.042,far=.012+r()*.030;s.strand([[e*(W-.012),y+h,z],[e*(W+far*.5),y+h+.002,z+(r()-.5)*.010],[e*(W+far),y+h-far*.55*r(),z+(r()-.5)*.03]],.0018,.0007,{steps:2,flat:.8,stuff:STRAW,bind:bone});}
  }else if(what===4){
   // A wall of loam over split bamboo. One end is the door post on which somebody was measured, year after year.
   const post=-m;front=storey(s,{...base,cuts:mirror([[.06,.05],[.045,.07],[.055,.04],[.012,.012]]),torn:faces([1,2,3]),stuff:LOAM,bites:bites([[0,.80,.075,.040,1],[0,.30,.035,.022,0],[4,.42,.10,.055,0],[4,.80,.05,.035,1]]),blend:[[STRAW,p=>.45*smooth(.70,.84,noise(p.x*34,p.y*34,p.z*34))]],fresh:EARTH,bands:[{to:.085,out:.004},{to:.165,out:-.003},{to:T,out:.002}]});
   for(const [z,h,l] of [[-.09,.060,.034],[-.01,.128,.046],[.065,.190,.026],[.03,.055,.018]] as const)s.limb([[m*(W-.07),y+h,z],[m*(W+l*.4),y+h+.002,z],[m*(W+l),y+h-.003,z+.004]],[.0085,.0080,.0070],{around:small?4:6,steps:2,flat:.55,stuff:BAMBOO,bind:bone});
   for(const [a,b,c] of [[.165,.268,.205],[.170,.262,.232]] as const)s.limb([[m*a,y+c,D-.020],[m*(a+b)/2,y+c+.002,D-.016],[m*b,y+c-.001,D-.021]],[.0062],{around:small?4:5,steps:1,flat:.6,stuff:BAMBOO,bind:bone});
   s.limb([[m*.214,y+.175,D-.030],[m*.217,y+T-.004,D-.027]],[.0066],{around:small?4:5,steps:1,flat:.6,stuff:BAMBOO,bind:bone});
   const half=.0525,x=post*(W-.047),z=D-.043;
   s.slab([x,y+T/2,z],[half*2,T+.006,half*2],{bevel:.005,turn:[.006,.02*m,-.008*m],stuff:TIMBER,bind:bone,shade:p=>1-.25*smooth(.6,.8,noise(p.x*30,p.y*8,p.z*30)),blend:[{...SHIRAKI,grain:.46},p=>.4*noise(p.x*60,p.y*3,p.z*60)]});
   // Seven lines, closer together the older the child became. They run round the arris, as a ruler laid on a head draws them.
   [.022,.066,.104,.136,.162,.183,.197].forEach((h,i)=>{const tilt=(noise(i*3.3,5)-.5)*.10,long=.034+.012*noise(i*2.1,8),w=.0017,side=post*(W-.047+half+.0012),face=z+half+.0014,t=(d:number)=>y+h+d*tilt;
    const mark=(flip:boolean,at:(u:number,v:number,p:THREE.Vector3)=>void)=>s.net({nu:1,nv:1,exact:true,flip,stuff:{...TSUME,rough:.6},bind:bone,occlusion:0,at});
    mark(turned,(u,v,p)=>{p.set(side,t(u*long)+(v-.5)*w,z+half-.004-u*long);});mark(!turned,(u,v,p)=>{p.set(side-post*(.004+u*.022),t(-u*.022)+(v-.5)*w,face);});});
  }else{
   // The roof: tarred felt turned down over the edge and torn, pebbles in the tar, and a corner that is simply not there.
   const under=[1].map(other);front=storey(s,{...base,cuts:mirror([[.20,.13],[.06,.05],[.05,.06],[.06,.05]]),torn:faces([1,5]),stuff:CONCRETE,bites:bites([[0,.25,.05,.030,0],[4,.7,.05,.03,0]]),foot:.003,bands:[{to:.062,out:-.001},{to:T,out:.001,stuff:face=>under.includes(face)?CONCRETE:TAR}],dust:.22,above:TAR});
   const felt=(fz:number,x0:number,x1:number,seed:number)=>{const nu=share(s)(Math.max(2,(x1-x0)/.045),1);s.net({nu,nv:2,exact:true,flip:fz<0,stuff:TAR,bind:bone,shade:p=>.8+.5*noise(p.x*40,p.y*12,seed),at:(u,v,p)=>{const a=mix(x0,x1,u),i=Math.round(u*nu),torn=.050+.045*noise(i*1.3+seed,3)+(i%4===2?.016:0),z=fz>0?front(a,y+.09):-D-.004;p.set(a,y+T-.009-v*torn,z+fz*(.0045+.007*v*noise(i*2.7,seed)));}});};
   felt(1,m>0?-.31:.125,m>0?-.125:.31,4);felt(-1,-.31,.31,9);
   gravel(s,bone,24,21,(r,at,out)=>{const a=r()*Math.PI*2,x=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.5*(W-.022),z=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.5*(D-.020);at.set(x,y+T+.001,z);if(x*m>.15&&z>.02)at.set(m*(.10-r()*.3),y+T+.001,-.05+.1*r());out.set(0,1,0);},[.006,.013]);
   gravel(s,bone,14,33,(r,at,out)=>{const t=.10+.8*r();at.set(m*(W-.20*(1-t)-.016),y+.012+r()*(T-.05),D-.13*t-.012);out.set(.55*m,.1,.83);},[.005,.013]);
  }
  plaster('dash'+(k+1),bone,front,y,T,k);
 });
}

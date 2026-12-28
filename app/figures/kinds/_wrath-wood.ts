import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Skin,type Stuff,type Vec} from '../sculpt.ts';
import {HAI,HOLE} from '../palette.ts';

/** What fire leaves of a joined guardian: char in cells a finger wide, here and there glazed; ash on whatever faces the
 * ceiling; burnt gesso; and inside the joints a heat that is not quite out. */
export const CHAR:Stuff={color:'#28231f',rough:.84,grain:1,mottle:.4},GLAZED:Stuff={color:'#1f1b19',rough:.46,grain:1,mottle:.2},ASH:Stuff={color:'#8e8880',rough:.97,grain:.7,mottle:.3},
 GESSO:Stuff={color:'#d2c8b4',rough:.55,grain:.7,mottle:.25},BURNT:Stuff={...HAI,mottle:.3},HEART:Stuff={color:'#0a0605',rough:1,ember:.7};
const N=new THREE.Vector3(),M=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),D=new THREE.Vector3();
/** Cells of burnt timber on a plane: 0 in the middle of a cell, 1 on the crack between two. */
export function cell(x:number,y:number,size:number,seed=1){
 const px=x/size,py=y/size,i=Math.floor(px),j=Math.floor(py);let one=9,two=9;
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const r=dice((i+a)*73+(j+b)*151+seed*977),d=Math.hypot(i+a+.15+.7*r()-px,j+b+.15+.7*r()-py);if(d<one){two=one;one=d;}else if(d<two)two=d;}
 return 1-smooth(.02,.34,two-one);
}
export type Facets={nu:number;nv:number;at:(i:number,j:number,out:THREE.Vector3)=>void;bind:string;seed:number;/** Something else than char. */stuff?:Stuff;
 /** Squares that are not there. */skip?:(i:number,j:number)=>boolean;
 /** Depth inside the joint by corner: 0 is the outer face, 1 the bottom of the cut. */deep?:(i:number,j:number)=>number;
 /** How much ash lies on it, and a white of its own. */ash?:number;white?:(p:THREE.Vector3,n:THREE.Vector3)=>number;shade?:(p:THREE.Vector3)=>number};
/** A surface that was cut with a chisel: every square is one stroke, flat, with a hard edge to its neighbours. A smooth net
 * would turn the same points into rubber. Columns run towards the figure's left as seen from outside, rows downward. */
export function facets(s:Sculpt,o:Facets){
 const w=o.nu+1,grid=new Float32Array(w*(o.nv+1)*3),r=dice(o.seed);for(let j=0;j<=o.nv;j++)for(let i=0;i<=o.nu;i++){o.at(i,j,A);grid.set([A.x,A.y,A.z],(j*w+i)*3);}
 const get=(i:number,j:number,out:THREE.Vector3)=>out.fromArray(grid,(j*w+i)*3);
 for(let j=0;j<o.nv;j++)for(let i=0;i<o.nu;i++){
  const one=r(),two=r();if(o.skip?.(i,j))continue;get(i,j,A);get(i+1,j,B);get(i,j+1,C);get(i+1,j+1,D);N.copy(B).sub(C);M.copy(D).sub(A).cross(N);if(M.lengthSq()<1e-13)continue;N.copy(M).normalize();
  const deep=o.deep,inner=deep?Math.max(deep(i,j),deep(i+1,j),deep(i,j+1),deep(i+1,j+1)):0,up=N.y,glazed=!inner&&one>.86,key=.78+.44*two,n=N.clone();
  const down=(u:number,v:number)=>deep?deep(i+(u>.5?1:0),j+(v>.5?1:0)):0;
  const over:Layer[]=[[ASH,p=>inner?0:(o.ash??.5)*smooth(.10,.80,up+.35*(noise(p.x*31,p.y*17,p.z*31)-.5))*smooth(.28,.62,noise(p.x*13+3,p.y*11,p.z*13))]];
  if(o.white)over.push([BURNT,p=>o.white!(p,n)]);if(deep)over.push([HOLE,(_p,u,v)=>smooth(.15,.85,down(u,v))]);
  s.net({nu:1,nv:1,exact:true,stuff:o.stuff??(glazed?GLAZED:CHAR),bind:o.bind,blend:over,shade:p=>key*(o.shade?.(p)??1),at:(u,v,out)=>{get(i+(u>.5?1:0),j+(v>.5?1:0),out);}});
 }
}
/** A height with its half width, half depth and the middle of the section. */
export type Level=readonly [y:number,rx:number,rz:number,x?:number,z?:number];
export type Block={levels:readonly Level[];/** Bearings of the two joints, 0 in front, a quarter turn to the figure's left. */from:number;to:number;nu:number;nv:number;bind:string;seed:number;
 /** How boxy the section is: 1 round. */square?:number;/** Pushes the surface out along its normal. */relief?:(x:number,y:number,z:number,front:number)=>number;
 /** Uneven edges: chips in metres. */chip?:number;/** Depth of the cut faces; 0 leaves that edge without one. */wall?:number;/** Whether the upper and the lower end show a cut. */cuts?:readonly [boolean,boolean];
 /** Bends the block with everything around it, so that neighbours still meet. */warp?:(p:THREE.Vector3)=>void;/** Squares per side near the front, more than behind. */lean?:number;
 ash?:number;white?:Facets['white'];shade?:Facets['shade'];skip?:Facets['skip']};
/** One of the hollow blocks such a figure is joined from: an outer face, and at every joint the thickness it was cut to,
 * running into the dark. Nothing closes it behind that, because there is nothing behind that. */
export function block(s:Sculpt,o:Block){
 const k=Math.sqrt(s.detail),nu=Math.max(3,Math.round(o.nu*k)),nv=Math.max(2,Math.round(o.nv*k)),round=o.to-o.from>6.2,wall=o.wall??.07,cuts=o.cuts??[true,true],r=dice(o.seed),L=o.levels,run=[0];
 for(let i=1;i<L.length;i++)run.push(run[i-1]+Math.hypot(L[i][0]-L[i-1][0],(L[i][1]-L[i-1][1]),.5*(L[i][2]-L[i-1][2])));
 const side=round?0:1,top=cuts[0]?1:0,low=cuts[1]?1:0,W=nu+2*side,H=nv+top+low,jit=Float32Array.from({length:(W+1)*(H+1)*3},()=>r()-.5),mid=(o.from+o.to)/2,half=.002;
 const level=(t:number)=>{const at=t*run[run.length-1];let i=0;while(i<L.length-2&&at>run[i+1])i++;const q=Math.max(0,Math.min(1,(at-run[i])/(run[i+1]-run[i]||1)));return (c:0|1|2|3|4)=>mix(L[i][c]??0,L[i+1][c]??0,q);};
 const n=new THREE.Vector3(),sq=1/(o.square??1);
 facets(s,{nu:W,nv:H,bind:o.bind,seed:o.seed+7,ash:o.ash,white:o.white,shade:o.shade,deep:(i,j)=>i<side||i>nu+side||j<top||j>nv+top?1:0,skip:(i,j)=>(i<side||i>=nu+side)&&(j<top||j>=nv+top)||!!o.skip?.(i-side,j-top),at:(I,J,out)=>{
  const i=Math.max(0,Math.min(nu,I-side)),j=Math.max(0,Math.min(nv,J-top)),id=((j+top)*(W+1)+(round?i%nu:i+side))*3,edgeU=!round&&(i===0||i===nu),edgeV=j===0||j===nv;
  const t=Math.max(0,Math.min(1,(j+(edgeV?0:jit[id]*.62))/nv)),q0=(i+(edgeU?0:jit[id+1]*.62))/nu,q=o.lean?q0<.5?.5*(q0*2)**o.lean:1-.5*(2-2*q0)**o.lean:q0,a=o.from+(o.to-o.from)*(round?q0:q),l=level(t),si=Math.sin(a),co=Math.cos(a),rx=l(1),rz=l(2);
  const sx=Math.sign(si)*Math.abs(si)**sq,cz=Math.sign(co)*Math.abs(co)**sq;out.set(l(3)+sx*rx,l(0),l(4)+cz*rz);n.set(sx/rx,0,cz/rz).normalize();
  const chip=(edgeU||edgeV&&cuts[j?1:0]?(o.chip??.010)*Math.max(0,.35+jit[id+2]*1.3):0);out.addScaledVector(n,(o.relief?.(out.x-l(3),out.y,out.z-l(4),co)??0)-chip+jit[id+2]*.006);
  // The joint faces lie exactly in the plane of the cut, however rough the outside is.
  if(edgeU){if(Math.abs(co)>.7)out.x=l(3);else out.z=l(4);}
  if(I!==i+side||J!==j+top)out.addScaledVector(n.set(out.x-l(3),0,out.z-l(4)).normalize(),-Math.min(wall,.8*Math.hypot(out.x-l(3),out.z-l(4))));
  if(!round){out.x+=Math.sin(mid)*half;out.z+=Math.cos(mid)*half;}o.warp?.(out);
 }});
}
/** The dark core that is seen through an open joint. Only the bottom of the cut is warm, and not everywhere. */
export function core(s:Sculpt,levels:readonly Level[],bind:string,o:{thin?:number;around?:number;seed?:number;heat?:number;warp?:(p:THREE.Vector3)=>void}={}){
 const thin=o.thin??.06,seed=o.seed??1;s.loft(levels.map(l=>({at:[l[3]??0,l[0],l[4]??0] as Vec,rx:Math.max(.01,l[1]-thin),rz:Math.max(.01,l[2]-thin)})),{around:o.around??14,steps:levels.length*2,level:true,ends:[true,true],stuff:HOLE,occlusion:0,bind,push:p=>o.warp?.(p),
  blend:[HEART,p=>(o.heat??1)*smooth(.46,.70,noise(p.x*11+seed,p.y*8,p.z*11))]});
}
/** Skin helper: burnt gesso that has flaked down to the char along its edges. */
export const flaked=(keep:(p:THREE.Vector3,u:number,v:number)=>number,bind:Skin['bind'],white:Stuff=BURNT,bare=CHAR):Pick<Skin,'stuff'|'bind'|'blend'>=>({stuff:white,bind,blend:[bare,(p,u,v)=>1-keep(p,u,v)]});

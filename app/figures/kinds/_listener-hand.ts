import * as THREE from 'three';
import {mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,HADA,HADA_K,TSUME} from '../palette.ts';

/** A soft ridge or dent: 1 in the middle, gone at twice its width. */
export const bell=(x:number)=>Math.exp(-x*x);
/** Phones get coarser nets than the shared rule gives them: most of this body is one dense cloth. */
export const lean=(s:Sculpt,n:number)=>Math.round(n*(s.detail<1?.88:1));
/** Bones of one hand: first and second pair of fingers bend apart from each other, so that a cupped hand can fan open. */
export const handBones=(k:string)=>({near:'near'+k,nearTips:'nearTips'+k,far:'far'+k,farTips:'farTips'+k,thumb:'thumb'+k});
const TAU=Math.PI*2;
/** Index to little finger: place across the palm (towards the thumb), height of the knuckle, lengths of the three links and
 * the bearing of each from the palm. No two bend alike: it has held them there for years. */
const FINGERS=[
 {a:.0315,b:.086,links:[.078,.052,.040],bend:[.58,1.20,1.62],lean:-.100,wide:.0104},
 {a:.0105,b:.093,links:[.086,.060,.043],bend:[.50,1.12,1.60],lean:-.030,wide:.0108},
 {a:-.0105,b:.089,links:[.080,.056,.042],bend:[.55,1.22,1.74],lean:.055,wide:.0103},
 {a:-.0300,b:.079,links:[.064,.042,.036],bend:[.46,1.02,1.50],lean:.165,wide:.0091},
] as const;
/** A hand cupped behind an ear: palm to the front, fingers arching over the ear, thumb below it. Everything is measured
 * from the wrist: `a` towards the thumb, `b` along the hand, `c` out of the palm. */
export function cuppedHand(s:Sculpt,k:'L'|'R',wrist:Vec,turn:Vec){
 const d=k==='L'?1:-1,q=new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0],turn[1]*d,turn[2]*d)),v=new THREE.Vector3(),b=handBones(k),parent='hand'+k;
 const at=(a:number,along:number,c:number):Vec=>{v.set(-d*a,along,c).applyQuaternion(q);return [v.x+wrist[0],v.y+wrist[1],v.z+wrist[2]];};
 s.bone(b.near,parent,at(.020,.088,0));s.bone(b.far,parent,at(-.020,.083,0));
 const paths=FINGERS.map(f=>{const p:Vec[]=[[f.a,f.b,0]];f.links.forEach((l,i)=>{const [a,along,c]=p[i];p.push([a+f.lean*l,along+Math.cos(f.bend[i])*l,c+Math.sin(f.bend[i])*l]);});return p;});
 const joint=(i:number,n:number)=>at(...paths[i][n] as [number,number,number]);
 s.bone(b.nearTips,b.near,joint(1,1));s.bone(b.farTips,b.far,joint(2,1));s.bone(b.thumb,parent,at(.030,.018,.010));
 const grime:Stuff={...HADA_K,color:'#3f3831',rough:.7},soiled=(from:number)=>[grime,(p:THREE.Vector3,_u:number,t:number)=>.75*smooth(from,1,t)*(.6+.6*noise(p.x*60,p.y*60,p.z*60))] as const;
 // Palm: heel and ball of the thumb on its inside, on its back four tendons that fan out to the knuckles, webs between the fingers.
 const rows=[[-.026,.0125,.0100],[.000,.0205,.0160],[.030,.0365,.0182],[.060,.0425,.0158],[.082,.0425,.0118],[.101,.0395,.0040]],back=q.clone().invert(),mine=(p:THREE.Vector3)=>v.set(p.x-wrist[0],p.y-wrist[1],p.z-wrist[2]).applyQuaternion(back);
 s.net({nu:lean(s,20),nv:lean(s,8),closed:true,flip:d<0,ends:[false,true],stuff:HADA,bind:p=>{const t=smooth(.066,.100,mine(p).y),near=smooth(-.012,.012,-d*v.x),root=smooth(-.030,.012,v.y);return [['fore'+k,1-root],[parent,root*(1-t)],[b.near,t*near],[b.far,t*(1-near)]];},
  shade:(_p,u,t)=>{const c=Math.cos(u*TAU);return c>0?1-.24*bell((t-.55+.12*Math.sin(u*TAU))/.05)-.18*bell((t-.74)/.05):1;},blend:[DORO_DRY,p=>.35*smooth(.5,.8,noise(p.x*70,p.y*70,p.z*70))],
  at:(u,t,out)=>{const r=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(r)),f=smooth(0,1,r-i)*.5+(r-i)*.5,[along,wide,deep]=rows[i].map((x,n)=>mix(x,rows[i+1][n],f)),x=u*TAU,si=Math.sin(x),co=Math.cos(x),a=Math.sign(si)*Math.abs(si)**.8*wide+.002*t;let c=Math.sign(co)*Math.abs(co)**.85*deep;
   if(co>0)c+=.0085*bell((a-.024)/.019)*bell((along-.030)/.030)+.0045*bell((a+.024)/.018)*bell((along-.030)/.036)-.004*bell(a/.016)*bell((along-.055)/.025);
   else for(const g of FINGERS)c-=.0040*bell((a-g.a*mix(.35,1,smooth(0,.09,along)))/.0050)*smooth(-.01,.03,along)+.0045*bell((a-g.a)/.008)*bell((along-g.b)/.009);
   out.set(...at(a,along+smooth(.8,1,t)*(.005*Math.cos((a-.0105)/.0205*TAU)-.10*Math.max(0,-.018-a)),c));}});
 FINGERS.forEach((f,i)=>{
  const p=paths[i],w=f.wide,on=(n:number,t:number,lift=0):Vec=>{const m=p[n].map((x,j)=>mix(x,p[n+1][j],t)),bend=f.bend[n];return at(m[0],m[1]+Math.sin(bend)*lift,m[2]-Math.cos(bend)*lift);},[one,two]=i<2?[b.near,b.nearTips]:[b.far,b.farTips],whole=f.links[0]+f.links[1]+f.links[2]+.030;
  const bind:Bind=(_p,_u,t)=>{const x=t*whole-.030,k1=smooth(-.012,.012,x),k2=smooth(-.012,.012,x-f.links[0]);return [[parent,1-k1],[one,k1*(1-k2)],[two,k2]];};
  // Knuckles are thicker than what lies between them; without that a finger is a sausage.
  s.loft([{at:at(f.a*.9,f.b-.030,-.0030),rx:w*.70,rz:w*.62},{at:on(0,.10,.001),rx:w*1.06,rz:w*1.02},{at:on(0,.52),rx:w*.91,rz:w*.86},{at:on(0,.97,.0022),rx:w*1.07,rz:w*1.03},{at:on(1,.5),rx:w*.88,rz:w*.80},{at:on(1,.98,.0012),rx:w*.96,rz:w*.86},{at:on(2,.5),rx:w*.86,rz:w*.74},{at:on(2,.86),rx:w*.72,rz:w*.58},{at:on(2,1),rx:w*.34,rz:w*.28}],{around:lean(s,7),steps:lean(s,8),ends:[false,true],stuff:HADA,bind,blend:soiled(.55),shade:(_p,_u,t)=>1-.25*bell((t*whole-.030-f.links[0])/.006)});
  s.limb([on(2,.55,w*.60),on(2,1.02,w*.42)],[w*.64,w*.46],{around:4,steps:1,flat:.36,stuff:TSUME,bind:two});
 });
 s.limb([at(.014,.018,.002),at(.032,.016,.018),at(.039,.004,.052),at(.041,.000,.066),at(.040,-.010,.090),at(.038,-.013,.104)],[.0120,.0136,.0104,.0116,.0094,.0040],{around:lean(s,7),steps:lean(s,8),ends:[false,true],stuff:HADA,blend:soiled(.6),bind:(_p,_u,t)=>{const x=smooth(.12,.36,t);return [[parent,1-x],[b.thumb,x]];}});
 s.limb([at(.0465,-.003,.084),at(.0445,-.012,.108)],[.0068,.0045],{around:4,steps:1,flat:.4,stuff:TSUME,bind:b.thumb});
}

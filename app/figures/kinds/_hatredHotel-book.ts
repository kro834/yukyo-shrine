import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {mound} from '../relief.ts';
import {part} from './_hatredHotel-head.ts';

/** The guest book, modelled lying open and flat: its gutter at BOOK, lines written so that whoever stands before him can read them. */
export const BOOK:Vec=[0,1.195,.280];
const HALF=.160,TALL=.240,LINES=13,STEP=.0158,FIRST=-.0985;
const LEATHER:Stuff={color:'#2a1a12',rough:.52,grain:.4},WORN:Stuff={color:'#5a4030',rough:.78,grain:.3},PAGE:Stuff={color:'#cfc6b0',rough:.92,mottle:.16},EDGE:Stuff={color:'#98907a',rough:.95,mottle:.4},RULE:Stuff={color:'#9c8f79',rough:.95},INKS:readonly Stuff[]=[{color:'#1d1917',rough:.8},{color:'#262a33',rough:.8},{color:'#3a2f28',rough:.85}],PEN:Stuff={color:'#15110f',rough:.22},NIB:Stuff={color:'#5e4a24',rough:.4,metal:.6};
/** Height of the open page over the cover board: it swells beside the gutter and falls to the fore-edge. */
const leaf=(x:number)=>.0040+.0118*smooth(0,.022,x)-.0052*smooth(.025,HALF,x);
export function bookBones(s:Sculpt){s.bone('book','chest',BOOK);s.bone('bookL','book',BOOK);s.bone('bookR','book',BOOK);s.bone('leaf','book',[BOOK[0],BOOK[1]+.005,BOOK[2]]);}
export function book(s:Sculpt){
 const [bx,by,bz]=BOOK,r=dice(41);
 s.loft([{at:[bx,by-.006,bz-TALL/2-.005],rx:.013,rz:.0048},{at:[bx,by-.007,bz],rx:.014,rz:.0055},{at:[bx,by-.006,bz+TALL/2+.005],rx:.013,rz:.0048}],{around:8,steps:4,ends:[true,true],stuff:LEATHER,bind:'book',blend:[WORN,p=>.7*smooth(.09,.125,Math.abs(p.z-bz))]});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const bind='book'+k,X=(x:number)=>bx+d*x;
  // Cover board, its corners rubbed to the bare leather, then the block of leaves with a curved top.
  s.slab([X(HALF/2+.004),by-.0042,bz],[HALF+.004,.0052,TALL+.012],{bevel:.0018,stuff:LEATHER,bind,blend:[WORN,p=>.85*smooth(.105,.125,Math.abs(p.z-bz))*smooth(HALF-.030,HALF,Math.abs(p.x-bx))+.35*noise(p.x*60,p.z*40)]});
  const top=part(s,9,6),section=(i:number):[number,number]=>i<=top?[HALF*(i/top)**1.35*.985,leaf(HALF*(i/top)**1.35)]:i===top+1?[HALF-.001,-.0012]:[.002,-.0012];
  s.net({nu:top+3,nv:part(s,4),exact:true,closed:true,flip:d>0,ends:[true,true],stuff:PAGE,bind,at:(u,v,out)=>{const [x,y]=section(Math.round(u*(top+3))%(top+3));out.set(X(x),by+y+.0008*Math.sin(v*9+d)*smooth(.05,.16,x),bz+(v-.5)*TALL);},
   shade:p=>mix(.52,1,smooth(.0,.020,Math.abs(p.x-bx))),blend:[[EDGE,p=>Math.max(1-smooth(-.0005,.003,p.y-by),.9*smooth(.996,1,Math.abs(p.z-bz)/(TALL/2)))],[EDGE,p=>.45*smooth(.105,.150,Math.abs(p.x-bx))*smooth(.06,.118,Math.abs(p.z-bz))+.20*noise(p.x*30,p.z*30,2)]]});
  // Ruled lines, and what the guests wrote: every line but the very last. He holds it upside down to himself.
  const over=(x:number)=>by+leaf(x)+.0007,quad=(x0:number,x1:number,z:number,h:number,stuff:Stuff)=>s.net({nu:part(s,4),nv:1,exact:true,flip:d<0,stuff,bind,occlusion:.4,at:(u,v,out)=>{const x=mix(x0,x1,u);out.set(X(x),over(x)-.0003,z+(v-.5)*h);}});
  for(let i=0;i<=LINES;i++)quad(.014,HALF-.008,bz+FIRST+i*STEP-STEP*.5,.0009,RULE);
  for(let i=0;i<LINES;i++){
   if(d<0&&i===LINES-1)continue;
   // Reading direction: the reader's left is his left. Each guest has a hand of his own: size, slant, haste, ink.
   const base=bz+FIRST+i*STEP+.0032,size=mix(.0026,.0046,r()),slant=mix(-.3,.8,r()),pace=mix(.0030,.0046,r()),ink=INKS[Math.floor(r()*INKS.length)],words:[number,number][]=[];
   let at=.004+.004*r();words.push([at,at+.012+.004*r()]);at+=.024;const name=mix(.036,.056,r());words.push([at,at+name*.45],[at+name*.55,at+name]);at+=name+.010;while(at<.128){const w=mix(.010,.026,r());words.push([at,Math.min(.137,at+w)]);at+=w+.005;}
   for(const [a,b] of words){
    const n=Math.max(3,Math.round((b-a)/pace*(s.detail<1?1.1:2))),points=Array.from({length:n+1},(_,j)=>{const t=j/n,up=j%2?size*(.45+1.1*r()*r()):-size*.30*r();return [mix(a,b,t)+up*slant*.4,up] as const;});
    s.net({nu:1,nv:n,exact:true,flip:d<0,stuff:ink,bind,occlusion:.3,at:(u,v,out)=>{const j=Math.round(v*n),[px,pz]=points[j],w=.00055+.00035*Math.abs(Math.sin(j*2.3+i)),x=d>0?HALF-.010-px:.012+px;out.set(X(x),over(x),base-pz+(u-.5)*2*w);}});
   }
  }
 }
 // The pen lies in the fold, its nib towards the empty line.
 s.limb([[bx-.004,by+.0140,bz-.050],[bx-.004,by+.0150,bz+.030],[bx-.005,by+.0138,bz+.072]],[.0036,.0044,.0034],{around:8,steps:5,stuff:PEN,bind:'book'});
 s.limb([[bx-.005,by+.0138,bz+.071],[bx-.0056,by+.0122,bz+.088]],[.0024,.0005],{around:5,steps:2,stuff:NIB,bind:'book'});
 // One leaf that is loose at the fold: it lies still until the gale at the altar takes hold of it.
 s.net({nu:part(s,8),nv:part(s,5),exact:true,flip:true,stuff:PAGE,bind:'leaf',occlusion:.4,at:(u,v,out)=>{const x=u*(HALF-.004);out.set(bx+x,by+leaf(x)-.0010-.0012*u,bz+(v-.5)*(TALL-.006));}});
}

const SKIN:Stuff={color:'#b9ae9c',rough:.56,mottle:.25},BONE:Stuff={color:'#a3978a',rough:.58,mottle:.3},NAIL:Stuff={color:'#c2b4a2',rough:.30};
/** Where the wrist is while he carries the book, and the way his fingers point under its cover: for his left hand. */
export const WRIST:Vec=[.204,1.166,.262];
const AHEAD=new THREE.Vector3(-.88,.05,.47).normalize(),THUMB=new THREE.Vector3(.47,0,.88).normalize(),PALM=new THREE.Vector3().crossVectors(THUMB,AHEAD).normalize();
export const GRIP={ahead:AHEAD,thumb:THUMB,palm:PALM} as const;
/** Long, dry, careful hands. The palm lies under the cover, the fingers along it, the thumb over the edge on the page. */
export function hand(s:Sculpt,k:'L'|'R',d:number){
 const at=(a:number,b:number,c:number,out=new THREE.Vector3())=>{out.set(WRIST[0],WRIST[1],WRIST[2]).addScaledVector(AHEAD,a).addScaledVector(THUMB,b).addScaledVector(PALM,c);out.x*=d;return out;},V=(a:number,b:number,c:number):Vec=>at(a,b,c).toArray() as unknown as Vec,wrist='hand'+k;
 s.bone(wrist+'-fingers',wrist,V(.094,.002,.001));s.bone(wrist+'-tips',wrist+'-fingers',V(.141,.002,-.001));s.bone(wrist+'-thumb',wrist,V(.024,.026,.004));
 // Measures of the back of the hand along its length: half width, half thickness, shift towards the thumb.
 const rows:readonly (readonly [number,number,number,number])[]=[[-.034,.0255,.0190,0],[-.012,.0265,.0180,0],[.010,.0300,.0175,.001],[.032,.0365,.0170,.003],[.054,.0405,.0155,.002],[.074,.0415,.0138,0],[.090,.0410,.0118,-.001],[.102,.0385,.0080,-.002]];
 const knuckles=[[.0300,.094],[.0100,.099],[-.0098,.095],[-.0282,.086]] as const,nu=part(s,20,12);
 s.net({nu,nv:rows.length-1,exact:true,closed:true,flip:d>0,ends:[false,true],stuff:SKIN,bind:p=>{const a=(p.x*d-WRIST[0])*AHEAD.x+(p.y-WRIST[1])*AHEAD.y+(p.z-WRIST[2])*AHEAD.z,t=smooth(.078,.104,a),w=smooth(-.030,-.004,a);return [['fore'+k,1-w],[wrist,w*(1-t)],[wrist+'-fingers',w*t]];},
  at:(u,v,out)=>{const [a,w,h,m]=rows[Math.round(v*(rows.length-1))],b=u*Math.PI*2,si=Math.sin(b),co=Math.cos(b),x=Math.sign(si)*Math.abs(si)**.85*w+m;let y=Math.sign(co)*Math.abs(co)**.8*h;
   // Back of the hand (towards the floor here): tendons and knuckles. Inside: the ball of the thumb and a hollow.
   if(co<0)for(const [kx,ka] of knuckles)y-=.0024*mound(x,a,kx*mix(.55,1,smooth(.02,.09,a)),.056,.0042,.050)+.0040*mound(x,a,kx,ka-.004,.0088,.014);else y+=.0080*mound(x,a,.021,.030,.018,.034)-.0050*mound(x,a,-.004,.055,.020,.030);
   at(a,x,y,out);},shade:(_p,u)=>1-.10*Math.max(0,Math.cos(u*Math.PI*2)),blend:[BONE,(_p,u,v)=>.7*smooth(.7,1,v)*smooth(.1,-.5,Math.cos(u*Math.PI*2))]});
 const finger=(points:readonly Vec[],r:number,bind:Parameters<Sculpt['limb']>[2]['bind'],nail:readonly [Vec,Vec,number],on:string)=>{
  const [a,b,c,e]=points,m=(p:Vec,q:Vec,t:number):Vec=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
  s.limb([a,m(a,b,.55),b,m(b,c,.5),c,m(c,e,.6),e],[r*1.10,r*.94,r*1.08,r*.90,r*.96,r*.88,r*.46],{around:part(s,9,6),steps:part(s,12,8),stuff:SKIN,bind,blend:[BONE,p=>.6*Math.max(0,1-Math.min(...[b,c].map(q=>Math.hypot(p.x-q[0],p.y-q[1],p.z-q[2])))/(r*1.5))]});
  s.limb([nail[0],nail[1]],[nail[2],nail[2]*.62],{around:6,steps:2,flat:.42,stuff:NAIL,bind:on});
 };
 for(let i=0;i<4;i++){
  const [b,a]=knuckles[i],r=[.0083,.0087,.0083,.0071][i],l=[[.045,.027,.021],[.050,.031,.022],[.046,.029,.021],[.035,.022,.019]][i],fan=(1.5-i)*.06,c=-.001;let x=a-.006,y=b,z=c,up=[-.05,-.03,.0,.04][i];const points:Vec[]=[V(x,y,z)],bends=[.10+.03*i,.13+.05*i,.10];
  for(let j=0;j<3;j++){up+=j?bends[j]:0;x+=Math.cos(up)*l[j];z+=Math.sin(up)*l[j]*(j?1:.6);y+=fan*l[j];points.push(V(x,y,z));}
  const cut=a+l[0]*.92;finger(points,r,p=>{const q=(p.x*d-WRIST[0])*AHEAD.x+(p.y-WRIST[1])*AHEAD.y+(p.z-WRIST[2])*AHEAD.z,t=smooth(cut-.010,cut+.010,q);return [[wrist+'-fingers',1-t],[wrist+'-tips',t]];},[V(x-.012,y-fan*.012,z-r*.66),V(x-.001,y,z-r*.36),r*.66],wrist+'-tips');
 }
 finger([V(.014,.022,.004),V(.046,.049,.018),V(.076,.050,.037),V(.103,.040,.0440)],.0104,p=>{const b=(p.x*d-WRIST[0])*THUMB.x+(p.y-WRIST[1])*THUMB.y+(p.z-WRIST[2])*THUMB.z,t=smooth(.024,.040,b);return [[wrist,1-t],[wrist+'-thumb',t]];},[V(.090,.0445,.0500),V(.102,.0405,.0475),.0066],wrist+'-thumb');
}

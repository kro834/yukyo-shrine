import type * as THREE from 'three';
import {mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HOLE,MOMEN,SUSU} from '../palette.ts';

/** The stand itself, modelled where it rests in the walk: foot of the box at FOOT, brim of the tray at BRIM. */
export const FOOT=2.07,BRIM=2.42,WINDOW=2.21,PAPER_BACK=.055;
const HALF=.15,CUT=.032,THICK=.012,TOP=2.371,WIDE=.215;
/** Cypress gone brown, its unplaned underside, and the cherry bark it is sewn with. */
const HINOKI:Stuff={color:'#8c7656',rough:.86,grain:.47,mottle:.5},UNDER:Stuff={color:'#5a4b3a',rough:.92,grain:.47,mottle:.55},BARK:Stuff={color:'#32170f',rough:.42,grain:.3,mottle:.3};
/** Grease of all the hands that carried it. */
const HELD:Stuff={color:'#4b3a27',rough:.50,grain:.47,mottle:.3};
/** Perimeter of a square with cut corners, `k` points in all, first point in the middle of the front. Corners are always hit. */
function octagon(k:number,sides:number){
 const cut=k/4-sides;return (i:number,half:number,c:number):[number,number]=>{
  const j=((i%k)+k)%k,at=j+sides/2,quarter=Math.floor(at/(k/4)),r=at-quarter*(k/4),flat=half-c;
  const [x,z]=r<=sides?[mix(-flat,flat,r/sides),half]:[mix(flat,half,(r-sides)/cut),mix(half,flat,(r-sides)/cut)];
  return quarter%4===0?[x,z]:quarter%4===1?[z,-x]:quarter%4===2?[-x,-z]:[-z,x];};
}
/** The jewel: a round body whose shoulders rise into a point. `a` runs from the point, positive towards the board's right. */
const jewel=(a:number):[number,number]=>{const w=Math.atan2(Math.sin(a),Math.cos(a)),t=Math.max(0,1-Math.abs(w)/.80);return [.075*Math.sin(w)*(1-.10*t),-.017+.068*Math.cos(w)+.034*t*t];};
type Side={yaw:number;bow:number;seed:number};
const turn=(yaw:number,x:number,y:number,z:number,out:THREE.Vector3)=>out.set(x*Math.cos(yaw)+z*Math.sin(yaw),y,-x*Math.sin(yaw)+z*Math.cos(yaw));
/** Soot of the lamps it stood between: under the tray, along every edge, in the corners. */
const soot=(near:(p:THREE.Vector3)=>number):Layer=>[SUSU,p=>smooth(.25,.95,near(p)+.55*(noise(p.x*31+4,p.y*13,p.z*31)-.5))];
/** Years of drips and smoke: brown runs down the grain, broader towards the foot, never the same on two boards. */
const RUNS:Stuff={color:'#5f4b32',rough:.93,grain:.47,mottle:.4},OLD:Stuff={color:'#6b5a43',rough:.92,grain:.47,mottle:.5},
 /** Behind, where nobody wiped it, the wood is as dark as everything else that turns its back on you. */
 aged:Layer[]=[[OLD,p=>smooth(-.085,-.145,p.z)],[RUNS,p=>.60*smooth(.50,.72,.62*noise(p.x*27+1,p.y*3.1,p.z*27)+.38*noise(p.x*61,p.y*7,p.z*61+5)+.10*smooth(TOP,FOOT,p.y))]];
const held:Layer=[HELD,p=>.85*smooth(FOOT+.075,FOOT+.02,p.y+.03*(noise(p.x*40,p.y*30,p.z*40)-.5))*smooth(.085,.125,Math.abs(p.x))*smooth(-.03,.06,p.z)];

/** One board with its window: the net runs from the window's edge outward, so the cut is clean at any density, and through
 * the thickness of the wood to a back that returns no light. */
function windowBoard(s:Sculpt,{yaw,bow,seed}:Side,k:number){
 const w=HALF-CUT,low=FOOT-WINDOW,high=TOP-WINDOW,side=k/4,rows:[number,number][]=[[1,-THICK],[0,-THICK],[0,-.0022],[.03,0],[.45,0],[1,0]];
 const frame=(i:number):[number,number]=>{const j=(i+side/2)%k,q=Math.floor(j/side),t=j%side/side;return q===0?[mix(-w,w,t),high]:q===1?[w,mix(high,low,t)]:q===2?[mix(w,-w,t),low]:[-w,mix(low,high,t)];};
 s.net({nu:k,nv:rows.length-1,exact:true,closed:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.8,
  at:(u,v,out)=>{const i=Math.round(u*k),[fx,fy]=frame(i),a=Math.atan2(fx,fy+.017),[jx,jy]=jewel(a),[r,n]=rows[Math.round(v*(rows.length-1))],rough=1+.018*Math.sin(a*5+seed)+.012*Math.sin(a*11+seed*3),x=mix(jx*rough,fx,r),y=mix(jy*rough,fy,r);
   turn(yaw,x,WINDOW+y,HALF+n+bow*(1-(x/w)**2)*(.6+.4*Math.sin(y*9+seed)),out);},
  shade:(_p,_u,v)=>v<.5?.55:1,
  blend:[soot(p=>.62*smooth(.075,.0,Math.min(Math.abs(p.x),Math.abs(p.z)))*smooth(WINDOW+.03,WINDOW+.10,p.y)+.75*smooth(TOP-.055,TOP,p.y)+.35*smooth(FOOT+.02,FOOT,p.y)+.42*smooth(.10,.13,Math.min(Math.abs(p.x),Math.abs(p.z)))),...aged,held,[SUSU,(_p,_u,v)=>v<.5?.92:v<.7?.60:0],[HOLE,(_p,_u,v)=>v<.3?1:0]]});
}
/** The bent corner between two boards: sawn half through from the inside, so the outside shows fine upright kerfs. */
function corner(s:Sculpt,yaw:number,seed:number){
 const flat=HALF-CUT;s.net({nu:4,nv:4,exact:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.8,at:(u,v,out)=>{turn(yaw,mix(flat,HALF,u)+.0025*Math.sin(u*Math.PI),mix(FOOT,TOP,v),mix(HALF,flat,u)+.0025*Math.sin(u*Math.PI),out);},
  shade:(_p,u)=>Math.round(u*4)%2?.62:1,blend:[soot(p=>.55+.4*smooth(TOP-.06,TOP,p.y)+.3*Math.sin(seed)),...aged,held]});
}
/** A short round peg standing 3 mm proud. */
const peg=(s:Sculpt,at:Vec,to:Vec,r=.0045)=>s.limb([[at[0]-to[0]*.004,at[1]-to[1]*.004,at[2]-to[2]*.004],[at[0]+to[0]*.003,at[1]+to[1]*.003,at[2]+to[2]*.003]],[r,r*.9],{around:5,steps:1,ends:[false,true],stuff:UNDER,bind:'stand',occlusion:.3,shade:()=>.55});
/** Bark sewn through both boards: each stitch a flat glossy strip, arched between its two holes. */
const stitch=(s:Sculpt,a:Vec,b:Vec,out:Vec,width=.010)=>{const along=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],far=Math.hypot(along[0],along[1],along[2]),side=[along[1]*out[2]-along[2]*out[1],along[2]*out[0]-along[0]*out[2],along[0]*out[1]-along[1]*out[0]].map(x=>x/far);
 s.net({nu:1,nv:4,exact:true,flip:true,stuff:BARK,bind:'stand',occlusion:.3,shade:(_p,_u,v)=>v===0||v===1?.35:1,at:(u,v,p)=>{const w=(u-.5)*width,h=v===0||v===1?-.003:.0028,q=(k:number)=>a[k]+along[k]*v+side[k]*w+out[k]*h;p.set(q(0),q(1),q(2));}});};
/** A crack: a black sliver a hair above the board. */
const crack=(s:Sculpt,points:readonly Vec[],width:number)=>s.strand(points,width,.0004,{steps:points.length*2,flat:.12,stuff:HOLE,bind:'stand'});

export function stand(s:Sculpt){
 const small=s.detail<.9,k=small?16:40;
 windowBoard(s,{yaw:0,bow:.006,seed:1},k);windowBoard(s,{yaw:Math.PI/2,bow:-.003,seed:2.6},k);windowBoard(s,{yaw:-Math.PI/2,bow:.004,seed:4.1},k);
 for(let i=0;i<4;i++)corner(s,i*Math.PI/2,i*2.1);
 // The back is one plain board: from there nobody is seen and nobody sees.
 const flat=HALF-CUT;s.net({nu:7,nv:6,exact:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.8,at:(u,v,out)=>{const x=mix(-flat,flat,u);turn(Math.PI,x,mix(FOOT,TOP,v),HALF+.005*(1-(x/flat)**2)*Math.sin(v*2.4+.4)+(x>.02?.0035:0),out);},shade:(p,_u,v)=>1-.16*noise(p.x*60,v*3,4.4),blend:[soot(p=>.8*smooth(TOP-.07,TOP,p.y)+.35*smooth(FOOT+.03,FOOT,p.y)+.4*smooth(.09,.13,Math.abs(p.x))),...aged]});
 for(const [y,w] of [[2.334,.030],[2.300,.027],[2.262,.031],[2.231,.026],[2.188,.030],[2.150,.028],[2.121,.024]] as const)stitch(s,[-.020-w/2,y+.002,-HALF-.004],[-.020+w/2,y-.003,-HALF-.0055],[0,0,-1],.0085);
 // Lids of darkness: whatever the lamp does, nothing inside the box returns light but the paper.
 const lid=(at:(u:number,v:number,out:THREE.Vector3)=>void)=>s.net({nu:1,nv:1,exact:true,stuff:HOLE,bind:'stand',at});
 for(const y of [TOP-.004,FOOT+.006])lid((u,v,out)=>{out.set(mix(.013-HALF,HALF-.013,u),y,mix(.013-HALF,HALF-.013,v));});
 lid((u,v,out)=>{out.set(mix(-flat,flat,u),mix(FOOT,TOP,v),-HALF+.013);});for(let i=0;i<4;i++)lid((u,v,out)=>{turn(i*Math.PI/2,mix(flat-.004,HALF-.012,u),mix(FOOT,TOP,v),mix(HALF-.012,flat-.004,u),out);});
 // Black partitions from the corners inward and one down the middle: nobody looks in at one window and out at another.
 for(let i=0;i<4;i++)lid((u,v,out)=>{const r=mix(.052,HALF-.016,u);turn(i*Math.PI/2,r,mix(FOOT,TOP,v),r,out);});lid((u,v,out)=>{out.set(0,mix(FOOT,TOP,v),mix(-.080,-.004,u));});
 // Foot band, one strip of wood round the box, its joint in front a little open.
 const n=small?16:24,round=octagon(n,small?2:4),band:[number,number][]=[[HALF-.014,FOOT-.004],[HALF+.0065,FOOT-.004],[HALF+.0085,FOOT],[HALF+.0085,FOOT+.016],[HALF+.0068,FOOT+.0195],[HALF-.002,FOOT+.020]];
 s.net({nu:n,nv:band.length-1,exact:true,closed:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.8,at:(u,v,out)=>{const i=Math.round(u*n),[r,y]=band[Math.round(v*(band.length-1))],[x,z]=round(i,r+(r>HALF?.0014*Math.sin(i*2.3):0),CUT+.004);out.set(x,y+.0015*Math.sin(i*1.7),z);},shade:(_p,_u,v)=>v<.3?.6:1,blend:[soot(p=>.45+.3*smooth(.11,.15,Math.min(Math.abs(p.x),Math.abs(p.z)))),...aged,held]});
 tray(s,small);
 // Joints where the hidden visitor looks up at them: pegs at uneven spacing, never two the same.
 for(const [x,y] of [[-.108,2.352],[-.052,2.356],[.031,2.351],[.112,2.107],[-.114,2.112],[.113,2.349]] as const)peg(s,[x,y,HALF+.006*(1-(x/flat)**2)*.8],[0,0,1]);
 for(const d of [1,-1])for(const [z,y] of [[-.104,2.350],[-.02,2.355],[.082,2.349],[.107,2.110],[-.111,2.106]] as const)peg(s,[d*(HALF+.001),y+d*.003,z*d],[d,0,0]);
 for(const [x,z] of [[-.13,.184],[-.02,.188],[.101,.183],[.186,.09],[.189,-.061],[-.184,.03],[-.187,-.11],[.06,-.187],[-.09,-.184]] as const)peg(s,[x,2.3695,z],[0,-1,0],.005);
 crack(s,[[.1015,2.371,HALF+.0025],[.0985,2.342,HALF+.0033],[.1035,2.318,HALF+.0028],[.1000,2.290,HALF+.0033],[.1030,2.262,HALF+.0028]],.0026);
 crack(s,[[-HALF-.002,2.371,-.093],[-HALF-.0025,2.335,-.0905],[-HALF-.002,2.301,-.0945]],.0016);crack(s,[[-.062,2.074,-HALF-.0065],[-.059,2.13,-HALF-.0075],[-.0635,2.19,-HALF-.0075]],.0018);
}
/** The tray: a thin board in an upright rim with cut corners. One corner is chipped; where the bead stood the wood stayed dark. */
function tray(s:Sculpt,small:boolean){
 const n=small?12:28,at=octagon(n,small?2:5),chip=(x:number,z:number)=>smooth(.021,.006,Math.hypot(x-.171,z-.174)),sag=(x:number,z:number)=>.0035*Math.sin(x*9+1)*Math.sin(z*7+.6);
 const rows:[number,number][]=[[HALF-.008,TOP-.002],[WIDE-.0085,TOP-.0015],[WIDE-.0035,TOP+.003],[WIDE-.0008,TOP+.022],[WIDE,BRIM-.0045],[WIDE-.0018,BRIM-.0008],[WIDE-.010,BRIM-.0008],[WIDE-.0122,BRIM-.004],[WIDE-.0142,TOP+.0165],[WIDE-.0175,TOP+.0125]],last=rows.length-1;
 s.net({nu:n,nv:last,exact:true,closed:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.85,
  at:(u,v,out)=>{const i=Math.round(u*n),j=Math.round(v*last),[r,y]=rows[j],[x,z]=at(i,r+.0016*Math.sin(i*1.9+.5),.40*r),c=j>2&&j<9?chip(x,z):0,up=smooth(TOP+.004,BRIM,y);out.set(x*(1-.05*c),y+up*(.0016*Math.sin(i*2.7)-.019*c+.4*sag(x,z)),z*(1-.05*c));},
  shade:(p,_u,v)=>v<.12?.8:1-.35*chip(p.x,p.z),
  blend:[...aged,[UNDER,(_p,_u,v)=>v<.17?1:0],soot(p=>.55*smooth(BRIM-.012,BRIM,p.y)+.35*smooth(.10,.14,Math.min(Math.abs(p.x),Math.abs(p.z)))+(p.y<TOP+.002?.35:0)),[UNDER,p=>.8*smooth(.2,.8,chip(p.x,p.z))]]});
 // Floor of the tray in rings, so that the mark of the bead is round and has an edge.
 const rings=[WIDE-.016,.110,.076,.0685,.0615,.054,.0],m=rings.length-1;
 s.net({nu:n,nv:m,exact:true,closed:true,flip:true,stuff:HINOKI,bind:'stand',occlusion:.8,at:(u,v,out)=>{const i=Math.round(u*n),j=Math.round(v*m),r=rings[j],[x,z]=at(i,r,.40*r),l=Math.hypot(x,z)||1,q=j<2?0:1;out.set(mix(x,x/l*r,q),TOP+.0125+(j?sag(x,z)*.5:0)-(j>2&&j<5?.0012:0),mix(z,z/l*r,q));},
  shade:(p,_u,v)=>(1-.22*noise(p.x*42,2.2,p.z*3))*(v>.45?.84:1),blend:[[SUSU,(p,_u,v)=>{const j=Math.round(v*m);return j===3||j===4?.92-.3*noise(p.x*50,1,p.z*50):j===2||j===5?.25:.45*smooth(.165,.205,Math.max(Math.abs(p.x),Math.abs(p.z)))+.12;}]]});
 // The rim is one strip as well; its ends meet on the front left and are sewn.
 for(const [x,y] of [[.043,.018],[.045,.030],[.042,.041]] as const)stitch(s,[x,TOP+y,WIDE-.0005],[x+.027,TOP+y-.001,WIDE-.0005],[0,0,1],.0062);
}
/** A blank upright oval of paper on its own bone, white on the side that looks out, sooted on the side that looks in.
 * It was folded once. */
export function paper(s:Sculpt,name:string,yaw:number,seed:number){
 const c=Math.cos(yaw),n=Math.sin(yaw),around=s.detail<.9?12:18,rings=[0,.62,.95,1,.95,0],last=rings.length-1;s.bone(name,'stand',[n*PAPER_BACK,WINDOW,c*PAPER_BACK]);
 s.net({nu:around,nv:last,exact:true,closed:true,flip:true,stuff:{...MOMEN,mottle:.10,cavity:.92},bind:name,occlusion:.12,at:(u,v,out)=>{
  const j=Math.round(v*last),a=u*Math.PI*2,r=rings[j]*(1+.035*(noise(Math.cos(a)*3+seed,Math.sin(a)*3,seed)-.5)*2),x=Math.sin(a)*r,y=Math.cos(a)*r;
  turn(yaw,x*.050,WINDOW+y*.075,PAPER_BACK+.006*Math.abs(x)-.005*y*y+.0025*Math.sin(x*3+y*2+seed)-(j===4?.0018:j===5?.0060:0),out);},
  shade:(p,_u,v)=>v>.6?1:(1-.30*smooth(.0,.075,p.y-WINDOW))*(v>.5?.6:1),blend:[{...SUSU,cavity:.25},(_p,_u,v)=>v>.6?1:0]});
 // Close behind the one in front hangs a darkness of its own: whoever looks in from there sees this paper and no other.
 if(!yaw)s.net({nu:1,nv:1,exact:true,stuff:HOLE,bind:name,at:(u,v,out)=>{out.set(mix(-.085,.085,u),WINDOW+mix(-.086,.07,v),PAPER_BACK-.012);}});
}

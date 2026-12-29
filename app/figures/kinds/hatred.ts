import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig,SpringTuning} from '../rig.ts';
import {dice,handOver,hang,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Weights} from '../sculpt.ts';
import {mound} from '../relief.ts';
import {HOLE} from '../palette.ts';
import {HAIR,PAPER,SLICK,curtain,lock,place,tear,wisp,type Placed} from './_hatred-faces.ts';
import {PEOPLE} from './_hatred-people.ts';

/** 憎悪: hair taller than a door, pasted over with the name slips of everybody whom somebody wanted gone, and under the paper the
 * people themselves. The faster it is, the less of its paper is left. It has no feet and no beat: it does not run, it arrives. */
const TAU=Math.PI*2,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Half widths of the hair and of the paper on it, by height. */
const HAIR_AT=[[0,.36,.27],[.10,.315,.245],[.30,.262,.212],[.60,.222,.190],[.90,.210,.180],[1.50,.215,.185],[1.95,.222,.172],[2.15,.180,.150],[2.34,.142,.128],[2.48,.122,.118],[2.58,.108,.108],[2.64,.086,.088],[2.675,.058,.060],[2.692,.032,.034],[2.70,.004,.004]] as const,
 SHELL=[[0,.37],[.90,.33],[1.50,.32],[1.95,.31],[2.20,.24],[2.50,.15],[2.70,.10]] as const;
const between=(table:readonly (readonly number[])[],y:number,k:number)=>{let i=0;while(i<table.length-2&&y>table[i+1][0])i++;const a=table[i],b=table[i+1],t=clamp((y-a[0])/(b[0]-a[0]));return mix(a[k],b[k],t);};
const oval=(rx:number,rz:number,a:number)=>rx*rz/Math.hypot(rz*Math.sin(a),rx*Math.cos(a));
/** Tresses that wander round the column and cross each other, pinched where they meet. 1 on the back of one. */
const tress=(a:number,y:number)=>{const n=a*3.5+1.1*Math.sin(y*2.3+.6)+.9*Math.sin(a*2+y*1.7),k=a*2.5-1.4*y+.8*Math.sin(y*3.1);return Math.max(Math.abs(Math.cos(n)),.92*Math.abs(Math.cos(k)));};
/** The head at the top is carried a little forward. */
const ahead=(y:number)=>.034*smooth(2.25,2.55,y);
const skull=(a:number,y:number)=>oval(between(HAIR_AT,y,1),between(HAIR_AT,y,2),a);
const column=(a:number,y:number)=>skull(a,y)*(1-.13*(1-tress(a,y)**1.6)*smooth(2.6,2.2,y))*(1-.34*smooth(.25,.85,Math.cos(a))*smooth(2.26,2.40,y)*smooth(2.655,2.60,y));
/** Rows of the column's net: close together at the hem and over the skull, where it curves. */
const ROWS=[.012,.045,.10,.17,.25,.35,.46,.59,.73,.88,1.04,1.20,1.36,1.52,1.68,1.83,1.97,2.10,2.21,2.31,2.40,2.49,2.57,2.63,2.67,2.692,2.70] as const;
/** Seven bands of paper, one to a face; a band lets go as a whole. */
const BANDS=[0,.75,1.09,1.37,1.76,2.08,2.40,2.72],SEGMENT=['c1','c2','c2','c3','c4','c4','c5'],BLANK={y:2.55,z:.022,pitch:.61};
const FACES:readonly Placed[]=PEOPLE.map((p,i)=>place(p,column,'f'+(i+1),'j'+(i+1)));

/** Bearings of the six chains of the hem. */
const HEM=[0,TAU/6,TAU/3,Math.PI,-TAU/3,-TAU/6] as const,skirt=hang('c0',HEM.map((_,i)=>['hem'+i,'hem'+i+'b']),HEM,[.34,.16],.07) as (p:THREE.Vector3,u:number,v:number)=>Weights,
 spine=handOver(['c1','c2','c3','c4','c5'],[.95,1.45,1.90,2.30],.15) as (p:THREE.Vector3,u:number,v:number)=>Weights;
const trunk=(p:THREE.Vector3,u=0,v=0):Weights=>{const s=smooth(.42,.62,p.y);return s<=0?skirt(p,u,v):s>=1?spine(p,u,v):[['c0',1-s],['c1',s]];},
 /** The same for a lock, which is laid by its own measure of the way round. */
 held=(_x:number,_y:number,p:THREE.Vector3)=>trunk(p);

/** The hair itself: one body of tresses, then loose locks over it, the head on top and the ends on the floor. */
function hairdress(s:Sculpt){
 const n=s.detail<.8?17:26,rows=s.detail<.8?ROWS.filter((_,i)=>i%3!==1||i>22):ROWS,groove=(i:number,y:number)=>i%2?.0035+.0075*noise(i*.7,y*1.3,2.2):0;
 s.net({nu:n*2,nv:rows.length-1,exact:true,closed:true,flip:true,stuff:{...HAIR,rough:.55,wet:.25},bind:trunk,occlusion:.35,
  at:(u,w,out)=>{const y=rows[Math.round(w*(rows.length-1))],i=Math.round(u*n*2),a=u*TAU+.30*Math.sin(y*2.1)+.10*Math.sin(u*TAU*3+y*3.4),r=column(a,y)-groove(i,y)*smooth(2.70,2.655,y)+(y<.05?.02*(noise(a*4,1.1)-.5):0);out.set(Math.sin(a)*r,y,Math.cos(a)*r+ahead(y));},
  shade:(p,u)=>{const a=Math.atan2(p.x,p.z),i=Math.round(u*n*2);return (.50+.75*tress(a,p.y)**2)*(i%2?.62:1.12);},
  // The crown has dried and is dull, and so is every other tress: one gloss over the whole width would be lacquer, not hair.
  blend:[{...HAIR,color:'#120e0c',rough:.80,wet:0,cavity:.42},(p,u)=>{const i=Math.round(u*n*2)%(n*2);return Math.max(smooth(2.44,2.60,p.y),i%2?.92:.35+.6*smooth(.30,.62,noise(i*1.37,p.y*1.1,4.6)));}]});
 s.net({nu:22,nv:1,closed:true,stuff:HOLE,bind:trunk,occlusion:0,at:(u,w,out)=>{const a=u*TAU,r=w*column(a,.04)*.985;out.set(Math.sin(a)*r,.04,Math.cos(a)*r);}});
 // Tresses that cross over the body, loose locks, and at the floor the ends, which spread. The way round is measured as a bearing.
 const on=(lift:number)=>(x:number,y:number,l:number,out:THREE.Vector3)=>{const a=x*4.6,q=column(a,y)+Math.max(-.004,l)+lift;out.set(Math.sin(a)*q,Math.max(.012,y),Math.cos(a)*q+ahead(y));},r=dice(41);
 for(let i=0;i<s.many(11);i++){const d=i%2?1:-1,a=i*.2137+.03*r(),from=mix(2.36,1.55,(i*.618)%1),long=mix(1.1,1.65,r()),points:[number,number,number][]=[];for(let k=0;k<=6;k++){const t=k/6;points.push([a+d*.30*t+.035*Math.sin(t*7+i),Math.max(.05,from-long*t),.004+.013*Math.sin(Math.PI*t)*(d>0?1:.45)]);}wisp(s,points,mix(.020,.034,r()),{at:on(0),bind:held,steps:12,seed:i*1.7,tone:1.05,thick:.40});}
 for(let i=0;i<s.many(20);i++){const y=mix(.75,2.45,(i*.618+.13)%1),long=mix(.35,.8,r()),a=i*.3819*1.366+.4,sway=mix(-.10,.10,r()),off=r()<.4?.030:.008;wisp(s,[[a,y,.003],[a+sway*.4,y-long*.35,.006],[a+sway*.6,y-long*.7,off*.6],[a+sway,y-long,off]],mix(.006,.015,r()),{at:on(0),bind:held,steps:6,seed:i*2.3,tone:1.1,stuff:SLICK});}
 const ends=s.many(22);for(let i=0;i<ends;i++){const a=i*1.366/ends+.02*(r()-.5),far=mix(.062,.085,(i*.618)%1)*(1-.6*Math.max(0,-Math.cos(a*4.6))**.5),turn=mix(-.05,.05,r()),y=mix(.30,.55,r());wisp(s,[[a,y,.002],[a+turn*.2,y*.55,.006],[a+turn*.5,.075,.012+far*.12],[a+turn*.8,.018,far*.55],[a+turn,.012,far]],mix(.013,.026,r()),{at:on(0),bind:held,steps:7,seed:i*3.1,tone:.95});}
}
/** The top one: brow and cheek of a head that is bowed, and nobody on it. That place is still free. */
const HALF=(b:number)=>{if(b>.1)return Math.max(.14,Math.sqrt(1-clamp((b-.1)/.9)**3));if(b>-.1)return 1;const q=clamp((-b-.1)/.9);return Math.max(.10,Math.sqrt(1-q**2.6)*(1-.20*q));};
/** `veil` is the paper over it, which hangs from cheek and chin instead of following the skin round the edge. */
function onBlank(x:number,y:number,lift:number,out:THREE.Vector3,veil=0){
 const b=y/10.6,a=x/(8*Math.max(veil*smooth(.35,-.25,b),HALF(b))),edge=Math.min(1,Math.max(Math.abs(a),Math.abs(b))),front=Math.max(veil*.72*smooth(.35,-.25,b),(1-Math.min(1,Math.abs(a))**2.6)*(1-Math.min(1,Math.abs(b))**3.4)),h=(-4.2+9.6*front+.35*mound(x,y,0,4.5,5,4)+.45*(mound(x,y,4.1,-1.2,3,3)+mound(x,y,-4.1,-1.0,3,3))+.5*mound(x,y,.1,-7.6,2.6,2.2)-.35*(mound(x,y,3.0,2.0,2.6,1.9)+mound(x,y,-3.0,2.1,2.6,1.9))+.22*(noise(x*.4+3,y*.22,9)-.5)*(1-edge)+lift)/100+.094,sin=Math.sin(BLANK.pitch),cos=Math.cos(BLANK.pitch);
 return out.set(x/100,BLANK.y+(y*cos)/100-h*sin,(y*sin)/100+h*cos+BLANK.z);
}
function blank(s:Sculpt){
 const spot=(u:number,v:number)=>{const t=u*2-1,a=t*(.8+.2*t*t),b=v*2-1;return {a,b,x:a*8*HALF(b),y:b*10.6};};
 s.net({nu:18,nv:20,flip:true,stuff:PAPER,occlusion:0,bind:'f7',at:(u,v,out)=>{const {x,y}=spot(u,v);onBlank(x,y,0,out);},shade:(_p,u,v)=>{const {a,b}=spot(u,v);return .98-.25*Math.max(Math.abs(a),Math.abs(b))**4;},
  blend:[HAIR,(_p,u,v)=>{const {a,b,x,y}=spot(u,v);return smooth(.78,.96,Math.max(Math.abs(a),Math.abs(b)*(b>0?.98:.9))+.34*(noise(x*.8,y*.3,8.1)-.5)*(b>-.6?1:.2));}]});
 // Parted at the crown, the hair falls to both sides of it, close over the temples, and hangs past the cheeks.
 const round=.105,side=s.detail<.8?5:7;for(const d of [1,-1])for(let i=0;i<side;i++){const q=i/(side-1),n=(k:number)=>noise(i*2.7+d,k*1.9,6)-.5,a=mix(.60,1.55,q);wisp(s,[[d*(.15+a*.55),2.690,.001],[d*a*.92,2.650,.006],[d*(a+.10*n(1)),2.56,.014+.008*n(4)],[d*(a*.98+.16*n(2)),2.42,.020],[d*(a*.95+.22*n(3)),2.27,.016],[d*(a*.95+.35*n(6)),2.10-.24*n(5),.010]].map(([x,y,l])=>[x*round,y,l] as const),mix(.011,.019,n(7)+.5),{at:(x,y,l,out)=>{const b=x/round,h=Math.min(2.698,y),r=skull(b,h)+Math.max(.001,l);out.set(Math.sin(b)*r,h+.003,Math.cos(b)*r+ahead(y));},bind:(_x,y)=>{const t=smooth(2.52,2.30,y);return [['f7',.8*(1-t)],['c5',.2+.8*t]];},steps:9,seed:i+d*3,stuff:i%3?HAIR:SLICK});}
 // From the whorl over the skull, and a few that have slipped forward and hang before the brow.
 const pate=(b:number,y:number,l:number,out:THREE.Vector3)=>{const h=Math.min(2.698,y),r=skull(b/round,h)+l;out.set(Math.sin(b/round)*r,h+.002,Math.cos(b/round)*r+ahead(y));};
 for(let i=0;i<9;i++){const b=(i/9*TAU+.35)*round,n=noise(i*2.3,4.4)-.5;wisp(s,[[b,2.696,.0005],[b*1.0+.004,2.668,.003],[b+.010*n,2.60,.005],[b+.03*n,2.47,.008],[b+.05*n,2.30+.1*n,.010]],.013+.006*n,{at:pate,bind:held,steps:6,seed:i*5.3+2,stuff:HAIR,thick:.12});}
 for(let i=0;i<5;i++){const b=[-.52,-.24,.08,.34,.60][i]*round,n=(k:number)=>noise(i*4.1,k*2.3,5.5)-.5;wisp(s,[[b*.6,2.694,.001],[b,2.655,.006],[b*1.05,2.60,.016],[b+.012*n(1),2.545,.046],[b+.022*n(2),2.47,.058],[b+.03*n(3),2.40+.09*n(4),.052]],.0055+.004*n(5),{at:pate,bind:()=>[['f7',1]],steps:8,seed:i*2.9+1,stuff:SLICK});}
 // The longest ones hang clear of everything, over the paper of the others.
 for(let i=0;i<5;i++){const d=i%2?1:-1,n=(k:number)=>noise(i*3.3,k*1.7,2.6)-.5,a=d*mix(.50,1.15,(i>>1)/3),y=2.36-.06*i,long=mix(.75,1.25,n(1)+.5);wisp(s,[[a,y+.16,.012],[a+.10*n(2),y,.035],[a+.22*n(3),y-long*.4,.085],[a+.35*n(4),y-long*.75,.098],[a+.5*n(5),y-long,.080]].map(([x,b,l])=>[x*.2,b,l] as const),mix(.006,.012,n(6)+.5),{at:(x,b,l,out)=>{const q=skull(x/.2,b)+l;out.set(Math.sin(x/.2)*q,b,Math.cos(x/.2)*q+ahead(b));},bind:held,steps:9,seed:i*4.1,stuff:SLICK});}
}
/** Old slips hang beside new ones, but not evenly: people come to paste where others have pasted before. The oldest are at the bottom,
 * soaked and trodden on; whoever came later had to reach higher. */
const TINTS=['#cfc6b0','#b0a78f','#55513f'] as const,tint=(a:number,y:number,r:number)=>{const q=noise(Math.sin(a)*2.2+4,y*3.1,Math.cos(a)*2.2+7)*1.1-.05+(r-.5)*.8+.24*(1.05-y);return TINTS[q<.64?0:q<.87?1:2];};
/** The share of its shedding at which a slip goes: `m` is 0…7 within its band. A share of one never comes: that name is stuck for good. */
const goes=(band:number,m:number)=>(band*9+m)/63,STUCK=1;
type Slip={color:string;go:number;bind:Bind;shade:number;wide:number;long:number;torn?:number};
const written=(o:Slip):Stuff=>({color:o.color,rough:o.go<STUCK?.95:.78,slip:o.go,mottle:.3});
/** A name on a slip, pasted by its upper edge to the hair or to another name, damp enough to hang, dry enough to stand off. */
function hanging(s:Sculpt,at:THREE.Vector3,out:THREE.Vector3,o:Slip&{torn:number;roll:number;stand:number;fold:number;twist:number}){
 const down=new THREE.Vector3(0,-1,0).addScaledVector(out,out.y).normalize(),side=new THREE.Vector3().crossVectors(out,down).normalize(),c=Math.cos(o.roll),n=Math.sin(o.roll),d=down.clone().multiplyScalar(c).addScaledVector(side,n),w=side.multiplyScalar(c).addScaledVector(down,-n),nv=o.fold?2:1;
 s.net({nu:1,nv,exact:true,stuff:written(o),bind:o.bind,occlusion:.5,shade:(_p,_u,v)=>o.shade*(.80+.24*v),
  at:(u,v,p)=>{const x=u-.5,long=o.long*(1-o.torn*(x+.5)*(v===1?1:0)),k=Math.min(v,1/nv)*long,q=Math.max(0,v-1/nv)*long,a=o.stand,b=o.stand+o.fold;p.copy(at).addScaledVector(d,k*Math.cos(a)+q*Math.cos(b)).addScaledVector(out,k*Math.sin(a)+q*Math.sin(b)+x*o.twist*o.wide*v).addScaledVector(w,x*o.wide*(1-.12*Math.abs(o.twist)*v));}});
}
/** A name pasted flat over a face: brow, nose and chin press through it. Centimetres of that face; `on` is its softened surface. */
function pressed(s:Sculpt,on:(x:number,y:number,lift:number,out:THREE.Vector3)=>void,x0:number,y0:number,roll:number,lift:number,o:Slip&{hold:(x:number,y:number)=>Bind;edge:(x:number,y:number)=>number}){
 const c=Math.cos(roll),n=Math.sin(roll),rag=(u:number)=>1-(o.torn??0)*noise(u*5+x0,y0*1.3),spot=(u:number,v:number)=>{const a=(u-.5)*o.wide*100,b=-v*o.long*100*rag(u);return [x0+a*c-b*n,y0+a*n+b*c] as const;},soft=new THREE.Vector3(),sum=new THREE.Vector3();
 s.net({nu:2,nv:o.go===STUCK&&s.detail<.8?2:3,exact:true,stuff:written(o),occlusion:0,at:(u,v,out)=>{const [x,y]=spot(u,v);sum.set(0,0,0);for(const [a,b] of [[0,0],[1.1,0],[-1.1,0],[0,1.3],[0,-1.3]] as const){on(x+a,y+b,lift+.22*v,soft);sum.add(soft);}out.copy(sum).multiplyScalar(.2);},bind:(p,u,v)=>{const [x,y]=spot(u,v),b=o.hold(x,y);return typeof b==='function'?b(p,u,v):b;},shade:(_p,u,v)=>{const [x,y]=spot(u,v);return o.shade*o.edge(x,y)*(v>.9?1:v>.5?.76:.90);}});
}
function paper(s:Sculpt){
 const r=dice(7),at=new THREE.Vector3(),out=new THREE.Vector3(),HUNG=[250,116,108,158,164,138,56],size=()=>({wide:.055*mix(.88,1.26,r()),long:.16*(r()<.14?mix(.5,.75,r()):mix(.88,1.28,r()))});
 for(let band=0;band<7;band++){
  const [from,to]=[BANDS[band],BANDS[band+1]],f=FACES[band];
  // On the hair, all round. The outer ones are pasted on others and go first.
  for(let i=0;i<s.many(HUNG[band]);i++){
   const y=Math.min(2.64,mix(Math.max(.17,from-.02),to+.10,(i*.7548777+.09*r())%1));let a=wrap(TAU*(i*.5698403%1)+band*1.3+.25*(r()-.5));const face=band<6?f.turned*2:0,off=wrap(a-face);
   // Over a face there are only the ones that are pasted to it.
   if(Math.abs(off)<.40&&(band===6?y>2.475&&y<2.66:Math.abs(y-.07-f.person.y)<.12))a=face+Math.sign(off||1)*(.40+.36*r());
   const base=column(a,y),stick=r(),layer=r()*Math.max(0,between(SHELL,y,1)-base-.05)*smooth(2.45,2.25,y)*mix(.2,1,smooth(.18,.55,y)),slope=clamp((skull(a,y-.02)-skull(a,Math.min(2.69,y+.02)))/.04,0,2.6);
   at.set(Math.sin(a)*(base+layer+.004),y,Math.cos(a)*(base+layer+.004)+ahead(y));out.set(Math.sin(a),slope,Math.cos(a)).normalize();
   // None stands out beyond the outline of the whole, least of all at the hem, which swings out behind it.
   const paper=size(),room=Math.asin(clamp((between(SHELL,y-paper.long,1)+mix(-.022,.010,smooth(.15,.60,y))-base-layer)/paper.long,.05,1));
   const over=smooth(2.36,2.50,y);hanging(s,at,out,{...paper,long:paper.long*mix(1,s.detail<.8?.55:.72,over),roll:.17*(r()+r()-1)+(r()<.10?.8*(r()-.5):0),stand:Math.min(room,(stick<.14?mix(.40,.62,r()):mix(.06,.30,stick))*smooth(2.50,2.20,y))-.10*over,/* On the crown they bend over the head; stiff ones made a hat of it. */fold:s.detail<.8?0:over>.1?-.75*Math.atan(slope)*over:i%4?0:mix(-.55,y<.5?-.05:.30,r()),twist:1.1*(r()+r()-1),torn:r()<.22?mix(.2,.55,r()):0,color:tint(a,y,r()),go:goes(band,clamp(Math.floor(5*((y-from)/(to-from))+3.5*(1-layer/.09)*r()),0,7)),bind:trunk,shade:mix(.82,1.06,r()**.7)*mix(.90,1,layer/.07)*mix(.72,1,smooth(.05,.40,y))});}
  // From the chin of the topmost some hang like a beard, or the dark under it would be a mouth on the one who has none.
  if(band===6)for(let i=0;i<4;i++){const paper=size();onBlank(-4.8+3.2*i+.8*r(),-6.6+(i%2?.9:0)-.5*Math.abs(i-1.5),1.1+.4*(i%2),at);hanging(s,at,out.set(.10*(i-1.5),0,1).normalize(),{...paper,long:.155,torn:.3*r(),roll:.16*(r()-.5),stand:-.14,fold:0,twist:.5*(r()-.5),color:TINTS[i===2?1:0],go:goes(6,5),bind:'f7',shade:mix(.86,1,r())});}
  // Flat over the face, brow first, the last one across the chin. They lap over each other like shingles, so the face under them can be made out.
  const top=band===6,w=top?7:f.person.w,h=top?9.5:f.person.h,hollow=(a:number,b:number)=>mound(a,b,w*.40,h*.19,2.6,2.0)+mound(a,b,-w*.40,h*.19,2.6,2.0),across=s.detail<.8?2:3,rows=s.detail<.8?4:5;
  for(let row=0;row<rows;row++)for(let k=0;k<across;k++){
   const last=!row&&k===across-1,t=row/(rows-1),x=last?1.2:((k+(row%2?.72:.28))/across*2-1)*w*.92+1.2*(r()-.5),y=mix(-h*.18,h*1.10,t)+2.2*(r()-.5);
   pressed(s,top?(a,b,l,p)=>{onBlank(a,b,l,p,1);}:f.at,x,y,last?-.55:.16*(r()+r()-1)-x*.012,1.15+.80*t+.18*r(),{wide:.055*mix(.85,1.15,r()),long:.16*mix(.85,1.15,r()),color:TINTS[r()<.85?0:1],go:goes(band,last?7:clamp(Math.floor(5.2*(1-t)+1.8*r()),0,6)),bind:'f7',hold:top?()=>'f7':(a,b)=>{const g=f.weights(a,b);return ()=>g;},shade:mix(.86,1.05,r()),edge:(a,b)=>(1-.42*smooth(.70,1.08,Math.max(Math.abs(a)/w,Math.abs(b)/h)))*(1-(top?.10:.66)*hollow(a,b))*(1-(top?0:.55)*mound(a,b,0,-h*.46,3.4,1.9))});}
 }
}

/** Names that never let go: soaked, torn across, half under the hair. They tie the faces to what they grow out of, so that nobody sees a
 * plate on a black ground. On the head at the top there is none. x and y in shares of the face, roll, length in metres, tint, shade. */
const KEPT:readonly (readonly (readonly [number,number,number,number,0|1|2,number])[])[]=[
 [[-.70,1.15,-.10,.075,1,.80],[.30,-.55,.25,.100,0,.78]],
 [[.55,1.20,.12,.080,0,.90],[-.92,.25,-.12,.100,1,.75],[.10,-.80,.10,.090,1,.85]],
 [[-.30,1.25,-.20,.078,1,.85],[.95,.10,.10,.110,0,.68],[-.75,-.45,.30,.080,2,1]],
 [[.02,1.28,.08,.072,0,.93],[-.95,.45,.08,.090,2,1],[.64,-.55,-.22,.110,1,.80]],
 [[-.50,1.20,.30,.070,1,.90],[.92,-.10,-.20,.120,1,.72],[-.35,-.80,-.10,.100,0,.80]],
 [[.35,1.22,-.15,.080,1,.80],[-.95,0,.12,.110,0,.70],[.20,-.84,.20,.120,1,.80]]];
function stuck(s:Sculpt){
 const r=dice(23),at=new THREE.Vector3(),out=new THREE.Vector3();
 FACES.forEach((f,k)=>KEPT[k].forEach(([x,y,roll,long,t,shade],i)=>{const {w,h}=f.person;pressed(s,f.at,x*w,y*h,roll,.34+.06*i,{wide:mix(.046,.060,r()),long,torn:.45,color:TINTS[t],go:STUCK,bind:'f1',hold:(a,b)=>{const g=f.weights(a,b);return ()=>g;},shade,edge:(a,b)=>1-.45*smooth(.80,1.25,Math.max(Math.abs(a)/w,Math.abs(b)/h))});}));
 for(let i=0;i<s.many(24);i++){
  const y=mix(.24,2.30,(i*.7548777)%1);let a=wrap(TAU*(i*.5698403)+.4*r());for(const f of FACES)if(Math.abs(y-.05-f.person.y)<.17&&Math.abs(wrap(a-f.turned*2))<.62)a=f.turned*2+Math.sign(wrap(a-f.turned*2)||1)*mix(.62,.95,r());
  const base=column(a,y)+.004,slope=(skull(a,y-.05)-skull(a,y+.05))/.1;at.set(Math.sin(a)*base,y,Math.cos(a)*base+ahead(y));out.set(Math.sin(a),slope,Math.cos(a)).normalize();
  hanging(s,at,out,{wide:.055*mix(.45,1,r()),long:mix(.06,.14,r()),torn:mix(.3,.8,r()),roll:.7*(r()+r()-1),stand:mix(.02,.10,r()),fold:0,twist:.5*(r()-.5),color:TINTS[r()<.6?1:2],go:STUCK,bind:trunk,shade:mix(.45,.85,r())});
 }
}

/** What has fallen stays lost, so one body has to remember. */
type Memory={tune:SpringTuning;tail:SpringTuning;shed:number;clock:number;most:number;hunted:boolean;bow:number;ripple:number;mouth:number[];turn:number[];nod:number[];back:number[]};
/** Loose hair streams while it hunts. When it listens, the hair goes stiff with it: nothing sways that would take the edge off the silence. */
const LOOSE={stiff:4,keep:.94,gravity:5},/** The braid is as thick as a wrist and wet: it hangs, it does not fly. */BRAID={stiff:6,keep:.96,gravity:40},HELD={stiff:45,keep:.30,gravity:45},/** Struck: hair drops like a cut rope and has come to rest before the picture freezes. */CUT={stiff:3,keep:.60,gravity:220};
const memories=new WeakMap<Rig,Memory>(),blankMemory=():Memory=>({tune:{...LOOSE,limit:.36},tail:{...BRAID,limit:.42},shed:0,clock:0,most:-1,hunted:false,bow:0,ripple:0,mouth:PEOPLE.map(()=>0),turn:[0,0,0,0,0,0,0],nod:[0,0,0,0,0,0,0],back:[0,0,0,0,0,0,0]});
/** Seconds of its clock from one band to the next, and how long a band takes to fall. */
const EVERY=2.6,FALL=.80;
const DEG=Math.PI/180,CALM=[1,2,3,4,4,4],RUN=[6,10,14,18,21,24],BOW=[-2,0,2,12,40,70],HANG=[0,2,4,10,20,40],FOLD=[0,1,2,5,12,28];
const lean=[0,0,0,0,0,0],spot=new THREE.Vector3();
function remember(f:Frame,m:Memory){
 const dt=f.dt;
 if(f.arrive>0){Object.assign(m,blankMemory(),{tune:m.tune,tail:m.tail});return;}
 if(f.read==='stunned')return;
 if(f.beat){if(!m.hunted&&f.into>1){m.most=f.into;m.shed=Math.floor(f.into/EVERY)/7;PEOPLE.forEach((_,k)=>{m.mouth[k]=f.into>EVERY*k+FALL+.5?1:0;});m.bow=f.into/18;}m.hunted=true;m.clock=Math.min(18,f.into);m.most=Math.max(m.most,f.into);}
 if(m.hunted)m.shed=Math.min(Math.min(7,Math.floor(m.most/EVERY)+1)/7,m.shed+dt/(FALL*7));
 PEOPLE.forEach((_,k)=>{const goal=m.shed>=(k+1)/7-.002&&m.clock>=EVERY*k+FALL+.1?1:0;m.mouth[k]+=clamp(goal-m.mouth[k],-dt/.4,dt/.4);});
 const bow=m.clock/18*Math.max(f.chase,f.read==='trace'?1:0);m.bow+=clamp((bow-m.bow)*(1-Math.exp(-dt*5)),-2.2*dt,2.2*dt);
 m.ripple+=dt*mix(2.0,2.4,m.clock/18)*f.stride.moving;
}

export const hatred:Design={
 // There is only one, and it has one height.
 heights:[1],
 *build(s){
  s.bone('root',null,[0,0,0]);[0,.45,.95,1.45,1.90,2.30].forEach((y,i)=>s.bone('c'+i,i?'c'+(i-1):'root',[0,y,0]));
  PEOPLE.forEach((p,i)=>{s.bone('f'+(i+1),SEGMENT[i],[0,p.y,0]);s.bone('j'+(i+1),'f'+(i+1),[p.x*.9,p.y+.005,.17]);});s.bone('f7','c5',[0,BLANK.y,BLANK.z]);
  HEM.forEach((a,i)=>{s.bone('hem'+i,'c0',[Math.sin(a)*.235,.34,Math.cos(a)*.195]);s.bone('hem'+i+'b','hem'+i,[Math.sin(a)*.285,.16,Math.cos(a)*.232]);});
  s.bone('tail0','c5',[.015,2.40,-.075]);s.bone('tail1','tail0',[.03,2.24,-.150]);s.bone('tail2','tail1',[.02,2.07,-.185]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('loose'+k,'c4',[d*.20,1.93,-.02]);s.bone('loose'+k+'b','loose'+k,[d*.235,1.60,.0]);}
  yield;hairdress(s);for(const f of FACES){f.build(s);yield;}yield;blank(s);
  // Where the woman's paper has torn, from the brow to the chin.
  yield;tear(s,FACES[1],[[1.2,9.6],[.7,7.2],[1.5,5.2],[.9,3.6],[1.35,1.2],[2.1,-.9],[1.5,-3.0],[2.3,-5.2],[1.5,-7.4],[1.9,-9.4]],.34,22);
  // The end of the braid, bound off with a cord, and tresses that have come loose.
  s.rope([[.010,2.47,-.060],[.03,2.25,-.150],[.02,2.08,-.185],[.012,1.96,-.196]],.027,{strands:3,lay:.13,around:8,steps:12,stuff:HAIR,occlusion:.4,bind:handOver(['tail0','tail1','tail2'],[2.24,2.07],.05)});
  yield;s.limb([[.014,1.972,-.195],[.012,1.944,-.196]],[.021,.019],{around:9,steps:2,stuff:{color:'#55513f',rough:.9},bind:'tail2'});
  for(let i=0;i<3;i++)s.strand([[.012+.008*(i-1),1.952,-.196],[.012+.014*(i-1),1.87,-.198+.006*i],[.02+.020*(i-1),1.77-.02*i,-.194]],.017,.002,{steps:4,stuff:{...HAIR,grain:0},bind:'tail2',occlusion:.3});
  for(const [k,d] of [['L',1],['R',-1]] as const)for(let i=0;i<3;i++){const z=-.06+.055*i;s.strand([[d*.17,2.06-.03*i,z*.7],[d*.215,1.90,z],[d*(.236+.008*i),1.62,z*.9],[d*(.232-.006*i),1.44-.06*i,z*.7+.01]],.009,.0015,{steps:7,flat:.4,stuff:{...HAIR,grain:0},occlusion:.3,bind:handOver(['c4','loose'+k,'loose'+k+'b'],[1.93,1.60],.06)});}
  yield;locks(s);yield;paper(s);yield;stuck(s);
 },
 joints(r){
  const m=blankMemory();memories.set(r,m);r.spring(['tail0','tail1','tail2'],[.02,1.77,-.195],m.tail);
  for(const [k,d] of [['L',1],['R',-1]] as const)r.spring(['loose'+k,'loose'+k+'b'],[d*.235,1.28,.01],m.tune);
  for(let k=1;k<=7;k++)r.bone('f'+k).rotation.order='YXZ';
 },
 feet:[],
 beat:e=>({beat:'rush',into:e.traitTime}),
 pose(f){
  const r=f.rig,m=memories.get(r)!;remember(f,m);const quiet=f.stun>0?0:1-f.idle;for(const k of ['stiff','keep','gravity'] as const){m.tune[k]=mix(mix(LOOSE[k],HELD[k],quiet),CUT[k],f.stun);m.tail[k]=mix(mix(BRAID[k],HELD[k],quiet),CUT[k],f.stun);}
  // When it bends down to you the loose hair has to hang from it, not to stand out behind.
  const free=Math.max(f.near,f.stun);m.tune.limit=mix(.36,.75,free);m.tail.limit=mix(.42,.75,free);m.tune.gravity+=9*f.near;
  const dt=f.dt,stun=f.stun,near=f.near*(1-stun),fold=Math.max(f.sleep,f.read==='giveup'?1-f.open:0)*(1-stun),ring=f.ring*(1-near)*(1-stun);
  // The column: it bows to where it goes. Angles are those of each piece against the plumb line.
  for(let i=0;i<6;i++){const hunting=mix(mix(CALM[i],RUN[i],m.bow)+1.5*ring,BOW[i],near);lean[i]=mix(mix(hunting,FOLD[i],fold),HANG[i],stun)*DEG;const b=r.bone('c'+i).rotation;b.x=lean[i]-(i?lean[i-1]:0);b.z=.013*Math.sin(f.t*.55+f.own*6-i*.8)*f.idle*(1-stun);}
  r.bone('root').position.z=-mix(mix(mix(.04,.24,m.bow),.275,ring),mix(.18,.10,stun),Math.max(near,stun));
  // The hem lies on the floor whatever the column does. One ripple runs through it from front to back for every step nobody hears.
  HEM.forEach((a,i)=>{const at=m.ripple-.4*mix(2,2.4,m.clock/18)*(1-Math.cos(a))/2,wave=Math.max(0,Math.sin(at*TAU))**1.6*7*DEG*f.stride.moving*(1-stun),trail=(.08+.08*m.bow+.06*ring)*f.stride.moving*(1-stun)*(1-.7*near)*(a===0?.35:1),b=r.bone('hem'+i).rotation,c=r.bone('hem'+i+'b').rotation;b.set(-lean[0]+trail*.5-Math.cos(a)*wave,0,Math.sin(a)*wave);c.set(trail*.6-Math.cos(a)*wave*.6,0,Math.sin(a)*wave*.6);if(f.arrive>0)r.bone('hem'+i).position.y+=.10*smooth(0,.2,f.arrive);});
  r.solve();
  // The bow points where it goes, the faces look at you. Each turns round the column at its own pace, the lowest first.
  const quarry=f.quarry,sees=quarry&&f.read!=='giveup';
  for(let k=0;k<7;k++){
   const name='f'+(k+1),b=r.bone(name),seg=+SEGMENT[k][1],a=lean[seg],built=k<6?FACES[k].turned:0;r.at(name,spot);let yaw=f.lead*.8,nod=-a;
   if(sees){const dx=quarry.x-spot.x,dy=quarry.y-spot.y,dz=quarry.z-spot.z,y=dy*Math.cos(a)+dz*Math.sin(a),z=dz*Math.cos(a)-dy*Math.sin(a);yaw=Math.atan2(dx,z);nod=-Math.atan2(y,Math.hypot(dx,z));}
   yaw=clamp(yaw,-2.62,2.62)-built;nod=clamp(nod,-.62,.62);
   if(k===6){yaw*=.35;nod=mix(0,clamp(nod-BLANK.pitch,-1.9,.3),near);}
   if(f.read!=='stunned'){const most=(14-1.2*(k+1))*dt;m.turn[k]+=clamp(wrap(yaw-m.turn[k])*(1-Math.exp(-dt*14)),-most,most);m.nod[k]+=clamp((nod-m.nod[k])*(1-Math.exp(-dt*14)),-most,most);if(!dt){m.turn[k]=yaw;m.nod[k]=nod;}
    m.back[k]=f.since>.08*k?Math.max(0,m.back[k]-dt/.16):m.back[k];}
   if(f.read==='stunned')m.back[k]=stun;
   // A face that still has its paper cannot draw back far: the slips on it would leave holes.
   const shut=m.back[k],back=shut*mix(.15,1,clamp(m.shed*7-k));
   const turn=m.turn[k],chin=mix(mix(m.nod[k],.35,fold),.62-a*.3,back),y=k<6?PEOPLE[k].y:BLANK.y,rx=between(HAIR_AT,y,1),rz=between(HAIR_AT,y,2),bearing=turn+built*2,out=oval(rx,rz,bearing)-oval(rx,rz,built*2)-.09*back-.03*fold;
   b.rotation.set(chin,turn,0);b.position.x+=Math.sin(turn)*out;b.position.z+=Math.cos(turn)*out;
   if(k<6){const open=m.mouth[k]*(1-stun)*(1-shut),j=r.bone('j'+(k+1));const [drop,narrow,aside]=PEOPLE[k].mouth.cry;j.rotation.x=.075*drop*open;j.position.y-=drop*open/100;j.position.x+=aside*open/100;j.scale.x=1-narrow*open;}
   if(f.arrive>0){const come=smooth(0,.12,4-.36*k-f.arrive);b.scale.setScalar(Math.max(.001,come));b.rotation.x+=.22*smooth(.02,.2,f.arrive);}
  }
  // It comes together before you: first the faces, then the hair behind them, then the paper from the top down.
  f.shed=f.arrive>0?smooth(.2,1.5,f.arrive):m.shed;
  if(f.arrive>4)f.presence=0;else if(f.arrive>0)f.presence=mix(1,.50,smooth(.2,1.5,f.arrive));
  r.solve();
 },
};
/** Locks that lie over the faces: at least a third of every edge is under hair. */
function locks(s:Sculpt){
 const [one,two,three,four,five,six]=FACES;
 curtain(s,one,-1.2,[.50,.16],5);curtain(s,two,.8,[.16,.40],5);curtain(s,three,2.2,[.12,.30],5);curtain(s,four,-1.6,[.28,.14],6);curtain(s,five,0,[.18,.20],5);curtain(s,six,1.4,[.36,.12],5);
 // Single wet hairs and locks that cross a face: over the gap in the first, over the shut lid of the third, down one cheek of the fourth.
 lock(s,one,[[1.5,9.4,.4],[1.9,5.0,.5],[2.0,1.6,.5],[2.5,-2.0,.5],[3.4,-6.4,.4]],.7);lock(s,one,[[3.0,9.4,.4],[3.7,5.0,.5],[3.9,1.4,.5],[4.6,-2.6,.5],[5.2,-8,.4]],.9);
 lock(s,two,[[-2.6,11.2,.5],[-2.9,6.5,.35],[-2.1,1.2,.45],[-1.0,-5.0,.6],[-1.6,-11,.4]],.32,11);
 lock(s,three,[[3.0,10.8,.5],[3.9,6.4,.4],[4.1,1.8,.5],[3.9,-3.2,.4],[3.0,-9.6,.4]],.72,11);lock(s,three,[[2.4,10.6,.5],[2.7,6.0,.4],[3.5,1.4,.5],[3.7,-2.4,.4]],.20,9);
 lock(s,four,[[-4.4,10,.4],[-4.0,5.6,.3],[-4.5,1.0,.4],[-3.9,-3.8,.4],[-2.6,-8.4,.3]],.36,11);
 lock(s,five,[[3.6,10,.4],[2.7,4.6,.5],[1.9,-1.4,.7],[.9,-4.9,.6],[.5,-9.4,.4]],.20,10);
 lock(s,six,[[3.4,10,.4],[3.2,6.2,.4],[4.0,1.6,.5],[4.2,-3.4,.4],[5.0,-9.4,.4]],.60,10);
}

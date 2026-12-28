import * as THREE from 'three';
import type {Design,Frame} from '../figure.ts';
import type {Rig} from '../rig.ts';
import {dice,handOver,hang,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec,type Weights} from '../sculpt.ts';
import {mound} from '../relief.ts';
import {HOLE} from '../palette.ts';
import {HAIR,PAPER,place,tear,lock,type Placed} from './_hatred-faces.ts';
import {PEOPLE} from './_hatred-people.ts';

/** 憎悪: hair taller than a door, pasted over with the name slips of everybody whom somebody wanted gone, and under the paper the
 * people themselves. The faster it is, the less of its paper is left. It has no feet and no beat: it does not run, it arrives. */
const TAU=Math.PI*2,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Half widths of the hair and of the paper on it, by height. */
const HAIR_AT=[[0,.36,.27],[.10,.315,.245],[.30,.262,.212],[.60,.222,.190],[.90,.210,.180],[1.50,.215,.185],[1.95,.222,.172],[2.15,.180,.150],[2.38,.135,.118],[2.55,.118,.108],[2.65,.085,.078],[2.70,.020,.018]] as const,
 SHELL=[[0,.37],[.90,.33],[1.50,.32],[1.95,.31],[2.20,.23],[2.50,.15],[2.70,.10]] as const;
const between=(table:readonly (readonly number[])[],y:number,k:number)=>{let i=0;while(i<table.length-2&&y>table[i+1][0])i++;const a=table[i],b=table[i+1],t=clamp((y-a[0])/(b[0]-a[0]));return mix(a[k],b[k],t);};
const oval=(rx:number,rz:number,a:number)=>rx*rz/Math.hypot(rz*Math.sin(a),rx*Math.cos(a));
/** Tresses that wander round the column and cross each other, pinched where they meet. 1 on the back of one. */
const tress=(a:number,y:number)=>{const n=a*3.5+1.1*Math.sin(y*2.3+.6)+.9*Math.sin(a*2+y*1.7),k=a*2.5-1.4*y+.8*Math.sin(y*3.1);return Math.max(Math.abs(Math.cos(n)),.92*Math.abs(Math.cos(k)));};
const column=(a:number,y:number)=>oval(between(HAIR_AT,y,1),between(HAIR_AT,y,2),a)*(1-.13*(1-tress(a,y)**1.6)*smooth(2.68,2.3,y));
/** Seven bands of paper, one to a face; a band lets go as a whole. */
const BANDS=[0,.75,1.09,1.43,1.76,2.08,2.40,2.72],SEGMENT=['c1','c2','c2','c3','c4','c4','c5'],BLANK={y:2.535,pitch:.61};
const FACES:readonly Placed[]=PEOPLE.map((p,i)=>place(p,column,'f'+(i+1),'j'+(i+1)));

/** Bearings of the six chains of the hem. */
const HEM=[0,TAU/6,TAU/3,Math.PI,-TAU/3,-TAU/6] as const,skirt=hang('c0',HEM.map((_,i)=>['hem'+i,'hem'+i+'b']),HEM,[.34,.16],.07) as (p:THREE.Vector3,u:number,v:number)=>Weights,
 spine=handOver(['c1','c2','c3','c4','c5'],[.95,1.45,1.90,2.30],.15) as (p:THREE.Vector3,u:number,v:number)=>Weights;
const trunk:Bind=(p,u,v)=>{const s=smooth(.42,.62,p.y);return s<=0?skirt(p,u,v):s>=1?spine(p,u,v):[['c0',1-s],['c1',s]];};

/** The hair itself: one body of tresses, then loose locks over it, the head on top and the ends on the floor. */
function hairdress(s:Sculpt){
 const v=new THREE.Vector3(),n=s.detail<.8?22:34,groove=(i:number,y:number)=>i%2?.0035+.0075*noise(i*.7,y*1.3,2.2):0;
 s.net({nu:n*2,nv:s.detail<.8?18:25,exact:true,closed:true,flip:true,stuff:HAIR,bind:trunk,occlusion:.35,
  at:(u,w,out)=>{const y=.012+(2.70-.012)*(w+.10*Math.sin(w*Math.PI*2)/TAU*2),i=Math.round(u*n*2),a=u*TAU+.30*Math.sin(y*2.1)+.10*Math.sin(u*TAU*3+y*3.4),r=column(a,y)-groove(i,y)*smooth(2.70,2.45,y)+(y<.05?.02*(noise(a*4,1.1)-.5):0);out.set(Math.sin(a)*r,y,Math.cos(a)*r);},
  shade:(p,u)=>{const a=Math.atan2(p.x,p.z),i=Math.round(u*n*2);return (.50+.75*tress(a,p.y)**2)*(i%2?.62:1.12);}});
 s.net({nu:22,nv:1,closed:true,stuff:HOLE,bind:trunk,occlusion:0,at:(u,w,out)=>{const a=u*TAU,r=w*column(a,.04)*.985;out.set(Math.sin(a)*r,.04,Math.cos(a)*r);}});
 // Loose locks: down the column, and at the floor, where the ends spread.
 const r=dice(41);for(let i=0;i<s.many(16);i++){
  const y1=mix(1.0,2.35,(i*.618+.13)%1),long=mix(.45,.85,r()),a0=i*2.399+.4,sway=mix(-.5,.5,r()),lift=.004+.006*r(),points:Vec[]=[];
  for(let k=0;k<=5;k++){const y=y1-long*k/5,a=a0+sway*k/5+.12*Math.sin(k*1.9+i),q=column(a,y)+lift+(k===5?.012:0);points.push([Math.sin(a)*q,y,Math.cos(a)*q]);}
  s.strand(points,.010+.007*r(),.0015,{steps:7,flat:.4,stuff:HAIR,bind:trunk,occlusion:.3,shade:(_p,_u,t)=>.8+.4*Math.sin(t*8+i)**2});}
 for(let i=0;i<s.many(14);i++){
  const a=i*TAU/14+.25*(r()-.5),far=mix(.36,.43,r())*(1-.16*Math.cos(a)**2),turn=mix(-.35,.35,r()),points:Vec[]=[];
  for(let k=0;k<=4;k++){const t=k/4,y=mix(.42,.012,1-(1-t)**1.7),b=a+turn*t*t,q=mix(column(a,.42)+.004,far,smooth(.25,1,t));points.push([Math.sin(b)*q,y,Math.cos(b)*q]);}
  s.strand(points,.013+.008*r(),.002,{steps:6,flat:.4,stuff:HAIR,bind:trunk,occlusion:.3});}
 v.set(0,0,0);
}
/** The top one: brow and cheek of a head that is bowed, and nobody on it. That place is still free. */
function blank(s:Sculpt){
 const sin=Math.sin(BLANK.pitch),cos=Math.cos(BLANK.pitch),half=(b:number)=>b>-.1?mix(1,.60,smooth(.25,1,b)):mix(1,.34,smooth(-.1,-1,b)**.9);
 const spot=(u:number,v:number)=>{const t=u*2-1,a=t*(.8+.2*t*t),b=v*2-1;return {a,b,x:a*7.4*half(b),y:b*10};};
 s.net({nu:20,nv:28,flip:true,stuff:PAPER,occlusion:0,bind:'f7',
  at:(u,v,out)=>{const {a,b,x,y}=spot(u,v),edge=Math.max(Math.abs(a),Math.abs(b)),front=(1-Math.abs(a)**2.6)*(1-Math.abs(b)**3.4),h=(-3.4+8.2*front+.35*mound(x,y,0,4.5,5,4)+.45*(mound(x,y,4.1,-1.2,3,3)+mound(x,y,-4.1,-1.0,3,3))+.5*mound(x,y,.1,-7.6,2.6,2.2)-.35*(mound(x,y,3.0,2.0,2.6,1.9)+mound(x,y,-3.0,2.1,2.6,1.9))+.22*(noise(x*.4+3,y*.22,9)-.5)*(1-edge))/100+.075;
   out.set(x/100,BLANK.y+(y*cos)/100-h*sin,(y*sin)/100+h*cos-.012);},
  shade:(_p,u,v)=>{const {a,b}=spot(u,v);return .98-.25*Math.max(Math.abs(a),Math.abs(b))**4;},
  blend:[HAIR,(_p,u,v)=>{const {a,b,x,y}=spot(u,v);return smooth(.78,.96,Math.max(Math.abs(a),Math.abs(b)*.98)+.28*(noise(x*2.4,y*.3,8.1)-.5));}]});
 // Parted at the crown, the hair falls to both sides of it.
 for(const d of [1,-1])for(let i=0;i<4;i++){const q=i/3,w=.040+.022*q,z=.10-.085*q;s.strand([[d*.006,2.695-.004*i,.035-.06*q],[d*(.045+.022*q),2.655,.105-.085*q],[d*(w+.050),2.50,z+.045],[d*(w+.062),2.34,z+.030],[d*(w+.075),2.18,z+.045]],.019,.003,{steps:7,flat:.42,stuff:HAIR,occlusion:0,bind:p=>{const t=smooth(2.52,2.30,p.y);return [['f7',.75*(1-t)],['c5',.25+.75*t]];}});}
}
/** A name on a slip, pasted at its upper edge. `m` is the moment at which it goes, 0…7 within its band. */
function slip(s:Sculpt,at:THREE.Vector3,out:THREE.Vector3,o:{roll:number;stand:number;fold:number;color:string;band:number;m:number;bind:Bind;shade:number;size:number}){
 const down=new THREE.Vector3(0,-1,0).addScaledVector(out,out.y).normalize(),side=new THREE.Vector3().crossVectors(out,down).normalize(),d=down.clone().multiplyScalar(Math.cos(o.roll)).addScaledVector(side,Math.sin(o.roll)),w=side.multiplyScalar(Math.cos(o.roll)).addScaledVector(down,-Math.sin(o.roll)),long=.16*o.size,wide=.055*o.size;
 s.net({nu:1,nv:2,exact:true,stuff:{color:o.color,rough:.95,slip:(o.band*9+o.m)/63},bind:o.bind,occlusion:.42,shade:(_p,_u,v)=>o.shade*(.90+.12*v),
  at:(u,v,p)=>{const j=Math.round(v*2),a=o.stand,b=o.stand+o.fold,down=long/2*(j>0?Math.cos(a):0)+long/2*(j>1?Math.cos(b):0),up=long/2*(j>0?Math.sin(a):0)+long/2*(j>1?Math.sin(b):0);p.copy(at).addScaledVector(d,down).addScaledVector(out,up).addScaledVector(w,(u-.5)*wide);}});
}
const TINTS=['#cfc6b0','#98907a','#cfc6b0','#98907a','#55513f','#98907a','#cfc6b0','#55513f','#98907a','#cfc6b0','#98907a','#55513f','#cfc6b0','#98907a','#98907a','#cfc6b0','#55513f','#98907a','#cfc6b0','#55513f'] as const;
function paper(s:Sculpt){
 const r=dice(7),at=new THREE.Vector3(),out=new THREE.Vector3(),q=new THREE.Vector3(),COUNT=[290,130,125,140,130,105,80];
 let n=0;for(let band=0;band<7;band++){
  const [from,to]=[BANDS[band],BANDS[band+1]],f=FACES[band],all=COUNT[band],own=Math.round(all/(band?2.8:6));
  // On the hair, all round. The outer ones are pasted on others and go first.
  for(let i=0;i<s.many(all-own);i++){
   n++;const t=(i*.6180339+.31*r())%1,y=Math.min(2.66,mix(from+.10,to+.07,t)),a=i*2.399963+band*1.3+.3*(r()-.5),base=column(a,y),layer=r()*Math.max(0,between(SHELL,y,1)-base-.045),slope=smooth(2.40,2.70,y);
   at.set(Math.sin(a)*(base+layer+.004),y,Math.cos(a)*(base+layer+.004));out.set(Math.sin(a),slope*1.3,Math.cos(a)).normalize();
   slip(s,at,out,{roll:.20*(r()+r()-1)+(r()<.08?.5*(r()-.5):0),stand:mix(.18,.36,r()),fold:mix(-.34,.10,r()),color:TINTS[n%20],band,m:clamp(Math.floor(t*4.5+3.5*(1-layer/.09)*r()),0,7),bind:band===0||!f?trunk:trunk,shade:mix(.80,1.05,r())*mix(.62,1,smooth(.05,.40,y)),size:mix(.88,1.08,r())});}
  // On the face, brow first, the last one across the chin.
  for(let i=0;i<s.many(own);i++){
   n++;const last=i===0,shade=mix(.84,1.05,r());let bind:Bind='f'+(band+1);
   if(band<6){const p=f.person,x=last?.6:mix(-.86,.86,(i*.7548)%1)*p.w,y=last?-p.h*.62:mix(-.62,1.0,(i*.5698)%1)*p.h,lift=.25+.9*r();f.at(x,y,lift,at);f.at(x+.6,y,lift,out).sub(at);f.at(x,y+.6,lift,q).sub(at);out.cross(q).normalize();if(out.z<.2)out.z=.2;const w=f.weights(x,y);bind=()=>w;
    slip(s,at,out,{roll:last?.42:.22*(r()+r()-1),stand:mix(.10,.26,r()),fold:mix(-.30,.12,r()),color:TINTS[(n*7)%20],band,m:last?7:clamp(Math.floor(5.2*(1-(y/p.h+.62)/1.62)+1.8*r()),0,6),bind,shade,size:mix(.86,1.02,r())});
   }else{const x=mix(-.8,.8,(i*.7548)%1)*.07,b=mix(-.7,.9,(i*.5698)%1),y=b*.10,h=.120-.05*(x/.07)**2-.05*b**4+.008*r();at.set(x,BLANK.y+y*Math.cos(BLANK.pitch)-h*Math.sin(BLANK.pitch),y*Math.sin(BLANK.pitch)+h*Math.cos(BLANK.pitch));out.set(x*6,-.25+b*.3,1).normalize();
    slip(s,at,out,{roll:.3*(r()+r()-1),stand:mix(.10,.3,r()),fold:mix(-.3,.1,r()),color:TINTS[(n*7)%20],band,m:clamp(Math.floor(5+3*r()-3*b),0,7),bind,shade,size:.92});}
  }
 }
}

/** What has fallen stays lost, so one body has to remember. */
type Memory={shed:number;clock:number;most:number;hunted:boolean;bow:number;ripple:number;mouth:number[];turn:number[];nod:number[];back:number[]};
const memories=new WeakMap<Rig,Memory>(),blankMemory=():Memory=>({shed:0,clock:0,most:-1,hunted:false,bow:0,ripple:0,mouth:PEOPLE.map(()=>0),turn:[0,0,0,0,0,0,0],nod:[0,0,0,0,0,0,0],back:[0,0,0,0,0,0,0]});
/** Seconds of its clock from one band to the next, and how long a band takes to fall. */
const EVERY=2.6,FALL=.80;
const DEG=Math.PI/180,CALM=[1,2,3,4,4,4],RUN=[6,10,14,18,22,26],BOW=[-2,0,2,12,40,70],HANG=[0,2,4,10,20,40],FOLD=[0,1,2,5,12,28];
const lean=[0,0,0,0,0,0],spot=new THREE.Vector3();
function remember(f:Frame,m:Memory){
 const dt=f.dt;
 if(f.arrive>0){Object.assign(m,blankMemory());return;}
 if(f.read==='stunned')return;
 if(f.beat){if(!m.hunted&&f.into>1){m.most=f.into;m.shed=Math.floor(f.into/EVERY)/7;PEOPLE.forEach((_,k)=>{m.mouth[k]=f.into>EVERY*k+FALL+.5?1:0;});m.bow=f.into/18;}m.hunted=true;m.clock=f.into;m.most=Math.max(m.most,f.into);}
 if(m.hunted)m.shed=Math.min(Math.min(7,Math.floor(m.most/EVERY)+1)/7,m.shed+dt/(FALL*7));
 PEOPLE.forEach((_,k)=>{const goal=m.shed>=(k+1)/7-.002&&m.clock>=EVERY*k+FALL+.1?1:0;m.mouth[k]+=clamp(goal-m.mouth[k],-dt/.4,dt/.4);});
 const bow=m.clock/18*Math.max(f.chase,f.read==='trace'?1:0);m.bow+=clamp((bow-m.bow)*(1-Math.exp(-dt*5)),-2.2*dt,2.2*dt);
 m.ripple+=dt*mix(2.0,2.4,m.clock/18)*f.stride.moving;
}

export const hatred:Design={
 build(s){
  s.bone('root',null,[0,0,0]);[0,.45,.95,1.45,1.90,2.30].forEach((y,i)=>s.bone('c'+i,i?'c'+(i-1):'root',[0,y,0]));
  PEOPLE.forEach((p,i)=>{s.bone('f'+(i+1),SEGMENT[i],[0,p.y,0]);s.bone('j'+(i+1),'f'+(i+1),[p.x*.9,p.y+.005,.17]);});s.bone('f7','c5',[0,BLANK.y,0]);
  HEM.forEach((a,i)=>{s.bone('hem'+i,'c0',[Math.sin(a)*.235,.34,Math.cos(a)*.195]);s.bone('hem'+i+'b','hem'+i,[Math.sin(a)*.285,.16,Math.cos(a)*.232]);});
  s.bone('tail0','c5',[.015,2.44,-.115]);s.bone('tail1','tail0',[.03,2.24,-.165]);s.bone('tail2','tail1',[.02,2.04,-.20]);
  for(const [k,d] of [['L',1],['R',-1]] as const){s.bone('loose'+k,'c4',[d*.20,1.93,-.02]);s.bone('loose'+k+'b','loose'+k,[d*.235,1.60,.0]);}
  hairdress(s);FACES.forEach(f=>f.build(s));blank(s);
  // Where the woman's paper has torn, from the brow to the chin.
  tear(s,FACES[1],[[1.2,9.6],[.7,7.2],[1.5,5.2],[.9,3.6],[1.35,1.2],[2.1,-.9],[1.5,-3.0],[2.3,-5.2],[1.5,-7.4],[1.9,-9.4]],.34,22);
  // The end of the braid, bound off with a cord, and tresses that have come loose.
  s.rope([[.015,2.46,-.105],[.03,2.24,-.170],[.02,2.04,-.205],[.012,1.90,-.215]],.030,{strands:3,lay:.15,around:9,steps:18,stuff:HAIR,occlusion:.4,bind:handOver(['tail0','tail1','tail2'],[2.24,2.04],.05)});
  s.limb([[.014,1.915,-.214],[.012,1.885,-.215]],[.024,.022],{around:9,steps:2,stuff:{color:'#55513f',rough:.9},bind:'tail2'});
  for(let i=0;i<3;i++)s.strand([[.012+.008*(i-1),1.895,-.215],[.012+.014*(i-1),1.80,-.216+.006*i],[.02+.020*(i-1),1.68-.02*i,-.210]],.017,.002,{steps:4,stuff:HAIR,bind:'tail2',occlusion:.3});
  for(const [k,d] of [['L',1],['R',-1]] as const)for(let i=0;i<3;i++){const z=-.06+.055*i;s.strand([[d*.17,2.06-.03*i,z*.7],[d*.215,1.90,z],[d*(.236+.008*i),1.62,z*.9],[d*(.232-.006*i),1.36-.06*i,z*.7+.01]],.012,.0015,{steps:7,flat:.4,stuff:HAIR,occlusion:.3,bind:handOver(['c4','loose'+k,'loose'+k+'b'],[1.93,1.60],.06)});}
  locks(s);paper(s);
 },
 joints(r){
  r.spring(['tail0','tail1','tail2'],[.02,1.72,-.21],{stiff:4,keep:.94,gravity:5,limit:.9});
  for(const [k,d] of [['L',1],['R',-1]] as const)r.spring(['loose'+k,'loose'+k+'b'],[d*.235,1.28,.01],{stiff:4,keep:.94,gravity:5,limit:.7});
  for(let k=1;k<=7;k++)r.bone('f'+k).rotation.order='YXZ';
 },
 feet:[],
 beat:e=>({beat:'rush',into:e.traitTime}),
 pose(f){
  const r=f.rig;let m=memories.get(r);if(!m)memories.set(r,m=blankMemory());remember(f,m);
  const dt=f.dt,stun=f.stun,near=f.near*(1-stun),fold=Math.max(f.sleep,f.read==='giveup'?1-f.open:0)*(1-stun),ring=f.ring*(1-near)*(1-stun);
  // The column: it bows to where it goes. Angles are those of each piece against the plumb line.
  for(let i=0;i<6;i++){const hunting=mix(mix(CALM[i],RUN[i],m.bow)+1.5*ring,BOW[i],near);lean[i]=mix(mix(hunting,FOLD[i],fold),HANG[i],stun)*DEG;const b=r.bone('c'+i).rotation;b.x=lean[i]-(i?lean[i-1]:0);b.z=.013*Math.sin(f.t*.55+f.own*6-i*.8)*f.idle*(1-stun);}
  r.bone('root').position.z=-mix(mix(mix(.04,.28,m.bow),.32,ring),mix(.22,.10,stun),Math.max(near,stun));
  // The hem lies on the floor whatever the column does. One ripple runs through it from front to back for every step nobody hears.
  HEM.forEach((a,i)=>{const at=m.ripple-.4*mix(2,2.4,m.clock/18)*(1-Math.cos(a))/2,wave=Math.max(0,Math.sin(at*TAU))**1.6*7*DEG*f.stride.moving*(1-stun),trail=(.10+.16*m.bow+.18*ring)*f.stride.moving*(1-stun)*(a===0?.35:1),b=r.bone('hem'+i).rotation,c=r.bone('hem'+i+'b').rotation;b.set(-lean[0]+trail*.5-Math.cos(a)*wave,0,Math.sin(a)*wave);c.set(trail*.6-Math.cos(a)*wave*.6,0,Math.sin(a)*wave*.6);if(f.arrive>0)r.bone('hem'+i).position.y+=.10*smooth(0,.2,f.arrive);});
  r.solve();
  // The bow points where it goes, the faces look at you. Each turns round the column at its own pace, the lowest first.
  const quarry=f.quarry,sees=quarry&&f.read!=='giveup';
  for(let k=0;k<7;k++){
   const name='f'+(k+1),b=r.bone(name),seg=+SEGMENT[k][1],a=lean[seg],built=k<6?FACES[k].turned:0;r.at(name,spot);let yaw=f.lead*.8,nod=-a;
   if(sees){const dx=quarry.x-spot.x,dy=quarry.y-spot.y,dz=quarry.z-spot.z,y=dy*Math.cos(a)+dz*Math.sin(a)*1,z=dz*Math.cos(a)-dy*Math.sin(a);yaw=Math.atan2(dx,z);nod=-Math.atan2(y,Math.hypot(dx,z));}
   yaw=clamp(yaw,-2.62,2.62)-built;nod=clamp(nod,-.62,.62);
   if(k===6){yaw*=.35;nod=mix(0,clamp(nod-BLANK.pitch,-1.9,.3),near);}
   if(f.read!=='stunned'){const most=(14-1.2*(k+1))*dt;m.turn[k]+=clamp(wrap(yaw-m.turn[k])*(1-Math.exp(-dt*14)),-most,most);m.nod[k]+=clamp((nod-m.nod[k])*(1-Math.exp(-dt*14)),-most,most);if(!dt){m.turn[k]=yaw;m.nod[k]=nod;}
    m.back[k]=f.since>.08*k?Math.max(0,m.back[k]-dt/.16):m.back[k];}
   const back=f.read==='stunned'?stun:m.back[k];if(f.read==='stunned')m.back[k]=stun;
   const turn=m.turn[k],chin=mix(mix(m.nod[k],.35,fold),.62-a*.3,back),y=k<6?PEOPLE[k].y:BLANK.y,rx=between(HAIR_AT,y,1),rz=between(HAIR_AT,y,2),bearing=turn+built*2,out=oval(rx,rz,bearing)-oval(rx,rz,built*2)-.09*back-.03*fold;
   b.rotation.set(chin,turn,0);b.position.x+=Math.sin(turn)*out;b.position.z+=Math.cos(turn)*out;
   if(k<6){const open=m.mouth[k]*(1-stun)*(1-back),j=r.bone('j'+(k+1));j.rotation.x=.30*open;j.position.y-=.040*open;}
   if(f.arrive>0){const come=smooth(0,.30,4-.36*k-f.arrive);b.scale.setScalar(Math.max(.001,come));b.rotation.y+=(1-come)*(k%2?1.3:-1.3);b.rotation.x+=.22*smooth(.02,.2,f.arrive);}
  }
  // It comes together before you: first the faces, then the hair behind them, then the paper from the top down.
  f.shed=f.arrive>0?smooth(.2,1.5,f.arrive):m.shed;
  if(f.arrive>4)f.presence=0;else if(f.arrive>0)f.presence=mix(1,.45,smooth(.2,1.5,f.arrive));
  r.solve();
 },
};
/** Locks that lie over the faces: at least a third of every edge is under hair. */
function locks(s:Sculpt){
 const [one,two,three,four,five,six]=FACES;
 lock(s,one,[[7.6,8.4,.3],[4.6,5.6,.5],[3.6,1.6,.5],[5.0,-2.4,.4],[5.6,-7.5,.3]],.010,.0015);
}

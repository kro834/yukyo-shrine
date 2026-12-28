import * as THREE from 'three';
import {DORO_WET,MOMEN,SUSU} from '../palette.ts';
import {line,mound} from '../relief.ts';
import {dice,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {fray,lean} from './_stalker-body.ts';

/** Middle of the rag on the floor, half its width, half its length, its thickness. */
export const RAG:Vec=[0,.008,.40],WIDE=.18,LONG=.14,THICK=.011;
const COTTON:Stuff={...MOMEN,rough:.70,weave:1,wet:.12,mottle:.10},GREY:Stuff={color:'#a2968a',rough:.62,weave:1,wet:.3,mottle:.2},STAIN:Stuff={color:'#5a4229',rough:.74,weave:1,wet:.3,mottle:.3},FILTH:Stuff={color:'#3b332a',rough:.40,weave:1,wet:.5,mottle:.5};
/** Where his eyes and his mouth were rubbed through. x to his left, y up, from the middle of the print. */
type Hole=readonly [x:number,y:number,rx:number,ry:number,seed:number];
const HOLES:readonly Hole[]=[[.034,.024,.027,.021,2],[-.033,.032,.025,.023,5],[.002,-.062,.035,.021,9]];
/** How far a point lies from the middle of a hole, 1 on its torn edge. */
const torn=([cx,cy,rx,ry,seed]:Hole,x:number,y:number)=>{const a=Math.atan2((y-cy)/ry,(x-cx)/rx);return Math.hypot((x-cx)/rx,(y-cy)/ry)/(1+.07*Math.sin(a*2+seed)+.11*(noise(Math.cos(a)*2.3+seed*3,Math.sin(a)*2.3,seed)-.5)*2);};
/** The second one of his kind: the left eye has gone on tearing until it reached the edge. */
const tear=(x:number)=>[.026+.20*(x-.05)-.006*Math.sin(x*70),.016-.05*(x-.05)] as const,rip=(x:number,y:number)=>{const [middle,half]=tear(x);return x>.05?Math.abs(y-middle)/half:9;};
const gone=(x:number,y:number,variant:number,grow=0)=>HOLES.some(h=>torn(h,x,y)<1+grow)||variant===1&&rip(x,y)<1+grow;
/** A face pressed into cotton: dirt where brow, cheekbones, nose and chin touched, clean where they did not. */
const print=(x:number,y:number)=>{
 const wobble=.010*(noise(x*31+3,y*31,1.7)-.5),d=Math.hypot(x/(.082-.022*smooth(-.01,-.11,y)),(y+.002)/.114)+wobble*9,oval=1-smooth(.84,1.10,d);
 const touched=.34+.42*mound(x,y,-.004,.084,.074,.036)+.55*mound(x,y,.054,-.018,.030,.050,.25)+.62*mound(x,y,-.052,-.012,.030,.048,-.25)+.70*mound(x,y,.001,-.010,.011,.052)+.50*mound(x,y,.004,-.100,.036,.018)+.50*line(x,y,[[-.066,.058],[-.036,.066],[-.010,.054]],.012)+.50*line(x,y,[[.012,.050],[.038,.057],[.066,.046]],.011)+.40*line(x,y,[[-.036,-.038],[0,-.033],[.038,-.040]],.009)+.35*smooth(.62,.84,d)*smooth(-.02,.0,-y)
  +.40*line(x,y,[[.026,-.022],[.040,-.050],[.034,-.082]],.007)+.40*line(x,y,[[-.026,-.020],[-.039,-.050],[-.032,-.084]],.007);
 // Where the cloth was wrung, the dirt has run a little towards the chin.
 return oval*Math.min(1,touched)*(.66+.60*noise(x*48,y*30,8.1))+.35*(1-oval)*Math.max(line(x,y,[[.030,-.100],[.034,-.138]],.006),line(x,y,[[-.018,-.106],[-.020,-.140]],.005));
};
/** Height of the cloth over the floor. Creases start at the two corners by which he lifts it; the front edge is pushed into a low roll. */
const lie=(x:number,y:number)=>{
 let h=0;for(const d of [1,-1])h+=.0060*line(x*d,y,[[.166,.128],[.120,.062],[.108,-.020]],.013,true)+.0050*line(x*d,y,[[.160,.130],[.075,.098],[.020,.092]],.011,true)+.0048*line(x*d,y,[[.170,.118],[.150,.040],[.156,-.050]],.011,true);
 h+=.0085*Math.max(0,line(x,y,[[-.17,-.118],[-.08,-.108],[.02,-.122],[.10,-.110],[.17,-.124]],.017))*(.55+.7*noise(x*17,2.2,1))+.0035*(noise(x*22,y*22,3.1)-.5)+.0020*(noise(x*55,y*55,6)-.5);
 return Math.max(0,h);
};
const outline=(x:number,y:number):[number,number]=>{
 // His left edge is woven shut and straight; the other three have come undone. Between the corners he holds, the hem sags.
 const right=smooth(-WIDE*.72,-WIDE,x),far=smooth(-LONG*.7,-LONG,y),near=smooth(LONG*.6,LONG,y);
 return [x-right*.010*(noise(y*42,1.1,2)-.45)+.004*Math.sin(y*19)*(x/WIDE),y+far*(.013*(noise(x*36,4.4,1)-.5)+.006*Math.sin(x*21))-near*(.016*(1-(x/WIDE)**2)-.006*(noise(x*34,7.7,3)-.5))];
};
/** Print coordinates to resting place: the top of the print lies towards him, so it hangs upright when he lifts it. */
const put=(x:number,y:number,h:number,out:THREE.Vector3)=>out.set(RAG[0]+x,RAG[1]+h,RAG[2]-y);
const bind:Bind=p=>{const x=p.x-RAG[0],y=RAG[2]-p.z,side=smooth(.104,.130,Math.abs(x)),low=smooth(.045,.135,-y)*smooth(.01,.09,Math.abs(x)),L=x>0;return [['rag',(1-side)*(1-low*.8)],[L?'ragL':'ragR',side*(1-low)],[L?'ragA':'ragB',low]];};
export const CORNERS=[['ragA',1],['ragB',-1]] as const;
export function ragBones(s:Sculpt){
 s.bone('rag',null,RAG);for(const [k,d] of [['ragL',1],['ragR',-1]] as const)s.bone(k,'rag',[d*.117,RAG[1],RAG[2]]);for(const [k,d] of CORNERS)s.bone(k,'rag',[d*.095,RAG[1]+.004,RAG[2]+.040]);
}
export const cornerTip=(d:number):Vec=>[d*.155,RAG[1]+.004,RAG[2]+.140];
/** Net coordinate to print coordinate, -1…1: most of the lines run through the face, where the dirt and the torn edges need them. */
const dense=(t:number,share:number)=>{const x=t*2-1,a=Math.abs(x),inner=.80;return Math.sign(x)*(a<inner?a/inner*share:share+(a-inner)/(1-inner)*(1-share));};
export function rag(s:Sculpt,variant:number){
 const q=lean(s),nu=Math.max(16,Math.round(29*q*Math.sqrt(s.detail))),nv=Math.max(13,Math.round(24*q*Math.sqrt(s.detail))),cell=Math.max(2*WIDE*.56/nu,2*LONG*.86/nv)/.8,X=(u:number)=>dense(u,.56)*WIDE,Y=(v:number)=>-dense(v,.86)*LONG;
 /** Print coordinates of a net point; points near a torn edge are drawn onto it, so that a hole has an edge and not steps. */
 const spot=(u:number,v:number,mesh:number,grow:number):[number,number]=>{
  let x=X(u),y=Y(v);const within=Math.abs(v-.5)<.49;
  if(within&&Math.abs(u-.5)<.49)for(const h of HOLES){const d=torn(h,x,y)/(1+grow),reach=(1-d)*Math.min(h[2],h[3]);if(d>.05&&reach>-mesh*.40&&reach<mesh*.80)return outline(h[0]+(x-h[0])/d,h[1]+(y-h[1])/d);}
  if(within&&variant===1&&x>.055){const [middle,half]=tear(x),off=y-middle,edge=half*(1+grow);if(Math.abs(Math.abs(off)-edge)<mesh*.5)y=middle+Math.sign(off)*edge;}
  return outline(x,y);};
 s.net({nu,nv,exact:true,stuff:COTTON,bind,occlusion:.35,cut:(u,v)=>gone(X(u),Y(v),variant),
  at:(u,v,out)=>{const [x,y]=spot(u,v,cell,0),edge=u===0||u===1||v===0||v===1;put(edge?x*.975:x,edge?y*.97:y,edge?-THICK*.35:lie(x,y)+THICK*.5,out);},
  blend:[[GREY,(p,u,v)=>{const x=p.x-RAG[0],y=RAG[2]-p.z;return u===0||u===1||v===0||v===1?1:.75*smooth(.52,.80,noise(x*16+1,y*16,5))*smooth(.075,.125,Math.hypot(x,y*.8))+.55*smooth(-.105,-.138,y);}],[STAIN,p=>1.05*print(p.x-RAG[0],RAG[2]-p.z)],
   [DORO_WET,p=>{const x=p.x-RAG[0],y=RAG[2]-p.z;return .55*Math.max(...HOLES.map(h=>smooth(1.34,1.0,torn(h,x,y))))+.25*line(x,y,[[-.18,-.128],[0,-.131],[.18,-.127]],.012);}]],
  shade:p=>{const x=p.x-RAG[0],y=RAG[2]-p.z;return 1-.22*smooth(.0035,.0,lie(x,y))*smooth(.08,.13,Math.abs(x))-.10*line(x*1,y,[[.172,.14],[.172,-.14]],.0035);}});
 // The side that has met the floor: black with what he wiped up. It is never turned to anybody.
 s.net({nu:Math.round(nu/2),nv:Math.round(nv/2),exact:true,flip:true,stuff:FILTH,bind,cut:(u,v)=>gone(X(u),Y(v),variant,.12),at:(u,v,out)=>{const [x,y]=spot(u,v,cell*2,.12);put(x*.985,y*.98,-THICK*.45+lie(x,y)*.6,out);}});
 // Threads that still hold across the holes, some of them snapped.
 const yarn:Stuff={...COTTON,color:'#77684f',wet:.3};let id=0;for(const h of HOLES){const [cx,cy,rx,ry,seed]=h,r=dice(seed+3),count=s.many(6),rim=(a:number):[number,number]=>{let k=1;for(let i=0;i<4;i++)k/=torn(h,cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k)||1;return [cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k];};
  // Along one direction the cloth holds out longer: uneven upright threads, a single one across, the odd one hanging loose.
  for(let i=0;i<count;i++){const across=i===2,k=mix(-.84,.84,(i+.1+.8*r())/count),a=across?.5*(r()-.5):Math.acos(k),[x0,y0]=rim(a),[x1,y1]=rim((across?Math.PI-a:-a)+(r()-.5)*.55),t=(i+seed)%3===1?.35+.3*r():1,p=new THREE.Vector3(),z=new THREE.Vector3();
   put(x0,y0,THICK*.5,p);put(mix(x0,x1,t)+(t<1?.006*(r()-.5):0),mix(y0,y1,t),THICK*.5+(t<1?.006:.002*(r()-.5)),z);fray(s,[p.x,p.y,p.z],[z.x,z.y,z.z],++id,{stuff:yarn,bind,thick:.0006+.0008*r(),sag:.011,steps:2});}}
 // Fringe on the three open edges.
 const r=dice(31+variant),a=new THREE.Vector3(),count=s.many(28);for(let i=0;i<count;i++){
  const t=(i+r()*.8)/count*3,e=Math.floor(t),w=mix(-.97,.97,t-e),[x,y]=e===0?[-WIDE,w*LONG]:e===1?[w*WIDE,-LONG]:[w*WIDE,LONG],[dx,dy]=e===0?[-1,(r()-.5)*3]:e===1?[(r()-.5)*3,-1]:[(r()-.5)*2.4,1],len=.005+.011*r()**2,[ox,oy]=outline(x*.97,y*.97);
  put(ox,oy,.001,a);const from:Vec=[a.x,a.y,a.z];put(ox+dx*len,oy+dy*len,-.003+.003*r(),a);fray(s,from,[a.x,a.y,a.z],i+90,{stuff:i%3?GREY:yarn,bind,thick:.0010,sag:.010});}
 // Two darns: somebody once thought the cloth was worth mending.
 for(const [cx,cy,w,h,turn] of [[-.118,.078,.030,.024,.14],[.112,-.074,.026,.032,-.20]] as const){
  const c=Math.cos(turn),n=Math.sin(turn),on=(a:number,b:number,up:number,out:THREE.Vector3)=>{const x=cx+a*c-b*n,y=cy+a*n+b*c;return put(x,y,lie(x,y)+THICK*.5+up,out);};
  s.net({nu:5,nv:4,exact:true,stuff:GREY,bind,occlusion:.3,at:(u,v,out)=>{const e=u===0||u===1||v===0||v===1;on((u*2-1)*w*(1+.05*Math.sin(v*7)),(1-v*2)*h*(1+.06*Math.sin(u*6)),e?-.001:.0024,out);},shade:(_p,u,v)=>.86+.2*Math.abs(Math.sin(u*17)*Math.sin(v*14))});
  const p=new THREE.Vector3(),z=new THREE.Vector3(),rows=s.many(7);for(let i=0;i<rows;i++){const b=mix(-.82,.82,i/Math.max(1,rows-1))*h,o=.15*(i%2?1:-1);on((-1.12+o)*w*.9,b,.0034,p);on((1.12+o)*w*.9,b+.002*Math.sin(i*3),.0034,z);s.strand([[p.x,p.y,p.z],[z.x,z.y,z.z]],.0011,.0011,{steps:1,flat:.6,stuff:{...SUSU,color:'#3d352d'},bind});}}
}

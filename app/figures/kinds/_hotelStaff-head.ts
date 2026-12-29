import * as THREE from 'three';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {face,line,mound} from '../relief.ts';

/** Smooth curve through values at given stops that never overshoots: every profile of this man is drawn with it. */
export const profile=(stops:readonly number[],values:readonly number[])=>{
 const n=stops.length,slope=(k:number)=>(values[k+1]-values[k])/(stops[k+1]-stops[k]),tangent=values.map((_,k)=>{if(!k)return slope(0);if(k===n-1)return slope(n-2);const a=slope(k-1),b=slope(k);return a*b<=0?0:2*a*b/(a+b);});
 return (x:number)=>{let i=0;while(i<n-2&&x>stops[i+1])i++;const h=stops[i+1]-stops[i],t=Math.max(0,Math.min(1,(x-stops[i])/h)),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*values[i]+(t3-2*t2+t)*tangent[i]*h+(3*t2-2*t3)*values[i+1]+(t3-t2)*tangent[i+1]*h;};
};
/** Middle of the head. Everything below is in centimetres from here: x to his own left, y up, z forward. */
export const HEAD:Vec=[0,1.605,.02];
export const EYE:Vec=[.031,1.621,.0835];
const SKIN:Stuff={color:'#b9ae9c',rough:.55,mottle:.3},HOLLOW:Stuff={color:'#a3978a',rough:.6,mottle:.3},LIPS:Stuff={color:'#8c6f62',rough:.48,mottle:.2},BLOOD:Stuff={color:'#a98f7e',rough:.5,mottle:.3},BEARD:Stuff={color:'#8d8578',rough:.7,mottle:.4},TIRED:Stuff={color:'#8a7a6e',rough:.5,mottle:.2},
 HAIR:Stuff={color:'#1a1512',rough:.28,grain:.44,mottle:.15},DRY:Stuff={color:'#1a1512',rough:.62,grain:.44,mottle:.15},BROW:Stuff={color:'#241d18',rough:.7,mottle:0},WHITE:Stuff={color:'#8f8a80',rough:.4,mottle:0},IRIS:Stuff={color:'#14110e',rough:.12,mottle:0},UMBER:Stuff={color:'#33251a',rough:.12,mottle:0},DARK:Stuff={color:'#120d0b',rough:.8,cavity:.35};

// Rows of the head from inside the collar to under the hair: height at the front, depth there, how much higher the same row runs at the side (the jaw climbs to the ear), and how pointed the row is.
const ROWS=[[0,-16.5,2.3,2,1],[2,-12.8,2.3,3,1],[4,-11.3,2.9,3.4,1],[5,-10.7,4.4,3.7,1.05],[7,-10.2,6.2,3.7,1.12],[9,-9.5,7.4,3.6,1.2],[12,-8.2,8,3.5,1.2],[14,-6.9,8.0,3.2,1.15],[16,-6,8.17,2.88,1.1],[19,-5.15,8.36,2.57,1.07],[21,-4.82,8.42,2.45,1.06],[24,-3.95,8.5,2.11,1.04],[26,-3.15,8.55,1.75,1.02],[32,-1.75,8.6,1.2,1],[37,.5,8.8,.3,1],[41,2.6,9.05,0,1],[45,4.3,9.1,0,1],[48,7,8.35,0,1],[50,8.8,7,0,1]] as const;
const column=(k:1|2|3)=>profile(ROWS.map(r=>r[0]),ROWS.map(r=>r[k])),LAST=50,front=column(2),height=column(1),climb=column(3),AXIS=-.6;
// How pointed the section is goes by the true height of a point: where rows run close together beside the mouth, anything drawn by row would leave a crease.
const point=profile(ROWS.map(r=>r[1]),ROWS.map(r=>r[4]));
// Width and depth behind are drawn by the height the row has reached there; drawn by row they would leave creases from mouth to ear.
const SIDE=[-14.5,-9.8,-7.9,-6.4,-4.7,-2.4,-.5,.8,2.6,4.3,7,8.8],broad=profile(SIDE,[5.6,5.25,5.2,5.42,6.02,6.72,7.25,7.45,7.5,7.38,6.75,5.75]),deep=profile(SIDE,[7.0,6.9,6.9,7.2,8.1,9.05,9.5,9.7,9.8,9.8,9.2,8.3]),wide=(row:number)=>broad(height(row)+climb(row)),back=(row:number)=>-deep(height(row)+climb(row));
/** The almond between the lids, seen from the front, by the angle around it: 0 at the outer corner, a quarter turn at the top. */
const almond=(t:number,side:number):[number,number]=>{const c=Math.cos(t),s=Math.sin(t);return [3.1+1.45*c,1.5+(s>0?.47*s**.80*(1-.20*c):-.37*(-s)**1.1*(1+.25*c))+(c<0?-.10*c*c:.02)+(side<0?.02:0)];};
/** 1 inside the field around an eye that is built as a net of its own. */
const lidField=(x:number,y:number)=>Math.hypot((Math.abs(x)-3.1)/2.15,(y-1.72)/1.32)<.8;
// What twenty years of nights have drawn: from nose to mouth and on to the jaw, across the forehead, at the corners of the eyes.
const FOLD=[[1.85,-2.1],[2.75,-3.0],[3.35,-4.0]] as const,JOWL=[[2.85,-5.0],[3.15,-5.9],[3.0,-6.9]] as const;
const worry=(x:number,y:number)=>line(x,y,[[-3.6,5.35],[-1.2,5.05],[1.4,5.12],[3.4,5.45]],.50,true)+.8*line(x,y,[[-2.6,6.45],[.2,6.2],[2.9,6.5]],.46,true)+.8*line(x,y,[[.55,4.0],[.42,2.9]],.34,true);
/** An ordinary tired man of forty-five. Nothing is mirrored: his right brow is 2 mm higher, his left cheek hangs lower. */
const relief=(x:number,y:number)=>{
 const m=Math.abs(x),left=x>0,brow=left?0:.2;
 let h=.34*mound(m,y,2.9,3.25+brow*.5,2.6,.95,-.05)+.18*mound(x,y,0,3.2,1.6,1.1)-.10*mound(x,y,0,5.4,5,1.2);
 // Sockets, the ball of the eye pushing the lids forward, the bags below them.
 h-=.78*mound(m,y,2.9,1.95,2.7,1.75);h-=.22*mound(m,y,1.55,1.75,1.0,1.3);h+=.46*mound(m,y,3.12,1.52,1.95,1.25);
 h+=.20*mound(m,y,3.0,.50,1.65,.55,.10)-.19*line(m,y,[[1.55,.75],[2.2,.0],[3.2,-.26],[4.3,.10]],.42)-.10*line(m,y,[[1.8,.4],[2.8,-.75],[3.5,-1.5]],.5,true);
 // Nose: a low bridge that widens to a soft tip, wings, and the shadowed step to the lip.
 const n=smooth(2.6,-1.8,y),under=smooth(-3.02,-2.5,y-.24*m),w=mix(.62,1.02,n**1.6)+.12*mound(x,y,.05,.35,1.6,.8),cx=.05*Math.sin(y);
 h+=mix(.42,1.55,n**.9)*under*smooth(3.4,1.8,y)*(.60*Math.exp(-(((x-cx)/w)**2)*1.3)+.40*Math.exp(-(((x-cx)/w)**2)*.30))+.10*mound(x,y,.04,.45,.8,.75)+.14*mound(x,y,.02,-1.8,1.0,.8);
 h+=under*.52*mound(m,y,1.30,-2.22,.80,.85)-.12*line(m,y,[[1.75,-1.55],[2.02,-2.12],[1.86,-2.7]],.30);
 // Cheekbone, hollow cheek, the fold from nose to mouth and the one from mouth to jaw.
 h+=.34*mound(m,y,4.7,-.35,2.6,1.7,-.25)-.33*mound(m,y,5.0,-3.6+(left?-.15:0),2.2,2.6)-.12*mound(m,y,6.3,3.4,1.6,1.9);
 h+=.22*mound(m,y,3.2,-2.6,1.6,1.8,.35)-.24*line(m,y,FOLD,.55,true)-.10*line(m,y,JOWL,.55,true)-.06*line(m,y,[[3.1,-5.3],[3.4,-6.2],[3.5,-7.2]],.6,true)+.12*mound(m,y,4.3,-6.2,1.3,1.4);
 // Mouth: the teeth behind it, the furrow under the nose, two lips and the line whose corners never come down.
 h+=.36*mound(x,y,0,-4.4,3.6,2.5)-.05*line(x,y,[[0,-3.05],[0,-4.15]],.36)+.025*line(m,y,[[.42,-3.1],[.5,-4.1]],.28);
 h+=.17*line(x,y,[[-1.9,-4.54],[-.6,-4.42],[0,-4.53],[.6,-4.42],[1.9,-4.52]],.46,true)+.22*line(x,y,[[-1.7,-5.12],[0,-5.32],[1.7,-5.10]],.56,true)-.20*line(x,y,SMILE,.22,true);
 h-=.07*mound(m,y,2.62,-4.62,.45,.6);h-=.30*mound(x,y,0,-6.3,2.4,.8);h+=.34*mound(x,y,.05,-8.25,2.0,1.65)-.05*line(x,y,[[.05,-7.9],[.02,-9.1]],.35);
 // Two lines on the forehead and one between the brows.
 return h-.085*worry(x,y);
};
const SMILE=[[-2.36,-4.69],[-1.9,-4.80],[-1,-4.82],[0,-4.77],[1,-4.83],[1.9,-4.78],[2.36,-4.65]] as const;
/** Point of the head on a row and a bearing: 0 faces forward, a quarter turn to his left. */
const spot=(row:number,a:number,out:THREE.Vector3,lift=0)=>{
 const s=Math.sin(a),c=Math.cos(a),y=height(row)+climb(row)*Math.min(1,1-c),x=wide(row)*Math.sign(s)*Math.abs(s)**point(y),z=AXIS+(c>0?front(row)-AXIS:AXIS-back(row))*c;
 // Skin of that age is not smooth; at the sides the columns stand too wide to show it. Height and shape of the features are drawn on the front view; they fade out towards the ears.
 const h=(c>0?relief(x,y)*smooth(.05,.4,c):0)+(.024*(noise(a*13+7,y*1.7,3)-.5)+.020*(noise(a*30,y*1.9,8)-.5))*smooth(.70,.90,c)+lift,k=Math.hypot(s*.55,c);out.set(x+h*s*.55/k,y,z+h*c/k);return out;
};
const world=(p:THREE.Vector3)=>p.multiplyScalar(.01).add(ORIGIN),ORIGIN=new THREE.Vector3(...HEAD);
/** The same surface asked by its front view: finds row and bearing of a point x, y. */
const onFace=(x:number,y:number,out:THREE.Vector3,lift=0)=>{
 let a=Math.asin(Math.max(-.99,Math.min(.99,x/7.4))),low=0,high=LAST;
 for(let k=0;k<4;k++){low=0;high=LAST;for(let i=0;i<18;i++){const m=(low+high)/2;if(height(m)+climb(m)*(1-Math.cos(a))<y)low=m;else high=m;}const e=point(y);a=Math.sign(x)*Math.asin(Math.min(.99,(Math.abs(x)/wide(low))**(1/e)));}
 return spot(low,a,out,lift);
};
const soft=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>mound(x,y,cx,cy,rx,ry);
const lipShape=(x:number,y:number)=>{const m=Math.abs(x)/2.35;if(m>=1)return 0;const mid=-4.83+.10*m*m,top=mid+.46*(1-m**1.8)*(1-.16*Math.exp(-((x/.35)**2))),low=mid-.58*(1-m**2);return smooth(top+.12,top-.10,y)*smooth(low-.16,low+.10,y);};
const cm=(p:THREE.Vector3)=>[(p.x-HEAD[0])*100,(p.y-HEAD[1])*100] as const;
const layer=(stuff:Stuff,cover:(x:number,y:number,p:THREE.Vector3)=>number):Layer=>[stuff,p=>p.z>HEAD[2]?cover(...cm(p),p):0];
const PAINT:readonly Layer[]=[
 layer(BEARD,(x,y)=>.80*smooth(-2.8,-4.3,y+.10*Math.abs(x)+.5*noise(x*3,y*3))*(1-smooth(.1,.9,lipShape(x,y)))),layer(HOLLOW,(x,y,p)=>Math.max(.55*smooth(.42,.75,noise(x*1.3+3,y*1.3+9,p.z*130)),.8*soft(Math.abs(x),y,5,-3.6,2.4,2.8),.8*soft(Math.abs(x),y,2.9,1.9,2.6,1.7),.7*soft(Math.abs(x),y,6.2,3.3,1.6,2),.8*smooth(-9.2,-10.4,y))),
 layer(BLOOD,(x,y)=>Math.max(.55*soft(x,y,0,-2.0,1.7,1.5),.30*soft(Math.abs(x),y,4.2,-1.0,2.2,1.6))),layer(TIRED,(x,y)=>.85*soft(Math.abs(x),y,2.95,.50,2.0,1.05)+.4*soft(Math.abs(x),y,1.6,1.5,.7,.8)),
 layer(BROW,(x,y)=>{const m=Math.abs(x),q=(m-1.35)/3.35,high=(x<0?.2:0)+3.18+.34*Math.sin(q*2.3)-.44*q*q;return .90*smooth(-.10,.08,q)*smooth(1.10,.8,q)*smooth(.62-.26*q,.10,Math.abs(y-high));}),layer(LIPS,(x,y)=>.95*lipShape(x,y)),layer(DARK,(x,y)=>Math.max(.92*line(x,y,SMILE,.22,true)*smooth(2.4,1.2,Math.abs(x)),.8*soft(Math.abs(x),y,.66,-2.66,.36,.24))),
];
/** How much light the hollows keep. A lamp held at the eye flattens a face; this is what it leaves of the sockets, the cheeks and the fold below the lip. */
const kept=(x:number,y:number)=>{const m=Math.abs(x);return (1-.40*soft(m,y,2.6,2.45,2.5,1.15))*(1-.34*soft(m,y,5.0,-3.3,2.1,2.7))*(1-.24*soft(m,y,6.3,3.3,1.5,2.1))*(1-.32*soft(x,y,0,-6.1,1.9,.75))*(1-.30*soft(m,y,2.15,-1.6,.8,1.7))*(1-.26*soft(m,y,2.9,-.15,2.0,.60))*(1-.22*worry(x,y))*(1-.20*line(m,y,JOWL,.6,true))*(1-.20*line(m,y,[[4.8,1.35],[5.6,1.0],[6.3,.3]],.5,true));};
/** Everything below the skull rests on the neck, and the neck on the collar. */
const SEAT:Bind=p=>{const [,y]=cm(p),back=smooth(.02,-.03,p.z-HEAD[2]),jaw=smooth(-12.8+4*back,-10.0+4*back,y),nape=smooth(-17,-13,y);return [['head',jaw],['neck',(1-jaw)*nape],['chest',(1-jaw)*(1-nape)]];};
// Bearings of the hairline and its height: a forehead that has begun to win at the temples, sideburns, a bay for the ear, a nape cut to a line.
const BEARING=[0,.18,.42,.60,.78,.92,1.02,1.10,1.20,1.30,1.40,1.47,1.56,1.75,1.95,2.06,2.16,2.30,2.6,Math.PI],HAIRLINE=[7.7,7.75,8.05,7.9,6.8,5.3,3.8,2.0,.5,-.5,-.6,1.2,3.0,3.3,2.2,-.3,-2.5,-4.4,-4.7,-4.75],hairline=profile(BEARING,HAIRLINE);
/** Skull under the hair as a direction from its middle. */
const skull=(d:THREE.Vector3,lift:number)=>{const e=2.5,h=Math.hypot(d.x,d.z)||1e-6,sx=d.x/h,sz=d.z/h,r=1/Math.hypot(sx/7.45,sz/(sz>0?9.8:9.2)),k=1/((h/r)**e+(Math.abs(d.y)/9.35)**e)**(1/e);return d.multiplyScalar(k+lift);};
const CROWN=1.55;

function hairCap(s:Sculpt,part:number,fine:number){
 const from=new THREE.Vector3(),to=new THREE.Vector3(),axis=new THREE.Vector3(),line=(b:number,out:THREE.Vector3)=>{const t=Math.min(1,Math.abs(b)/2.5);return out.set(part*mix(2.75,2.2,t),mix(8.35,9.3,Math.sin(Math.min(1,t*1.6)*Math.PI/2)),mix(6.6,-5.2,t));};
 // Columns run the way the comb went: from the parting over the skull to the hairline.
 const columns=profile([0,.10,.22,.34,.46,.5],[0,.55,1.05,1.5,2.3,Math.PI]),bearing=(u:number)=>{const h=u<.5?.5-u:u-.5;return (u<.5?-1:1)*columns(h);};
 s.net({nu:Math.round(62*fine),nv:Math.round(9*fine),closed:true,flip:true,stuff:HAIR,blend:[[DRY,(_p,u,v)=>.9*smooth(.42,.62,noise(u*230,4.4,v*1.5))],[HOLLOW,(_p,u,v)=>v<.02?.15+.55*noise(u*230,8.8):0]],bind:'head',shade:(_p,u,v)=>(1-.5*smooth(.93,1,v))*(.55+.9*noise(u*230,1.7)),at:(u,v,out)=>{
  const b=bearing(u),m=Math.abs(b),y=hairline(m)-(m<1.2?.22*noise(u*230,3.1):0);from.set(Math.sin(b),0,Math.cos(b));
  // Start of the lock on the skin, found on the head itself so that the edge lies close.
  const low=onHead(b,y,from),side=Math.sign(b*part)||1;low.y-=CROWN;line(m*(b*part>0?1.15:1),to);to.x+=side*part*.13;to.y-=CROWN;const r0=low.length();from.copy(low).divideScalar(r0);to.normalize();
  const angle=Math.acos(Math.min(1,from.dot(to))),w=smooth(0,1,v)*.35+v*.65;axis.copy(from);out.copy(from).multiplyScalar(Math.sin((1-w)*angle)).addScaledVector(to,Math.sin(w*angle)).divideScalar(Math.sin(angle)||1).normalize();
  const crop=smooth(1.3,1.9,m)*(1-smooth(.10,.55,v)),thick=mix(.60,.22,crop)*smooth(-.03,.50,v)+.30*Math.sin(Math.PI*v)*(b*part<0?1:.35),groove=.17*(noise(u*230+v*.9,part*3)-.5)*2*smooth(.0,.2,v)*(1-.75*crop);
  skull(out,0);const base=out.length();out.setLength(mix(r0,base,smooth(0,.22,v))+(v<.001?-.06:thick+groove-.62*smooth(.90,1,v)));out.y+=CROWN;world(out);}});
 // The line of scalp between, straight as the ruler it was cut along.
 const scalp=[.0,.12,.3,.5,.72,.95].map(t=>{line(t*2.5,to);to.y-=CROWN;to.normalize();skull(to,.20);to.y+=CROWN;world(to);return [to.x,to.y,to.z] as Vec;});
 s.strip(scalp,.0032,{across:[1,-.35*part,0],thick:.002,steps:5,stuff:HOLLOW,bind:'head'});
}
const onHead=(b:number,y:number,out:THREE.Vector3)=>{let low=0,high=LAST;const c=Math.min(1,1-Math.cos(b));for(let i=0;i<20;i++){const m=(low+high)/2;if(height(m)+climb(m)*c<y)low=m;else high=m;}return spot(low,b,out);};
/** Skin that the hair hides is left out. */
const covered=(a:number,y:number)=>{const m=Math.abs(a);return y>Math.max(hairline(Math.max(0,m-.14)),hairline(m),hairline(Math.min(Math.PI,m+.14)))+.45;};

export function head(s:Sculpt,part:number){
 // On phones the cells around the eye are larger, so more is cut away and the lids must reach farther.
 const fine=s.detail<1?.80:1,lidX=s.detail<1?2.32:2.15,lidY=s.detail<1?1.62:1.32,p=new THREE.Vector3(),q=new THREE.Vector3();
 // Bearings: a third of them on the width of the nose, few behind the ears.
 const turn=profile([0,.155,.31,.414,.5],[0,.272,.76,1.5,Math.PI]),bearing=(u:number)=>u<.5?-turn(.5-u):turn(u-.5),row=(v:number)=>v*LAST;
 s.net({nu:Math.round(50*fine),nv:Math.round(LAST*fine),closed:true,flip:true,stuff:SKIN,blend:PAINT,bind:SEAT,at:(u,v,out)=>{spot(row(v),bearing(u),out);const under=smooth(.1,.5,out.y-hairline(Math.abs(bearing(u))));out.x*=1-.05*under;out.z*=1-.05*under;if(out.z>0){const f=Math.hypot((Math.abs(out.x)-3.1)/lidX,(out.y-1.72)/lidY);out.z-=.09*smooth(1.12,.92,f);}world(out);},
  // The shaved nape is grey with stubble: from behind nothing on him is pale.
  shade:(at,u,v)=>{const [x,y]=cm(at),m=Math.abs(x);return u<.2||u>.8?1-.74*smooth(1.45,2.0,Math.abs(bearing(u))):kept(x,y)*(1-.30*soft(m,y,1.6,1.8,.8,1))*(1-.30*line(m,y,FOLD,.5,true))*(1-.50*smooth(-9.4,-10.8,height(row(v))))*(1-.42*smooth(.75,.05,hairline(Math.abs(bearing(u)))-y)*smooth(-3,-1,y));},
  cut:(u,v)=>{const a=bearing(u);spot(row(v),a,p);return covered(a,p.y)||p.z>0&&lidField(p.x,p.y);}});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  // Around each eye the net follows the lids: the edge turns in towards the ball, a crease lies above it.
  const rings=[0,0,.10,.24,.42,.66,1.0],count=rings.length-1;
  s.net({nu:Math.round(22*fine),nv:count,exact:true,closed:true,flip:d<0,stuff:SKIN,bind:'head',at:(u,v,out)=>{
   const j=Math.round(v*count),t=u*Math.PI*2,[ex,ey]=almond(t,d),ox=3.1+lidX*Math.cos(t),oy=1.72+lidY*Math.sin(t),x=mix(ex,ox,rings[j]),y=mix(ey,oy,rings[j]),up=Math.max(0,Math.sin(t));
   const fold=(j===2?.05:j===3?-.10*up**.6:j===4?.05*up:0)+(j===1?.03:0);onFace(d*x,y,out,fold);if(j===0){out.z-=.26;out.y-=.02*Math.sin(t);}world(out);},
   shade:(at,u,v)=>{const j=Math.round(v*count),up=Math.sin(u*Math.PI*2)>0;return (j===0?.30:j===1?(up?.34:.72):j===3&&up?.80:1)*kept(...cm(at));},blend:PAINT});
  // The ball is a dull white, turned a little outwards as the face is; the iris lies on it and hides under the upper lid.
  onFace(d*3.05,1.5,q);const depth=q.z-1.33,turned=d*.20,cos=Math.cos(turned),sin=Math.sin(turned);
  const ball=(x:number,y:number,r:number,out:THREE.Vector3)=>{const z=r*Math.sqrt(Math.max(0,1-(x/(r*1.22))**2-(y/r)**2));out.set(d*3.05+x*cos+z*sin,1.5+y,depth+z*cos-x*sin);world(out);};
  s.net({nu:Math.round(10*fine),nv:5,exact:true,flip:true,stuff:WHITE,bind:'eye'+k,occlusion:.35,shade:(_p,u,v)=>mix(1.05,.35,smooth(.45,.85,v))*(1-.55*(2*u-1)**2),at:(u,v,out)=>{ball((u-.5)*2.9,(-.56+v*1.12)*(1-.78*Math.abs(2*u-1)**3),1.23,out);}});
  s.net({nu:14,nv:3,exact:true,closed:true,flip:true,stuff:IRIS,blend:[UMBER,(_p,_u,v)=>v>.2&&v<.5?.8:0],bind:'eye'+k,occlusion:.2,at:(u,v,out)=>{const a=u*Math.PI*2,r=[.56,.49,.26,0][Math.round(v*3)];ball(Math.sin(a)*r-d*.18,Math.cos(a)*r+.05,v?1.265:1.22,out);}});
  // Brow: short hairs lying outwards in the shadow of their own roots; his right one is a touch higher.
  const higher=d<0?.2:0,many=s.many(13),ridge=(q:number):[number,number]=>[1.35+3.35*q,3.16+higher+.34*Math.sin(q*2.3)-.44*q*q];
  for(let i=0;i<many;i++){const q=i/many,hair=(q:number,dy:number,lift:number)=>{const [x,y]=ridge(q);return world(onFace(d*x,y+dy,p,lift)).toArray();},wild=noise(i*2.3,d)-.5;s.strand([hair(q-.01,mix(-.34,-.12,q)+.14*wild,.02),hair(q+.10,.04+.10*wild,.09),hair(q+.24,mix(.30,.02,q)+.12*wild,.02)],.0023,.0006,{steps:2,flat:.45,stuff:BROW,bind:'head'});}
  // Ears: a rolled rim, the shell inside it, a lobe that has grown with the years.
  const tilt=d*(Math.PI/2-.26);
  face(s,{at:[HEAD[0]+d*.0755,HEAD[1]+.002,HEAD[2]-.016],width:.0165,height:.0315,curve:-.001,rim:.007,turn:[-.02,tilt,d*.10],nu:9,nv:11,stuff:SKIN,bind:'head',edge:a=>1-.16*Math.max(0,-Math.cos(a))**1.5+.05*Math.max(0,Math.cos(a-.7)),
   relief:(x,y)=>{const b=x*d;return .0045*line(b,y,[[.011,-.006],[-.001,.016],[-.006,.028],[-.013,.018],[-.014,.0],[-.010,-.018]],.0055)-.0042*mound(b,y,.003,-.003,.008,.013)+.003*line(b,y,[[-.004,.018],[-.007,.004],[-.004,-.012],[.003,-.016]],.004)+.003*mound(b,y,.001,-.026,.009,.009)+.004*mound(b,y,.012,-.002,.005,.007);},
   blend:[[BLOOD,(_x,y)=>.35+.3*smooth(0,.03,Math.abs(y))]],shade:(x,y)=>1-.74*smooth(.72,.95,Math.hypot(x/.0165,y/.0315))*smooth(-.002,.006,x*d),hole:(x,y)=>.6*mound(x*d,y,.003,-.003,.008,.013)});
 }
 hairCap(s,part,fine);
}

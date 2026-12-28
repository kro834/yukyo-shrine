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
 HAIR:Stuff={color:'#1a1512',rough:.28,grain:.36,mottle:.15},BROW:Stuff={color:'#241d18',rough:.7,mottle:0},WHITE:Stuff={color:'#8f8a80',rough:.4,mottle:0},IRIS:Stuff={color:'#14110e',rough:.12,mottle:0},DARK:Stuff={color:'#120d0b',rough:.8,cavity:.35};

// Rows of the head from inside the collar to under the hair: height at the front, front and back of the midline, half
// width, how much higher the same row runs at the side (the jaw climbs to the ear), and how pointed the row is.
const ROWS=[[0,-18,3.0,-7.8,6.0,2.0,1],[2,-13.6,2.9,-7.4,5.7,3.0,1],[5,-11.9,3.5,-7.2,5.5,3.7,1],[7,-11.35,5.0,-7.3,5.45,4.1,1.05],[9,-10.85,6.7,-7.6,5.6,4.1,1.12],[11,-10.1,7.75,-8.0,5.8,4.0,1.2],[14,-8.7,8.2,-8.5,6.1,3.8,1.2],[17,-7.2,8.05,-8.8,6.35,3.6,1.15],[20,-6.2,8.25,-9,6.5,3.5,1.1],[23,-5.45,8.5,-9.1,6.62,3.4,1.07],[25,-5.12,8.5,-9.2,6.68,3.3,1.06],[29,-4.3,8.6,-9.3,6.85,2.9,1.04],[33,-3.2,8.65,-9.4,7.05,2.2,1.02],[37,-2.3,8.65,-9.5,7.25,1.7,1],[44,.5,8.8,-9.7,7.5,.4,1],[49,2.6,9.05,-9.8,7.5,0,1],[53,4.3,9.1,-9.8,7.38,0,1],[57,7,8.35,-9.2,6.75,0,1],[59,8.8,7.0,-8.3,5.75,0,1]] as const;
const column=(k:1|2|3|4|5|6)=>profile(ROWS.map(r=>r[0]),ROWS.map(r=>r[k])),LAST=59,front=column(2),back=column(3),wide=column(4),height=column(1),climb=column(5),point=column(6),AXIS=-.6;
const EDGE=.8;
/** The almond between the lids, seen from the front, by the angle around it: 0 at the outer corner, a quarter turn at the top. */
const almond=(t:number,side:number):[number,number]=>{const c=Math.cos(t),s=Math.sin(t);return [3.1+1.45*c,1.5+(s>0?.50*s**.85*(1-.16*c):-.31*(-s)**1.1*(1+.25*c))+(c<0?-.10*c*c:.02)+(side<0?.02:0)];};
/** 1 inside the field around an eye that is built as a net of its own. */
const lidField=(x:number,y:number,scale=1)=>Math.hypot((Math.abs(x)-3.1)/2.15,(y-1.72)/1.32)<scale;
/** An ordinary tired man of forty-five. Nothing is mirrored: his right brow is 2 mm higher, his left cheek hangs lower. */
const relief=(x:number,y:number)=>{
 const m=Math.abs(x),left=x>0,brow=left?0:.2;
 let h=.34*mound(m,y,2.9,3.25+brow*.5,2.6,.95,-.05)+.18*mound(x,y,0,3.2,1.6,1.1)-.10*mound(x,y,0,5.4,5,1.2);
 // Sockets, the ball of the eye pushing the lids forward, the bags below them.
 h-=.78*mound(m,y,2.9,1.95,2.7,1.75);h-=.22*mound(m,y,1.55,1.75,1.0,1.3);h+=.46*mound(m,y,3.12,1.52,1.95,1.25);
 h+=.13*mound(m,y,3.0,.52,1.6,.52,.10)-.13*line(m,y,[[1.55,.75],[2.2,.02],[3.2,-.22],[4.2,.12]],.42)-.10*line(m,y,[[1.8,.4],[2.8,-.75],[3.5,-1.5]],.5,true);
 // Nose: a low bridge that widens to a soft tip, wings, and the shadowed step to the lip.
 const n=smooth(2.6,-2.0,y),under=smooth(-3.22,-2.72,y-.10*m),w=mix(.62,1.02,n**1.6)+.12*mound(x,y,.05,.35,1.6,.8),cx=.05*Math.sin(y);
 h+=mix(.42,1.62,n**.9)*under*smooth(3.4,1.8,y)*Math.exp(-(((x-cx)/w)**2)*1.15)+.10*mound(x,y,.04,.45,.8,.75)+.16*mound(x,y,.02,-2.0,1.0,.8);
 h+=under*.72*mound(m,y,1.28,-2.48,.72,.82)-.16*line(m,y,[[1.75,-1.75],[2.02,-2.35],[1.86,-2.95]],.30);
 // Cheekbone, hollow cheek, the fold from nose to mouth and the one from mouth to jaw.
 h+=.34*mound(m,y,4.7,-.35,2.6,1.7,-.25)-.34*mound(m,y,5.0,-3.9+(left?-.15:0),2.2,2.7)-.12*mound(m,y,6.3,3.4,1.6,1.9);
 h+=.20*mound(m,y,3.2,-2.9,1.6,1.9,.35)-.20*line(m,y,[[1.85,-2.35],[2.75,-3.35],[3.42,-4.6],[3.55,-5.5]],.46,true)-.10*line(m,y,[[3.2,-5.3],[3.6,-6.6],[3.65,-7.9]],.5,true)+.10*mound(m,y,4.3,-6.6,1.3,1.5);
 // Mouth: the teeth behind it, the furrow under the nose, two lips and the line whose corners never come down.
 h+=.38*mound(x,y,0,-4.7,3.6,2.7)-.09*line(x,y,[[0,-3.25],[0,-4.45]],.34)+.05*line(m,y,[[.42,-3.3],[.5,-4.4]],.26);
 h+=.20*line(x,y,[[-2.5,-4.72],[-.6,-4.72],[0,-4.84],[.6,-4.72],[2.5,-4.70]],.50,true)+.26*line(x,y,[[-2.2,-5.42],[0,-5.68],[2.2,-5.40]],.60,true)-.30*line(x,y,SMILE,.26);
 h-=.14*(mound(m,y,3.0,-4.75,.55,.5));h-=.30*mound(x,y,0,-6.65,2.4,.8);h+=.36*mound(x,y,.05,-8.75,2.0,1.75)-.05*line(x,y,[[.05,-8.3],[.02,-9.6]],.35);
 // Two lines on the forehead and one between the brows.
 return h-.035*(line(x,y,[[-3.4,5.35],[-1.2,5.1],[1.4,5.15],[3.2,5.35]],.26,true)+line(x,y,[[-2.6,6.3],[.2,6.1],[2.9,6.35]],.24,true))-.05*line(x,y,[[.55,3.9],[.42,2.9]],.24,true);
};
const SMILE=[[-2.95,-4.80],[-2.3,-5.02],[-1,-5.13],[0,-5.10],[1,-5.14],[2.3,-5.00],[2.95,-4.77]] as const;
/** Point of the head on a row and a bearing: 0 faces forward, a quarter turn to his left. */
const spot=(row:number,a:number,out:THREE.Vector3,lift=0)=>{
 const s=Math.sin(a),c=Math.cos(a),y=height(row)+climb(row)*Math.min(1,1-c),x=wide(row)*Math.sign(s)*Math.abs(s)**point(row),z=AXIS+(c>0?front(row)-AXIS:AXIS-back(row))*c;
 // Height and shape of the features are drawn on the front view; they fade out towards the ears.
 const h=(c>0?relief(x,y)*smooth(.05,.4,c):0)+lift,k=Math.hypot(s*.55,c);out.set(x+h*s*.55/k,y,z+h*c/k);return out;
};
const world=(p:THREE.Vector3)=>p.multiplyScalar(.01).add(ORIGIN),ORIGIN=new THREE.Vector3(...HEAD);
/** The same surface asked by its front view: finds row and bearing of a point x, y. */
const onFace=(x:number,y:number,out:THREE.Vector3,lift=0)=>{
 let a=Math.asin(Math.max(-.99,Math.min(.99,x/7.4))),low=0,high=LAST;
 for(let k=0;k<4;k++){low=0;high=LAST;for(let i=0;i<18;i++){const m=(low+high)/2;if(height(m)+climb(m)*(1-Math.cos(a))<y)low=m;else high=m;}const e=point(low);a=Math.sign(x)*Math.asin(Math.min(.99,(Math.abs(x)/wide(low))**(1/e)));}
 return spot(low,a,out,lift);
};
const soft=(x:number,y:number,cx:number,cy:number,rx:number,ry:number)=>mound(x,y,cx,cy,rx,ry);
const lipShape=(x:number,y:number)=>{const m=Math.abs(x)/2.85;if(m>=1)return 0;const mid=-5.12+.34*m*m,top=mid+.46*(1-m**1.8)*(1-.16*Math.exp(-((x/.35)**2))),low=mid-.58*(1-m**2);return smooth(top+.12,top-.10,y)*smooth(low-.16,low+.10,y);};
const cm=(p:THREE.Vector3)=>[(p.x-HEAD[0])*100,(p.y-HEAD[1])*100] as const;
const layer=(stuff:Stuff,cover:(x:number,y:number,p:THREE.Vector3)=>number):Layer=>[stuff,p=>p.z>HEAD[2]?cover(...cm(p),p):0];
const PAINT:readonly Layer[]=[
 layer(BEARD,(x,y)=>.55*smooth(-3.0,-4.6,y+.10*Math.abs(x)+.5*noise(x*3,y*3))*(1-smooth(.1,.9,lipShape(x,y)))),layer(HOLLOW,(x,y)=>Math.max(.8*soft(Math.abs(x),y,5,-3.8,2.4,2.8),.8*soft(Math.abs(x),y,2.9,1.9,2.6,1.7),.7*soft(Math.abs(x),y,6.2,3.3,1.6,2),.8*smooth(-9.6,-11,y))),
 layer(BLOOD,(x,y)=>Math.max(.55*soft(x,y,0,-2.2,1.7,1.5),.30*soft(Math.abs(x),y,4.2,-1.0,2.2,1.6))),layer(TIRED,(x,y)=>.62*soft(Math.abs(x),y,2.95,.55,1.9,.95)+.4*soft(Math.abs(x),y,1.6,1.5,.7,.8)),
 layer(LIPS,(x,y)=>.85*lipShape(x,y)),layer(DARK,(x,y)=>Math.max(.92*line(x,y,SMILE,.15),.9*soft(Math.abs(x),y,.78,-2.98,.42,.30))),
];
/** Everything below the skull rests on the neck, and the neck on the collar. */
const SEAT:Bind=p=>{const [,y]=cm(p),back=smooth(.02,-.03,p.z-HEAD[2]),jaw=smooth(-13.4+4*back,-10.6+4*back,y),nape=smooth(-19,-14,y);return [['head',jaw],['neck',(1-jaw)*nape],['chest',(1-jaw)*(1-nape)]];};
// Bearings of the hairline and its height: a forehead that has begun to win at the temples, sideburns, a bay for the ear, a nape cut to a line.
const BEARING=[0,.18,.42,.60,.78,.92,1.02,1.10,1.20,1.30,1.40,1.47,1.56,1.75,1.95,2.06,2.16,2.30,2.6,Math.PI],HAIRLINE=[7.5,7.65,8.15,7.9,6.5,5.0,3.4,1.6,.1,-.9,-.9,1.4,3.3,3.5,2.4,-.2,-2.6,-4.7,-5.0,-5.05],hairline=profile(BEARING,HAIRLINE);
/** Skull under the hair as a direction from its middle. */
const skull=(d:THREE.Vector3,lift:number)=>{const e=2.5,h=Math.hypot(d.x,d.z)||1e-6,sx=d.x/h,sz=d.z/h,r=1/Math.hypot(sx/7.45,sz/(sz>0?9.8:9.2)),k=1/((h/r)**e+(Math.abs(d.y)/9.35)**e)**(1/e);return d.multiplyScalar(k+lift);};
const CROWN=1.55;

function hairCap(s:Sculpt,part:number,fine:number){
 const from=new THREE.Vector3(),to=new THREE.Vector3(),axis=new THREE.Vector3(),line=(b:number,out:THREE.Vector3)=>{const t=Math.min(1,Math.abs(b)/2.5);return out.set(part*mix(2.75,2.2,t),mix(8.35,9.3,Math.sin(Math.min(1,t*1.6)*Math.PI/2)),mix(6.6,-5.2,t));};
 // Columns run the way the comb went: from the parting over the skull to the hairline.
 const columns=profile([0,.10,.22,.34,.46,.5],[0,.55,1.05,1.5,2.3,Math.PI]),bearing=(u:number)=>{const h=u<.5?.5-u:u-.5;return (u<.5?-1:1)*columns(h);};
 s.net({nu:Math.round(58*fine),nv:Math.round(10*fine),closed:true,flip:true,stuff:HAIR,bind:'head',shade:(_p,u,v)=>mix(.62,1,smooth(0,.12,v))*(1-.5*smooth(.93,1,v))*(.8+.4*noise(u*190,1.7)),at:(u,v,out)=>{
  const b=bearing(u),m=Math.abs(b),y=hairline(m)-(m<2?.12*noise(u*140,3.1):0);from.set(Math.sin(b),0,Math.cos(b));
  // Start of the lock on the skin, found on the head itself so that the edge lies close.
  const low=onHead(b,y,from),side=Math.sign(b*part)||1;low.y-=CROWN;line(m*(b*part>0?1.15:1),to);to.x+=side*part*.13;to.y-=CROWN;const r0=low.length();from.copy(low).divideScalar(r0);to.normalize();
  const angle=Math.acos(Math.min(1,from.dot(to))),w=smooth(0,1,v)*.35+v*.65;axis.copy(from);out.copy(from).multiplyScalar(Math.sin((1-w)*angle)).addScaledVector(to,Math.sin(w*angle)).divideScalar(Math.sin(angle)||1).normalize();
  const crop=smooth(1.3,1.9,m)*(1-smooth(.10,.55,v)),thick=mix(.78,.26,crop)*smooth(-.02,.16,v)+.30*Math.sin(Math.PI*v)*(b*part<0?1:.35),groove=.11*(noise(u*150+v*1.4,part*3)-.5)*2*smooth(.05,.2,v)*(1-.7*crop);
  skull(out,0);const base=out.length();out.setLength(mix(r0,base,smooth(0,.22,v))+(v<.001?-.12:thick+groove-.62*smooth(.90,1,v)));out.y+=CROWN;world(out);}});
 // The line of scalp between, straight as the ruler it was cut along.
 const scalp=[.0,.12,.3,.5,.72,.95].map(t=>{line(t*2.5,to);to.y-=CROWN;to.normalize();skull(to,.20);to.y+=CROWN;world(to);return [to.x,to.y,to.z] as Vec;});
 s.strip(scalp,.0032,{across:[1,-.35*part,0],thick:.002,steps:8,stuff:HOLLOW,bind:'head'});
}
const onHead=(b:number,y:number,out:THREE.Vector3)=>{let low=0,high=LAST;const c=Math.min(1,1-Math.cos(b));for(let i=0;i<20;i++){const m=(low+high)/2;if(height(m)+climb(m)*c<y)low=m;else high=m;}return spot(low,b,out);};
/** Skin that the hair hides is left out. */
const covered=(a:number,y:number)=>y>hairline(Math.abs(a))+.75;

export function head(s:Sculpt,part:number){
 const fine=s.detail<1?.86:1,p=new THREE.Vector3(),q=new THREE.Vector3();
 // Bearings: a third of them on the width of the nose, few behind the ears.
 const turn=profile([0,.155,.31,.414,.5],[0,.272,.76,1.5,Math.PI]),bearing=(u:number)=>u<.5?-turn(.5-u):turn(u-.5),row=(v:number)=>v*LAST;
 s.net({nu:Math.round(58*fine),nv:Math.round(LAST*fine),closed:true,flip:true,stuff:SKIN,blend:PAINT,bind:SEAT,at:(u,v,out)=>{world(spot(row(v),bearing(u),out));},
  shade:(at,u,v)=>{const [x,y]=cm(at),m=Math.abs(x);return u<.2||u>.8?1:(1-.30*soft(m,y,1.6,1.8,.8,1))*(1-.25*line(m,y,[[1.85,-2.35],[2.75,-3.35],[3.42,-4.6]],.25,true))*(1-.35*smooth(-10.4,-11.3,height(row(v))));},
  cut:(u,v)=>{const a=bearing(u);spot(row(v),a,p);return covered(a,p.y)||p.z>0&&lidField(p.x,p.y,EDGE);}});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  // Around each eye the net follows the lids: the edge turns in towards the ball, a crease lies above it.
  const rings=[0,0,.10,.24,.42,.66,1.0],count=rings.length-1;
  s.net({nu:Math.round(26*fine),nv:count,exact:true,closed:true,flip:d<0,stuff:SKIN,bind:'head',at:(u,v,out)=>{
   const j=Math.round(v*count),t=u*Math.PI*2,[ex,ey]=almond(t,d),ox=3.1+2.15*Math.cos(t),oy=1.72+1.32*Math.sin(t),x=mix(ex,ox,rings[j]),y=mix(ey,oy,rings[j]),up=Math.max(0,Math.sin(t));
   const fold=(j===2?.05:j===3?-.10*up**.6:j===4?.05*up:0)+(j===1?.03:0);onFace(d*x,y,out,fold);if(j===0){out.z-=.26;out.y-=.02*Math.sin(t);}world(out);},
   shade:(_p,u,v)=>{const j=Math.round(v*count),up=Math.sin(u*Math.PI*2)>0;return j===0?.30:j===1?(up?.34:.72):j===3&&up?.80:1;},blend:PAINT});
  // The ball is a flat dull white; the iris sits on it as a disc and hides under the upper lid.
  onFace(d*3.1,1.5,q);const depth=q.z-1.36;
  const ball=(x:number,y:number,r:number,out:THREE.Vector3)=>{out.set(d*3.1+x,1.5+y,depth+r*Math.sqrt(Math.max(0,1-(x/1.72)**2-(y/r)**2)));world(out);};
  s.net({nu:Math.round(12*fine),nv:6,exact:true,flip:true,stuff:WHITE,bind:'eye'+k,occlusion:.35,shade:(_p,_u,v)=>mix(1.05,.35,smooth(.45,.85,v)),at:(u,v,out)=>{ball((u-.5)*3.2,(v-.5)*2.0,1.25,out);}});
  s.net({nu:14,nv:3,exact:true,closed:true,flip:true,stuff:IRIS,bind:'eye'+k,occlusion:.2,at:(u,v,out)=>{const t=u*Math.PI*2,r=[.62,.52,.30,0][Math.round(v*3)];ball(Math.sin(t)*r-d*.06,Math.cos(t)*r+.06,v?1.29:1.24,out);}});
  // Brow: short hairs laid outwards, denser at the nose; his right one is a touch higher.
  const higher=d<0?.2:0,many=s.many(11);
  for(let i=0;i<many;i++){const t=(i+.5)/many,x=1.35+3.4*t,y=3.28+higher+.42*Math.sin(t*2.2)-.30*t*t,len=.75+.35*noise(i*2.3,d),a=onFace(d*x,y-.16+.1*noise(i,4),p,.02);const start=world(a).toArray();onFace(d*(x+len*.55),y+.10*(1-t)+.04,p,.13);const mid=world(p).toArray();onFace(d*(x+len),y+.16*(1-2*t),p,.03);s.strand([start,mid,world(p).toArray()],.0021,.0004,{steps:2,flat:.5,stuff:BROW,bind:'head'});}
  // Ears: a rolled rim, the shell inside it, a lobe that has grown with the years.
  const tilt=d*(Math.PI/2-.36);
  face(s,{at:[HEAD[0]+d*.0785,HEAD[1]+.004,HEAD[2]-.018],width:.0175,height:.0325,curve:-.001,rim:.007,turn:[-.02,tilt,d*.10],nu:Math.round(10*fine),nv:Math.round(13*fine),stuff:SKIN,bind:'head',edge:a=>1-.16*Math.max(0,-Math.cos(a))**1.5+.05*Math.max(0,Math.cos(a-.7)),
   relief:(x,y)=>{const b=x*d;return .0045*line(b,y,[[.011,-.006],[-.001,.016],[-.006,.028],[-.013,.018],[-.014,.0],[-.010,-.018]],.0055)-.0060*mound(b,y,.002,-.003,.009,.014)+.003*line(b,y,[[-.004,.018],[-.007,.004],[-.004,-.012],[.003,-.016]],.004)+.003*mound(b,y,.001,-.026,.009,.009)+.004*mound(b,y,.012,-.002,.005,.007);},
   blend:[[BLOOD,(_x,y)=>.35+.3*smooth(0,.03,Math.abs(y))]],hole:(x,y)=>.75*mound(x*d,y,.003,-.003,.006,.010)});
 }
 hairCap(s,part,fine);
}

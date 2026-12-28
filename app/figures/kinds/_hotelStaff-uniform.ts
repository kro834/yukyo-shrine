import * as THREE from 'three';
import {KURO} from '../palette.ts';
import {mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {profile} from './_hotelStaff-head.ts';

/** The uniform of 夜勤の係員: a closed jacket with set-in sleeves, trousers with a crease, polished shoes. */
const CLOTH:Stuff={color:'#1d2421',rough:.76,weave:.7,mottle:.35},TROUSER:Stuff={color:'#1b1f1e',rough:.80,weave:.7,mottle:.4},SEAM:Stuff={color:'#121715',rough:.85,weave:.5},BRASS:Stuff={color:'#5e4a24',rough:.5,metal:.6,mottle:.5},PLATE:Stuff={color:'#6e5a30',rough:.2,metal:.55,mottle:.15},
 SHOE:Stuff={color:'#14110f',rough:.22,mottle:.2},SOLE:Stuff={color:'#0f0d0c',rough:.7};
export const COTTON:Stuff={color:'#c4bba8',rough:.95,weave:.5,mottle:.25};
/** Hip, knee and ankle: a leg long enough to step out without the pelvis sinking. */
export const HIP=.905,KNEE=.485,ANKLE=.078,LEG=HIP-ANKLE,FOOT=.063,PELVIS=.90;
export const SHOULDER:Vec=[.166,1.372,-.008],ELBOW:Vec=[.206,1.082,-.016],WRIST:Vec=[.066,1.030,.152];
/** Left lies on right: the wrists rest at different depths. */
export const OVER={L:.011,R:-.006} as const;

// The jacket as a surface that buttons, plate and seams can be laid on: half width, front and back of the midline by height.
// The shoulders fall away from the collar like those of a man who has stood for a long time; the padding holds them out at the end.
const Y=[.815,.86,.92,1.0,1.1,1.2,1.3,1.35,1.385,1.41,1.435,1.455,1.470],girth=profile(Y,[.176,.175,.172,.169,.168,.169,.173,.175,.172,.159,.127,.088,.0580]),square=profile(Y,[.86,.86,.86,.84,.80,.76,.72,.72,.76,.82,.88,.92,.95]),chestLine=profile(Y,[.136,.137,.131,.121,.121,.126,.121,.112,.102,.091,.078,.066,.0515]),backLine=profile(Y,[-.130,-.132,-.126,-.109,-.105,-.113,-.123,-.123,-.118,-.109,-.096,-.081,-.0625]);
/** Drag of the cloth: from each armpit towards the buttons and down the back, a break at the belt where he bends every night.
 * Each is a soft ridge with a hollow below it; left and right do not match. By bearing and height, in millimetres. */
const DRAGS:readonly (readonly [number,number,number,number,number,number])[]=[[.95,1.235,.16,1.150,.021,8.5],[1.10,1.165,.34,1.075,.020,6],[-.98,1.225,-.20,1.120,.022,9.5],[-1.10,1.140,-.40,1.070,.019,6],[1.15,1.045,.30,.985,.021,6],[-1.2,1.060,-.24,1.005,.022,7.5],[-1.1,.985,-.45,.935,.020,4.5],
 [2.02,1.245,2.75,1.120,.024,9],[-2.02,1.250,-2.60,1.150,.022,8],[2.1,1.10,3.0,1.040,.022,8.5],[-2.05,1.115,-2.90,1.070,.021,7],[2.2,1.02,2.9,.975,.020,5],[-2.2,1.035,-2.8,.995,.020,5]];
const drag=(a:number,y:number)=>{let h=0;for(const [a0,y0,a1,y1,w,k] of DRAGS){const q=(a-a0)/(a1-a0);if(q<-.12||q>1.12)continue;const off=(y-mix(y0,y1,q)+.010*Math.sin(Math.PI*q))/w;if(off>3||off<-4)continue;h+=k*Math.sin(Math.PI*Math.min(1,Math.max(0,(q+.12)/1.24)))*(Math.exp(-off*off)-.6*Math.exp(-((off+1.5)**2)));}return h*.001;};
/** The unrest of worn cloth between those drags. */
const wear=(a:number,y:number)=>.0045*(noise(a*1.7+9,y*13+Math.abs(Math.sin(a))*5)-.5);
const onJacket=(a:number,y:number,off:number,out:THREE.Vector3)=>{const s=Math.sin(a),c=Math.cos(a),f=chestLine(y),b=backLine(y);return out.set((girth(y)+off)*Math.sign(s)*Math.abs(s)**square(y),y,(c>0?f+off:-b+off)*Math.sign(c)*Math.abs(c)**(square(y)+.04));};
/** The armhole, a ring on the side of the jacket: 1 on its seam, less inside. */
const HOLE_Y=1.317,HOLE_Z=-.012,TALL=.082,DEEP=.082,armhole=(p:THREE.Vector3)=>Math.abs(p.x)<.08?9:Math.hypot((p.y-HOLE_Y)/TALL,(p.z-HOLE_Z)/DEEP);
/** How much the cloth at the seam goes with the arm. Jacket and sleeve share it, so the seam never opens and never shows an edge. */
const PULL=.24;
// The whole jacket hangs from the back, nothing of it from the hips: the pelvis works inside it, and the cloth behind the
// clasped gloves stays where it is.
const TRUNK:Bind=p=>{
 const hang=smooth(.955,.85,p.y),front=smooth(-.05,.05,p.z),chest=smooth(1.13,1.27,p.y),arm=PULL*smooth(2.1,1,armhole(p));
 return [['flapF',hang*front],['flapB',hang*(1-front)],['spine',(1-hang)*(1-chest)*(1-arm)],['chest',chest*(1-arm)],[p.x>0?'armL':'armR',arm]];
};
export function jacket(s:Sculpt,buttons:number,fine:number){
 const p=new THREE.Vector3(),q=new THREE.Vector3(),at=(a:number,y:number,off:number):Vec=>{onJacket(a,y,off+drag(a,y)+wear(a,y),p);return [p.x,p.y,p.z];};
 // The hem is turned in: the net begins inside, comes round the edge and climbs to the collar. Its columns stand close where
 // one sees him and wide under the arms.
 const rows=profile([0,.045,.08,.115,.33,.60,.76,1],[.90,.83,.815,.83,1.0,1.24,1.36,1.470]),side=Math.sqrt(s.detail),nu=Math.round(34*fine*side),nv=Math.round(24*fine*side),bearing=(u:number)=>{const x=(u-.5)*Math.PI*2;return x-.17*Math.sin(2*x);};
 const surface=(u:number,v:number,out:THREE.Vector3)=>{
  const a=bearing(u),y=rows(v),inside=smooth(.09,.045,v);onJacket(a,y,-.011*inside+(wear(a,y)+drag(a,y))*smooth(.1,.2,v)*smooth(1.46,1.42,y),out);
  // Left over right, as living men button it.
  if(!inside&&a>-.10&&a<1.2)out.z+=.0028*smooth(1.2,.9,a);return out;
 };
 s.net({nu,nv,exact:true,closed:true,flip:true,stuff:CLOTH,bind:TRUNK,blend:[KURO,(_p,_u,v)=>v<.05?1:0],at:surface,
  // Behind the seam of a sleeve there is nothing to see.
  cut:(u,v)=>{let most=0;for(const i of [-.5,.5])for(const j of [-.5,.5])most=Math.max(most,armhole(surface(Math.min(1,Math.max(0,u+i/nu)),v+j/nv,q)));return most<.97;},
  // Where the arms lie against him and the gloves against his belly the cloth is in shadow under any lamp.
  shade:(q,u)=>{const a=bearing(u),side=Math.abs(Math.sin(a)),ring=armhole(q);return (1-.55*smooth(.84,.985,side)*smooth(1.30,1.22,q.y)*smooth(.95,1.05,q.y))*(1-.42*Math.max(0,1-(q.x/.125)**2-((q.y-.985)/.075)**2)*smooth(.08,.11,q.z))*(1-.25*smooth(1.08,1.0,ring))*(1-.18*smooth(.40,.90,noise(a*1.7+9,q.y*13+side*5)))*(1+.26*Math.tanh(drag(a,q.y)*190-.35));}});
 const edge=[1.45,1.40,1.30,1.18,1.05,.93,.818].map(y=>at(-Math.asin((.021/girth(y))**(1/.86)),y,.002));s.strand(edge,.0028,.0028,{steps:12,flat:.6,stuff:CLOTH,bind:TRUNK});
 s.strand([1.44,1.40,1.36,1.28,1.2,1.1,1.0,.92,.86,.82].map(y=>at(Math.PI,y,.0014)),.0022,.0022,{steps:12,flat:.5,stuff:SEAM,bind:TRUNK});
 for(let i=0;i<buttons;i++){const y=1.392-i*.372/(buttons-1);onJacket(.0,y,.0035,p);onJacket(0,y+.01,.0035,q);s.ball([.004+.0015*noise(i*3.1,2),y,p.z+.0030],[.0105,.0055,.0105],{around:8,steps:3,turn:[Math.PI/2-Math.atan2(q.z-p.z,.01),0,0],stuff:BRASS,bind:TRUNK});}
 // His name plate. Polished every night, and nothing on it.
 onJacket(.62,1.285,.006,p);s.slab([p.x,p.y,p.z],[.070,.018,.0035],{bevel:.0012,turn:[-.03,.50,-.02],stuff:PLATE,bind:TRUNK});
 // Stand collar with a rounded gap at the throat, and 3 mm of a clean inner one.
 const collar=(top:number,r:number,thick:number,stuff:Stuff,gap:number)=>s.net({nu:Math.round((stuff===COTTON?14:20)*fine),nv:5,exact:true,stuff,bind:'chest',flip:true,shade:p=>stuff===COTTON?1-.78*smooth(.012,-.012,p.z):1,at:(u,v,out)=>{
  const j=Math.round(v*5),a=gap+(Math.PI*2-gap*2)*(u-Math.sin(u*Math.PI*2)*.12),back=(1-Math.cos(a))/2,h=[0,.6,1,1,.6,.1][j],w=j<3?thick:0,round=1-.30*smooth(.06,.0,Math.min(u,1-u))*(h>.9?1:0);
  out.set(Math.sin(a)*(r+w),mix(1.444,1.464,back)+top*h*round,-.004+Math.cos(a)*(r+w-.0025));}});
 collar(.040,.0605,.0045,CLOTH,.07);collar(.0430,.0585,.0012,COTTON,.10);
}
// The arm he always holds bent, hands clasped before him: middle of the sleeve and its half widths, outer to inner side and front to back.
const ARM=[0,.16,.34,.50,.60,.70,.85,1],armX=profile(ARM,[.191,.195,.198,.1995,.194,.170,.119,.079]),armY=profile(ARM,[1.248,1.195,1.132,1.084,1.058,1.048,1.039,1.032]),armZ=profile(ARM,[-.012,-.013,-.015,-.010,.016,.050,.106,.142]),across=profile(ARM,[.0500,.0495,.0470,.0475,.0465,.0445,.0405,.0375]),through=profile(ARM,[.0555,.0515,.0465,.0445,.0440,.0425,.0390,.0365]);
/** A sleeve set into the armhole: it starts on the seam in the surface of the jacket, falls over the shoulder and runs in one
 * piece down to the cuff and round its edge into the lining. */
export function sleeve(s:Sculpt,k:string,d:number,fine:number){
 const CAP=[0,.07,.26,.50,.76],side=Math.sqrt(s.detail),down=Math.round(15*fine*side),count=CAP.length+down+3,around=Math.round(15*fine*side);
 // Frames down the arm, carried along without twist: a points away from the body, b to the front.
 const middle=(t:number,out:THREE.Vector3)=>out.set(armX(t),armY(t),armZ(t)),stops=Array.from({length:down+1},(_,i)=>{const q=i/down;return q+.055*Math.sin(q*Math.PI*2);}),frames:{o:THREE.Vector3;a:THREE.Vector3;b:THREE.Vector3}[]=[],last=new THREE.Vector3(),now=new THREE.Vector3(),ahead=new THREE.Vector3(),a=new THREE.Vector3(1,0,0),turn=new THREE.Quaternion();
 stops.forEach((t,i)=>{middle(Math.min(1,t+.02),ahead);middle(Math.max(0,t-.02),now);now.subVectors(ahead,now).normalize();if(i)a.applyQuaternion(turn.setFromUnitVectors(last,now));a.addScaledVector(now,-a.dot(now)).normalize();last.copy(now);frames.push({o:middle(t,new THREE.Vector3()),a:a.clone(),b:new THREE.Vector3().crossVectors(a,now).negate()});});
 if(frames[0].b.z<0)frames.forEach(f=>f.b.negate());
 /** Folds of the cloth on the arm: it hangs in long slack waves from the shoulder and is pushed together inside the elbow. */
 const fold=(t:number,g:number)=>{const bent=Math.exp(-(((t-.52)/.13)**2)),inner=.5+.5*Math.cos(g-2.35),wave=noise(g/Math.PI*2.2+t*3.1+d*4+20,t*3.2+d*7+9)+.5*noise(g/Math.PI*4+t*5+d,t*7+d*3+31);return .011*(wave-.75)*smooth(-.35,.15,t)*smooth(1,.86,t)+bent*(.0075*Math.sin(t*64+Math.cos(g)*1.1+d)*inner**1.5-.004*inner);};
 const ring=(t:number,f:{o:THREE.Vector3;a:THREE.Vector3;b:THREE.Vector3},g:number,off:number,out:THREE.Vector3)=>{const h=off+fold(t,g);return out.copy(f.o).addScaledVector(f.a,Math.cos(g)*(across(t)+h)).addScaledVector(f.b,Math.sin(g)*(through(t)+h));};
 const P0=new THREE.Vector3(),P1=new THREE.Vector3(),P2=new THREE.Vector3(),P3=new THREE.Vector3(),rowOf=(v:number)=>Math.round(v*count),along=(j:number)=>stops[Math.min(down,Math.max(0,j-CAP.length))];
 /** The jacket at a bearing round the armhole; `e` 1 lies on the seam, less towards the middle of the hole. */
 const seam=(g:number,e:number,out:THREE.Vector3)=>{
  const y=HOLE_Y+TALL*e*Math.cos(g),z=HOLE_Z+DEEP*e*Math.sin(g),deep=z>0?chestLine(y):-backLine(y),c=Math.min(1,Math.abs(z)/deep)**(1/(square(y)+.04));return out.set(girth(y)*Math.sqrt(1-c*c)**square(y)+.0010,y,z);
 };
 s.net({nu:around,nv:count,exact:true,closed:true,flip:d>0,stuff:CLOTH,blend:[KURO,(_p,_u,v)=>rowOf(v)>CAP.length+down+1?1:0],
  bind:(_p,_u,v)=>{const j=rowOf(v),arm=j<CAP.length?mix(PULL,.93,smooth(0,1.15,CAP[j])):1,t=along(j),f=j<CAP.length?0:smooth(.40,.64,t);return [['chest',1-arm],['arm'+k,arm*(1-f)],['fore'+k,arm*f]];},
  shade:(_p,u,v)=>{const j=rowOf(v),g=u*Math.PI*2,t=j<CAP.length?-.3*(1-CAP[j]):along(j),inner=.5-.5*Math.cos(g);if(!j)return .62;return (1-.45*inner**3*smooth(-.1,.1,t)*smooth(.62,.45,t))*(1+Math.max(-.42,Math.min(.10,fold(t,g)*62)));},
  at:(u,v,out)=>{
   const j=rowOf(v),g=u*Math.PI*2;
   if(j<CAP.length){
    const t=CAP[j],up=.5+.5*Math.cos(g),front=Math.sin(g);seam(g,1,P0);ring(0,frames[0],g,0,P3);
    // It leaves the seam in the direction the jacket had there, so breast, shoulder and arm are one surface.
    seam(g,.88,P1);P1.sub(P0).normalize().multiplyScalar(mix(.012,.040,Math.max(up,Math.abs(front)))).add(P0);P2.copy(P3).add(out.set(0,mix(.008,.098,up),0));
    out.copy(P0).multiplyScalar((1-t)**3).addScaledVector(P1,3*t*(1-t)**2).addScaledVector(P2,3*t*t*(1-t)).addScaledVector(P3,t**3);const slack=fold(-.3*(1-t),g)*smooth(0,.5,t);out.x+=slack*Math.cos(g);out.z+=slack*Math.sin(g);
   }else{const end=j-CAP.length-down;if(end<=0)ring(along(j),frames[j-CAP.length],g,0,out);else ring([1,1,.93,.80][end],frames[Math.max(0,down-[0,0,1,2][end])],g,-[0,.0035,.0065,.0065][end],out);}
   out.x*=d;}});
}
export function leg(s:Sculpt,k:string,d:number,fine:number){
 const bind:Bind=p=>{const hip=smooth(p.z<0?.80:.855,p.z<0?.93:.925,p.y),thigh=smooth(KNEE-.05,KNEE+.05,p.y);return [['hips',hip],['thigh'+k,(1-hip)*thigh],['shin'+k,(1-hip)*(1-thigh)]];};
 s.loft([{at:[d*.063,.10,.004],rx:.053,rz:.064},{at:[d*.063,.050,.008],rx:.059,rz:.073},{at:[d*.063,.042,.009],rx:.0635,rz:.078},{at:[d*.063,.055,.009],rx:.065,rz:.0795},{at:[d*.063,.25,-.004],rx:.0655,rz:.074},{at:[d*.065,KNEE,.004],rx:.070,rz:.075},{at:[d*.070,.70,-.003],rx:.076,rz:.086},{at:[d*.072,.82,-.012],rx:.085,rz:.093},{at:[d*.070,.90,-.018],rx:.088,rz:.092},{at:[d*.063,.955,-.022],rx:.082,rz:.080}],
  {around:Math.round(13*fine),steps:Math.round(18*fine),level:true,stuff:TROUSER,bind,blend:[KURO,(_p,_u,v)=>v<.05?1:0],shade:p=>1-.45*smooth(.030,.002,d*p.x)*smooth(.06,.2,p.y),push:(p,u,v)=>{
   // The pressed crease, front and back; above the shoe the cloth breaks once.
   const fold=Math.abs(Math.cos(u*Math.PI*2))**14*smooth(.86,.6,v);p.z+=Math.sign(p.z)*.0075*fold;if(p.y<.2){const front=smooth(-.03,.06,p.z);p.y+=.008*front*smooth(.12,.05,p.y);p.z+=.006*front*Math.sin(p.y*46)*smooth(.2,.1,p.y);}}});
 const last=(z:number,w:number,h:number,x=0)=>({at:[d*(.064+x),.009+h/2,z] as Vec,rx:w,rz:h/2,round:.82});
 s.loft([last(-.067,.020,.046),last(-.058,.029,.062),last(-.02,.033,.082),last(.042,.036,.076),last(.085,.042,.056,.001),last(.126,.0455,.043,.003),last(.158,.039,.036,.001),last(.176,.025,.029,-.002),last(.183,.009,.018,-.003)],{around:9,steps:Math.round(10*fine),stuff:SHOE,bind:'foot'+k,ends:[true,true],push:p=>{p.y=Math.max(p.y,.009);}});
 const sole=(z:number,w:number,x=0)=>({at:[d*(.064+x),.006,z] as Vec,rx:w,rz:.006,round:.1});
 s.loft([sole(-.071,.021),sole(-.060,.031),sole(-.02,.034),sole(.042,.0345),sole(.085,.0435,.001),sole(.126,.0475,.003),sole(.158,.041,.001),sole(.178,.027,-.002),sole(.186,.010,-.003)],{around:5,steps:8,stuff:SOLE,bind:'foot'+k,ends:[true,true]});
}

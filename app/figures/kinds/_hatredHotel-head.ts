import * as THREE from 'three';
import {mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound,pit} from '../relief.ts';

/** A column of measures read smoothly: pairs of height and value, lowest first. */
export const measure=(...rows:readonly (readonly [number,number])[])=>{
 const n=rows.length,slope=(i:number)=>(rows[i+1][1]-rows[i][1])/(rows[i+1][0]-rows[i][0]),tangent=(i:number)=>{if(!i)return slope(0);if(i===n-1)return slope(n-2);const a=slope(i-1),b=slope(i);return a*b<=0?0:2*a*b/(a+b);};
 return (x:number)=>{if(x<=rows[0][0])return rows[0][1];if(x>=rows[n-1][0])return rows[n-1][1];let i=0;while(x>rows[i+1][0])i++;const h=rows[i+1][0]-rows[i][0],t=(x-rows[i][0])/h,u=t*t,w=u*t;return (2*w-3*u+1)*rows[i][1]+(w-2*u+t)*tangent(i)*h+(3*u-2*w)*rows[i+1][1]+(w-u)*tangent(i+1)*h;};
};
/** Nets with rows of their own choosing are exact, so phones get their share here instead of in `Sculpt`. */
export const part=(s:Sculpt,count:number,least=2)=>Math.max(least,Math.round(count*(s.detail<1?.66:1)));
/** The same for nets that `Sculpt` thins out by itself: phones carry a little less than their plain share. */
export const few=(s:Sculpt,count:number)=>s.detail<1?count*.88:count;

/** Middle of the head. Everything below is measured from it: x to his left, y up, z forward. */
const HEAD:Vec=[0,1.76,.02];
const SKIN:Stuff={color:'#b9ae9c',rough:.55,mottle:.22},HOLLOW:Stuff={color:'#a3978a',rough:.60,mottle:.3},TIRED:Stuff={color:'#857669',rough:.52},LIP:Stuff={color:'#8c6f62',rough:.48},SHAVEN:Stuff={color:'#8f877c',rough:.62},
 HAIR:Stuff={color:'#3a3835',rough:.42,grain:.42},ROOTS:Stuff={color:'#4d4944',rough:.62},LID:Stuff={color:'#6d5a4f',rough:.42},
 WHITE:Stuff={color:'#8f8a80',rough:.34},IRIS:Stuff={color:'#14110e',rough:.12};

const wide=measure([-.175,.047],[-.128,.046],[-.118,.0475],[-.100,.0515],[-.085,.0555],[-.070,.0590],[-.050,.0628],[-.030,.0668],[-.010,.0705],[.010,.0728],[.030,.0722],[.050,.0728],[.070,.0704],[.088,.0628],[.102,.0510],[.112,.0375],[.118,.0220],[.121,.0040]),
 front=measure([-.175,.034],[-.130,.040],[-.119,.0680],[-.112,.0775],[-.101,.0800],[-.088,.0752],[-.070,.0795],[-.050,.0795],[-.030,.0788],[-.010,.0790],[.010,.0815],[.022,.0862],[.036,.0866],[.052,.0838],[.070,.0752],[.088,.0608],[.102,.0450],[.112,.0310],[.118,.0170],[.121,.0030]),
 back=measure([-.175,.073],[-.120,.069],[-.075,.074],[-.045,.084],[.000,.0970],[.030,.1005],[.060,.0945],[.085,.0770],[.102,.0560],[.112,.0380],[.118,.0220],[.121,.0040]);
/** The bare skull at a bearing (0 in front, positive to his left) and a height. */
const skull=(a:number,y:number,out:THREE.Vector3)=>{const c=Math.cos(a);return out.set(Math.sin(a)*wide(y),y,c>0?c*front(y):c*back(y));};

// The eyes: lids half down, as somebody has them who looks at a smaller person.
const EYE={x:.0315,z:.0545,ball:.0125,lid:.0141,half:.0145,up:.0021,low:-.0047,corner:-.0014};
const margins=(q:number)=>{const k=Math.max(0,1-q*q);return [EYE.corner+.00012+(EYE.up-EYE.corner)*k**.75,EYE.corner-.00012+(EYE.low-EYE.corner)*k**.9] as const;};
/** Rows of the face, denser where a lid, a nostril or a lip has to have an edge. Those marked with a second number stay on phones only if it is 1. */
const ROWS:readonly (readonly [number,0|1])[]=[[-.1180,1],[-.1168,1],[-.1145,0],[-.1105,1],[-.1055,0],[-.1000,1],[-.0945,0],[-.0895,1],[-.0850,1],[-.0808,0],[-.0775,1],[-.0752,0],[-.0733,1],[-.0718,0],[-.0708,1],[-.0698,1],[-.0680,0],[-.0660,1],[-.0635,0],[-.0605,1],[-.0570,0],[-.0535,1],[-.0505,0],[-.0480,1],[-.0462,1],[-.0445,1],[-.0425,0],[-.0400,1],[-.0370,1],[-.0335,0],[-.0295,1],[-.0250,0],[-.0205,1],[-.0168,0],[-.0135,1],[-.0108,0],[-.0085,1],[-.0066,0],[-.0053,1],[EYE.low,1],[-.0038,1],[-.0013,1],[.0013,1],[EYE.up,1],[.0028,1],[.0042,0],[.0060,1],[.0082,0],[.0110,1],[.0145,0],[.0180,1],[.0212,1],[.0240,1],[.0275,0],[.0320,1],[.0400,1],[.0510,0],[.0620,1],[.0740,1],[.0860,1]];
const noseHigh=measure([-.0505,0],[-.0484,.0022],[-.0463,.0074],[-.0440,.0130],[-.0408,.0172],[-.0368,.0189],[-.0320,.0176],[-.0230,.0146],[-.0130,.0118],[-.0030,.0086],[.0070,.0044],[.0170,0]),noseWide=measure([-.048,.0088],[-.044,.0112],[-.040,.0126],[-.031,.0120],[-.020,.0104],[-.006,.0088],[.006,.0084],[.017,.0110]);
/** What stands out of the skull towards the front. `inside` marks the points between the lids. */
const relief=(x:number,y:number,inside:boolean,base:number)=>{
 const m=Math.abs(x),side=x<0?-1:1,q=m/noseWide(y);
 let z=noseHigh(y)*(1-smooth(.10,1.05,q));
 z+=.0070*mound(m,y,.0122,-.0396,.0080,.0100)-.0040*pit(m,y,.0062,-.0464,.0038,.0022,-.3,.6);
 z+=.0052*mound(x,y,side*.029,.0225,.032,.0125,side*-.03)+.0022*mound(x,y,0,.0225,.012,.010)-.0085*mound(m,y,.0300,.0025,.0250,.0185)-.0024*mound(m,y,.0165,.004,.010,.014);
 // Philtrum, lips, chin; the mouth is level and shut, his right corner lies a little deeper.
 z+=-.0012*line(x,y,[[0,-.050],[0,-.062]],.0045)+.0031*mound(m,y,.0075,-.0667,.0180,.0062)+.0024*mound(m,y,.0190,-.0688,.0120,.0042)+.0040*mound(x,y,0,-.0762,.0235,.0070)-.0036*line(x,y,[[-.0265,-.0709],[0,-.0707],[.0265,-.0708]],.0016)-.0021*mound(m,y,.0285,-.0712,.0055,.0065)+.0052*mound(x,y,0,-.1030,.0215,.0150)-.0026*mound(x,y,0,-.0885,.0200,.0070);
 // Flat, long cheeks; one fold beside the mouth on his right, a shallow one from each wing of the nose, bags under the lids.
 z+=-.0014*line(m,y,[[.0165,-.0370],[.0245,-.0500],[.0300,-.0640]],.0048,true)-.0026*line(x,y,[[-.0330,-.0560],[-.0352,-.0690],[-.0338,-.0830]],.0036,true)+.0013*line(m,y,[[.0190,-.0120],[.0310,-.0162],[.0440,-.0128]],.0050,true)-.0014*line(m,y,[[.0180,-.0170],[.0300,-.0225],[.0430,-.0195]],.0040,true)-.0006*(line(x,y,[[-.040,.0445],[0,.0470],[.034,.0448]],.0032,true)+line(x,y,[[-.030,.0560],[.004,.0575],[.041,.0555]],.0030,true))-.0005*(line(x,y,[[-.0062,.028],[-.0050,.0165]],.0024,true)+.7*line(x,y,[[.0056,.030],[.0052,.0175]],.0022,true));
 // The lids lie over the ball of the eye; between them the skin falls back behind it.
 const dx=m-EYE.x,far=EYE.lid**2-dx*dx-y*y;
 if(far>0){const lid=EYE.z+Math.sqrt(far),deep=EYE.z+Math.sqrt(Math.max(0,.0100**2-dx*dx-y*y)),now=base+z,k=smooth(-.0028,.0028,lid-now),over=mix(now,lid,k)+.0009*k*(1-k)*4,crease=-.0012*line(m,y,[[.0190,.0050],[.0315,.0098],[.0450,.0055]],.0016,true);z=(inside?mix(over,Math.min(over,deep),1-smooth(.90,1,Math.abs(dx)/EYE.half)):over+crease)-base;}
 return z;
};
/** What bulges sideways as well: cheekbones, the hollows under them, temples, the corner of the jaw. */
const round=(a:number,y:number)=>{const m=Math.abs(a);return .0042*mound(m,y,.88,-.0145,.42,.0150)-.0058*mound(m,y,.86,-.0520,.50,.0300)-.0028*mound(m,y,1.10,.0330,.34,.0230)+.0030*mound(m,y,1.42,-.0660,.40,.0190);};
const brow=(x:number,y:number)=>{const s=x<0?-1:1,m=Math.abs(x),line1=line(m,y,[[.0135,.0205],[.0260,.0246],[.0400,.0238],[.0485,.0196]],.0040,true);return line1*(.62+.38*noise(x*620,y*260,s));};
/** Height of the hair's edge by bearing: a high forehead, a cut line before and behind the ear, a shaved nape. */
const edge=measure([0,.0700],[.55,.0690],[.85,.0590],[1.02,.0440],[1.14,.0180],[1.22,-.0110],[1.42,-.0125],[1.52,.0140],[1.85,.0160],[2.05,-.0220],[2.35,-.0480],[Math.PI,-.0560]);

export function headBones(s:Sculpt){for(const [k,d] of [['L',1],['R',-1]] as const)s.bone('eye'+k,'head',[HEAD[0]+d*EYE.x,HEAD[1],HEAD[2]+EYE.z]);}
/** Point on the head for bearing and height, moved into the figure. */
const place=(p:THREE.Vector3)=>{p.x+=HEAD[0];p.y+=HEAD[1];p.z+=HEAD[2];};

export function head(s:Sculpt){
 const rows=ROWS.filter(r=>s.detail>=1||r[1]),nu=part(s,44),NECK=4,nv=rows.length-1+NECK,flesh=new THREE.Vector3(),jaw=new THREE.Vector3(),throat=new THREE.Vector3(),spot:{x:number;y:number;a:number}={x:0,y:0,a:0};
 const bearing=(u:number)=>{const t=u*2-1;return Math.PI*(.35*t+.65*t*t*t);};
 /** The jaw line climbs from the chin to the ear; rows below the eyes follow it. */
 const climb=(a:number)=>.052*smooth(.50,1.55,Math.abs(a));
 const skin=(a:number,row:number,out:THREE.Vector3)=>{
  const y0=rows[row][0],low=y0<-.012?(-.012-y0)/.106:0;let y=y0+climb(a)*low;const x=Math.sin(a)*wide(y),m=Math.abs(x),q=(m-EYE.x)/EYE.half,front=Math.abs(a)<1.2;let inside=false;
  if(front&&Math.abs(q)<1.9){const [up,down]=margins(Math.min(1,Math.abs(q))),ease=1-smooth(1,1.9,Math.abs(q)),su=(up-EYE.up)*ease,sl=(down-EYE.low)*ease;inside=y0>EYE.low+1e-6&&y0<EYE.up-1e-6&&Math.abs(q)<1;
   y+=y0>=EYE.up?su*(1-smooth(0,.013,y0-EYE.up)):y0<=EYE.low?sl*(1-smooth(0,.011,EYE.low-y0)):mix(sl,su,(y0-EYE.low)/(EYE.up-EYE.low));}
  skull(a,y,out);const r=round(a,y);out.x+=Math.sin(a)*r;out.z+=Math.cos(a)*r;if(front)out.z+=relief(x,y,inside,out.z)*(1-smooth(.95,1.2,Math.abs(a)));spot.x=x;spot.y=y;spot.a=a;return out;
 };
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  const a=bearing(u),j=Math.round(v*nv);if(j>=NECK){skin(a,j-NECK,out);}
  else{// Below the jaw: up the throat, then out under the chin.
   // The jaw's edge is lost before it reaches the ear: from there on
   // the skull itself runs down into the neck. A line drawn on round it would be the rim of a mask.
   const q=j/NECK,nape=smooth(.78,1.36,Math.abs(a));skin(a,0,jaw);const y=mix(-.172,jaw.y-.004*(1-nape),Math.min(1,q*mix(1.35,1,nape))),k=smooth(.52,1.02,q);
   throat.set(Math.sin(a)*.0490,y,Math.cos(a)*(Math.cos(a)>0?.049:.064)-.010).lerp(jaw,k);throat.y=mix(y,jaw.y+.0015*Math.sin(k*Math.PI),k);
   skull(a,y,out);const r=round(a,y);out.x+=Math.sin(a)*r;out.z+=Math.cos(a)*r;out.lerp(throat,1-nape);spot.x=out.x;spot.y=out.y-.02;spot.a=a;}
  return out;
 };
 const on=(shade:(x:number,y:number,a:number)=>number):Layer[1]=>(_p,u,v)=>{at(u,v,flesh);return shade(spot.x,spot.y,spot.a);};
 s.net({nu,nv,exact:true,closed:true,flip:true,stuff:SKIN,bind:p=>{const t=smooth(1.630,1.665,p.y+(p.z<0?.02:0));return [['neck',1-t],['head',t]];},
  at:(u,v,out)=>{at(u,v,out);place(out);},
  shade:on((x,y)=>{const m=Math.abs(x);return (1-.90*pit(m,y,.0062,-.0464,.0032,.0018,-.3,.55))*(1-.45*line(x,y,[[-.0262,-.0709],[0,-.0707],[.0262,-.0708]],.0015));}),
  blend:[[HOLLOW,on((x,y,a)=>{const m=Math.abs(x);return Math.max(.9*mound(Math.abs(a),y,.86,-.052,.55,.034),.8*mound(m,y,.030,.004,.026,.020),.7*smooth(-.112,-.120,y)*(1-smooth(.80,1.45,Math.abs(a))),.6*mound(m,y,.0135,-.030,.010,.022));})],
   [SHAVEN,on((x,y,a)=>.62*smooth(-.056,-.074,y+.012*smooth(.4,1.2,Math.abs(a)))*(1-smooth(1.25,1.55,Math.abs(a)))*(.75+.25*noise(x*240,y*240))*(1-.8*mound(x,y,0,-.0712,.030,.0105)))],
   [TIRED,on((x,y)=>.62*mound(Math.abs(x),y,.0290,-.0125,.0215,.0105)+.35*mound(Math.abs(x),y,.0200,.0030,.0100,.0100))],
   [LIP,on((x,y)=>.78*Math.max(smooth(0,.35,mound(x,y,0,-.0745,.0268,.0078)),smooth(0,.4,mound(x,y,0,-.0690,.0268,.0062))))],
   [LID,on((x,y)=>{const m=Math.abs(x),q=(m-EYE.x)/EYE.half;if(Math.abs(q)>1.02)return 0;const [up,low]=margins(q);return Math.max(1-smooth(.0002,.0013,Math.abs(y-up)),.55*(1-smooth(.0002,.0011,Math.abs(y-low))));})],
   [HAIR,on((x,y)=>.88*brow(x,y))],
   // Clipped short below the cut: the nape and the hair before the ears fade into the skin.
   [ROOTS,on((_x,y,a)=>{const m=Math.abs(a),up=y-edge(m),fade=.004+.034*smooth(1.75,2.25,m)+.010*smooth(1.05,1.2,m)*(1-smooth(1.40,1.55,m));return Math.max(smooth(-.003,.003,up),.62*smooth(-fade,0,up)*(.7+.3*noise(a*30,y*200)));})]]});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  // The ball of the eye, its pole forwards, so that the iris has rings of its own.
  const c:Vec=[HEAD[0]+d*EYE.x,HEAD[1],HEAD[2]+EYE.z],turn=[0,.24,.44,.50,.56,.80,1.15];
  s.net({nu:part(s,12,9),nv:turn.length-1,exact:true,closed:true,stuff:WHITE,bind:'eye'+k,occlusion:.35,at:(u,v,out)=>{const b=turn[Math.round(v*(turn.length-1))],r=EYE.ball*(b<.45?1+.035*Math.cos(b*3.4):1);out.set(c[0]-Math.sin(u*Math.PI*2)*Math.sin(b)*r,c[1]+Math.cos(u*Math.PI*2)*Math.sin(b)*r,c[2]+Math.cos(b)*r);},blend:[IRIS,(_p,_u,v)=>v<.53?1:0],shade:p=>1-.45*smooth(-.0015,.0035,p.y-c[1])});
  ear(s,d);
 }
 hair(s);
}
/** An ear: rings from the bowl outwards over the inner ridge and the rolled rim, then back behind it to the head. In front it
 * runs into the cheek, behind it stands off, which is what is seen of an ear from in front. */
function ear(s:Sculpt,d:number){
 const RINGS=[[.02,-.0075],[.30,-.0070],[.46,-.0010],[.58,.0032],[.72,.0012],[.86,.0050],[.97,.0048],[1.02,.0010],[.90,-.0060],[.62,-.0150]] as const,lie=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.15,d*1.17,0)),nv=RINGS.length-1;
 const ring=(u:number,v:number)=>{const a=u*Math.PI*2,j=Math.round(v*nv),c=Math.cos(a),f=Math.sin(a),lobe=smooth(-.35,-1,c),ahead=smooth(-.35,-.95,f)*(1-lobe*.6);return {j,c,f,lobe,ahead,r:RINGS[j][0],h:RINGS[j][1]};};
 s.net({nu:s.detail<1?9:20,nv,exact:true,closed:true,flip:d>0,ends:[true,false],stuff:SKIN,bind:'head',at:(u,v,out)=>{
  const {j,c,f,lobe,ahead,r,h}=ring(u,v),wide=.0178*(1-.20*lobe)*(1+.08*Math.max(0,c)),flat=j>2&&j<8?mix(h,.0022,lobe*.8):h,y=c*r*(c<0?.0270:.0330)-(j<3?.0015:0);
  out.set(d*(Math.sign(f)*Math.abs(f)**mix(1,.72,lobe)*r*wide-(j<3?.0020:0)+.0022*c),y,mix(flat,j<3?h*.5:-.0060,ahead*(j<3?.4:1))).applyQuaternion(lie);out.x+=HEAD[0]+d*(.0765-.0025*lobe);out.y+=HEAD[1]-.013;out.z+=HEAD[2]-.010;},
  shade:(_p,u,v)=>{const {j,ahead}=ring(u,v);return j<2?.34:j===2?.7:j===4?mix(.72,1,ahead):1;},blend:[HOLLOW,(_p,u,v)=>{const {lobe,j}=ring(u,v);return Math.max(.7*lobe,j===5||j===6?.35:0);}]});
}
/** Oiled hair, combed over from a parting as straight as a ruler: two sheets of combed ridges that leave the parting together
 * and end in a cut line. Their edges run out into the skin, so nothing sits on the head like a cap. */
function hair(s:Sculpt){
 const N=new THREE.Vector3(),root=new THREE.Vector3(),end=new THREE.Vector3(),n=new THREE.Vector3(),A:Vec=[.0735,.121,.0880],crown=new THREE.Vector3(.22,.955,-.20).normalize(),part0=new THREE.Vector3(.40,.595,.70).normalize();
 for(const d of [1,-1]){
  const long=d<0,strands=long?20:12,nv=part(s,long?10:8,6),/** The first row is as narrow as the parting: there the scalp shows. */row=(t:number)=>t<=1/nv?t*nv*.016:mix(.016,1,(t*nv-1)/(nv-1)),from=(u:number)=>root.copy(part0).lerp(crown,smooth(0,1,Math.min(1,u/.46))).normalize();
  const to=(u:number)=>{const a=mix(.90,Math.PI,Math.max(0,u)**.92),y=edge(a)-.002;return end.set(d*Math.sin(a)*Math.sqrt(1-(y/.121)**2),y/.121,Math.cos(a)*Math.sqrt(1-(y/.121)**2)).normalize();};
  /** Ridges the comb left, uneven in width. */
  const comb=(u:number,v:number)=>Math.abs(Math.sin((u*strands+.9*noise(u*9,d*3.1)+.35*noise(u*5,v*3,4))*Math.PI));
  /** Point of the combed sheet, from the parting (v 0) to the cut end (1); below zero `u` runs on in front of the hairline and down the forehead. */
  const lie=(u:number,v:number,off:number,out:THREE.Vector3)=>{
   from(u);to(u);const w=Math.acos(Math.max(-1,Math.min(1,root.dot(end)))),k=Math.sin(w)||1;N.copy(root).multiplyScalar(Math.sin((1-v)*w)/k).addScaledVector(end,Math.sin(v*w)/k);if(u<0){N.z-=u;N.y+=1.3*u;N.normalize();}
   const y=.121*N.y;skull(Math.atan2(N.x,N.z),y,out);n.set(N.x/A[0],N.y/A[1],N.z/A[2]).normalize();
   // They fade where the hair is cut and where it leaves the parting.
   const body=smooth(0,.10,v)*(1-.86*smooth(.45,1,v))*(long?1:mix(.72,1,smooth(.25,.55,u))),front=smooth(-.01,.15,u);
   out.addScaledVector(n,off+.0010+(.0082*body+(long?.0035*mound(u,v,.10,.30,.30,.42):0))*front-.0021*(1-comb(u,v)**.7)*smooth(.02,.16,v)*(1-smooth(.92,1,v))*(1-smooth(.92,1,u)));place(out);return out;};
  s.net({nu:part(s,27)*(long?2:1),nv,exact:true,flip:long,stuff:HAIR,bind:'head',at:(u,t,out)=>{lie(u,row(t),0,out);},
   shade:(_p,u,t)=>{const v=row(t);return t<.5/nv?.8:.66+.46*comb(u,v)-.45*(1-smooth(.02,.10,v));},blend:[[HOLLOW,(_p,u,v)=>v<.5/nv&&u<.46?1:0],[ROOTS,(_p,_u,v)=>.7*smooth(.90,1,v)]]});
  // Two hairs the oil did not hold have fallen on his forehead: the one line on him that is not drawn with a ruler.
  if(long)for(const [lean,r] of [[1,.0010],[.52,.0008]] as const)s.strand(([[.02,.06,.0020],[-.015,.20,.0056],[-.080*lean,.36,.0060],[-.170*lean,.50,.0036],[-.250*lean,.60,.0022]] as const).map(([u,v,off])=>lie(u,v,off,new THREE.Vector3()).toArray() as unknown as Vec),r,.0002,{steps:9,flat:.5,stuff:HAIR,bind:'head',occlusion:.5,shade:()=>.8});
 }
}

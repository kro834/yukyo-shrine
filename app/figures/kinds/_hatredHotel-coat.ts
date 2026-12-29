import * as THREE from 'three';
import {handOver,mix,noise,pleat,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {mound} from '../relief.ts';
import {hem,dust} from '../palette.ts';
import {few,measure,part} from './_hatredHotel-head.ts';

const COAT:Stuff={color:'#1b1c1f',rough:.80,weave:.5,mottle:.3},SHINE:Stuff={color:'#1d1e21',rough:.62,weave:.35},LINING:Stuff={color:'#17161a',rough:.42,weave:.2,mottle:.3},VEST:Stuff={color:'#2b2a2b',rough:.86,weave:.6,mottle:.3},TROUSER:Stuff={color:'#2a2624',rough:.88,weave:.5,mottle:.35},STRIPE:Stuff={color:'#3b3630',rough:.9,weave:.4},
 LINEN:Stuff={color:'#c4bba8',rough:.78,weave:.22,mottle:.05},TIE:Stuff={color:'#141417',rough:.50,weave:.3},SHOE:Stuff={color:'#14110f',rough:.22,mottle:.1},SOLE:Stuff={color:'#1a1512',rough:.7},HORN:Stuff={color:'#121013',rough:.34},SOCK:Stuff={color:'#121114',rough:.9,weave:.6};
/** The trunk under the coat cloth: half width, half depth and middle by height. Padded, square shoulders on a narrow man. */
const RX=measure([.48,.118],[.74,.136],[.96,.141],[1.08,.129],[1.14,.127],[1.24,.140],[1.36,.160],[1.44,.170],[1.50,.180],[1.53,.178],[1.555,.156],[1.578,.112],[1.596,.080],[1.615,.066]),RZ=measure([.48,.128],[.74,.126],[.96,.118],[1.08,.101],[1.14,.100],[1.24,.108],[1.36,.117],[1.44,.113],[1.50,.101],[1.53,.090],[1.555,.076],[1.578,.066],[1.596,.062],[1.615,.058]),CZ=measure([.48,-.010],[.96,-.004],[1.10,.002],[1.30,.004],[1.44,-.001],[1.53,-.012],[1.60,-.016]);
const trunk=(a:number,y:number,out:THREE.Vector3)=>{const s=Math.sin(a),c=Math.cos(a);return out.set(RX(y)*Math.sign(s)*Math.abs(s)**.9,y,CZ(y)+RZ(y)*Math.sign(c)*Math.abs(c)**.9);},A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3();
/** A point `off` above the cloth, measured square to it: on top of the shoulder that is upwards. */
const at=(a:number,y:number,off:number,out:THREE.Vector3)=>{trunk(a+.02,y,A).sub(trunk(a-.02,y,B));trunk(a,y+.004,B).sub(trunk(a,y-.004,C));A.cross(B).normalize();return trunk(a,y,out).addScaledVector(A,off);};
const TRUNK=handOver(['hips','spine','chest','neck'],[1.07,1.25,1.585],.045);
/** Bearing of the coat's front edge: closed at one button, open for the shirt above it, cut away to the tails below. */
const frontEdge=measure([.50,2.42],[.56,2.30],[.66,2.02],[.78,1.66],[.88,1.32],[.97,.94],[1.05,.44],[1.10,.10],[1.135,.00],[1.17,.06],[1.24,.19],[1.36,.36],[1.48,.52],[1.54,.62],[1.58,.80],[1.61,.95]);
/** Swells and draws of the cloth round the waist button and under the arms. */
const drape=(a:number,y:number)=>-.0062*Math.max(0,Math.sin(a*7+y*31+2*noise(a*2,y*9)))*smooth(1.02,1.10,y)*(1-smooth(1.22,1.34,y))-.0075*mound(Math.min(a,Math.PI*2-a),y,1.75,1.34,.42,.13)*Math.abs(Math.sin(y*46+a*5));

/** Height of the collar's roll by bearing: nothing of the coat behind it may look over its edge. */
const rolled=measure([.485,1.478],[.60,1.530],[.86,1.580],[1.40,1.606],[Math.PI,1.622]);
export function coat(s:Sculpt){
 // Body of the coat: outer cloth and lining in one closed band, so that every edge has its thickness. Round the button the
 // two fronts lie over each other.
 const ys=[1.615,1.598,1.580,1.563,1.546,1.525,1.495,1.45,1.40,1.35,1.30,1.25,1.20,1.155,1.12,1.09,1.066],nv=ys.length-1,cloth=s.detail<1?16:32,/** Nobody sees the lining but along the open edges: it lies behind the first hand's breadth and crosses straight behind the back. */inside=[1,.955,.88,.12,.045,0],nu=cloth+inside.length-1,share=cloth/nu,height=(v:number)=>{const q=v*nv,i=Math.min(nv-1,Math.floor(q));return mix(ys[i],ys[i+1],q-i);};
 s.net({nu,nv,exact:true,closed:true,stuff:COAT,bind:TRUNK,blend:[[SHINE,(p,u)=>.75*(u<.02||Math.abs(u-share)<.02?1:0)*smooth(1.0,1.2,p.y)],dust(p=>smooth(1.50,1.56,p.y),.34),[LINING,(_p,u)=>u>share+.02&&u<.985?1:0]],at:(u,v,out)=>{
  const y=height(v),inner=u>share+1e-6,w=inner?inside[Math.round(u*nu)-cloth]:u/share,a=mix(frontEdge(y)-(y<1.15&&y>1.09?.07:0),Math.PI*2-frontEdge(y),w),thick=v?.0095-.0045*(1-smooth(0,.05,Math.min(w,1-w))):0,edge=.0015*Math.sin(Math.min(1,Math.min(w,1-w)*22)*Math.PI);
  // Seams: a hair-fine valley down the middle of the back and in an arc over each shoulder blade.
  const seam=-.0030*(1-smooth(0,.035,Math.abs(a-Math.PI)))-.0022*(1-smooth(0,.05,Math.abs(Math.abs(a-Math.PI)-.62-.55*smooth(1.30,1.50,y))));
  at(a,y>1.48?Math.min(y,rolled(Math.min(a,Math.PI*2-a))-.005):y,(inner?-thick:0)+seam+drape(a,y)+edge,out);}});
 // Skirt: two halves that overlap at the vent. In front they are cut away in one curve; behind they hang as tails.
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const ys=[1.078,1.060,1.02,.97,.92,.87,.82,.77,.72,.67,.62,.575,.54,.512],tail=(p:THREE.Vector3):[string,number][]=>{const b=Math.abs(Math.atan2(p.x,p.z)),t=smooth(1.03,.90,p.y)*smooth(.75,1.75,b),u=smooth(.86,.66,p.y),rides=.9*(1-t)*smooth(1.0,.84,p.y),/** Below the seam the halves still hang from one piece; only farther down each goes with its own leg. */both=.5*smooth(2.45,3.05,b)*smooth(.70,.96,p.y),o=d>0?'R':'L';return [['hips',1-t-rides],['thigh'+k,rides],['tail'+k,t*(1-u)*(1-both)],['tail'+k+'b',t*u*(1-both)],['tail'+o,t*(1-u)*both],['tail'+o+'b',t*u*both]];};
  const from=(y:number)=>frontEdge(y),to=()=>Math.PI+(d>0?.13:.10);
  const y0=(v:number)=>{const q=v*(ys.length-1),i=Math.min(ys.length-2,Math.floor(q));return mix(ys[i],ys[i+1],q-i);},/** Lining and cloth have their columns at the same places, or one would show through the flutes of the other. Close to the edges they stand so near together that the fold is a line and not a band. */folds=s.detail<1?[0,.06,.28,.52,.76,.965,1]:[0,.025,.12,.24,.36,.48,.60,.72,.83,.92,.982,1],one=folds.length,nu=one*2,strip=(u:number)=>{const i=Math.round(u*nu)%nu;return i<one?{w:folds[i],inner:false}:{w:folds[nu-1-i],inner:true};};
  s.net({nu,nv:part(s,ys.length-1),exact:true,closed:true,flip:d<0,stuff:COAT,bind:tail,blend:[[LINING,(_p,u)=>{const {w,inner}=strip(u);return inner&&w>.01&&w<.99?1:0;}],...hem(COAT,{top:.60,rough:.62,wet:.2,tide:.25,seed:d+3}).slice(1),dust(p=>1-smooth(.51,.60,p.y),.45)],at:(u,v,out)=>{
   const y=y0(v),{w,inner}=strip(u),a=mix(from(y),to(),w),edge=Math.min(w,1-w),down=smooth(1.04,.56,y),thick=(.0090-.0040*(1-smooth(0,.05,edge)))*(v===1?0:1);
   // Soft flutes that begin at the waist seam and open towards the hem; the cut edge rolls outward a little.
   const flute=.030*down*(.5-pleat(a+d*.4,.2,{depth:1,count:7,seed:d>0?3:8}))*smooth(1.05,1.9,a)*smooth(0,.24,w),vent=(d>0?.0060:-.0060)*smooth(Math.PI-.34,Math.PI-.10,a);
   at(a,y,flute+vent+.012*down+.010*down*Math.max(0,1-w/.142)-(inner?thick:0)+.004*smooth(1.07,1.05,y)*(1-smooth(1.04,1.0,y)),out);out.z-=.034*down*Math.max(0,-Math.cos(a));out.x*=d;
   out.y+=.007*Math.sin(a*5+d)*smooth(.60,.52,y)+(d>0?.006:0)*smooth(.6,.5,y);}});
 }
 // Two buttons on the back of the waist seam, one in front: horn, a little chipped.
 for(const [x,y,z] of [[.040,1.072,-.107],[-.043,1.070,-.107],[.006,1.128,.113]] as const)s.ball([x,y,z],[.0105,.0105,.0045],{around:8,steps:4,stuff:HORN,bind:TRUNK});
 lapels(s);
}
/** Lapels with a peak and the collar behind the neck: cloth folded back over itself, so there is a rolled edge and a shadow under it. */
function lapels(s:Sculpt){
 for(const d of [1,-1]){
  const rows=[1.150,1.18,1.22,1.27,1.32,1.37,1.415,1.45,1.476],width=measure([1.150,.006],[1.20,.028],[1.30,.050],[1.40,.067],[1.476,.079]);
  s.net({nu:10,nv:rows.length-1,closed:true,flip:d>0,ends:[false,true],stuff:SHINE,bind:TRUNK,occlusion:.8,at:(u,v,out)=>{
   const q=v*(rows.length-1),i=Math.min(rows.length-2,Math.floor(q)),y=mix(rows[i],rows[i+1],q-i),under=u>.62,w=under?1-(u-.62)/.38:u/.62,a=frontEdge(y)-.03,across=width(y)*w,peak=.040*smooth(.80,1,v)*w*w-.010*smooth(.85,1,v)*(1-w);
   at(a+across/(RX(y)*1.02),y+peak,.0045+.0080*Math.sin(Math.min(1,w*2.6)*Math.PI*.5)*(1-.45*w)-(under?.0052:0),out);out.x*=d;}});
 }
 // The coat collar: it stands behind the neck, falls over, and runs down on both sides to the notch above the lapel.
 const roll=[measure([0,.485],[.22,.60],[.42,.86],[.60,1.40],[.80,2.25],[1,Math.PI]),measure([0,1.478],[.22,1.530],[.42,1.580],[.60,1.606],[1,1.622]),measure([0,.0125],[.5,.012],[1,.007])],fall=[measure([0,.735],[.22,.98],[.42,1.36],[.60,1.62],[.80,2.32],[1,Math.PI]),measure([0,1.496],[.22,1.538],[.42,1.568],[.60,1.576],[.80,1.572],[1,1.570])];
 for(const d of [1,-1])s.net({nu:10,nv:12,closed:true,flip:d>0,stuff:SHINE,bind:TRUNK,occlusion:.8,ends:[true,false],at:(u,v,out)=>{
  const under=u>.58,w=under?1-(u-.58)/.42:u/.58,puff=Math.sin(Math.min(1,w*2.2)*Math.PI*.5);at(mix(roll[0](v),fall[0](v),w),mix(roll[1](v),fall[1](v),w**1.2),mix(roll[2](v),.0085,w)+.0045*puff*(1-w)-(under?.0060*puff+.0015:0),out);out.x*=d;}});
}
/** What is seen inside the coat: waistcoat, shirt front, a dark tie without a pin, and the wing collar that holds up his chin. */
export function shirt(s:Sculpt){
 const mid=new THREE.Vector3();
 const open=measure([1.02,0],[1.29,0],[1.33,.020],[1.42,.046],[1.50,.061],[1.56,.066],[1.605,.058]);
 s.net({nu:9,nv:5,flip:true,stuff:LINEN,bind:TRUNK,at:(u,v,out)=>{const y=mix(1.26,1.602,v);at((u-.5)*mix(1.5,3.6,smooth(.70,1,v)),y,mix(-.0165,-.0100,smooth(.8,1,v)),out);}});
 for(const d of [1,-1]){
  s.net({nu:7,nv:11,flip:d>0,stuff:VEST,bind:TRUNK,at:(u,v,out)=>{const y=mix(1.012,1.604,v),x0=open(y)-(d>0&&y<1.3?.008:0),a0=Math.asin(Math.min(.9,x0/RX(y))),y1=y+((.040*u-.022*mound(u,0,.22,0,.30,1))*(1-smooth(0,.16,v)));at(mix(a0,1.25,u**1.3),y1,-.0095+(d>0?.0025:0)+.002*(1-smooth(0,.12,u)),out);out.x*=d;}});
 }
 for(let i=0;i<4;i++)s.ball([.003,1.045+i*.066,CZ(1.045+i*.066)+RZ(1.045+i*.066)-.004],[.0062,.0062,.0035],{around:6,steps:4,stuff:HORN,bind:TRUNK});
 // Trousers up to the waistcoat, so nobody looks into the coat.
 s.loft([{at:[0,.905,-.004],rx:.050,rz:.030},{at:[0,.940,-.004],rx:.095,rz:.052},{at:[0,.985,-.003],rx:.122,rz:.076},{at:[0,1.06,.001],rx:.116,rz:.087}],{around:14,steps:3,level:true,ends:[true,true],stuff:TROUSER,bind:handOver(['hips','spine'],[1.09],.04)});
 s.strip([1.592,1.560,1.50,1.42,1.34,1.27].map((y,i)=>{at(0,y,[.012,.002,-.0105,-.0118,-.0125,-.0165][i],mid);return [.002*Math.sin(i*2.1),y,mid.z] as const;}),v=>mix(.017,.036,smooth(.05,.6,v)),{across:[1,0,0],thick:.004,curl:.06,steps:9,stuff:TIE,bind:TRUNK});
 s.loft([{at:[0,1.612,.050],rx:.0135,rz:.010},{at:[0,1.598,.057],rx:.0170,rz:.0125},{at:[.001,1.578,.066],rx:.0085,rz:.0080}],{around:10,steps:5,level:true,ends:[true,true],stuff:TIE,bind:'neck'});
 // Starched band, taller behind; in front it parts and its two points are bent over.
 const R=(a:number)=>.0560+.003*Math.cos(a)**2;
 s.net({nu:part(s,28),nv:5,exact:true,stuff:LINEN,bind:'neck',at:(u,v,out)=>{const a=mix(.10,Math.PI*2-.10,u),q=Math.round(v*5),top=1.632+.006*(1-Math.cos(a))/2-.004*Math.cos(a),y=[top,top-.002,1.585,1.585,top-.002,top][q],r=R(a)+[0,.0022,.0040,-.0006,-.0016,0][q];out.set(Math.sin(a)*r,y,-.001+Math.cos(a)*r*1.04);}});
 for(const d of [1,-1])s.net({nu:6,nv:4,closed:true,ends:[true,true],flip:d>0,stuff:LINEN,bind:'neck',at:(u,v,out)=>{const w=u*2*Math.PI,x=mix(.006,.036,.5+.5*Math.cos(w)),half=Math.sin(w)*.0016,fall=v*.030*(1-.65*(x-.006)/.030);out.set(d*(x*.98+.004*v),1.6275-fall,.0565-x*x*9+.004+.016*Math.sin(v*1.5)*(1-.4*(x/.036))+half);}});
}
/** Both sleeves are cut for the way he holds the book: bent, elbows away from the body. */
export function sleeve(s:Sculpt,k:'L'|'R',d:number,elbow:Vec,wrist:Vec){
 const m=([x,y,z]:Vec):Vec=>[x*d,y,z],on=(t:number):Vec=>[mix(elbow[0],wrist[0],t),mix(elbow[1],wrist[1],t),mix(elbow[2],wrist[2],t)],bind=handOver(['chest','arm'+k,'fore'+k],[.125,.655],.075,'v');
 const inside=new THREE.Vector3(-.105*d,.102,.123).normalize(),dir=new THREE.Vector3();
 s.loft([{at:m([.125,1.498,-.010]),rx:.052,rz:.050},{at:m([.158,1.496,-.010]),rx:.058,rz:.060},{at:m([.190,1.462,-.006]),rx:.052,rz:.059},{at:m([.229,1.372,.004]),rx:.0435,rz:.050},{at:m([.271,1.270,.019]),rx:.0395,rz:.045},{at:m([elbow[0]-.002,elbow[1]+.003,elbow[2]]),rx:.041,rz:.043},{at:m([elbow[0]-.012,elbow[1]-.010,elbow[2]+.047]),rx:.0395,rz:.041},{at:m(on(.40)),rx:.0390,rz:.040},{at:m(on(.70)),rx:.0370,rz:.038},{at:m(on(.86)),rx:.0385,rz:.0380}],
  {around:few(s,16),steps:few(s,22),ends:[false,false],stuff:COAT,bind,blend:[[SHINE,p=>.9*smooth(.055,.02,Math.hypot(p.x-d*(elbow[0]+.030),p.y-elbow[1]+.030,p.z-elbow[2]+.020))],dust(p=>smooth(1.51,1.545,p.y),.34)],
   push:(p,u,v)=>{// Creases: crossed by the bend at the elbow, drawn from the shoulder point, twisted down the forearm.
    const a=u*Math.PI*2,bend=Math.exp(-(((v-.655)/.095)**2)),fore=smooth(.71,.78,v)*(1-smooth(.88,.97,v)),up=smooth(.12,.22,v)*(1-smooth(.46,.60,v)),c=v<.64?[mix(.190,elbow[0],(v-.135)/.505),mix(1.462,elbow[1],(v-.135)/.505),mix(-.006,elbow[2],(v-.135)/.505)]:on((v-.64)*2.39),facing=dir.set(p.x-d*c[0],p.y-c[1],p.z-c[2]).normalize().dot(inside);
    p.addScaledVector(dir,-.0100*bend*Math.max(0,facing+.55)*Math.abs(Math.sin(v*29+1.2*facing+d*.6))**.8-.0058*fore*Math.sin(a+v*20+d*2)**2-.0060*up*Math.sin(a-v*17+d)**2);}});
 // The turned hem of the sleeve and the starched cuff under it are too short for the loft's even rows: they get rows of their own.
 const along=new THREE.Vector3(wrist[0]-elbow[0],wrist[1]-elbow[1],wrist[2]-elbow[2]).normalize(),across=new THREE.Vector3(-along.z,0,along.x).normalize(),up=new THREE.Vector3().crossVectors(across,along);
 const ring=(rows:readonly (readonly [number,number])[],stuff:Stuff,shade?:(v:number)=>number)=>s.net({nu:part(s,16,10),nv:rows.length-1,exact:true,closed:true,stuff,bind:'fore'+k,shade:shade&&((_p,_u,v)=>shade(v)),flip:d>0,at:(u,v,out)=>{const [t,r]=rows[Math.round(v*(rows.length-1))],a=u*Math.PI*2,[x,y,z]=on(t);out.set(x,y,z).addScaledVector(across,Math.sin(a)*r).addScaledVector(up,Math.cos(a)*r*.96);out.x*=d;}});
 ring([[.815,.0366],[.822,.0396],[.885,.0400],[.898,.0398],[.903,.0382],[.904,.0300]],COAT);
 ring([[.86,.0322],[.946,.0334],[.957,.0327],[.9575,.0302],[.945,.0215]],LINEN,v=>v>.8?.16:1);
}
/** One trouser leg with its pressed crease and one break over the shoe, and the shoe. */
export function leg(s:Sculpt,k:'L'|'R',d:number,x:number,knee:number,ankle:number){
 const bind=handOver(['hips','thigh'+k,'shin'+k,'foot'+k],[.930,knee,ankle+.02],.075),n=part(s,22,16),/** One stripe for every second column that is really built. */stripes=Math.round(n*Math.sqrt(s.detail))/2;
 s.loft([{at:[d*x*.68,1.045,-.002],rx:.056,rz:.074},{at:[d*x*.74,.990,-.004],rx:.063,rz:.084},{at:[d*x*.74,.930,-.003],rx:.0665,rz:.086},{at:[d*x*.79,.880,-.001],rx:.0670,rz:.084},{at:[d*x*.87,.828,.001],rx:.0630,rz:.079},{at:[d*x*.97,.76,.004],rx:.055,rz:.074},{at:[d*x,.60,.008],rx:.0515,rz:.066},{at:[d*x,knee,.012],rx:.0475,rz:.061},{at:[d*x,.34,.004],rx:.0455,rz:.062},{at:[d*x,.17,.002],rx:.0455,rz:.066},{at:[d*x,.085,.008],rx:.0475,rz:.075},{at:[d*x,.040,.012],rx:.0495,rz:.082},{at:[d*x,.041,.011],rx:.0435,rz:.075},{at:[d*x,.088,.004],rx:.038,rz:.060}],
  {around:n,steps:few(s,17),level:true,ends:[false,true],stuff:TROUSER,bind,push:(p,u,v)=>{
    const a=u*Math.PI*2,c=Math.cos(a),sharp=Math.abs(c)**14,low=smooth(.30,.05,p.y),kneeAt=Math.exp(-(((p.y-knee)/.085)**2));p.z+=Math.sign(c)*.0075*sharp;
    // Above the fork the two halves close against each other to one flat front, as cut cloth does and two pipes do not.
    p.z+=Math.sign(c)*.086*(Math.sqrt(Math.abs(c))-Math.abs(c))*smooth(.835,.900,p.y)*Math.min(1,Math.max(0,-Math.sin(a)*d)*2);
    // The break: cloth that is a finger too long folds once over the instep.
    const fold=low*Math.max(0,c+.3)*Math.sin(smooth(.035,.17,p.y)*Math.PI*2.2);p.z+=.0075*fold;p.x-=Math.sin(a)*.0040*Math.abs(Math.sin(p.y*42+a+d))*low;p.x-=Math.sin(a)*.0050*kneeAt*Math.abs(Math.sin(p.y*58+d));p.z-=.0060*kneeAt*Math.max(0,-c)*Math.abs(Math.sin(p.y*64));if(v>.72&&v<.86)p.y+=.017*Math.max(0,c)-.006;},
   blend:[[STRIPE,(_p,u)=>.62*(.5+.5*Math.cos(u*stripes*Math.PI*2))**2],...hem(TROUSER,{top:.13,rough:.42,wet:.55,tide:.5,seed:d+6})]});
 // Shoe: upper with a toe cap, a welted sole, a heel. The front bends at the ball of the foot.
 const shoe:Bind=p=>{const t=smooth(.095,.145,p.z);return [['foot'+k,1-t],['toe'+k,t]];},w=measure([-.066,.018],[-.055,.029],[-.02,.034],[.05,.037],[.112,.0450],[.158,.0420],[.196,.031],[.216,.013]),h=measure([-.066,.060],[-.05,.082],[0,.090],[.05,.080],[.10,.058],[.15,.046],[.19,.038],[.216,.024]),lift=measure([-.066,0],[.13,0],[.216,.008]),turn=(z:number)=>d*(x+.022*smooth(-.03,.22,z)-.004);
 s.net({nu:few(s,12),nv:few(s,13),closed:true,ends:[true,true],stuff:SHOE,bind:shoe,at:(u,v,out)=>{const z=mix(-.066,.216,v),a=u*Math.PI*2,co=Math.cos(a),si=Math.sin(a),cap=.0016*smooth(.158,.162,z);out.set(turn(z)+si*(w(z)+cap)*(1-.35*Math.max(0,co)**2),lift(z)+.012+Math.max(0,.5+.62*co)**.8*(h(z)-.012+cap)*.93,z);out.y+=-.0025*Math.abs(Math.sin((z-.10)*170))*mound(z,co,.115,1,.03,1.2);},shade:p=>1-.45*(Math.abs(p.z-.160)<.004?1:0),blend:[DAMP(d),dust(p=>smooth(.04,.02,p.y),.5)]});
 for(const [a,b,low] of [[-.071,.001,0],[-.002,.2215,.0065]] as const)s.net({nu:16,nv:1,exact:s.detail>=1,closed:true,ends:[true,true],stuff:SOLE,bind:shoe,at:(u,v,out)=>{const q=u*Math.PI*2,z=mix(a,b,.5-.5*Math.cos(q)),e=Math.sin(q),wide=(w(Math.max(-.064,Math.min(.214,z)))+.0022)*Math.min(1,Math.abs(e)*2.2)*Math.sign(e);out.set(turn(z)+wide,mix(lift(z)+low*smooth(.10,.04,z),lift(z)+.0150,v),z);}});
 s.limb([[d*x,.075,-.006],[d*x,.150,-.006]],[.036,.036],{around:10,steps:2,stuff:SOCK,bind:'foot'+k});
}
/** Damp has crept into the seam between upper and sole. */
const DAMP=(d:number):Layer=>[{color:'#241c15',rough:.34},p=>.8*(1-smooth(.014,.026+.008*noise(p.x*40+d,p.z*40),p.y))];

import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HOLE,SUSU} from '../palette.ts';
import {line,mound,pit} from '../relief.ts';
import {ASH,BURNT,CHAR,COAL,GESSO,along,cell,facets,scorched} from './_wrath-wood.ts';

/** Middle of the face in the figure. Its own measures run in metres from there: x to its left, y up. */
const FACE:Vec=[0,2.200,.158];
type Two=readonly [number,number];
const both=(x:number,y:number,points:readonly Two[],w:number,taper=false)=>line(Math.abs(x),y,points,w,taper);
/** Where the white half ends and the burnt half begins. */
const MIDDLE=.010,border=(y:number)=>MIDDLE+.014*(noise(y*34+9,1.7)-.5)+.005*(noise(y*62,4.2)-.5);
const socket=(x:number,y:number)=>Math.max(pit(x,y,-.054,.017,.0285,.0205,.16,.30),pit(x,y,.054,.017,.0290,.0212,-.18,.30));
/** The face of the open mouth, as such guardians have been carved for thirteen hundred years, and nothing about it is mild:
 * brows like two beams, a nose as broad as the mouth is square, cheeks clenched into knobs. */
const relief=(x:number,y:number)=>{
 const a=Math.abs(x);let z=.006*mound(x,y,0,.115,.13,.070);
 z+=.046*both(x,y,[[.126,.108],[.096,.090],[.060,.057],[.019,.028]],.0215)+.014*both(x,y,[[.122,.088],[.078,.050],[.034,.013]],.012);
 z-=.010*both(x,y,[[.0085,.082],[.0075,.036]],.0065)-.012*mound(x,y,0,.060,.012,.045);
 z-=.007*(line(x,y,[[-.070,.128],[-.030,.114],[0,.120],[.034,.112],[.074,.130]],.008,true)+line(x,y,[[-.052,.148],[0,.138],[.050,.150]],.007,true));
 z+=.013*Math.max(0,Math.max(pit(x,y,-.054,.017,.041,.031,.16,.5),pit(x,y,.054,.017,.0415,.0315,-.18,.5))-socket(x,y))-.045*socket(x,y);
 z+=.020*mound(x,y,0,.010,.019,.050)+.028*mound(x,y,0,-.030,.029,.027)+.018*(mound(x,y,-.0235,-.037,.019,.016)+mound(x,y,.0235,-.037,.019,.016))-.014*(mound(x,y,-.012,-.0475,.0085,.0060)+mound(x,y,.012,-.0475,.0085,.0060));
 z+=.026*mound(a,y,.076,-.030,.034,.030)-.010*mound(a,y,.114,.022,.026,.040);
 z+=.018*both(x,y,[[.028,-.036],[.052,-.050],[.074,-.078],[.066,-.128]],.012)-.007*both(x,y,[[.040,-.030],[.062,-.054],[.088,-.086]],.007);
 z+=.012*line(x,y,[[-.056,-.076],[-.034,-.063],[0,-.060],[.034,-.063],[.056,-.076]],.010)-.006*line(x,y,[[0,-.050],[0,-.060]],.006);
 // Jaw: a lip like a rim, a hollow, a square chin.
 z+=.011*line(x,y,[[-.050,-.119],[-.026,-.126],[.026,-.126],[.050,-.119]],.0085)-.010*line(x,y,[[-.040,-.139],[0,-.141],[.040,-.139]],.009)+.018*mound(x,y,0,-.156,.052,.020);
 return z;
};
const cells=(x:number,y:number)=>cell(x+.012*noise(x*40,y*40,1),y*.8+.3*x+.012*noise(x*40+7,y*40,2),.031,3),charred=(x:number,y:number)=>-.0032-.0058*cells(x,y);
/** Round the head, and at the temples far enough back to end under the hair and behind the ear: a face, not a mask in a frame. */
const curve=(x:number,y:number)=>-.074*(Math.abs(x)/.135)**2.7-.016*(Math.abs(y)/.165)**2.6-.050*smooth(.112,.138,Math.abs(x))*smooth(-.05,.0,y);
const up=(x:number,y:number)=>(relief(x,y-.004)-relief(x,y+.004))/.008;
/** One crack from the hairline into the brow, one under the cheek. */
const crackle=(x:number,y:number)=>line(x,y,[[.052,.150],[.046,.120],[.056,.096],[.050,.074]],.0020)+line(x,y,[[.100,-.018],[.092,-.044],[.103,-.078]],.0020);
/** How deep a place lies among its surroundings: that is where soot stays, and it stays nowhere else. */
const grooved=(x:number,y:number)=>{const h=.0085;return smooth(.0010,.0062,(relief(x+h,y)+relief(x-h,y)+relief(x,y+h)+relief(x,y-h))/4-relief(x,y));};
/** One half of the face, or of the jaw: its own block. The edge towards the other one is ragged, but only that edge: farther in it
 * would tear the nose into strips; and the columns stand closest beside the nose, where the relief is steepest. */
function half(s:Sculpt,d:number,o:{bind:string;nu:number;nv:number;top:(a:number)=>number;low:(a:number)=>number;wide:(y:number)=>number;reach:number;back?:number}){
 const n=o.nu,m=o.nv,W=n+2,H=m+1,white=d>0,back=o.back??.045,flat=(u:number,v:number)=>{const i=Math.round(u*W),j=Math.round(v*H),t=Math.max(0,Math.min(1,(i-1)/n)),q=t*(.80+.20*t),w=Math.min(1,j/m),nominal=mix(MIDDLE,d*o.reach,q),a=Math.abs(nominal),y=mix(o.top(a),o.low(a),w),edge=border(y);return {x:mix(MIDDLE,d*o.reach*o.wide(y),q)+(edge-MIDDLE+d*.0011)*(1-q)**3,y,in:i===0||i===W?1:0,under:j>m?1:0,edge};};
 // The gesso is whole where the face is: it has gone from one large piece over the temple, along the split no more than a nail's
 // breadth, and at the edges. A face covered with specks is only a texture.
 const chips=(x:number,y:number,edge:number)=>smooth(.60,.65,noise(x*34+3,y*30,2.2)*.62+noise(x*95,y*84,7)*.24+.34*(1-smooth(0,.0050,Math.abs(x-edge)))+.42*mound(x,y,.100,.140,.052,.060)+.30*mound(x,y,.098,-.092,.028,.030)+.22*smooth(.114,.137,Math.abs(x))+.16*smooth(-.140,-.172,y)-.09);
 s.net({nu:W,nv:H,exact:true,flip:d<0,bind:o.bind,stuff:white?GESSO:CHAR,
  at:(u,v,p)=>{const f=flat(u,v);p.set(f.x,f.y+(f.under?.004:0),curve(f.x,f.y)+relief(f.x,f.y)+(white?-.0016*noise(f.x*210,f.y*190):charred(f.x,f.y))-(f.in?(Math.abs(f.x-f.edge)<.02?.030:back):0)-(f.under?.030:0));p.x+=FACE[0];p.y+=FACE[1];p.z+=FACE[2];},
  shade:(_p,u,v)=>{const f=flat(u,v);return white?(1-.30*smooth(.0,1,Math.max(0,-up(f.x,f.y)*.35)))*(1-.8*Math.min(1,crackle(f.x,f.y))):.75+.5*noise(f.x*60,f.y*60);},
  blend:white?[[SUSU,(_p,u,v)=>{const f=flat(u,v);return Math.min(.86,.80*grooved(f.x,f.y)+.55*line(f.x,f.y,[[.060,-.004],[.063,-.034],[.060,-.060]],.0075,true)*noise(f.x*90,f.y*20)+.25*smooth(.62,.80,noise(f.x*26,f.y*9+2,5)));}],
     [CHAR,(_p,u,v)=>{const f=flat(u,v);return Math.max(chips(f.x,f.y,f.edge),f.in||f.under);}],[HOLE,(_p,u,v)=>{const f=flat(u,v);return Math.max(smooth(.35,.75,socket(f.x,f.y)),f.in&&Math.abs(f.x-f.edge)<.02?1:0);}]]
   :[[ASH,(_p,u,v)=>{const f=flat(u,v);return .62*smooth(.25,1.1,up(f.x,f.y))*smooth(.3,.6,noise(f.x*40,f.y*40,3))*(1-cells(f.x,f.y));}],[HOLE,(_p,u,v)=>{const f=flat(u,v);return Math.max(smooth(.35,.75,socket(f.x,f.y)),.75*cells(f.x,f.y),f.in&&Math.abs(f.x-f.edge)<.02?1:0);}]]});
}
export function head(s:Sculpt){
 const n=(x:number)=>along(s,x),[,fy,fz]=FACE;
 const upper={top:(a:number)=>.166-.012*(a/.137)**2-.004*noise(a*90,2),low:(a:number)=>a<.050?-.062-.014*smooth(.028,.050,a):mix(-.106,-.090,smooth(.07,.137,a)),wide:(y:number)=>1-.05*smooth(.09,.166,y)-.06*smooth(-.03,-.11,y),reach:.137};
 half(s,1,{...upper,bind:'faceL',nu:n(28),nv:n(50)});half(s,-1,{...upper,top:(a:number)=>upper.top(a)-.034*smooth(.03,.13,a),bind:'faceR',nu:n(18),nv:n(38)});
 // The jaw slides up between the cheeks; its lower edge turns under the chin.
 const jaw={top:(a:number)=>-.1165-.004*smooth(.05,0,a)+.020*smooth(.055,.10,a),low:(a:number)=>-.172+.030*smooth(.045,.10,a),wide:(y:number)=>1-.22*smooth(-.115,-.170,y),reach:.108};
 half(s,1,{...jaw,bind:'jaw',nu:n(18),nv:n(11)});half(s,-1,{...jaw,bind:'jaw',nu:n(12),nv:n(9)});
 s.net({nu:12,nv:3,exact:true,stuff:CHAR,bind:'jaw',at:(u,v,p)=>{const x=(u*2-1)*.098,b=v*3;p.set(x,fy+(-.170+.028*smooth(.045,.10,Math.abs(x)))+[.002,-.004,-.002,.012][b],fz+curve(x,-.16)-[.012,.040,.080,.115][b]);}});
 // Throat and gums: nothing in there gives any light back.
 s.ball([0,fy-.092,fz-.052],[.074,.062,.044],{around:10,steps:6,stuff:HOLE,bind:'head'});s.ball([0,fy+.012,fz-.075],[.105,.075,.030],{around:8,steps:4,stuff:HOLE,bind:'head'});
 const tooth=(x:number,y:number,w:number,l:number,bind:string,stuff:Stuff)=>{const z=fz+curve(x,y)-.012,d=Math.sign(l);s.limb([[x,y+fy+d*.008,z-.004],[x+.0006,y+fy-l*.45,z],[x-.001,y+fy-l,z-.003]],[w,w*.98,w*.55],{around:6,steps:3,flat:.75,stuff,bind,shade:p=>.75-.5*smooth(.4,1,Math.abs(p.y-fy-y+l)/Math.abs(l))});};
 tooth(.0125,-.066,.0066,.021,'faceL',GESSO);tooth(.0270,-.067,.0060,.017,'faceL',GESSO);tooth(.0425,-.070,.0058,.034,'faceL',GESSO);tooth(-.026,-.066,.0056,.014,'faceR',CHAR);tooth(.0290,-.122,.0062,-.019,'jaw',GESSO);
 // Skull, and over it the hair as it is carved on such figures: from the hairline all round every strand runs up to the knot. That
 // was burnt off flat, and on its right the fire took more.
 s.loft(([[2.330,.120,.120,-.012],[2.26,.133,.130,-.010],[2.16,.131,.124,-.008],[2.08,.122,.112,-.002],[2.030,.112,.104,0]] as const).map(([y,rx,rz,z])=>({at:[0,y,z] as Vec,rx,rz,round:.9})),{around:16,steps:5,level:true,stuff:CHAR,bind:'head',cut:u=>Math.abs(u-.5)>.29,shade:p=>.7*scorched(p)});
 const sunk=(p:THREE.Vector3)=>{p.y-=.034*smooth(-.03,.13,-p.x)*smooth(2.28,2.39,p.y);p.x-=.012*smooth(2.3,2.42,p.y);},LOCKS=s.detail<1?20:32,nh=along(s,8),
  // A groove and a back to every strand; strands of unequal strength.
  strand=(u:number)=>{const k=Math.round(u*LOCKS*2),i=Math.floor(k/2)%LOCKS,q=dice(i+61);return {high:(.40+.60*q())*(k%2),shift:.7*(q()-.5)};},
  line0=(a:number)=>{const b=Math.abs(a);return b<1?mix(2.352,2.330,smooth(0,1,b)):b<1.42?mix(2.330,2.232,smooth(1,1.42,b)):b<2.1?mix(2.232,2.222,(b-1.42)/.68):mix(2.222,2.090,smooth(2.1,2.9,b));};
 s.net({nu:LOCKS*2,nv:nh,exact:true,closed:true,flip:true,stuff:CHAR,bind:'head',
  at:(u,V,p)=>{const j=Math.round(V*nh),v=Math.max(0,(j-1)/(nh-1)),q=strand(u),a=(u*2-1)*Math.PI+q.shift*.12*Math.sin(Math.PI*v)+.10*v*Math.sin(u*25),y0=line0(a),fade=1-.75*smooth(.55,1,v),lip=j?0:.018,rise=Math.sin(v*Math.PI/2)**.92,
    k=mix(1,.52,v**2.5)*(1+.045*Math.sin(Math.PI*Math.min(1,v*1.7)))*(y0<2.2?.93:1),rx=.143*k-lip+.013*q.high*fade,rz=(Math.abs(a)<1.57?.150:.143)*k-lip+.013*q.high*fade;
   p.set(Math.sin(a)*rx,mix(y0+.010*(noise(u*LOCKS*1.3,2.1)-.5),2.404,rise)+(j?0:.004),Math.cos(a)*rz-.004);sunk(p);},
  shade:(p,u,v)=>scorched(p)*mix(.30,1.15,strand(u).high)*(v<.01?.4:1),blend:[[COAL,p=>smooth(.45,.70,noise(p.x*7,p.y*6,p.z*7+7)+.35*smooth(0,.12,-p.x))],[ASH,(p,u)=>.60*strand(u).high*smooth(2.26,2.39,p.y)*smooth(.32,.62,noise(p.x*14,p.y*9,p.z*14+3))]]});
 const nt=n(11);facets(s,{nu:nt,nv:3,bind:'head',seed:137,ash:.4,shade:()=>.7,at:(i,j,p)=>{const a=i%nt/nt*Math.PI*2,q=[0,.55,.70,1][j],w=j<3?.70+.55*noise(Math.sin(a)*2+3,Math.cos(a)*2):1;p.set(Math.sin(a)*.082*q*w,[2.404,2.424,2.402,2.392][j]+.026*(noise(Math.sin(a)*3+j,Math.cos(a)*3)-.5)*(j<3?1:0),Math.cos(a)*.086*q*w-.004);sunk(p);}});
 // Ears: a long lobe on the white side, a stump on the burnt one.
 const ear=(d:number,stuff:Stuff,ry:number)=>s.ball([d*.139,2.178,.012],[.015,ry,.036],{around:12,steps:10,turn:[.12,d*.16,d*-.03],stuff,bind:d>0?'faceL':'faceR',blend:[[CHAR,p=>d<0?1:smooth(.55,.66,noise(p.x*30,p.y*44,p.z*44))],[SUSU,p=>smooth(.62,.30,Math.hypot((p.y-2.196)/(ry*.62),(p.z-.016)/.026))]],
  push:p=>{const y=(p.y-2.178)/ry,z=(p.z-.012)/.036,rim=Math.hypot(y*.86-.10,z*.9);p.x+=d*(.012*Math.exp(-(((rim-.80)/.17)**2))-.022*smooth(.62,.20,Math.hypot((y-.18)/.62,z/.72)));if(y<-.35)p.z+=.016*(-.35-y);}});
 ear(1,GESSO,.074);ear(-1,CHAR,.044);
}
/** The right hand, modelled hanging with its palm to the front. Only the palm side kept its white; soot sits in the carved lines. */
export function hand(s:Sculpt,wrist:Vec,size:number){
 const place=(p:THREE.Vector3)=>p.set(wrist[0]+p.x*size,wrist[1]+p.y*size,wrist[2]+p.z*size),r=dice(5),wide=(y:number)=>.040+.023*smooth(0,-.060,y)-.004*smooth(-.110,-.135,y);
 const lines=(x:number,y:number)=>Math.min(1,line(x,y,[[.060,-.086],[.022,-.094],[-.006,-.104],[-.020,-.118]],.0056,true)+line(x,y,[[-.056,-.070],[-.018,-.074],[.016,-.064],[.044,-.040]],.0056,true)+line(x,y,[[-.056,-.064],[-.024,-.056],[-.006,-.038],[-.004,-.008]],.0060,true)+.7*line(x,y,[[.008,-.018],[.012,-.060],[.006,-.098]],.0044,true));
 const FINGERS=[[-.0460,-.106,.128,-.20,.0170,'fingersA'],[-.0155,-.112,.144,-.05,.0178,'fingersA'],[.0150,-.110,.135,.10,.0170,'fingersB'],[.0445,-.100,.110,.30,.0150,'fingersB'],[-.030,-.034,.128,-.86,.0190,'thumb']] as const;
 const swell=(x:number,y:number)=>.021*mound(x,y,-.036,-.046,.032,.050,.35)+.014*mound(x,y,.038,-.064,.027,.058)+FINGERS.slice(0,4).reduce((z,f)=>z+.011*mound(x,y,f[0],-.112,.0165,.019),0)-.007*mound(x,y,.002,-.076,.030,.028)-.0046*lines(x,y);
 const nu=along(s,26),nv=along(s,30),nb=s.detail<1?4:8,spot=(u:number,v:number)=>{const i=Math.round(u*(nu+2)),j=Math.round(v*(nv+2)),q=Math.max(0,Math.min(1,(i-1)/nu)),w=Math.max(0,Math.min(1,(j-1)/nv)),y=.010-.144*w;return {x:(q*2-1)*wide(y),y,w,in:i===0||i===nu+2||j===0||j===nv+2};};
 s.net({nu:nu+2,nv:nv+2,exact:true,stuff:BURNT,bind:'handR',at:(u,v,p)=>{const f=spot(u,v),e=Math.abs(f.x)/wide(f.y);place(p.set(f.x,f.y,.017-.017*e**3+swell(f.x,f.y)-(.030*smooth(.88,1,f.w)+(f.in?.020:0))*(1-.88*e**3)));},
  shade:(_p,u,v)=>spot(u,v).in?.3:1,blend:[CHAR,(_p,u,v)=>{const f=spot(u,v),edge=Math.min(1-Math.abs(f.x)/wide(f.y),(.010-f.y)/.05);return f.in?1:Math.max(.9*lines(f.x,f.y),smooth(.60,.68,noise(f.x*52+3,f.y*44,1.5)*.85+noise(f.x*120,f.y*100,3)*.15+.34*(1-smooth(0,.16,edge))));}]});
 // The back stayed black: lean, with a tendon running down to the knuckle of each finger.
 const BACK=[[.012,.028,.002],[-.030,.026,.004],[-.072,.024,.009],[-.108,.024,.016],[-.139,.032,.003]] as const;
 facets(s,{nu:nb,nv:BACK.length-1,bind:'handR',seed:141,ash:.45,shade:p=>p.z<wrist[2]-.028*size?1:.72,at:(i,j,p)=>{const [y,flesh,tendon]=BACK[j],q=1-i/nb*2,rise=i%2?1:0;place(p.set(q*wide(y)*1.02,y,.004-(flesh+tendon*rise)*(1-Math.abs(q)**4)-.002*r()));}});
 // Fingers of three lengths each, bent back at the root and hooked at the tip: a hand held open by force, not one that greets.
 FINGERS.forEach(([x,y,l,a,w,bind],k)=>{
  const thumb=k===4,[one,two]=thumb?[.50,.78]:[.44,.72],si=Math.sin(a),co=Math.cos(a),bend=(t:number)=>(thumb?.30:-.20-.05*(k%2))+(thumb?-.10:.28)*smooth(one-.07,one+.07,t)+(thumb?.42:.58)*smooth(two-.07,two+.07,t);
  const rows=s.detail<1?[0,.30,one,.58,two,.90,.975]:[0,.18,one-.09,one,one+.09,.63,two,two+.09,.91,.975],na=along(s,10),spine=rows.map(()=>new THREE.Vector3(x,y,thumb?.010:.002)),D=new THREE.Vector3(),B=new THREE.Vector3();
  for(let i=1;i<rows.length;i++){spine[i].copy(spine[i-1]);for(let h=0;h<8;h++){const b=bend(mix(rows[i-1],rows[i],(h+.5)/8));spine[i].addScaledVector(D.set(si*Math.cos(b),-co*Math.cos(b),Math.sin(b)),l*(rows[i]-rows[i-1])/8);}}
  const crease=(t:number)=>Math.max(Math.exp(-(((t-one)/.035)**2)),Math.exp(-(((t-two)/.035)**2)));
  s.net({nu:na,nv:rows.length-1,exact:true,closed:true,ends:[false,true],stuff:BURNT,bind,
   at:(u,v,p)=>{const i=Math.round(v*(rows.length-1)),t=rows[i],c=u*Math.PI*2,front=Math.cos(c),b=bend(t),d=crease(t),q=w*(1-.22*t)*(t>.96?.52:t>.89?.86:1)*(1+(front>0?-.16*d*front:.10*d)+(front>0?.10*front*(1-d):0));p.copy(spine[i]).addScaledVector(D.set(co,si,0),Math.sin(c)*q).addScaledVector(B.set(-si*Math.sin(b),co*Math.sin(b),Math.cos(b)),front*q);place(p);},
   blend:[CHAR,(p,u,v)=>{const t=rows[Math.round(v*(rows.length-1))],front=Math.cos(u*Math.PI*2);return Math.max(smooth(.30,-.05,front),.85*crease(t),smooth(.58,.68,noise(p.x*44,p.y*40,p.z*44+k)+.22*smooth(.80,1,t)));}]});
 });
}

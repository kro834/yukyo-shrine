import * as THREE from 'three';
import {dice,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {HOLE,SUSU} from '../palette.ts';
import {line,mound,pit} from '../relief.ts';
import {ASH,BURNT,CHAR,GESSO,block,cell,facets} from './_wrath-wood.ts';

/** Middle of the face in the figure. Its own measures run in metres from there: x to its left, y up. */
export const FACE:Vec=[0,2.200,.158];
type Two=readonly [number,number];
const both=(x:number,y:number,points:readonly Two[],w:number,taper=false)=>line(Math.abs(x),y,points,w,taper);
/** Where the white half ends and the burnt half begins. */
const border=(y:number)=>.010+.016*(noise(y*34+9,1.7)-.5)+.009*(noise(y*95,4.2)-.5);
const socket=(x:number,y:number)=>Math.max(pit(x,y,-.054,.017,.0285,.0205,.16,.30),pit(x,y,.054,.017,.0290,.0212,-.18,.30));
/** The face of the open mouth, as such guardians have been carved for thirteen hundred years, and nothing about it is mild:
 * brows like two beams, a nose as broad as the mouth is square, cheeks clenched into knobs. */
const relief=(x:number,y:number)=>{
 const a=Math.abs(x);let z=.012*mound(x,y,0,.105,.13,.075);
 z+=.034*both(x,y,[[.122,.104],[.066,.064],[.020,.026]],.021)+.012*both(x,y,[[.120,.083],[.070,.043],[.030,.012]],.013);
 z-=.010*both(x,y,[[.0085,.082],[.0075,.036]],.0065)-.012*mound(x,y,0,.060,.012,.045);
 z-=.007*(line(x,y,[[-.070,.128],[-.030,.114],[0,.120],[.034,.112],[.074,.130]],.008,true)+line(x,y,[[-.052,.148],[0,.138],[.050,.150]],.007,true));
 z+=.013*Math.max(0,Math.max(pit(x,y,-.054,.017,.041,.031,.16,.5),pit(x,y,.054,.017,.0415,.0315,-.18,.5))-socket(x,y))-.045*socket(x,y);
 z+=.020*mound(x,y,0,.010,.019,.050)+.030*mound(x,y,0,-.030,.027,.026)+.020*(mound(x,y,-.0235,-.037,.017,.014)+mound(x,y,.0235,-.037,.017,.014))-.014*(mound(x,y,-.012,-.0475,.0085,.0060)+mound(x,y,.012,-.0475,.0085,.0060));
 z+=.026*mound(a,y,.076,-.030,.034,.030)-.010*mound(a,y,.114,.022,.026,.040);
 z+=.018*both(x,y,[[.028,-.036],[.052,-.050],[.074,-.078],[.066,-.128]],.012)-.007*both(x,y,[[.040,-.030],[.062,-.054],[.088,-.086]],.007);
 z+=.012*line(x,y,[[-.056,-.076],[-.034,-.063],[0,-.060],[.034,-.063],[.056,-.076]],.010)-.006*line(x,y,[[0,-.050],[0,-.060]],.006);
 // Jaw: a lip like a rim, a hollow, a square chin.
 z+=.011*line(x,y,[[-.050,-.119],[-.026,-.126],[.026,-.126],[.050,-.119]],.0085)-.010*line(x,y,[[-.040,-.139],[0,-.141],[.040,-.139]],.009)+.018*mound(x,y,0,-.156,.052,.020);
 return z;
};
const charred=(x:number,y:number)=>{const c=cell(x,y*.9+.3*x,.026,3);return -.0032-.0070*c;};
const curve=(x:number,y:number)=>-.078*(Math.abs(x)/.135)**2.7-.016*(Math.abs(y)/.165)**2.6;
const up=(x:number,y:number)=>(relief(x,y-.004)-relief(x,y+.004))/.008;
const crackle=(x:number,y:number)=>line(x,y,[[.034,.165],[.040,.128],[.030,.098],[.046,.066]],.0024)+line(x,y,[[.096,-.010],[.088,-.040],[.100,-.075]],.0022);
/** One half of the face, or of the jaw: its own block, with a ragged edge towards the other one. */
function half(s:Sculpt,d:number,o:{bind:string;nu:number;nv:number;top:(a:number)=>number;low:(a:number)=>number;wide:(y:number)=>number;reach:number;back?:number}){
 const n=o.nu,m=o.nv,W=n+2,H=m+1,white=d>0,back=o.back??.045,flat=(u:number,v:number)=>{const i=Math.round(u*W),j=Math.round(v*H),q=Math.max(0,Math.min(1,(i-1)/n)),w=Math.min(1,j/m),nominal=mix(.010,d*o.reach,q),a=Math.abs(nominal),y=mix(o.top(a),o.low(a),w),edge=border(y);return {x:mix(edge+d*.0011,d*o.reach*o.wide(y),q),y,in:i===0||i===W?1:0,under:j>m?1:0,edge};};
 const chips=(x:number,y:number,edge:number)=>smooth(.50,.60,noise(x*55+3,y*48,2.2)*.6+noise(x*150,y*130,7)*.4+.30*(1-smooth(0,.022,Math.abs(x-edge)))+.20*smooth(.105,.137,Math.abs(x))+.16*smooth(.125,.165,y)+.10*smooth(-.09,-.165,y)-.05);
 s.net({nu:W,nv:H,exact:true,flip:d<0,bind:o.bind,stuff:white?GESSO:CHAR,
  at:(u,v,p)=>{const f=flat(u,v);p.set(f.x,f.y+(f.under?.004:0),curve(f.x,f.y)+relief(f.x,f.y)+(white?-.0016*noise(f.x*210,f.y*190):charred(f.x,f.y))-(f.in?(Math.abs(f.x-f.edge)<.02?.030:back):0)-(f.under?.030:0));p.x+=FACE[0];p.y+=FACE[1];p.z+=FACE[2];},
  shade:(_p,u,v)=>{const f=flat(u,v);return white?(1-.45*smooth(.0,1,Math.max(0,-up(f.x,f.y)*.35)))*(1-.8*Math.min(1,crackle(f.x,f.y))):.75+.5*noise(f.x*60,f.y*60);},
  blend:white?[[SUSU,(_p,u,v)=>{const f=flat(u,v),hollow=both(f.x,f.y,[[.040,-.030],[.062,-.054],[.088,-.086]],.012)+.8*mound(f.x,f.y,.054,.030,.046,.030)+.7*both(f.x,f.y,[[.0085,.090],[.0075,.030]],.010)+.7*mound(f.x,f.y,0,-.052,.034,.012);return Math.min(.88,.75*hollow+.55*smooth(.55,.8,noise(f.x*26,f.y*9+2,5)));}],
     [CHAR,(_p,u,v)=>{const f=flat(u,v);return Math.max(chips(f.x,f.y,f.edge),f.in||f.under);}],[HOLE,(_p,u,v)=>{const f=flat(u,v);return Math.max(smooth(.35,.75,socket(f.x,f.y)),f.in&&Math.abs(f.x-f.edge)<.02?1:0);}]]
   :[[ASH,(_p,u,v)=>{const f=flat(u,v);return .62*smooth(.25,1.1,up(f.x,f.y))*smooth(.3,.6,noise(f.x*40,f.y*40,3))*(1-cell(f.x,f.y*.9+.3*f.x,.026,3));}],[HOLE,(_p,u,v)=>{const f=flat(u,v);return Math.max(smooth(.35,.75,socket(f.x,f.y)),.75*cell(f.x,f.y*.9+.3*f.x,.026,3),f.in&&Math.abs(f.x-f.edge)<.02?1:0);}]]});
}
export function head(s:Sculpt){
 const k=Math.sqrt(s.detail),n=(x:number)=>Math.round(x*k),[,fy,fz]=FACE;
 const upper={top:(a:number)=>.166-.012*(a/.137)**2-.004*noise(a*90,2),low:(a:number)=>a<.050?-.062-.014*smooth(.028,.050,a):mix(-.106,-.090,smooth(.07,.137,a)),wide:(y:number)=>1-.05*smooth(.09,.166,y)-.06*smooth(-.03,-.11,y),reach:.137};
 half(s,1,{...upper,bind:'faceL',nu:n(24),nv:n(50)});half(s,-1,{...upper,bind:'faceR',nu:n(23),nv:n(47)});
 // The jaw slides up between the cheeks; its lower edge turns under the chin.
 const jaw={top:(a:number)=>-.1165-.004*smooth(.05,0,a)+.020*smooth(.055,.10,a),low:(a:number)=>-.172+.030*smooth(.045,.10,a),wide:(y:number)=>1-.22*smooth(-.115,-.170,y),reach:.108};
 half(s,1,{...jaw,bind:'jaw',nu:n(18),nv:n(12)});half(s,-1,{...jaw,bind:'jaw',nu:n(18),nv:n(12)});
 s.net({nu:12,nv:3,exact:true,stuff:CHAR,bind:'jaw',at:(u,v,p)=>{const x=(u*2-1)*.098,b=v*3;p.set(x,fy+(-.170+.028*smooth(.045,.10,Math.abs(x)))+[.002,-.004,-.002,.012][b],fz+curve(x,-.16)-[.012,.040,.080,.115][b]);}});
 // Throat and gums: nothing in there gives any light back.
 s.ball([0,fy-.092,fz-.052],[.074,.062,.044],{around:10,steps:6,stuff:HOLE,bind:'head'});s.ball([0,fy+.012,fz-.075],[.105,.075,.030],{around:8,steps:4,stuff:HOLE,bind:'head'});
 const tooth=(x:number,y:number,w:number,l:number,bind:string,stuff:Stuff)=>{const z=fz+curve(x,y)-.012,d=Math.sign(l);s.limb([[x,y+fy+d*.008,z-.004],[x+.0006,y+fy-l*.45,z],[x-.001,y+fy-l,z-.003]],[w,w*.98,w*.55],{around:6,steps:3,flat:.75,stuff,bind,shade:p=>.75-.5*smooth(.4,1,Math.abs(p.y-fy-y+l)/Math.abs(l))});};
 tooth(.0125,-.066,.0066,.021,'faceL',GESSO);tooth(.0270,-.067,.0060,.017,'faceL',GESSO);tooth(.0425,-.070,.0058,.034,'faceL',GESSO);tooth(-.026,-.066,.0056,.014,'faceR',CHAR);tooth(.0290,-.122,.0062,-.019,'jaw',GESSO);
 // Skull: hair combed up in ridges, and where the knot stood a flat, burnt-off stump.
 const hair=(x:number,y:number,z:number)=>.010*Math.abs(Math.sin(Math.atan2(x,z)*11+y*9))*smooth(2.20,2.28,y);
 block(s,{levels:[[2.398,.118,.128,0,.022],[2.372,.139,.150,0,.020],[2.30,.147,.153,0,.014],[2.20,.146,.140,0,.008],[2.10,.128,.118,0,.004],[2.035,.100,.095,0,.0]],from:-Math.PI,to:Math.PI,nu:19,nv:8,bind:'head',seed:131,square:1.22,relief:hair,ash:.6,cuts:[false,false],skip:(i,j)=>{const a=Math.abs((i+.5)/Math.round(19*k)*2-1);return a<.24&&j>=Math.round(8*k)*.22;}});
 facets(s,{nu:11,nv:3,bind:'head',seed:137,ash:.8,at:(i,j,p)=>{const a=i%11/11*Math.PI*2,q=[1,.52,.44,0][j],w=.92+.16*noise(Math.sin(a)*2+3,Math.cos(a)*2);p.set(Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.82*.118*q*w,[2.398,2.390,2.422,2.404][j]+.010*(noise(a*3,j)-.5)*(j?1:0),.022+Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.82*.128*q*w);}});
 // Ears: a long lobe on the white side, a stump on the burnt one.
 const ear=(d:number,stuff:Stuff,ry:number)=>s.ball([d*.150,2.190,.020],[.020,ry,.042],{around:10,steps:9,turn:[.12,d*.38,d*-.10],stuff,bind:d>0?'faceL':'faceR',blend:[CHAR,p=>d<0?1:smooth(.45,.62,noise(p.x*30,p.y*44,p.z*44))],
  push:p=>{const y=(p.y-2.190)/ry,z=p.z-.020,rim=Math.hypot(y*.8-.12,z/.042);p.x+=d*(.010*smooth(.95,.70,Math.abs(rim-.75)*2)-.016*smooth(.60,.15,rim));if(y<-.45)p.z+=.012*(-.45-y);}});
 ear(1,GESSO,.082);ear(-1,CHAR,.046);
}
/** The right hand, modelled hanging with its palm to the front. Only the palm kept its white; the lines in it are carved. */
export function hand(s:Sculpt,wrist:Vec){
 const [wx,wy,wz]=wrist,k=Math.sqrt(s.detail),r=dice(5),wide=(y:number)=>.040+.022*smooth(0,-.055,y)+.002*smooth(-.06,-.125,y);
 const lines=(x:number,y:number)=>line(x,y,[[.054,-.088],[.022,-.096],[-.006,-.108],[-.022,-.122]],.0050,true)+line(x,y,[[-.050,-.070],[-.018,-.074],[.016,-.066],[.040,-.044]],.0048,true)+line(x,y,[[-.050,-.066],[-.024,-.058],[-.008,-.038],[-.006,-.012]],.0052,true)+.7*line(x,y,[[.006,-.022],[.010,-.060],[.006,-.100]],.0038,true);
 const swell=(x:number,y:number)=>.019*mound(x,y,-.034,-.044,.034,.052,.35)+.013*mound(x,y,.036,-.062,.028,.060)+.011*(mound(x,y,-.040,-.118,.017,.018)+mound(x,y,-.013,-.123,.016,.017)+mound(x,y,.014,-.121,.016,.017)+mound(x,y,.040,-.114,.016,.017))-.006*mound(x,y,0,-.078,.030,.030)-.0042*Math.min(1,lines(x,y));
 const nu=Math.round(26*k),nv=Math.round(27*k),spot=(u:number,v:number)=>{const i=Math.round(u*(nu+2)),j=Math.round(v*(nv+2)),q=Math.max(0,Math.min(1,(i-1)/nu)),w=Math.max(0,Math.min(1,(j-1)/nv)),y=.006-.136*w-.006*Math.cos((q*2-1)*1.4)*w;return {x:(q*2-1)*wide(y),y,in:i===0||i===nu+2||j===0||j===nv+2};};
 s.net({nu:nu+2,nv:nv+2,exact:true,stuff:BURNT,bind:'handR',at:(u,v,p)=>{const f=spot(u,v),e=(f.x/.064)**2;p.set(wx+f.x,wy+f.y,wz+.017-.007*e+swell(f.x,f.y)-(f.in?.024:0));},
  shade:(_p,u,v)=>{const f=spot(u,v);return (1-.72*Math.min(1,lines(f.x,f.y)))*(f.in?.3:1);},blend:[CHAR,(_p,u,v)=>{const f=spot(u,v),edge=Math.min(1-Math.abs(f.x)/wide(f.y),(f.y+.136)/.05,(-f.y+.01)/.05);return f.in?1:smooth(.54,.64,noise(f.x*62+3,f.y*55,1.5)*.65+noise(f.x*170,f.y*160,3)*.35+.30*(1-smooth(0,.16,edge)));}]});
 facets(s,{nu:6,nv:6,bind:'handR',seed:141,ash:.45,at:(i,j,p)=>{const y=.010-.142*j/6,q=1-i/6*2,x=q*wide(y)*1.02;p.set(wx+x,wy+y,wz+.004-(.030+.010*Math.abs(Math.cos(q*5.5))*smooth(.2,1,j/6))*(1-Math.abs(q)**3.2)-.004*r());}});
 // Fingers of three cut lengths each, thick at the joints.
 const fingers=[[-.044,-.126,.112,-.30,.0165,'fingersA'],[-.0145,-.133,.126,-.09,.0172,'fingersA'],[.0155,-.131,.117,.13,.0165,'fingersB'],[.0440,-.122,.092,.36,.0145,'fingersB'],[-.050,-.040,.108,-.86,.0190,'thumb']] as const;
 fingers.forEach(([x,y,l,a,w,bind],f)=>{const thumb=f===4,nj=9,na=7,si=Math.sin(a),co=Math.cos(a),bend=thumb?.10:.05,X=(t:number)=>x+si*l*t+(thumb?.018*Math.sin(t*2.2):0),Y=(t:number)=>y+.012-co*(l+.012)*t,Z=(t:number)=>(thumb?.012:.004)+bend*l*4*t*(1-t)*.5+(f===3?.006:0)*t;
  const thick=(t:number)=>w*(t>.985?.30:t>.93?.80:1-.20*t+.10*Math.exp(-(((t-.40)/.07)**2))+.08*Math.exp(-(((t-.72)/.06)**2)));
  const rows=[0,.18,.34,.42,.56,.69,.76,.90,.96,1],pt=(i:number,j:number,p:THREE.Vector3)=>{const t=rows[j],c=i%na/na*Math.PI*2+.22,q=thick(t),sx=Math.sin(c)*q,sz=Math.cos(c)*q*.94;p.set(wx+X(t)+sx*co,wy+Y(t)+sx*si,wz+Z(t)+sz);};
  facets(s,{nu:na,nv:nj,bind,seed:151+f,ash:.35,white:(p,n)=>smooth(.05,.45,n.z)*smooth(.62,.52,noise(p.x*70,p.y*60,p.z*70))*(thumb?smooth(.0,.35,1-(wy-p.y)/.03+1):1),at:pt});});
}

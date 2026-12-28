import * as THREE from 'three';
import {handOver,mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,HADA,HADA_K,KURO,SHIBU,TSUME} from '../palette.ts';
import {skirt} from '../cloth.ts';

/** Cloth and flesh of 遠見の厨子: a robe wound tight around almost nothing, a neck in cotton, one ordinary arm and one that is too long.
 * `d` is the side of the long arm. */
export const SKIRT=skirt({top:1.30,knee:.98,hem:.66,knees:[.145,.120],hems:[.150,.125]});
export const TRUNK=handOver(['hips','spine','chest'],[1.53,1.76],.10);
const TAU=Math.PI*2,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const GIRTH=[[.66,.150,.125],[1.0,.145,.120],[1.45,.114,.104],[1.85,.142,.113],[1.99,.150,.108],[2.03,.112,.090],[2.065,.074,.069]] as const;
/** Half width and half depth at a height; averaging three readings takes the corners off the table. */
export const girth=(y:number,k:1|2)=>{const read=(h:number)=>{let i=1;while(i<GIRTH.length-1&&h>GIRTH[i][0])i++;const a=GIRTH[i-1],b=GIRTH[i];return mix(a[k],b[k],Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0]))));},w=y>1.9?.018:.07;return (read(y-w)+2*read(y)+read(y+w))/4;};
/** Free edge of the left panel, which laps over the right one: from the pit of the neck down to its right shin. */
const lap=(y:number)=>y>1.44?mix(-.62,.16,smooth(1.44,2.06,y)):mix(-.50,-.62,smooth(.66,1.44,y));
/** Every fold is one pull in the cloth: bearing, where it starts, where it has run out, how far it wanders per metre, width, depth.
 * Below the sash they fall from where the cloth is gathered, above it they run up to the shoulder that carries it. */
const PULLS:readonly (readonly [number,number,number,number,number,number])[]=[
 [.22,1.42,.84,.30,.13,.011],[.78,1.41,1.02,.05,.17,.009],[1.28,1.42,.40,-.12,.13,.014],[1.90,1.40,1.10,.20,.17,.009],[2.45,1.42,.40,.10,.15,.015],[-2.70,1.42,.88,-.20,.14,.011],[-2.05,1.41,.40,.08,.15,.013],[-1.45,1.40,1.05,-.25,.12,.010],[-1.02,1.42,.70,-.05,.12,.012],[-.18,1.42,1.15,.45,.09,.007],
 [.62,1.12,.40,-.15,.16,.011],[3.05,1.18,.40,-.10,.15,.012],[-1.72,1.02,.40,.10,.14,.010],[1.75,1.00,.40,.0,.14,.009],
 [.52,1.47,1.90,.75,.15,.011],[1.12,1.47,1.84,.50,.13,.010],[1.95,1.47,1.80,-.45,.16,.010],[2.75,1.47,1.95,.35,.14,.012],[-2.35,1.47,1.86,.55,.15,.011],[-1.35,1.47,1.88,-.40,.14,.012],[-.95,1.50,1.78,-.30,.10,.007],[2.2,1.93,1.62,-.9,.16,.007],[-2.6,1.94,1.66,.8,.15,.007]];
const pulled=(a:number,y:number)=>{let deep=0;for(const [at,from,to,lean,wide,depth] of PULLS){const s=(y-from)/(to-from);if(s<=0||s>=1)continue;const w=wide*mix(.55,1.25,smooth(0,.6,s)),q=wrap(a-at-lean*Math.abs(y-from))/w;if(Math.abs(q)<1.6)deep+=depth*smooth(0,.10,s)*(1-smooth(.62,1,s))*Math.exp(-q*q*2.2);}return Math.min(.016,deep);};
/** The skirt has its own chains; everything from the hips upwards follows the trunk. */
const robed:Bind=(p,u,v)=>{const t=smooth(1.36,1.46,p.y),low=(SKIRT.bind as (p:THREE.Vector3,u:number,v:number)=>readonly (readonly [string,number])[])(p,u,v);return t>=1?(TRUNK as (p:THREE.Vector3,u:number,v:number)=>readonly (readonly [string,number])[])(p,u,v):low;};
const mud:readonly Layer[]=[[{...SHIBU,rough:.95,color:'#30231a'},p=>.8*(1-smooth(.68,.90,p.y+.05*noise(p.x*14,p.z*14)))],[DORO_DRY,p=>{const h=p.y+.035*noise(p.x*21,p.z*21,2);return .9*smooth(.655,.672,h)*(1-smooth(.690,.725,h))+.25*(1-smooth(.68,.84,h))*smooth(.5,.8,noise(p.x*45,p.y*45,p.z*45));}]];
export function robe(s:Sculpt,d:number){
 const hem=(a:number)=>.660+.016*(noise(Math.cos(a)*2.1+7,Math.sin(a)*2.1,3)-.5)+(d*Math.sin(a)>.6?.008:0)+.022*smooth(.35,.05,Math.abs(wrap(a-2.6)));
 // The first rows run down inside, so that the edge is a doubled one with something in it.
 const inside=[[.10,.020],[.045,.014],[.008,.0095],[0,.005],[.006,.0]],ys=[.70,.755,.82,.89,.96,1.03,1.10,1.17,1.24,1.31,1.37,1.415,1.44,1.47,1.52,1.58,1.65,1.72,1.79,1.86,1.92,1.965,1.995,2.02,2.045,2.065],rows=inside.length+ys.length;
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  const f=v*(rows-1),i=Math.min(rows-2,Math.floor(f)),q=f-i;let y=0,inset=0;const turn=u*TAU;
  for(const [k,w] of [[i,1-q],[i+1,q]] as const)if(k<inside.length){y+=w*(hem(turn+lap(.66))+inside[k][0]);inset+=w*inside[k][1];}else y+=w*(k===inside.length?mix(hem(turn+lap(.66)),ys[0],.8):ys[k-inside.length]);
  // Both sides of the lap stand on neighbouring lines of the net: that is the step where one panel ends upon the other.
  const a=turn+lap(y),under=u>.97?1:0,deep=pulled(a,y),r=-deep-inset+(under?-.004:.0045*smooth(.30,.0,u)*(1-smooth(1.98,2.05,y)))+.004*(noise(Math.cos(a)*2.3+5,y*3.1,Math.sin(a)*2.3)-.5);
  out.set(Math.sin(a)*(girth(y,1)+r),y-(d*Math.sin(a)<0?.010*smooth(1.80,1.98,y)*(1-smooth(2.0,2.06,y)):0),Math.cos(a)*(girth(y,2)+r)+.004*Math.exp(-((wrap(a-Math.PI)/.05)**2)));
 };
 const probe=new THREE.Vector3();
 const nu=Math.round(46*Math.sqrt(s.detail));
 s.net({nu,nv:Math.round((rows-1)*Math.sqrt(s.detail)),exact:true,closed:true,flip:true,stuff:SHIBU,bind:robed,blend:[[KURO,(_p,_u,v)=>v<2.5/(rows-1)?1:0],...mud],
  at:(u,v,out)=>at(u>1-1.2/nu?1-.12/nu:u,v,out),shade:(_p,u,v)=>{at(u,v,probe);const a=u*TAU+lap(probe.y);return 1-.52*Math.min(1,pulled(a,probe.y)/.014)-(u>.97?.35:0);}});
 // The floor looks up into it: a cap of dark cotton closes the skirt around the legs.
 s.net({nu:16,nv:1,closed:true,ends:[true,false],stuff:KURO,bind:SKIRT.bind,occlusion:.4,at:(u,v,out)=>{const a=u*TAU,k=mix(.72,1,v);out.set(Math.sin(a)*.134*k,.755,Math.cos(a)*.109*k);}});
 // Sash of the same cloth, twice around and drawn so tight that everything else hangs from it.
 const sash={...SHIBU,color:'#241811',rough:.8};
 s.loft([[1.404,.107,.097],[1.412,.1215,.1115],[1.432,.1235,.1135],[1.441,.1205,.1105],[1.450,.1245,.1145],[1.472,.1225,.1125],[1.479,.108,.098]].map(([y,rx,rz],i)=>({at:[0,y,0] as Vec,rx,rz,turn:i*.05})),{around:26,steps:6,level:true,stuff:sash,bind:TRUNK,push:p=>{const a=Math.atan2(p.x,p.z);p.y+=.010*Math.sin(a+.7)+.004*(noise(a*3+9,p.y*30)-.5);}});
}
/** Collar band, laid left over right like the robe itself, and the wound neck in it. */
export function neck(s:Sculpt){
 const around=(a:number,y:number,off:number):Vec=>[Math.sin(a)*(girth(y,1)+off),y,Math.cos(a)*(girth(y,2)+off)],band={...SHIBU,color:'#1f1510',rough:.80};
 s.strip([around(3.0,2.055,.012),around(2.1,2.062,.010),around(1.25,2.058,.010),around(.62,2.00,.013),around(.16,1.88,.012),around(-.22,1.72,.011),around(-.50,1.56,.011),around(-.62,1.47,.010)],.044,{across:[.80,.58,.1],thick:.009,steps:15,stuff:band,bind:TRUNK});
 s.strip([around(3.25,2.055,.009),around(-2.1,2.062,.008),around(-1.25,2.058,.008),around(-.66,2.00,.009),around(-.20,1.90,.007),around(.05,1.82,.003)],.042,{across:[-.80,.58,.1],thick:.008,steps:11,stuff:band,bind:TRUNK});
 const neckBind=handOver(['chest','neck','cabinet'],[2.045,2.225],.035),cotton:Stuff={color:'#6e655a',rough:.95,weave:1,mottle:.55};
 s.limb([[0,1.99,0],[.002,2.10,.004],[0,2.25,0]],[.054,.049,.050],{around:10,steps:4,ends:[false,false],stuff:{...cotton,color:'#4a4238'},bind:neckBind});
 // Five turns that do not lie evenly; the last ones are pushed together under the box.
 const turns=5.2,n=36;s.strip(Array.from({length:n+1},(_,i)=>{const t=i/n,a=t*turns*TAU+2.4,y=mix(2.022,2.238,t+.03*Math.sin(t*9))+.007*Math.sin(a+t*3),r=.0545+.0035*noise(i*.9,3)+.0015*Math.sin(t*turns*3);return [Math.sin(a)*r,y,Math.cos(a)*r*.98] as Vec;}),v=>.056-.012*noise(v*21,7),{across:[.05,1,.08],thick:.0042,steps:44,ragged:.16,stuff:cotton,bind:neckBind,shade:(_p,u)=>u>.30&&u<.7?.6:1});
}

const smoothed=(x:number,at:number,w:number)=>Math.exp(-(((x-at)/w)**2));
/** Arms hang straight at rest. `long` is .50 and .50, the other .455 and .32. */
export const REACH={long:[1.95,1.45,.95],short:[1.95,1.495,1.175]} as const;
export function arm(s:Sculpt,which:'Long'|'Short',d:number){
 const long=which==='Long',[top,elbow,wrist]=long?REACH.long:REACH.short,x=d*.150,upper='arm'+which,fore='fore'+which,hand='hand'+which,seed=long?3:8;
 const joint=handOver(['chest',upper,fore],[top+.012,elbow],.032),mouth=long?elbow+.055:wrist+.055;
 const drape=(p:THREE.Vector3)=>{const a=Math.atan2(p.x-x,p.z),h=p.y,ridge=Math.abs(noise(a*1.1+h*9+seed,h*17)-.5)*2,r=.0085*(1-ridge)**2*(1-smooth(top-.12,top+.01,h))+.004*(noise(a*2,h*8,seed)-.5);p.x-=Math.sin(a)*r;p.z-=Math.cos(a)*r;};
 // Sleeve: sewn on low, narrow, worn through at the lower edge and turned in there.
 const span=top-mouth,ring=(t:number,rx:number,rz:number,dy=0)=>({at:[t<.03?d*mix(.088,.140,t/.03):x,top+.030-t*(span+.030)+dy,-.004*t] as Vec,rx,rz});
 s.loft([ring(0,.040,.062,.004),ring(.03,.060,.071),ring(.16,.060,.068),ring(.42,.050,.058),ring(.72,.049,.058),ring(.93,.054,.066),ring(1,.056,.070),ring(1,.051,.064,.002),ring(1,.046,.058,.035)],{around:long?14:13,steps:long?14:17,level:true,ends:[false,true],stuff:SHIBU,bind:joint,push:(p,u,v)=>{drape(p);if(v>.80&&v<.96)p.y+=.020*(noise(u*9+seed,2)-.5)+(long?.016*smoothed(u,.3,.09):0);},blend:[[KURO,(_p,_u,v)=>v>.965?1:0],[DORO_DRY,(p,_u,v)=>v>.8?.5*smooth(.45,.8,noise(p.x*50,p.y*50,p.z*50)):0]],shade:p=>{const a=Math.atan2(p.x-x,p.z);return .62+.38*Math.min(1,Math.abs(noise(a*1.1+p.y*9+seed,p.y*17)-.5)*4);}});
 // Forearm: two bones and what is left between them, tendons towards the wrist.
 const from=long?elbow+.10:wrist+.10,length=elbow-wrist,flesh=handOver([upper,fore,hand],[elbow,wrist],.020),y=(t:number)=>elbow-t*length;
 const points:[number,number,number,number][]=long?[[from,.030,.034,0],[elbow+.03,.031,.036,-.003],[elbow-.01,.031,.039,-.006],[y(.12),.032,.037,-.002],[y(.28),.031,.034,.002],[y(.52),.0245,.028,.003],[y(.78),.0185,.0235,.001],[y(.93),.0180,.0255,0],[wrist-.004,.0185,.0265,0]]:[[from,.025,.029,0],[y(.8),.020,.025,0],[wrist-.004,.0185,.026,0]];
 s.loft(points.map(([h,rx,rz,z])=>({at:[x,h,z] as Vec,rx,rz})),{around:long?13:9,steps:long?16:3,level:true,stuff:HADA,bind:flesh,blend:[[HADA_K,p=>.7*smooth(.45,.75,noise(p.x*30,p.y*9,p.z*30))]],
  push:p=>{const a=Math.atan2((p.x-x)*d,p.z),t=(elbow-p.y)/length,r=.0055*smoothed(a,-2.5,.34)*smooth(-.02,.10,t)+.007*smoothed(a,-3.0,.5)*smoothed(t,-.01,.045)+(-.0055*smoothed(a,1.75,.42)-.0045*smoothed(a,-1.6,.30))*smooth(.05,.4,t)*(1-smooth(.85,1,t))+.0032*(smoothed(a,-1.15,.2)+smoothed(a,-.60,.2))*smooth(.55,.85,t)+.004*smoothed(a,2.4,.4)*smoothed(t,.95,.03);p.x+=d*Math.sin(a)*r;p.z+=Math.cos(a)*r;}});
 palm(s,hand,[x,wrist,0],d,long);
}
/** A hand made for this one body: narrow, too long from the knuckles on, every joint wider than what it joins. It hangs with the
 * thumb forward. On the long arm the index has its own bone, because it does the pointing. */
function palm(s:Sculpt,bone:string,[x,y,z]:Vec,d:number,long:boolean){
 const f=long?1.30:1.10,at=(a:number,b:number,c:number):Vec=>[x+d*a,y+b,z+c],names={fingers:bone+'-fingers',tips:bone+'-tips',thumb:bone+'-thumb',point:bone+'-point'},K=[.031,.0105,-.010,-.0285],row=[-.092,-.095,-.092,-.084],mid=-.095-.043*f;
 s.bone(names.fingers,bone,at(0,-.092,0));s.bone(names.tips,names.fingers,at(.002,mid,0));s.bone(names.thumb,bone,at(-.006,-.030,.026));if(long)s.bone(names.point,bone,at(0,row[0],K[0]));
 const skin={stuff:HADA,blend:[[HADA_K,p=>.55*smooth(.40,.75,noise(p.x*55,p.y*28,p.z*55))]] as readonly Layer[]};
 // Back of the hand: four cords fan out from the wrist to the knuckles, the skin sinks in between.
 s.loft([{at:at(0,.014,0),rx:.0175,rz:.0255},{at:at(0,-.012,.001),rx:.0170,rz:.0265},{at:at(-.002,-.040,.003),rx:.0165,rz:.0345},{at:at(-.002,-.068,.002),rx:.0145,rz:.0395},{at:at(0,-.090,.001),rx:.0120,rz:.0400},{at:at(-.002,-.103,.001),rx:.0075,rz:.0340}],{around:long?20:13,steps:long?8:5,level:true,ends:[false,true],...skin,bind:p=>{const t=smooth(-.066,-.096,p.y-y);return [[bone,1-t],[names.fingers,t]];},
  push:p=>{const back=(p.x-x)*d,h=(y-p.y)/.092,c=p.z-z;if(back>0){let r=-.0030*smooth(.15,.5,h);for(const k of K)r+=.0060*smoothed(c,k*mix(.30,1,h),.0052)*smooth(-.1,.4,h)+.0036*smoothed(c,k,.0075)*smoothed(h,1,.10);p.x+=d*r;}else p.x+=d*(.0065*smoothed(c,-.002,.016)*smoothed(h,.58,.30)-.0085*smoothed(c,.026,.014)*smoothed(h,.40,.24)-.004*smoothed(c,-.028,.012)*smoothed(h,.35,.3));}});
 for(let i=0;i<4;i++){
  const l=[.93,1,.95,.76][i]*f,own=i===0&&long,w=[1,1.03,.98,.86][i],c=K[i],out=[.0050,.0012,-.0022,-.0065][i],bend=[.35,.55,.75,1.0][i],b=row[i],p=(t:number,sag:number):Vec=>at(.002-sag*bend*.030*f,b-t*l,c+out*t/.05);
  s.loft(([[p(-.010,0),.0098,.0092],[p(.006,.02),.0088,.0084],[p(.023,.12),.0070,.0068],[p(.040,.30),.0082,.0084],[p(.046,.40),.0081,.0083],[p(.058,.66),.0063,.0062],[p(.068,.92),.0069,.0071],[p(.080,1.30),.0058,.0060],[p(.092,1.75),.0030,.0036]] as [Vec,number,number][]).map(([q,rx,rz])=>({at:q,rx:rx*w,rz:rz*w})),{around:long?7:6,steps:long?11:7,ends:[false,true],...skin,
   bind:q=>{const t=smooth(y+mid+.007,y+mid-.007,q.y);return own?smooth(b-.012,b+.006,q.y-y)>.5?[[bone,.6],[names.point,.4]]:names.point:[[names.fingers,1-t],[names.tips,t]];}});
  const n0=p(.076,1.10),n1=p(.090,1.55),n2=p(.101,1.95);s.limb([[n0[0]+d*.0035,n0[1],n0[2]],[n1[0]+d*.0036,n1[1],n1[2]],[n2[0]+d*.0018,n2[1],n2[2]]],[.0046*w,.0050*w,.0026*w],{around:5,steps:2,flat:.42,stuff:TSUME,bind:own?names.point:names.tips});
 }
 s.loft([{at:at(-.004,-.018,.014),rx:.0125,rz:.0125},{at:at(-.010,-.042,.036),rx:.0108,rz:.0110},{at:at(-.013,-.060,.049),rx:.0082,rz:.0082},{at:at(-.015,-.071,.056),rx:.0092,rz:.0092},{at:at(-.018,-.088,.064),rx:.0072,rz:.0080},{at:at(-.022,-.104,.069),rx:.0036,rz:.0045}],{around:7,steps:long?8:6,ends:[false,true],...skin,bind:p=>{const t=smooth(.018,.034,p.z-z);return [[bone,1-t],[names.thumb,t]];}});
 const n:Vec=at(-.012,-.093,.0715);s.limb([[n[0],n[1]+.010,n[2]-.003],[n[0]-d*.003,n[1]-.006,n[2]+.0015],[n[0]-d*.008,n[1]-.018,n[2]+.002]],[.0050,.0056,.0026],{around:5,steps:2,flat:.5,stuff:TSUME,bind:names.thumb});
}

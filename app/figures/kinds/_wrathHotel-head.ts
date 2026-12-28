import type {Layer,Sculpt,Stuff,Vec} from '../sculpt.ts';
import * as THREE from 'three';
import {mix,noise,smooth} from '../sculpt.ts';
import {face,line,mound,pit} from '../relief.ts';
import {SUSU} from '../palette.ts';

/** The boiler man's head: one closed net from under the jaw to the crown, finest at the lids and the lips, with real eyeballs
 * behind the lids. A plate in front of a ball would give him the edge of a mask, and he is the one who wears none. */
const SKIN:Stuff={color:'#a3978a',rough:.56,mottle:.3},BURNT:Stuff={color:'#8d7468',rough:.34,mottle:.25},LIP:Stuff={color:'#7d655a',rough:.5,mottle:.2},CROP:Stuff={color:'#56524c',rough:.9,grain:.44,mottle:.45},
 WHITE:Stuff={color:'#8f8a80',rough:.24},IRIS:Stuff={color:'#1c1510',rough:.10},PUPIL:Stuff={color:'#050403',rough:.10};
/** Hermite curve through rows of numbers, by the distance walked along the first two columns. */
const rows=(table:readonly (readonly number[])[])=>{
 const at=[0];for(let i=1;i<table.length;i++)at.push(at[i-1]+Math.hypot(table[i][0]-table[i-1][0],(table[i][2]-table[i-1][2])*.7));const long=at[at.length-1];
 const slope=(k:number,c:number)=>{const a=Math.max(0,k-1),b=Math.min(table.length-1,k+1);return (table[b][c]-table[a][c])/(at[b]-at[a]);};
 return (t:number,c:number)=>{const s=t*long;let i=0;while(i<table.length-2&&s>at[i+1])i++;const h=at[i+1]-at[i],q=Math.min(1,(s-at[i])/h),q2=q*q,q3=q2*q;return (2*q3-3*q2+1)*table[i][c]+(q3-2*q2+q)*h*slope(i,c)+(3*q2-2*q3)*table[i+1][c]+(q3-q2)*h*slope(i+1,c);};
};
/** Spends the lines of a net where `density` asks for them. */
export const spend=(density:(t:number)=>number)=>{const n=200,sum=[0];for(let i=0;i<n;i++)sum.push(sum[i]+density((i+.5)/n));return (t:number)=>{const g=t*sum[n];let i=0;while(i<n-1&&sum[i+1]<g)i++;return (i+(g-sum[i])/(sum[i+1]-sum[i]))/n;};};
/** Height, half width, depth in front and depth behind of the bare skull, from inside the neck over the jaw to the crown. */
const skull=rows([[-.092,.046,.018,.030],[-.108,.046,.050,.034],[-.1185,.043,.0665,.040],[-.108,.0580,.0785,.048],[-.088,.0695,.0825,.059],[-.062,.0760,.0845,.072],[-.034,.0785,.0850,.090],[-.006,.0805,.0850,.099],[.026,.0805,.0880,.103],[.055,.0790,.0850,.101],[.080,.0725,.0745,.093],[.100,.0595,.0565,.077],[.1135,.0390,.0340,.052],[.1205,.0170,.0130,.025],[.1222,.0005,.0005,.0005]]);
type Line=readonly (readonly [number,number])[];
const both=(l:Line):readonly Line[]=>[l,l.map(([x,y])=>[-x*.985+.0004,y+.0012] as const)];
/** Where thirty years of squinting into a fire door have folded him: deep folds first, then the fine ones. */
const FOLDS:readonly Line[]=[...both([[.0165,-.022],[.0235,-.034],[.0315,-.050],[.0365,-.068],[.0360,-.080]]),...both([[.0315,-.0705],[.0365,-.084],[.0375,-.098]]),[[-.016,-.0865],[0,-.0835],[.017,-.0862]]],
 LINES:readonly Line[]=[[[-.044,.062],[-.020,.0575],[.002,.0600],[.024,.0570],[.047,.0625]],[[-.040,.0735],[-.015,.0700],[.010,.0725],[.043,.0725]],[[-.034,.0500],[-.012,.0470],[.012,.0478],[.036,.0515]],[[-.0065,.050],[-.0050,.036],[-.0070,.027]],[[.0062,.047],[.0072,.036],[.0052,.028]],
  ...both([[.0490,.0060],[.0565,.0120],[.0640,.0140]]),...both([[.0492,.0035],[.0580,.0040],[.0665,.0020]]),...both([[.0485,.0005],[.0565,-.0050],[.0630,-.0110]]),...both([[.0180,-.0035],[.0270,-.0125],[.0400,-.0125],[.0480,-.0045]]),...both([[.0470,-.044],[.0495,-.056],[.0485,-.068]])],
 CREASE=both([[.0175,.0085],[.0235,.0155],[.0335,.0172],[.0435,.0140],[.0492,.0075]]),EYES=[[.0326,.0052],[-.0322,.0062]] as const;
const most=(x:number,y:number,l:readonly Line[],w:number,taper=true)=>{let q=0;for(const p of l)q=Math.max(q,line(x,y,p,w,taper));return q;};
/** The lid opening: flatter below, heavy above, level, because he feels nothing about what he sees. */
const lids=(x:number,y:number)=>{let q=0;for(const [ex,ey] of EYES){const a=(x-ex)/.0148,out=a*Math.sign(ex),mid=ey+.0005*out,h=y>mid?.0040*(1-a*a)*(1-.10*out):.0036*(1-a*a);if(Math.abs(a)<1)q=Math.max(q,1-smooth(.55,1.15,Math.abs(y-mid)/Math.max(.0004,h)));}return q;};
const mouthLine:Line=[[-.0290,-.0672],[-.0160,-.0660],[0,-.0668],[.0150,-.0657],[.0285,-.0682]];
/** What carving adds to the skull, in metres. The nose was broken once and set by nobody. */
const carve=(X:number,y:number,open=true)=>{
 const bent=X-.0022*smooth(.018,-.012,y)*smooth(-.050,-.020,y),x=X,a=Math.abs(x),bridge=y>.026||y<-.050?0:mix(.0050,.0235,smooth(.024,-.030,y))*smooth(.030,.016,y)*smooth(-.0465,-.0350,y),wide=mix(.0085,.0150,smooth(.018,-.030,y)),nose=bridge*(1-smooth(.18,1,Math.abs(bent)/wide));
 let h=.0052*(mound(x,y,.032,.0305,.034,.0135,.13)+mound(x,y,-.031,.0312,.034,.0135,-.07))+.0035*mound(x,y,0,.0330,.020,.018)-.0040*mound(x,y,0,.0170,.015,.013);
 for(const [ex,ey] of EYES)h+=-.0125*mound(x,y,ex-Math.sign(ex)*.002,ey+.001,.0285,.0235)+.0100*mound(x,y,ex,ey-.0010,.0215,.0165);
 h+=nose+.0095*(mound(x,y,.0148,-.0355,.0105,.0115)+mound(x,y,-.0138,-.0350,.0105,.0115))+.0050*mound(bent,y,0,-.0300,.0130,.0120);
 h+=.0060*(mound(x,y,.052,-.0135,.028,.019,.22)+mound(x,y,-.052,-.0125,.028,.019,-.26))+.0056*(mound(x,y,.0400,-.0360,.0220,.0300,.35)+mound(x,y,-.0405,-.0350,.0220,.0300,-.35))-.0050*(mound(x,y,.0600,-.0500,.0190,.0290,.25)+mound(x,y,-.0600,-.0490,.0190,.0290,-.25))+.0062*(mound(x,y,.0470,-.0900,.0210,.0210)+mound(x,y,-.0480,-.0905,.0200,.0200));
 h+=.0070*mound(x,y,0,-.0600,.0400,.0300)+.0034*mound(x,y,0,-.0598,.0250,.0070)+.0050*mound(x,y,0,-.0745,.0245,.0085)-.0052*line(x,y,mouthLine,.0048,true)-.0014*mound(x,y,0,-.0530,.0040,.0100)-.0040*mound(x,y,0,-.0850,.0230,.0080)+.0085*mound(x,y,.001,-.1030,.0270,.0190)-.0010*mound(x,y,.001,-.1060,.0040,.0120);
 h-=.0044*most(x,y,FOLDS,.0065)+.0013*most(x,y,LINES,.0042)+.0030*most(x,y,CREASE,.0026)+.0045*(mound(x,y,.069,.034,.022,.030)+mound(x,y,-.069,.034,.022,.030))+.0024*(noise(x*62+7,y*62,2)-.5)*smooth(.02,.05,a+.2*Math.abs(y));
 return open?h-.0100*lids(x,y):h;
};
/** 1 where the cropped hair begins: receding over the temples, down in front of the ears, low at the nape. */
const cropped=(x:number,y:number,bearing:number)=>{const b=Math.abs(bearing),edge=b<1.0?mix(.0800,.0900,smooth(.15,.62,b))-.040*smooth(.70,1.0,b):b<1.62?mix(.0500,-.0120,smooth(1.02,1.26,b)):mix(.0050,-.0760,smooth(1.72,2.35,b));const thin=smooth(1.8,2.3,b);return smooth(edge-.004-.030*thin,edge+.007+.004*thin,y+.010*(noise(x*95,y*60,bearing*9)-.5));};
/** The back of the head has few columns: there the crop is even, or its bristles would turn into tiles. */
const fine=(bearing:number)=>smooth(2.0,1.35,Math.abs(bearing));
const across=spend(t=>{const b=Math.abs(t-.5)*2;return b<.19?2.0:b<.46?1.2:b<.60?.6:.22;}),up=spend(t=>{const y=skull(t,0);return t<.10?.30:t<.20?.8:y>.078?.5:y>.044?1.5:y>-.012&&y<.022?2.2:y<-.055&&y>-.082?1.7:y<-.028&&y>-.055?1.35:1;});
/** Point of the skin at a bearing (0 in front, positive to his left) and a share of the way from neck to crown. */
const skin=(bearing:number,t:number,out:THREE.Vector3,open=true,crop=true)=>{
 const s=Math.sin(bearing),c=Math.cos(bearing),b=Math.abs(bearing),y0=skull(t,0),w=skull(t,1),deep=c>0?skull(t,2):skull(t,3),x=w*Math.sign(s)*Math.abs(s)**.90,y=y0+.052*smooth(-.045,-.112,y0)*smooth(.42,1.55,b)*smooth(2.35,1.75,b)*(t<.5?1:0),z=deep*Math.sign(c)*Math.abs(c)**.92,front=smooth(1.75,1.25,b)*smooth(.02,.16,t);
 const h=front>0?carve(x,y,open)*front:0,hair=crop?cropped(x,y-.012,bearing)*(.0062+(.0062*(noise(x*62,y*62,z*44)-.5)+.0040*(noise(x*140,y*140,z*90)-.5))*fine(bearing)):0,k=1/Math.hypot(s*.55,c),lie=hair*smooth(.1218,.106,y);
 out.set(x+(s*.55*k*h+s*lie)+.0012*smooth(-.02,-.09,y),y+hair*smooth(.07,.12,y),z+(Math.max(0,c)*k*h+c*lie)-.012*smooth(.075,.120,y));
};
/** Soot stays wherever the sleeve that wiped the face could not follow. */
const grime=(x:number,y:number,b:number)=>{
 const folds=Math.max(.74*most(x,y,FOLDS,.0075),.80*most(x,y,LINES,.0052),.85*most(x,y,CREASE,.0042),.85*line(x,y,mouthLine,.0050,true)),ring=Math.max(...EYES.map(([ex,ey])=>.80*mound(x,y,ex,ey-.001,.0270,.0205)*(1-.35*mound(x,y,ex,ey-.0085,.013,.006)))),wing=.8*Math.max(mound(x,y,.0235,-.0330,.0065,.0140,.5),mound(x,y,-.0225,-.0325,.0065,.0140,-.5));
 const film=.20+.62*smooth(.34,.74,.75*noise(x*30+3,y*24,5)+.25*noise(x*80,y*65,1)),side=.75*smooth(.85,1.45,Math.abs(b))*smooth(.15,.75,noise(x*22+y*9,y*24,b*4))+.55*smooth(-.078,-.112,y)+.55*smooth(.062,.080,y),wiped=Math.max(mound(x,y,.004,-.012,.012,.034),.8*mound(x,y,-.046,-.018,.024,.020),.7*mound(x,y,.045,-.020,.020,.018),.65*mound(x,y,-.008,.052,.040,.014,.12));
 return Math.max(folds,ring,wing,Math.min(.85,film*.85+side)*(1-.80*wiped));
};
export function head(s:Sculpt,at:Vec,bone:string){
 const p=new THREE.Vector3(),skinAt=(u:number,v:number)=>{const b=(across(u)*2-1)*Math.PI,t=up(v);return [b,t] as const;},move=(out:THREE.Vector3)=>{out.x+=at[0];out.y+=at[1];out.z+=at[2];};
 const on=(f:(x:number,y:number,b:number)=>number)=>(q:THREE.Vector3,u:number,v:number)=>{const [b,t]=skinAt(u,v);return t<.03?0:f(q.x-at[0],q.y-at[1],b);};
 const blends:Layer[]=[[BURNT,on((x,y)=>.75*smooth(.35,.65,mound(x,y,-.052,.030,.030,.034)+.3*noise(x*80,y*80)))],[LIP,on((x,y,b)=>Math.abs(b)>1?0:.8*Math.max(mound(x,y,0,-.0615,.0270,.0052),mound(x,y,0,-.0735,.0250,.0070)))],[SUSU,on((x,y,b)=>.92*grime(x,y,b))],[CROP,on((x,y,b)=>cropped(x,y,b)*(.86+.28*(noise(x*70,y*46,b*3)-.5)*fine(b)))],[SUSU,on((x,y,b)=>cropped(x,y,b)*mix(.45*noise(x*16,y*13,Math.abs(b)),.75*smooth(.45,.75,noise(x*120,y*70,b*12)),fine(b)))]];
 const few=s.detail<1?.84:1;s.net({nu:Math.round(60*few),nv:Math.round(62*few),closed:true,flip:true,stuff:SKIN,bind:bone,occlusion:.45,blend:blends,at:(u,v,out)=>{const [b,t]=skinAt(u,v);skin(b,t,out);move(out);},
  shade:on((x,y,b)=>Math.abs(b)>1.3?1:(1-.92*lids(x,y))*(1-.9*Math.max(pit(x,y,.0088,-.0425,.0052,.0036),pit(x,y,-.0072,-.0422,.0052,.0036)))*(1-.75*line(x,y,mouthLine,.0030,true)))});
 // The eyes look a little up from under the brow, because he carries the head a little low.
 EYES.forEach(([ex,ey])=>{
  let t=.5;for(let lo=.2,hi=.95,i=0;i<24;i++){t=(lo+hi)/2;if(skull(t,0)<ey)lo=t;else hi=t;}const w=skull(t,1),bearing=Math.asin((Math.abs(ex)/w)**(1/.9))*Math.sign(ex);skin(bearing,t,p,false,false);
  const r=.0122,c=new THREE.Vector3(ex+at[0],ey+at[1],p.z-.0030-r+at[2]),rings=[0,.13,.16,.44,.485,.75,1.05,1.45],tilt=-.075,cs=Math.cos(tilt),sn=Math.sin(tilt);
  s.net({nu:14,nv:7,exact:true,closed:true,flip:true,stuff:PUPIL,bind:bone,occlusion:0,blend:[[IRIS,(_q,_u,v)=>v>.2?1:0],[WHITE,(_q,_u,v)=>v>.5?1:0]],shade:(q,_u,v)=>v>.5?mix(1,.55,smooth(.004,.011,Math.abs(q.x-c.x)))*mix(1,.6,smooth(.0005,.0045,q.y-c.y)):1,
   at:(u,v,out)=>{const a=rings[Math.round(v*7)],b=u*Math.PI*2,R=r+(v<.5?.0006:0),x=Math.sin(b)*Math.sin(a)*R,y=Math.cos(b)*Math.sin(a)*R,z=Math.cos(a)*R;out.set(c.x+x,c.y+y*cs-z*sn,c.z+y*sn+z*cs);}});
 });
 for(const d of [1,-1])face(s,{at:[at[0]+d*.0865,at[1]+.0005,at[2]-.0150],width:.0185,height:.0345,curve:-.004,turn:[0,d*1.12,d*-.10],rim:.010,nu:Math.round(9*few),nv:Math.round(12*few),stuff:{color:'#8f8378',rough:.55,mottle:.3},bind:bone,edge:a=>1+.10*Math.cos(a)-.22*smooth(1.6,3.1,Math.abs(a)),
  relief:(x,y)=>{const r=Math.hypot(x/.0185,y/.0345),X=x*d;return .0050*smooth(.62,.84,r)*(y>-.020?1:.5)*(X>.008?.5:1)+.0034*line(X,y,[[.002,.016],[-.006,.004],[-.005,-.010],[.002,-.017]],.0055)-.0085*mound(X,y,.0050,-.0030,.0095,.0130)+.0028*mound(X,y,.002,-.0270,.010,.009);},
  blend:[SUSU,(x,y)=>Math.max(.95*mound(x*d,y,.0050,-.0030,.0100,.0130),.6*line(x*d,y,[[.004,.022],[-.010,.010],[-.010,-.012]],.0040),.35)]});
}

import * as THREE from 'three';
import {handOver,hang,mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import type {Rig} from '../rig.ts';
import {fine} from './_watcher-wood.ts';
import {DORO_DRY,HADA,HADA_K,KURO,SHIBU,TSUME} from '../palette.ts';

/** Cloth and flesh of 遠見の厨子: a robe wound tight around almost nothing, a neck in cotton, one ordinary arm and one that is too long.
 * `d` is the side of the long arm. */
const BEARINGS=[0,1.05,2.1,Math.PI,-2.1,-1.05],TOP=1.385,BEND=.93,HEM=.66,edge=(a:number,k:number,y:number):Vec=>[Math.sin(a)*.147*k,y,Math.cos(a)*.122*k];
/** Six chains of two links. The upper ones lie on the thighs and need no simulation: cloth wound this tight goes where the leg goes.
 * The joint `f` below them undoes their tilt, so that the rest falls straight down from a raised knee instead of standing out like
 * a board; only that rest swings. */
export const SKIRT={
 bind:hang('hips',BEARINGS.map((_,i)=>['hem'+i,'hem'+i+'b']),BEARINGS,[TOP,BEND],.105),
 bones(s:Sculpt){BEARINGS.forEach((a,i)=>{s.bone('hem'+i,'hips',edge(a,.86,TOP));s.bone('hem'+i+'f','hem'+i,edge(a,1,BEND));s.bone('hem'+i+'b','hem'+i+'f',edge(a,1,BEND));});},
 springs(r:Rig){BEARINGS.forEach((a,i)=>r.spring(['hem'+i+'b'],edge(a,1.02,HEM),{stiff:19,keep:.66,gravity:6,limit:.8,floor:.015}));},
 /** Lays the skirt over the legs. Call when they stand. */
 drape(r:Rig){
  const hips=tilt.setFromRotationMatrix(r.frames[r.names.indexOf('hips')]).invert(),down=p1.set(0,-1,0).applyQuaternion(hips),plumbAt=Math.atan2(down.z,-down.y),legs=(['L','R'] as const).map(k=>{const t=r.at('shin'+k,p2).sub(r.at('thigh'+k,p3)).applyQuaternion(hips).normalize();return {lift:Math.atan2(t.z,-t.y),out:Math.asin(Math.max(-1,Math.min(1,t.x)))};}),high=Math.max(plumbAt,legs[0].lift,legs[1].lift);
  BEARINGS.forEach((a,i)=>{
   const ahead=Math.cos(a),aside=Math.sin(a),own=aside>.2?[legs[0]]:aside<-.2?[legs[1]]:legs,b=r.bone('hem'+i);
   // In front it rides on the higher thigh; behind it is drawn after it, as far as the standing leg lets it.
   // Close to the floor the back is tucked in under the thighs.
   const under=Math.acos(Math.max(.1,Math.min(1,(r.at('hem'+i,p1).y-.055)/(TOP-BEND)))),lift=ahead>0?Math.max(plumbAt,...own.map(l=>l.lift)):under>0?plumbAt+under:Math.min(plumbAt+Math.min(.16,.3*(high-plumbAt)),...own.map(l=>1.12*l.lift-.01)),up=ahead>0?Math.max(0,Math.sin(lift-plumbAt)):0;
   b.quaternion.setFromAxisAngle(ACROSS,-lift).multiply(plumb.setFromAxisAngle(OUT,own.reduce((x,l)=>x+l.out,0)/own.length));
   // The crease of the hip: the cloth starts higher and nearer to the bone when the thigh comes up.
   b.position.y+=.040*up;b.position.z-=(b.position.z-.036)*up;
  });
  r.solve();
  BEARINGS.forEach((a,i)=>{const from=r.at('hem'+i+'f',p1),ahead=Math.cos(a),aside=Math.sin(a),long=BEND-HEM;let push=0;
   for(const [k,x] of [['L',1],['R',-1]] as const){if(aside*x<-.25)continue;const knee=r.at('shin'+k,p2),foot=r.at('foot'+k,p3);for(const h of [.5,1]){const y=from.y-long*h,t=Math.max(0,Math.min(1,(knee.y-y)/Math.max(.05,knee.y-foot.y))),z=knee.z+(foot.z-knee.z)*t;push=ahead>.2?Math.max(push,(z+.068-from.z)/(long*h)):Math.min(push,(z-.105-from.z)/(long*h));}}
   // Where the floor is nearer than the hem, the rest of the cloth lies on it, though in front never farther out than a corridor allows.
   const lies=Math.acos(Math.max(.04,Math.min(1,(from.y-.030)/long))),lean=ahead>0?Math.min(Math.max(Math.atan(push),lies),Math.max(.1,Math.asin(Math.max(-1,Math.min(1,(.53-from.z)/long))))):lies+Math.atan(push)*(1-Math.min(1,lies));
   r.bone('hem'+i+'f').quaternion.copy(tilt.setFromRotationMatrix(r.frames[r.names.indexOf('hem'+i)])).invert().multiply(plumb.setFromAxisAngle(ACROSS,-lean));});
  r.solve();
 },
};
const tilt=new THREE.Quaternion(),plumb=new THREE.Quaternion(),ACROSS=new THREE.Vector3(1,0,0),OUT=new THREE.Vector3(0,0,1),p1=new THREE.Vector3(),p2=new THREE.Vector3(),p3=new THREE.Vector3();
const TRUNK=handOver(['hips','spine','chest'],[1.53,1.76],.10);
const TAU=Math.PI*2,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const GIRTH=[[.66,.150,.125],[1.0,.145,.120],[1.45,.114,.104],[1.85,.142,.113],[1.99,.150,.108],[2.03,.112,.090],[2.065,.074,.069]] as const;
/** Half width and half depth at a height; averaging three readings takes the corners off the table. */
const girth=(y:number,k:1|2)=>{const read=(h:number)=>{let i=1;while(i<GIRTH.length-1&&h>GIRTH[i][0])i++;const a=GIRTH[i-1],b=GIRTH[i];return mix(a[k],b[k],Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0]))));},w=y>1.9?.018:.07;return (read(y-w)+2*read(y)+read(y+w))/4;};
/** Free edge of the left panel, which laps over the right one: from the pit of the neck down to its right shin. */
const lap=(y:number)=>y>1.44?mix(-.62,.16,smooth(1.44,2.06,y)):mix(-.50,-.62,smooth(.66,1.44,y));
/** Every fold is one pull in the cloth: bearing, where it starts, where it has run out, how far it wanders per metre, width, depth.
 * Below the sash they fall from where the cloth is gathered, above it they run up to the shoulder that carries it. */
const PULLS:readonly (readonly [number,number,number,number,number,number])[]=[
 [.30,1.42,.80,.30,.23,.013],[1.00,1.41,.95,.05,.27,.012],[1.62,1.42,.40,-.12,.22,.015],[2.35,1.42,.40,.10,.26,.016],[-2.75,1.42,.85,-.20,.24,.013],[-2.05,1.41,.40,.08,.25,.015],[-1.32,1.40,.98,-.25,.22,.012],[-.30,1.42,1.05,.45,.20,.009],
 // The first three of these hang from the knees and between them: without them the cloth in front of a lifted one is a board.
 [-.78,1.03,.40,.14,.23,.016],[.74,1.05,.40,-.10,.21,.016],[-.12,.98,.42,-.25,.20,.012],[3.05,1.18,.40,-.10,.25,.014],[-1.62,1.02,.40,.10,.24,.012],
 [.62,1.47,1.92,.55,.26,.011],[1.60,1.47,1.84,-.35,.27,.011],[2.60,1.47,1.95,.35,.27,.012],[-2.30,1.47,1.88,.45,.26,.012],[-1.25,1.47,1.90,-.35,.27,.011],[2.0,1.95,1.60,-.7,.27,.008],[-2.7,1.95,1.62,.6,.26,.008]];
const pulled=(a:number,y:number)=>{let deep=0;for(const [at,from,to,lean,wide,depth] of PULLS){const s=(y-from)/(to-from);if(s<=0||s>=1)continue;const w=wide*mix(.55,1.25,smooth(0,.6,s)),q=wrap(a-at-lean*Math.abs(y-from))/w;if(Math.abs(q)<1.6)deep+=depth*smooth(0,.10,s)*(1-smooth(.62,1,s))*Math.exp(-q*q*2.2);}return Math.min(.016,deep);};
type Weights=(p:THREE.Vector3,u:number,v:number)=>readonly (readonly [string,number])[];
const skirted=SKIRT.bind as Weights,trunk=TRUNK as Weights;
/** The skirt has its own chains; everything from the hips upwards follows the trunk. */
const robed:Bind=(p,u,v)=>p.y>=1.46?trunk(p,u,v):skirted(p,u,v);
/** Twenty winters: bleached where rain and dust come down on it, streaked where the water ran on, black where hands have wiped themselves. */
const years:readonly Layer[]=[
 [{...SHIBU,color:'#54443a',rough:.95},p=>.80*smooth(1.72,2.0,p.y+.16*(noise(p.x*9,p.y*3,p.z*9)-.5))*smooth(.15,.70,noise(p.x*15,p.y*9,p.z*15))],
 [{...SHIBU,color:'#120c09',rough:.80},p=>.85*smooth(.50,.64,noise(p.x*20+3,p.y*1.5,p.z*20))*(1-smooth(1.75,1.98,p.y))],
 [{...SHIBU,color:'#0f0a08',rough:.55},p=>.8*smooth(.16,.05,Math.hypot(p.x,(p.y-1.23)*.8))*smooth(.02,.06,p.z)*smooth(.2,.6,noise(p.x*30,p.y*30))]];
const mud:readonly Layer[]=[[{...SHIBU,rough:.95,color:'#30231a'},p=>.8*(1-smooth(.68,.90,p.y+.05*noise(p.x*14,p.z*14)))],[DORO_DRY,p=>{const h=p.y+.035*noise(p.x*21,p.z*21,2);return .9*smooth(.655,.672,h)*(1-smooth(.690,.725,h))+.25*(1-smooth(.68,.84,h))*smooth(.5,.8,noise(p.x*45,p.y*45,p.z*45));}]];
export function robe(s:Sculpt,d:number){
 const hem=(a:number)=>.660+.030*(noise(Math.cos(a)*2.1+7,Math.sin(a)*2.1,3)-.5)+.032*(noise(Math.cos(a)*6.3+2,Math.sin(a)*6.3,5)-.5)+.034*smooth(.16,.0,Math.abs(wrap(a-.9)))+.026*smooth(.13,.0,Math.abs(wrap(a+1.9)))+.042*smooth(.19,.02,Math.abs(wrap(a+.38)))+(d*Math.sin(a)>.6?.008:0)+.022*smooth(.35,.05,Math.abs(wrap(a-2.6)));
 // The first rows run down inside, so that the edge is a doubled one with something in it.
 const inside=[[.09,.018],[.008,.0095],[0,.005],[.006,.0]],ys=[.71,.775,.84,.90,.955,1.01,1.075,1.15,1.23,1.30,1.36,1.41,1.47,1.53,1.60,1.67,1.75,1.83,1.90,1.955,1.99,2.02,2.045,2.065],rows=inside.length+ys.length;
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  const f=v*(rows-1),i=Math.min(rows-2,Math.floor(f)),q=f-i;let y=0,inset=0;const turn=u*TAU;
  for(const [k,w] of [[i,1-q],[i+1,q]] as const)if(k<inside.length){y+=w*(hem(turn+lap(.66))+inside[k][0]);inset+=w*inside[k][1];}else y+=w*(k===inside.length?mix(hem(turn+lap(.66)),ys[0],.8):ys[k-inside.length]);
  // Both sides of the lap stand on neighbouring lines of the net: that is the step where one panel ends upon the other.
  const a=turn+lap(y),under=u>.97?1:0,deep=pulled(a,y),r=-deep-inset+(under?-.004:.0045*smooth(.30,.0,u)*(1-smooth(1.98,2.05,y)))+.004*(noise(Math.cos(a)*2.3+5,y*3.1,Math.sin(a)*2.3)-.5);
  out.set(Math.sin(a)*(girth(y,1)+r),y-(d*Math.sin(a)<0?.010*smooth(1.80,1.98,y)*(1-smooth(2.0,2.06,y)):0),Math.cos(a)*(girth(y,2)+r)+.004*Math.exp(-((wrap(a-Math.PI)/.05)**2)));
  return deep;
 };
 // How deep the cloth lies at each knot of the net: its shade needs the same again.
 const k=fine(s),nu=Math.round(40*k),nv=Math.round((rows-1)*k),sunk:number[]=[],knot=(u:number,v:number)=>Math.round(v*nv)*nu+Math.round(u*nu)%nu;
 s.net({nu,nv,exact:true,closed:true,flip:true,stuff:{...SHIBU,mottle:.65},bind:robed,blend:[[KURO,(_p,_u,v)=>v<1.5/(rows-1)?1:0],...years,...mud],
  at:(u,v,out)=>{sunk[knot(u,v)]=at(u>1-1.2/nu?1-.40/nu:u,v,out);},shade:(_p,u,v)=>1-.48*Math.min(1,sunk[knot(u,v)]/.014)-(u>.97?.35:0)});
 // The floor looks up into it: a cap of dark cotton closes the skirt around the legs.
 s.net({nu:16,nv:1,closed:true,ends:[true,false],stuff:KURO,bind:(p,u,v)=>Math.hypot(p.x,p.z)<.03?[['hem0b',.5],['hem3b',.5]]:skirted(p,u,v),occlusion:.4,at:(u,v,out)=>{const a=u*TAU,k=mix(.72,1,v);out.set(Math.sin(a)*.134*k,.755,Math.cos(a)*.109*k);}});
 // Sash of the same cloth, twice around and drawn so tight that everything else hangs from it.
 const sash={...SHIBU,color:'#241811',rough:.8};
 s.loft([[1.404,.107,.097],[1.412,.1215,.1115],[1.432,.1235,.1135],[1.441,.1205,.1105],[1.450,.1245,.1145],[1.472,.1225,.1125],[1.479,.108,.098]].map(([y,rx,rz],i)=>({at:[0,y,0] as Vec,rx,rz,turn:i*.05})),{around:26,steps:6,level:true,stuff:sash,bind:TRUNK,push:p=>{const a=Math.atan2(p.x,p.z);p.y+=.010*Math.sin(a+.7)+.004*(noise(a*3+9,p.y*30)-.5);}});
}
/** A doubled band that lies flat on the robe along a path of bearings and heights. */
function band(s:Sculpt,path:readonly (readonly [number,number,number])[],wide:number,thick:number,steps:number,stuff:Stuff){
 const line=new THREE.CatmullRomCurve3(path.map(([a,y,off])=>new THREE.Vector3(Math.sin(a)*(girth(y,1)+off),y,Math.cos(a)*(girth(y,2)+off)))),t=new THREE.Vector3(),n=new THREE.Vector3(),side=new THREE.Vector3();
 s.net({nu:6,nv:Math.round(steps*fine(s)),exact:true,closed:true,ends:[true,true],stuff,bind:TRUNK,shade:(_p,u)=>u>.55&&u<.95?.6:1,at:(u,v,out)=>{line.getPointAt(v,out);line.getTangentAt(v,t);n.set(out.x/.022,.35*smooth(1.90,2.02,out.y)*7,out.z/.014).addScaledVector(t,-n.dot(t)).normalize();side.crossVectors(n,t).normalize();
  const [x,h]=[[-.5,.1],[-.36,1],[.36,1],[.5,.1],[.3,-.6],[-.3,-.6]][Math.round(u*6)%6],w=wide*(1-.25*smooth(.06,0,v));out.addScaledVector(side,x*w).addScaledVector(n,h*thick);}});
}
/** Collar, laid left over right like the robe itself, and the wound neck in it. */
export function neck(s:Sculpt){
 const stuff={...SHIBU,color:'#1f1510',rough:.80};
 band(s,[[2.80,2.052,.003],[3.3,2.052,.004],[-2.3,2.052,.004],[-1.4,2.046,.004],[-.72,2.018,.004],[-.18,1.972,.003],[.12,1.925,.001]],.040,.006,11,stuff);
 band(s,[[2.98,2.054,.007],[2.2,2.054,.006],[1.4,2.048,.006],[.74,2.020,.007],[.26,1.962,.008],[-.06,1.86,.008],[-.34,1.70,.008],[-.54,1.55,.007],[-.60,1.485,.004]],.044,.007,17,stuff);
 const neckBind=handOver(['chest','neck','cabinet'],[2.045,2.225],.035),cotton:Stuff={color:'#6e655a',rough:.95,weave:1,mottle:.55};
 s.limb([[0,1.99,0],[.002,2.10,.004],[0,2.25,0]],[.041,.040,.040],{around:7,steps:2,ends:[false,false],stuff:{...cotton,color:'#4a4238'},bind:neckBind});
 // Five turns that do not lie evenly; the last ones are pushed together under the box. Every turn has its corners where the one
 // below has them, and its lower edge lies on that one's upper edge: otherwise flat pieces would cut through each other.
 const turns=5,per=Math.max(5,Math.round(8*fine(s)));
 s.net({nu:6,nv:turns*per,exact:true,closed:true,ends:[true,true],stuff:cotton,bind:neckBind,shade:(_p,u)=>u>.30&&u<.7?.6:1,at:(u,v,out)=>{
  const k=Math.round(u*6)%6,x=[-.5,0,.5,.5,0,-.5][k],a=v*turns*TAU+2.4,y=mix(2.022,2.238,v+.03*Math.sin(v*9))+.010*Math.sin(a+v*7.5),r=.0535-.0075*x+(k>2?-.0021:.0021)+.0014*(noise(v*31,3)-.5);
  out.set(Math.sin(a)*r,y+x*(.061-.012*noise(v*11,7)),Math.cos(a)*r*.98);}});
}

const smoothed=(x:number,at:number,w:number)=>Math.exp(-(((x-at)/w)**2));
/** Arms hang straight at rest. `long` is .50 and .50, the other .455 and .32. */
export const REACH={long:[1.95,1.45,.95],short:[1.95,1.495,1.175]} as const;
export function arm(s:Sculpt,which:'Long'|'Short',d:number){
 const long=which==='Long',[top,elbow,wrist]=long?REACH.long:REACH.short,x=d*.150,upper='arm'+which,fore='fore'+which,hand='hand'+which,seed=long?3:8;
 const joint=handOver(['chest',upper,fore],[top+.012,elbow],.032),mouth=long?1.285:wrist+.040;
 const drape=(p:THREE.Vector3)=>{const a=Math.atan2(p.x-x,p.z),h=p.y,ridge=Math.abs(noise(a*1.1+h*9+seed,h*17)-.5)*2,r=.0085*(1-ridge)**2*(1-smooth(top-.12,top+.01,h))+.004*(noise(a*2,h*8,seed)-.5);p.x-=Math.sin(a)*r;p.z-=Math.cos(a)*r;};
 // Sleeve: cut for an arm of ordinary length on either side, worn through at the lower edge and turned in there.
 const tail=mouth+.10,rings:[number,number,number,number][]=[[.106,2.012,.012,.028],[.116,1.999,.040,.054],[.131,1.970,.058,.067],[.144,1.915,.060,.069],[.150,1.80,.051,.060],[.150,elbow+.06,.047,.056],[.150,tail,.047,.058],[.150,mouth+.03,.052,.066],[.150,mouth,.053,.069],[.150,mouth+.002,.048,.063],[.150,mouth+.045,.043,.056]];
 s.loft(rings.map(([a,y,rx,rz])=>({at:[d*a,y-(long?0:.010*smooth(1.8,1.95,y)),-.004] as Vec,rx,rz})),{around:12,steps:long?15:16,level:true,ends:[true,true],stuff:SHIBU,bind:joint,push:(p,u,v)=>{drape(p);if(v>.74&&v<.97)p.y+=.022*(noise(u*8+seed,2)-.5)-(long?.030*smoothed(u,.55,.16):0);},blend:[[KURO,(_p,_u,v)=>v>.965?1:0],...years,[DORO_DRY,(p,_u,v)=>v>.75?.45*smooth(.45,.8,noise(p.x*50,p.y*50,p.z*50)):0]],shade:p=>{const a=Math.atan2(p.x-x,p.z);return .62+.38*Math.min(1,Math.abs(noise(a*1.1+p.y*9+seed,p.y*17)-.5)*4);}});
 // Forearm: two bones and what is left between them, tendons towards the wrist.
 const length=elbow-wrist,flesh=handOver([upper,fore,hand],[elbow,wrist],.020),y=(t:number)=>elbow-t*length;
 const points:[number,number,number,number][]=long?[[elbow-.09,.030,.036,0],[y(.28),.0305,.0345,.002],[y(.52),.0245,.028,.003],[y(.78),.0185,.0235,.001],[y(.93),.0180,.0255,0],[wrist-.004,.0185,.0265,0]]:[[wrist+.20,.027,.032,0],[y(.8),.020,.025,0],[wrist-.004,.0185,.026,0]];
 s.loft(points.map(([h,rx,rz,z])=>({at:[x,h,z] as Vec,rx,rz})),{around:long?13:8,steps:long?12:3,level:true,stuff:HADA,bind:flesh,blend:[[HADA_K,p=>.7*smooth(.45,.75,noise(p.x*30,p.y*9,p.z*30))]],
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
 s.loft([{at:at(0,.014,0),rx:.0175,rz:.0255},{at:at(0,-.012,.001),rx:.0170,rz:.0265},{at:at(-.002,-.040,.003),rx:.0165,rz:.0345},{at:at(-.002,-.068,.002),rx:.0145,rz:.0395},{at:at(0,-.090,.001),rx:.0120,rz:.0400},{at:at(-.002,-.103,.001),rx:.0075,rz:.0340}],{around:long?18:11,steps:long?7:4,level:true,ends:[false,true],...skin,bind:p=>{const t=smooth(-.066,-.096,p.y-y);return [[bone,1-t],[names.fingers,t]];},
  push:p=>{const back=(p.x-x)*d,h=(y-p.y)/.092,c=p.z-z;if(back>0){let r=-.0030*smooth(.15,.5,h);for(const k of K)r+=.0060*smoothed(c,k*mix(.30,1,h),.0052)*smooth(-.1,.4,h)+.0036*smoothed(c,k,.0075)*smoothed(h,1,.10);p.x+=d*r;}else p.x+=d*(.0065*smoothed(c,-.002,.016)*smoothed(h,.58,.30)-.0085*smoothed(c,.026,.014)*smoothed(h,.40,.24)-.004*smoothed(c,-.028,.012)*smoothed(h,.35,.3));}});
 for(let i=0;i<4;i++){
  const l=[.93,1,.95,.76][i]*f,own=i===0&&long,w=[1,1.03,.98,.86][i],c=K[i],out=[.0050,.0012,-.0022,-.0065][i],bend=[.35,.55,.75,1.0][i],b=row[i],p=(t:number,sag:number):Vec=>at(.002-sag*bend*.030*f,b-t*l,c+out*t/.05);
  s.loft(([[p(-.010,0),.0098,.0092],[p(.006,.02),.0088,.0084],[p(.023,.12),.0070,.0068],[p(.040,.30),.0082,.0084],[p(.046,.40),.0081,.0083],[p(.058,.66),.0063,.0062],[p(.068,.92),.0069,.0071],[p(.080,1.30),.0058,.0060],[p(.092,1.75),.0030,.0036]] as [Vec,number,number][]).map(([q,rx,rz])=>({at:q,rx:rx*w,rz:rz*w})),{around:long?6:5,steps:long?9:5,ends:[false,true],...skin,
   bind:q=>{const t=smooth(y+mid+.007,y+mid-.007,q.y);return own?smooth(b-.012,b+.006,q.y-y)>.5?[[bone,.6],[names.point,.4]]:names.point:[[names.fingers,1-t],[names.tips,t]];}});
  const n0=p(.076,1.10),n1=p(.090,1.55),n2=p(.101,1.95);s.limb([[n0[0]+d*.0035,n0[1],n0[2]],[n1[0]+d*.0036,n1[1],n1[2]],[n2[0]+d*.0018,n2[1],n2[2]]],[.0046*w,.0050*w,.0026*w],{around:4,steps:long?2:1,flat:.42,stuff:TSUME,bind:own?names.point:names.tips});
 }
 s.loft([{at:at(-.004,-.018,.014),rx:.0125,rz:.0125},{at:at(-.010,-.042,.036),rx:.0108,rz:.0110},{at:at(-.013,-.060,.049),rx:.0082,rz:.0082},{at:at(-.015,-.071,.056),rx:.0092,rz:.0092},{at:at(-.018,-.088,.064),rx:.0072,rz:.0080},{at:at(-.022,-.104,.069),rx:.0036,rz:.0045}],{around:6,steps:long?7:5,ends:[false,true],...skin,bind:p=>{const t=smooth(.018,.034,p.z-z);return [[bone,1-t],[names.thumb,t]];}});
 const n:Vec=at(-.012,-.093,.0715);s.limb([[n[0],n[1]+.010,n[2]-.003],[n[0]-d*.003,n[1]-.006,n[2]+.0015],[n[0]-d*.008,n[1]-.018,n[2]+.002]],[.0050,.0056,.0026],{around:4,steps:2,flat:.5,stuff:TSUME,bind:names.thumb});
}

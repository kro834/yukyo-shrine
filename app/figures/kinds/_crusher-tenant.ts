import * as THREE from 'three';
import {handOver,mix,noise,smooth,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {HADA_K,HOLE,KONKURI,TSUME} from '../palette.ts';
import {share} from './_crusher-storeys.ts';

const CAST:Stuff={color:'#645d53',rough:.97,grain:.42,mottle:.4},MORTAR:Stuff={...KONKURI,rough:.97,weave:.4,grain:.46,mottle:.6},DUSTY:Stuff={color:'#6e655a',rough:.93,mottle:.3};
/** Half sizes of the joint's front and of the face in it. */
const JX=.160,JY=.0870,FX=.125,FY=.0700;
const LIDS=[[[-.088,.0070],[-.072,.0018],[-.054,.0002],[-.038,.0028],[-.028,.0075]],[[.028,.0085],[.040,.0036],[.056,.0008],[.073,.0024],[.087,.0085]]] as const,MOUTH=[[-.037,-.0478],[-.022,-.0440],[-.005,-.0432],[.005,-.0431],[.022,-.0437],[.036,-.0472]] as const;
const oval=(x:number,y:number)=>Math.hypot(x/FX,y/FY);
/** Somebody asleep, pressed as flat as the joint is high. */
function sleeper(x:number,y:number){
 const r=oval(x,y),dome=.010+.019*Math.max(0,1-r*r)**.65;
 const eyes=.0095*(mound(x,y,-.057,.0100,.037,.0190,.07)+mound(x,y,.057,.0110,.037,.0190,-.05)),sockets=-.0066*(mound(x,y,-.056,.013,.050,.026,.20)+mound(x,y,.056,.014,.050,.026,-.18)),lids=-.0048*Math.max(line(x,y,LIDS[0],.0050),line(x,y,LIDS[1],.0050));
 const nose=.0165*mound(x,y,.001,-.0130,.033,.0175)+.0085*mound(x,y,0,.012,.016,.034)-.0024*(mound(x,y,-.038,-.018,.016,.016)+mound(x,y,.039,-.018,.016,.016))-.0055*(mound(x,y,-.013,-.0260,.011,.0044)+mound(x,y,.015,-.0262,.011,.0044));
 const mouth=.0068*mound(x,y,0,-.0360,.046,.0092)+.0078*mound(x,y,0,-.0515,.038,.0100)-.0058*line(x,y,MOUTH,.0040)-.0024*(mound(x,y,-.042,-.053,.009,.010,.5)+mound(x,y,.042,-.053,.009,.010,-.5))-.0030*mound(x,y,0,-.0300,.005,.007);
 const bones=.0068*(mound(x,y,-.080,-.012,.038,.026,.2)+mound(x,y,.080,-.012,.038,.026,-.2))+.0065*mound(x,y,0,.037,.095,.019)+.0055*mound(x,y,0,-.063,.034,.011)-.0014*(mound(x,y,-.047,-.034,.012,.026,.15)+mound(x,y,.047,-.034,.012,.026,-.15));
 const folds=-.0024*(line(x,y,[[-.060,.0360],[-.020,.0335],[.022,.0340],[.058,.0370]],.0030,true)+line(x,y,[[-.052,.0450],[0,.0428],[.050,.0455]],.0030,true)+line(x,y,[[-.040,.0535],[.004,.0518],[.041,.0540]],.0028,true));
 return dome+eyes+sockets+lids+nose+mouth+bones+folds;
}
/** The fourth joint: mortar that was pressed out from between two storeys, and the face it took on. It is a cast, not flesh,
 * and it has no frame: brow and cheeks run out into the lumps, and in two places the lumps run over them. */
export function sleepingJoint(s:Sculpt,bone:string,at:Vec){
 const q=share(s),nu=q(46,32),nv=q(27,19),point=(u:number,v:number):[number,number,number]=>{
  // Rows and columns crowd together where lids, nose and lips are.
  const a=(u-.5)*2,b=(v-.5)*2,over=Math.max(0,Math.max(Math.abs(a),Math.abs(b))-.93)/.07;return [(a*.80+.20*a**3)*JX,(b*.88+.12*b**3)*JY,over];};
 const lump=(x:number,y:number)=>.65*noise(x*30+3,y*38)+.35*noise(x*85,y*85,4),swallowed=(x:number,y:number)=>.14*mound(x,y,.110,.052,.050,.040)+.10*mound(x,y,-.125,-.030,.035,.040);
 const inside=(x:number,y:number)=>1-smooth(.82,1.16,oval(x,y)+swallowed(x,y)+.22*(noise(x*27,y*27,6)-.5));
 const relief=(x:number,y:number)=>{const r=oval(x,y),lip=.010+.018*smooth(.96,1.08,r)*(1-smooth(1.10,1.34,r))*(lump(x,y)-.15)+.010*(lump(x*1.7,y*1.7)-.5)-.022*smooth(1.12,1.5,r);return mix(lip,sleeper(x,y)+.0012*(noise(x*150,y*150,2)-.5),inside(x,y));};
 s.net({nu,nv,exact:true,flip:true,bind:bone,stuff:CAST,occlusion:.35,
  at:(u,v,out)=>{const [x,y,over]=point(u,v),far=smooth(.6,1,Math.abs(x)/JX),wide=1+far*.14*(noise(y*26+(x>0?5:1),1.5)-.55);out.set(at[0]+x*wide*(1-.34*over),at[1]+y*(1+.11*over),at[2]+(1-over)*relief(x,y)-.016*(x/JX)**2-over*.125-far*.02*noise(y*31,4.4));},
  shade:(_p,u,v)=>{const [x,y]=point(u,v);return (1-.55*Math.max(line(x,y,LIDS[0],.0052),line(x,y,LIDS[1],.0052),.95*line(x,y,MOUTH,.0040))-.35*Math.max(mound(x,y,-.013,-.0268,.011,.005),mound(x,y,.015,-.0268,.011,.005)))*mix(.62+.5*lump(x*1.7,y*1.7),1,inside(x,y))*(1-.35*smooth(.052,.080,y+.012*noise(x*40,1)));},
  blend:[[MORTAR,(_p,u,v)=>{const [x,y]=point(u,v);return 1-inside(x,y);}],[HOLE,(_p,u,v)=>.92*point(u,v)[2]]]});
 // Its sides turn back into the dark, and behind it the joint is as empty as the others.
 s.net({nu:q(12,8),nv:1,exact:true,closed:true,flip:true,stuff:HOLE,bind:bone,at:(u,v,p)=>{const a=u*Math.PI*2;p.set(at[0]+Math.sin(a)*.150,at[1]+(v-.5)*.185,at[2]-.105+Math.cos(a)*.085);}});
}
/** What keeps two storeys apart is not a thing: a black that is drawn out, and twists when they turn against each other. */
export function dark(s:Sculpt,below:string,above:string,from:number,to:number){
 s.net({nu:s.detail<1?6:10,nv:1,exact:true,closed:true,flip:true,stuff:HOLE,bind:(_p,_u,v)=>v<.5?below:above,at:(u,v,p)=>{const a=u*Math.PI*2;p.set(Math.sin(a)*.215,v<.5?from-.006:to+.006,Math.cos(a)*.105);}});
}
/** Joints of one leg at rest, in height and depth. */
export type LegShape={hip:number;knee:number;kneeZ:number;ankle:number;stance:number};
/** A man's legs from the knees down, thin, bare and white with dust, and never quite straight: they carry. */
export function legs(s:Sculpt,{hip,knee,kneeZ,ankle,stance}:LegShape,house:string,floor:number){
 const q=share(s),long=knee-ankle,axis=(y:number)=>y>knee?mix(kneeZ,0,(y-knee)/(hip-knee)):mix(0,kneeZ,(y-ankle)/long);
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const x=stance*d,dusty=(p:THREE.Vector3)=>.75*smooth(.46,.30,p.y+.05*noise(p.x*31,p.y*19,p.z*31))*mix(.45,1,noise(p.x*60,p.y*40,p.z*60)),leg=(t:number,back:number):Vec=>[x+d*.002*Math.sin(t*3),ankle+long*t,kneeZ*t-back];
  // Thigh, kneecap, the edge of the shin bone, the calf behind it. The hip is lost inside the lowest storey.
  s.loft([{at:[x,hip-.015,.012],rx:.056,rz:.058},{at:[x,knee+.060,axis(knee+.060)],rx:.049,rz:.052},{at:[x,knee,kneeZ-.006],rx:.049,rz:.053},{at:leg(.88,.006),rx:.042,rz:.047},{at:leg(.70,.010),rx:.043,rz:.052},{at:leg(.48,.007),rx:.035,rz:.043},{at:leg(.21,0),rx:.025,rz:.030},{at:leg(.06,0),rx:.0285,rz:.0325},{at:[x,ankle-.014,-.002],rx:.0245,rz:.030}],
   {around:q(13,9),steps:q(18,13),occlusion:.45,stuff:HADA_K,bind:handOver(['shin'+k,'thigh'+k],[knee+.004],.028),blend:[DUSTY,dusty],shade:p=>1-.55*smooth(floor-.10,floor-.02,p.y)-.18*smooth(.55,.8,noise(p.x*40,p.y*14,p.z*40)),
    push:p=>{const mid=axis(p.y),a=Math.atan2(p.x-x,p.z-mid),front=Math.max(0,Math.cos(a)),cap=mound(p.y-knee-.002,a,0,0,.036,.85),shin=smooth(knee-.04,knee-.08,p.y)*smooth(ankle+.02,ankle+.10,p.y);
     // Kneecap with the tendon under it, a hard edge down the shin, the two dimples beside the knee, ankle bones.
     p.z+=.0125*cap+.0055*shin*front**6-.0045*shin*Math.exp(-(((Math.abs(a)-.75)/.35)**2));const pit=.0065*Math.exp(-(((Math.abs(a)-1.05)/.30)**2)-(((p.y-knee+.006)/.022)**2));p.x-=Math.sign(p.x-x)*pit;p.z-=pit*.5;
     p.x+=Math.sign(p.x-x)*.0075*Math.exp(-(((p.y-ankle-(Math.sign(p.x-x)===d?-.002:.008))/.013)**2)-(((Math.abs(a)-1.57)/.5)**2));}});
  // The foot is a piece of its own, so that it can go away with the leg; the shin ends inside it, below the ankle bones.
  const toes:readonly (readonly [number,number,number,number])[]=[[-.0255,.147,.0125,.022],[-.0060,.156,.0092,.020],[.0095,.151,.0085,.019],[.0235,.140,.0080,.017],[.0355,.126,.0078,.015]];
  s.loft([{at:[x,.036,-.058],rx:.020,rz:.024},{at:[x,.036,-.046],rx:.030,rz:.033},{at:[x,.044,-.012],rx:.031,rz:.044},{at:[x+d*.002,.043,.030],rx:.034,rz:.041},{at:[x+d*.004,.030,.080],rx:.041,rz:.029},{at:[x+d*.005,.0195,.118],rx:.045,rz:.0175},{at:[x+d*.004,.0145,.143],rx:.036,rz:.0085}],
   {around:q(14,9),steps:q(11,7),ends:[true,true],stuff:HADA_K,bind:'foot'+k,blend:[DUSTY,dusty],shade:p=>1-.4*smooth(.022,.004,p.y),
    push:p=>{const inner=smooth(.0,.03,(x-p.x)*d)*smooth(-.02,.02,p.z)*smooth(.10,.06,p.z);if(p.y<.020)p.y=mix(Math.max(p.y,.003),.013,.75*inner);
     // Tendons fan out from the ankle to the toes.
     if(p.y>.02&&p.z>.02&&p.z<.135){const w=smooth(.02,.05,p.z)*smooth(.135,.10,p.z),t=(p.z-.02)/.12;for(const toe of toes)p.y+=.0036*w*Math.exp(-(((p.x-x-d*mix(0,toe[0],.25+.75*t))/.0045)**2));}}});
  // Toes that grip: a knuckle, a sag behind it, and a round pad pressed flat on the floor. The nail lies on the last joint.
  toes.forEach(([a,z,r,l],i)=>{const tx=x+d*a,bent=i?.0062:.0020,tip=tx+(i?-d*.0018*i:d*.0032),end=r*.60;
   s.limb([[tx-d*a*.16,.0175,z-l-.010],[tx,r*1.05+bent,z-l*.52],[tip,r*1.02,z-r*.35],[tip,r*.86,z+r*.55],[tip,r*.72,z+r*.95]],[r*.95,r*.98,r*1.02,r*.84,r*.36],{around:q(7,5),steps:q(5,4),stuff:HADA_K,bind:'foot'+k,blend:[DUSTY,dusty],shade:p=>1-.35*smooth(.006,.001,p.y)});
   s.net({nu:2,nv:1,exact:true,flip:true,stuff:TSUME,bind:'foot'+k,at:(u,v,p)=>{const side=Math.abs(u-.5)*2;p.set(tip+(u-.5)*r*1.25,r*(v>.5?2.18:1.92)-.18*r*side,z+(v>.5?-r*.30:r*.62-end*.5*side));}});
  });
  // Where the thigh goes in, the underside of the house is broken open and black.
  const from=axis(floor);s.net({nu:q(9,6),nv:1,exact:true,closed:true,stuff:HOLE,bind:house,at:(u,v,p)=>{const a=u*Math.PI*2,r=v>.5?.040:.064+.022*noise(Math.cos(a)*2+x*9,Math.sin(a)*2);p.set(x+Math.sin(a)*r,floor-.006,from+Math.cos(a)*r*.95);}});
 }
}

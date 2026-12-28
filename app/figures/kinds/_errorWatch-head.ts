import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {GOFUN,HADA_K,HOLE,KAMI_NO_KE,KOBOKU,KURO,SUSU,TSUME} from '../palette.ts';

/** Middle of the head: it hangs upside down behind the shoulder blades, and in the last metre it rolls round this point. */
export const HEAD:Vec=[0,1.40,.19];
const FACE={y:1.40,z:.268,wide:.105,high:.150,curve:.05};
const INK:Stuff={color:'#14100f',rough:.50,mottle:.15},SHELL:Stuff={...GOFUN,grain:.5,mottle:.22};
const clamp=(x:number)=>x<0?0:x>1?1:x;

/** Even steps would waste the net on the forehead: rows and columns gather where the knife worked. */
const gather=(spots:readonly (readonly [number,number,number])[])=>{
 const n=120,sum=[0];for(let i=0;i<n;i++){const x=(i+.5)/n*2-1;sum.push(sum[i]+1+spots.reduce((a,[at,wide,more])=>a+more*Math.exp(-(((x-at)/wide)**2)),0));}
 return (t:number)=>{const goal=t*sum[n];let i=0;while(i<n-1&&sum[i+1]<goal)i++;return (i+(goal-sum[i])/(sum[i+1]-sum[i]))/n*2-1;};
};
const COLUMNS=gather([[-.45,.24,1.2],[.45,.24,1.2],[0,.13,.7]]),ROWS=gather([[.06,.13,2.2],[-.56,.10,1.9],[-.27,.10,.8]]);
/** Everything below is drawn for the face standing upright, in metres from its middle. The skull, the nose and the chin are
 * cut for that; each eye and the mouth are cut the other way up, as they look right while the mask hangs. So it is calm
 * upside down and monstrous upright. */
const eye=(x:number,y:number)=>{const d=(Math.abs(x)-.047)/.0268,c=1-d*d;if(c<=0)return 0;const mid=.0030+.0088*c+.0014*d*Math.sign(x),half=.0066*c**.62;return 1-smooth(.70,1.05,Math.abs(y-mid)/half);};
const mouth=(x:number,y:number)=>{const d=x/.0285,c=1-d*d;if(c<=0)return 0;const mid=-.0800-.0092*d*d+.0008*d,half=.0056*c**.62;return 1-smooth(.70,1.05,Math.abs(y-mid)/half);};
const relief=(x:number,y:number)=>{
 const a=Math.abs(x),t=(.017-y)/.058,wide=.0062+.0090*clamp(t),ridge=clamp(1-(x/wide)**2),nose=ridge*ridge*(3-2*ridge)*(t<=0?.0055*smooth(-.55,0,t):t<=1?.0055+.0185*t**1.25:.024*(1-smooth(1,1.17,t)));
 const lid=[[.018,-.0065],[.047,-.0105],[.076,-.0025]] as const;
 return nose+.0065*mound(x,y,0,.078,.100,.062)+.0085*mound(a,y,.052,-.042,.040,.036)+.0105*mound(x,y,0,-.124,.030,.022)
  // The heavy lid lies on the chin side of its eye, a crease behind it, and the socket falls away towards the brow.
  +.0090*mound(a,y,.047,-.0015,.036,.0145)-.0030*line(a,y,lid,.0042,true)-.0075*mound(a,y,.047,.026,.038,.026)
  -.0050*mound(a,y,.098,.035,.034,.055)-.0045*mound(a,y,.040,-.083,.016,.024)
  // The full lip is on the nose's side of the mouth; hanging, it is the lower one of a mouth that smiles a little.
  +.0062*line(x,y,[[-.024,-.0775],[-.010,-.0690],[.010,-.0690],[.024,-.0775]],.0095)+.0034*line(x,y,[[-.025,-.0935],[0,-.0885],[.025,-.0935]],.0070)-.0025*line(x,y,[[-.026,-.0640],[0,-.0590],[.026,-.0640]],.0060)
  +.0050*mound(a,y,.0115,-.0385,.0085,.0095)-.0060*mound(a,y,.0072,-.0475,.0052,.0036)
  -.0020*line(a,y,[[.017,-.036],[.030,-.055],[.036,-.080]],.0050,true)-.0016*line(a,y,[[.0075,.030],[.0085,.050]],.0034,true)
  -.018*eye(x,y)-.016*mouth(x,y);
};
/** The carved mask, hung by its chin. */
export function mask(s:Sculpt,variant:number){
 const low=s.detail<.7,crack:readonly (readonly [number,number])[]=variant===1?[[.030,.132],[.041,.080],[.036,.040],[.045,.010],[.040,-.022],[.051,-.062],[.043,-.098]]:[[.013,.118],[.021,.070],[.017,.034],[.0245,.004],[.0195,-.030],[.029,-.058],[.026,-.086],[.034,-.112]];
 const plane=(u:number,v:number)=>{
  let a=COLUMNS(u),b=ROWS(v);const far=Math.max(Math.abs(a),Math.abs(b)),over=clamp((far-.965)/.035),k=1/Math.max(1,far/.965)/.965;a*=k;b*=k;
  const yn=b*Math.sqrt(1-a*a/2),xn=a*Math.sqrt(1-b*b/2),turn=Math.atan2(xn,yn),taper=(1-.33*smooth(.10,-1,yn)-.05*smooth(.4,1,yn))*(1+.030*Math.hypot(xn,yn)*(noise(turn*1.6+4,2.7)-.5));
  return [xn*FACE.wide*taper,yn*FACE.high,over,Math.hypot(xn,yn)] as const;
 };
 const on=(cover:(x:number,y:number,rim:number,over:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>{const [x,y,over,rim]=plane(u,v);return cover(x,y,rim,over);};
 const smear=(x:number,y:number,at:readonly (readonly [number,number,number,number,number])[])=>at.reduce((m,[cx,cy,rx,ry,k])=>Math.max(m,k*mound(x,y,cx,cy,rx,ry)),0);
 const coat:Layer[]=[
  // Bare wood where the ground has chipped off at the edge, and everything the audience never sees.
  [KOBOKU,on((x,y,rim,over)=>Math.max(over,smooth(.955,.985,rim+.085*(noise(x*95+9,y*95)-.5)),.9*smooth(.30,.16,noise(x*40+31,y*40+7))*smooth(.80,.95,rim)))],
  [SUSU,on((x,y,rim)=>.62*smooth(.70,1.02,rim+.12*(noise(x*30,y*30+4)-.5))+.30*mound(Math.abs(x),y,.047,.016,.040,.030)+.35*line(Math.abs(x),y,[[.017,-.036],[.030,-.055],[.036,-.080]],.0045,true))],
  [SUSU,on((x,y)=>variant===2?0:.80*mound(Math.abs(x),y,.046,.096,.033,.0155,x<0?-.10:.06)*smooth(.10,.45,noise(x*160,y*60+5)))],
  // Tears run towards the forehead, because the forehead is down.
  [INK,on((x,y)=>.86*(x>0?line(x,y,[[.049,.014],[.0475,.045],[.0500,.080],[.0488,.146]],.0032):line(x,y,[[-.043,.014],[-.0445,.040],[-.0425,.072],[-.0435,.104]],.0030)))],
  // The inked hands have lain here for a long time: ends of fingers near the chin, and a wipe where they part.
  [INK,on((x,y)=>Math.max(smear(x,y,[[.030,-.116,.0075,.011,.42],[-.034,-.108,.0070,.012,.36],[.058,-.092,.0070,.013,.40],[-.062,-.082,.0065,.013,.30]]),.34*smooth(.066,.098,Math.abs(x))*smooth(.42,.75,noise(x*14+3,y*150))*smooth(.085,.02,Math.abs(y+.03))))],
  [HOLE,on((x,y)=>Math.max(eye(x,y),mouth(x,y),.80*mound(Math.abs(x),y,.0072,-.0475,.0046,.0032),.85*line(x,y,crack,variant===1?.0024:.0019)))],
 ];
 s.net({nu:low?38:44,nv:low?46:54,flip:true,stuff:SHELL,bind:'head',blend:coat,occlusion:.55,at:(u,v,out)=>{const [x,y,over,rim]=plane(u,v);
  out.set(-x*(1-.05*over),FACE.y-y*(1-.05*over),FACE.z-FACE.curve*rim*rim+(1-over)*(relief(x,y)-.0035*line(x,y,crack,.0024))-over*.020);}});
}

/** Half widths, reach to the front and to the back, and half the opening around the face, by height. The two sheets beside the
 * mask stand .045 proud of it: from beyond its own cone nobody sees anything white. */
const HAIR:readonly (readonly [y:number,x:number,front:number,back:number,part:number])[]=[[1.535,.088,.16,.060,1.16],[1.48,.116,.33,.080,1.21],[1.38,.124,.375,.088,1.235],[1.285,.124,.372,.086,1.235],[1.235,.120,.30,.082,1.10],[1.175,.108,.150,.074,.52],[1.10,.094,.100,.064,.10],[.95,.086,.072,.052,.03],[.78,.074,.052,.042,.02],[.62,.050,.034,.030,.02]];
const across=(y:number)=>{let i=0;while(i<HAIR.length-2&&y<HAIR[i+1][0])i++;const a=HAIR[i],b=HAIR[i+1],t=smooth(0,1,clamp((a[0]-y)/(a[0]-b[0])))*.5+clamp((a[0]-y)/(a[0]-b[0]))*.5;return [1,2,3,4].map(k=>mix(a[k],b[k],t));};
const CHAINS=[['M',0],['L',1],['R',-1]] as const,LINKS=[1.215,.93,.60];
export function hairBones(s:Sculpt){
 // The hanging length keeps to the plumb line on a bone of its own, whichever way up the head is.
 s.bone('crown','head',[0,1.262,.185]);for(const [k,d] of CHAINS){s.bone('hair'+k,'crown',[d*.062,LINKS[0],d?.205:.170]);s.bone('hair'+k+'b','hair'+k,[d*.050,LINKS[1],d?.200:.175]);}
}
export const hairEnds=CHAINS.map(([k,d])=>({bones:['hair'+k,'hair'+k+'b'],tip:[d*.034,LINKS[2],.19] as Vec}));
export function hair(s:Sculpt,cropped:boolean){
 const v=new THREE.Vector3(),clumps=15,top=1.535,end=cropped?1.13:.60,r=dice(11),low=s.detail<.7;
 const spot=(a:number,y:number,off:number,out:THREE.Vector3)=>{
  const [rx,front,back]=across(y),sin=Math.sin(a),cos=Math.cos(a),fall=smooth(1.5,.7,y),n=a*clumps/2+1.5*noise(sin*2+3,cos*2,y*2.3),ridge=Math.abs(Math.cos(n)),fine=Math.abs(Math.cos(n*2.6+y*3));
  const depth=(.005+.013*fall)*(1-ridge**.6)+.0035*(1-fine)-off;out.set(sin*(rx-depth)+.010*fall*Math.sin(y*7+1),y,HEAD[2]+cos*((cos>0?front:back)-depth)-.012*fall);return .7*ridge+.3*fine;
 };
 const bind=(p:THREE.Vector3):readonly (readonly [string,number])[]=>{const loose=smooth(1.262,1.180,p.y),lower=smooth(1.02,.84,p.y),side=clamp(Math.abs(p.x)/.062),k=p.x>0?'L':'R';return [['head',1-loose],['hairM'+(lower>.5?'b':''),loose*(1-side)*(lower>.5?lower:1-lower)+loose*(1-side)*(lower>.5?1-lower:lower)*.001],['hair'+k,loose*side*(1-lower)],['hair'+k+'b',loose*side*lower]];};
 const at=(u:number,y:number)=>{const part=across(y)[3];return mix(part,Math.PI*2-part,u);};
 s.net({nu:low?34:44,nv:low?14:20,flip:true,stuff:KAMI_NO_KE,bind,occlusion:.7,at:(u,w,out)=>{const y=mix(top,end,w);spot(at(u,y),y,0,out);},
  shade:(_p,u,w)=>{const y=mix(top,end,w);return .45+.75*spot(at(u,y),y,0,v)**1.6;},
  cut:(u,w)=>{const y=mix(top,end,w),ridge=spot(at(u,y),y,0,v);return w>(cropped?.90:.76)+.26*ridge**.5-.20*noise(u*23,4.1);}});
 // Locks along both free edges give the sheets a thickness; a few more have come loose further down.
 const lock=(points:Vec[],from:number,to:number)=>s.strand(points,from,to,{steps:low?5:7,flat:.55,stuff:KAMI_NO_KE,bind});
 for(const d of [1,-1])for(let i=0;i<3;i++){const points:Vec[]=[],drop=[.52,.74,.60][i]+.10*r();for(let k=0;k<=5;k++){const y=mix(1.505-.03*i,Math.max(end,1.505-drop),k/5),part=across(y)[3];spot(d*(part+[.0,.10,.24][i]),y,[.004,.010,.007][i],v);points.push([v.x,v.y,v.z]);}lock(points,.0085-.001*i,.0016);}
 if(!cropped)for(let i=0,n=s.many(7);i<n;i++){const a=(r()-.5)*4.4,from=mix(1.16,.95,r()),points:Vec[]=[];for(let k=0;k<=4;k++){spot(a+.10*(r()-.5)*k,mix(from,Math.max(.585,from-.42),k/4),.004+.0035*k*r(),v);points.push([v.x,v.y,v.z]);}lock(points,.0055,.0010);}
 s.ball([0,1.398,.180],[.092,.140,.078],{around:14,steps:9,stuff:KAMI_NO_KE,bind:'head',shade:()=>.6});
}

/** Long inked hands, modelled as they lie on the mask: fingers up, backs outward, thumbs towards each other. `d` is 1 at +x. */
export function hand(s:Sculpt,d:number,[x,y,z]:Vec){
 const k=d>0?'L':'R',low=s.detail<.7,at=(a:number,b:number,c:number):Vec=>[x+d*a,y+b,z+c],wrist='hand'+k,names={fingers:wrist+'-fingers',tips:wrist+'-tips',thumb:wrist+'-thumb'};
 s.bone(names.fingers,wrist,at(0,.098,0));s.bone(names.tips,names.fingers,at(0,.158,.003));s.bone(names.thumb,wrist,at(-.026,.028,-.002));
 const ink=(p:THREE.Vector3)=>smooth(-.050,-.030,p.y-y+.030*(noise(p.x*70,p.z*70,3)-.5));
 const roots=[[-.0325,.099,.128],[-.0110,.1055,.146],[.0110,.101,.134],[.0310,.089,.104]] as const;
 // Back of the hand: tendons fan out from the wrist, the knuckles stand up, and between them the skin sinks.
 s.loft([{at:at(0,-.075,0),rx:.0245,rz:.0215},{at:at(0,-.030,0),rx:.0255,rz:.0190},{at:at(0,0,0),rx:.0275,rz:.0170},{at:at(-.001,.034,0),rx:.0385,rz:.0160},{at:at(-.001,.074,0),rx:.0440,rz:.0140},{at:at(0,.100,0),rx:.0415,rz:.0115},{at:at(0,.113,-.002),rx:.0350,rz:.0060}],{around:low?12:18,steps:low?8:12,ends:[true,true],stuff:HADA_K,blend:[INK,ink],occlusion:.6,
  bind:p=>{const t=smooth(.082,.106,p.y-y);return [[wrist,1-t],[names.fingers,t]];},
  push:p=>{const a=(p.x-x)*d,b=p.y-y,back=p.z>z?1:0;if(!back)return;let up=0;for(const [ra,rb] of roots){const t=clamp(b/rb),line=a-ra*(.22+.78*t);up=Math.max(up,.0036*Math.exp(-((line/.0042)**2))*smooth(-.02,.03,b)*(1-smooth(rb,rb+.012,b)),.0062*Math.exp(-(((a-ra)/.0092)**2)-(((b-rb+.002)/.0105)**2)));}p.z+=up-.0022*smooth(.03,.07,b);}});
 roots.forEach(([a,b,long],i)=>{
  const thick=[.0092,.0097,.0091,.0078][i],lean=[.20,.06,-.05,-.17][i],bend=(t:number)=>-.0065*t-.016*t*t,to=(t:number,more=0)=>at(a+lean*long*t*.38+(i===3?.004:0)*Math.sin(t*3),b+long*t,.0015+bend(t)+more),middle=b+long*.45;
  s.limb([to(-.09),to(.12),to(.38),to(.46),to(.60),to(.76),to(.84),to(1)],[thick*.98,thick*.92,thick*.90,thick*1.09,thick*.80,thick*.84,thick*.76,thick*.42],{around:low?5:7,steps:low?8:11,flat:.92,stuff:INK,occlusion:.6,bind:p=>{const t=smooth(middle-.009,middle+.009,p.y-y);return [[names.fingers,1-t],[names.tips,t]];}});
  s.limb([to(.80,thick*.62),to(.92,thick*.62),to(1.09,thick*.16)],[thick*.50,thick*.60,thick*.22],{around:5,steps:3,flat:.42,stuff:TSUME,bind:names.tips});
 });
 s.limb([at(-.017,.010,-.002),at(-.034,.034,.003),at(-.047,.066,.006),at(-.0485,.076,.0065),at(-.047,.098,.003),at(-.042,.122,-.003)],[.0135,.0130,.0098,.0112,.0098,.0050],{around:low?5:7,steps:low?6:9,flat:.9,stuff:INK,occlusion:.6,bind:p=>{const t=smooth(.024,.044,p.y-y);return [[wrist,1-t],[names.thumb,t]];}});
 s.limb([at(-.0455,.098,.0092),at(-.0435,.112,.0070),at(-.0400,.130,.0000)],[.0052,.0060,.0024],{around:5,steps:3,flat:.42,stuff:TSUME,bind:names.thumb});
}

/** The thrown-back neck, wound in the black cotton of the stagehands: it rises out of the collar, arches over and goes down into the head. */
export function neck(s:Sculpt){
 s.loft([{at:[0,1.40,-.030],rx:.066,rz:.056},{at:[0,1.50,-.012],rx:.062,rz:.052},{at:[.003,1.562,.030],rx:.058,rz:.050},{at:[.004,1.586,.085],rx:.055,rz:.047},{at:[.002,1.566,.138],rx:.055,rz:.045},{at:[0,1.505,.172],rx:.064,rz:.050},{at:[0,1.44,.185],rx:.060,rz:.050}],{around:s.detail<.7?14:20,steps:s.detail<.7?14:20,ends:[true,true],stuff:KURO,
  bind:(_p,_u,v)=>{const a=smooth(.18,.42,v),b=smooth(.74,.96,v);return [['chest',1-a],['neck',a*(1-b)],['head',b]];},
  // Two cords of the throat under the cloth, and the turns of the winding across them.
  push:(p,u,v)=>{const a=u*Math.PI*2,turn=(v*7.2+.35*Math.sin(a)+.18*Math.sin(a*2+1))%1,lap=.0045*(1-turn)**1.5,cord=.0065*(Math.exp(-(((Math.abs(p.x)-.026)/.010)**2)))*smooth(.15,.4,v)*(1-smooth(.7,.9,v));const up=Math.max(0,Math.sign(p.y-1.55+Math.abs(p.z-.085)*.8));p.y+=lap*.6+cord*up;p.x*=1+lap*9;},
  shade:(_p,u,v)=>{const a=u*Math.PI*2,turn=(v*7.2+.35*Math.sin(a)+.18*Math.sin(a*2+1))%1;return .62+.38*smooth(0,.25,turn)*(1-.3*smooth(.8,1,turn));}});
}

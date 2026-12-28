import * as THREE from 'three';
import {dice,mix,noise,pleat,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,DORO_WET} from '../palette.ts';

/** The trunk of a man lying on his breast, and the mud he hauls along: a skirt that falls from his flanks to the floor all
 * the way round, so there is never daylight under him. It runs around his spine from `FRONT` to `BACK`. */
const FRONT=.10,BACK=-.30,clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,bump=(x:number,r:number)=>Math.exp(-((x/r)**2));
/** Soaked, but gritty: the weave breaks the gloss up, or it would look like poured plastic. */
export const SOAKED:Stuff={...DORO_WET,weave:1,grain:.44},SLICK:Stuff={...DORO_WET,rough:.15,wet:.85,weave:.9,grain:.44},
 /** Where the draught of the corridor has begun to take the water out: the same mud, dull. */
 DULL:Stuff={color:'#211a13',rough:.74,weave:1,grain:.44,mottle:.4},
 /** Dried mud. Its hairline cracks come from the grain; the ones that matter are modelled (`plates`). */
 CRUST:Stuff={...DORO_DRY,grain:.66,weave:.6,mottle:.9};
const table=(rows:readonly (readonly [number,number])[])=>(z:number)=>{let i=0;while(i<rows.length-2&&z<rows[i+1][0])i++;const [a,p]=rows[i],[b,q]=rows[i+1];return mix(p,q,smooth(a,b,z));};
/** Height of the back and half width of the trunk, from the throat to the end of the train. The rope bites in at the waist. */
const spine=table([[.25,.315],[.17,.345],[.08,.368],[-.02,.352],[-.10,.288],[-.165,.212],[-.23,.256],[-.31,.215],[-.40,.135],[-.50,.070],[-.62,.022]]),
 trunk=table([[.25,.12],[.16,.185],[.05,.262],[-.05,.240],[-.165,.150],[-.24,.215],[-.33,.175],[-.45,.10],[-.62,.05]]);
const RUNG=.56/12;
/** Shoulder blades, spine and ribs press through the mud. */
const back=(x:number,z:number)=>{
 const s=Math.abs(x),q=Math.min(1,s/trunk(z)),dome=spine(z)*(1-q**2.6)**.60;
 // The blades stand out like wings, because he hangs between his arms; between them the spine lies in a trough.
 const blade=(x>0?.050:.043)*bump(s-.112+.32*(z+.01),.034)*bump(z-.02,.078)-.012*bump(s-.05,.035)*bump(z-.02,.08);
 const knob=.013*bump(x-.005*Math.sin(z*30),.016)*Math.max(0,Math.cos((z-.20)*Math.PI*2/RUNG))**1.5*smooth(.23,.17,z)*smooth(-.29,-.22,z);
 const rib=.0085*(Math.cos((z-.20+.42*s)*Math.PI*2/RUNG)-.2)*smooth(.045,.08,s)*(1-smooth(.17,.23,s))*smooth(-.17,-.10,z)*(1-smooth(-.03,.03,z));
 return Math.max(0,dome+blade+knob+rib+.012*(noise(x*17+3,z*17,2.2)-.5)+.009*(noise(x*41,z*41,7.7)-.5));};
/** Heavy folds of the skirt by bearing around the nearer end of the spine, 0 on a crest: a crest runs out into a tongue. */
const furrow=(a:number,z:number)=>{const b=Math.atan2(Math.sin(a)*.4,z+.08+Math.cos(a)*.3);return pleat(b+.55*(noise(Math.sin(b)*1.7+9,Math.cos(b)*1.7,2)-.5),0,{depth:1,count:15,seed:4,sharp:.9})*mix(.45,1.1,noise(Math.sin(b)*2.3+5,Math.cos(b)*2.3,6));};
const outline=(a:number,z:number)=>{const s=Math.abs(a),x=Math.sin(a),c=Math.cos(a),far=s<Math.PI/2?mix(.205,.50,smooth(0,1.4,s)):mix(.33,.375,smooth(2.2,Math.PI,s)),wide=z>=FRONT||z<=BACK?far:mix(.34,.50,smooth(BACK,FRONT-.12,z));
 return wide*(1.08+.34*(noise(x*2.1+4,c*2.1,z*7)-.5)-.26*furrow(a,z)+.14*(noise(x*11,c*11,z*31)-.5));};
/** He crawls forward, so everything that lies on the floor beside him trails back. */
const sweep=(x:number)=>1.7*Math.max(0,Math.abs(x)-.20)**2;
type Spot={a:number;z:number;t:number};
/** How far out the skirt has fallen when it has lost the share `t` of its height: a breast in front, a slope at the sides. */
const reach=({a,z,t}:Spot)=>{const front=z===FRONT?smooth(.15,.85,Math.cos(a)):0,inner=(z===FRONT?mix(.09,trunk(z)*.86,Math.abs(Math.sin(a))):z===BACK?mix(.03,trunk(z)*.86,Math.abs(Math.sin(a))):trunk(z)*.86),
  slope=t**2.1,breast=mix(.62*smooth(0,.42,t),1,smooth(.55,1,t)**1.4),f=furrow(a,z),fall=smooth(.12,.5,t)*(1-smooth(.80,1,t));
 // Collarbones, and under them the first ribs: he is thin.
 const bones=front*(.011*bump(t-.13-.05*Math.abs(Math.sin(a)),.05)-.010*bump(t-.24,.05)+.005*Math.cos((t-.34)*42)*bump(t-.42,.11)*Math.abs(Math.sin(a*1.6)));
 return inner+(outline(a,z)-inner)*mix(slope,breast,front)-mix(.050,.030,front)*f*fall+bones;};
const top=(a:number,z:number)=>{const r=reach({a,z,t:0});return back(Math.sin(a)*r,z+Math.cos(a)*r);};
const drop=(s:Spot)=>top(s.a,s.z)*(1-s.t)**1.12*(1-.22*furrow(s.a,s.z)*smooth(.3,.6,s.t))+(.004+.013*noise(Math.sin(s.a)*7+8,Math.cos(s.a)*7,s.z*20))*smooth(.6,.9,s.t);
const bearing=(x:number,z:number)=>{const c=clamp(z,BACK,FRONT),dz=z-c;return {a:Math.abs(dz)<1e-6?(x<0?-1:1)*Math.PI/2:Math.atan2(x,dz),z:c,r:Math.hypot(x,dz)};};
/** Height of the whole body over a place on the floor. */
export const height=(x:number,z:number)=>{const {a,z:c,r}=bearing(x,z+sweep(x));if(r>=outline(a,c))return 0;let lo=0,hi=1;for(let i=0;i<12;i++){const t=(lo+hi)/2;if(reach({a,z:c,t})<r)lo=t;else hi=t;}
 return Math.max(Math.abs(x)<trunk(z)?back(x,z):0,lo<=0?0:drop({a,z:c,t:lo}));};
/** Height moves with the trunk, the edge stays on the floor: sinking, he spreads; rising, he pulls the mud up with him. */
export const cling:Bind=p=>{
 const up=clamp((p.y-.012)/.155),z=p.z,a=Math.abs(p.x),k=p.x>0?'L':'R',front=smooth(-.19,-.03,z),limb=up*.60*smooth(.15,.26,a)*bump(z-.09,.10),bladed=up*.8*smooth(.03,.08,a)*(1-smooth(.15,.21,a))*bump(z-.01,.09)*smooth(.22,.30,p.y);
 const rest=up-limb-bladed,low=1-up,out:[string,number][]=[['chest',rest*front],['pelvis',rest*(1-front)],['arm'+k,limb],['blade'+k,bladed]];
 if(z>-.25)out.push(['mud',low]);else{const t=clamp((-.25-z)/.10,0,3.001),i=Math.min(3,Math.floor(t)),f=smooth(0,1,t-i);out.push(['train'+Math.max(0,i-1),low*(1-f)],['train'+i,low*f]);}
 return out;};
/** What stands out dries first; what lies in folds stays wet. */
export const wetness:readonly Layer[]=[[DULL,p=>.95*smooth(.44,.62,.6*noise(p.x*11+4,p.y*9,p.z*11)+.4*noise(p.x*31,p.y*31,p.z*31))],[SLICK,p=>smooth(.56,.72,noise(p.x*8+1,p.y*8,p.z*6+5))]];
export function mound(s:Sculpt,k:number){
 s.net({nu:Math.round(24*k),nv:Math.round(34*k),flip:true,stuff:SOAKED,blend:wetness,bind:cling,at:(u,v,out)=>{const z=mix(.215,-.34,v),e=u*2-1,x=Math.sign(e)*Math.abs(e)**.9*trunk(z)*.975;out.set(x,back(x,z)*(1-.5*smooth(.96,1,v)),z);}});
 // Half circles around both ends of the spine, straight sides between them.
 const spot=(u:number,v:number):Spot=>{const t=u*4,side=t<2?1:-1,h=t<2?t:4-t,cap=.62;let a=Math.PI/2,z=FRONT;if(h<cap)a=h/cap*Math.PI/2;else if(h>2-cap){a=Math.PI/2+(h-2+cap)/cap*Math.PI/2;z=BACK;}else z=mix(FRONT,BACK,(h-cap)/(2-2*cap));return {a:a*side,z,t:v>.9?mix(.965,1,(v-.9)/.1):.965*(v/.9)**.9};};
 s.net({nu:Math.round(84*k),nv:Math.round(12*k),closed:true,stuff:SOAKED,bind:cling,shade:(_p,u,v)=>{const q=spot(u,v);return 1-.45*furrow(q.a,q.z)*smooth(.1,.4,q.t);},
  blend:[...wetness,[CRUST,(p,u,v)=>{const q=spot(u,v);return .92*smooth(.60,.80,q.t+.34*(noise(p.x*9+2,p.z*9,3.3)-.5)-.22*furrow(q.a,q.z)+.10*(noise(p.x*37,p.z*37,1)-.5))*(1-.9*smooth(.95,1,q.t));}]],
  at:(u,v,out)=>{const q=spot(u,v),r=reach(q),x=Math.sin(q.a)*r;out.set(x,v>=1?0:drop(q)-.012*(1-smooth(0,.14,v)),q.z+Math.cos(q.a)*r-sweep(x));}});
}
/** Where the mud has dried through it has split into plates that belong together, each curling up at its rim. */
export function plates(s:Sculpt,k:number,seed:number){
 const r=dice(seed),patches=s.many(9);
 for(let i=0,tries=0;i<patches&&tries<400;tries++){
  const b=(r()*2-1)*Math.PI,side=r()<.55,z0=side?mix(FRONT-.02,BACK,r()):Math.abs(b)<Math.PI/2?FRONT:BACK,a=side?Math.sign(b)*Math.PI/2:b,d=mix(.72,.86,r())*outline(a,z0),x=Math.sin(a)*d,z=z0+Math.cos(a)*d-sweep(x);
  if(z>.12&&Math.abs(x)<.30||furrow(a,z0)>.42)continue;i++;
  const turn=r()*6.3,size=mix(.036,.052,r()),c=Math.cos(turn),n=Math.sin(turn),corner=(p:number,q:number):[number,number]=>{const e=.42*size,u=p*size+e*(noise(p*1.7+i*5,q*1.7,seed)-.5)*2,w=q*size+e*(noise(p*1.7,q*1.7+i*7,seed+3)-.5)*2;return [x+u*c-w*n,z+u*n+w*c];};
  for(const [p,q] of [[-1,-1],[0,-1],[-1,0],[0,0]] as const){
   if(r()<.16)continue;
   const ring=[corner(p,q),corner(p+.5,q),corner(p+1,q),corner(p+1,q+.5),corner(p+1,q+1),corner(p+.5,q+1),corner(p,q+1),corner(p,q+.5)].reverse(),mx=ring.reduce((t,o)=>t+o[0],0)/8,mz=ring.reduce((t,o)=>t+o[1],0)/8,curl=mix(.003,.011,r()),tip=r()*6.3;
   s.net({nu:8,nv:2,exact:true,closed:true,stuff:CRUST,bind:cling,shade:(_p,_u,v)=>v>.9?.35:.80+.3*v,at:(u,v,out)=>{const [ex,ez]=ring[Math.round(u*8)%8],f=v<.4?0:v<.9?.90:.80,px=mix(mx,ex,f),pz=mix(mz,ez,f);out.set(px,Math.max(.002,height(px,pz)+(v<.4?.004:v<.9?.004+curl*(1+.6*Math.sin(u*6.28+tip)):-.004)),pz);}});
  }
 }
}
/** A place on the body, a little above it. */
export const on=(x:number,z:number,above=0):Vec=>[x,height(x,z)+above,z];
/** A well rope tied round him twice, and its end, cut through with one stroke. */
const NAWA:Stuff={color:'#4c3f27',rough:.9,wet:.3,mottle:.6};
export function rope(s:Sculpt,k:number){
 const make=(points:readonly Vec[],steps:number,bind:Bind)=>s.rope(points,.0105,{around:7,steps:Math.round(steps*k),stuff:NAWA,blend:[SOAKED,p=>.85*smooth(.42,.70,noise(p.x*26,p.y*26,p.z*26+2))],bind,lay:.05});
 for(const [z,tilt,phase] of [[-.150,.05,0],[-.176,-.07,1]] as const){const points:Vec[]=[];for(let i=0;i<=8;i++){const x=mix(-.19,.19,i/8);points.push(on(x,z+tilt*x+.006*Math.sin(i*2+phase),i%8?.007:-.02));}make(points,22,cling);}
 s.bone('rope0','train0',[.075,.05,-.40]);s.bone('rope1','rope0',[.115,.014,-.50]);s.bone('rope2','rope1',[.105,.012,-.58]);
 const tail:Bind=(p,u,v)=>{if(p.z>-.36)return cling(p,u,v);const a=smooth(-.36,-.42,p.z),b=smooth(-.47,-.53,p.z),c=smooth(-.555,-.605,p.z);return [['pelvis',(1-a)*.5],['train1',(1-a)*.5],['rope0',a*(1-b)],['rope1',a*b*(1-c)],['rope2',a*b*c]];};
 make([on(-.03,-.162,.012),on(-.012,-.178,.026),on(.012,-.168,.024),on(.005,-.150,.014)],8,cling);
 make([on(.012,-.160,.018),on(.026,-.20,.016),on(.045,-.27,.011),on(.062,-.34,.011),on(.078,-.40,.011),[.110,.016,-.49],[.118,.012,-.55],[.098,.012,-.63]],34,tail);
 // The strands spring open where the knife went through.
 for(let i=0;i<5;i++){const a=i*1.3;s.strand([[.100,.012,-.622],[.094+.012*Math.cos(a),.013+.007*Math.abs(Math.sin(a)),-.645],[.088+.024*Math.cos(a),.006+.012*Math.abs(Math.sin(a)),-.662-.004*i]],.0038,.0008,{steps:3,flat:.8,stuff:NAWA,bind:'rope2'});}
}

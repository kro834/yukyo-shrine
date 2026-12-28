import * as THREE from 'three';
import {dice,mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound,pit} from '../relief.ts';
import {DORO_DRY,HADA,HOLE,KAMI_NO_KE,SUSU,TSUME} from '../palette.ts';
import {cling,SOAKED,wetness} from './_mire-mound.ts';

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
const table=(rows:readonly (readonly [number,number])[])=>(y:number)=>{let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++;const [a,p]=rows[i],[b,q]=rows[i+1],t=clamp((y-a)/(b-a));return mix(p,q,t);};
/** Middle of the skull. The face is his own, not a mask: it wraps around the bone and ends in mud and hair. */
const SKULL:Vec=[0,.375,.285];
const wide=table([[-.128,.026],[-.112,.043],[-.09,.056],[-.06,.067],[-.03,.076],[0,.082],[.03,.0835],[.06,.081],[.09,.070],[.118,.046]]),deep=table([[-.128,.070],[-.112,.090],[-.09,.098],[-.06,.099],[-.03,.100],[0,.100],[.03,.102],[.06,.099],[.09,.084],[.118,.055]]);
const CLAY:Stuff={color:'#a89e8a',rough:.55,wet:.10,mottle:.25};
/** Everything that stood out has been worn down by water: a third of a nose, no lips, no lids. `m` mirrors the slant of the mouth. */
export function head(s:Sculpt,k:number,m:number){
 const socket=(x:number,y:number)=>Math.max(mound(x,y,.036,.0165,.040,.033,-.10),mound(x,y,-.0345,.0185,.0375,.0345,.12)),
  mouth=(x:number,y:number,more=0)=>pit(x,y,.006*m,-.062,.041+more,.0165+more,-.16*m,.50),
  runs=(x:number,y:number)=>Math.max(line(x,y,[[.040*m,-.066],[.046*m,-.085],[.043*m,-.112],[.045*m,-.13]],.0078),.9*line(x,y,[[.033*m,-.072],[.034*m,-.09],[.031*m,-.12]],.0055)),
  // He lay on his back: what ran out of the eyes ran up, to the hair.
  tears=(x:number,y:number)=>Math.max(line(x,y,[[.040,.026],[.045,.055],[.041,.080],[.046,.115]],.0066),.85*line(x,y,[[.029,.028],[.030,.060],[.026,.098]],.0048),line(x,y,[[-.038,.028],[-.044,.060],[-.050,.105]],.0062),.8*line(x,y,[[-.028,.030],[-.026,.070],[-.030,.110]],.0046)),
  tide=(x:number,y:number)=>Math.max(line(x,y,[[-.085,.044],[-.04,.050],[0,.046],[.05,.049],[.085,.043]],.0042),line(x,y,[[-.085,-.036],[-.045,-.031],[0,-.034],[.04,-.030],[.085,-.035]],.0038));
 const relief=(x:number,y:number)=>-.019*socket(x,y)+.0045*mound(x,y,.004,.049,.085,.024)+.0085*mound(x,y,.0015,-.011,.0175,.035)+.004*mound(x,y,.002,-.024,.017,.016)
  +.0075*(mound(x,y,.050,-.014,.030,.024,.3)+mound(x,y,-.051,-.012,.031,.026,-.3))-.0085*(mound(x,y,.052,-.055,.020,.036,.2)+mound(x,y,-.050,-.052,.023,.038,-.2))
  +.0055*mound(x,y,.004*m,-.060,.058,.040)-.030*mouth(x,y)+.007*mound(x,y,.003,-.100,.028,.018)-.005*(mound(x,y,.078,.035,.022,.036)+mound(x,y,-.078,.035,.022,.036))
  -.0022*(line(x,y,[[.017,-.022],[.032,-.036],[.046,-.052]],.010)+line(x,y,[[-.016,-.022],[-.030,-.034],[-.042,-.050]],.010))+.0012*tide(x,y)+.0016*(noise(x*60+9,y*34,1)-.5);
 const mud=(a:number,y:number)=>{const n=.30*(noise(a*4+7,y*40,2)-.5)+.16*(noise(a*11,y*110,5)-.5);return Math.max(smooth(.74,1.02,Math.abs(a)+n+.9*Math.max(0,y-.03)+1.6*Math.max(0,-.055-y)),smooth(.038,.060,y+.08*n),smooth(-.088,-.106,y+.05*n));};
 const spot=(u:number,v:number)=>{const t=u*2-1,a=2.0*(.62*t+.38*t**3),y=mix(-.128,.118,v+.028*Math.sin(v*Math.PI*2));return [a,y,wide(y)*Math.sign(a)*Math.abs(Math.sin(a))**.92] as const;};
 const cover=(f:(x:number,y:number,a:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>{const [a,y,x]=spot(u,v);return Math.abs(a)<1.5?f(x,y,a):0;};
 const blend:readonly Layer[]=[
  [DORO_DRY,cover((x,y)=>.90*tears(x,y)*smooth(.15,.45,noise(x*150,y*60))+.75*tide(x,y)*smooth(.25,.5,noise(x*40,y*20,4)))],
  // Matt and dead: they do not even answer the lamp he asks for.
  [{...SUSU,color:'#0c0a09',rough:1,cavity:.12},cover((x,y)=>.97*smooth(.06,.55,socket(x,y)))],
  // Silt has stayed wherever the water stood still: towards the edge, beside the nose, under the cheekbones. Not in the
  // sockets: anything laid over them would give them back their shine.
  [DORO_DRY,cover((x,y)=>(1-smooth(.05,.40,socket(x,y)))*clamp(.85*smooth(.043,.088,Math.hypot(x*1.12,y+.012)+.028*(noise(x*30,y*30,8)-.5))+.60*(mound(x,y,.052,-.058,.022,.036)+mound(x,y,-.050,-.056,.024,.038)+mound(x,y,.018,-.026,.012,.016)+mound(x,y,-.015,-.026,.012,.016))+.40*smooth(.48,.75,noise(x*55,y*42,3))))],
  [SOAKED,(p,u,v)=>{const [a,y,x]=spot(u,v);return Math.max(mud(a,y),Math.abs(a)<1.5?runs(x,y):0);}],
  [HOLE,cover((x,y)=>smooth(.30,.70,mouth(x,y,-.001)))]];
 const hollow=(_p:THREE.Vector3,u:number,v:number)=>{const [a,y,x]=spot(u,v);return Math.abs(a)<1.5?1-.96*smooth(.20,.80,socket(x,y)):1;};
 s.net({nu:Math.round(36*k),nv:Math.round(44*k),flip:true,stuff:CLAY,blend,shade:hollow,
  bind:(_p,u,v)=>{const [a,y,x]=spot(u,v),low=smooth(-.050,-.074,y+.16*m*x)*smooth(1.7,1.0,Math.abs(a));return [['head',1-low],['jaw',low]];},
  at:(u,v,out)=>{const [a,y,x]=spot(u,v),c=Math.cos(a),front=smooth(0,.35,c),out0=front?relief(x,y)*front:0,z=c>0?deep(y)*c**.92:.095*c;out.set(SKULL[0]+x+Math.sin(a)*out0*.55,SKULL[1]+y,SKULL[2]+z+out0*(.35+.65*c));}});
}
/** Wet hair as one clumped sheet: over the skull, down the nape and out over the shoulders, where its ends are set in mud. */
export function scalp(s:Sculpt,k:number,seed:number,on:(x:number,z:number,above?:number)=>Vec){
 const [cx,cy,cz]=SKULL,r=dice(seed),hair:Stuff={...KAMI_NO_KE,wet:.20,rough:.64,grain:.45,cavity:.55},wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),PART=.62;
 const clump=(b:number,q:number)=>Math.abs(Math.cos(b*6.5+2.2*noise(Math.cos(b)*2+seed,Math.sin(b)*2,q*1.6)));
 /** `b` is the bearing, 0 over the face; `q` runs from the crown (0) to the hairline (1) and on to the ends (2). */
 const spot=(b:number,q:number,off:number,out:THREE.Vector3)=>{
  const s0=Math.abs(wrap(b)),side=Math.sign(wrap(b))||1,end=mix(mix(.82,1.30,smooth(.35,1.05,s0)),1.75,smooth(1.05,2.6,s0)),t=(s0<PART?q:Math.min(1,q))*end,lift=off+.004;
  // The whorl lies at the back of the crown: when his face is on the floor, the hair runs down towards you.
  const lean=.95*(1-smooth(.15,1,q)),y0=Math.cos(t),z0=Math.cos(b)*Math.sin(t);
  out.set(cx+Math.sin(b)*Math.sin(t)*(.089+lift),cy+(y0*Math.cos(lean)+z0*Math.sin(lean))*(.118+lift),cz-.004+(z0*Math.cos(lean)-y0*Math.sin(lean))*(.103+lift));
  // It lies on his skull and not inside it: the brow is squarer than the egg the hair is combed over.
  const X=out.x-cx,Y=out.y-cy,Z=out.z-cz;if(Y>-.128&&Y<.118){const full=((Math.abs(X)/(wide(Y)+.006))**2.17+(Math.abs(Z)/((Z>0?deep(Y):.095)+.006))**2.17)**(-1/2.17),push=full*(1+lift*6);if(push>1){out.x=cx+X*push;out.z=cz+Z*push;}}
  if(q<=1||s0<PART)return out;
  // Below the hairline it falls beside the jaw and over the nape, then spreads on the shoulders.
  const fall=q-1,x=side*mix(mix(.110,.155,smooth(.9,1.5,s0)),.045,smooth(1.7,3.05,s0))*mix(1,1.25,noise(b*5,seed)),z=mix(.215,.045,smooth(.95,2.7,s0))-.05*noise(b*7+3,seed),y=on(x,z)[1]-.004,h=smooth(0,1,fall);
  const w=Math.sin(Math.PI*fall)*.018*smooth(2.6,1.2,s0);out.set(mix(out.x,x,h**1.3)+side*w,mix(out.y,y,mix(fall,h,.5)),mix(out.z,z,h));return out;};
 const v=new THREE.Vector3(),glue:Bind=(p,_u,w)=>{const far=smooth(.02,.17,Math.hypot(p.x-cx,p.y-cy,p.z-cz)-.105);return w<.5?'head':[['head',1-far],['neck',far*(1-far)*1.6],['chest',far*far]];};
 const N=Math.round(42*k),col=(u:number)=>{const b=u*Math.PI*2;return Math.abs(wrap(b))<PART?mix(1.10,1.50,noise(u*N*.83,seed)):mix(1.55,2,noise(u*N*.83,seed+4));},thick=(b:number,q:number)=>.0080*clump(b,q)*smooth(.10,.55,q);
 // One sheet from the whorl to the ends; the whorl itself is dull and smooth, or all the clumps would run together in one star. Over the face it stops as a fringe; there the columns beside it let go of each other.
 s.net({nu:N,nv:Math.round(15*k),closed:true,stuff:hair,shade:(_p,u,w)=>(.16+.60*mix(.4,clump(u*Math.PI*2,w*2),smooth(.10,.42,w))**1.3)*mix(.06,1,smooth(.03,.34,w)),bind:(p,u,w)=>glue(p,u,w*col(u)>1?1:0),at:(u,w,out)=>{const b=u*Math.PI*2,q=w*col(u);spot(b,q,thick(b,q),out);},
  cut:(u,w)=>Math.abs(Math.abs(wrap(u*Math.PI*2))-PART)<Math.PI/N&&w>.46});
 // What one sees of him when he crawls towards you: strands stuck together, running from the whorl down over the brow.
 for(let i=0;i<7;i++){const b=mix(-1.4,1.4,(i+.5*r()+.25)/7),end=Math.abs(b)<PART?mix(1.05,1.42,r()):1.02,way=.10*(r()-.5),points:Vec[]=[];for(const q of [.12,.40,.70,1])spot(b*mix(.8,1,q)+way*q,q*end,.0055*smooth(.05,.40,q)+.003*Math.sin(Math.PI*q),v),points.push([v.x,v.y,v.z]);
  s.strand(points,mix(.0085,.014,r()),.0014,{steps:6,flat:.30,stuff:hair,bind:'head'});}
 // Ends that cling to the brow and the temples, some of them across the face.
 for(const [b,x,y,w] of [[.42,.050,.020,.0060],[-.22,-.024,.044,.0045],[-.58,-.064,-.012,.0065],[.66,.069,-.030,.0055],[.10,.012,.052,.0040]] as const){
  const points:Vec[]=[];for(const t of [.82,1]){spot(b*mix(1.2,1,t),t,.009,v);points.push([v.x,v.y,v.z]);}
  const at=(X:number,Y:number):Vec=>{const c=Math.sqrt(Math.max(0,1-(X/wide(Y))**2));return [cx+X,cy+Y,cz+deep(Y)*c**.92+.004];};points.push(at(mix(v.x,x,.35)+.004*(r()-.5),mix(.080,y,.45)),at(mix(v.x,x,.8),mix(.080,y,.8)),at(x,y));s.strand(points,w,.0010,{steps:6,flat:.30,stuff:hair,bind:'head'});}
}
/** Loose locks, two on each side: `front` hangs from the temple, the other from before the ear. While he crawls they are the
 * curtain before his cheek, on the ground in front of him and beside him; when the face rises they hang behind each other. */
export function lock(s:Sculpt,d:number,name:string,long:number,front:boolean){
 const [cx,cy,cz]=SKULL,x=cx+d*(front?.080:.087),y=cy+(front?.045:-.040),z=cz+(front?.040:.026),r=dice((front?5:9)+d),wet:Stuff={...KAMI_NO_KE,wet:.35,rough:.46,cavity:.6};
 s.bone(name,'head',[x,y,z]);s.bone(name+'b',name,[x+d*.012,y-long*.48,z+.004]);
 for(let i=0;i<3;i++){const e=i/2,ax=x-(front?d*.030*e*e:0),ay=y+.026*e,az=z-.022+.050*e,end=long*mix(.80,1,r()),mid=.42+.12*r();
  s.strand([[ax-d*.012,ay+(front?.030:.050),az-.016],[ax+d*.004,ay,az+.004],[x+d*(.012-.012*e),y-long*mid,z+.044*(e-.5)],[x+d*.010+.005*(r()-.5),y-end,z+.022*(e-.5)]],mix(.018,.013,r()),.0008,{steps:5,flat:.30,stuff:wet,bind:p=>{const a=smooth(y+.012,y-.035,p.y),b=smooth(y-long*.38,y-long*.58,p.y);return [['head',1-a],[name,a*(1-b)],[name+'b',a*b]];}});}
}
/** The fingers are never out of the mud for long; crawling, they must not be the palest thing in the picture. */
const WASHED:Stuff={...HADA,color:'#60574d'};
const FINGERS=[{x:-.0290,z:.086,out:-.10,long:.090,r:.0090,bone:'a'},{x:-.0098,z:.091,out:-.02,long:.100,r:.0094,bone:'b'},{x:.0095,z:.087,out:.06,long:.094,r:.0089,bone:'b'},{x:.0275,z:.077,out:.17,long:.075,r:.0077,bone:'c'}] as const;
/** A thin man's hand, flat on the floor with the fingers forward. The skin shows where the water has washed it: palm and
 * finger ends; the back is mud. `fine` is the hand he holds out to you. Bones: `<hand>a b c t` at the knuckles and the thumb, `…2` in the middle of the fingers. */
export function palm(s:Sculpt,k:number,name:string,d:number,at:Vec,fine:boolean){
 const P=(x:number,y:number,z:number):Vec=>[at[0]+d*x,at[1]+y-.036,at[2]+z],q=k<1?.80:1,n=(x:number)=>Math.max(3,Math.round(x*q));
 s.bone(name+'t',name,P(-.030,.026,.028));s.bone(name+'t2',name+'t',P(-.052,.020,.062));
 for(const [b,i] of [['a',0],['b',1],['c',3]] as const){const f=FINGERS[i],x=b==='b'?0:f.x;s.bone(name+b,name,P(x,.026,f.z));s.bone(name+b+'2',name+b,P(x+Math.sin(f.out)*f.long*.46,.032,f.z+f.long*.46));}
 const dirt=(p:THREE.Vector3,f=1)=>noise(p.x*70*f+3,p.y*70*f,p.z*70*f);
 // The three great lines of a palm; mud has stayed in them.
 const crease=(x:number,v:number)=>Math.max(line(x*10,v,[[-.40,.84],[-.10,.74],[.22,.72],[.40,.78]],.075),line(x*10,v,[[-.40,.70],[-.05,.60],[.30,.44]],.075),line(x*10,v,[[-.38,.72],[-.12,.50],[-.08,.22]],.075));
 // Palm and wrist: tendons and knuckles on the back, two cushions and a hollow below.
 s.net({nu:n(fine?22:14),nv:n(fine?14:8),closed:true,flip:d<0,ends:[false,true],stuff:HADA,bind:(_p,u,v)=>{const t=smooth(.86,1,v),x=Math.sin(u*Math.PI*2);return [[name,1-t],[name+(x<-.35?'a':x>.45?'c':'b'),t]];},
  blend:[[SOAKED,(p,u,v)=>{const top=Math.cos(u*Math.PI*2);return clamp(smooth(-.35,.15,top+.5*(dirt(p)-.5))+smooth(.30,.05,v+.2*(dirt(p)-.5)));}],[{...SOAKED,rough:.8,wet:.1},(p,u,v)=>Math.cos(u*Math.PI*2)>-.1?0:clamp(.8*crease(Math.sin(u*Math.PI*2)*.04,v)+.5*smooth(.55,.8,dirt(p,.6)))]],
  at:(u,v,out)=>{const a=u*Math.PI*2,si=Math.sin(a),co=Math.cos(a),W=mix(mix(.025,.036,smooth(0,.45,v)),.0405,smooth(.4,.9,v)),x=W*Math.sign(si)*Math.abs(si)**.82,skew=.012*smooth(.5,1,v)*(-x/.04);
   const top=mix(.054,.039,smooth(0,.8,v))+.0028*Math.max(0,Math.cos(x*Math.PI*2/.0192))*smooth(.25,.7,v)+.0035*smooth(.80,.95,v)*Math.max(0,Math.cos((x+.0005)*Math.PI*2/.0192)),
    under=mix(.018,.002,smooth(0,.25,v))+.012*mound(x,v,.006,.58,.026,.34)+.004*smooth(.8,1,v)+.0022*crease(x,v),mid=mix(.036,.024,smooth(0,.6,v)),y=co>0?mid+(top-mid)*co**.75:mid-(mid-under)*(-co)**.75;
   // Between the roots of the fingers the skin is a web, not an edge.
   const web=smooth(.86,1,v),valley=.5-.5*Math.cos((x+.0005)*Math.PI*2/.0192);out.set(...P(x*(1-.05*web),mix(y,.024,.62*web*web),mix(-.022,.092,v)+skew-.007*web*valley));}});
 for(const [i,f] of FINGERS.entries()){
  const bend=(t:number)=>table([[0,.024],[.46,.0335],[.76,.0205],[1,.0085]])(t),thick=table([[0,1.0],[.16,1.16],[.32,.96],[.46,1.08],[.60,.86],[.76,.98],[.90,.88],[1,.45]]);
  s.net({nu:n(fine?8:6),nv:n(fine?11:8),closed:true,flip:d<0,ends:[false,true],stuff:WASHED,bind:(_p,_u,v)=>{const t=smooth(.36,.52,v),g=smooth(0,.08,v);return [[name,(1-g)*.6],[name+f.bone,(1-t)*(.4+.6*g)],[name+f.bone+'2',t]];},
   blend:[[SOAKED,(p,u,v)=>{const top=Math.cos(u*Math.PI*2);return Math.max(smooth(-.3,.45,top+.9*(dirt(p)-.5))*smooth(.86,.40,v+.42*(dirt(p,.8)-.5)),.75*line(v,0,[[.44,-1],[.44,1]],.03)*smooth(.2,-.2,top),.75*line(v,0,[[.76,-1],[.76,1]],.025)*smooth(.2,-.2,top),.8*smooth(.95,1,v),.55*smooth(.45,.8,dirt(p,1.3)));}]],
   at:(u,v,out)=>{const t=v*.985,a=u*Math.PI*2,R=f.r*thick(t),x0=f.x+Math.sin(f.out)*f.long*t,z0=f.z-.020+Math.cos(f.out)*(f.long+.020)*t,co=Math.cos(a),wr=.0009*Math.max(0,co)*Math.cos((t-.44)*90)*smooth(.10,0,Math.abs(t-.44));
    out.set(...P(x0+Math.sin(a)*R*.96,Math.max(.0008,bend(t)+co*R*(co>0?.94:1)+wr),z0+co*.10*R));}});
  // Long nails, broken unevenly, with a line of mud under them.
  const x1=f.x+Math.sin(f.out)*f.long*.97,z1=f.z+f.long*.97,w=f.r*.70,grow=.008+.007*noise(i*3.3,d+2);
  s.net({nu:4,nv:2,exact:true,stuff:TSUME,bind:name+f.bone+'2',flip:d<0,at:(u,v,out)=>{const x=(u*2-1)*w*(1-.25*v*v),z=mix(-.013,grow*(1-.35*Math.abs(u-.4)),v);out.set(...P(x1+x,.0145-.006*smooth(-.014,.012,z)-(u*2-1)**2*.0028+.0008,z1+z));}});
 }
 s.net({nu:n(fine?8:6),nv:n(fine?8:6),closed:true,flip:d<0,ends:[false,true],stuff:WASHED,bind:(_p,_u,v)=>{const a=smooth(.18,.40,v),b=smooth(.55,.72,v);return [[name,1-a],[name+'t',a*(1-b)],[name+'t2',a*b]];},
  blend:[[SOAKED,(p,u,v)=>smooth(-.2,.35,Math.cos(u*Math.PI*2)+.6*(dirt(p)-.5))*smooth(.66,.50,v)]],
  at:(u,v,out)=>{const a=u*Math.PI*2,R=table([[0,.0155],[.35,.0145],[.62,.0112],[.82,.0105],[1,.0050]])(v),x=table([[0,-.010],[.3,-.031],[.65,-.053],[1,-.066]])(v),z=table([[0,.002],[.3,.030],[.65,.062],[1,.092]])(v),y=table([[0,.026],[.3,.025],[.65,.020],[1,.009]])(v);out.set(...P(x+Math.sin(a)*R*.9,Math.max(.001,y+Math.cos(a)*R),z+Math.sin(a)*R*.45));}});
 s.net({nu:4,nv:2,exact:true,stuff:TSUME,bind:name+'t2',flip:d<0,at:(u,v,out)=>{const x=(u*2-1)*.0078,z=mix(-.014,.010,v);out.set(...P(-.0655+x*.9-z*-.35,.0165-.004*v-(u*2-1)**2*.003,.090+z+x*.4));}});
}
/** An arm wasted to bone and sinew under its coat of mud, and the sheet of mud that hangs from it down to the floor. */
export function arm(s:Sculpt,k:number,K:string,d:number){
 const path:[Vec,number][]=[[[.075,.285,.050],.030],[[.145,.306,.082],.054],[[.21,.314,.098],.061],[[.29,.292,.096],.050],[[.38,.256,.084],.042],[[.452,.222,.074],.045],[[.437,.186,.092],.043],[[.375,.140,.122],.040],[[.275,.082,.163],.030],[[.19,.040,.196],.0225]];
 const along=[0];for(let i=1;i<path.length;i++)along.push(along[i-1]+Math.hypot(...path[i][0].map((x,j)=>x-path[i-1][0][j]) as [number,number,number]));const stop=(i:number)=>along[i]/along.at(-1)!,elbow=stop(5),shoulder=stop(2);
 const weights=(v:number):[string,number][]=>{const a=smooth(shoulder-.10,shoulder+.10,v),b=smooth(elbow-.045,elbow+.045,v);return [['chest',1-a],['arm'+K,a*(1-b)],['fore'+K,a*b]];};
 s.loft(path.map(([[x,y,z],r])=>({at:[d*x,y,z] as Vec,rx:r,rz:r})),{around:Math.round(10*k),steps:Math.round(16*k),stuff:SOAKED,blend:wetness,bind:(_p,_u,v)=>weights(v),ends:[false,false],
  push:(p,u,v)=>{const a=u*Math.PI*2,g=.012*(noise(p.x*24,p.y*24,p.z*24)-.5)+.007*(noise(p.x*58,p.y*58,p.z*58)-.5)+.0045*Math.max(0,Math.sin(a*3+d+v*2.5))*smooth(elbow,elbow+.15,v)*smooth(1,.8,v)+.010*bump(v-elbow,.035)*Math.max(0,Math.cos(a));p.x+=Math.sin(a)*g*d;p.y+=Math.cos(a)*g;}});
 // The web between arm and flank. It closes the space under the elbow while he crawls and hangs in rags when the arm goes up.
 const rim=path.slice(2,8).map(([p])=>new THREE.Vector3(d*p[0],p[1],p[2])),curve=new THREE.CatmullRomCurve3(rim,false,'centripetal'),q=new THREE.Vector3(),from=stop(2),to=stop(7),wing='wing'+K;
 s.bone(wing,'arm'+K,[d*.43,.200,.080]);
 const rag=(u:number)=>1-.40*Math.abs(Math.sin(u*7.5+d+1.8*noise(u*4,d+3)))**1.8-.12*noise(u*23,d+5);
 s.net({nu:Math.round(14*k),nv:Math.round(5*k),stuff:SOAKED,blend:wetness,at:(u,v,out)=>{curve.getPointAt(u*.82,q);const y=mix(q.y-.010,mix(q.y,.005,rag(u)),v);out.set(q.x+d*(.012*v+.010*Math.sin(u*21+v*2)*v),y,q.z+.013*Math.sin(u*19+1)*v-.02*v);},
  bind:(p,u,v)=>{const t=smooth(.02,.45,v),far=smooth(.30,.38,Math.abs(p.x)),out=weights(mix(from,to,u*.82)).map(([n,x])=>[n,x*(1-t)] as [string,number]);if(far<1)for(const [n,x] of cling(p))out.push([n,x*t*(1-far)]);out.push([wing,t*far]);return out;}});
}
const bump=(x:number,r:number)=>Math.exp(-((x/r)**2));

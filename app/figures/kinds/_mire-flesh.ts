import * as THREE from 'three';
import {dice,mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {DORO_DRY,HADA,HOLE,KAMI_NO_KE,SUSU,TSUME} from '../palette.ts';
import {blotch,cling,SOAKED,wetness} from './_mire-mound.ts';

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x;
const table=(rows:readonly (readonly [number,number])[])=>(y:number)=>{let i=0;while(i<rows.length-2&&y>rows[i+1][0])i++;const [a,p]=rows[i],[b,q]=rows[i+1],t=clamp((y-a)/(b-a));return mix(p,q,t);};
/** Middle of the skull. The face is his own, not a mask: it wraps around the bone and ends in mud and hair. */
const SKULL:Vec=[0,.375,.285];
const wide=table([[-.128,.026],[-.112,.043],[-.09,.056],[-.06,.067],[-.03,.076],[0,.082],[.03,.0835],[.06,.081],[.09,.070],[.118,.046]]),deep=table([[-.128,.070],[-.112,.090],[-.09,.098],[-.06,.099],[-.03,.100],[0,.100],[.03,.102],[.06,.099],[.09,.084],[.118,.055]]),rear=table([[-.128,.070],[-.06,.090],[.02,.096],[.06,.088],[.09,.070],[.118,.040]]);
const CLAY:Stuff={color:'#a89e8a',rough:.55,wet:.10,mottle:.25,grain:.56};
/** A hollow with a hard upper and a soft lower rim: 1 in the middle, 0 outside. `out` is the side towards the temple, where it droops. */
const hollow=(x:number,y:number,cx:number,cy:number,rx:number,up:number,down:number,out:number,droop:number)=>{const X=(x-cx)*out,Y=y-cy+droop*X;return 1-Math.hypot(X/(X>0?rx*1.14:rx*.92),Y/(Y>0?up:down));};
/** How dark something looks grows with the logarithm of the light it swallows. Falling off that way a hollow has no drawn edge. */
const sink=(depth:number,most:number)=>Math.exp(-most*depth);
/** Everything that stood out has been worn down by water: a third of a nose, no lips, no lids. `m` mirrors the slant of the mouth. */
export function head(s:Sculpt,k:number,m:number){
 const eye=(x:number,y:number)=>Math.max(hollow(x,y,.0355,.0145,.0300,.0215,.0290,1,.20),hollow(x,y,-.0340,.0175,.0290,.0230,.0260,-1,.09)),socket=(x:number,y:number)=>smooth(-.06,.78,eye(x,y)),
  // The jaw hangs aside: one corner is drawn down, the upper edge still knows it was a lip, the lower one has let go.
  gape=(x:number,y:number)=>{const c=Math.cos(.17),n=Math.sin(.17)*m,X=(x-.006*m)*c-(y+.0610)*n,Y=(x-.006*m)*n+(y+.0610)*c+.0022*bump(X,.009),low=X*m;return 1-(Math.abs(X/(low>0?.041:.037))**1.7+Math.abs(Y/(Y>0?.0125-.05*Math.max(0,low):.0165+.13*Math.max(0,low+.01)))**1.8)**(1/1.75);},
  mouth=(x:number,y:number)=>smooth(-.28,.55,gape(x,y)),
  // He has swallowed it for as long as he lay there; it still comes up over the low corner.
  spill=(x:number,y:number)=>smooth(.18,.60,mound(x,y,.034*m,-.092,.016,.030,.25*m)+.35*(noise(x*70,y*50,2)-.5))*(1-smooth(.05,.35,gape(x,y))),
  runs=(x:number,y:number)=>Math.max(line(x,y,[[.040*m,-.072],[.046*m,-.088],[.043*m,-.112],[.045*m,-.13]],.0085),.9*line(x,y,[[.031*m,-.082],[.033*m,-.095],[.030*m,-.12]],.0060),.7*line(x,y,[[-.022*m,-.078],[-.025*m,-.10],[-.022*m,-.118]],.0045)),
  // He lay on his back: what ran out of the eyes ran up, to the hair.
  tears=(x:number,y:number)=>Math.max(line(x,y,[[.040,.026],[.045,.055],[.041,.080],[.046,.115]],.0066),.85*line(x,y,[[.029,.028],[.030,.060],[.026,.098]],.0048),line(x,y,[[-.038,.028],[-.044,.060],[-.050,.105]],.0062),.8*line(x,y,[[-.028,.030],[-.026,.070],[-.030,.110]],.0046)),
  tide=(x:number,y:number)=>Math.max(line(x,y,[[-.085,.044],[-.04,.050],[0,.046],[.05,.049],[.085,.043]],.0042),line(x,y,[[-.085,-.036],[-.045,-.031],[0,-.034],[.04,-.030],[.085,-.035]],.0038)),
  // Skin that has been under water for years lies in folds below the eyes and beside the mouth.
  folds=(x:number,y:number)=>Math.max(line(x,y,[[.010,-.012],[.030,-.0185],[.052,-.0135],[.066,-.002]],.0050),.8*line(x,y,[[-.012,-.008],[-.030,-.0145],[-.050,-.0110],[-.062,.002]],.0045),.6*line(x,y,[[.020,-.021],[.042,-.0265],[.060,-.018]],.0040),line(x,y,[[.015,-.020],[.030,-.034],[.045*m>0?.050:.046,-.054],[.049,-.080]],.0058),line(x,y,[[-.014,-.020],[-.028,-.032],[-.044,-.050],[-.046,-.076]],.0058)),
  // Mud that has dried on, thick on the cheek he turned away from the light.
  cake=(x:number,y:number)=>.92*smooth(.50,.60,.62*noise(x*46+5*m,y*34,9)+.38*noise(x*120,y*100,9)+.20*mound(x,y,-.060*m,-.030,.040,.055)+.10*mound(x,y,.040*m,.075,.04,.05)-.34*mound(x,y,.004,-.002,.066,.052))*(1-smooth(.02,.3,socket(x,y)))*(1-smooth(-.3,.1,gape(x,y))),
  nostril=(x:number,y:number)=>Math.max(mound(x,y,.0068,-.0315,.0052,.0044,.4),.6*mound(x,y,-.0072,-.0300,.0046,.0036,-.4));
 const relief=(x:number,y:number)=>-.0195*socket(x,y)+.0062*(mound(x,y,.036,.041,.036,.014,-.16)+mound(x,y,-.034,.043,.034,.014,.10))+.0085*mound(x,y,.0015,-.011,.0165,.036)+.0050*mound(x,y,.002,-.025,.0165,.013)-.004*nostril(x,y)
  +.0085*(mound(x,y,.052,-.015,.028,.021,.35)+mound(x,y,-.051,-.012,.029,.022,-.35))-.0125*(mound(x,y,.053,-.052,.021,.036,.2)+mound(x,y,-.052,-.049,.023,.038,-.2))
  -.029*mouth(x,y)+.0040*spill(x,y)+.007*mound(x,y,.004*m,-.101,.025,.016)-.0075*(mound(x,y,.078,.035,.022,.036)+mound(x,y,-.078,.035,.022,.036))
  -.0026*folds(x,y)+.0012*tide(x,y)+.0024*cake(x,y)+.0026*(noise(x*95+9,y*70,1)-.5)+.0016*(noise(x*34+9,y*150,4)-.5)*smooth(.02,.04,y);
 const mud=(a:number,y:number)=>{const n=.30*(noise(a*4+7,y*40,2)-.5)+.16*(noise(a*11,y*110,5)-.5);return Math.max(smooth(.74,1.02,Math.abs(a)+n+.9*Math.max(0,y-.03)+1.6*Math.max(0,-.055-y)),smooth(.040,.064,y+.08*n),smooth(-.088,-.106,y+.05*n));};
 const spot=(u:number,v:number)=>{const t=u*2-1,a=2.0*(.62*t+.38*t**3),y=mix(-.128,.118,v+.028*Math.sin(v*Math.PI*2));return [a,y,wide(y)*Math.sign(a)*Math.abs(Math.sin(a))**.92] as const;};
 const cover=(f:(x:number,y:number,a:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>{const [a,y,x]=spot(u,v);return Math.abs(a)<1.5?f(x,y,a):0;};
 const blend:readonly Layer[]=[
  [DORO_DRY,cover((x,y)=>.90*tears(x,y)*smooth(.15,.45,noise(x*150,y*60))+.80*tide(x,y)*smooth(.25,.5,noise(x*40,y*20,4)))],
  // Between the two tide lines he is washed; under the lower one he lay in the water, over the upper one it only rose at times.
  // Silt has stayed wherever it stood still: towards the edge, beside the nose, in the folds and under the cheekbones.
  [DORO_DRY,cover((x,y)=>{const n=.012*(noise(x*50,y*30,6)-.5);return clamp((.50*smooth(-.028,-.038,y+n)+.34*smooth(.041,.052,y+n))*mix(.45,1.3,noise(x*48,y*36,3))+.70*smooth(.060,.092,Math.hypot(x*1.12,y+.008)+.028*(noise(x*30,y*30,8)-.5))+.55*(mound(x,y,.052,-.058,.022,.036)+mound(x,y,-.050,-.056,.024,.038))+.75*folds(x,y)+.26*smooth(.50,.70,noise(x*70,y*52,3)));})],
  // Matt and dead: they do not even answer the lamp he asks for.
  [{...SUSU,color:'#120f0d',rough:1,cavity:.12},cover((x,y)=>Math.max(.98*smooth(.10,.62,socket(x,y)),.8*nostril(x,y)))],
  [SOAKED,(p,u,v)=>{const [a,y,x]=spot(u,v);return Math.max(mud(a,y),Math.abs(a)<1.5?Math.max(runs(x,y),spill(x,y),cake(x,y)):0);}],
  [HOLE,cover((x,y)=>smooth(.50,.92,mouth(x,y)))]];
 const dark=(_p:THREE.Vector3,u:number,v:number)=>{const [a,y,x]=spot(u,v);return Math.abs(a)<1.5?sink(socket(x,y),4.2)*sink(mouth(x,y),3.6)*(1-.28*folds(x,y)):1;};
 s.net({nu:Math.round(33*k),nv:Math.round(42*k),flip:true,stuff:CLAY,blend,shade:dark,
  bind:(_p,u,v)=>{const [a,y,x]=spot(u,v),low=smooth(-.050,-.074,y+.16*m*x)*smooth(1.7,1.0,Math.abs(a));return [['head',1-low],['jaw',low]];},
  at:(u,v,out)=>{const [a,y,x]=spot(u,v),c=Math.cos(a),front=smooth(0,.35,c),out0=front?relief(x,y)*front:0,z=c>0?deep(y)*c**.92:rear(y)*c;out.set(SKULL[0]+x+Math.sin(a)*out0*.55,SKULL[1]+y,SKULL[2]+z+out0*(.35+.65*c));}});
}
const HAIR:Stuff={...KAMI_NO_KE,wet:.20,rough:.64,grain:.45,cavity:.62};
/** One clump of wet hair along `path`: flat underneath, a ridge on top, narrow where it leaves the parting, torn thin at its end.
 * It lies on whatever is under it, because its width always stands across the direction away from the skull. */
function clump(s:Sculpt,path:readonly THREE.Vector3[],w:number,bind:Bind,steps:number,stuff=HAIR){
 const c=new THREE.CatmullRomCurve3([...path],false,'centripetal'),n=Math.max(3,Math.round(steps*(s.detail<.9?.75:1))),T=new THREE.Vector3(),N=new THREE.Vector3(),S=new THREE.Vector3();
 s.net({nu:3,nv:n,exact:true,closed:true,stuff,bind,shade:(_p,u,v)=>mix(.7,1,smooth(0,.2,v))*(Math.round(u*3)%3===1?1.1:.75),at:(u,v,out)=>{
  c.getPointAt(v,out);c.getTangentAt(v,T);N.set(out.x-SKULL[0],(out.y-SKULL[1])*(out.y<SKULL[1]?.15:.8),out.z-SKULL[2]).addScaledVector(T,-N.dot(T)).normalize();S.crossVectors(T,N);
  const r=w*mix(.75,1,smooth(0,.14,v))*mix(1,.10,smooth(.30,1,v)),i=Math.round(u*3)%3;out.addScaledVector(S,[-1,.12,1][i]*r).addScaledVector(N,[-.05,.30,-.05][i]*r);}});
}
/** Wet hair, parted where somebody once combed it: a dark sheet over the skull that lets no light through, and on it the clumps
 * that run from the parting past the temples and the nape out over the shoulders, where their ends are set in mud. */
export function scalp(s:Sculpt,k:number,seed:number,on:(x:number,z:number,above?:number)=>Vec){
 const [cx,cy,cz]=SKULL,r=dice(seed),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a)),PART=.62;
 // It lies on his skull and not inside it: the brow is squarer than the egg the hair is combed over.
 const lay=(out:THREE.Vector3,lift:number)=>{out.set(cx+out.x*(.089+lift),cy+out.y*(.118+lift),cz-.004+out.z*(.103+lift));const X=out.x-cx,Y=out.y-cy,Z=out.z-cz;
  if(Y>-.128&&Y<.118){const full=((Math.abs(X)/(wide(Y)+.006))**2.17+(Math.abs(Z)/((Z>0?deep(Y):rear(Y))+.006))**2.17)**(-1/2.17),push=full*(1+lift*6);if(push>1){out.x=cx+X*push;out.z=cz+Z*push;}}return out;};
 const edge=(b:number)=>{const s0=Math.abs(wrap(b));return mix(mix(.80,1.30,smooth(.35,1.05,s0)),1.75,smooth(1.05,2.6,s0));};
 /** `b` is the bearing, 0 over the face; `q` runs from the crown (0) to the hairline (1) and on to the ends (2). */
 const spot=(b:number,q:number,off:number,out:THREE.Vector3)=>{
  const s0=Math.abs(wrap(b)),side=Math.sign(wrap(b))||1,t=Math.min(1,q)*edge(b),lean=.95*(1-smooth(.15,1,q)),y0=Math.cos(t),z0=Math.cos(b)*Math.sin(t);
  lay(out.set(Math.sin(b)*Math.sin(t),y0*Math.cos(lean)+z0*Math.sin(lean),z0*Math.cos(lean)-y0*Math.sin(lean)),off+.003);if(q<=1)return out;
  // Below the hairline it falls beside the jaw and over the nape, then spreads on the shoulders.
  const fall=q-1,x=side*mix(mix(.100,.150,smooth(.9,1.5,s0)),.030,smooth(1.7,3.05,s0))*mix(1,1.25,noise(b*5,seed)),z=mix(.215,.055,smooth(.95,2.7,s0))-.05*noise(b*7+3,seed),y=on(x,z)[1]+off,h=smooth(0,1,fall);
  const w=Math.sin(Math.PI*fall)*.014*smooth(2.6,1.2,s0);out.set(mix(out.x,x,h**1.3)+side*w,mix(out.y,y,mix(fall,h,.5)),mix(out.z,z,h));return out;};
 const v=new THREE.Vector3(),glue:Bind=p=>{const far=smooth(.02,.17,Math.hypot(p.x-cx,p.y-cy,p.z-cz)-.105);return far<.001?'head':[['head',1-far],['neck',far*(1-far)*1.6],['chest',far*far]];};
 const N=Math.round(30*k),end=(b:number)=>Math.abs(wrap(b))<PART?1:mix(1.02,1.14,noise(b*4,seed+4)),under:Stuff={...HAIR,rough:.9,wet:0,cavity:.22};
 s.net({nu:N,nv:Math.round(11*k),closed:true,stuff:under,shade:(_p,u,w)=>mix(.35,.8,noise(u*N*.7,w*2)),bind:(p,u,w)=>w*end(u*Math.PI*2)>1?glue(p,u,w):'head',at:(u,w,out)=>{const b=u*Math.PI*2;spot(b,w*end(b),.002*noise(b*6,w*3)-.004,out);},
  cut:(u,w)=>Math.abs(Math.abs(wrap(u*Math.PI*2))-PART)<Math.PI/N&&w>.52});
 // The parting: elevation 0 is the top of the skull, positive towards the brow. Clumps leave it on both sides, front ones first,
 // and further down two or three of them have stuck together to one tuft.
 const seam=(e:number)=>.05*Math.sin(e*4+seed)+.03,count=s.many(30),a=new THREE.Vector3(),b2=new THREE.Vector3();
 for(let i=0;i<count;i++){
  const d=i%2?1:-1,g=(i>>1)/(count/2-1),e=mix(.70,-1.15,g)+.10*(r()-.5),b=d*(mix(.74,3.0,g**.72)+.16*(r()-.5)),t=edge(b),lift=.0065+.0035*r(),stop=mix(1.72,2,r()),path:THREE.Vector3[]=[];
  a.set(seam(e)-d*.025,Math.cos(e),Math.sin(e));b2.set(Math.sin(b)*Math.sin(t),Math.cos(t),Math.cos(b)*Math.sin(t));
  for(const q of [0,.22,.45,.70,.92])path.push(lay(new THREE.Vector3().copy(a).lerp(b2,q**.85).normalize(),lift+.003*Math.sin(Math.PI*q)));
  for(const q of [1.2,1.5,1.8,2])if(q<=stop+.15)path.push(spot(mix(b,Math.round(b*2.6)/2.6,smooth(1,1.8,q))+.05*(r()-.5),Math.min(q,stop),lift,new THREE.Vector3()));
  clump(s,path,mix(.0088,.0155,r()),glue,6);}
 // From the parting forward it lies side by side over the front of the skull, a wet curtain whose ends stick to the brow at unequal heights.
 for(let i=0,m=s.many(12);i<m;i++){const g=(i+.5)/m*2-1,b=.78*g+.05*(r()-.5),t=mix(.92,1.20,r())+.12*g*g,path:THREE.Vector3[]=[];a.set(.60*g,1,-.30-.25*r());b2.set(Math.sin(b)*Math.sin(t),Math.cos(t),Math.cos(b)*Math.sin(t));
  for(const q of [0,.3,.6,.85,1])path.push(lay(new THREE.Vector3().copy(a).normalize().lerp(b2,q).normalize(),.0085+.002*(i%2)));clump(s,path,mix(.0125,.0165,r()),'head',4);}
 // Skin shows along it. It is the one thing one sees of him when he crawls towards you.
 const line0:THREE.Vector3[]=[];for(const e of [.74,.45,.1,-.3,-.7])line0.push(lay(new THREE.Vector3(seam(e),Math.cos(e),Math.sin(e)).normalize(),.0062));clump(s,line0,.0042,'head',6,{...HADA,color:'#4b443b',rough:.8});
 // Ends that cling to the brow and the temples, some of them across the face.
 for(const [b,x,y,w] of [[.50,.060,.006,.0062],[-.30,-.026,.040,.0046],[-.62,-.066,-.020,.0070],[.72,.070,-.040,.0058]] as const){
  const at=(X:number,Y:number)=>{const c=Math.sqrt(Math.max(0,1-(X/wide(Y))**2));return new THREE.Vector3(cx+X,cy+Y,cz+deep(Y)*c**.92+.0078);};spot(b,.86,.006,v);const from=v.clone();spot(b,1,.006,v);const X=v.x-cx;
  clump(s,[from,v.clone(),at(mix(X,x,.45)+.004*(r()-.5),mix(.080,y,.5)),at(x,y)],w,'head',5);}
}
/** Loose locks, two on each side: `front` hangs from the temple, the other from before the ear. While he crawls they are the
 * curtain before his cheek, on the ground in front of him and beside him; when the face rises they hang behind each other. */
export function lock(s:Sculpt,d:number,name:string,long:number,front:boolean){
 const [cx,cy,cz]=SKULL,x=cx+d*(front?.080:.087),y=cy+(front?.045:-.040),z=cz+(front?.040:.026),r=dice((front?5:9)+d);
 s.bone(name,'head',[x,y,z]);s.bone(name+'b',name,[x+d*.012,y-long*.48,z+.004]);
 // A broad flat one, and thinner ones that wind about it: stuck together, not hung side by side.
 for(let i=0;i<3;i++){const e=i-1,end=long*[.78,1,.66][i]*mix(.94,1.04,r()),w=[.0125,.0190,.0100][i],off=e*.017,sway=e*.010*(r()-.3);
  clump(s,[new THREE.Vector3(x-d*.014+(front?-d*.012*Math.abs(e):0),y+(front?.032:.048),z-.014+off*.8),new THREE.Vector3(x+d*.004,y,z+.004+off),new THREE.Vector3(x+d*(.012+.004*e),y-long*.36,z+off*.7+sway),new THREE.Vector3(x+d*.010,y-long*.62,z-off*.25),new THREE.Vector3(x+d*(.011-.004*e),y-end,z+off*.30)],w,
   p=>{const a=smooth(y+.012,y-.035,p.y),b=smooth(y-long*.38,y-long*.58,p.y);return [['head',1-a],[name,a*(1-b)],[name+'b',a*b]];},6);}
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
 s.net({nu:n(fine?20:12),nv:n(fine?12:7),closed:true,flip:d<0,ends:[false,true],stuff:HADA,bind:(_p,u,v)=>{const t=smooth(.86,1,v),x=Math.sin(u*Math.PI*2);return [[name,1-t],[name+(x<-.35?'a':x>.45?'c':'b'),t]];},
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
 const path:[Vec,number][]=[[[.075,.285,.050],.030],[[.145,.306,.082],.049],[[.21,.314,.098],.053],[[.29,.292,.096],.040],[[.38,.256,.084],.034],[[.452,.222,.074],.036],[[.437,.186,.092],.037],[[.375,.140,.122],.035],[[.275,.082,.163],.026],[[.19,.040,.196],.0205]];
 const along=[0];for(let i=1;i<path.length;i++)along.push(along[i-1]+Math.hypot(...path[i][0].map((x,j)=>x-path[i-1][0][j]) as [number,number,number]));const stop=(i:number)=>along[i]/along.at(-1)!,elbow=stop(5),shoulder=stop(2);
 const weights=(v:number):[string,number][]=>{const a=smooth(shoulder-.10,shoulder+.10,v),b=smooth(elbow-.045,elbow+.045,v);return [['chest',1-a],['arm'+K,a*(1-b)],['fore'+K,a*b]];};
 // Nothing is left on it but bone and sinew: a knob where the elbow is, the long edge of the ulna down to the wrist, a trough on either side.
 const bone=new THREE.Vector3(d*.55,-.15,-.55).normalize(),n=new THREE.Vector3(),axis=new THREE.CatmullRomCurve3(path.map(([p])=>new THREE.Vector3(d*p[0],p[1],p[2])),false,'centripetal'),centre=new THREE.Vector3();
 s.loft(path.map(([[x,y,z],r])=>({at:[d*x,y,z] as Vec,rx:r,rz:r})),{around:Math.round(12*k),steps:Math.round(19*k),stuff:SOAKED,blend:wetness,shade:blotch,bind:(_p,_u,v)=>weights(v),ends:[false,false],
  push:(p,_u,v)=>{axis.getPointAt(v,centre);n.copy(p).sub(centre);const R=n.length()||1;n.divideScalar(R);const out=n.dot(bone),fore=smooth(elbow-.02,elbow+.06,v)*smooth(1.02,.90,v),upper=smooth(shoulder,shoulder+.10,v)*smooth(elbow,elbow-.08,v),knob=bump(v-elbow,.030);
   const g=.019*knob*Math.max(0,out)**1.5-.004*knob+fore*(.0120*bump(out-1,.15)-.0105*bump(out-.45,.22)+.0045*Math.cos(out*9))+upper*(.0070*Math.cos(Math.acos(clamp(out,-1,1))*2+.6)-.0060*bump(out-.1,.22))+bump(v-shoulder,.075)*(.013+.007*Math.max(0,n.y))+.010*(noise(p.x*26,p.y*26,p.z*26)-.5)+.007*(noise(p.x*62,p.y*62,p.z*62)-.5);p.addScaledVector(n,g);}});
 // The web between arm and flank. At the armpit it is a short fold that stays with the chest; under the elbow it hangs in strings.
 const rim=path.slice(2,8).map(([p])=>new THREE.Vector3(d*p[0],p[1],p[2])),curve=new THREE.CatmullRomCurve3(rim,false,'centripetal'),q=new THREE.Vector3(),from=stop(2),to=stop(7),wing='wing'+K;
 s.bone(wing,'arm'+K,[d*.43,.200,.080]);
 const rag=(u:number,x:number)=>{const out=smooth(.30,.40,x);return mix(.52-.26*Math.abs(Math.sin(u*7.5+d+1.8*noise(u*4,d+3)))**1.8,.07+.75*noise(u*61+d*3,d+5)**3,out);};
 s.net({nu:Math.round(20*k),nv:Math.round(4*k),stuff:SOAKED,blend:wetness,at:(u,v,out)=>{curve.getPointAt(u*.82,q);const y=mix(q.y-.010,mix(q.y,.005,rag(u,Math.abs(q.x))),v);out.set(q.x+d*(.012*v+.010*Math.sin(u*21+v*2)*v),y,q.z+.013*Math.sin(u*19+1)*v-.02*v);},
  bind:(p,u,v)=>{const t=smooth(.02,.45,v),far=smooth(.30,.38,Math.abs(p.x)),out=weights(mix(from,to,u*.82)).map(([n,x])=>[n,x*(1-t)] as [string,number]);if(far<1)for(const [n,x] of cling(p))out.push([n,x*t*(1-far)]);out.push([wing,t*far]);return out;}});
}
const bump=(x:number,r:number)=>Math.exp(-((x/r)**2));

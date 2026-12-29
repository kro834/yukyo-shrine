import * as THREE from 'three';
import {DORO_DRY,HADA,KAMI_NO_KE,KURO,TSUME,WARA,hem} from '../palette.ts';
import {dice,handOver,mix,noise,pleat,smooth,type Bind,type Sculpt,type Stuff,type Vec,type Weights} from '../sculpt.ts';

/** Joints of the figure standing upright. Everything is described with the sleeve that weeps on its left (A) and the arm that
 * hangs on its right (B); the second of its kind is the same body mirrored. The arms rest held out to the sides, clear of
 * the trunk, so that neither the face nor the breast is baked dark by a curtain that is going to be drawn aside. */
export const JOINTS={hips:[0,.94,0],spine:[0,1.08,0],chest:[0,1.24,0],neck:[0,1.44,0],head:[0,1.56,0],arm:[.135,1.375,0],fore:[.361,1.230,.109],hand:[.604,1.230,.227]} as const satisfies Record<string,Vec>;
/** Middle of the face, on the surface of the mask. */
export const FACE:Vec=[0,1.66,.115];
/** Bearings of the bones that carry the skirt. Two of them lie in front of the knees. */
export const RING=Array.from({length:6},(_,i)=>Math.PI/6+i*Math.PI/3);
/** How far below the forearm the two sleeves reach. */
export const DEEP={A:.88,B:.64} as const;

/** Small parts lose next to nothing on phones, so the six large nets have to give up more than their share. */
export const large=(s:Sculpt,count:number)=>s.detail<1?Math.round(count*.86):count;
const TAU=Math.PI*2,clamp=(x:number)=>x<0?0:x>1?1:x;
/** Smooth columns of numbers over a rising first column. */
const table=(rows:readonly (readonly number[])[])=>{const n=rows[0].length-1,c=new THREE.CubicInterpolant(Float64Array.from(rows,r=>r[0]),Float64Array.from(rows.flatMap(r=>r.slice(1))),n,new Float64Array(n));return (t:number)=>c.evaluate(t) as ArrayLike<number>;};
const crepe=(color:string):Stuff=>({color,rough:.95,weave:1,mottle:.5});

/** Height: middle and half width across, middle and half depth. The body has sagged to its right, the cloth lies to its left. */
const SKIRT=table([[.07,.072,.350,-.108,.325],[.13,.056,.318,-.088,.300],[.20,.036,.288,-.060,.268],[.34,.014,.246,-.040,.230],[.50,0,.215,-.026,.202],[.72,0,.186,-.010,.176],[.90,0,.170,0,.157],[1.02,0,.160,.002,.146]]),
 BODICE=table([[.96,0,.158,.002,.144],[1.06,0,.156,.002,.142],[1.095,0,.162,.002,.146],[1.118,0,.183,.004,.160],[1.20,0,.180,.006,.158],[1.30,0,.170,.002,.143],[1.36,0,.158,-.003,.122],[1.40,0,.134,-.006,.103],[1.43,0,.102,-.008,.088],[1.46,0,.078,-.008,.078]]),
 DEPTH=table([[.07,.070],[.20,.092],[.42,.082],[.66,.052],[.86,.026],[1.02,.010]]);
/** Folds hang from the right shoulder and the knot and run down to the heap on the left, in front as behind. */
const slant=(a:number,fall:number)=>a-fall*Math.cos(a);
const skirtFold=(a:number,y:number)=>{const at=slant(a,.42*(1-Math.min(1,y))),f=pleat(at,0,{depth:1,count:11,seed:5.8,sharp:.8});return DEPTH(y)[0]*f*(.35+1.2*noise(Math.cos(at)*2.1+10.2,Math.sin(at)*2.1+3.6,y*1.3))+.006*Math.sin(at*21+y*9)*smooth(1,.4,y);};
const skirtAt=(a:number,y:number,out:THREE.Vector3,off=0)=>{const [cx,rx,cz,rz]=SKIRT(y) as unknown as number[],d=off-skirtFold(a,y);return out.set(cx+Math.sin(a)*(rx+d),y,cz+Math.cos(a)*(rz+d));};
const ring=(prefix:string,a:number,w:number):[string,number][]=>{const s=((((a-RING[0])%TAU)+TAU)%TAU)/(TAU/6),i=Math.floor(s)%6,t=smooth(0,1,s-Math.floor(s));return [[prefix+i,w*(1-t)],[prefix+(i+1)%6,w*t]];};
/** Hips, knees, hem, floor. The heap stays on the floor whatever the body above it does. */
const skirtBind:Bind=p=>{
 const [cx,,cz]=SKIRT(Math.max(.07,p.y)) as unknown as number[],a=Math.atan2(p.x-cx,p.z-cz),knee=1-smooth(.60,.88,p.y),low=1-smooth(.20,.42,p.y),floor=1-smooth(.055,.17,p.y),back=floor*smooth(-.20,-.34,p.z),tip=smooth(-.36,-.50,p.z);
 return [['hips',1-knee],...ring('knee',a,knee*(1-low)),...ring('hem',a,low*(1-floor)),['pool',floor-back],['trainA',back*(1-tip)],['trainB',back*tip]].filter(x=>(x[1] as number)>.004) as unknown as Weights;
};
const trunkBind:Bind=(()=>{const spine=handOver(['hips','spine','chest','neck'],[1.0,1.17,1.43],.06) as (p:THREE.Vector3,u:number,v:number)=>Weights;return (p:THREE.Vector3,u:number,v:number)=>{const w=.42*smooth(.09,.17,Math.abs(p.x))*smooth(1.24,1.35,p.y);return w?[...spine(p,u,v).map(([n,x])=>[n,x*(1-w)] as const),[p.x>0?'armA':'armB',w]]:spine(p,u,v);};})();

/** What lies on the floor: a robe a hand's breadth too long. Where a fold of the skirt comes down the cloth runs out into a
 * tongue, between two folds it is drawn in, and in five places it has doubled over on itself. */
function heap(a:number,t:number,out:THREE.Vector3,trail:number){
 skirtAt(a,.09,out);const n=(f:number,s:number)=>noise(Math.cos(a)*f+s,Math.sin(a)*f+s*.7),loop=smooth(.44,.58,n(2.1,3.2)),valley=clamp(skirtFold(a,.12)/.075),FLAT=[0,.13,.28,.45,.60,.74,.87,.96,1],LOOP=[0,.24,.52,.72,.64,.46,.62,.90,1],LOW=[.09,.046,.024,.040,.020,.034,.018,.012,.004],HIGH=[.09,.040,.016,.036,.064,.058,.044,.020,.004];
 const q=t*8,i=Math.min(7,Math.floor(q)),f=q-i,s=f*f*(3-2*f),pick=(x:number[])=>mix(x[i],x[i+1],s),far=mix(pick(FLAT),pick(LOOP),loop),high=mix(pick(LOW),pick(HIGH),loop),rag=1.06-.30*n(1.6,5.1)-.17*valley-.08*n(6,2.2);
 // Its outer line: 36 cm to the right, 56 to the left, 58 behind, torn and pulled.
 const x=mix(out.x,.10+Math.sin(a)*.485*rag,far),z=mix(out.z,mix(-.10,-.16,trail)+Math.cos(a)*mix(.35,.445,trail)*rag,far),k=Math.min(1,.570/Math.hypot(x,z));
 out.set(x*k,high+.030*(1-valley)*smooth(0,.2,t)*smooth(.88,.45,t)+.014*(n(5,t*3.5)-.3)*smooth(0,.3,t)*smooth(.95,.7,t),z*k);
}
/** Upper edge of the bodice: crossed low over the breast, pulled off the nape. */
const NECK=(a:number)=>1.462-.200*Math.exp(-((Math.atan2(Math.sin(a),Math.cos(a))/.44)**2))-.022*smooth(2.4,3.0,Math.abs(Math.atan2(Math.sin(a),Math.cos(a))));
const SKIN:Stuff=HADA,INK:Stuff={color:'#1c1815',rough:.88,weave:.9,mottle:.3};

export type Cut={/** 1 lets the robe trail behind. */trail:number;cloth:string;/** Pushed back to the hairline. */bare:boolean};
export function robe(s:Sculpt,o:Cut){
 const CREPE=crepe(o.cloth),soaked=hem(CREPE,{top:.44,rough:.68,wet:.35,tide:.5,seed:4}),v3=new THREE.Vector3();
 // Skirt and heap in one piece of cloth; the seam down the middle of the back is drawn in, not drawn on.
 const split=.60,seam=(a:number,y:number)=>Math.exp(-(((Math.abs(a-Math.PI)-.02)/.05)**2))*smooth(.1,.3,y);
 s.net({nu:large(s,58),nv:large(s,21),closed:true,ends:[false,true],stuff:CREPE,bind:skirtBind,blend:soaked,
  at:(u,v,out)=>{const a=u*TAU;if(v<split){const q=v/split,y=mix(1.0,.09,q**.92);skirtAt(a,y,out,-.007*seam(a,y));}else heap(a,(v-split)/(1-split),out,o.trail);},
  shade:(p,u,v)=>{const a=u*TAU;return v>=split?.86-.25*smooth(.03,.012,p.y):(1-.55*clamp(skirtFold(a,p.y)/.07))*(1-.45*seam(a,p.y));}});
 // The left front lies over the right one: its doubled edge comes down from the sash to the floor.
 const edge:Vec[]=[],over=(y:number)=>-.42+.75*(1-y)**1.4;for(let i=0;i<=7;i++){const y=mix(1.0,.11,i/7);skirtAt(over(y),y,v3,.012);edge.push([v3.x,v3.y,v3.z]);}
 s.strip(edge,.030,{across:[1,.12,.25],thick:.011,steps:13,curl:.05,ragged:.25,stuff:CREPE,bind:skirtBind,blend:soaked,shade:()=>.92});
 // Bodice, bloused over the sash.
 const drag=(a:number,y:number)=>{const at=slant(a,1.7*(1-clamp((y-1.02)/.40)));return .036*pleat(at,0,{depth:1,count:9,seed:6.2,sharp:.8})*smooth(1.07,1.13,y)*smooth(1.46,1.38,y)*(.45+noise(at*1.3,y*4));};
 s.net({nu:large(s,40),nv:large(s,13),closed:true,flip:true,stuff:CREPE,bind:trunkBind,at:(u,v,out)=>{const a=u*TAU,y=mix(.975,NECK(a),v),[cx,rx,cz,rz]=BODICE(y) as unknown as number[],d=-drag(a,y)-.005*seam(a,y);out.set(cx+Math.sin(a)*(rx+d),y-.012*smooth(1.13,1.10,y)*smooth(1.08,1.10,y)*(1+Math.sin(a*5+1)),cz+Math.cos(a)*(rz+d));},
  shade:(p,u)=>(1-.45*seam(u*TAU,p.y))*(1-.5*clamp(drag(u*TAU,p.y)/.032))});
 sash(s,CREPE);collar(s,CREPE);
 for(const side of [1,-1])sleeve(s,side,CREPE);
 hood(s,o.bare);
}
/** Cloth wound round the waist twice and tied behind, limp: one loop, two ends of unequal length. */
function sash(s:Sculpt,CREPE:Stuff){
 const bind=handOver(['hips','spine'],[1.07],.07);
 s.net({nu:28,nv:5,closed:true,flip:true,stuff:CREPE,bind,at:(u,v,out)=>{const a=u*TAU,y=mix(.975,1.098,v)+.008*Math.sin(a+.8),swell=.016*Math.sin(Math.PI*Math.min(1,v*1.02))**.4+.004*Math.cos(v*12)-.006,d=swell+.005*Math.sin(a*3+v*7)+.004*noise(a*9,v*5);out.set(Math.sin(a)*(.160+d),y,.002+Math.cos(a)*(.147+d));},shade:(_p,_u,v)=>.80+.2*Math.abs(Math.sin(v*9))});
 s.ball([.015,1.035,-.180],[.052,.046,.034],{around:10,steps:7,stuff:CREPE,bind,turn:[.2,0,.25],push:p=>{const k=.006*Math.sin(p.x*95+p.y*70);p.z-=k;p.y+=k;}});
 s.strip([[.030,1.042,-.196],[.082,1.040,-.214],[.118,.985,-.209],[.080,.928,-.202],[.02,1.010,-.196]],.066,{across:[.10,.55,-.75],thick:.010,steps:11,curl:.10,stuff:CREPE,bind});
 s.strip([[.01,1.02,-.205],[.045,.94,-.222],[.070,.80,-.232],[.062,.665,-.262],[.075,.545,-.282]],v=>.050+.034*v,{across:[1,.10,.12],thick:.010,steps:9,curl:.14,ragged:.35,stuff:CREPE,bind:skirtBind,shade:(_p,_u,v)=>1-.3*v});
 s.strip([[-.005,1.02,-.205],[-.040,.95,-.218],[-.045,.85,-.222],[-.066,.745,-.236]],v=>.048+.030*v,{across:[1,-.14,-.10],thick:.010,steps:8,curl:-.12,ragged:.35,stuff:CREPE,bind:skirtBind,shade:(_p,_u,v)=>1-.3*v});
}
/** The neckband: left over right in front, pulled away from the nape behind as a woman wears it. */
function collar(s:Sculpt,CREPE:Stuff){
 const row=(points:readonly (readonly [Vec,Vec])[],n:number,shade:number)=>{
  const at=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p[0]))),wide=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p[1]))),c=new THREE.Vector3(),w=new THREE.Vector3(),t=new THREE.Vector3();
  s.net({nu:6,nv:Math.round(n*Math.sqrt(s.detail)),exact:true,closed:true,ends:[true,true],stuff:CREPE,bind:trunkBind,shade:(_p,u)=>shade*(Math.round(u*6)%6>2?.6:1),at:(u,v,out)=>{const k=Math.round(u*6)%6,x=[-.5,0,.5,.5,0,-.5][k];at.getPoint(v,c);wide.getPoint(v,w);at.getTangent(v,t);t.cross(w).normalize();out.copy(c).addScaledVector(w,x).addScaledVector(t,(k>2?-.0055:.0055)+.004*(1-4*x*x)+.0025*Math.sin(v*23+k));}});
 };
 const half=(d:number,z:number):[Vec,Vec][]=>[[[-d*.085,1.090,.130+z],[d*.052,.018,-.014]],[[-d*.028,1.20,.176+z],[d*.052,.020,-.008]],[[d*.034,1.305,.162+z],[d*.050,.022,-.018]],[[d*.077,1.395,.104+z],[d*.042,.020,-.036]],[[d*.090,1.444,.026],[d*.038,-.022,-.012]]];
 // The right side first: it goes in under the left one where they meet, or the two would lie on the breast as a cross. Then in
 // one length from the left breast round the neck.
 row([[[-.008,1.252,.163],[-.036,.016,-.010]],...half(-1,0).slice(2)],9,.82);
 row([...half(1,.011),[[.072,1.446,-.055],[.014,-.044,-.014]],[[0,1.434,-.108],[0,-.048,-.010]],[[-.072,1.446,-.055],[-.014,-.044,-.014]],[[-.085,1.438,.022],[-.036,-.022,-.012]]],27,1);
}
/** One deep sleeve, open at the wrist. It hangs over the forearm as a loop of cloth: over the top, down in front, round the
 * bottom and up behind, so it has two layers, a weight at its lower edge, and an inside. */
function sleeve(s:Sculpt,d:number,CREPE:Stuff){
 const k=d>0?'A':'B',deep=DEEP[k],m=([x,y,z]:Vec)=>new THREE.Vector3(x*d,y,z),S=m(JOINTS.arm),E=m(JOINTS.fore),W=m(JOINTS.hand),out3=new THREE.Vector3(),along=W.clone().sub(E).normalize(),cuff=W.clone().addScaledVector(along,.072),start=S.clone().add(m([-.034,-.008,0])),path=new THREE.CatmullRomCurve3([start,S.clone().lerp(E,.45).add(m([0,.010,0])),E.clone().add(m([0,.004,0])),E.clone().lerp(W,.55),cuff],false,'centripetal');
 const SEAM=.31,ELBOW=.505,WRIST=.885,TOP=.11,lining=.90,seed=d>0?2.3:7.9,side=new THREE.Vector3(),tan=new THREE.Vector3();
 /** Place along the arm, share of the way down, and how far inside the cuff. The lining runs back over the same rows of the
  * net as the cloth it lines, or it would come through between them, and is drawn shut at its end. The rows
  * crowd towards the top, where the cloth breaks over the arm, and towards the cuff, where it is stained. */
 const rows=(t:number)=>t<.2?t*TOP/.2:TOP+(1-TOP)*((t-.2)/.8)**1.55,crowd=(s:number)=>s*(1.5-.5*s),read=(u:number,v:number)=>({q:crowd(v<=lining?v/lining:1-(v-lining)/(1-lining)/4.5),w:rows(u<=.5?u*2:2-u*2),back:u>.5,inner:v>lining?smooth(lining,1,v)*.65+.35:0});
 // Pipes run down from where the cloth hangs: closest together under the hand that has hold of it, and hardly any at the
 // elbow, where the sleeve doubles back on itself and every pipe would be a tooth in its outline.
 const pipe=(q:number,down:number)=>pleat(mix(q,.95,.42*(1-down)**1.6)*4.4+.3,0,{depth:1,count:9,seed,sharp:.75});
 const swing=(q:number,down:number)=>(.010+.032*down)*(1-2*pipe(q,down))*smooth(.02,.32,down)*smooth(.06,.20,q)*mix(.22,1,smooth(ELBOW-.12,ELBOW+.10,q))+.012*Math.sin(17*down-20*(q-.68)**2+seed)*smooth(.02,.12,down)*smooth(.62,.2,down)+.007*Math.sin(q*34+down*9+seed)*smooth(.45,.2,q);
 const at=(u:number,v:number,out:THREE.Vector3)=>{
  const {q,w,back,inner}=read(u,v),open=smooth(SEAM-.02,SEAM+.045,q);path.getPoint(q,out);path.getTangent(q,tan);side.set(tan.z,0,-tan.x).normalize().multiplyScalar(d);
  const low=deep*(1-.05*noise(q*7+seed,2)-.10*smooth(.90,1,q)**2-.10*smooth(SEAM+.14,SEAM,q)),round=mix(mix(.044,.054,smooth(0,.16,q)),.052,smooth(.16,.62,q))*(1-.12*inner),deepArm=1+.55*smooth(.42,.06,q),length=mix(mix(.150,.120,q/SEAM),low,open)-.009*inner;
  let across:number,fall:number;
  if(w<TOP){const a=w/TOP*Math.PI/2;across=Math.sin(a)*round*deepArm;fall=-Math.cos(a)*round;}
  else{const h=(w-TOP)/(1-TOP),bag=(.019+.016*Math.sin(Math.PI*h)+.012*smooth(.7,.93,h))*mix(.55,1,smooth(SEAM+.02,SEAM+.16,q));fall=h*length;across=mix(round*deepArm*Math.sqrt(Math.max(0,1-h*h)),mix(round*deepArm,bag,smooth(0,.24,h))*Math.sqrt(1-smooth(.93,1,h)*.96),open)*(1-inner*mix(.15,.85,smooth(.02,.12,h)));}
  out.addScaledVector(side,swing(q,w<TOP?0:(w-TOP)/(1-TOP))*mix(.6,1,open));out.y-=fall;out.addScaledVector(side,(back?-across:across)*(1-.97*smooth(.97,1,v)));
 };
 // Where the sleeve has been held to the eyes it is soaked through, and three runs of ink have started downwards. It drinks the
 // light: a gleam there, in a visitor's own torch, would be brighter than her face.
 const soak=(u:number,v:number)=>{if(d<0)return 0;const {q,w}=read(u,v),x=(q-.955)*.64,y=(w-TOP)/(1-TOP)*deep-.095,runs=Math.max(...([[-.066,.38,.9],[-.012,.58,1],[-.112,.27,.75]] as const).map(([at,long,k])=>k*Math.exp(-(((x-at-.012*Math.sin(y*19))/.020)**2))*smooth(-.02,.04,y)*smooth(long,long*.35,y)));return clamp(1-smooth(.075,.150,Math.hypot(x+.055,y)+.030*(noise(x*15+2,y*12)-.5))+.92*runs);};
 s.net({nu:large(s,22),nv:large(s,30),closed:true,flip:d<0,ends:[false,false],stuff:CREPE,at,
  blend:[[DORO_DRY,(_p,u,v)=>.55*smooth(.90,.99,read(u,v).w)*noise(v*31,3)],[INK,(_p,u,v)=>.96*soak(u,v)],[KURO,(_p,u,v)=>smooth(.3,.5,read(u,v).inner)]],
  shade:(_p,u,v)=>{const {q,w}=read(u,v),h=clamp((w-TOP)/(1-TOP));return (1-.60*pipe(q,h)*smooth(.05,.35,h))*(1-.30*Math.exp(-(((q-.965)/.009)**2)))*(1-.22*Math.exp(-(((q-SEAM)/.012)**2))*smooth(.25,.05,h));},
  bind:(_p,u,v)=>{
   // Between seam and elbow the cloth lets go of the arm only by degrees, or a bent elbow would push a corner out of it.
   const {q,w}=read(u,v),h=clamp((w-TOP)/(1-TOP)),near=smooth(ELBOW,SEAM,q),bag=smooth(SEAM-.03,SEAM+.05,q)*smooth(.01+.03*near,.13+.17*near,h),wrist=clamp((q-ELBOW)/(WRIST-ELBOW)),link=smooth(.38,.60,h),up=1-smooth(ELBOW-.05,ELBOW+.03,q),
    // What hangs under the upper arm stays with the breast; carried along by a lifted arm it would turn forward through the curtain.
    root=Math.max(1-smooth(.02,.27,q),.5*smooth(0,.45,h)*(1-smooth(SEAM,SEAM+.10,q)));
   return [['chest',(1-bag)*root],['arm'+k,(1-bag)*up*(1-root)],['sling'+k,(1-bag)*(1-up)*(1-wrist)],['hand'+k,(1-bag)*(1-up)*wrist],['elbow'+k,bag*(1-wrist)*(1-link)],['elbow'+k+'b',bag*(1-wrist)*link],['cuff'+k,bag*wrist*(1-link)],['cuff'+k+'b',bag*wrist*link]];}});
 // Three fingers have hold of its edge: out of the dark, round the hem, and the tips press the cloth from outside.
 for(let i=0;i<3;i++){
  const long=[.92,1,.86][i],b=out3.copy(cuff).addScaledVector(along,-.004).add(m([0,.020-.0205*i,0])),step=(a:number,y:number,z:number):Vec=>[b.x+along.x*a*long+along.z*z*long,b.y+y+(i-1)*.10*a,b.z+along.z*a*long-along.x*z*long];
  s.limb([step(-.052,.004,-.004),step(-.004,.004,.004),step(.0135,.002,.022),step(.007,-.003,.046),step(-.010,-.007,.0555),step(-.026,-.010,.0550),step(-.0330,-.011,.0545)],[.0086,.0080,.0092,.0078,.0084,.0076,.0054],{around:6,steps:7,stuff:SKIN,bind:'hand'+k,shade:(_p,_u,v)=>1-.4*smooth(.45,.15,v)});
  // A nail lies on its finger and ends with it; longer than that it would be a claw.
  s.limb([step(-.016,-.0075,.0598),step(-.0300,-.0105,.0590)],[.0046,.0040],{around:4,steps:1,flat:.45,stuff:TSUME,bind:'hand'+k});
 }
 // The back of the hand they grow out of, half seen in the dark of the cuff.
 const palm=out3.copy(cuff).addScaledVector(along,-.088);s.ball([palm.x,palm.y+.002,palm.z],[.013,.036,.050],{around:8,steps:5,turn:[0,Math.atan2(along.x,along.z),0],stuff:SKIN,bind:'hand'+k,shade:()=>.62});
}
/** A square of black cloth folded round the head, its doubled edge standing 58 mm before the mask: from the side there is no face. */
function hood(s:Sculpt,bare:boolean){
 const [,fy,fz]=FACE,front=fz+.058,seamAt=table([[0,1.800,-.030],[.30,1.742,-.112],[.55,1.640,-.134],[.80,1.505,-.098],[1,1.412,-.104]]),rim=new THREE.Vector3(),back=bare?.040:0;
 const edge=(e:number)=>{const q=Math.abs(e),side=Math.sign(e),arch=Math.min(1,q/.55)*Math.PI/2,down=Math.max(0,(q-.55)/.45);
  rim.set(side*(Math.sin(arch)*.0885-.010*smooth(.3,1,down)+.018*smooth(.75,1,down)),fy+.016+Math.cos(arch)*(.087+.005*Math.sin(e*4))-down*.266,front-back*Math.cos(arch)-.018*down-.055*down*down-.006*Math.sin(e*3+1));return rim;};
 s.net({nu:large(s,30),nv:large(s,13),flip:true,stuff:KURO,occlusion:.8,bind:handOver(['chest','neck','head'],[1.445,1.535],.045),
  at:(u,v,out)=>{const e=u*2-1,q=Math.abs(e),r=edge(e);
   // Inside, round the doubled edge, and then back over the skull to the seam.
   if(v<.27){const t=v/.27,inset=1-.13*(1-t)**.7;out.set(r.x*inset,fy+(r.y-fy)*(r.y>fy?inset:1),r.z-.090*(1-t)**1.6-.004*t);return;}
   const t=(v-.27)/.73,a=t*Math.PI/2,[y,z]=seamAt(q) as unknown as number[],c=Math.cos(a),n=Math.sin(a),swell=1+.21*Math.sin(Math.min(1,t*1.5)*Math.PI)*(1-smooth(.62,.95,q)*.7),fold=pleat(e*3.1+.5*t,0,{depth:1,count:7,seed:3.1,sharp:.7})*smooth(.10,.45,t)*smooth(1,.86,t)*(.55+.9*noise(e*3+4,t*2)),wrinkle=.0065*Math.sin(e*31+t*4)*Math.sin(t*Math.PI)*smooth(.25,.7,q)+.004*Math.sin(e*13+t*9)*Math.sin(t*Math.PI);
   out.set(r.x*c**.86*swell+Math.sign(e||1)*wrinkle,mix(r.y,y,n**1.35)+.034*Math.sin(Math.min(1,t*1.35)*Math.PI)*(1-smooth(.1,.75,q)),mix(r.z,z,n));
   // The square is drawn together at the nape: from there folds run forward over the skull.
   out.x*=1-.16*fold;out.y=mix(out.y,fy,.10*fold);out.z=mix(out.z,0,.13*fold);},
  shade:(_p,u,v)=>v<.20?.55:(1-.25*Math.exp(-(((v-.36)/.02)**2)))*(1-.55*pleat((u*2-1)*3.1+.5*(v-.27)/.73,0,{depth:1,count:7,seed:3.1,sharp:.7})*smooth(.35,.6,v))});
 // What fills the hood below the mask is only more cloth.
 s.loft([[1.20,.055,.095],[1.34,.045,.092],[1.43,.008,.070],[1.52,-.006,.057],[1.60,.0,.062]].map(([y,z,rx])=>({at:[0,y,z] as const,rx})),{around:13,steps:5,ends:[true,true],folds:{depth:.20,count:8,seed:4.3,twist:.9},stuff:KURO,bind:handOver(['chest','neck','head'],[1.44,1.54],.04),shade:()=>.6});
}
/** Her own hair, tied once with straw, hangs out below the hood. */
export function tail(s:Sculpt){
 const r=dice(5),bind=handOver(['chest','hairA','hairB'],[1.405,1.17],.05);
 for(let i=0;i<5;i++){const x=(i-2)*.011,j=(r()-.5)*.03,z=-.004*Math.abs(i-2);s.strand([[x*.6,1.47,-.098],[x*.5,1.415,-.150+z],[x*.45,1.345,-.166+z],[x*1.3,1.20,-.178+z],[x*1.5+j,1.07,-.180+z],[x*.9+j*1.6,.955+.05*r()+.020*i,-.178]],.0125,.0022,{steps:7,flat:.62,stuff:KAMI_NO_KE,bind});}
 s.rope([[-.018,1.352,-.160],[-.004,1.356,-.186],[.018,1.350,-.164],[.004,1.344,-.150],[-.018,1.352,-.160]],.0046,{steps:8,around:5,stuff:WARA,bind});
}

import * as THREE from 'three';
import {dice,mix,noise,smooth,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {DORO_DRY,GOFUN,HADA_K,HOLE,KAMI_NO_KE,KOBOKU,SUSU,TSUME} from '../palette.ts';

/** Middle of the head: it hangs upside down behind the shoulder blades, and in the last metre it rolls round this point. */
export const HEAD:Vec=[0,1.40,.19];
const FACE={y:1.40,z:.268,wide:.105,high:.150,curve:.05};
// What is blackest here has to stay black beside a torch: a low `cavity` takes away the grey veil that every matt surface throws back.
const INK:Stuff={color:'#14100f',rough:.50,mottle:.15,cavity:.85},NAIL:Stuff={...TSUME,cavity:.9},THROAT:Stuff={color:'#3c352f',rough:.62,mottle:.6,cavity:.8},SHELL:Stuff={...GOFUN,mottle:.10},LOCKS:Stuff={...KAMI_NO_KE,rough:.58,wet:.12,cavity:.42},RUN:Stuff={color:'#241e19',rough:.80};
type Mark=readonly (readonly [number,number])[];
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
const slit=(a:number)=>.0030+.0088*clamp(1-((a-.047)/.0268)**2),smile=(x:number)=>-.0800-.0092*Math.min(1.15,(x/.0285)**2);
const relief=(x:number,y:number)=>{
 const a=Math.abs(x),t=(.017-y)/.058,wide=.0062+.0090*clamp(t),ridge=clamp(1-(x/wide)**2),nose=ridge*ridge*(3-2*ridge)*(t<=0?.0055*smooth(-.55,0,t):t<=1?.0055+.0185*t**1.25:.024*(1-smooth(1,1.17,t))),edge=slit(a),lips=smile(x);
 return nose+.0065*mound(x,y,0,.078,.100,.062)+.0085*mound(a,y,.052,-.042,.040,.036)+.0105*mound(x,y,0,-.124,.030,.022)
  // The heavy lid lies on the chin side of its eye and ends in an overhang; behind it a crease; the socket falls away towards the brow.
  +.0105*mound(a,y,.047,-.0015,.037,.0165)*(1-smooth(edge-.0035,edge+.0035,y))-.0036*line(a,y,[[.018,-.0085],[.047,-.0130],[.076,-.0045]],.0042,true)-.0075*mound(a,y,.047,.028,.038,.026)
  -.0050*mound(a,y,.098,.035,.034,.055)-.0045*mound(a,y,.040,-.083,.016,.024)
  // The full lip is on the nose's side of the mouth; hanging, it is the lower one of a mouth that smiles a little.
  +.0070*line(x,y,[[-.025,-.0800],[-.010,-.0705],[.010,-.0705],[.025,-.0800]],.0090)*smooth(lips-.001,lips+.004,y)+.0036*line(x,y,[[-.025,-.0945],[0,-.0890],[.025,-.0945]],.0070)-.0025*line(x,y,[[-.026,-.0660],[0,-.0600],[.026,-.0660]],.0060)
  +.0050*mound(a,y,.0115,-.0385,.0085,.0095)-.0040*mound(a,y,.0070,-.0470,.0052,.0040)
  -.0020*line(a,y,[[.017,-.036],[.030,-.055],[.036,-.080]],.0050,true)-.0016*line(a,y,[[.0075,.030],[.0085,.050]],.0034,true);
};
/** How far a point lies below its surroundings. */
const hollow=(x:number,y:number)=>(relief(x+.007,y)+relief(x-.007,y)+relief(x,y+.007)+relief(x,y-.007))/4-relief(x,y);

/** Rows of the net run along the eyes and the mouth, so their edges are cut clean instead of in steps. */
const bow=(x:number,y:number)=>{const c=clamp(1-((Math.abs(x)-.047)/.0290)**2),m=clamp((Math.abs(x)-.002)/.0285)**2;return y+.0088*c*Math.exp(-(((y-.003)/.017)**2))-.0092*Math.min(1.1,m)*Math.exp(-(((y+.080)/.016)**2));};
/** The carved mask, hung by its chin. */
export function mask(s:Sculpt,variant:number){
 const low=s.detail<.7,crack:Mark=variant===1?[[.030,.137],[.041,.090],[.036,.046],[.045,.016],[.041,-.022],[.051,-.062],[.043,-.098]]:[[.013,.126],[.021,.082],[.0165,.046],[.0245,.012],[.0205,-.026],[.0295,-.056],[.0265,-.086],[.035,-.114]];
 const plane=(u:number,v:number)=>{
  let a=COLUMNS(u),b=ROWS(v);const far=Math.max(Math.abs(a),Math.abs(b)),over=clamp((far-.965)/.035),k=1/Math.max(1,far/.965)/.965;a*=k;b*=k;
  const yn=b*Math.sqrt(1-a*a/2),xn=a*Math.sqrt(1-b*b/2),turn=Math.atan2(xn,yn),taper=(1-.33*smooth(.10,-1,yn)-.05*smooth(.4,1,yn))*(1+.030*Math.hypot(xn,yn)*(noise(turn*1.6+4,2.7)-.5)),x=xn*FACE.wide*taper;
  return [x,bow(x,yn*FACE.high),over,Math.hypot(xn,yn)] as const;
 };
 const on=(cover:(x:number,y:number,rim:number,over:number)=>number)=>(_p:THREE.Vector3,u:number,v:number)=>{const [x,y,over,rim]=plane(u,v);return cover(x,y,rim,over);};
 const coat:Layer[]=[
  // Bare wood where the ground has chipped off at the edge, and everything the audience never sees.
  [KOBOKU,on((x,y,rim,over)=>Math.max(over,smooth(.965,.99,rim+.075*(noise(x*95+9,y*95)-.5)),.9*smooth(.30,.16,noise(x*40+31,y*40+7))*smooth(.84,.97,rim)))],
  // Handled for a lifetime: the dirt lies where no thumb ever reached.
  [DORO_DRY,on((x,y,rim)=>clamp(hollow(x,y)*150)*.62+.34*smooth(.80,1.02,rim+.12*(noise(x*30,y*30+4)-.5)))],
  [SUSU,on((x,y)=>.40*mound(Math.abs(x),y,.047,.017,.036,.022)+.34*line(Math.abs(x),y,[[.017,-.036],[.030,-.055],[.036,-.080]],.0050,true)+.42*line(Math.abs(x),y,[[.018,-.0075],[.047,-.0118],[.076,-.0035]],.0042,true)+.30*mound(x,y,0,-.0935,.022,.006))],
  [SUSU,on((x,y)=>variant===2?0:.80*mound(Math.abs(x),y,.046,.071,.031,.0140,x<0?-.10:.06)*smooth(.10,.45,noise(x*160,y*60+5)))],
  // The inked hands have lain here for a long time: the point of the chin is black with it, there are ends of fingers beside the mouth, and a wipe where they part.
  [INK,on((x,y,rim)=>Math.max(.92*smooth(-.125,-.140,y+.012*(noise(x*70+2,y*50)-.5)),.70*smooth(.90,.99,rim+.10*(noise(x*60,y*60+8)-.5))*smooth(.0,-.05,y),...([[.034,-.112,.0075,.011,.40],[-.038,-.104,.0070,.012,.34],[.060,-.088,.0070,.013,.38],[-.064,-.078,.0065,.013,.28]] as const).map(([cx,cy,rx,ry,k])=>k*mound(x,y,cx,cy,rx,ry)),.24*smooth(.074,.098,Math.abs(x))*smooth(.42,.75,noise(x*14+3,y*150))*smooth(.085,.02,Math.abs(y+.03))))],
  [SUSU,on((x,y)=>.75*mound(Math.abs(x),y,.0070,-.0470,.0050,.0036))],
 ];
 const depth=(x:number,y:number,rim:number,over:number)=>FACE.z-FACE.curve*rim*rim+(1-over)*relief(x,y)-over*.020;
 s.net({nu:low?32:35,nv:low?40:43,flip:true,stuff:SHELL,bind:'mask',blend:coat,occlusion:.30,at:(u,v,out)=>{const [x,y,over,rim]=plane(u,v);out.set(-x*(1-.05*over),FACE.y-y*(1-.05*over),depth(x,y,rim,over));}});
 // Eyes, mouth, the ink that has run and the one crack have edges finer than the net: black inlays that follow the carving.
 const inlay=(middle:(v:number)=>readonly [number,number],reach:(v:number)=>readonly [number,number],stuff:Stuff,steps:number,turned=false,thin=0)=>s.net({nu:2,nv:low?Math.ceil(steps*.75):steps,exact:true,flip:!turned,stuff,bind:'mask',occlusion:0,blend:thin?[[SHELL,(p,_u,v)=>thin*smooth(.10,1,v+.45*(noise(p.x*90,p.y*70)-.5))]]:undefined,at:(u,v,out)=>{
  const [mx,my]=middle(v),[dx,dy]=reach(v),x=mx+(u*2-1)*dx,y=my+(u*2-1)*dy,yn=y/FACE.high,xn=x/(FACE.wide*(1-.33*smooth(.10,-1,yn)-.05*smooth(.4,1,yn)));out.set(-x,FACE.y-y,FACE.z-FACE.curve*(xn*xn+yn*yn)+relief(x,y)+(stuff===HOLE&&steps<20?.0019:.0012)+(u===.5?.0005:0));}});
 for(const d of [1,-1])inlay(v=>{const q=-Math.cos(Math.PI*v)*.0268,a=.047+q*d;return [d*a,slit(a)+.0012*q/.0268*d];},v=>[0,.0004+.0064*Math.sin(Math.PI*v)**1.24*(d>0?1:.92)],HOLE,14,true);
 inlay(v=>{const x=-Math.cos(Math.PI*v)*.0285;return [x,smile(x)+.0010*x/.0285];},v=>[0,.0004+.0054*Math.sin(Math.PI*v)**1.24],HOLE,14,true);
 const drawn=(marks:Mark)=>{const path=new THREE.CatmullRomCurve3(marks.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'centripetal'),m=new THREE.Vector3();return (v:number)=>{path.getPoint(v,m);return [m.x+.0007*Math.sin(v*37),m.y] as const;};};
 // Tears run towards the forehead, because the forehead is down.
 inlay(drawn([[.050,.0150],[.0478,.050],[.0503,.085],[.0485,.122],[.0490,.141]]),v=>[.0017*(1-.35*v),0],RUN,14,false,.80);inlay(drawn([[-.0445,.0150],[-.0455,.042],[-.0430,.070],[-.0440,.098]]),v=>[.0014*(1-.4*v),0],RUN,10,false,.88);
 inlay(drawn(crack),v=>[.0002+(variant===1?.0012:.0005)*Math.sin(Math.PI*Math.min(1,.12+v))**.5,0],HOLE,20);
}

/** Half widths, reach to the front and to the back, and half the opening around the face, by height. The two sheets beside the
 * mask stand a little proud of it: from beyond its own cone nobody sees anything white. */
const HAIR:readonly (readonly [y:number,x:number,front:number,back:number,part:number])[]=[[1.550,.076,.060,.040,1.10],[1.505,.107,.142,.072,.98],[1.43,.125,.162,.088,.86],[1.360,.127,.164,.086,.86],[1.305,.123,.136,.082,.86],[1.235,.113,.100,.074,-.02],[1.10,.098,.084,.062,.03],[.95,.090,.070,.052,.03],[.78,.082,.054,.044,.02],[.58,.066,.040,.036,.02]];
const LINE=1.302,ARCH=.058,across=(y:number)=>{let i=0;while(i<HAIR.length-2&&y<HAIR[i+1][0])i++;const a=HAIR[i],b=HAIR[i+1],t=smooth(0,1,clamp((a[0]-y)/(a[0]-b[0])))*.5+clamp((a[0]-y)/(a[0]-b[0]))*.5;const spot=[1,2,3,4].map(k=>mix(a[k],b[k],t));
 // The hairline is an arch: it closes over the brow slowly first, then all at once.
 if(y<LINE+ARCH)spot[3]=y<=LINE?-.02:HAIR[3][4]*Math.sqrt(1-((LINE+ARCH-y)/ARCH)**2);return spot;};
const CHAINS=[['M',0],['L',1],['R',-1]] as const,LINKS=[1.215,.93,.60];
export function hairBones(s:Sculpt){
 // The hanging length keeps to the plumb line on a bone of its own, whichever way up the head is.
 s.bone('crown','head',[0,1.262,.185]);for(const [k,d] of CHAINS){s.bone('hair'+k,'crown',[d*.062,LINKS[0],d?.205:.170]);s.bone('hair'+k+'b','hair'+k,[d*.050,LINKS[1],d?.200:.175]);}
}
export const hairEnds=CHAINS.map(([k,d])=>({bones:['hair'+k,'hair'+k+'b'],tip:[d*.034,LINKS[2],.19] as Vec}));
export function hair(s:Sculpt,cropped:boolean){
 const v=new THREE.Vector3(),CLUMPS=11,top=1.550,low=s.detail<.7,nu=low?27:39,nv=low?13:17,r=dice(11),ends=Array.from({length:CLUMPS},()=>cropped?mix(1.17,1.08,r()):mix(.72,.57,r())),drift=ends.map(()=>r()-.5),START=(low?2:3)/nv,CLOSE=START+(low?2:3)/nv;
 // Three rows make the hairline, which closes over the brow in six centimetres. Below the crown the hair falls apart into wet
 // locks, each drawn together to a point.
 const strand=(u:number)=>Math.min(CLUMPS-1,Math.floor(u*CLUMPS)),spot=(u:number,w:number,off:number,out:THREE.Vector3)=>{
  const c=strand(u),t=u*CLUMPS-c-.5,y=w<START?mix(top,LINE+ARCH,w/START):w<CLOSE?LINE+ARCH*(1-(w-START)/(CLOSE-START))**2:mix(LINE,ends[c],(w-CLOSE)/(1-CLOSE)),[rx,front,back,part]=across(y),ragged=w>START&&w<=CLOSE?.014*(noise(u*17+3,w*9)-.5)*smooth(0,.08,Math.min(u,1-u)):0,loose=smooth(1.12,.80,y),point=cropped?smooth(.8,1,w):smooth(.52,1,w)**1.4,a=mix(part,Math.PI*2-part,(c+.5+t*(1-.93*point))/CLUMPS)+drift[c]*.35*loose,sin=Math.sin(a),cos=Math.cos(a),comb=Math.abs(Math.cos(t*13+c+y*4));
  const depth=(.009+.015*smooth(1.35,.95,y))*(2*Math.abs(t))**2.2+.0028*(1-comb)-off;out.set(sin*(rx-depth)+.012*loose*Math.sin(y*8+c*2),y+ragged,HEAD[2]+cos*((cos>0?front:back)-depth)+(cos>.2?.010:0)*loose*Math.sin(y*11+c*5)-.012*loose);return (1-(2*Math.abs(t))**2.5)*(.45+.55*comb);
 };
 const bind=(p:THREE.Vector3):readonly (readonly [string,number])[]=>{const loose=smooth(1.250,1.170,p.y),lower=smooth(1.02,.84,p.y),side=clamp(Math.abs(p.x)/.062),k=p.x>0?'L':'R';return ([['head',1-loose],['hairM',loose*(1-side)*(1-lower)],['hairMb',loose*(1-side)*lower],['hair'+k,loose*side*(1-lower)],['hair'+k+'b',loose*side*lower]] as [string,number][]).sort((x,y)=>y[1]-x[1]).slice(0,4);};
 // The outermost columns turn back inside: a sheet of hair has a thickness and a soft edge, not a cut one.
 const FOLD=1/nu,at=(u:number)=>{const inside=u<FOLD?1-u/FOLD:u>1-FOLD?1-(1-u)/FOLD:0;return [Math.min(.9999,clamp((u-FOLD)/(1-2*FOLD))+(u<.5?1:-1)*.028*inside),inside] as const;};
 s.net({nu,nv,exact:true,stuff:LOCKS,bind,occlusion:.35,at:(u,w,out)=>{const [q,inside]=at(u);spot(q,w,-.014*inside,out);},
  shade:(_p,u,w)=>{const [q,inside]=at(u);return (.30+1.25*spot(q,w,0,v))*(1-.6*inside);},
  // Only the crest of a lock has any gloss; between them it is matt like soot.
  blend:[{...LOCKS,rough:.95,wet:0,cavity:.25},(_p,u,w)=>{const [q]=at(u);return 1-smooth(.35,.95,spot(q,w,0,v));}],
  cut:(u,w)=>w>.56&&strand(at(u-.5/nu)[0])!==strand(at(u+.5/nu)[0])});
 // One lock each side has fallen across the edge of the mask, a few have come loose further down.
 const lock=(points:Vec[],from:number,to:number)=>s.strand(points,from,to,{steps:6,flat:.35,stuff:LOCKS,shade:()=>.6,bind}),place=(a:number,y:number,off:number):Vec=>{const [rx,front,back]=across(y),cos=Math.cos(a);return [Math.sin(a)*(rx+off),y,HEAD[2]+cos*((cos>0?front:back)+off)];};
 for(const d of [1,-1]){const points:Vec[]=[],drop=d>0?.245:.205;for(let k=0;k<=5;k++){const y=1.500-drop*k/5,part=Math.max(across(y)[3],.42+.02*k),p=place(d*(part-(d>0?.09:.06)*Math.sin(k*.75)),y,k?.005:-.012);points.push([p[0]+.004*Math.sin(k*2.1+d),p[1],p[2]]);}lock(points,.0038,.0006);}
 if(!cropped)for(let i=0,n=s.many(7);i<n;i++){const a=(r()-.5)*4.4,from=mix(1.12,.92,r()),points:Vec[]=[];for(let k=0;k<=4;k++)points.push(place(a+.16*(r()-.5)*k,mix(from,Math.max(.57,from-.42),k/4),.004+.006*k*r()));lock(points,.0050,.0008);}
 s.ball([0,1.372,.176],[.094,.118,.074],{around:10,steps:6,stuff:LOCKS,bind:'head',shade:()=>.6});
}

/** Forearm and hand in one skin. The hand is modelled as it lies on the mask: fingers up, back outward, thumbs towards each
 * other; ink stands to above the wrist and has run a little further. `d` is 1 at +x. */
export function hand(s:Sculpt,d:number,elbow:Vec,wrist:Vec){
 const k=d>0?'L':'R',low=s.detail<.7,[x,y,z]=wrist,at=(a:number,b:number,c:number):Vec=>[x+d*a,y+b,z+c],arm=(t:number):Vec=>[mix(elbow[0],x,t),mix(elbow[1],y,t),mix(elbow[2],z,t)],bone='hand'+k,names={fingers:bone+'-fingers',tips:bone+'-tips',outer:bone+'-outer',ends:bone+'-ends',thumb:bone+'-thumb'};
 s.bone(names.fingers,bone,at(-.021,.109,0));s.bone(names.tips,names.fingers,at(-.018,.176,.001));s.bone(names.outer,bone,at(.021,.101,0));s.bone(names.ends,names.outer,at(.028,.162,.001));s.bone(names.thumb,bone,at(-.027,.030,-.002));
 const roots=[[-.0318,.106,.150],[-.0106,.113,.172],[.0106,.108,.158],[.0312,.095,.128]] as const;
 // The skin runs from the elbow round the wrist into the back of the hand: tendons fan out, knuckles stand up, between them it sinks.
 const rows:readonly (readonly [Vec,number,number,number])[]=[[arm(.14),0,.036,.034],[arm(.40),0,.040,.036],[arm(.68),0,.032,.027],[arm(.89),.15,.0270,.0200],[at(.005,.004,-.002),.62,.0275,.0180],[at(.001,.036,0),1,.0385,.0165],[at(-.001,.076,0),1,.0465,.0145],[at(0,.106,0),1,.0445,.0104],[at(0,.127,-.004),1,.0400,.0048]];
 const path=new THREE.CatmullRomCurve3(rows.map(r=>new THREE.Vector3(...r[0])),false,'centripetal'),last=rows.length-1,columns=low?9:12,t=new THREE.Vector3(),side=new THREE.Vector3(),back=new THREE.Vector3();
 // Nine of the columns lie on the back of the hand, one on every tendon and one in every hollow: evenly spread they would miss
 // all four and the fingers would stand on a smooth mitten. The arm keeps its even ring.
 const BACK=low?[0,.232,.747,1.187]:[0,.232,.466,.747,1.187],rim=BACK.length-1,round=(u:number)=>{const q=u*columns,i=Math.min(columns-1,Math.floor(q)),ring=(j:number)=>j<=rim?BACK[j]:j>=columns-rim?Math.PI*2-BACK[columns-j]:mix(BACK[rim],Math.PI*2-BACK[rim],(j-rim)/(columns-2*rim));return mix(ring(i),i+1>=columns?Math.PI*2:ring(i+1),q-i);};
 s.net({nu:columns,nv:low?13:18,exact:true,closed:true,flip:d>0,ends:[true,true],stuff:HADA_K,occlusion:.7,shade:p=>1-.42*smooth(.060,.112,p.y-y),at:(u,v,out)=>{
   const q=Math.min(last-1e-6,v*last),i=Math.floor(q),e=smooth(0,1,q-i),A=rows[i],B=rows[i+1],turn=mix(A[1],B[1],e),a=mix(u*Math.PI*2,round(((u%1)+1)%1),smooth(.50,.66,v)),sin=Math.sin(a),cos=Math.cos(a);path.getPoint(v,out);path.getTangent(Math.min(.999,v),t);
   side.set(d*turn,1-turn,0);side.addScaledVector(t,-side.dot(t)).normalize();back.crossVectors(side,t).multiplyScalar(d);
   out.addScaledVector(side,sin*mix(A[2],B[2],e)).addScaledVector(back,cos*mix(A[3],B[3],e));
   const b=out.y-y,l=(out.x-x)*d;if(cos>.1&&b>-.01&&v>.5){let up=0;for(const [ra,rb] of roots){const f=clamp(b/rb),off=l-ra*(.20+.80*f);up=Math.max(up,.0042*Math.exp(-((off/.0046)**2))*smooth(-.01,.03,b)*(1-smooth(rb,rb+.012,b)),.0036*Math.exp(-(((l-ra)/.0092)**2)-(((b-rb+.001)/.0130)**2)));}out.z+=up-.0024*smooth(.03,.07,b);}},
  bind:(p,_u,v)=>{const b=p.y-y,outer=smooth(-.010,.010,(p.x-x)*d),wristed=smooth(3.0/last,4.7/last,v),knuckled=smooth(.090,.114,b)*(v>.7?1:0);return [['fore'+k,1-wristed],[bone,wristed*(1-knuckled)],[names.fingers,wristed*knuckled*(1-outer)],[names.outer,wristed*knuckled*outer]];},
  blend:[INK,(p,u,v)=>smooth(.290,.335,v+.075*(noise(u*9+d,v*3,2.2)-.5)+.06*Math.max(0,noise(u*17,1.7+d)-.55))]});
 roots.forEach(([a,b,long],i)=>{
  const thick=[.0126,.0130,.0126,.0116][i],lean=[.110,.035,-.035,-.125][i],bend=(t:number)=>-.0050*t-.020*t*t,base=i<2?names.fingers:names.outer,tip=i<2?names.tips:names.ends,to=(t:number,more=0)=>at(a+lean*long*t*.45+(i===3?.003:0)*Math.sin(t*3),b+long*t,.0010+bend(t)+more),middle=b+long*.44;
  s.limb([at(a*.74,b-.20*long,-.0085),to(.14),to(.36),to(.44),to(.56),to(.74),to(.81),to(1)],[thick*.62,thick,thick*.97,thick*1.08,thick*.95,thick*.95,thick*.88,thick*.52],{around:low?5:6,steps:8,flat:.92,stuff:INK,occlusion:.35,bind:p=>{const t=smooth(middle-.009,middle+.009,p.y-y);return [[base,1-t],[tip,t]];}});
  s.limb([to(.80,thick*.60),to(.93,thick*.64),to(1.055,thick*.20)],[thick*.50,thick*.62,thick*.34],{around:5,steps:2,flat:.42,stuff:NAIL,bind:tip});
 });
 s.limb([at(-.016,.010,-.002),at(-.034,.036,.004),at(-.048,.070,.007),at(-.0495,.080,.0075),at(-.047,.104,.004),at(-.041,.130,-.003)],[.0150,.0142,.0108,.0122,.0108,.0056],{around:low?5:6,steps:low?6:8,flat:.9,stuff:INK,occlusion:.6,bind:p=>{const t=smooth(.026,.046,p.y-y);return [[bone,1-t],[names.thumb,t]];}});
 s.limb([at(-.0462,.104,.0108),at(-.0438,.119,.0082),at(-.0395,.139,.0000)],[.0056,.0066,.0024],{around:5,steps:2,flat:.42,stuff:NAIL,bind:names.thumb});
}

/** The throat. The head is thrown so far back that this is the highest thing about the being: a hump between the shoulders,
 * two cords and the larynx stretched over it from the breast to a chin that hangs behind. */
export function neck(s:Sculpt){
 const low=s.detail<.7,rest=(_p:THREE.Vector3,_u:number,v:number):readonly (readonly [string,number])[]=>{const a=smooth(.18,.42,v),b=smooth(.70,.92,v);return [['chest',1-a],['neck',a*(1-b)],['head',b]];};
 s.loft([{at:[0,1.40,-.030],rx:.086,rz:.062},{at:[0,1.490,-.018],rx:.076,rz:.050},{at:[.002,1.540,.020],rx:.066,rz:.050},{at:[.004,1.568,.074],rx:.060,rz:.052},{at:[.003,1.560,.126],rx:.060,rz:.043},{at:[0,1.518,.168],rx:.062,rz:.046},{at:[0,1.45,.186],rx:.068,rz:.048}],{around:low?13:16,steps:low?10:12,ends:[true,true],stuff:THROAT,bind:rest,
  // Cords to both sides of the ridge, a hollow between them and the larynx at the highest point; the pit above the breastbone sinks in.
  push:(p,u,v)=>{const a=u*Math.PI*2-Math.PI,g=.0055*Math.exp(-(((Math.abs(a)-.80)/.26)**2))*smooth(.02,.25,v)*(1-smooth(.80,1,v))+.0150*Math.exp(-((a/.30)**2)-(((v-.50)/.075)**2))-.0070*Math.exp(-((a/.36)**2))*(1-smooth(.18,.34,v)),dy=p.y-mix(1.40,1.50,smooth(0,1,v)),dz=p.z-.080,l=Math.hypot(p.x,dy,dz)||1;p.x+=p.x/l*g;p.y+=dy/l*g;p.z+=dz/l*g;},
  shade:(_p,u,v)=>{const a=Math.abs(u*Math.PI*2-Math.PI);return mix(.55,1,Math.max(Math.exp(-(((a-.80)/.28)**2)),Math.exp(-((a/.30)**2)-(((v-.50)/.09)**2))))*(1-.45*smooth(.70,.92,v));}});
}

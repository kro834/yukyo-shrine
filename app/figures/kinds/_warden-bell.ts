import * as THREE from 'three';
import {dice,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {DORO_DRY,DOU,HOLE,KOBOKU,ROKUSHO as GREEN,ROKUSHO_EDGE,WARA} from '../palette.ts';

/** Height of the rim in the modelled position, and of the middle the bell turns about, above its own rim. */
export const RIM=.95,MIDDLE=.575;
/** The beam the clapper hung from: height above the rim, distance in front of the axis, radius. */
export const BEAM={y:.058,z:.150,r:.0175};
const TAU=Math.PI*2,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Soot and lamp oil of a hundred winters: under a torch held straight at it the bronze must stay darker than the hands inside it. */
const SOOT=.72,ROKUSHO:Stuff={...GREEN,cavity:SOOT};
/** No weave: it would bring the creases of cloth with it, and cast metal has none. Rain runs down it in streaks instead. */
const BRONZE:Stuff={...DOU,grain:.44,mottle:.16,cavity:SOOT},WORN:Stuff={...DOU,cavity:.85,color:'#46412f',rough:.54,metal:.45,mottle:.3},PATINA:Stuff={...DOU,cavity:SOOT,color:'#14170f',rough:.64,metal:.5,mottle:.1},FRACTURE:Stuff={...DOU,color:'#454338',rough:.88,metal:.1,mottle:.6};
const profile=new THREE.CubicInterpolant(new Float32Array([0,.10,.30,.65,.90,1.00,1.07,1.12,1.15]),new Float32Array([.349,.342,.330,.313,.281,.250,.202,.134,.050]),1);
/** The heavy foot of a temple bell: a hoop of metal a hand's breadth high that stands out all round the mouth and ends in a hard step. */
const hoop=(y:number)=>.014*(1-smooth(.047,.059,y))-.004*(1-smooth(0,.010,y));
/** Noise that closes round the bell: read off the bearing itself it would tear at the back. */
const around=(a:number,k:number,y:number,z=0)=>noise(Math.sin(a)*k+z+40,y,Math.cos(a)*k+z);
/** Half the wall: heaviest at the lip, where the note of a bell sits. */
const wall=(y:number)=>mix(.050,.026,smooth(.02,.30,y));
const BANDS=[.30,.62,.90],UPRIGHTS=[0,Math.PI/2,Math.PI,-Math.PI/2];
/** How far bands stand out, 0…1. They are cast on, and hands, ropes and transport have worn them flat in places. The lowest is two cords with a groove between them. */
const raised=(a:number,y:number)=>{let k=0;for(const b of BANDS){const d=Math.abs(y-b);k=Math.max(k,(1-smooth(.0156,.024,d))*(b<.5?.45+.55*smooth(.001,.007,d):1));}
 if(y>.30&&y<.90)for(const u of UPRIGHTS){const d=Math.abs(wrap(a-u));k=Math.max(k,.75*(1-smooth(.112,.134,d))*(.5+.5*smooth(.05,.09,d)));}return k*(.40+.60*smooth(.22,.5,around(a,2.3,y*7,2.2)));};
/** The angle at the foot of a band, where dirt and shadow stay. */
const foot=(a:number,y:number)=>{let k=0;for(const b of BANDS)k=Math.max(k,1-Math.abs(Math.abs(y-b)-.0245)/.009);if(y>.32&&y<.88)for(const u of UPRIGHTS)k=Math.max(k,.8*(1-Math.abs(Math.abs(wrap(a-u))-.136)/.02));return Math.max(0,k);};
/** The blow that took a piece out of the rim also ran up past the boss: middle of the crack by height above the rim. */
const CRACK={from:.10,to:.71,at:.33},crackAt=(y:number)=>CRACK.at+.075*(1-smooth(.10,.26,y))-.052*Math.exp(-(((y-.42)/.13)**2))+.030*smooth(.5,.70,y)+.022*Math.sin(y*47)*smooth(.16,.3,y),crackWide=(y:number)=>mix(.040,.006,smooth(.10,.66,y));
const BACK_CRACK=2.72;
/** Radius of the bronze at a bearing (0 in front, positive to its left) and height above the rim. */
export function skinOf(a:number,y:number){
 const dent=(at:number,h:number,rx:number,ry:number,deep:number)=>{const q=1-(wrap(a-at)*.32/rx)**2-((y-h)/ry)**2;return q>0?deep*q*q*(3-2*q):0;};
 return profile.evaluate(Math.min(1.15,y))[0]*(1+.018*Math.cos(2*a+.9)+.008*Math.cos(3*a-1))+hoop(y)+.012*raised(a,y)+.0016*(around(a,4,y*9,.3)-.5)-dent(1.50,.74,.17,.12,.040)
  // One lip of the crack stands prouder than the other.
  +(y<CRACK.to?.005*Math.sign(wrap(a-crackAt(y)))*Math.max(0,1-Math.abs(wrap(a-crackAt(y)))/.14):0);
}
const spot=(a:number,y:number,off=0):Vec=>{const r=skinOf(a,y)+off;return [Math.sin(a)*r,RIM+y,Math.cos(a)*r];};
const BITE:readonly (readonly [number,number])[]=[[-.505,0],[-.478,.058],[-.41,.067],[-.352,.126],[-.27,.133],[-.215,.161],[-.12,.150],[-.03,.166],[.06,.160],[.125,.138],[.20,.149],[.27,.146],[.33,.124],[.385,.118],[.43,.074],[.478,.030],[.505,0]];
/** Lower edge of the bronze: the piece knocked out in front, and chips where it was set down on stone. */
const edge=(a:number)=>{const x=wrap(a);let y=0;for(let i=1;i<BITE.length;i++)if(x>=BITE[i-1][0]&&x<=BITE[i][0])y=mix(BITE[i-1][1],BITE[i][1],(x-BITE[i-1][0])/(BITE[i][0]-BITE[i-1][0]));
 for(const [at,w,h] of [[1.22,.07,.014],[2.35,.05,.009],[-.92,.05,.011],[-1.9,.09,.017],[2.95,.04,.007]] as const)y=Math.max(y,h*(1-Math.abs(wrap(x-at))/w));return y;};
const verdigris=(a:number,y:number)=>{let g=0;for(const b of BANDS){const d=b-.022-y;if(d>-.002)g=Math.max(g,.95*(1-smooth(0,.05+.10*around(a,7,b*31),d)));const e=y-b-.022;if(e>-.002)g=Math.max(g,.6*(1-smooth(0,.022,e)));}
 g=Math.max(g,.8*(1-smooth(.0,.10,y))*smooth(.3,.6,around(a,5,y*9,2)));
 // On the crown the bearings run together: there the stains keep to the metal and not to the angle, or it would look gathered like cloth.
 const r=profile.evaluate(Math.min(1.15,y))[0]*14;return Math.max(g*smooth(.42,.70,around(a,11,y*4.5,6)+.10)*(1-smooth(.97,1.03,y)),.6*smooth(.96,1.08,y)*smooth(.35,.62,noise(Math.sin(a)*r+9,y*11,Math.cos(a)*r)));};

/** Runs of verdigris: narrow, soft at the sides, starting under a band or a knob and stopping where the rain stopped. */
function run(s:Sculpt,a:number,from:number,to:number,wide:number,seed:number){
 s.net({nu:3,nv:s.detail<1?3:4,exact:true,stuff:BRONZE,bind:'bell',occlusion:.6,blend:[[ROKUSHO,(_p,u,v)=>u>.1&&u<.9?mix(.64,.08,smooth(.35,1,v)):0],[ROKUSHO_EDGE,(_p,u,v)=>u>.1&&u<.5?.55*(1-v)*noise(v*9,seed):0]],
  at:(u,v,out)=>{const y=mix(from,to,v),w=wide*(1-.55*v)*(.7+.6*noise(v*5,seed,1)),at=a+(.010*Math.sin(v*5+seed)+w*(u-.5))/.33;out.set(...spot(at,y,u>.1&&u<.9?.0013:.0004));}});
}
/** Outside, lip and inside of the bronze. Columns crowd at the bite and the crack, rows at the bands. */
function shell(s:Sculpt,variant:number){
 // Columns in the order of their claim: the edges of the uprights are true in front and behind and soft at the sides, the bite comes next, the fields between get only as many as roundness needs.
 const light=s.detail<1,columns:number[]=[];
 for(const u of UPRIGHTS)for(const d of light||Math.abs(Math.sin(u))>.5?[-.116,.116]:[-.136,-.110,.110,.136])columns.push(u+d);
 for(let i=1;i<BITE.length-1;i++)if(!light||i%2)columns.push(BITE[i][0]);columns.push(-.56,.56);
 for(const [a,b,n] of [[.56,1.454,4],[1.687,3.005,6],[3.278,4.596,6],[4.829,5.723,4]] as const){const m=light?n-3:n;for(let i=1;i<=m;i++)columns.push(mix(a,b,i/(m+1)));}
 const near:number[]=[];for(const a of columns.map(wrap))if(Math.abs(a-CRACK.at)>.045&&near.every(b=>Math.abs(a-b)>.022))near.push(a);
 const at=[...near.map(a=>({a,lip:0})),...[-2,-1,1,2].map(lip=>({a:CRACK.at+lip*1e-4,lip}))].sort((p,q)=>p.a-q.a),left=at.findIndex(c=>c.lip===-1);
 const rows=[0,.012,.046,.060,.10,.185,.255,.276,.2845,.2925,.300,.3075,.3155,.324,.345,.379,.512,.575,.594,.6025,.6175,.626,.645,.72,.80,.856,.876,.8845,.9,.9155,.924,.985,1.045,1.095,1.13,1.15].filter(y=>!light||![.012,.10,.255,.2845,.300,.3155,.345,.594,.72,.856,.9,.924,1.045].includes(y));
 const LOW=.276,bearing=(i:number,y:number)=>{const c=at[i],pull=Math.max(0,1-Math.abs(c.a-CRACK.at)/.30),middle=crackAt(Math.min(CRACK.to,Math.max(CRACK.from,y))),lips=(crackWide(y)/2+.011)/.33;
  if(c.lip)return middle+Math.sign(c.lip)*(Math.abs(c.lip)>1?lips:crackWide(y)/2/.33);
  // The columns beside the crack make room for its lips; if they stayed where they are the net would fold over them and show its back.
  const b=c.a+(middle-CRACK.at)*pull*pull*(3-2*pull),d=wrap(b-middle),off=Math.abs(d);return off<.30?middle+Math.sign(d)*(lips+off*(1-lips/.30)):b;};
 const height=(i:number,y:number)=>{if(y>=LOW)return y;const e=edge(bearing(i,Math.max(.12,y)));return e+y*(LOW-e)/LOW;};
 const nu=at.length,nv=rows.length-1,col=(u:number)=>Math.round(u*nu)%nu,up=(p:THREE.Vector3)=>p.y-RIM,turn=(p:THREE.Vector3)=>Math.atan2(p.x,p.z);
 const cracked=(i:number,y:number)=>i===left&&y<CRACK.to,
  // The bronze is left out behind the boss, whose heart lies deeper than the wall around it.
  behindBoss=(i:number,y:number)=>y===.379&&Math.abs(bearing(i,.445))<.185&&Math.abs(bearing((i+1)%nu,.445))<.185;
 s.net({nu,nv,exact:true,closed:true,flip:true,stuff:BRONZE,bind:'bell',occlusion:.12,cut:(u,v)=>{const i=Math.floor(u*nu),y=rows[Math.floor(v*nv)];return cracked(i,y)||behindBoss(i,y);},
  at:(u,v,out)=>{const i=col(u),y=height(i,rows[Math.round(v*nv)]),a=bearing(i,y);
   // Under the petals the wall gives way, or its edge would show in the side of the hollow.
   out.set(...spot(a,y,-.016*(1-smooth(.076,.092,Math.hypot(a*.325,y-.445)))));},
  shade:p=>{const a=turn(p),y=up(p);return (.80+.18*around(a,3,y*2.5,4))*(1-.70*foot(a,y))*(1-.35*smooth(.02,0,Math.abs(wrap(a-crackAt(y)))*.33-crackWide(y)/2)*(y<CRACK.to?1:0));},
  blend:[[PATINA,p=>.5*smooth(.42,.62,.6*noise(p.x*8+4,p.y*2.3,p.z*8)+.4*noise(p.x*27,p.y*6.5,p.z*27))],[WORN,p=>{const a=turn(p),y=up(p);return .7*raised(a,y)*smooth(.3,.7,around(a,6,y*17,3))+.7*smooth(.030,.046,y)*(1-smooth(.047,.056,y))*around(a,6,1)+.4*(1-smooth(0,.012,y));}],[ROKUSHO,p=>verdigris(turn(p),up(p))],
   [ROKUSHO_EDGE,p=>.6*verdigris(turn(p),up(p))*smooth(.55,.8,around(turn(p),19,up(p)*21,8))],[FRACTURE,p=>{const y=up(p),e=edge(turn(p));return e>.03?1-smooth(.004,.016,y-e):0;}],[DORO_DRY,p=>.5*smooth(1.02,1.09,up(p))*smooth(.3,.6,noise(p.x*13,p.z*13))]]});
 // The lip turns under and goes on as the inside. A hand's breadth in, no light comes back.
 const inner=light?[0,.5,1,.05,.40,1.08]:[0,.5,1,.045,.15,.50,1.08];
 s.net({nu,nv:inner.length-1,exact:true,closed:true,stuff:BRONZE,bind:'bell',occlusion:.4,cut:(u,v)=>Math.floor(u*nu)===left&&v*(inner.length-1)<3,
  // What the floor sees of the lip is black from standing in the wet: it must never outshine the fingers.
  shade:(_p,_u,v)=>v*(inner.length-1)<.5?.62:.42,
  at:(u,v,out)=>{const i=col(u),j=Math.round(v*(inner.length-1)),e=edge(bearing(i,.12)),a=bearing(i,j<3?e:Math.max(.12,inner[j])),thick=wall(e);
   if(j<3){const r=skinOf(a,e)-thick*inner[j];out.set(Math.sin(a)*r,RIM+e-(e>.03?inner[j]*(.010*noise(a*30,inner[j]*3)-.017):.006*Math.sin(Math.PI*inner[j])),Math.cos(a)*r);return;}
   const y=Math.max(e+.018,inner[j]),r=y>1?.03:Math.min(skinOf(a,y),profile.evaluate(y)[0])-wall(y)-.022*smooth(.1,.3,y);out.set(Math.sin(a)*r,RIM+y,Math.cos(a)*r);},
  blend:[[FRACTURE,(p,_u,v)=>v<.3&&edge(turn(p))>.03?1:0],[ROKUSHO,(p,_u,v)=>v<.3?.45*smooth(.35,.65,around(turn(p),7,3.3)):0],[HOLE,(_p,_u,v)=>v*(inner.length-1)>3.5?1:0]]});
 if(variant){
  // The second one has begun to run, and its crack goes on over the back.
  const r=dice(9);for(const [a,long] of [[.72,.036],[1.30,.026],[2.05,.043],[-1.25,.038],[-2.6,.021]] as const){const [x,y,z]=spot(a,edge(a)+.012,-.020);s.limb([[x,y,z],[x*1.004,y-.022-long*.4,z*1.004],[x*(1+.01*r()),y-.012-long,z]],[.016,.0075,.0085,.0035],{around:4,steps:3,stuff:BRONZE,bind:'bell',blend:[ROKUSHO,(_p,_u,v)=>.3+.6*v]});}
  const go=(y:number)=>BACK_CRACK+.05*Math.sin(y*19)+.03*Math.sin(y*51+2);
  s.net({nu:4,nv:light?7:11,exact:true,flip:true,stuff:BRONZE,bind:'bell',occlusion:.3,blend:[[ROKUSHO,(_p,u)=>u<.1||u>.9?.5:0],[HOLE,(_p,u)=>u>.3&&u<.7?1:0]],at:(u,v,out)=>{const j=Math.round(v*(light?7:11)),y=j<3?[.004,.045,.062][j]:mix(.062,.86,(j-2)/(light?5:9)),w=mix(.022,.004,v),k=Math.round(u*4)-2;out.set(...spot(go(y)+k*(Math.abs(k)>1?.55:.5)*w/.33+(Math.abs(k)>1?Math.sign(k)*.010/.33:0),y,Math.abs(k)>1?.0008:k?.0048:.0015));}});
 }
}
/** Four fields of nine cast knobs between the upper bands. Some were knocked off, two were bent by the ropes of the levy. */
function knobs(s:Sculpt,variant:number){
 const gone=variant?new Set([3,4,12,22,31]):new Set([1,8,14,15,29]),bent=variant?new Set([7,26]):new Set([5,20]),v=new THREE.Vector3(),out=new THREE.Vector3(),q=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0);let k=0;
 for(const field of [.785,2.356,-2.356,-.785])for(let i=0;i<3;i++)for(let j=0;j<3;j++,k++){
  const a=field+(i-1)*.315+.012*Math.sin(k*3.1),y=.690+j*.076+.003*Math.sin(k*1.7),at=new THREE.Vector3(...spot(a,y,-.002)),off=gone.has(k);out.set(Math.sin(a),.12+.25*smooth(.72,.86,y),Math.cos(a)).normalize();
  if(bent.has(k))out.set(Math.sin(a+.5),-.55,Math.cos(a+.5)).normalize();q.setFromUnitVectors(UP,out);const rings=off?[[.0205,0],[.0150,.005],[.001,.0065]]:s.detail<1?[[.0215,-.004],[.0195,.022],[.001,.0385]]:[[.0235,-.004],[.0172,.0085],[.0192,.0235],[.001,.0345]];
  s.net({nu:s.detail<1?4:7,nv:rings.length-1,exact:true,closed:true,flip:true,stuff:BRONZE,bind:'bell',occlusion:.8,blend:[[WORN,(_p,_u,w)=>off?.8*smooth(.4,1,w):.60*smooth(.4,.9,w)*(.3+.7*noise(k*1.3,2))],[ROKUSHO,(_p,_u,w)=>(1-smooth(.1,.5,w))*.75]],
   at:(u,w,o)=>{const [r,h]=rings[Math.round(w*(rings.length-1))],b=u*TAU+k;v.set(Math.cos(b)*r*(1+.08*Math.sin(b*2+k)),h+(off?.002*Math.sin(b*3+k):0),-Math.sin(b)*r).applyQuaternion(q);o.copy(at).add(v);}});
 }
}
/** The boss the ringing beam struck for some hundred years: a lotus once. Its heart is beaten in and two petals went with it. */
function boss(s:Sculpt){
 const light=s.detail<1,rings=light?[0,.3,.5,.68,.86,1]:[0,.24,.42,.54,.66,.80,.92,1],n=light?16:24,Y=.445,sink=(x:number,y:number)=>1-smooth(.35,1,Math.hypot((x-.008)/.045,(y+.010)/.040)*(.80+.45*noise(4+Math.sin(Math.atan2(x,y))*1.6,Math.cos(Math.atan2(x,y))*1.6)));
 s.net({nu:n,nv:rings.length-1,exact:true,closed:true,flip:true,stuff:BRONZE,bind:'bell',occlusion:.8,at:(u,v,out)=>{
  const b=u*TAU,k=rings[Math.round(v*(rings.length-1))],petal=Math.abs(Math.cos(b*4)),rad=.094*k*(1-.12*petal**3*smooth(.6,1,k)),x=Math.sin(b)*rad,y=Math.cos(b)*rad,gouge=sink(x,y);
  const h=.011+.009*smooth(.38,.46,k)*(1-smooth(.62,.97,k))*(1-.75*petal**2)+.006*(1-smooth(.36,.44,k))-.020*smooth(.90,1,k)-.041*gouge+.006*Math.max(0,1-Math.abs(gouge-.15)/.15);
  out.set(...spot(x/.325,Y+y,h-.009));},
  shade:(p,u,v)=>mix(1,.30,sink((Math.atan2(p.x,p.z))*.325,p.y-RIM-Y))*(1-.65*Math.abs(Math.cos(u*TAU*4))**6*smooth(.4,.6,v)),
  blend:[[WORN,(p,u)=>{const q=sink(Math.atan2(p.x,p.z)*.325,p.y-RIM-Y);return .95*Math.max(0,1-Math.abs(q-.25)/.3)*smooth(.2,.5,noise(u*9,3));}],[ROKUSHO,(_p,u,v)=>.85*smooth(.80,.98,v)*smooth(.3,.6,noise(u*13,5))]]});
}
/** A closed or broken ring of round section: `gap` is how much of it is missing. */
function ring(s:Sculpt,variant:number){
 const nu=s.detail<1?6:8,nv=s.detail<1?11:16,gap=variant?.95:0,R=.0675,cut=.75;
 s.net({nu,nv,exact:true,closed:true,ends:gap?[true,true]:undefined,stuff:BRONZE,bind:'bell',blend:[[WORN,p=>.9*smooth(RIM+1.24,RIM+1.29,p.y)],[ROKUSHO,p=>.8*(1-smooth(RIM+1.15,RIM+1.20,p.y))*noise(p.x*60,p.y*40)]],
  at:(u,v,out)=>{const a=cut+gap/2+(TAU-gap)*v,b=u*TAU,top=Math.max(0,Math.cos(a)),t=.0175*(1-.30*top*top+.35*Math.max(0,-Math.cos(a))**3),r=R+Math.cos(b)*t-.003*top;out.set(Math.sin(a)*r*1.02,RIM+1.228+Math.cos(a)*r,Math.sin(b)*t*1.1);const x=out.x;out.x=x*.96-out.z*.28;out.z=x*.28+out.z*.96;}});
 // It was cast in one piece with the crown: two swollen feet run out over the dome.
 for(const d of [1,-1])s.limb([[d*.030,RIM+1.185,d*.008],[d*.062,RIM+1.150,d*.018],[d*.118,RIM+1.118,d*.034]],[.017,.020,.008],{around:6,steps:4,stuff:BRONZE,bind:'bell',blend:[ROKUSHO,()=>.45]});
}
const ROPE:Stuff={...WARA,mottle:.5},HANG:readonly Vec[]=[[.060,RIM+1.196,-.012],[.112,RIM+1.152,-.052],[.208,RIM+1.074,-.098],[.268,RIM+.965,-.124],[.300,RIM+.865,-.142]];
/** What is left of the pull rope, tied to the ring and cut. */
function rope(s:Sculpt){
 const bind:Bind=p=>{const y=p.y-RIM,t=smooth(1.13,1.08,y),u=smooth(.995,.935,y);return [['bell',1-t],['rope',t*(1-u)],['ropeEnd',t*u]];},r=dice(5),around:Vec[]=[];
 for(let i=0;i<=9;i++){const a=i/9*TAU*1.6;around.push([.064+.027*Math.cos(a)*.9,RIM+1.212+.012*(i/9-.5)*2+.006*Math.sin(a*2),.004+.030*Math.sin(a)]);}
 s.rope(around,.0105,{around:5,steps:11,stuff:ROPE,bind:'bell',shade:()=>.8});s.rope(HANG,.0125,{around:6,steps:14,stuff:ROPE,bind,blend:[DORO_DRY,(_p,_u,v)=>.5*smooth(.6,1,v)]});
 for(let i=0,n=s.many(9);i<n;i++){const [x,y,z]=HANG[4],a=r()*TAU,l=.05+.07*r();s.strand([[x-.004,y+.03,z+.003],[x+Math.cos(a)*.010,y-l*.35,z+Math.sin(a)*.010],[x+.008+Math.cos(a)*.026,y-l,z+Math.sin(a)*.026]],.0042,.001,{steps:3,flat:.6,stuff:ROPE,bind:'ropeEnd',shade:()=>.7+.5*r()});}
}
/** A number chiselled in when the bronze was called up, and somebody's attempt to scrape it off again. */
function tally(s:Sculpt){
 const DUG:Stuff={...DOU,color:'#15170f',rough:.8,metal:0,mottle:0},strokes:readonly (readonly [number,number,number,number])[]=[[-.032,.105,.030,.110],[-.024,.078,.024,.082],[-.038,.048,.040,.052],[-.034,.012,.036,.020],[.004,.030,-.010,-.030],[-.036,-.050,.008,-.046],[-.006,-.066,-.030,-.100],[.012,-.062,.034,-.094]];
 s.net({nu:5,nv:5,exact:true,flip:true,stuff:BRONZE,bind:'bell',occlusion:.5,blend:[WORN,(_p,u,v)=>.8*Math.min(1,5*Math.min(u,1-u,v,1-v))*smooth(.25,.55,noise(u*5,v*4,2))],at:(u,v,out)=>out.set(...spot(Math.PI+.27+(u-.5)*.36+.03*Math.sin(v*9),.405+.17*v+.012*Math.sin(u*8),.0012))});
 for(const [i,[x0,y0,x1,y1]] of strokes.entries())s.net({nu:2,nv:s.detail<1?1:2,exact:true,flip:true,stuff:DUG,bind:'bell',occlusion:.3,shade:()=>i<2||i===6?1.9:1,at:(u,v,out)=>{const l=Math.hypot(x1-x0,y1-y0),w=.0065*(1-.45*v)*(i<2?.6:1),k=(u-.5)*w*2,x=mix(x0,x1,v)-(y1-y0)/l*k,y=mix(y0,y1,v)+(x1-x0)/l*k;out.set(...spot(Math.PI+.27-x/.325,.49+y,.0030));}});
}
/** Bones and surfaces of the bell with the beam in its mouth. */
export function buildBell(s:Sculpt,variant:number){
 s.bone('bell',null,[0,RIM+MIDDLE,0]);s.bone('rope','bell',HANG[1]);s.bone('ropeEnd','rope',[(HANG[2][0]+HANG[3][0])/2,(HANG[2][1]+HANG[3][1])/2,(HANG[2][2]+HANG[3][2])/2]);
 shell(s,variant);knobs(s,variant);boss(s);ring(s,variant);rope(s);tally(s);
 const r=dice(variant+3),bearings=[.62,.98,1.33,1.95,2.5,2.9,-.66,-.95,-1.36,-1.78,-2.3,-2.8,-.20,.20];
 for(const [i,a] of bearings.entries()){const low=i%3===1,at=a+.10*(r()-.5),from=low?.281:i%3?.600:.868;run(s,at,from,low?Math.max(edge(at)+.012,.28*r()*.5):from-mix(.10,.27,r()),mix(.010,.034,r()**1.6),i+variant*20);}
 s.limb([[-.285,RIM+BEAM.y+.004,BEAM.z-.03],[-.10,RIM+BEAM.y-.001,BEAM.z],[.09,RIM+BEAM.y+.001,BEAM.z+.001],[.285,RIM+BEAM.y+.006,BEAM.z-.028]],[BEAM.r],{around:6,steps:5,stuff:{...KOBOKU,cavity:.7},bind:'bell',occlusion:.3,shade:p=>.75+.4*noise(p.x*14,p.y*90,p.z*60)});
}

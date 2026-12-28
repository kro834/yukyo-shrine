import * as THREE from 'three';
import {mix,noise,smooth,type Bind,type Layer,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {DORO_DRY,DOU,GOFUN,HADA_K,HOLE,KOBOKU,TSUME,URUSHI,URUSHI_WORN,WARA} from '../palette.ts';

/** The timber of 遠見の厨子: the cabinet with its two leaves, the plank that was put in where an image should have stood, and the
 * stilts. `d` is the side of the long arm, +1 its own left. */
const SLOT={wide:.16,low:2.28,high:2.62};
export const NECK_TOP=2.24,EYE=(SLOT.low+SLOT.high)/2;
/** Front plane of the frame, and the plank behind it. The slot, this depth and the length of the leaves are its sight cone:
 * leaves straight ahead hide the last of the plank at 37°, leaves laid open at 53°. */
const FRONT=.120,LEAF={wide:.112,thick:.011},HINGE={under:FRONT+.002,over:FRONT+.0145},PLANK=(HINGE.under+HINGE.over)/2-.100;
/** Deeper and duller than the lacquer of the furniture: the box has to stay the one black thing between a brown robe and a white
 * face, and polished it would throw the visitor's own lamp back brighter than the face does. */
const BLACK:Stuff={...URUSHI,color:'#16100d',rough:.58,mottle:.25,grain:.3},WEAR:Stuff={...URUSHI_WORN,mottle:.2,grain:.35},BARE:Stuff={color:'#5a4b3a',rough:.9,grain:.9,mottle:.2},NAIL:Stuff={color:'#1d1917',rough:.55,metal:.3};

const euler=new THREE.Euler();
/** Share of the lines a hand-made net keeps in each direction on small machines. */
export const fine=(s:Sculpt)=>s.detail**.85;
type Board={turn?:Vec;/** Lines along the board besides its edges. */lines?:readonly number[];rows?:number;/** Metres the middle stands off the ends. */bow?:number;chips?:number;/** The side that stays whole, because a gap there would show what is behind. */whole?:-1|1;seed?:number;edge?:number;stuff?:Stuff;worn?:Stuff;/** Where hands have held it, by place across and along. */held?:(a:number,b:number)=>number;also?:readonly Layer[];shade?:(a:number,b:number)=>number;bind:Bind};
/** A sawn board: `size` runs across, along, through. It bows, its arrises are broken at uneven places, and there the lacquer is gone. */
function board(s:Sculpt,at:Vec,size:Vec,o:Board){
 const [w,h,t]=size.map(x=>x/2),e=Math.min(o.edge??.003,t*.55),inner=s.detail<.8?[]:o.lines??[0],seed=o.seed??1,chips=o.chips??.006,rows=Math.max(1,Math.round((o.rows??5)*fine(s)));
 // Around the board: broad face, edge, back, edge. The last number is how bare it is rubbed: only the narrow side, or the brown
 // would run across the whole face, which has no line of its own in between on phones.
 const rub=inner.length?.2:0,loop=[[-w+e,t,rub],...inner.map(a=>[a,t,0]),[w-e,t,rub],[w,t-e,1],[w,-t+e,1],[w-e,-t,rub],...[...inner].reverse().map(a=>[a,-t,0]),[-w+e,-t,rub],[-w,-t+e,1],[-w,t-e,1]],n=loop.length;
 const middle=Array.from({length:rows-1},(_,i)=>mix(-h,h,(i+1+.5*(noise(i*3.1,seed)-.5))/rows)),along=s.detail<.8?[-h,...middle,h]:[-h,-h+e,...middle,h-e,h],nv=along.length-1,q=new THREE.Quaternion().setFromEuler(euler.set(...(o.turn??[0,0,0])));
 const cell=(u:number,v:number)=>{const j=Math.round(v*nv);return {k:loop[Math.round(u*n)%n],b:along[j],end:j===0||j===nv};};
 s.net({nu:n,nv,exact:true,closed:true,flip:true,ends:[true,true],stuff:o.stuff??BLACK,bind:o.bind,shade:o.shade?(_p,u,v)=>{const c=cell(u,v);return o.shade!(c.k[0],c.b);}:undefined,
  blend:[[o.worn??WEAR,(_p,u,v)=>{const {k,b,end}=cell(u,v);return Math.max((end?.8:k[2])*(.25+.75*noise(b*31+seed,k[0]*9,seed)),o.held?.(k[0],b)??0);}],...(o.also??[])],
  at:(u,v,out)=>{
   const {k,b,end}=cell(u,v);let [a,c]=k;
   // A chip takes the arris away on one side only and never twice in the same place.
   if(k[2]&&Math.sign(a)!==o.whole){const bite=chips*Math.max(0,noise(b*43+seed*5.3,Math.sign(a)*3+seed,Math.sign(c)*2)-.60)*2.5;a-=Math.sign(a)*bite;c-=Math.sign(c)*Math.min(bite,t*.7);}
   if(end){a*=(w-e)/w;c*=(t-e)/t;}
   out.set(a,b,c+(o.bow??0)*(1-(b/h)**2)+.0016*(noise(b*9+seed,a*14)-.5)).applyQuaternion(q);out.x+=at[0];out.y+=at[1];out.z+=at[2];
  }});
}

/** Leans towards the ends of the eye: an almond has no round rim. */
const almond=(a:number,b:number)=>(Math.abs(a)**1.65+Math.abs(b)**1.65)**(1/1.65);
type Hole={x:number;y:number;rx:number;ry:number;deep:number;norm:(a:number,b:number)=>number};
/** The face. Centimetres from its middle: x to its own left, y up. Rows and columns are dense where the eye goes and are
 * pulled onto the rims of the holes, so that these stay clean cuts. */
function plank(s:Sculpt,knot:boolean){
 const W=8,H=13.5,CORNER=2.5,holes:Hole[]=[...[-3.1,3.1].map(x=>({x,y:3.4,rx:1.7,ry:2.55,deep:3.2,norm:almond})),{x:.3,y:-8,rx:1.5,ry:.6,deep:1.6,norm:Math.hypot},...(knot?[{x:-5.2,y:9,rx:.8,ry:.86,deep:1.5,norm:Math.hypot}]:[])];
 const rim=(p:Hole,x:number,y:number)=>p.norm((x-p.x)/p.rx,(y-p.y)/p.ry),k=fine(s),nu=2*Math.round(18*k),nv=Math.round(48*k);
 const run=(t:number,stops:readonly (readonly [number,number])[])=>{let i=1;while(i<stops.length-1&&t>stops[i][0])i++;const [a,x]=stops[i-1],[b,y]=stops[i];return mix(x,y,(t-a)/(b-a));};
 const across=(t:number)=>Math.sign(t)*run(Math.abs(t),[[0,0],[.16,1.15],[.74,5.1],[1,W]]),down=(t:number)=>run(t,[[0,-H],[.11,-9.5],[.27,-6.5],[.47,.5],[.74,6.2],[.81,8],[.94,11],[1,H]]);
 const place=(i:number,j:number)=>{
  const back=i===0||i===nu||j===0||j===nv;let x=across(Math.max(-1,Math.min(1,(i-nu/2)/(nu/2-1)))),y=down(Math.max(0,Math.min(1,(j-1)/(nv-2))));
  const over=Math.max(0,Math.abs(y)-(H-CORNER));x*=(W-CORNER+Math.sqrt(Math.max(0,CORNER*CORNER-over*over)))/W;
  for(const p of holes){const g=rim(p,x,y),near=p.rx>1?.13:.24;if(Math.abs(g-1)<near){x=p.x+(x-p.x)/g;y=p.y+(y-p.y)/g;}}
  return {x,y,back};
 };
 // Shape, shade and every coat of paint ask for the same places.
 const found:ReturnType<typeof place>[]=[],spot=(u:number,v:number)=>{const i=Math.round(u*nu),j=Math.round(v*nv);return found[j*(nu+1)+i]??=place(i,j);};
 // Adze work: long shallow troughs side by side, each struck in several blows.
 const edges=[-8,-6.3,-4.3,-2.4,-.6,1.2,3.1,4.7,6.6,8],adze=(x:number,y:number)=>{let i=0;while(i<edges.length-2&&x>edges[i+1])i++;const t=(x-edges[i])/(edges[i+1]-edges[i])*2-1,beat=3.4+1.5*noise(i*7.3,2),c=(y+20+i*2.7)/beat,f=(c-Math.floor(c))*2-1;return .13*(t*t-.45)+.085*(f*f-.45)+.05*(noise(i*3.7,Math.floor(c))-.5);};
 const depth=(x:number,y:number)=>{
  let z=-.45*(x/W)**2+adze(x,y);const lean=6.4+.026*x;
  z-=.75*(mound(x,y,-3.1,3.1,3,3.9)+mound(x,y,3.1,3.1,3,3.9));z+=.4*(mound(x,y,-4.5,-2.2,3,4.6)+mound(x,y,4.5,-2.4,3,4.8))+.35*mound(x,y,.2,-8.2,3.8,3.4);
  z+=.95*(1-smooth(.45,.95,Math.abs(y-lean)))*(1-smooth(5.6,6.9,Math.abs(x)));
  const down=(6.2-y)/9;if(down>-.05&&down<1.06){const wide=mix(.95,1.45,down);z+=mix(.75,1.75,smooth(0,.9,down))*Math.max(0,1-Math.abs(x-.05)/wide)**.8*(1-smooth(.965,1.05,down))*smooth(-.05,.05,down);}
  for(const p of holes)z-=p.deep*(1-smooth(.62,1,rim(p,x,y)));
  return z/100;
 };
 const washed=(x:number,y:number)=>{const run=(path:readonly (readonly [number,number])[],w:number)=>Math.min(1,1.5*line(x+.5*(noise(y*.45,w*9)-.5),y,path,w))*(.72+.28*noise(x*2.1,y*.5));return Math.max(run([[3.3,1.6],[3.6,-5],[3.4,-13.6]],.85),run([[-2.9,1.6],[-2.6,-5],[-2.8,-13.6]],1.15),.8*run([[-4.3,2.6],[-4.9,-3],[-4.8,-10.5]],.6));};
 const bare=(x:number,y:number)=>{const gone=(cx:number,cy:number,rx:number,ry:number)=>smooth(.05,.30,mound(x,y,cx,cy,rx*1.25,ry*1.25)-.42*(noise(x*1.3+cx,y*.55)-.25));
  // The ground has let go from the upper corner and along the edges first; two round spots would make a toy of it.
  const edge=smooth(.98,1.22,.8*noise(x*.5+9,y*.32,4)+.62*smooth(6.2,8,Math.abs(x)+.35*Math.max(0,Math.abs(y)-9)));
  return Math.max(gone(5.8,9.9,2.5,3.0),gone(-5.9,-7,1.4,2.6),edge,knot?smooth(.45,.8,mound(x,y,-5.2,9,1.6,1.8)):0,.85*smooth(.35,.75,1-Math.abs(x-.05)/.7)*smooth(-3.4,-2.2,y)*(1-smooth(-1.6,1.5,y)));};
 s.net({nu,nv,exact:true,flip:true,stuff:{...GOFUN,rough:.52,grain:.6,mottle:.1},bind:'cabinet',occlusion:0,
  // It leans a little out of the frame: from below, which is where everybody stands, it fills the slot.
  at:(u,v,out)=>{const {x,y,back}=spot(u,v);out.set(x/100*(back?.97:1),EYE+.010+y/100*(back?.985:1),(back?PLANK-.030:PLANK+depth(x,y))+.009*y/H);},
  shade:(_p,u,v)=>{const {x,y,back}=spot(u,v);if(back)return .25;let k=1;for(const p of holes){const g=rim(p,x,y);if(g<.985)return 0;k=Math.min(k,mix(.42,1,smooth(1,1.45,g)));}return k*(1-.20*mound(x,y,0,6,7,1.2))*mix(.9,1,noise(x*.9,y*.35));},
  blend:[[HOLE,(_p,u,v)=>{const {x,y}=spot(u,v);return Math.max(...holes.map(p=>rim(p,x,y)<.985?1:0));}],[BARE,(_p,u,v)=>{const {x,y}=spot(u,v);return bare(x,y);}],[{color:'#1b1510',rough:.8,grain:.6},(_p,u,v)=>{const {x,y}=spot(u,v);return .95*washed(x,y);}]]});
}

/** The low hipped lid, out of one block: a corner is gone, where it once hit a lintel. */
function lid(s:Sculpt,broken:Vec){
 const E=.004,around:[number,number,number,number][]=[[-1,1,E,0],[-.35,1,0,0],[.4,1,0,0],[1,1,-E,0],[1,1,0,-E],[1,0,0,0],[1,-1,0,E],[1,-1,-E,0],[.3,-1,0,0],[-.45,-1,0,0],[-1,-1,E,0],[-1,-1,0,E],[-1,.1,0,0],[-1,1,0,-E]];
 const rings=[[.112,.102,2.656],[.157,.147,2.655],[.160,.150,2.659],[.160,.150,2.674],[.156,.146,2.680],[.102,.072,2.7005],[.050,.001,2.720]],n=around.length,nv=rings.length-1;
 const gone=(k:readonly number[],j:number)=>k[0]===broken[0]&&k[1]===broken[2]&&(k[2]!==0||k[3]!==0)&&j>0&&j<6;
 s.net({nu:n,nv,exact:true,closed:true,flip:true,ends:[false,true],stuff:BLACK,bind:'cabinet',
  blend:[[WEAR,(p,u,v)=>{const k=around[Math.round(u*n)%n],j=Math.round(v*nv);return gone(k,j)?1:j===2||j===3?.2+.8*noise(p.x*37,p.z*37,4):j===4||j===6?.2:0;}],[DORO_DRY,(p,_u,v)=>v>.7?.16*smooth(.3,.7,noise(p.x*31,p.z*31,2)):0]],
  at:(u,v,out)=>{const k=around[Math.round(u*n)%n],j=Math.round(v*nv),[hx,hz,y]=rings[j];let x=k[0]*hx+k[2],z=k[1]*hz+k[3];if(gone(k,j)){const part=j===5?.25:j===1?1.15:1;if(k[2])x-=k[0]*.032*part;else z-=k[1]*.042*part;}
   out.set(x,y+(j===6?0:.0035*(noise(x*17,z*17,5)-.5)-.0025*(1-(x/.16)**2)*(j>0&&j<5?1:0)),z);}});
}

/** Box, frame, lid, plank and the dark around it. */
export function cabinet(s:Sculpt,d:number,variant:number){
 const bind='cabinet',mid=(2.245+2.66)/2,deep=FRONT+.10,z=FRONT-deep/2,QUARTER=Math.PI/2;
 // The back is one plain board with a hairline crack; the sides lap over it.
 board(s,[0,mid+.004,-.102],[.238,.426,.012],{lines:[-.05,.028,.036],rows:5,bow:-.004,seed:3,bind,shade:(a,b)=>Math.abs(a-.032)<.006&&b>-.15?.25:1});
 for(const k of [-1,1])board(s,[k*.114,mid+.004,z],[deep-.014,.426,.012],{turn:[0,k*QUARTER,0],lines:[.02],rows:4,bow:.004,seed:7+k,bind});
 // Frame of the slot. Each stile stands up beside the edge of its leaf like a rebate: shut, not a hair of white may show.
 // On bars this narrow a broad arris would bend the light around them like around a rod.
 board(s,[d*.0990,mid+.004,HINGE.over-.012],[.042,.426,.040],{edge:.002,rows:6,whole:d>0?-1:1,seed:11,bind,held:(_a,b)=>.6*smooth(.10,.02,Math.abs(b))});board(s,[-d*.0990,mid+.004,HINGE.under-.008],[.042,.426,.036],{edge:.002,rows:5,whole:d>0?1:-1,seed:12,bind});
 for(const [y,seed] of [[2.262,13],[2.640,14]] as const){board(s,[0,y,FRONT-.010],[.040,.162,.020],{turn:[0,0,QUARTER],edge:.002,rows:2,seed,bind});board(s,[d*.0565,y+(y<EYE?.006:-.006),FRONT+.006],[.022,.046,.0125],{turn:[0,0,QUARTER],edge:.002,lines:[],rows:1,seed:seed+4,bind});}
 board(s,[0,2.243,z],[.236,.216,.014],{turn:[QUARTER,0,0],rows:2,seed:21,bind});
 // The dark lines the box from inside, and only from inside: who stands close under it looks up past the plank into the lid.
 s.loft([{at:[0,EYE,FRONT-.018],rx:.107,rz:.198,round:0},{at:[0,EYE,-.06],rx:.107,rz:.198,round:0}],{around:12,steps:1,ends:[false,true],flip:true,stuff:HOLE,bind,occlusion:0});
 for(const [x,y,tip] of [[d*.093,2.647,.3],[-d*.106,2.303,-.2]] as const)s.slab([x,y,FRONT+(x*d>0?.0125:.0015)],[.011,.010,.006],{bevel:.002,turn:[0,0,tip],stuff:NAIL,bind});
 lid(s,variant?[d,0,1]:[d,0,-1]);plank(s,!variant);
}
/** The two leaves stand straight ahead at rest. `leafOver` carries the cord and closes in front of the other. */
export const leafAt=(d:number,over:boolean):Vec=>[(over?d:-d)*SLOT.wide/2,EYE,over?HINGE.over:HINGE.under];
export const KNOT=(d:number):Vec=>[d*(SLOT.wide/2+LEAF.thick+.006),EYE-.012,HINGE.over+LEAF.wide-.012];
export function leaves(s:Sculpt,d:number){
 for(const over of [true,false]){
  const k=over?d:-d,[x,y,z]=leafAt(d,over),bind=over?'leafOver':'leafUnder';
  // Opened by the free edge, ten thousand times, at the height of the cord. `a` runs away from the hinge on either leaf.
  board(s,[x+k*LEAF.thick/2,y,z+LEAF.wide/2-.001],[LEAF.wide+.002,.360,LEAF.thick],{turn:[0,-Math.PI/2,0],lines:[-.030,.022],rows:7,bow:-k*.003,seed:over?31:37,chips:.008,whole:-1,bind,held:(a,b)=>.6*smooth(.25,.9,mound(a,b,.056,-.012,.046,.085)+.3*(noise(a*60,b*30)-.5))});
  for(const h of [-.13,.125])s.limb([[x+k*.004,y+h-.019,z-.004],[x+k*.004,y+h+.019,z-.004]],[.0062],{around:6,steps:1,stuff:DOU,bind});
 }
 const [x,y,z]=KNOT(d),stuff:Stuff={color:'#6e655a',rough:.95,grain:.3,mottle:.4};
 s.ball([x,y,z],[.0135,.0175,.0165],{around:8,steps:6,stuff,bind:'leafOver',push:p=>{const a=Math.atan2(p.y-y,p.z-z),g=.0028*Math.sin(a*3+(p.x-x)*260);p.y+=g*Math.sin(a);p.z+=g*Math.cos(a);}});
 for(const [name,side,long] of [['cordA',1,.140],['cordB',-1,.118]] as const)s.limb([[x+d*.002,y-.006,z+side*.004],[x+d*.006,y-.045,z+side*.011],[x+d*.003,y-.095,z+side*.008],[x+d*.004,y-long,z+side*.013]],[.0045,.0038,.0038,.0050],{around:5,steps:6,stuff,shade:(_p,_u,v)=>.7+.3*Math.abs(Math.sin(v*24)),bind:p=>p.y>y-.022?'leafOver':name});
}
export const cordTip=(d:number,first:boolean):Vec=>{const [x,y,z]=KNOT(d);return [x+d*.004,y-(first?.140:.118),z+(first?.013:-.013)];};

/** Legs below the knee: shin, bare foot on its block, and the pole it is tied to. One rigid piece each, because a stilt has no ankle. */
export function stilt(s:Sculpt,k:'L'|'R',side:number){
 const bind='shin'+k,x=(y:number)=>side*(y>.7?.10:mix(.12,.10,y/.7)),seed=side*3.7+9,wet:Stuff={...KOBOKU,rough:.26,wet:.7},soak=.17+.05*noise(seed,1);
 // The pole runs up between the great toe and the others and along the shin.
 s.loft([0,.012,.10,.25,.40,.56,.72,.88].map((y,i)=>({at:[x(y)-side*.016*smooth(.66,.88,y)+.007*(noise(i*1.7,seed)-.5)*(i>1?1:0),y,.005*(noise(i*2.3,seed+4)-.5)] as Vec,rx:[.017,.0265,.0295,.029,.0285,.027,.0245,.014][i],rz:[.016,.0255,.028,.0295,.028,.0275,.025,.015][i],turn:y*1.2})),{around:9,steps:12,ends:[true,true],stuff:KOBOKU,bind,
  push:(p,u,v)=>{const a=u*Math.PI*2,r=.0024*(noise(a*1.4+seed,v*7)-.5)+.0042*mound(a-3.1,v,.4,.34,.7,.035)+.004*mound(a-3.1,v,-1.4,.62,.7,.03);p.x+=Math.sin(a)*r;p.z+=Math.cos(a)*r;},
  blend:[[DORO_DRY,p=>.75*smooth(soak-.02,soak+.01,p.y+.03*noise(p.x*60,p.z*60))*(1-smooth(soak+.02,soak+.16,p.y+.05*noise(p.x*50,p.z*50,3)))],[wet,p=>1-smooth(soak-.05,soak,p.y+.03*noise(p.x*60,p.z*60))]]});
 const bx=x(.6);
 board(s,[bx+side*.004,.594,-.050],[.082,.150,.088],{turn:[Math.PI/2,0,side*.05],lines:[-.012],rows:3,seed:41+side,chips:.012,edge:.006,stuff:KOBOKU,worn:{...KOBOKU,color:'#4a3d30'},bind,also:[[DORO_DRY,p=>.5*smooth(.3,.7,noise(p.x*40,p.y*40,p.z*40))]]});
 // The end of the thigh: more of it is never seen, because the robe lies on it. It and the knee stand closer to the middle than
 // the joints do: at the side the cloth lags behind a lifted leg, and a leg as wide as the robe would come through.
 s.loft([{at:[side*.080,1.07,0],rx:.014,rz:.016},{at:[side*.080,.950,0],rx:.022,rz:.027}],{around:7,steps:1,level:true,stuff:HADA_K,bind:'thigh'+k});
 foot(s,bind,bx,side);lashing(s,bind,bx,side,k==='L');
}
/** Sole on the block, the pole gripped between the toes. */
function foot(s:Sculpt,bind:string,x:number,side:number){
 const at=(a:number,y:number,z:number):Vec=>[x+side*a,.641+y,z],skin:Stuff={...HADA_K},soil:readonly Layer[]=[[DORO_DRY,p=>.6*(1-smooth(.645,.668,p.y))]];
 // Shin and heel in one piece, then the foot itself towards the ball.
 s.loft([{at:at(-.022,.335,-.002),rx:.018,rz:.022},{at:at(-.021,.312,-.002),rx:.025,rz:.029},{at:at(-.014,.23,-.028),rx:.024,rz:.032},{at:at(0,.12,-.066),rx:.0205,rz:.027},{at:at(.002,.075,-.080),rx:.027,rz:.028},{at:at(.003,.035,-.092),rx:.026,rz:.033},{at:at(.003,.004,-.094),rx:.022,rz:.028}],{around:8,steps:8,level:true,ends:[true,false],stuff:skin,blend:soil,bind});
 s.loft([{at:at(.003,.034,-.098),rx:.021,rz:.030},{at:at(.003,.036,-.062),rx:.025,rz:.033},{at:at(.004,.027,-.030),rx:.032,rz:.024},{at:at(.006,.017,-.004),rx:.039,rz:.016}],{around:8,steps:4,ends:[true,true],stuff:skin,blend:soil,bind,push:p=>{p.y=Math.max(p.y,.641);}});
 const toe=(a:number,out:number,long:number,r:number)=>{s.limb([at(a,.013,-.012),at(a+out*.4,.017,long*.5),at(a+out,.007,long),at(a+out*1.1,-.005,long+.009)],[r,r*.92,r*.98,r*.55],{around:5,steps:3,flat:.8,stuff:skin,blend:[[TSUME,p=>p.y>.641+.004&&p.z>long-.004?.8:0]],bind});};
 toe(-.034,-.006,.044,.0125);toe(.032,.007,.041,.0095);toe(.044,.012,.028,.0085);
}
/** Straw rope: a figure of eight around pole and block, and a band over the instep. */
function lashing(s:Sculpt,bind:string,x:number,side:number,loose:boolean){
 const at=(a:number,y:number,z:number):Vec=>[x+side*a,y,z],rope=(points:readonly Vec[],steps:number,to:Bind=bind)=>s.rope(points,.0072,{strands:2,around:s.detail<.8?3:4,steps,lay:.034,stuff:WARA,bind:to});
 rope([at(-.050,.655,-.060),at(-.044,.604,.004),at(-.018,.578,.036),at(.022,.571,.031),at(.048,.560,-.018),at(.046,.545,-.075),at(-.006,.541,-.090),at(-.046,.548,-.070),at(-.042,.566,-.008),at(-.012,.602,.037),at(.026,.614,.028),at(.050,.622,-.026),at(.053,.655,-.064)],19);
 rope([at(-.050,.650,-.062),at(-.034,.688,-.050),at(.004,.699,-.046),at(.040,.684,-.052),at(.053,.650,-.066)],6);
 if(loose)rope([at(.046,.612,-.012),at(.062,.592,-.008),at(.064,.545,-.012),at(.058,.485,-.006)],6,p=>p.y>.590?bind:'strawL');
}

import * as THREE from 'three';
import {dice,mix,noise,smooth,type Bind,type Sculpt,type Stuff,type Vec} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import {part} from './_hatredHotel-head.ts';

/** The guest book, modelled lying open and flat: its gutter at BOOK, lines written so that whoever stands before him can read them. */
export const BOOK:Vec=[0,1.195,.280];
const HALF=.160,TALL=.240,LINES=13,STEP=.0158,FIRST=-.0985;
const LEATHER:Stuff={color:'#2a1a12',rough:.52,grain:.4},WORN:Stuff={color:'#5a4030',rough:.78,grain:.3},PAGE:Stuff={color:'#cfc6b0',rough:.92,mottle:.16},EDGE:Stuff={color:'#98907a',rough:.95,mottle:.4},RULE:Stuff={color:'#9c8f79',rough:.95},INKS:readonly Stuff[]=[{color:'#1d1917',rough:.8},{color:'#262a33',rough:.8},{color:'#3a2f28',rough:.85}],PEN:Stuff={color:'#15110f',rough:.22},NIB:Stuff={color:'#5e4a24',rough:.4,metal:.6};
/** Height of the open page over the cover board: it swells beside the gutter and falls to the fore-edge. */
const leaf=(x:number)=>.0040+.0118*smooth(0,.022,x)-.0052*smooth(.025,HALF,x);
export function bookBones(s:Sculpt){s.bone('book','chest',BOOK);s.bone('bookL','book',BOOK);s.bone('bookR','book',BOOK);s.bone('leaf','book',[BOOK[0],BOOK[1]+.005,BOOK[2]]);}
export function book(s:Sculpt){
 const [bx,by,bz]=BOOK,r=dice(41);
 s.loft([{at:[bx,by-.006,bz-TALL/2-.005],rx:.013,rz:.0048},{at:[bx,by-.007,bz],rx:.014,rz:.0055},{at:[bx,by-.006,bz+TALL/2+.005],rx:.013,rz:.0048}],{around:8,steps:4,ends:[true,true],stuff:LEATHER,bind:'book',blend:[WORN,p=>.7*smooth(.09,.125,Math.abs(p.z-bz))]});
 for(const [k,d] of [['L',1],['R',-1]] as const){
  const bind='book'+k,X=(x:number)=>bx+d*x;
  // Cover board, its corners rubbed to the bare leather, then the block of leaves with a curved top.
  s.slab([X(HALF/2+.004),by-.0042,bz],[HALF+.004,.0052,TALL+.012],{bevel:.0018,stuff:LEATHER,bind,blend:[WORN,p=>.7*smooth(.112,.126,Math.abs(p.z-bz))*smooth(HALF-.022,HALF,Math.abs(p.x-bx))+.18*noise(p.x*60,p.z*40)]});
  const cuts=[0,.006,.014,.024,.045,.080,.120,.1575],top=cuts.length-1,section=(i:number):[number,number]=>i<=top?[cuts[i],leaf(cuts[i])]:i===top+1?[HALF-.001,-.0012]:[.002,-.0012];
  s.net({nu:top+3,nv:part(s,4),exact:true,closed:true,flip:d<0,ends:[true,true],stuff:PAGE,bind,at:(u,v,out)=>{const [x,y]=section(Math.round(u*(top+3))%(top+3));out.set(X(x),by+y+.0008*Math.sin(v*9+d)*smooth(.05,.16,x),bz+(v-.5)*TALL);},
   shade:p=>mix(.52,1,smooth(.0,.020,Math.abs(p.x-bx))),blend:[[EDGE,p=>Math.max(1-smooth(-.0005,.003,p.y-by),.9*smooth(.996,1,Math.abs(p.z-bz)/(TALL/2)))],[EDGE,p=>.45*smooth(.105,.150,Math.abs(p.x-bx))*smooth(.06,.118,Math.abs(p.z-bz))+.20*noise(p.x*30,p.z*30,2)]]});
  // Ruled lines, and what the guests wrote: every line but the very last. He carries it upside down to himself.
  const over=(x:number)=>by+leaf(Math.abs(x-bx))+.0007,rule=[2,4,5,6,7];
  for(let i=0;i<=LINES;i++)s.net({nu:rule.length-1,nv:1,exact:true,flip:d<0,stuff:RULE,bind,occlusion:.4,at:(u,v,out)=>{const x=cuts[rule[Math.round(u*(rule.length-1))]];out.set(X(x),by+leaf(x)+.0004,bz+FIRST+(i-.5)*STEP+(v-.5)*.0008);}});
  for(let i=0;i<LINES;i++){
   if(d>0&&i===LINES-1)continue;
   // Each guest has a hand of his own: size, slant, haste, ink. The strokes make no letter; at arm's length they are names.
   const left=d>0?bx+.014:bx-HALF+.010,base=bz+FIRST+i*STEP+.0040,size=mix(.0074,.0098,r()),slant=mix(-.12,.30,r()),ink=INKS[Math.floor(r()*INKS.length)],thin=mix(.8,1.25,r());
   const stroke=(x0:number,y0:number,x1:number,y1:number,w:number)=>{const l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l,ny=(x1-x0)/l;s.net({nu:1,nv:1,exact:true,stuff:ink,bind,occlusion:.3,at:(u,v,out)=>{const t=mix(1,.45,v)*w*thin*(u-.5),x=mix(x0,x1,v)+nx*t,y=mix(y0,y1,v)+ny*t;out.set(x,over(x),base-y);}});};
   // Number, name, where from: groups of signs, the names heavier than the rest.
   let x=left+.003*r();for(const [count,scale,gap,strokes] of [[1+Math.round(r()),.55,.010,1],[3+Math.floor(r()*2.4),1,.012,s.detail<1?2:4],[3+Math.floor(r()*3),.78,0,s.detail<1?1:2]] as const){
    for(let n=0;n<count;n++){const h=size*scale*mix(.86,1.08,r()),wide=h*mix(.80,1.0,r()),y=(size-h)*.3+.0008*(r()-.5),q=(a:number,b:number):[number,number]=>[x+wide*a+slant*h*b,y+h*b];
     for(let j=0;j<strokes;j++){const kind=(j+Math.floor(r()*2.2))%5,a=mix(.05,.30,r()),b=mix(.70,1,r()),c=mix(.15,.95,r()),[p0,p1]=kind===0?[q(a,c),q(b,c+.06)]:kind===1?[q(mix(.35,.65,r()),1),q(mix(.35,.6,r()),mix(-.05,.3,r()))]:kind===2?[q(.55,.75*c+.2),q(.02,.02)]:kind===3?[q(.45,.55*c+.2),q(1,.02)]:[q(b,.86),q(b-.05,.08)];stroke(p0[0],p0[1],p1[0],p1[1],.0011);}
     x+=wide+.0016;}
    x+=gap;}
  }
 }
 // The pen lies in the fold, its nib towards the empty line.
 s.limb([[bx-.004,by+.0140,bz-.050],[bx-.004,by+.0150,bz+.030],[bx-.005,by+.0138,bz+.072]],[.0036,.0044,.0034],{around:8,steps:5,stuff:PEN,bind:'book'});
 s.limb([[bx-.005,by+.0138,bz+.071],[bx-.0056,by+.0122,bz+.088]],[.0024,.0005],{around:5,steps:2,stuff:NIB,bind:'book'});
 // One leaf that is loose at the fold: it lies still until the gale at the altar takes hold of it.
 for(const under of [false,true])s.net({nu:5,nv:2,exact:true,flip:under,stuff:PAGE,bind:'leaf',occlusion:.4,at:(u,v,out)=>{const x=u*(HALF-.004);out.set(bx+x,by+leaf(x)-(under?.0028:.0022)-.0016*u,bz+(v-.5)*(TALL-.006));}});
}

const SKIN:Stuff={color:'#b9ae9c',rough:.56,mottle:.25},BONE:Stuff={color:'#a3978a',rough:.58,mottle:.3},NAIL:Stuff={color:'#c2b4a2',rough:.30},FLUSH:Stuff={color:'#a58d7c',rough:.56};
/** Where the wrist is while he carries the book, and the way his fingers point under its cover: for his left hand. */
export const WRIST:Vec=[.204,1.166,.262];
const AHEAD=new THREE.Vector3(-.88,.05,.47).normalize(),THUMB=new THREE.Vector3(.47,0,.88).normalize(),PALM=new THREE.Vector3().crossVectors(AHEAD,THUMB).normalize();
/** The way the forearm comes in. */
const FORE=new THREE.Vector3(-.100,-.024,.230).normalize();
/** Hollows between the tendons on the back of the hand. */
const between=(x:number,a:number)=>smooth(.03,.06,a)*(1-smooth(.085,.10,a))*Math.abs(Math.sin(x*162+1.57))**4;
export const GRIP={ahead:AHEAD,thumb:THUMB,palm:PALM} as const;
/** Long, dry, careful hands. The palm lies under the cover, the fingers along it, the thumb over the edge on the page. */
export function hand(s:Sculpt,k:'L'|'R',d:number){
 const at=(a:number,b:number,c:number,out=new THREE.Vector3())=>{out.set(WRIST[0],WRIST[1],WRIST[2]).addScaledVector(AHEAD,a).addScaledVector(THUMB,b).addScaledVector(PALM,c);out.x*=d;return out;},V=(a:number,b:number,c:number):Vec=>at(a,b,c).toArray() as unknown as Vec,wrist='hand'+k;
 s.bone(wrist+'-fingers',wrist,V(.094,.002,.001));s.bone(wrist+'-tips',wrist+'-fingers',V(.141,.002,-.001));s.bone(wrist+'-thumb',wrist,V(.024,.026,.004));
 // Measures along its length: half width, half thickness, shift towards the thumb. The first rows lie in the cuff and
 // follow the forearm, which comes in at an angle; the hand grows out of them.
 const rows:readonly (readonly [number,number,number,number])[]=[[-.050,.0245,.0195,0],[-.026,.0242,.0190,0],[-.009,.0250,.0192,0],[.008,.0285,.0192,.001],[.024,.0345,.0174,.003],[.044,.0398,.0162,.003],[.064,.0415,.0148,.001],[.080,.0415,.0132,0],[.094,.0408,.0112,0],[.105,.0385,.0092,-.0005],[.1145,.0345,.0066,-.001]];
 const knuckles=[[.0300,.094],[.0100,.099],[-.0098,.095],[-.0282,.086]] as const,sideK=new THREE.Vector3(),palmK=new THREE.Vector3(),mid=new THREE.Vector3();
 // Columns run along the fingers and the webs between them, so that every finger leaves the palm out of a ridge of its own.
 const lanes=s.detail<1?[1,.5,0,-.47,-1]:[1,.735,.49,.245,.005,-.24,-.465,-.69,-1],half=lanes.length-1,nu=half*2,lane=(u:number)=>{const i=Math.round(u*nu)%nu;return {f:i<=half?lanes[i]:lanes[nu-i],palm:i<=half?1:-1};};
 const along=(p:THREE.Vector3)=>(p.x*d-WRIST[0])*AHEAD.x+(p.y-WRIST[1])*AHEAD.y+(p.z-WRIST[2])*AHEAD.z;
 s.net({nu,nv:rows.length-1,exact:true,closed:true,flip:d>0,ends:[false,true],stuff:SKIN,bind:(p,_u,v)=>{const a=rows[Math.round(v*(rows.length-1))][0],t=smooth(.078,.104,a),w=smooth(-.046,.040,a);return [['fore'+k,1-w],[wrist,w*(1-t)],[wrist+'-fingers',w*t]];},
  at:(u,v,out)=>{const [a,w,h,m]=rows[Math.round(v*(rows.length-1))],{f,palm}=lane(u),x=(Math.abs(f)<1?f*Math.max(w,.0408*smooth(.085,.10,a)):f*w)+m,round=Math.sqrt(Math.max(0,1-Math.abs(f)**2.5)),web=smooth(.088,.112,a);
   let y=palm*h*mix(round,.42*round+.58*Math.max(0,...knuckles.map(([kx])=>Math.sqrt(Math.max(0,1-((x-kx)/.0098)**2)))),web);const little=1-.016*smooth(.0,-.034,x)*smooth(.06,.10,a)/.1145;
   // Back of the hand (towards the floor here): tendons and knuckles. Inside: the balls of thumb and little finger, a hollow between.
   if(palm<0&&round>0)for(const [kx,ka] of knuckles)y-=.0030*mound(x,a,kx*mix(.60,1,smooth(.02,.09,a)),.058,.0060,.050)+.0036*mound(x,a,kx,ka-.006,.0085,.015);else if(round>0)y+=.0085*mound(x,a,.021,.032,.018,.036)+.0040*mound(x,a,-.024,.034,.016,.036)-.0052*mound(x,a,-.004,.058,.018,.030)+.0028*mound(x,a,0,.090,.040,.013);
   const lead=smooth(.012,-.012,a);mid.copy(AHEAD).lerp(FORE,lead).normalize();sideK.copy(THUMB).addScaledVector(mid,-THUMB.dot(mid)).normalize();palmK.crossVectors(mid,sideK).normalize();
   out.set(WRIST[0],WRIST[1],WRIST[2]).addScaledVector(mid,a*little).addScaledVector(sideK,x).addScaledVector(palmK,y);out.x*=d;},
  shade:(p,u)=>{const {f,palm}=lane(u),a=along(p),x=f*.041;return palm>0?1-.16*line(x,a,[[.034,.082],[.010,.074],[-.012,.080],[-.034,.074]],.0075)-.18*line(x,a,[[.034,.078],[.012,.062],[.004,.030],[.006,.010]],.0075):1-.10*between(x,a);},
  blend:[[BONE,(p,u)=>{const a=along(p),{f,palm}=lane(u);return palm<0?.6*smooth(.082,.092,a)*(1-smooth(.100,.110,a))*(1-Math.abs(f)**4):.35*smooth(.02,0,a);}],[FLUSH,(p,u)=>{const {f,palm}=lane(u),x=f*.041,a=along(p);return palm>0?.35*Math.max(mound(x,a,.022,.032,.020,.036),mound(x,a,-.024,.036,.018,.040),mound(x,a,0,.094,.042,.016)):0;}]]});
 // A finger is a row of rings: bony at the joints, soft between them, round at its end. `up` is the side of the nail.
 const RINGS=[[0,0,1.10],[0,.40,.97],[0,.78,.96],[1,0,1.10],[1,.38,.94],[1,.78,.90],[2,0,.99],[2,.40,.94],[2,.74,.86],[2,.93,.60],[2,1,.22]] as const,ROWS=RINGS.filter((_,j)=>s.detail>=1||![1,4,7].includes(j)),p0=new THREE.Vector3(),p1=new THREE.Vector3(),way=new THREE.Vector3(),side=new THREE.Vector3(),top=new THREE.Vector3();
 const digit=(points:readonly THREE.Vector3[],r:number,up:THREE.Vector3,bind:Bind,on:string)=>{
  const row=(j:number)=>{const [seg,t,k]=ROWS[j];p0.copy(points[seg]).lerp(points[seg+1],t);way.copy(points[seg+1]).sub(points[seg]);if(t<.2&&seg)way.add(p1.copy(points[seg]).sub(points[seg-1]));way.normalize();side.crossVectors(up,way).normalize();top.crossVectors(way,side);return k*r;},nu=part(s,7,5);
  s.net({nu,nv:ROWS.length-1,exact:true,closed:true,ends:[false,true],stuff:SKIN,bind,at:(u,v,out)=>{const j=Math.round(v*(ROWS.length-1)),k=row(j),a=u*Math.PI*2,c=Math.cos(a),tip=ROWS[j][0]===2&&ROWS[j][1]>.3,pad=tip&&ROWS[j][1]<.9?1+.14*Math.max(0,-c):1;out.copy(p0).addScaledVector(side,Math.sin(a)*k*(tip?1.04:1)).addScaledVector(top,c*k*pad*(tip?.92:1));},
   blend:[BONE,(_p,u,v)=>{const j=Math.round(v*(ROWS.length-1));return (ROWS[j][1]===0&&ROWS[j][0]?.6:.12)*(.5+.5*Math.cos(u*Math.PI*2));}]});
  s.net({nu:3,nv:s.detail<1?1:3,exact:true,stuff:NAIL,bind:on,at:(u,v,out)=>{const from=.48,t=mix(from,.985,v);p0.copy(points[2]).lerp(points[3],t);way.copy(points[3]).sub(points[2]).normalize();side.crossVectors(up,way).normalize();top.crossVectors(way,side);const a=(u-.5)*2.0,k=r*mix(.93,.80,v);out.copy(p0).addScaledVector(side,Math.sin(a)*k*(1-.30*Math.max(0,v-.6)*2)).addScaledVector(top,Math.cos(a)*k*mix(.93,.80,v)+.0004);}});
 };
 const back=PALM.clone().negate();back.x*=d;
 for(let i=0;i<4;i++){
  const [b,a]=knuckles[i],r=[.0080,.0084,.0080,.0068][i],l=[[.046,.028,.024],[.052,.033,.025],[.047,.030,.024],[.036,.023,.021]][i],fan=(1.5-i)*.06,bends=[.06+.03*i,.11+.05*i,.12];let x=a-.006,y=b,z=-.0010,rise=[-.05,-.03,.0,.04][i];const points=[at(x,y,z)];
  for(let j=0;j<3;j++){rise+=j?bends[j]:0;x+=Math.cos(rise)*l[j];z+=Math.sin(rise)*l[j]*(j?1:.6);y+=fan*l[j];points.push(at(x,y,z));}
  const cut=a+l[0]*.92;digit(points,r,back,p=>{const q=(p.x*d-WRIST[0])*AHEAD.x+(p.y-WRIST[1])*AHEAD.y+(p.z-WRIST[2])*AHEAD.z,t=smooth(cut-.010,cut+.010,q);return [[wrist+'-fingers',1-t],[wrist+'-tips',t]];},wrist+'-tips');
 }
 digit([at(.016,.020,.002),at(.050,.047,.020),at(.080,.045,.0400),at(.112,.033,.0435)],.0100,PALM.clone().multiply(new THREE.Vector3(d,1,1)).addScaledVector(THUMB.clone().multiply(new THREE.Vector3(d,1,1)),.35).normalize(),p=>{const b=(p.x*d-WRIST[0])*THUMB.x+(p.y-WRIST[1])*THUMB.y+(p.z-WRIST[2])*THUMB.z,t=smooth(.022,.038,b);return [[wrist,1-t],[wrist+'-thumb',t]];},wrist+'-thumb');
}

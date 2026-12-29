import {ALL,NY,NZ,PX,NX,PY,flowing,slack,type Craft,type Pose,type V} from '../rooms/craft.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Dressing} from './frame.ts';

/** What a place makes its things of: only stuffs that its walls and lamps are drawn with already, so that a full room costs triangles and hardly a call. */
export type Stuff={/** Frames and legs. */wood:MaterialKey;/** Broad boards. */board:MaterialKey;metal:MaterialKey;bright:MaterialKey;/** The colour of the house, painted or woven. */tint:MaterialKey;cloth:MaterialKey;linen:MaterialKey;paper:MaterialKey;dark:MaterialKey;glow:MaterialKey};
export type Hand={d:Dressing;s:Stuff};
/** A thing that stands with its back at +dp/2 and is looked at from −z. */
export type Piece=(h:Hand,c:Craft,w:number,dp:number,tall:number)=>void;
const SIDES=PX|NX,SHOWN=ALL&~NY,FACE=NZ|SIDES|PY;
const n=(c:Craft,many:number,few:number)=>c.fine?many:few;

/** A round flat thing that is seen from the front: a plate, a dial, a target. */
export const round=(c:Craft,x:number,y:number,z:number,r:number,key:MaterialKey,sides=n(c,16,9))=>c.lathe([[r,.0],[0,.0]],sides,key,{x,y,z,rx:-Math.PI/2});
/** The same on the floor. */
export const puddle=(c:Craft,x:number,y:number,z:number,r:number,key:MaterialKey,sides=n(c,18,10))=>c.lathe([[r,y],[0,y]],sides,key,{x,z});
/** A sheet lying on the floor. */
export const lying=(c:Craft,x:number,z:number,w:number,d:number,ry:number,key:MaterialKey,y=.008)=>c.pose({x,y,z,ry},()=>c.box(0,0,0,w,.002,d,key,PY));

const jar=(c:Craft,x:number,y:number,z:number,r:number,h:number,key:MaterialKey,lid:MaterialKey)=>{c.lathe([[r*.8,0],[r,h*.18],[r,h*.68],[r*.62,h*.84]],n(c,9,6),key,{x,y,z});c.lathe([[r*.70,h*.84],[r*.70,h],[0,h]],n(c,8,5),lid,{x,y,z});};
const mask=(c:Craft,x:number,y:number,z:number,k:number,key:MaterialKey,dark:MaterialKey,rz=0)=>c.pose({x,y,z,rz,scale:k},()=>{
  c.lathe([[.115,0],[.10,.035],[.05,.062],[0,.068]],n(c,12,7),key,{rx:-Math.PI/2});for(const s of [-1,1])c.box(s*.042,.02,-.058,.038,.016,.01,dark,NZ);c.box(0,-.05,-.055,.05,.012,.012,dark,NZ);});
export type Goods='boxes'|'jars'|'books'|'reels'|'hats'|'masks'|'bottles'|'tins'|'rolls'|'lamps'|'cases'|'balls'|'folded'|'stones';
/** A row of goods on a board `w` wide and `d` deep, no higher than `h`. One place in it is empty where all others are full. */
export function row({d:r,s}:Hand,c:Craft,what:Goods,w:number,y:number,d:number,h:number,share=1){
  const step={boxes:.34,jars:.21,books:.052,reels:.24,hats:.36,masks:.30,bottles:.13,tins:.18,rolls:.17,lamps:.30,cases:.40,balls:.24,folded:.42,stones:.26}[what]*(c.fine?1:1.7),count=Math.max(1,Math.floor(w/step)),gap=Math.floor(r.random()*count);
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*(w/count),v=r.random(),u=r.random();if(i===gap||v>share)continue;const k=.62+.36*u,a=w/count;
    if(what==='boxes'){c.pose({x,y:y+h*k/2,z:(v-.5)*.04,ry:(v-.5)*.16},()=>{c.box(0,0,0,a*.86,h*k,d*.8,v<.35?s.tint:v<.7?s.wood:s.paper,FACE);if(c.fine)c.box(0,h*k*.12,-d*.41,a*.3,h*k*.24,.006,v<.7?s.paper:s.dark,NZ);});}
    else if(what==='jars')jar(c,x,y,(v-.5)*.06,a*.40,h*(.66+.3*u),v<.6?s.linen:s.tint,s.dark);
    else if(what==='books'){const lean=i===gap+1?.28:0;c.pose({x,y,rz:lean},()=>c.box(0,h*(.72+.24*u)/2,-.02,a*.88,h*(.72+.24*u),d*.72,v<.4?s.tint:v<.75?s.dark:s.wood,NZ|SIDES|PY));}
    else if(what==='reels'){c.lathe([[a*.44,0],[a*.44,.02],[a*.2,.02],[a*.2,h*.5],[a*.44,h*.5],[a*.44,h*.5+.02],[0,h*.5+.02]],n(c,10,6),v<.5?s.metal:s.wood,{x,y});}
    else if(what==='hats')c.lathe([[a*.46,0],[a*.44,.015],[a*.27,.03],[a*.25,h*.62*(.7+.4*u)],[0,h*.64*(.7+.4*u)]],n(c,12,7),v<.4?s.tint:v<.75?s.dark:s.linen,{x,y});
    else if(what==='masks')mask(c,x,y+h*.46,-.03,.95,v<.7?s.paper:s.tint,s.dark,(v-.5)*.2);
    else if(what==='bottles')c.lathe([[a*.34,0],[a*.34,h*.5],[a*.13,h*.66],[a*.13,h*(.78+.16*u)],[0,h*(.78+.16*u)]],n(c,7,5),v<.5?s.dark:v<.8?s.metal:s.linen,{x,y,z:(v-.5)*.08});
    else if(what==='tins')c.lathe([[a*.42,0],[a*.42,h*.6*(.7+.4*u)],[0,h*.6*(.7+.4*u)]],n(c,9,6),v<.45?s.tint:v<.8?s.metal:s.bright,{x,y,z:(v-.5)*.05});
    else if(what==='rolls')for(let j=0;j<(c.fine?2:1);j++){c.pose({x:x+j*a*.5-(j?.0:0),y:y+a*.40+j*a*.70,z:0,rx:Math.PI/2},()=>c.lathe([[a*.40,-d*.42],[a*.40,d*.42]],n(c,8,5),v<.5?s.linen:s.tint));round(c,x+j*a*.5,y+a*.40+j*a*.70,-d*.42,a*.40,s.paper,n(c,8,5));}
    else if(what==='lamps'){c.lathe([[.075,0],[.075,.05],[.05,.06]],n(c,8,5),s.metal,{x,y});c.lathe([[.045,.06],[.058,.11],[.045,.17]],n(c,8,5),i===gap-1?s.glow:s.linen,{x,y});c.lathe([[.052,.17],[.03,.21],[0,.215]],n(c,8,5),s.metal,{x,y});if(c.fine)for(const e of [-1,1])c.box(x+e*.068,y+.13,0,.008,.17,.008,s.metal,NZ|SIDES);}
    else if(what==='cases')c.pose({x,y:y+h*.45,rx:.08},()=>{c.box(0,0,0,a*.7,h*.9,d*.35,v<.6?s.dark:s.wood,FACE);c.box(0,h*.05,-d*.18,.09,.02,.02,s.bright,NZ|PY);});
    else if(what==='balls'){const q=a*.38;c.lathe([[q*.5,q*.13],[q*.95,q*.68],[q*.95,q*1.32]],n(c,9,6),s.tint,{x,y});c.lathe([[q*.95,q*1.32],[q*.5,q*1.87],[0,q*2]],n(c,9,6),s.paper,{x,y});}
    else if(what==='folded')for(let j=0;j<Math.max(1,Math.round(h/.09*k));j++)c.pose({x,y:y+.035+j*.068,ry:(v-.5)*.12*(j%2?1:-1)},()=>c.box(0,0,0,a*.82,.06,d*.78,([s.linen,s.cloth,s.tint] as const)[(i+j)%3],FACE));
    else c.lathe([[a*.30,0],[a*.42,h*.16],[a*.30,h*.36*(.7+.5*u)],[0,h*.42*(.7+.5*u)]],5,v<.6?s.dark:s.metal,{x,y,ry:v*3});
  }
}
/** An open rack of boards with goods on them. */
export const shelf=(goods:readonly Goods[],back=false,share=.94):Piece=>(h,c,w,dp,tall)=>{
  const {s}=h,rows=Math.max(1,Math.round((tall-.1)/.46)),gap=(tall-.08)/rows,e=.045;
  for(const a of [-1,1])for(const b of c.fine?[-1,1]:[-1])c.box(a*(w/2-e/2),tall/2,b*(dp/2-e/2),e,tall,e,s.wood,SHOWN);if(back)c.box(0,tall/2,dp/2-.01,w-.02,tall-.04,.012,s.board,NZ);
  for(let i=0;i<=rows;i++){const y=.08+i*gap-(i===rows?.03:0);c.box(0,y,0,w-.01,.026,dp-.01,s.board,NZ|PY|(i>2?NY:0)|SIDES);if(i<rows)row(h,c,goods[(i+Math.floor(h.d.random()*2))%goods.length],w-.16,y+.013,dp-.06,Math.min(gap-.07,.40),share);}
};
/** A chest of drawers up to the hip or a card index up to the head; one drawer stands open, and it is empty. */
export const drawers=(across:number,down:number,key:'wood'|'metal'|'tint'='wood'):Piece=>({d,s},c,w,dp,tall)=>{
  const body=s[key],cols=across,rows=c.fine?down:Math.ceil(down*.6),open=Math.floor(d.random()*cols*rows),dw=(w-.06)/cols,dh=(tall-.10)/rows;c.box(0,tall/2,.02,w,tall,dp-.04,body,FACE);
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const x=-w/2+.03+(i+.5)*dw,y=.06+(j+.5)*dh,on=i*rows+j===open,out=on?.17:0;
    if(on){c.box(x,y,-dp/2-.0+.022,dw-.03,dh-.03,.006,s.dark,NZ);for(const e of [-1,1])c.box(x+e*(dw/2-.03),y-.02,-dp/2-out/2+.03,.012,dh*.62,out,body,SIDES|PY);}
    c.box(x,y,-dp/2-out+.012,dw-.022,dh-.022,.018,key==='wood'?s.board:body,FACE|NY);c.box(x,y+dh*.08,-dp/2-out-.004,Math.min(.12,dw*.4),.018,.018,s.bright,NZ|PY);if(c.fine&&dh>.16)c.box(x,y+dh*.26,-dp/2-out+.002,Math.min(.10,dw*.4),.035,.004,s.paper,NZ);}
};
/** A row of narrow doors, one of them ajar on the dark. */
export const lockers=(key:'metal'|'tint'|'linen'='metal'):Piece=>({d,s},c,w,dp,tall)=>{
  const k=Math.max(2,Math.round(w/.38)),a=w/k,open=Math.floor(d.random()*k);c.box(0,tall/2+.03,.02,w,tall-.06,dp-.04,s[key],FACE);c.box(0,.03,.04,w-.04,.06,dp-.10,s.dark,NZ);
  for(let i=0;i<k;i++){const x=-w/2+(i+.5)*a;if(i===open){c.box(x,tall/2+.03,-dp/2+.016,a-.03,tall-.12,.006,s.dark,NZ);c.pose({x:x-a/2+.015,y:tall/2+.03,z:-dp/2+.01,ry:1.05},()=>c.box(a/2-.015,0,0,a-.03,tall-.12,.016,s[key]));continue;}
    c.box(x,tall/2+.03,-dp/2+.008,a-.018,tall-.10,.018,s[key],NZ|SIDES|PY);for(let j=0;j<n(c,3,1);j++)c.box(x,tall-.24-j*.045,-dp/2-.002,a*.5,.012,.004,s.dark,NZ);c.box(x+a*.32,tall*.52,-dp/2-.008,.022,.09,.022,s.bright,NZ|SIDES);}
};
/** Trunks one upon the other, corded and labelled for a journey. */
export const trunks:Piece=({d,s},c,w,dp,tall)=>{
  let y=0,k=0;while(y<tall-.2){const v=d.random(),h=Math.min(.24+.22*v,tall-y),a=w*(1-.13*k)*(.86+.14*d.random()),b=dp*(.94-.06*k),key=([s.dark,s.wood,s.tint] as const)[(k+Math.floor(v*3))%3];
    c.pose({x:(d.random()-.5)*(w-a)*.8,y,z:(dp-b)*.25,ry:(v-.5)*.10},()=>{c.box(0,h/2,0,a,h-.012,b,key,SHOWN);for(const e of [-.33,.33])c.box(e*a,h/2,0,.055,h,b+.014,s.bright,NZ|PY|SIDES);c.box(0,h*.72,-b/2-.002,a,.012,.008,s.dark,NZ);c.box(0,h*.70,-b/2-.012,.10,.08,.022,s.bright,NZ|PY|SIDES);
      for(const e of c.fine?[-1,1]:[])c.box(e*a*.5,h*.5,-b*.5,.05,.05,.05,s.metal);if(c.fine){c.box(-a*.17,h*.38,-b/2-.004,.13,.085,.004,s.paper,NZ);c.box(a*.16,h*.32,-b/2-.004,.09,.09,.004,v<.5?s.tint:s.paper,NZ);}});y+=h;k++;}
};
/** Boxes of slats, not two of them quite straight. */
export const crates:Piece=({d,s},c,w,dp,tall)=>{
  const across=Math.max(1,Math.round(w/.62));for(let i=0;i<across;i++){let y=0;const high=tall*(i%2?.62:1);while(y<high-.18){const h=Math.min(.42,high-y),a=w/across*.90,b=dp*.9,x=-w/2+(i+.5)*w/across,v=d.random();
    c.pose({x,y,z:.02,ry:(v-.5)*.14},()=>{const slats=n(c,4,2);c.box(0,h/2,0,a-.03,h-.04,b-.03,s.dark,FACE);for(let j=0;j<slats;j++)for(const e of c.fine?[-1,0,1]:[0]){const yy=(j+.5)*h/slats;if(e)c.box(e*(a/2-.008),yy,0,.018,h/slats-.022,b,s.board,SIDES|NZ);else c.box(0,yy,-b/2+.008,a,h/slats-.022,.018,s.board,NZ);}for(const e of [-1,1])c.box(e*(a/2-.04),h/2,-b/2-.006,.055,h-.01,.02,s.wood,NZ|SIDES);
      if(y+h>=high-.2){if(v<.5)c.box(0,h-.008,0,a,.016,b,s.board,PY|NZ);else for(let j=0;j<n(c,5,2);j++)c.pose({x:(d.random()-.5)*a*.6,y:h-.03,z:(d.random()-.5)*b*.5,ry:d.random()*3},()=>c.box(0,0,0,a*.42,.05,.10,s.linen));}});y+=h;}}
};
/** Full sacks leaning into one another. */
export const sacks=(key:'linen'|'cloth'='linen'):Piece=>({d,s},c,w,dp,tall)=>{
  const k=Math.max(2,Math.round(w/.42));for(let j=0;j<(tall>.8?2:1);j++)for(let i=0;i<k-j;i++){const v=d.random(),r=Math.min(.24,dp*.46);c.pose({x:(i-(k-j-1)/2)*(w/k),y:j*.40,z:.03+(v-.5)*.06,ry:v*6,rz:(v-.5)*.22},()=>c.lathe([[r*.8,0],[r,.10],[r*.96,.30],[r*.62,.46],[r*.26,.54],[r*.38,.62],[r*.1,.61]],n(c,10,6),s[key]));if(c.fine)c.hoop(r*.27,.012,s.dark,{x:(i-(k-j-1)/2)*(w/k),y:j*.40+.54,z:.03+(v-.5)*.06},8,3);}
};
/** Clothes on a rail, packed so closely that nobody could stand among them; one hanger is bare and still far from the others. */
export const rail=(keys:readonly (keyof Stuff)[]):Piece=>({d,s},c,w,dp,tall)=>{
  for(const e of [-1,1]){c.pole([e*(w/2-.03),0,0],[e*(w/2-.03),tall,0],.02,s.metal);c.box(e*(w/2-.03),.03,0,.06,.06,dp*.9,s.metal,SHOWN);}c.pole([-w/2,tall-.02,0],[w/2,tall-.02,0],.017,s.metal);c.box(0,tall+.05,0,w,.02,dp*.8,s.board);
  const k=Math.round(w/(c.fine?.105:.24)),bare=k-2;for(let i=0;i<k;i++){const x=-w/2+.10+(w-.2)*i/(k-1),v=d.random();if(i===bare-1)continue;
    c.limb([[x,tall-.02,0],[x,tall-.10,.0]],.006,3,s.metal,false);if(i===bare){c.bar([x,tall-.17,-.18],[x,tall-.10,0],.012,.012,s.wood);c.bar([x,tall-.17,.18],[x,tall-.10,0],.012,.012,s.wood);continue;}
    const long=.62+.5*v,key=s[keys[Math.floor(d.random()*keys.length)]],half=dp*.42;
    // Shoulders, then the fall of the cloth: folds that grow wider towards the hem.
    c.sheet(n(c,6,3),n(c,3,2),(u,q)=>{const a=(u-.5)*2,sh=Math.min(1,q*4);return [x+(c.fine?.028:.05)*Math.sin(u*17+i*2.1)*(.3+q),tall-.10-.07*Math.abs(a)*(1-q)-q*long,a*half*(.86+.14*q)*(.75+.25*sh)];},key);
    if(c.fine&&i%3===0)c.box(x,tall-.16-long*.45,-half*.93,.05,.03,.02,s.bright);}
  row({d,s},c,'boxes',w-.2,tall+.06,dp*.7,.22,.7);
};
/** A bench along the wall and what is left on it and under it. */
export const bench=(under:'shoes'|'boxes'|'none'='shoes',key:'board'|'tint'|'cloth'='board'):Piece=>({d,s},c,w,dp)=>{
  c.box(0,.44,0,w,.05,dp,s[key]);for(let i=0,k=Math.max(2,Math.round(w/1.0)+1);i<k;i++)c.box(-w/2+.08+(w-.16)*i/(k-1),.21,0,.06,.42,dp*.86,s.wood,NZ|SIDES);c.box(0,.16,.05,w-.14,.03,.04,s.wood,NZ|PY);
  if(under==='shoes'){const k=Math.round(w/(c.fine?.30:.6)),odd=Math.floor(d.random()*k);
    // Heels to the room, as nobody puts off shoes; of one pair there is a single shoe.
    for(let i=0;i<k;i++)for(const e of i===odd?[-1]:[-1,1])c.pose({x:-w/2+.18+(w-.36)*i/Math.max(1,k-1)+e*.05,z:-dp*.30,ry:(d.random()-.5)*.12},()=>shoe(c,i%3?s.dark:s.tint,s.wood));}
  else if(under==='boxes')row({d,s},c,'boxes',w-.3,.0,dp*.7,.30);
  const x=(d.random()-.5)*w*.5;c.pose({x,y:.465,ry:.2},()=>{c.box(0,.02,0,.30,.04,.22,s.linen,SHOWN);c.box(.02,.055,.01,.26,.03,.20,s.cloth,SHOWN);});
};
/** A shoe with its toe towards +z. */
export function shoe(c:Craft,key:MaterialKey,sole:MaterialKey){c.box(0,.012,0,.085,.024,.26,sole,SHOWN);c.sheet(n(c,4,2),2,(u,v)=>{const a=u*Math.PI,k=v<.4?.8:v<.8?1:.55;return [Math.cos(a)*.042*k,.022+Math.sin(a)*(v<.4?.085:v<.8?.06:.03),-.12+v*.25];},key,true);c.box(0,.055,-.115,.07,.075,.02,key,SHOWN);}
/** A table to work at, with its drawer, and on it whatever was being done. */
export const desk=(on:readonly Goods[],lit=false):Piece=>(h,c,w,dp,tall)=>{
  const {d,s}=h,y=Math.min(.78,tall);c.box(0,y-.025,0,w,.05,dp,s.board);for(const a of [-1,1])for(const b of [-1,1])c.box(a*(w/2-.07),(y-.05)/2,b*(dp/2-.07),.07,y-.05,.07,s.wood,NZ|SIDES);c.box(0,y-.10,-dp/2+.05,w-.2,.10,.03,s.wood,NZ|NY);c.box(w*.2,y-.10,-dp/2+.03,.08,.02,.02,s.bright,NZ|PY);
  if(on.length){c.pose({x:-w*.26,z:dp*.18},()=>row(h,c,on[0],w*.42,y,dp*.4,Math.min(.30,Math.max(.2,tall-y))));if(on[1])c.pose({x:w*.28,z:dp*.2},()=>row(h,c,on[1],w*.34,y,dp*.36,.24));}
  c.pose({x:w*.08,y:y+.004,z:-dp*.16,ry:d.random()*.5-.25},()=>{c.box(0,.004,0,.34,.006,.24,s.paper,PY);for(let i=0;i<n(c,5,2);i++)c.box(-.02,.009,-.08+i*.04,.24,.002,.008,s.dark,PY);c.box(.21,.012,.02,.012,.012,.17,s.wood,PY|SIDES);});
  if(lit){c.lathe([[.07,0],[.02,.02],[.012,.26]],n(c,8,5),s.metal,{x:-w*.40,y,z:-dp*.12});c.lathe([[.11,.24],[.05,.36],[0,.37]],n(c,10,6),s.tint,{x:-w*.40,y,z:-dp*.12});}
  // The chair is pushed back as somebody does who only wants to look who is there.
};
/** A chair, its seat 45 cm high, looking towards −z. */
export function chair(c:Craft,at:Pose,key:MaterialKey,frame:MaterialKey){c.pose(at,()=>{c.box(0,.445,0,.40,.035,.39,key);for(const a of [-1,1]){c.box(a*.18,.215,-.17,.03,.43,.03,frame,SHOWN);c.box(a*.18,.44,.18,.03,.88,.03,frame,SHOWN);}for(const y of c.fine?[.60,.80]:[.76])c.box(0,y,.185,.35,.09,.02,key);if(c.fine)c.box(0,.20,0,.36,.02,.02,frame,NZ|PY);});}
export function stool(c:Craft,at:Pose,key:MaterialKey,frame:MaterialKey,h=.45){c.pose(at,()=>{c.lathe([[.15,h-.04],[.165,h-.02],[.16,h],[0,h]],n(c,12,7),key);for(let i=0;i<3;i++){const a=i*2.094;c.pole([Math.cos(a)*.18,0,Math.sin(a)*.18],[Math.cos(a)*.09,h-.03,Math.sin(a)*.09],.014,frame,n(c,5,4));}});}
/** Poles, boards and frames that wait for something, against the wall. */
export const leaning=(what:'planks'|'poles'|'frames'|'ladder'):Piece=>({d,s},c,w,dp,tall)=>{
  const tip=(h:number)=>Math.asin(Math.min(.9,(dp-.08)/h))*.86;
  if(what==='ladder'){c.pose({z:-dp/2+.05,rx:tip(tall)},()=>{for(const e of [-1,1])c.box(e*.20,tall/2,0,.05,tall,.03,s.wood,SHOWN);for(let i=1;i<tall/.30;i++)c.box(0,i*.30-.04,0,.36,.03,.03,s.wood);});if(w>.95)c.pose({x:.42,z:dp*.12,rx:tip(1.2)},()=>c.box(0,.6,0,.20,1.2,.03,s.board,SHOWN));return;}
  if(what==='frames'){for(let i=0;i<n(c,4,2);i++){const a=w*(.52+.4*d.random()),h=tall*(.55+.42*d.random());c.pose({x:(d.random()-.5)*(w-a),z:-dp/2+.06+i*.055,rx:tip(h)*.8},()=>{for(const e of [-1,1]){c.box(e*(a/2-.03),h/2,0,.06,h,.035,s.bright,SHOWN);c.box(0,e>0?h-.03:.03,0,a-.12,.06,.035,s.bright,NZ|PY|NY);}c.box(0,h/2,.012,a-.12,h-.12,.004,i?s.linen:s.dark,NZ);});}return;}
  const k=Math.round(w/(what==='planks'?.17:.11)*(c.fine?1:.6));for(let i=0;i<k;i++){const v=d.random(),h=tall*(.72+.27*v),x=-w/2+.08+(w-.16)*i/Math.max(1,k-1);c.pose({x,z:-dp/2+.06+.10*d.random(),rx:tip(h)*.95,rz:(v-.5)*.09},()=>{if(what==='planks')c.box(0,h/2,0,.12+.05*v,h,.028,v<.6?s.board:s.wood,SHOWN);else c.pole([0,0,0],[0,h,0],.018+.01*v,v<.5?s.wood:v<.8?s.metal:s.bright,n(c,6,4));});}
};
/** Tools on nails, each with its outline painted on the board behind it. Of one there is only the outline. */
export const toolboard:Piece=({d,s},c,w,_dp,tall)=>{
  c.box(0,tall/2,.012,w,tall,.024,s.board,NZ|SIDES|PY|NY);const k=Math.max(3,Math.floor(w/(c.fine?.24:.42))),lost=Math.floor(d.random()*k);
  for(let i=0;i<k;i++){const x=-w/2+(i+.5)*w/k,v=d.random(),h=tall*(.42+.34*v),top=tall*.88,kind=Math.floor(d.random()*4),draw=(key:MaterialKey,z:number,grow:number)=>{
      c.box(x,top-h/2,z,.028+grow,h+grow,.018,grow?key:s.wood,NZ|SIDES);if(kind===0)c.box(x,top-h+.03,z,.17+grow,.06+grow,.03,key,NZ|SIDES|NY|PY);else if(kind===1)c.box(x,top-h+.05,z,.11+grow,.15+grow,.02,key,NZ|SIDES|NY);else if(kind===2)c.hoop(.065,.012+grow/2,key,{x,y:top-h-.05,z,rx:Math.PI/2},n(c,12,8),n(c,5,3));else{c.pose({x,y:top-h+.02,z,rz:.5},()=>c.box(.04,0,0,.18+grow,.03+grow,.02,key,NZ|SIDES|NY|PY));}};
    if(i===lost)draw(s.paper,-.003,.022);else{draw(s.metal,-.025,0);}c.box(x,top+.02,-.02,.012,.012,.05,s.metal,NZ|SIDES|PY);}
};
/** Bills pasted on the wall one over the other. All of them show the same evening; one is turned to the wall. */
export const bills:Piece=({d,s},c,w,_dp,tall)=>{
  const k=Math.max(1,Math.round(w/.72)),back=k>1?Math.floor(d.random()*k):-1;for(let i=0;i<k;i++){const a=w/k*.90,h=tall*(.80+.18*d.random()),v=d.random();c.pose({x:-w/2+(i+.5)*w/k,y:tall/2+(v-.5)*.08,z:-.004*(i%2)-.004,rz:(v-.5)*.08},()=>{
      c.box(0,0,0,a,h,.006,s.paper,NZ);if(i===back)return;const z=-.007;c.box(0,h*.40,z,a*.86,h*.11,.004,s.tint,NZ);c.box(0,-h*.42,z,a*.86,h*.07,.004,s.dark,NZ);
      if(v<.5){round(c,0,h*.02,z,a*.33,s.tint,n(c,16,9));round(c,0,h*.02,z-.004,a*.21,s.paper,n(c,14,8));c.pose({y:h*.02,z:z-.007,rz:.78},()=>c.box(0,0,0,a*.16,a*.16,.002,s.dark,NZ));}
      else{for(let j=-2;j<=2;j++)c.pose({y:-h*.20,z,rz:j*.36},()=>c.box(0,h*.26,0,a*.075,h*.36,.004,j%2?s.dark:s.tint,NZ));round(c,0,-h*.20,z-.004,a*.16,s.dark,n(c,12,8));}
      for(let j=0;j<n(c,2,0);j++)c.box(0,-h*(.30+j*.045),z,a*(.62-j*.2),h*.016,.003,s.dark,NZ);});}
};
/** Looking-glasses that show nothing, under cloth but for one. */
export const mirrors:Piece=({d,s},c,w,dp,tall)=>{
  const k=Math.max(2,Math.round(w/.78)),bare=Math.floor(d.random()*k);for(let i=0;i<k;i++){const a=w/k*.84,x=-w/2+(i+.5)*w/k,h=tall*(.84+.15*d.random());c.pose({x,z:-dp/2+.10,rx:.10},()=>{for(const e of [-1,1]){c.box(e*(a/2-.03),h/2,0,.06,h,.05,s.bright,SHOWN);c.box(0,e>0?h-.03:.06,0,a-.12,.06,.05,s.bright,NZ|PY);}c.box(0,h/2,.008,a-.12,h-.12,.004,s.metal,NZ);
      if(i!==bare)c.sheet(n(c,8,4),n(c,4,2),(u,v)=>{const q=(u-.5)*(a+.10);return [q+.02*Math.sin(v*5+i),h+.03-v*(h*.90+.07*Math.sin(u*7+i)),-.045-.028*(1+Math.sin(u*19+i*1.7))*(.25+v)];},i%2?s.linen:s.cloth);});}
};
/** A gathered curtain before something that is not there. */
export const curtain:Piece=({d,s},c,w,_dp,tall)=>{
  c.pole([-w/2,tall-.03,-.06],[w/2,tall-.03,-.06],.018,s.bright);const part=.2+.35*d.random(),run=(x0:number,x1:number,key:MaterialKey)=>c.sheet(n(c,Math.max(6,Math.round((x1-x0)*13)),6),n(c,3,2),(u,v)=>[x0+(x1-x0)*u,tall-.04-v*(tall-.06),-.07-.045*Math.sin(u*(x1-x0)*24)*(.5+.5*v)],key);
  run(-w/2,-w/2+w*part,s.cloth);run(-w/2+w*(part+.24),w/2,s.cloth);c.box(-w/2+w*(part+.12),tall/2,-.004,w*.30,tall-.1,.006,s.dark,NZ);
};
/** Bunks for two to a yard of wall. In the lower one the cover is thrown back, and the pillow still has its hollow. */
export const bunks:Piece=({d,s},c,w,dp,tall)=>{
  const k=Math.max(1,Math.round(w/2.05)),out=Math.floor(d.random()*k);for(let i=0;i<=k;i++)for(const e of [-1,1])c.box(-w/2+.04+(w-.08)*i/k,tall/2,e*(dp/2-.04),.07,tall,.07,s.wood,SHOWN);
  for(let i=0;i<k;i++)for(const [j,y] of [.36,1.32].entries()){const a=w/k,x=-w/2+(i+.5)*a;c.box(x,y,0,a-.08,.05,dp-.06,s.board,NZ|PY|NY);c.box(x,y+.07,-dp/2+.05,a-.1,.11,.025,s.wood,NZ|PY);c.box(x,y+.085,.01,a-.14,.11,dp-.14,s.linen,NZ|PY);
    const p=x-a/2+.26,left=i===out&&j===0;c.pose({x:p,y:y+.14,z:.02},()=>c.lathe([[.17,0],[.20,.045],[.15,.09],[0,left?.045:.10]],n(c,10,6),s.paper));
    if(left)c.sheet(n(c,8,4),n(c,5,3),(u,v)=>[x-a*.02+u*(a*.46),y+.16+.05*Math.sin(u*9+v*4)+(v<.3?.05:0)-(v>.75?(v-.75)*1.5:0),dp*.34-v*dp*.88],s.cloth);
    else c.sheet(n(c,8,4),n(c,5,3),(u,v)=>[x-a*.24+u*(a*.70),y+.155+.018*Math.sin(u*8+v*5+i)-(v>.82?(v-.82)*1.6:0),dp*.38-v*dp*.90],(i+j)%2?s.cloth:s.tint);}
  c.pose({x:w/2-.32,z:-dp/2+.03},()=>{for(const e of [-1,1])c.box(e*.15,.70,0,.035,1.4,.03,s.wood,NZ|SIDES|PY);for(let i=1;i<5;i++)c.box(0,i*.28,0,.27,.025,.025,s.wood,NZ|PY);});
};
/** An iron stove with its pipe and the wood beside it. Its door stands open, and somebody has raked out the ashes. */
export const stove:Piece=({d,s},c,w,dp,tall)=>{
  const x=-w/2+.34;c.box(x,.02,0,.66,.04,dp,s.metal,SHOWN);c.lathe([[.20,.14],[.235,.20],[.235,.70],[.25,.72],[.25,.76],[.07,.80]],n(c,14,8),s.metal,{x});for(const e of [-1,1])c.box(x+e*.13,.09,0,.04,.14,.18,s.metal,NZ|SIDES);c.pole([x,.78,0],[x,tall,.0],.07,s.metal,n(c,9,6));c.pole([x,tall-.05,0],[x,tall-.05,dp/2],.07,s.metal,n(c,9,6));
  c.box(x,.42,-.232,.18,.18,.012,s.dark,NZ);c.pose({x:x-.10,y:.42,z:-.24,ry:1.2},()=>c.box(.09,0,0,.18,.18,.014,s.metal));c.sheet(n(c,8,5),2,(u,v)=>{const a=u*Math.PI*2,r=v*.24;return [x+Math.cos(a)*r,.05+.03*(1-v),-dp*.40+Math.sin(a)*r*.5];},s.linen,true);c.lathe([[.10,.77],[.12,.80],[.11,.92],[.04,.95],[0,.96]],n(c,10,6),s.metal,{x,y:-.0});
  const wide=w-.80;if(wide>.3)for(let j=0;j<n(c,6,3);j++)for(let i=0;i<Math.floor(wide/.13)-(j%2);i++){const v=d.random(),px=-w/2+.80+(i+.5+(j%2)*.5)*.13,y=.07+j*.115,key=v<.6?s.wood:s.board;c.pose({x:px,y,z:.02+(v-.5)*.06,rx:Math.PI/2},()=>c.lathe([[.058,-dp*.40],[.058,dp*.40]],n(c,6,5),key));round(c,px,y,-dp*.40+.02+(v-.5)*.06,.058,s.board,n(c,6,5));}
};
/** Coats and packs on pegs, a line of caps above them. */
export const pegs=(what:'packs'|'coils'|'hoops'|'tags'|'sieves'):Piece=>({d,s},c,w,dp,tall)=>{
  c.box(0,tall-.06,-.012,w,.12,.024,s.wood,NZ|SIDES|PY|NY);const k=Math.max(2,Math.round(w/(what==='tags'?.12:.44)*(c.fine?1:.75))),gone=Math.floor(d.random()*k);
  for(let i=0;i<k;i++){const x=-w/2+(i+.5)*w/k,y=tall-.07,v=d.random();c.pole([x,y,-.02],[x,y+.02,-.09],.009,s.bright,4);if(i===gone)continue;
    if(what==='packs')c.pose({x,y:y-.08,z:-.12,rz:(v-.5)*.1},()=>{c.box(0,-.22,0,.30,.36,.16,v<.5?s.cloth:s.linen);c.box(0,-.10,-.085,.31,.17,.02,s.wood);for(const e of [-1,1])c.box(e*.08,-.20,-.10,.024,.12,.012,s.bright,NZ);c.limb([[-.10,-.04,0],[0,.06,.02],[.10,-.04,0]],.012,4,s.dark,false);});
    else if(what==='coils')for(let j=0;j<n(c,3,1);j++)c.hoop(.16-.012*j,.017,v<.6?'rope':s.metal,{x,y:y-.19-.01*j,z:-.045-j*.030,rx:Math.PI/2,rz:.05*j},n(c,16,10),n(c,5,3));
    else if(what==='hoops'){c.hoop(.20+.03*v,.016,v<.5?s.tint:s.bright,{x,y:y-.24,z:-.045,rx:Math.PI/2-.06},n(c,20,12),n(c,5,3));}
    else if(what==='sieves'){c.pose({x,y:y-.20,z:-.06,rx:-Math.PI/2+.08},()=>c.lathe([[.17,0],[.17,.07],[.158,.07],[.158,.02],[0,.02]],n(c,14,8),v<.5?s.wood:s.metal));}
    else{c.limb([[x,y,-.07],[x,y-.09,-.05]],.003,3,s.dark,false);c.pose({x,y:y-.13,z:-.05,rz:(v-.5)*.2},()=>{c.box(0,0,0,.055,.085,.008,i%4?s.bright:s.tint,NZ|SIDES);c.box(0,.0,-.006,.03,.012,.002,s.dark,NZ);});}}
};
/** Dials on a board. All hands point the same way but one. */
export const dials:Piece=({d,s},c,w,dp,tall)=>{
  c.box(0,tall/2,.0,w,tall,dp,s.metal,NZ|SIDES|PY|NY);const across=Math.max(2,Math.floor(w/.34)),down=Math.max(1,Math.floor(tall/.40)),odd=Math.floor(d.random()*across*down),a=-.9+d.random()*.5;
  for(let i=0;i<across;i++)for(let j=0;j<down;j++){const x=-w/2+(i+.5)*w/across,y=(j+.5)*tall/down,r=.125,z=-dp/2-.01;c.lathe([[r+.02,0],[r+.02,.03],[r,.034],[r,.012]],n(c,14,8),s.bright,{x,y,z:z+.01,rx:-Math.PI/2});round(c,x,y,z-.005,r,s.paper,n(c,14,8));c.pose({x,y,z:z-.010,rz:i*down+j===odd?a+2.6:a},()=>c.box(0,.045,0,.012,.12,.002,s.dark,NZ));if(c.fine)for(let q=0;q<5;q++)c.pose({x,y,z:z-.009,rz:(q-2)*.7},()=>c.box(0,.105,0,.008,.025,.002,s.dark,NZ));}
};
/** A board for chalk: strokes in fives, and the last five not finished. */
export const tally:Piece=({d,s},c,w,_dp,tall)=>{
  c.box(0,tall/2,0,w,tall,.03,s.dark,NZ);for(const e of [-1,1]){c.box(0,e>0?tall:0,-.005,w+.06,.05,.05,s.wood);c.box(e*w/2,tall/2,-.005,.05,tall,.05,s.wood);}c.box(0,-.03,-.05,w,.02,.08,s.wood,NZ|PY|NY);
  const rows=n(c,4,3),groups=Math.floor((w-.2)/.30);for(let j=0;j<rows;j++)for(let i=0;i<groups;i++){if(j===rows-1&&i>groups*.55)break;const x=-w/2+.18+i*.30,y=tall-.16-j*(tall-.28)/rows,last=j===rows-1&&i+1>groups*.55,k=last?3:4;for(let q=0;q<k;q++)c.pose({x:x+q*.036,y,z:-.018,rz:(d.random()-.5)*.12},()=>c.box(0,0,0,.009,.12,.002,s.paper,NZ));if(!last)c.pose({x:x+.054,y,z:-.0185,rz:1.0},()=>c.box(0,0,0,.009,.19,.002,s.paper,NZ));}
  c.box(w*.3,-.012,-.06,.07,.018,.018,s.paper,SHOWN);
};
/** A counter with a flap, and above it the board that says when it is open. */
export const counter=(goods:Goods):Piece=>(h,c,w,dp,tall)=>{
  const {d,s}=h;c.box(0,.48,.02,w-.06,.96,dp-.12,s.tint,NZ|SIDES);for(let i=0,k=Math.round(w/.5);i<k;i++)c.box(-w/2+(i+.5)*w/k,.50,-dp/2+.075,w/k-.10,.70,.02,s.board,NZ|SIDES|PY);c.box(0,.98,0,w,.045,dp,s.wood);c.box(0,.05,-dp/2+.07,w-.04,.10,.03,s.dark,NZ|PY);
  c.pose({x:-w*.2,z:.08},()=>row(h,c,goods,w*.5,1.003,dp*.5,.26));c.lathe([[.06,0],[.055,.02],[.02,.05],[0,.055]],n(c,10,6),s.bright,{x:w*.30,y:1.003,z:-dp*.2});lyingBook(c,w*.12,1.006,-dp*.14,d.random()*.4-.2,s);
  if(tall>1.6){for(const e of [-1,1])c.box(e*(w/2-.04),(1+tall)/2,dp/2-.05,.05,tall-1,.05,s.wood,NZ|SIDES);c.box(0,tall-.14,dp/2-.06,w,.28,.04,s.tint);c.box(0,tall-.14,dp/2-.085,w-.10,.20,.006,s.paper,NZ);for(let i=0;i<n(c,4,2);i++)c.box(-w*.3+i*w*.2,tall-.14,dp/2-.09,.12,.09,.004,s.dark,NZ);}
};
const lyingBook=(c:Craft,x:number,y:number,z:number,ry:number,s:Stuff)=>c.pose({x,y,z,ry},()=>{for(const e of [-1,1]){c.box(e*.12,.012,0,.23,.024,.32,s.paper,SHOWN);for(let i=0;i<n(c,4,1);i++)c.box(e*.12,.026,-.10+i*.06,.17,.002,.012,s.dark,PY);}});
/** A round board of rings, and what was thrown at it. Everything has hit the edge; the middle is untouched. */
export const target:Piece=({d,s},c,w,dp,tall)=>{
  const r=Math.min(w,tall-.2)/2,y=tall-r;for(const e of [-1,1])c.pose({x:e*r*.72,z:.06,rx:.05},()=>c.box(0,y*.5,0,.07,y+r*.5,.07,s.wood,SHOWN));
  c.pose({y,z:-dp/2+.12,rx:.05},()=>{c.lathe([[r,-.05],[r,.0]],n(c,30,14),s.wood,{rx:-Math.PI/2});for(let i=0;i<5;i++)round(c,0,0,-.001-i*.004,r*(1-i*.2),i%2?s.paper:s.tint,n(c,30,14));round(c,0,0,-.024,r*.07,s.dark);
    for(let i=0;i<n(c,7,4);i++){const a=d.random()*6.28,q=r*(.90+.06*d.random()),x=Math.cos(a)*q,yy=Math.sin(a)*q;c.pose({x,y:yy,z:-.01,rx:(d.random()-.5)*.3,ry:(d.random()-.5)*.3},()=>{c.box(0,0,-.05,.022,.004,.10,s.bright);c.box(0,0,-.15,.026,.026,.10,s.dark);});}});
};
/** A cage on wheels. Its door is open, the straw lies outside. */
export const wagon:Piece=({d,s},c,w,dp,tall)=>{
  const lo=.46,hi=tall-.22,k=Math.round(w/(c.fine?.15:.3)),door=Math.floor(k*.58),wide=Math.round(.62/(w/k));c.box(0,lo-.06,0,w,.12,dp,s.tint);c.box(0,hi+.08,0,w,.16,dp,s.tint);c.box(0,hi+.19,0,w+.10,.05,dp,s.bright,SHOWN|NY);c.box(0,(lo+hi)/2,dp/2-.02,w,hi-lo,.02,s.dark,NZ);c.box(0,lo+.004,0,w-.04,.008,dp-.04,s.board,PY);
  for(let i=0;i<=k;i++)if(i<=door||i>=door+wide)c.pole([-w/2+.03+(w-.06)*i/k,lo,-dp/2+.03],[-w/2+.03+(w-.06)*i/k,hi,-dp/2+.03],.014,s.metal,n(c,6,4));for(const e of [-1,1])for(const z of c.fine?[-.15,.15]:[0])c.pole([e*(w/2-.03),lo,z],[e*(w/2-.03),hi,z],.014,s.metal,n(c,6,4));
  // The door leans on its hinge, open to the inside: whatever left did not push it.
  c.pose({x:-w/2+.03+(w-.06)*door/k,z:-dp/2+.05,ry:-1.15},()=>{const a=.60;for(const y of [lo+.04,(lo+hi)/2,hi-.04])c.box(a/2,y,0,a,.035,.02,s.metal);for(let i=0;i<=n(c,4,2);i++)c.pole([a*i/n(c,4,2),lo+.04,0],[a*i/n(c,4,2),hi-.04,0],.011,s.metal,n(c,5,4));});
  for(const e of [-1,1]){const x=e*(w/2-.42);c.hoop(.34,.035,s.bright,{x,y:.375,z:-dp/2+.07,rx:Math.PI/2},n(c,20,12),n(c,5,4));for(let i=0;i<n(c,5,3);i++)c.pose({x,y:.375,z:-dp/2+.07,rz:i*Math.PI/n(c,5,3)},()=>c.box(0,0,0,.045,.64,.03,i%2?s.paper:s.tint));c.lathe([[.07,0],[.05,.05],[0,.055]],n(c,10,6),s.bright,{x,y:.375,z:-dp/2+.055,rx:-Math.PI/2});}
  if(c.fine)for(let i=0;i<7;i++)c.pose({x:-w/2+(i+.5)*w/7,y:hi+.08,z:-dp/2-.004,rz:.785},()=>c.box(0,0,0,.09,.09,.006,s.paper,NZ));
  for(let i=0;i<n(c,16,5);i++)c.pose({x:(d.random()-.3)*w*.5,y:i%2?lo+.02:.012,z:i%2?(d.random()-.5)*dp*.6:-dp/2+.05,ry:d.random()*3},()=>c.box(0,0,0,.20,.012,.012,'rope',PY|NZ));
};
/** Wheels with teeth, hung up for use. They would turn against each other. */
export const gears:Piece=({d,s},c,w,dp,tall)=>{
  let x=-w/2;for(let i=0;x<w/2-.3;i++){const r=Math.min(.17+.22*d.random(),(w/2-x)/2,tall/2),y=r+(tall-2*r)*d.random(),teeth=Math.round(r*(c.fine?46:26)),key=([s.metal,s.bright,s.tint] as const)[i%3],cx=x+r;
    c.pose({x:cx,y,z:-.05},()=>{c.lathe([[r*.86,0],[r*.86,.05],[r*.68,.05],[r*.68,0]],n(c,20,10),key,{rx:-Math.PI/2});for(let q=0;q<teeth;q++)c.pose({rz:q/teeth*Math.PI*2},()=>c.box(0,r*.91,-.025,r*3/teeth,r*.14,.045,key,NZ|SIDES|PY));for(let q=0;q<n(c,3,2);q++)c.pose({rz:q*Math.PI/n(c,3,2)+i},()=>c.box(0,0,-.025,.045,r*1.42,.03,key,NZ|SIDES));c.lathe([[.06,0],[.05,.08],[0,.08]],n(c,10,6),s.dark,{rx:-Math.PI/2});});x+=2*r+.05;}
};
/** Drums and tubs on which somebody used to stand, painted all round. */
export const drums:Piece=({d,s},c,w,dp,tall)=>{
  let y=0;for(let i=0;y<tall-.15;i++){const r=Math.min(w,dp)/2*(1-.16*i),h=Math.min(.34+.1*d.random(),tall-y),k=n(c,16,8);c.pose({y,ry:i*.3,x:(d.random()-.5)*.04},()=>{c.lathe([[r,.03],[r*.86,h-.03]],k,s.paper);for(let q=0;q<k;q+=2){const a=(q+.5)/k*Math.PI*2;c.pose({ry:-a},()=>c.pose({x:r*.94*Math.cos(Math.PI/k),y:h/2,rz:.14*r/h*2},()=>c.box(.008,0,0,.012,h*.80,r*.36,s.tint,PX)));}c.lathe([[r+.015,0],[r+.015,.045]],k,s.bright);c.lathe([[r*.87,h-.05],[r*.89,h],[0,h]],k,s.tint);});y+=h;}
};
/** Barrels or churns. */
export const barrels:Piece=({d,s},c,w,dp,tall)=>{const k=Math.max(1,Math.round(w/.56)),r=Math.min(w/k,dp)/2*.94;for(let i=0;i<k;i++){const h=tall*(.86+.14*d.random()),x=-w/2+(i+.5)*w/k;c.lathe([[r*.82,0],[r*.98,h*.32],[r*.98,h*.66],[r*.82,h],[r*.76,h],[r*.76,h-.05],[0,h-.05]],n(c,12,8),s.wood,{x});for(const q of [.10,.36,.64,.90])c.hoop(r*(q>.3&&q<.7?1.0:.87),.011,s.metal,{x,y:h*q},n(c,12,8),3);}};
/** Chairs folded together and leaned in a row. */
export const folded:Piece=({s},c,w,dp,tall)=>{const k=Math.round(w/(c.fine?.13:.26));for(let i=0;i<k;i++)c.pose({x:-w/2+.08+(w-.16)*i/Math.max(1,k-1),z:-dp/2+.08,rx:.26,ry:Math.PI/2+.0},()=>c.pose({ry:-Math.PI/2+1.22},()=>{const h=Math.min(.92,tall);for(const e of [-1,1])c.box(e*.19,h/2,0,.028,h,.03,s.wood,SHOWN);c.box(0,h*.86,0,.36,.12,.02,s.tint);c.box(0,h*.46,.02,.35,.30,.02,s.tint);}));};

// ———— On the floor and under the ceiling.
/** A rug with a border; one corner of it is turned over. */
export function rug(c:Craft,x:number,z:number,w:number,d:number,key:MaterialKey,edge:MaterialKey,ry=0,y=.007){
  // Bordered, striped or quartered: by the ground it lies on, so that two neighbours never bought the same.
  const [wx,,wz]=c.world([0,0,0]),kind=Math.abs(Math.round(wx*.25+wz*.75))%3;
  c.pose({x,z,y,ry},()=>{c.box(0,0,0,w,.004,d,edge,PY);c.box(0,.004,0,w-.24,.004,d-.24,key,PY);
    if(kind===0){c.box(0,.007,0,w-.52,.003,d-.52,edge,PY);c.box(0,.010,0,w-.60,.003,d-.60,key,PY);}
    else if(kind===1)for(let i=0;i<n(c,9,5);i++){const k=n(c,9,5),a=(w-.30)/k;c.box(-(w-.30)/2+(i+.5)*a,.007,0,a*(i%2?.18:.42),.003,d-.30,edge,PY);}
    else for(const s of [-1,0,1])c.pose({x:s*w*.28,y:.007,ry:.785},()=>{const q=Math.min(d,w/3)*(s?.42:.62);c.box(0,0,0,q,.003,q,edge,PY);c.box(0,.003,0,q-.12,.003,q-.12,key,PY);if(!s)c.box(0,.006,0,q*.34,.003,q*.34,edge,PY);});
    // Fringes at both ends.
    if(c.fine)for(const s of [-1,1])for(let i=0;i<14;i++)c.box(s*(w/2+.035),0,-d/2+.06+i*(d-.12)/13,.07,.003,.016,edge,PY);
    c.sheet(3,3,(u,v)=>{const a=u*v;return [w/2-.42+u*.42-a*.30,.016+a*.09-(a*a)*.03,d/2-.42+v*.42-a*.30];},edge);});
}
/** A round one, painted in sectors as on a ring. */
export function ring(c:Craft,x:number,z:number,r:number,key:MaterialKey,edge:MaterialKey,y=.007){puddle(c,x,y,z,r,edge,n(c,36,18));puddle(c,x,y+.004,z,r-.14,key,n(c,36,18));c.hoop(r*.55,.012,edge,{x,y:y+.002,z},n(c,30,16),4);}
/** Papers that somebody dropped on the way from the door to the thing. The last one lies face down before it. */
export function litter({d,s}:Hand,path:readonly (readonly [number,number])[],keys:readonly MaterialKey[],size=.24){
  const c=d.middle;for(let i=1;i<path.length;i++)for(let q=0;q<n(c,2,1);q++){const [x,z]=path[i],a=d.random()*6.28,k=size*(.7+.5*d.random()),px=x+(d.random()-.5)*.9,pz=z+(d.random()-.5)*.9;if(Math.abs(px)>d.hw-.4||Math.abs(pz)>d.hd-.4)continue;
    lying(c,px,pz,k*.72,k,a,keys[(i+q)%keys.length],.012+.002*(q+i%3));if(keys[(i+q)%keys.length]===s.paper&&c.fine)c.pose({x:px,y:.0165+.002*(q+i%3),z:pz,ry:a},()=>{c.box(0,0,-k*.30,k*.5,.001,k*.10,s.tint,PY);c.box(0,0,k*.12,k*.5,.001,k*.03,s.dark,PY);});}
}
/** A rope or a ribbon that leads over the floor. */
export const lead=(d:Dressing,path:readonly (readonly [number,number])[],r:number,key:MaterialKey)=>{const c=d.middle;c.limb(flowing(path.map(([x,z],i)=>[x+(i%2?.28:-.28),r+.004,z+(i%3?.2:-.2)] as V),n(c,4,2)),r,n(c,5,3),key);};
/** Where many feet went: boards or dust worn in one long streak. */
export const worn=(d:Dressing,path:readonly (readonly [number,number])[],key:MaterialKey,wide=.6,y=.005)=>{const c=d.middle,line=flowing(path.map(([x,z])=>[x,y,z] as V),n(c,3,1)),m=line.length-1;c.sheet(2,m,(u,v)=>{const i=Math.round(v*m),p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(m,i+1)],l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,k=(u-.5)*wide*(.72+.28*Math.sin(i*2.3))*Math.min(1,.3+i*.5,.3+(m-i)*.5);return [p[0]+(b[2]-a[2])/l*k,y,p[2]-(b[0]-a[0])/l*k];},key,true);};
/** Lines from wall to wall, with what hangs on them; nothing comes lower than a raised hand. */
export function lines({d,s}:Hand,count:number,what:'flags'|'cloth'|'papers'|'bulbs'|'socks'|'bare',along=d.random()<.5){
  const c=d.middle,L=(along?d.hw:d.hd)-.25,W=(along?d.hd:d.hw),end=Math.min(d.top-.42,3.42),at=(t:number,o:number,y:number):V=>along?[t,y,o]:[o,y,t];
  if(!c.fine)count=1;for(let l=0;l<count;l++){const o=((l+.5)/count*2-1)*(W-1.2)+(d.random()-.5)*.3,sag=.22+.16*d.random(),p=at(-L,o,end),q=at(L,o+(d.random()-.5)*1.2,end-.06),line=slack(p,q,sag,n(c,10,6));c.limb(line,.008,3,what==='bulbs'?s.dark:'rope',false);
    if(what==='bare')continue;const k=n(c,what==='flags'?20:what==='papers'?18:what==='bulbs'?12:9,what==='flags'?10:6),gone=Math.floor(d.random()*k);
    for(let i=1;i<k;i++){if(i===gone)continue;const t=i/k,j=Math.min(line.length-2,Math.floor(t*(line.length-1))),f=t*(line.length-1)-j,a=line[j],b=line[j+1],x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,z=a[2]+(b[2]-a[2])*f,v=d.random(),low=Math.max(0,y-2.42),ry=along?0:Math.PI/2;
      c.pose({x,y,z,ry:ry+(v-.5)*.3},()=>{
        if(what==='flags')c.sheet(1,1,(u,q2)=>[(u-.5)*.24*(1-q2),-q2*Math.min(.32,low),.03*q2*Math.sin(i)],i%2?s.tint:s.paper);
        else if(what==='papers')c.sheet(1,1,(u,q2)=>[(u-.5)*.20,-q2*Math.min(.28,low),.05*q2*Math.sin(i*2)],i%5?s.paper:s.tint);
        else if(what==='bulbs'){c.lathe([[0,-.13],[.038,-.10],[.042,-.07],[.018,-.03]],n(c,8,5),i%4===gone%4?s.dark:s.glow);c.lathe([[.018,-.03],[.018,0]],n(c,6,4),s.metal);}
        else if(what==='socks')for(const e of [-1,1]){c.box(e*.07,-Math.min(.17,low*.5),0,.085,Math.min(.34,low),.03,i%3?s.linen:s.cloth);c.box(e*.07,-Math.min(.33,low)+.03,-.05,.085,.075,.13,i%3?s.linen:s.cloth);}
        else c.sheet(n(c,6,3),n(c,2,1),(u,q2)=>[(u-.5)*.62,-q2*Math.min(.62+.2*v,low)-.012,.035*Math.sin(u*11+i)*(.3+q2)],i%2?s.linen:s.cloth);});}}
}
/** Shoes in pairs across the floor, going one way. */
export function tread({d,s}:Hand,path:readonly (readonly [number,number])[],key:MaterialKey){
  const c=d.middle,steps=n(c,3,2);for(let i=0;i+1<path.length;i++)for(let k=0;k<steps;k++){const t=k/steps,[x0,z0]=path[i],[x1,z1]=path[i+1],a=Math.atan2(x1-x0,z1-z0),e=(i*steps+k)%2?1:-1;c.pose({x:x0+(x1-x0)*t+Math.cos(a)*e*.10,z:z0+(z1-z0)*t-Math.sin(a)*e*.10,y:.006,ry:a},()=>{c.box(0,0,.05,.085,.002,.15,key,PY);c.box(0,0,-.085,.07,.002,.07,key,PY);});}
}
/** Tape on the floor round things that are no longer there: a table, its chairs, and once a door that lay flat. */
export function absent({d}:Hand,count:number,key:MaterialKey){
  const c=d.middle,first=Math.floor(d.random()*4);for(let i=0;i<count;i++){const q=(first+i)%4,x=(q&1?1:-1)*(d.hw-2-.6*d.random())*(i>3?0:1),z=(q&2?1:-1)*(d.hd-2-.6*d.random()),w=1.2+.6*d.random(),e=.7+.4*d.random(),frame=(a:number,b:number)=>{for(const s of [-1,1]){c.box(0,0,s*b/2,a+.045,.002,.045,key,PY);c.box(s*a/2,0,0,.045,.002,b-.045,key,PY);}};
    c.pose({x,y:.011,z,ry:(d.random()-.5)*.3},()=>{frame(w,e);for(const s of c.fine?[-1,1]:[1])c.pose({x:s*w*.22,z:e/2+.34,ry:s*.12},()=>frame(.42,.42));if(c.fine)for(const s of [-.5,0,.5])c.pose({x:s*w*.4,ry:.75},()=>c.box(0,0,0,.02,.002,e*.5,key,PY));});}
}

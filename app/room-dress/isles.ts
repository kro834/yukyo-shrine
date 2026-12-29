import {ALL,NY,NZ,PX,NX,PY,PZ,type Craft} from '../rooms/craft.ts';
import type {MaterialKey} from '../world-materials.ts';
import {chair,puddle,round,row,shoe,stool,type Goods,type Hand} from './pieces.ts';

/** What stands in the open, where four cells meet: seen from every side, never higher than one can look over. */
export type Isle=(h:Hand,c:Craft,w:number,d:number)=>void;
const SHOWN=ALL&~NY,ROUND=PX|NX|PZ|NZ,n=(c:Craft,many:number,few:number)=>c.fine?many:few;
const legs=(c:Craft,w:number,d:number,y:number,key:MaterialKey,t=.06)=>{for(const a of [-1,1])for(const b of [-1,1])c.box(a*(w/2-t),y/2,b*(d/2-t),t,y,t,key,ROUND);};

/** Chairs in rows. One of them has been turned round, and there is something on its seat. */
export const seats=(key:'tint'|'board'|'cloth'='tint'):Isle=>({d,s},c,w,dp)=>{
  const across=n(c,4,3),rows=2,odd=Math.floor(d.random()*across*rows);for(let j=0;j<rows;j++)for(let i=0;i<across;i++){const x=(i-(across-1)/2)*(w-.42)/(across-1),z=(j-.5)*(dp-.60),me=j*across+i===odd;
    chair(c,{x:x+(d.random()-.5)*.05,z,ry:me?Math.PI+.12:(d.random()-.5)*.12},s[key],s.wood);if(me)c.pose({x,y:.463,z,ry:.4},()=>{c.box(0,.006,0,.20,.008,.28,s.paper,PY);c.lathe([[.05,.01],[.05,.09],[0,.09]],n(c,9,6),s.bright,{x:.09,z:.05});});}
};
/** A long table laid for everybody, the stools under it; in one place somebody has already eaten. */
export const table=(laid:boolean):Isle=>(h,c,w,dp)=>{
  const {d,s}=h,a=w-.05,b=Math.min(.86,dp-.5),k=n(c,4,2),done=Math.floor(d.random()*k*2);c.box(0,.74,0,a,.05,b,s.board);legs(c,a-.1,b-.06,.72,s.wood,.07);c.box(0,.64,0,a-.25,.10,b-.20,s.wood,ROUND);
  c.sheet(n(c,8,4),n(c,6,3),(u,v)=>{const z=(v-.5)*(b+.30),over=Math.max(0,Math.abs(z)-b/2);return [(u-.5)*(a*.94),.772-over*1.25+.004*Math.sin(u*20),Math.sign(z)*Math.min(Math.abs(z),b/2+.012+over*.12*(1+Math.sin(u*25)))];},s.linen);
  for(let i=0;i<k;i++)for(const e of [-1,1]){const x=(i-(k-1)/2)*a/k,me=i*2+(e>0?1:0)===done;if(!me)stool(c,{x,z:e*(dp/2-.18)},s.tint,s.metal,.44);else c.pose({x:x+.1,y:.16,z:e*(dp/2-.20),rz:1.45,ry:.6},()=>c.pose({y:-.22},()=>stool(c,{},s.tint,s.metal,.44)));
    if(!laid)continue;c.pose({x,y:.777,z:e*(b/2-.17)},()=>{c.lathe([[.07,0],[.115,.012],[.12,.018],[.08,.010],[0,.008]],n(c,14,8),s.paper);if(me){c.lathe([[.06,.012],[.03,.014],[0,.014]],7,s.dark,{x:.01});c.pose({x:.03,y:.018,ry:.8},()=>c.box(0,0,0,.17,.006,.012,s.metal,PY));}else for(const q of [-.15,.15])c.box(q,.004,0,.014,.004,.17,s.metal,PY);c.lathe([[.025,0],[.036,.08],[.030,.08],[.02,.01]],n(c,8,5),s.bright,{x:.12,z:e*-.12});});}
  if(laid)c.lathe([[.10,0],[.13,.05],[.11,.15],[.05,.18],[.05,.22],[0,.22]],n(c,12,7),s.metal,{y:.775});
};
/** Work on trestles: what lies on them is half done, and the tool is still beside it. */
export const trestles=(what:'cloth'|'planks'|'gear'|'canvas'|'instrument'):Isle=>({d,s},c,w,dp)=>{
  for(const e of [-1,1]){const x=e*(w/2-.30);c.box(x,.70,0,.08,.08,dp-.14,s.wood);for(const f of [-1,1])for(const g of [-1,1])c.bar([x+g*.02,.70,f*(dp/2-.18)],[x+g*.20,.01,f*(dp/2-.12)],.05,.04,s.wood);if(c.fine)c.box(x,.30,0,.30,.03,.04,s.wood);}
  if(what==='planks'){for(let i=0;i<n(c,5,3);i++)c.pose({y:.76+(i>2?.045:0),z:(i%3-1)*.24,ry:(d.random()-.5)*.08},()=>c.box((d.random()-.5)*.1,0,0,w-.04,.04,.19,i%2?s.board:s.wood));c.pose({x:.2,y:.815,z:.1,ry:.5},()=>{c.box(0,.02,0,.52,.004,.10,s.metal,ALL);c.box(-.31,.03,0,.13,.05,.03,s.wood);});}
  else c.box(0,.765,0,w-.02,.045,dp-.10,s.board);
  if(what==='cloth'){c.sheet(n(c,9,5),n(c,9,5),(u,v)=>{const z=(v-.5)*(dp+.55),x=(u-.5)*(w*.62)-.15,over=Math.max(0,Math.abs(z)-(dp/2-.04));return [x+.02*Math.sin(v*14),.795-over*1.6+.012*Math.sin(u*13)*Math.cos(v*9),Math.sign(z)*Math.min(Math.abs(z),dp/2-.02+over*.16*(1.2+Math.sin(u*24)))];},s.cloth);c.pose({x:w*.36,y:.80,z:.1,rx:Math.PI/2},()=>c.lathe([[.0,-.32],[.075,-.32],[.075,.32],[0,.32]],n(c,10,6),s.tint));c.pose({x:w*.22,y:.80,z:-.14,ry:.7},()=>{for(const e of [-1,1]){c.pose({ry:e*.18},()=>c.box(0,.006,-.10,.022,.006,.22,s.metal,SHOWN));c.hoop(.032,.007,s.dark,{x:e*.04,y:.01,z:.06},8,3);}});for(let i=0;i<n(c,8,3);i++)c.pose({x:w*.30+d.random()*.1,y:.792,z:-.32+d.random()*.2},()=>puddle(c,0,.004,0,.012,s.bright,6));}
  if(what==='gear'){c.pose({x:-.2,y:.79},()=>{const r=.36,t=n(c,16,10);c.lathe([[r*.86,0],[r*.86,.07],[r*.66,.07],[r*.66,0]],t,s.metal);for(let q=0;q<t;q++)c.pose({ry:q/t*6.283},()=>c.box(r*.92,.035,0,r*.15,.06,r*3/t,s.metal,SHOWN));for(let q=0;q<2;q++)c.pose({ry:q*1.57+.3},()=>c.box(0,.035,0,r*1.4,.04,.06,s.metal,SHOWN));c.lathe([[.06,0],[.06,.10],[0,.10]],8,s.bright);});c.pose({x:w*.32,z:.1},()=>row({d,s},c,'tins',.5,.79,.2,.22));c.pose({x:w*.25,y:.80,z:-.2,ry:.6},()=>c.box(0,.012,0,.34,.02,.035,s.bright,SHOWN));}
  if(what==='canvas')for(let i=0;i<n(c,4,2);i++)c.pose({x:0,y:.88+(i===3?.19:0),z:i===3?0:(i-1)*.21,rz:Math.PI/2},()=>{const r=.10+.012*(i%2);c.lathe([[0,-w*.46],[r,-w*.46],[r,w*.46],[0,w*.46]],n(c,11,7),i%2?s.tint:s.linen);for(const e of [-.5,.5])c.hoop(r+.004,.010,'rope',{y:e*w*.5},n(c,10,6),3);});
  if(what==='instrument'){c.pose({x:-.15,y:.80,ry:.5},()=>fiddle(c,s,1.5));c.pose({x:w*.32,z:.05},()=>row({d,s},c,'bottles',.42,.79,.16,.2));for(let i=0;i<n(c,6,3);i++)c.pose({x:w*.15+i*.045,y:.795,z:-.22,ry:.1*i},()=>c.box(0,.006,0,.012,.01,.17,i%2?s.wood:s.metal,PY|ROUND));}
  // Shavings and scraps below it.
  for(let i=0;i<n(c,12,4);i++)c.pose({x:(d.random()-.5)*w,y:.009,z:(d.random()-.5)*dp,ry:d.random()*6},()=>c.box(0,0,0,.05+.07*d.random(),.004,.03,what==='cloth'?s.cloth:s.board,PY));
};
/** A stringed thing lying on its back, `k` times as large as a violin. */
export function fiddle(c:Craft,s:Hand['s'],k=1){
  c.pose({scale:k},()=>{const half:readonly (readonly [number,number])[]=[[.0,-.18],[.075,-.165],[.095,-.11],[.06,-.03],[.058,.0],[.075,.065],[.055,.115],[0,.125]],pt=(i:number):[number,number]=>i<half.length?[half[i][0],half[i][1]]:[-half[half.length*2-2-i][0],half[half.length*2-2-i][1]],m=half.length*2-2;
    for(let i=0;i<m;i++){const p=pt(i),q=pt((i+1)%m);c.sheet(1,1,(u,v)=>[(p[0]+(q[0]-p[0])*u),v*.04,(p[1]+(q[1]-p[1])*u)],s.wood);c.sheet(1,1,(u,v)=>[(p[0]+(q[0]-p[0])*u)*v,.041+.008*(1-v),(p[1]+(q[1]-p[1])*u)*v],s.tint);}
    c.box(0,.056,.16,.024,.014,.27,s.dark,SHOWN);c.box(0,.05,.31,.03,.03,.06,s.wood,SHOWN);for(const e of [-1,1])c.box(e*.035,.052,-.03,.008,.002,.07,s.dark,PY);});
}
/** Pegs to throw rings at. All rings but one hang where they should. */
export const ringtoss:Isle=({d,s},c,w,dp)=>{
  c.box(0,.12,0,w,.10,dp,s.tint);c.box(0,.175,0,w-.10,.012,dp-.10,s.board,PY);for(const e of [-1,1])for(const f of [-1,1])c.box(e*(w/2-.12),.035,f*(dp/2-.12),.10,.07,.10,s.wood,ROUND);const a=n(c,4,3),b=n(c,2,2),miss=Math.floor(d.random()*a*b);
  for(let i=0;i<a;i++)for(let j=0;j<b;j++){const x=(i-(a-1)/2)*(w-.5)/(a-1),z=(j-.5)*(dp-.52),k=i*b+j;puddle(c,x,.182,z,.15,k%2?s.paper:s.dark,n(c,14,8));c.lathe([[.030,.18],[.026,.52],[.035,.55],[0,.59]],n(c,8,5),k%2?s.tint:s.bright,{x,z});if(k===miss)continue;for(let q=0;q<1+k%n(c,3,2);q++)c.hoop(.115,.014,q%2?s.bright:'rope',{x:x+(d.random()-.5)*.05,y:.20+q*.030,z:z+(d.random()-.5)*.05,rx:(d.random()-.5)*.12},n(c,16,9),n(c,5,3));}
};
/** A low heap of luggage, its lamp out. */
export const heapOf=(first:Goods,upon:Goods):Isle=>(h,c,w,dp)=>{
  const {d,s}=h;for(const e of [-1,1]){const a=w*.47,b=dp*.88,t=.36+.12*d.random(),key=e>0?s.dark:s.wood;c.pose({x:e*w*.255,ry:(d.random()-.5)*.08},()=>{c.box(0,t/2,0,a,t,b,key,SHOWN);for(const q of [-.36,.36])c.box(q*a,t/2,0,.05,t+.012,b+.014,s.bright,SHOWN);c.box(0,t*.72,0,a+.008,.012,b+.008,s.metal,ROUND);});c.pose({x:e*w*.24,y:t+.006,z:(d.random()-.5)*.1,ry:e*.1},()=>row(h,c,e>0?first:upon,a*.86,0,b*.66,.32,.8));}
};
/** Two benches back to back, as in a hall where one waits. A single bag stands on them. */
export const waiting=(key:'board'|'tint'='board'):Isle=>({d,s},c,w,dp)=>{
  for(const e of [-1,1]){c.box(0,.43,e*(dp/4+.02),w,.05,dp/2-.08,s[key]);for(let i=0;i<n(c,3,1);i++)c.box(0,.58+i*.12,e*.05,w-.04,n(c,.07,.2),.02,s[key]);}for(const x of [-1,0,1]){c.box(x*(w/2-.08),.21,0,.05,.42,dp-.16,s.metal,ROUND);c.box(x*(w/2-.08),.66,0,.05,.46,.06,s.metal,SHOWN);}
  c.pose({x:(d.random()-.5)*w*.6,y:.455,z:-dp/4,ry:.2},()=>{c.box(0,.12,0,.36,.22,.16,s.dark,SHOWN);c.limb([[-.08,.23,0],[-.06,.30,0],[.06,.30,0],[.08,.23,0]],.010,4,s.dark,false);c.box(.05,.17,-.085,.08,.05,.006,s.paper,NZ);});c.pose({x:-w*.2,z:-dp*.36},()=>{for(const e of [-1,1])c.pose({x:e*.06},()=>shoe(c,s.dark,s.wood));});
};
/** A flat table with a chart or a plan on it, weights on its corners, and a chair on which nobody sits any more. */
export const chart=(round_=false):Isle=>({d,s},c,w,dp)=>{
  c.box(0,.80,0,w-.04,.05,dp-.30,s.board);legs(c,w-.16,dp-.42,.78,s.wood,.07);c.box(0,.22,0,w-.30,.03,dp-.5,s.wood);c.pose({y:.828,ry:.06},()=>{c.box(0,0,0,w*.74,.004,dp*.52,s.paper,PY);for(let i=0;i<n(c,7,3);i++){const a=-.3+i*.1;c.pose({x:(i-3)*.2,y:.004,z:Math.sin(i*2)*.10,ry:a},()=>c.box(0,0,0,.24,.002,.008,i%3?s.dark:s.tint,PY));}for(let i=1;i<n(c,4,2);i++)c.hoop(.07*i,.0035,s.tint,{x:.18,y:.004,z:.02},n(c,18,10),3);for(const a of [-1,1])for(const b of [-1,1])c.lathe([[.035,0],[.035,.03],[.012,.05],[0,.055]],n(c,8,5),s.bright,{x:a*w*.34,z:b*dp*.22});});
  c.pose({x:-w*.36,z:dp*.12},()=>row({d,s},c,round_?'rolls':'books',.42,.826,.24,.24));chair(c,{x:w*.18,z:dp/2-.22,ry:.35},s.board,s.wood);c.pose({x:-.05,y:.835,z:-.16,ry:.9},()=>c.box(0,.004,0,.20,.008,.010,s.wood,PY|ROUND));
};
/** Two desks head to head behind low screens; every sheet on them bears the same date. */
export const booth:Isle=({d,s},c,w,dp)=>{
  c.box(0,.62,0,w,.88,.04,s.linen,SHOWN);for(const e of [-1,1]){c.box(e*(w/2),.55,0,.04,.92,dp,s.linen,SHOWN);const z=e*(dp/4+.02);c.box(0,.72,z,w-.06,.04,dp/2-.08,s.board);for(const q of [-1,1])c.box(q*(w/2-.22),.36,z,.34,.68,dp/2-.16,s.metal,ROUND);for(const q of [-.45,.35]){c.pose({x:q,y:.742,z:z+e*.05,ry:q},()=>{c.box(0,.006,0,.21,.01,.29,s.paper,PY|ROUND);c.box(0,.013,-e*.08,.15,.002,.03,s.dark,PY);});}
    c.box(-.02,.93,z-e*.14,.40,.30,.05,s.dark);c.box(-.02,.77,z-e*.14,.06,.08,.05,s.metal,ROUND);row({d,s},c,'books',.01,.74,.01,.2,0);}
  for(let i=0;i<n(c,6,2);i++)c.box(-w/2+.3+i*(w-.6)/5,.95,-.024,.10,.13,.004,i%2?s.paper:s.bright,NZ);
};
/** Stands with their notes in a half ring round a stool. All of them are open at the last page. */
export const stands:Isle=({d,s},c,w,dp)=>{
  const k=n(c,5,3);for(let i=0;i<k;i++){const a=-1.25+2.5*i/(k-1),x=Math.sin(a)*(w/2-.22),z=-Math.cos(a)*(dp/2-.20)+.12,h=.86+.08*d.random();c.pose({x,z,ry:-a},()=>{for(let q=0;q<3;q++)c.pole([0,.22,0],[Math.sin(q*2.09)*.17,.0,Math.cos(q*2.09)*.17],.010,s.metal,4);c.pole([0,.18,0],[0,h,0],.012,s.metal,n(c,6,4));c.pose({y:h,rx:-.42},()=>{c.box(0,.04,0,.46,.28,.012,s.metal);for(const e of [-1,1])c.box(e*.105,.045,.010,.20,.25,.006,s.paper,PZ);for(let q=0;q<n(c,4,1);q++)c.box(-.105,.13-q*.055,.0145,.16,.010,.002,s.dark,PZ);});});}
  stool(c,{z:.30},s.tint,s.wood,.5);c.pose({x:.0,y:.52,z:.30,ry:.7},()=>c.box(0,0,0,.46,.012,.012,s.wood,SHOWN));
};
/** Drums and hoops of the ring, left as they rolled. */
export const props:Isle=({d,s},c,w,dp)=>{
  c.pose({x:-w*.26},()=>{const r=.40,k=n(c,18,10);c.lathe([[r,0],[r*.84,.44]],k,s.paper);c.lathe([[r+.012,0],[r+.012,.05]],k,s.bright);c.lathe([[r*.85,.40],[r*.88,.47],[0,.47]],k,s.tint);for(let i=0;i<k;i+=2)c.pose({ry:i/k*6.283},()=>c.pose({x:r*.925,y:.22,rz:.145},()=>c.box(.008,0,0,.010,.32,r*.30,s.tint,PX)));});
  c.pose({x:-w*.26,y:.47},()=>{for(const e of [-1,1])c.pose({x:e*.07,ry:Math.PI+.1},()=>shoe(c,s.tint,s.dark));});
  c.pose({x:w*.22,y:.30,z:-.08},()=>{const r=.30,k=n(c,16,9),m=n(c,9,6);for(let i=0;i<m;i++){const a=i/m*Math.PI-Math.PI/2,b=(i+1)/m*Math.PI-Math.PI/2;c.lathe([[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(b)*r,Math.sin(b)*r]],k,(i%2)?s.tint:s.paper,{rz:.5});}});
  c.hoop(.36,.016,s.bright,{x:w*.18,y:.020,z:dp*.20},n(c,24,14),n(c,5,3));c.hoop(.30,.016,s.tint,{x:w*.30,y:.05,z:dp*.10,rx:.08},n(c,22,12),n(c,5,3));
  for(let i=0;i<n(c,3,2);i++)c.pose({x:w*(.02+.10*i),y:.05,z:dp*(.30-.05*i),rz:Math.PI/2,ry:i*.8},()=>c.lathe([[.0,-.24],[.02,-.23],[.017,-.05],[.048,.12],[.03,.22],[0,.24]],n(c,9,6),i%2?s.paper:s.tint));
};
/** Tubs, sieves and trays in which one picks the good stones from the bad. */
export const sorting:Isle=({d,s},c,w,dp)=>{
  c.box(0,.62,0,w,.05,dp,s.board);for(const e of [-1,1]){c.box(0,.70,e*(dp/2-.02),w,.12,.04,s.wood);c.box(e*(w/2-.02),.70,0,.04,.12,dp-.08,s.wood);}legs(c,w-.12,dp-.12,.60,s.wood,.08);c.box(0,.72,0,.035,.09,dp-.08,s.wood,SHOWN);
  for(let i=0;i<n(c,26,10);i++){const left=i%3>0,v=d.random(),r=.035+.055*v;c.lathe([[r*.7,0],[r,r*.5],[r*.7,r*1.1],[0,r*1.3]],5,left?s.dark:v<.3?s.bright:s.metal,{x:left?-.06-d.random()*(w/2-.16):.08+d.random()*(w/2-.20),y:.645,z:(d.random()-.5)*(dp-.26),ry:v*9});}
  c.pose({x:-w*.18,z:-dp*.0},()=>{c.lathe([[.17,0],[.22,.22],[.205,.22],[.16,.03],[0,.03]],n(c,12,7),s.metal);});
};
/** A press-bed, made with sharp corners. Beside it stand two shoes and one slipper. */
export const cot:Isle=({s},c,w,dp)=>{
  const b=Math.min(.86,dp-.3);for(const e of [-1,1]){for(const f of [-1,1])c.pole([e*(w/2-.03),0,f*(b/2-.02)],[e*(w/2-.03),e<0?.92:.66,f*(b/2-.02)],.016,s.metal,n(c,6,4));c.box(e*(w/2-.03),e<0?.90:.64,0,.03,.03,b,s.metal);for(let i=1;i<n(c,5,3);i++)c.box(e*(w/2-.03),.55,-b/2+i*b/n(c,5,3),.012,e<0?.68:.18,.012,s.metal,ROUND);}
  c.box(0,.36,0,w-.08,.04,b-.04,s.metal,ROUND);c.box(0,.44,0,w-.10,.13,b-.04,s.linen,SHOWN);c.box(.14,.512,0,w*.70,.03,b,s.cloth,SHOWN);c.box(.14,.36,-b/2-.004,w*.70,.31,.012,s.cloth,NZ);c.box(.14,.36,b/2+.004,w*.70,.31,.012,s.cloth,PZ);c.box(-w/2+.30,.55,0,.34,.09,b*.72,s.paper,SHOWN);
  for(const [i,x] of [.0,.14,.52].entries())c.pose({x:x-.2,z:-dp/2+.16,ry:i*.05},()=>shoe(c,i<2?s.dark:s.tint,s.wood));
};
/** One small thing in the open, beside the furniture of the room: somebody sat here a moment ago, and had not finished. `which`: never the same twice in one room. */
export const left=(h:Hand,which=0):Isle=>{
  const {d,s}=h,what=Math.abs(d.room.x1*3+d.room.z1+which*2)%5,turn=d.random()*6.28,u=d.random();
  const cup=(c:Craft,x:number,y:number,z:number)=>{c.lathe([[.026,0],[.036,.075],[.030,.075],[.024,.06],[0,.06]],n(c,9,6),s.bright,{x,y,z});c.box(x+.045,y+.04,z,.02,.03,.008,s.bright,ROUND|PY);};
  const lamp=(c:Craft,x:number,y:number,z:number)=>{c.lathe([[.075,0],[.075,.05],[.05,.06]],n(c,10,6),s.metal,{x,y,z});c.lathe([[.045,.06],[.060,.11],[.045,.18]],n(c,10,6),s.linen,{x,y,z});c.lathe([[.055,.18],[.03,.22],[0,.225]],n(c,10,6),s.metal,{x,y,z});c.hoop(.085,.005,s.metal,{x,y:y+.17,z,rx:Math.PI/2-.3},n(c,12,8),3);};
  return (_h,c)=>{
    // A chair turned away from everything, a cloth over its back.
    if(what===0){chair(c,{ry:turn},s.board,s.wood);c.pose({ry:turn},()=>{c.sheet(n(c,6,3),n(c,8,4),(a,b)=>{const y=b<.5?.40+b*1.0:.90-(b-.5)*1.05;return [(a-.5)*.34,y+.012*Math.sin(a*9),.185+(b<.5?-.03:.035)+.010*Math.sin(a*14+b*3)];},s.cloth);cup(c,.26,0,-.05);});}
    // A box for a table, a lamp gone out, cards in five heaps and a sixth begun.
    else if(what===1){c.pose({ry:(u-.5)*.5},()=>{c.box(0,.22,0,.66,.44,.52,s.dark,SHOWN);for(const y of [.06,.22,.38])c.box(0,y,0,.68,.12,.54,s.board,ROUND);c.box(0,.445,0,.68,.02,.54,s.board,PY|ROUND);lamp(c,-.20,.455,.10);for(let i=0;i<n(c,6,3);i++)c.pose({x:-.02+i%3*.11,y:.457,z:-.12+Math.floor(i/3)*.16,ry:(d.random()-.5)*.2},()=>c.box(0,.006,0,.07,i===5?.004:.014,.10,i%2?s.tint:s.paper,PY|ROUND));});stool(c,{x:.0,z:-.42*(u<.5?-1:1),scale:.75},s.tint,s.wood,.45);}
    // Three stools, one upon the other, and on the uppermost a shoe.
    else if(what===2){for(let i=0;i<n(c,3,2);i++)c.pose({y:i*.17,ry:i*1.05+turn},()=>stool(c,{},s.tint,s.wood,.45));c.pose({y:.45+(n(c,3,2)-1)*.17,ry:turn},()=>shoe(c,s.dark,s.wood));}
    // A tub with a cloth that is still wet, and the water that has run from it.
    else if(what===3){c.lathe([[.24,0],[.31,.26],[.285,.26],[.23,.05],[0,.05]],n(c,16,9),s.metal);c.hoop(.30,.010,s.dark,{y:.20},n(c,16,9),3);c.sheet(n(c,6,3),n(c,8,4),(a,b)=>{const q=(b-.35)*.75,over=Math.max(0,q-.27);return [(a-.5)*(.30+.05*Math.sin(b*6)),Math.max(.02,.285+.02*Math.sin(a*8+b*5)-over*1.3-(q<0?.05:0)),q-Math.max(0,over-.05)*.6];},s.linen);c.sheet(n(c,12,7),1,(a,b)=>{const g=-a*6.283,r=b*(.40+.06*Math.sin(g*3+turn));return [Math.cos(g)*r+.05,.006,Math.sin(g)*r+.08];},s.dark,true);}
    // Books or boxes tied up to be fetched, and the string cut.
    else{for(let i=0;i<n(c,5,3);i++)c.pose({y:.05+i*.105,ry:(d.random()-.5)*.35+turn,x:(d.random()-.5)*.05},()=>{c.box(0,0,0,.44-.03*i,.095,.32-.02*i,([s.tint,s.dark,s.board] as const)[i%3],SHOWN);c.box(0,0,-.002,.43-.03*i,.07,.325-.02*i,s.paper,NZ|PZ);});c.limb([[-.30,.012,.1],[-.12,.012,.34],[.14,.012,.28],[.33,.012,.02],[.24,.012,-.25]],.006,3,'rope',false);cup(c,.05,.05+(n(c,5,3)-.5)*.105,.0);}
  };
};

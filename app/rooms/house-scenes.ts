import {ALL,NY,PY,flowing,slack,type Craft,type V} from './craft.ts';
import type {Setting} from './setting.ts';
import {bowl,matting,pad,pail,sacred,screen,tray,trail,trifles} from './things.ts';

/** More sentences of an old house: what was slept in, struck, worn and shut away. */
const INWARDS=Math.PI/4;

/** The great drum has been struck through from inside. Somebody lived in it: a bed, a bowl, a light. */
export function drum(r:Setting){
  const {main:c,second:d,fine}=r,R=1.28,l=1.0,y=1.62,n=fine?28:16;
  c.pose({ry:INWARDS,x:.15,z:.15},()=>{
    c.pose({y,rx:Math.PI/2},()=>{
      c.lathe([[R*.86,-l],[R*.985,-l*.5],[R,0],[R*.985,l*.5],[R*.86,l]],n,'red');c.lathe([[R*.80,l*.96],[R*.93,0],[R*.80,-l*.96]],n,'dark');c.lathe([[0,l*.98],[R*.86,l]].reverse() as [number,number][],n,'linen');
      for(const s of [-1,1])for(let i=0;i<n;i++){const a=i/n*Math.PI*2;c.box(Math.cos(a)*R*.885,s*l*.92,Math.sin(a)*R*.885,.05,.05,.05,'gold');}
      for(const s of [-1,1])c.hoop(R*.875,.035,'black',{y:s*l*.80},n,4);
    });
    // The skin towards the room hangs in rags that all point outwards.
    const rags=fine?13:8;for(let i=0;i<rags;i++){const a=(i+.2)/rags*Math.PI*2,b=(i+1.05)/rags*Math.PI*2,reach=.34+.5*r.random(),out=.25+.35*r.random();
      c.sheet(2,fine?3:2,(u,v)=>{const w=a+(b-a)*(.5+(u-.5)*(1-v*.92)),k=R*.86-reach*v*(1-.35*v);return [Math.cos(w)*k,y+Math.sin(w)*k-(Math.sin(w)>0?.18*v*v:0),-l-out*v*v];},'linen');}
    // The bed inside.
    pad(c,1.25,.16,1.6,'linen',{y:y-R*.80});pad(c,1.1,.14,1.0,'red',{y:y-R*.80+.13,z:.22,ry:.08});pad(c,.5,.12,.26,'paper',{y:y-R*.80+.13,z:-.62,ry:-.2});bowl(c,{x:.44,y:y-R*.80+.13,z:-.62},.07,.055);
    r.flame(c,-.5,y-R*.80+.14,-.72,8);
    // The cradle.
    for(const z of [-.62,.62]){for(const s of [-1,1]){c.bar([s*1.25,0,z],[s*.72,y-.86,z],.15,.17,'black');c.box(s*1.3,.06,z,.42,.12,.26,'black',ALL&~NY);}c.box(0,.30,z,2.2,.17,.14,'black');}for(const s of [-1,1])c.box(s*.98,.30,0,.13,.15,1.3,'black');
  });
  c.block(.1,.1,3.2,3.2,2.9);
  // Its two sticks: one as it should be, one worn down to a stump.
  d.box(0,.62,.35,1.7,.07,.5,'black');for(const s of [-1,1]){d.box(s*.66,.29,.35,.09,.58,.4,'black',ALL&~NY);}d.pole([-.7,.70,.30],[.1,.70,.36],.034,'wood');d.pole([.35,.70,.36],[.62,.70,.30],.034,'wood');
  for(let i=0;i<5;i++)d.pose({x:-.62+i*.3,z:-.45,ry:r.between(-.2,.2)},()=>bowl(d,{y:0},.08,.06,'black',i===4?'black':'red'));matting(d,1.8,.7,{z:-.45});
  d.block(0,0,1.9,1.72,.8);trifles(r,['cushions','mats','umbrellas']);
}

/** All the bedding of the house in one pile up to the ceiling, a ladder against it. The bed on top has been slept in. */
export function bedding(r:Setting){
  const {main:c,second:d,fine,high}=r,top=r.roofed?high-.62:2.9,n=fine?15:9,h=top/n;
  c.pose({ry:.10,x:.15,z:.15},()=>{
    for(let i=0;i<n;i++){const k=(['linen','red','linen','tatamiTrim','paper','red','linen'] as const)[(i*3+(i>>2))%7],last=i===n-1;pad(c,2.55+r.between(-.14,.12),h*1.12,1.9+r.between(-.12,.12),last?'linen':k,{x:r.between(-.05,.05)+.10*Math.sin(i*.5),y:i*h,z:r.between(-.05,.05),ry:r.between(-.05,.05)},.05);}
    // The cover thrown back, half over the edge, and the hollow of a head in the pillow.
    c.sheet(fine?6:3,fine?8:5,(u,v)=>{const x=(u-.5)*1.5+.2,s=v*2.1,over=Math.max(0,s-.85);return [x+.05*Math.sin(v*9+u*4),top+.10+.09*Math.sin(u*9+v*3)*Math.exp(-over)+(over?-over*.92:.12*Math.sin(v*4)),-.12-Math.min(s,.85)-(over?.06+.05*Math.sin(u*7+1):0)];},'red');
    pad(c,.56,.16,.3,'paper',{x:-.72,y:top+.02,z:.42,ry:.3},.5);
    // The ladder.
    for(const s of [-1,1])c.bar([-.55+s*.24,0,-1.62],[-.55+s*.21,top+.45,-1.02],.05,.07,'wood');for(let i=1;i<(fine?10:8);i++){const t=i/(fine?10:8);c.pole([-.80,t*(top+.45),-1.62+t*.6],[-.30,t*(top+.45),-1.62+t*.6],.02,'wood',5);}
  });
  c.block(.15,.1,3.1,3.0,3);
  // On the floor a single bed for a guest, made, never used: water, a lamp, a night lamp that burns.
  d.pose({ry:-.06},()=>{pad(d,1.05,.13,1.72,'linen',{x:.3});pad(d,1.12,.13,1.2,'tatamiTrim',{x:.3,y:.10,z:-.22});pad(d,.46,.13,.24,'paper',{x:.3,y:.11,z:.62});tray(d,{x:-.62,z:.5},.36,.12);d.lathe([[.05,0],[.09,.05],[.085,.13],[.035,.19],[.04,.22]],fine?10:7,'pottery',{x:-.62,y:.12,z:.5});});
  d.block(0,0,1.9,1.72,.35);r.andon(c,-1.62,-.55,{tall:.8,wide:.34,power:8});trifles(r,['cushions','chest','leaves']);
}

/** A robe with long sleeves on its rack, as such robes are aired. Only one of the sleeves does not end: it leaves the rack,
 * climbs over the screen and lies across the floor. */
export function sleeve(r:Setting){
  const {main:c,second:d,fine}=r,h=2.35,w=2.9;
  c.pose({ry:INWARDS,z:.55,x:.55},()=>{
    for(const s of [-1,1]){c.box(s*w/2,h/2,0,.08,h,.08,'black',ALL&~NY);c.box(s*w/2,.05,0,.12,.10,.72,'black',ALL&~NY);c.box(s*w/2,h+.02,0,.10,.05,.10,'gold');}c.box(0,h-.08,0,w+.5,.075,.075,'black');for(const s of [-1,1])c.box(s*(w/2+.26),h-.08,0,.06,.095,.095,'gold');c.box(0,.62,0,w,.06,.05,'black');
    const cloth=(x1:number,x2:number,top:number,bottom:number,key:'red'|'black'|'gold',z=-.06,wave=.035)=>c.sheet(fine?7:3,fine?5:3,(u,v)=>{const x=x1+(x2-x1)*u;return [x,top+(bottom-top)*v,z-wave*v*(1+Math.sin(x*9))];},key);
    cloth(-.62,.62,h-.03,.42,'red');cloth(-1.36,-.64,h-.03,.55,'red');cloth(.64,1.36,h-.03,1.0,'red');cloth(-.60,.60,.86,.44,'gold',-.075,.036);cloth(-1.34,-.66,.92,.57,'gold',-.075,.036);
    // The collar, and the lining at the hem.
    for(const s of [-1,1])c.sheet(1,4,(u,v)=>[s*(.05+.10*u+.14*v*(1-v)),h-.02-v*1.05,-.10-.02*v],'paper');cloth(-.62,.62,.46,.36,'black',-.10,.04);
    trail(c,[[1.0,1.05,-.10],[1.05,.45,-.22],[.98,.10,-.45],[.6,.03,-.95]],.74,'red',.04,1.2);
  });
  // The low screen, and the sleeve over it.
  screen(c,{x:-.62,z:-.62,ry:INWARDS},4,.62,1.12,'gold',.45);
  trail(c,[[.62,.04,-.52],[.18,.5,-.62],[-.25,1.05,-.72],[-.50,1.17,-.82],[-.72,.95,-1.02],[-.98,.25,-1.18],[-1.35,.03,-1.42],[-1.9,.02,-1.9],[-2.1,.02,-2.9],[-3.0,.02,-3.9],[-4.4,.02,-4.3],[-5.3,.03,-5.3]],s=>.74-.1*Math.sin(s*9),'red',.05,.4);
  c.block(0,0,3.0,3.0,2.3);
  // It ends in front of a chest, the lid shut on it.
  d.box(0,.36,.05,1.7,.66,.86,'black',ALL&~NY);d.box(0,.72,.05,1.76,.08,.92,'black');for(const x of [-.72,0,.72])d.box(x,.37,.05,.06,.68,.89,'gold',ALL&~NY);d.box(0,.60,-.40,.18,.2,.03,'gold');
  trail(d,[[-.9,.02,-.95],[-.72,.05,-.68],[-.70,.35,-.45],[-.68,.66,-.42]],.5,'red',.03,.2);
  d.block(0,0,1.9,1.72,.8);r.andon(c,-1.5,.95,{tall:.95,wide:.36,power:8});trifles(r,['chest','boxes','umbrellas']);
}

/** The holy rope that closed the hall has been cut. One end still hangs from the beams, the other has come down in coils. */
export function rope(r:Setting){
  const {main:c,second:d,middle,fine,high}=r,m=middle(),thick=.30,sides=fine?7:5;
  const [mx,,mz]=c.world([0,0,0]),[ox,,oz]=m.world([0,0,0]),sx=Math.sign(mx-ox),sz=Math.sign(mz-oz),up=high-.40;
  // Three strands laid round each other. What lies before one's feet is laid in shorter steps, or the coils show corners.
  const laid=(line:readonly V[],at:Craft,size:number,twist:number,steps=fine?5:3)=>{
    // The two directions across the rope are carried along it: taken anew from its heading they fall into one another where it hangs straight down.
    const run=flowing(line,steps),across:[V,V][]=[];let n:V=[1,0,0];
    run.forEach((_,i)=>{const q=run[Math.min(run.length-1,i+1)],o=run[Math.max(0,i-1)],l=Math.hypot(q[0]-o[0],q[1]-o[1],q[2]-o[2])||1,x=(q[0]-o[0])/l,y=(q[1]-o[1])/l,z=(q[2]-o[2])/l,put=(v:V):V=>{const d=v[0]*x+v[1]*y+v[2]*z,w:V=[v[0]-x*d,v[1]-y*d,v[2]-z*d],m=Math.hypot(...w);return m<.01?[z,0,-x]:[w[0]/m,w[1]/m,w[2]/m];};
      n=put(i?n:[-z,0,x]);across.push([n,[y*n[2]-z*n[1],z*n[0]-x*n[2],x*n[1]-y*n[0]]]);});
    for(let k=0;k<3;k++)at.limb(run.map((p,i)=>{const a=i*twist+k*Math.PI*2/3,[u,v]=across[i],c=Math.cos(a)*size*.56,s=Math.sin(a)*size*.56;return [p[0]+u[0]*c+v[0]*s,p[1]+u[1]*c+v[1]*s,p[2]+u[2]*c+v[2]*s] as V;}),s=>size*(.35+.65*Math.min(1,s*9)),sides,'rope');};
  laid([[-sx*5.6,up,-sz*5.6],[-sx*3,up-.05,-sz*3],[0,up-.12,0],[sx*1.5,up-.02,sz*1.5],[sx*3.0,up+.05,sz*3.0],[sx*3.3,up-.12,sz*3.3]],m,thick,fine?.40:.62,fine?8:3);
  for(const t of [-4.6,-2.4,0,1.8])m.hoop(thick*1.25,.05,'rope',{x:sx*t,y:up-.05,z:sz*t,rx:Math.PI/2,ry:Math.atan2(sx,sz)},fine?12:8,4);
  for(const t of [-3.6,1.0]){for(const s of [-1,1])m.sheet(1,4,(u,v)=>[sx*t+sz*s*.10+(u-.5)*.26*sx+(Math.round(v*4)%2)*.12*sx,up-.25-v*.5,sz*t-sx*s*.1+(u-.5)*.26*sz+(Math.round(v*4)%2)*.12*sz],'paper');}
  // It comes down over the last beam and lies in wide loops, as a line lies on a deck.
  const loops:V[]=[[.35,up+.05,.35],[.42,2.2,.42],[.30,1.1,.30],[-.2,.42,.35]],turns=fine?15:11;for(let i=0;i<=turns;i++){const a=2.2+i*.92,k=1.18+.24*Math.sin(i*1.9);loops.push([Math.cos(a)*k,.24+.10*(i%3)+.16*Math.floor(i/7),Math.sin(a)*k*.92]);}loops.push([-1.3,.22,-1.2],[-1.75,.20,-1.55]);
  laid(loops,c,.21,fine?.50:.85,fine?9:3);
  // Its end stands open like a broom.
  for(let i=0;i<(fine?16:8);i++){const a=i*2.4;c.limb([[-1.68,.20+Math.sin(a)*.08,-1.50+Math.cos(a)*.08],[-1.88+Math.cos(a)*.10,.17+Math.sin(a)*.12,-1.66+Math.cos(a)*.12],[-2.08+Math.cos(a)*.16,.07+.05*Math.abs(Math.sin(a)),-1.80+Math.sin(a*1.7)*.30]],.022,3,'rope',false);}
  c.block(0,0,2.8,2.8,.75);
  // The saw with which it was done, and the shavings.
  for(let i=0;i<3;i++)d.box(0,.14+i*.0,(i-1)*.5,1.8,.28,.2,'wood',ALL&~NY);d.box(0,.30,0,1.7,.05,1.5,'planks');d.pose({y:.34,ry:.5},()=>{d.plate([[-.9,-.10],[.62,-.02],[.62,.14],[-.9,.20]],.012,'steel',{rx:-Math.PI/2});d.pole([.60,.01,-.05],[1.05,.01,-.02],.035,'wood');});for(let i=0;i<(fine?14:6);i++){const x=r.between(-.7,.7),z=r.between(-.6,.6),a=r.random()*6;d.limb([[x,.34,z],[x+Math.cos(a)*.16,.35,z+Math.sin(a)*.16]],.012,3,'rope',false);}
  d.block(0,0,1.9,1.72,.4);r.lantern(c,-1.55,.7,{y:2.35,power:8});trifles(r,['chest','jars','boxes']);
}

/** The well inside the house: planked over, weighted with stones, roped. The bucket hangs under the ceiling, wet. */
export function well(r:Setting){
  const {main:c,second:d,fine,high}=r,a=.55,beam=Math.min(high-.25,3.15);
  for(const s of [-1,1]){c.box(0,.40,s*(a-.08),a*2,.80,.16,'stone',ALL&~NY);c.box(s*(a-.08),.40,0,.16,.80,a*2-.32,'stone',ALL&~NY);c.box(s*(a+.02),beam/2,0,.12,beam,.12,'dark',ALL&~NY);c.bar([s*(a+.02),beam-.5,0],[s*.18,beam-.04,0],.07,.08,'dark');}
  c.box(0,beam,0,a*2+.7,.15,.15,'dark');
  for(let i=0;i<5;i++)c.pose({x:-.42+i*.21,y:.83,ry:r.between(-.05,.05)},()=>c.box(0,0,0,.20,.05,1.16+r.between(-.05,.12),'wood'));for(const s of [-1,1])c.box(0,.875,s*.33,1.14,.045,.10,'wood');
  for(const [x,z,k] of [[-.24,.02,1],[.25,-.06,.86],[.02,.24,.7]] as const)c.lathe([[.10,0],[.21,.06],[.22,.15],[.14,.24],[0,.27]],fine?9:6,'rock',{x,y:.89,z,scale:k,ry:x*9});
  sacred(c,[-a-.02,1.32,-a+.02],[a+.02,1.30,-a+.02],.14,3,.026);
  c.hoop(.20,.035,'black',{y:beam-.30,rx:Math.PI/2},fine?16:10,5);c.pole([0,beam-.10,0],[0,beam-.30,0],.018,'steel',5);
  c.pole([.20,beam-.30,0],[.20,beam-.42,0],.013,'rope',4);pail(c,{x:.20,y:beam-.78,z:0,rz:.10},{r:.17,h:.26});c.limb(slack([-.20,beam-.30,0],[-.5,.90,-.30],-.12),.013,4,'rope',false);
  c.block(0,0,a*2,a*2,1.2);
  // Across the room: the lid that was first on it, broken from below.
  for(let i=0;i<5;i++){const x=-.40+i*.2;d.pose({x,z:.30,rx:.17,rz:(i-2)*.02},()=>{if(i===2){d.box(0,.18,0,.17,.36,.04,'wood',ALL&~NY);d.box(.03,.98,-.08,.17,.44,.04,'wood');}else d.box(0,.62,0,.18,1.24,.04,'wood',ALL&~NY);});}for(const y of [.3,1.0])d.pose({z:.25-y*.16,rx:.17},()=>d.box(0,y,-.03,1.05,.09,.035,'wood'));pail(d,{x:-.15,z:-.25,rx:Math.PI/2-.12,ry:.7,y:.17},{bail:false});
  d.block(0,0,1.0,1.0,1.2);r.lantern(c,-.95,-.8,{y:2.3,power:8});trifles(r,['mats','jars','buckets']);
}

/** A trap such as boys set for sparrows: a basket on a stick, a bowl of rice, a string. The basket would hold a man. The string runs to the door. */
export function trap(r:Setting){
  const {main:c,second:d,fine}=r,R=.70;
  c.pose({x:0,z:.16,y:.04,rx:-.46},()=>{
    const n=fine?18:11,prof=(t:number):[number,number]=>[R*(1-.10*t-.55*t**6),t*1.62];
    for(let i=0;i<n;i++){const w=i/n*Math.PI*2;c.limb(Array.from({length:fine?6:4},(_,k)=>{const [q,y]=prof(k/(fine?5:3));return [Math.cos(w)*q,y,Math.sin(w)*q-0] as V;}),.019,3,'wood',false);}
    const rings=fine?9:6;for(let k=0;k<=rings;k++){const [q,y]=prof(k/rings);c.hoop(q,k?.020:.034,k?'wood':'rope',{y},fine?18:11,3);}
  });
  c.pole([.02,.02,-.62],[-.02,.72,-.50],.024,'wood',5);bowl(c,{x:0,z:.08},.13,.09,'black','red');c.lathe([[.115,.05],[.09,.13],[.04,.17],[0,.175]],fine?10:7,'paper',{z:.08});for(const s of [-1,1])c.pole([s*.02,.10,.02],[s*.045,.36,.10],.006,'red',3);
  c.block(0,0,1.02,1.02,1.2);
  c.limb(flowing([[0,.05,-.62],[-.6,.015,-1.0],[-1.5,.015,-1.6],[-2.4,.015,-2.4],[-2.85,.015,-3.4],[-3.0,.015,-6.6]],fine?4:2),.007,3,'rope',false);
  // Six more bowls stand in a pile, licked clean, and beside them the clothes of a traveller, folded.
  for(let i=0;i<6;i++)bowl(d,{x:-.25+r.between(-.012,.012),y:i*.052,z:-.18},.12,.085);d.box(0,.14,.24,1.0,.28,.42,'black',ALL&~NY);pad(d,.5,.08,.34,'linen',{x:-.2,y:.28,z:.24});pad(d,.46,.07,.32,'tatamiTrim',{x:-.2,y:.35,z:.24});d.lathe([[.29,0],[.17,.10],[.05,.19],[0,.21]],fine?14:9,'rope',{x:.28,y:.28,z:.22});
  d.block(0,0,1.0,1.0,.6);r.lantern(c,-.75,.7,{y:2.35,power:8});trifles(r,['umbrellas','mats','leaves']);
}

/** A lantern as large as a hut stands on the floor and burns. A little door has been cut into the paper; inside lies a cushion. */
export function hut(r:Setting){
  const {main:c,second:d,fine}=r,R=.56,h=2.5,n=fine?22:14,rows=fine?9:6;
  const at=(t:number)=>R*(.70+.30*Math.sin(Math.PI*Math.min(1,Math.max(0,t)))**.6);
  const gap=(i:number,j:number)=>i>=Math.round(n*.56)&&i<Math.round(n*.56)+Math.ceil(n/7)&&j<rows*.42;
  for(let j=0;j<rows;j++){const t=j/rows,u=(j+1)/rows;for(let i=0;i<n;i++){if(gap(i,j))continue;const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2;c.sheet(1,1,(p,q)=>{const w=a+(b-a)*p,k=at(t+(u-t)*(1-q));return [Math.cos(w)*k,.10+(t+(u-t)*(1-q))*(h-.2),Math.sin(w)*k];},'washiLit',true);}}
  for(let j=1;j<rows;j++){const from=j<rows*.42?Math.round(n*.56)+Math.ceil(n/7):0,to=j<rows*.42?Math.round(n*.56)+n:n;c.limb(Array.from({length:to-from+1},(_,i)=>{const a=(from+i)/n*Math.PI*2,k=at(j/rows)+.006;return [Math.cos(a)*k,.10+j/rows*(h-.2),Math.sin(a)*k] as V;}),.008,3,'dark',false);}
  for(const y of [0,h-.12])c.lathe([[at(0)+.02,y],[at(0)+.05,y+.05],[at(0)+.02,y+.12],[at(0)-.05,y+.12],[at(0)-.05,y]],n,'black');c.limb(flowing([[-.36,h,0],[-.3,h+.30,0],[0,h+.42,0],[.3,h+.30,0],[.36,h,0]],3),.02,5,'black',false);
  // The cut-out leaf of paper leans beside its door.
  c.pose({x:-.62,z:-.42,ry:INWARDS*.7,rx:-.10},()=>{c.sheet(2,2,(u,v)=>[(u-.5)*.42,.95*(1-v)+.02,-.03*Math.cos((u-.5)*3)],'paper');for(const y of [.25,.6])c.box(0,y,-.03,.42,.010,.010,'dark');});
  pad(c,.5,.08,.5,'red',{y:.05});r.shine(c,0,1.25,0,9);c.block(0,0,1.1,1.1,2.5);
  // The scissors, and the ones that were tried before: small lanterns with small doors.
  d.box(0,.16,.20,1.02,.32,.42,'wood',ALL&~NY);for(const [i,k] of [.30,.42,.56].entries())d.pose({x:-.36+i*.34,y:i<2?.32:0,z:i<2?.2:-.28},()=>{d.lathe([[.10,0],[.19,.12],[.21,.30],[.19,.48],[.10,.60]].map(([q,y])=>[q*k*1.6,y*k*1.6]),fine?12:8,'paper');for(const y of [0,.58])d.lathe([[.0,y],[.115,y],[.115,y+.04],[0,y+.04]].map(([q,v])=>[q*k*1.6,v*k*1.6]),fine?10:7,'black');d.box(-.13*k*1.6,.2*k*1.6,-.13*k*1.6,.10*k,.26*k,.10*k,'black');});
  d.block(0,0,1.0,1.0,.8);trifles(r,['cushions','leaves','umbrellas']);
}

/** In a large hall what hangs hangs a little wider: it costs no more there than in a small one. */
export const spread=(r:Setting)=>Math.sqrt(r.hw*r.hd/36);
/** The lamp of a room where everything hangs: among the things, or on a post in a corner that nobody furnished. */
export const hung=(r:Setting,m:Craft,x:number,z:number,y:number)=>r.roofed?r.lantern(m,x,z,{y,power:8}):r.lantern(r.corners()[1],-.95,-.75,{y:2.3,power:8});
/** Paper cranes on threads, thousands, a cloud under the ceiling that comes down along the walls. The youngest ones are folded from black paper. */
export function cranes(r:Setting){
  const {middle,hw,hd,high,fine}=r,m=middle();
  const crane=(x:number,y:number,z:number,ry:number,key:'paper'|'red'|'black'|'gold',k=1)=>m.pose({x,y,z,ry,scale:k},()=>{m.sheet(2,1,(u,v)=>[(u-.5)*.30,.05*Math.abs(2*u-1)*1.6-.02,(v-.5)*.11*(1-Math.abs(2*u-1)*.7)],key);m.sheet(2,1,(u,v)=>[.004,.10*Math.abs(2*u-1)-.045+v*.05*(1-Math.abs(2*u-1)),(u-.5)*.30],key,true);});
  const strand=(x:number,z:number,low:number,step:number,key?:'black')=>{m.box(x,(low+r.top)/2,z,.006,r.top-low,.006,key??'rope',ALL&~NY&~PY);for(let y=low,i=0;y<high-.1;y+=step,i++)crane(x+.02*Math.sin(i*2.1),y,z+.02*Math.cos(i*1.7),i*1.3+x*3,key??(['paper','paper','red','paper','gold'] as const)[Math.floor(r.random()*5)],r.between(1.15,1.5));};
  // Thickest over one corner, thin at the other end of the room; nobody has to bend his head.
  const {main}=r,[tx,,tz]=main.world([.9,0,.9]),[ux,,uz]=m.world([0,0,0]),gap=(fine?1.09:1.76)*spread(r)**1.7;
  // Without a ceiling cords from wall to wall carry them.
  if(!r.roofed)for(let z=-hd+1.1;z<hd-.9;z+=gap)m.limb(slack([-hw+.1,high+.05,z],[hw-.1,high+.05,z],.05,4),.008,3,'rope',false);
  for(let x=-hw+1.1;x<hw-.9;x+=gap)for(let z=-hd+1.1;z<hd-.9;z+=gap){const far=Math.hypot(x-tx+ux,z-tz+uz)/(hw+hd);if(r.chance(1.05-far))strand(x+r.between(-.3,.3),z+(r.roofed?r.between(-.3,.3):0),high-Math.max(.4,1.0-far*.8),fine?.29:.40);}
  // Along the walls, away from the doors, they reach the floor.
  for(const [i,c] of [...r.corners(),...r.behind()].entries()){const [wx,,wz]=c.world([-.4,0,-.4]),[ox,,oz]=m.world([0,0,0]);
    for(let k=0;k<(fine?5:3);k++){const s=.5*k,[ax,,az]=c.world([-.45-s,0,-.40]),[bx,,bz]=c.world([-.40,0,-.45-s]);strand(ax-ox,az-oz,.35+k*.42+r.between(0,.2),fine?.34:.46,i===0?'black':undefined);if(k)strand(bx-ox,bz-oz,.35+k*.42+r.between(0,.2),fine?.34:.46,i===0?'black':undefined);}
    if(i===0){m.box(wx-ox,.15,wz-oz,.62,.30,.42,'wood',ALL&~NY);for(let k=0;k<6;k++)m.box(wx-ox+r.between(-.1,.1),.31+k*.008,wz-oz+r.between(-.05,.05),.2,.007,.2,'black');}}
  hung(r,m,.9,-.8,high-.95);
}

/** Ropes for ringing hang from the whole ceiling, worn smooth by hands. There is no bell on any of them. The bells lie in one corner, and every mouth has been stuffed with red cloth. */
export function bells(r:Setting){
  const {middle,hw,hd,high,top,fine}=r,m=middle(),keys=['red','linen','red','rope'] as const,gap=(fine?1.37:1.5)*spread(r);let i=0;
  const cord=(x:number,z:number,end:number,key:typeof keys[number])=>{
    // A strand of white laid round it, a wooden grip, a tassel.
    m.limb([[x,top,z],[x,end+.3,z]],.036,fine?5:4,key,false);const n=Math.round((top-end)*4.2);
    if(fine)m.limb(Array.from({length:n+1},(_,k)=>{const a=k*2.2;return [x+Math.cos(a)*.024,top-k/n*(top-end-.30),z+Math.sin(a)*.024] as V;}),.024,3,'linen',false);
    m.lathe([[.056,.21],[.056,.43]],fine?6:4,'wood',{x,y:end,z});m.lathe([[.095,.0],[.045,.21]],fine?6:4,key,{x,y:end,z});
  };
  if(!r.roofed)for(let x=-hw+1;x<hw-.6;x+=gap)m.pole([x,high+.06,-hd+.1],[x,high+.06,hd-.1],.05,'wood');
  for(let x=-hw+1;x<hw-.6;x+=gap)for(let z=-hd+1;z<hd-.6;z+=gap){i++;if(r.chance(.12))continue;cord(x,z+(i%2?.16:-.16),2.12+r.between(0,.42),keys[i*3%4]);}
  // Where no way leads they reach the floor and lie there in coils.
  for(const c of [...r.corners(),...r.behind()]){const [ox,,oz]=m.world([0,0,0]);for(let k=0;k<(fine?3:2);k++){const [x,,z]=c.world([-.45-k*.42,0,-.42-.14*(k%2)]);cord(x-ox,z-oz,.42+.5*k,keys[k]);}}
  const c=r.corners()[0],k=c.deep/.95;c.block(-.48*k,-.48*k,.94*k,.94*k,.8);c.pose({x:-.56*k,z:-.56*k,scale:1.16*k},()=>{
    const spot=(k:number):V=>k<9?[Math.cos(k*.7)*(k?.36:0),.13,Math.sin(k*.7)*(k?.36:0)]:k<13?[Math.cos(k*1.57)*.17,.33,Math.sin(k*1.57)*.17]:[0,.52,0];
    for(let k=0;k<14;k++){const [x,y,z]=spot(k),q=.125+.012*(k%3);c.pose({x,y,z,ry:k*2.1,rx:.5+.9*(k%3)},()=>{c.lathe([[0,-q],[q*.72,-q*.7],[q,-.012],[q,.012],[q*.72,q*.7],[0,q]],fine?10:6,'gold');c.lathe([[.028,-q*1.03],[.052,-q*.93]],5,'red');c.box(0,-q*.80,0,q*1.0,q*.42,.040,'red');});}});
  hung(r,m,.62,-.62,2.62);
}

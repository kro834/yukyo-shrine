import {ALL,NY,PY,PZ,flowing,type V} from './craft.ts';
import type {Setting} from './setting.ts';
import {bowl,clog,pad,pail,pair,screen,tiedBox,trail,tray,trifles} from './things.ts';

/** 祭殿: things that were being made ready for one night, and that night. Large pieces look towards the middle of the room,
 * which lies at −x −z of their square. */
const INWARDS=Math.PI/4;

/** A bridal litter set down in a hurry, its blind up. The white hood lies where she got out; the sandals of the four bearers
 * stand in a row with their toes against the wall. */
export function litter(r:Setting){
  const {main:c,second:d,fine}=r;
  c.pose({ry:INWARDS+Math.PI/2,x:.25,z:.25,scale:1.42},()=>{
    // One of its two rests has fallen over: the front lies on the floor.
    c.pose({y:.30,rz:.085},()=>{
      const l=1.46,w=1.0,h=1.18;
      c.box(0,.05,0,l,.10,w,'black');for(const x of [-1,1])for(const z of [-1,1]){c.box(x*(l/2-.03),h/2,z*(w/2-.03),.06,h,.06,'black');for(const y of [.12,h-.06])c.box(x*(l/2-.03),y,z*(w/2-.03),.075,.10,.075,'gold');}
      for(const x of [-1,1]){c.box(x*(l/2-.02),.36,0,.024,.56,w-.12,'red');c.box(x*(l/2-.02),.66,0,.05,.04,w-.12,'gold');c.box(x*(l/2-.02),.90,0,.016,.42,w-.12,'paper');for(const z of [-.24,0,.24])c.box(x*(l/2-.02),.90,z,.028,.42,.014,'black');}
      // The far side is closed; the door of the near side has been pushed back over it.
      c.box(0,.36,w/2-.02,l-.12,.56,.024,'red');c.box(0,.66,w/2-.02,l-.12,.04,.05,'gold');c.box(0,.90,w/2-.02,l-.12,.42,.016,'paper');for(let i=-3;i<=3;i++)c.box(i*.18,.90,w/2-.03,.014,.42,.03,'black');
      c.box(-l/4-.03,.58,-w/2+.02,l/2-.08,.98,.03,'red');c.box(-l/4-.03,.72,-w/2+.004,l/2-.26,.5,.012,'paper');for(const y of [.14,1.02])c.box(-l/4-.03,y,-w/2+.004,l/2-.08,.05,.014,'gold');
      // The blind of the open half, rolled up under the eave with its tassels.
      c.pole([.05,h-.12,-w/2-.02],[l/2-.06,h-.12,-w/2-.02],.055,'rope',fine?9:6);for(const x of [.14,l/2-.14])c.lathe([[.006,.0],[.028,-.02],[.02,-.10],[.034,-.24]].reverse() as [number,number][],6,'red',{x,y:h-.16,z:-w/2-.05});
      pad(c,.78,.13,.74,'red',{x:.16,y:.10});pad(c,.42,.10,.2,'linen',{x:.44,y:.22,z:.18,ry:.4});
      // A bent roof with lifted ends.
      const eave=(u:number,v:number):V=>{const x=(u-.5)*(l+.34),z=(v-.5)*(w+.40),q=1-Math.abs(2*v-1);return [x,h+.02+.24*Math.sin(q*Math.PI/2)+.05*Math.abs(2*u-1)**3,z];};
      c.sheet(fine?6:3,fine?12:6,(u,v)=>eave(u,v),'black');for(const u of [0,1])c.limb(Array.from({length:fine?9:5},(_,i)=>eave(u,i/(fine?8:4))),.022,fine?5:4,'gold',false);
      // The pole on which four men carried her.
      c.limb(flowing([[-1.58,h+.27,0],[-.9,h+.36,0],[0,h+.39,0],[.9,h+.36,0],[1.58,h+.27,0]],fine?4:2),.062,fine?9:6,'black');for(const x of [-1.55,-.62,.62,1.55])c.limb([[x-.04,h+(Math.abs(x)>1?.275:.375),0],[x+.04,h+(Math.abs(x)>1?.275:.375),0]],.068,fine?9:6,'gold');
      for(const x of [-.62,.62])c.box(x,h+.27,0,.07,.16,.16,'gold');
    });
    // The rest that still stands, and the one that does not.
    for(const z of [-.34,.34])c.bar([-.66,0,z],[-.60,.40,z*.8],.06,.06,'black');c.box(-.63,.38,0,.07,.06,.72,'black');
    c.pose({x:1.25,y:.03,z:-.72,ry:.6,rx:1.5},()=>{for(const z of [-.3,.3])c.bar([z*1.1,0,0],[z*.8,.4,0],.06,.06,'black');c.box(0,.38,0,.72,.06,.07,'black');});
  });
  // The hood, dropped at the door, and what it dragged along.
  trail(c,[[-.25,.62,-.55],[-.55,.16,-.85],[-.95,.03,-1.22],[-1.5,.02,-1.45],[-2.1,.01,-2.05]],s=>.40+.85*Math.sin(Math.PI*Math.min(1,s*1.1))**.6,'paper',.07,2.1);
  c.block(.15,.15,3.2,3.2,1.9);
  const wall=r.corners()[0];for(let i=0;i<4;i++)pair(wall,-1.0-i*.42,-.22+.03*(i%2),Math.PI+(i===2?.10:0),'rope');
  // What she brought: a long chest on its pole, boxes in red cord. The cord of one has been cut.
  d.pose({ry:.06},()=>{d.box(0,.42,.42,1.75,.62,.68,'black',ALL&~NY);d.box(0,.76,.42,1.81,.07,.74,'red');for(const x of [-.6,0,.6])d.box(x,.44,.42,.05,.67,.71,'gold',ALL&~NY);for(const x of [-.72,.72])for(const z of [.14,.70])d.box(x,.055,z,.1,.11,.1,'black',ALL&~NY);d.bar([-1.0,.95,.42],[1.0,.95,.42],.08,.10,'black');for(const x of [-.6,.6])for(const s of [-1,1])d.bar([x,.79,.42+s*.26],[x,.95,.42+s*.03],.022,.022,'gold');});
  tiedBox(d,.62,.40,.50,'black',{x:-.55,z:-.42,ry:-.12},'red');tiedBox(d,.50,.30,.42,'red',{x:-.55,y:.405,z:-.40,ry:.22},'gold');tiedBox(d,.56,.52,.50,'black',{x:.45,z:-.40,ry:.3},null);d.limb([[.2,.56,-.62],[.10,.3,-.72],[.02,.03,-.80],[-.2,.02,-.95]],.012,4,'red');
  d.block(0,0,1.95,1.75,1.05);
  r.andon(c,-1.5,.35,{tall:.95,wide:.36,power:8});trifles(r,['leaves','umbrellas','boxes']);
}

/** A hundred pairs of clogs, all with their toes to the visitor, as one puts them down for guests who are about to leave. One pair in the middle of the floor is turned round. */
export function clogs(r:Setting){
  const {main:c,second:d,fine}=r,straps=['red','black','red','linen'] as const;
  c.pose({z:.95},()=>{
    const w=3.3,h=3.0,cols=fine?9:8,rows=fine?8:7,dw=(w-.10)/cols,dh=(h-.34)/rows;
    c.box(0,h/2,.29,w,h,.03,'dark',ALL&~NY);for(const s of [-1,1])c.box(s*(w/2-.025),h/2,.05,.05,h,.52,'wood',ALL&~NY);c.box(0,.09,.05,w-.1,.18,.50,'dark',ALL&~NY);c.box(0,h+.02,.04,w+.10,.07,.60,'wood');
    for(let j=0;j<=rows;j++)c.box(0,.20+j*dh,.03,w-.10,.024,.48,'wood');for(let i=1;i<cols;i++)c.box(-w/2+.05+i*dw,.20+rows*dh/2,.03,.022,rows*dh,.46,'wood',ALL&~NY&~PY&~PZ);
    const empty=Math.floor(r.random()*cols)+cols*2;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)if(j*cols+i!==empty)pair(c,-w/2+.05+(i+.5)*dw,-.09+r.between(-.02,.03),r.between(-.04,.04),straps[(i*5+j*3)%4],true,.212+j*dh);
  });
  // The step before it, and the ones that found no room.
  c.box(0,.11,.20,3.3,.22,.72,'planks',ALL&~NY);const per=fine?9:6;for(let k=0;k<2;k++)for(let i=0;i<per;i++)pair(c,(i-(per-1)/2)*(3.1/per)+r.between(-.03,.03),.06+k*.32,r.between(-.05,.05),straps[(i+k)%4],true,.22);
  for(let k=0;k<3;k++)for(let i=0;i<per;i++)pair(c,(i-(per-1)/2)*(3.2/per)+r.between(-.05,.05),-.36-k*.36,r.between(-.09,.09),straps[(i*3+k)%4],!fine||k<2);
  c.block(0,.1,3.3,2.5,3);
  const m=r.middle();pair(m,.75,-.95,Math.PI+.1,'red');
  d.pose({ry:.05},()=>{for(let k=0;k<3;k++)for(let i=0;i<5;i++)pair(d,(i-2)*.36+r.between(-.03,.03),.62-k*.42,r.between(-.08,.08),'black',!fine);});
  // A bench nobody sat down on, the brushes for cleaning them, a pail.
  d.box(0,.40,-.62,1.7,.05,.36,'wood');for(const s of [-1,1])d.box(s*.68,.19,-.62,.06,.38,.30,'wood',ALL&~NY);pail(d,{x:.58,y:0,z:-.1,ry:.4},{water:true});d.box(-.3,.45,-.64,.24,.045,.07,'dark');d.box(.15,.45,-.6,.24,.045,.07,'dark');clog(d,{x:-.62,y:.43,z:-.6,ry:1.2},'red');
  d.block(0,0,1.9,1.72,.6);r.lantern(c,-1.1,-1.35,{y:2.3,power:8});trifles(r,['umbrellas','chest']);
}

/** The kettle hangs a man's height over the fire. The hook has been drawn up as far as it goes, and beneath it the ash is warm. */
export function hearth(r:Setting){
  const {main:c,second:d,fine,top:ceiling}=r,q=3.3,o=1.12,top=.30;
  for(const s of [-1,1]){c.box(0,top/2,s*(q+o)/4,q,top,(q-o)/2,'planks',ALL&~NY);c.box(s*(q+o)/4,top/2,0,(q-o)/2,top,o,'planks',ALL&~NY&~(PZ|32));}
  for(const s of [-1,1]){c.box(0,top+.012,s*(o/2+.045),o+.18,.05,.09,'black');c.box(s*(o/2+.045),top+.012,0,.09,.05,o,'black');}
  c.sheet(fine?8:4,fine?8:4,(u,v)=>[(u-.5)*o,.16+.07*Math.exp(-((u-.5)**2+(v-.5)**2)*22)+.012*Math.sin(u*17+v*11),(v-.5)*o],'concrete',true);
  for(let i=0;i<5;i++){const a=i*1.26+.3;c.limb([[Math.cos(a)*.36,.21,Math.sin(a)*.36],[Math.cos(a)*.05,.25,Math.sin(a)*.05]],.028,5,'black');}r.shine(c,-.12,.62,-.12,8);c.lathe([[.05,.225],[.09,.245],[.03,.27],[0,.27]],7,'light');
  // The drying rack under the roof, black with soot, and the hook with its carved fish.
  for(let i=0;i<5;i++){c.box(0,2.72,(i-2)*.54,2.5,.07,.09,'black');c.box((i-2)*.54,2.65,0,.09,.07,2.5,'black');}for(const x of [-1,1])for(const z of [-1,1])c.pole([x*1.05,2.72,z*1.05],[x*1.1,ceiling,z*1.1],.020,'rope',4);
  c.pole([0,ceiling,0],[0,2.05,0],.034,'black',fine?8:6);c.pole([0,2.1,.05],[0,1.86,.05],.012,'steel',5);
  c.pose({y:2.10,rz:.16},()=>c.plate([[-.34,.0],[-.20,-.08],[.10,-.07],[.24,-.01],[.36,-.09],[.36,.10],[.24,.03],[.08,.09],[-.20,.08]].map(([x,y])=>[x,y] as const),.05,'wood'));
  c.pose({y:1.32,scale:1.55},()=>{c.lathe([[.10,0],[.19,.04],[.225,.13],[.20,.23],[.10,.28],[.09,.30]],fine?16:9,'black');c.lathe([[.10,.295],[.05,.325],[.015,.33],[.022,.36],[0,.37]],fine?12:7,'black');c.limb(flowing([[-.19,.22,0],[-.17,.40,0],[0,.48,0],[.17,.40,0],[.19,.22,0]],fine?3:2),.011,fine?5:4,'steel',false);c.limb([[.20,.12,0],[.31,.17,0],[.35,.25,0]],s=>.032-.014*s,fine?7:5,'black');});
  // Four places round the fire. At three of them somebody has eaten.
  for(let i=0;i<4;i++)c.pose({ry:i*Math.PI/2,y:top},()=>{pad(c,.52,.07,.50,i===1?'red':'linen',{z:1.24,ry:r.between(-.12,.12)});if(i!==1){bowl(c,{x:-.10,z:.76});bowl(c,{x:.08,z:.73},.05,.035,'black','black');for(const s of [0,.018])c.pole([.17,.012,.66+s],[.18,.012,.86+s],.004,'red',3);}else bowl(c,{x:0,z:.76,y:.055,rx:Math.PI},.065,.055);});
  c.block(0,0,q,q,.45);
  // Firewood in a stack as neat as a wall, for a winter that is over.
  const rows=fine?7:5;for(let j=0;j<rows;j++)for(let i=0;i<8;i++){const y=.07+j*.132,x=(i-3.5)*.215+(j%2)*.05;d.limb([[x,y,-.16+r.between(-.05,.05)],[x+r.between(-.02,.02),y,.72]],.066,fine?6:5,(i*3+j)%4?'wood':'dark');}
  for(const s of [-1,1])d.box(s*.90,.54,.28,.07,1.08,.07,'dark',ALL&~NY);
  d.lathe([[.24,0],[.25,.36],[.23,.38],[0,.385]],fine?12:8,'wood',{x:.35,z:-.58});d.pose({x:.32,y:.37,z:-.56,rz:.72,ry:.5},()=>{d.pole([0,.06,0],[0,.72,0],.016,'wood',6);d.plate([[-.10,.0],[.05,.02],[.05,.11],[-.10,.15]],.035,'steel');});
  pail(d,{x:-.45,z:-.52},{water:true});d.block(0,.0,1.9,1.72,1.1);trifles(r,['chest','jars','mats']);
}

/** A loom with half a cloth on it, woven of black hair. It grows on: over the bench, across the floor, up the beam. */
export function loom(r:Setting){
  const {main:c,second:d,fine}=r,w=1.36;
  c.pose({ry:INWARDS*.62,x:.2,z:.2,scale:1.34},()=>{
    for(const s of [-1,1]){const x=s*w/2;c.box(x,.92,.62,.10,1.84,.11,'wood',ALL&~NY);c.box(x,.60,-.62,.10,1.20,.11,'wood',ALL&~NY);c.box(x,.42,0,.07,.13,2.5,'wood');c.box(x,1.12,.05,.06,.10,1.30,'dark');c.bar([x,1.80,.62],[x,1.42,-.34],.06,.09,'wood');c.box(x,.55,1.12,.09,1.1,.09,'wood',ALL&~NY);}
    c.box(0,1.80,.62,w+.24,.10,.09,'dark');c.box(0,1.16,-.62,w+.1,.08,.08,'dark');c.box(0,1.48,-.20,w+.08,.07,.07,'dark');c.box(0,.30,.62,w,.07,.07,'dark');
    // The beam with the warp, the beam with the cloth, and the threads between them.
    c.pole([-w/2-.1,1.04,1.12],[w/2+.1,1.04,1.12],.10,'black',fine?12:7);c.pole([-w/2-.1,.86,-.70],[w/2+.1,.86,-.70],.085,'black',fine?12:7);for(const s of [-1,1])c.lathe([[.18,-.02],[.18,.02],[.05,.02]],8,'wood',{x:s*(w/2+.12),y:1.04,z:1.12,rz:Math.PI/2});
    const n=fine?26:13;for(let i=0;i<n;i++){const x=(i/(n-1)-.5)*(w-.2);c.limb([[x,1.13,1.10],[x,1.0+(i%2?.05:-.05),.16],[x,.945,-.06]],.0055,3,'black',false);}
    c.sheet(fine?5:2,fine?6:3,(u,v)=>[(u-.5)*(w-.18),.945-.0*u+(-.012*Math.sin(v*Math.PI)),-.06-v*.63],'black');
    for(const z of [.14,.27]){for(const y of [.70,1.24])c.box(0,y,z,w-.1,.03,.024,'wood');const m=fine?20:10;for(let i=0;i<m;i++)c.box((i/(m-1)-.5)*(w-.18),.97,z,.006,.52,.006,'rope',ALL&~NY&~PY);for(const s of [-1,1])c.pole([s*.42,1.25,z],[s*.42,1.80,.55],.007,'rope',3);}
    c.box(0,.92,-.02,w-.1,.05,.04,'wood');c.box(0,1.08,-.02,w-.1,.04,.04,'wood');for(const s of [-1,1])c.bar([s*(w/2-.08),1.08,-.02],[s*(w/2-.08),1.78,.50],.03,.03,'wood');
    for(const s of [-.18,.18])c.bar([s,.05,-.35],[s,.16,.62],.10,.025,'wood');
    c.box(0,.50,-1.12,w-.06,.045,.30,'wood');for(const s of [-1,1])c.box(s*.5,.24,-1.12,.06,.48,.26,'wood',ALL&~NY);
    c.pose({x:.25,y:.985,z:-.35,ry:.3},()=>c.plate([[-.2,0],[-.1,-.03],[.1,-.03],[.2,0],[.1,.03],[-.1,.03]],.035,'red',{rx:Math.PI/2}));
    // It does not end at the beam.
    trail(c,[[0,.86,-.79],[.02,.58,-.90],[.05,.53,-1.12],[.02,.46,-1.32],[-.05,.10,-1.42],[-.10,.02,-1.62]],s=>w-.22-.25*s,'black',.04,.7);
  });
  const strands=fine?11:6;for(let i=0;i<strands;i++){const a=r.between(-.5,.5),b=r.between(-.3,.9);c.limb(flowing([[-.75+a*.6,.03,-1.02-a*.5],[-1.35+a,.03,-1.45+b*.2],[-2.0-b*.3,.03,-1.7+a*1.2],[-2.5-b,.03,-1.9+a*1.6+b*.5]],fine?4:2),s=>.011*(1-s*.8),3,'black',false);}
  for(let i=0;i<(fine?7:4);i++){const x=.45+i*.07;c.limb(flowing([[x,1.4,1.35],[x+.2,1.9,1.4-i*.05],[x+.05,2.8,1.35],[x-.2,r.top,1.0-i*.16]],fine?4:2),.007,3,'black',false);}
  c.block(.05,.05,3.3,3.3,2.4);
  // Baskets of it, combed and tied. On the low table lie the combs, by size.
  for(const [i,[x,z,k]] of ([[-.5,.48,1],[.32,.55,.86],[.75,-.02,.72]] as const).entries())d.pose({x,z,scale:k,ry:i},()=>{d.lathe([[.26,0],[.33,.36],[.31,.40],[.27,.36],[.24,.3]],fine?14:8,'rope');for(const y of [.10,.22,.34])d.hoop(.275+y*.17,.012,'wood',{y},fine?14:8,3);pad(d,.56,.26,.56,'black',{y:.24});for(let k=0;k<3;k++)d.limb(flowing([[(k-1)*.16,.48,0],[(k-1)*.22,.42,.24],[(k-1)*.26,.2,.36],[(k-1)*.3,.03,.42]],2),s=>.05*(1-s*.7),fine?6:4,'black',false);});
  d.box(-.15,.27,-.48,1.25,.04,.5,'wood');for(const x of [-.62,.32])for(const z of [-.66,-.3])d.box(x,.125,z,.05,.25,.05,'wood',ALL&~NY);for(let i=0;i<6;i++){const k=.10+i*.021;d.pose({x:-.62+i*.185,y:.294,z:-.48,ry:.05*(i%2)},()=>{d.box(0,.008,-.03,k,.014,.035,'gold');for(let j=0;j<(fine?6:3);j++)d.box((j/(fine?5:2)-.5)*(k-.012),.006,.025,.006,.010,.08,'gold');});}
  d.block(0,0,1.95,1.75,.75);r.andon(c,-1.55,.2,{tall:.85,power:8});trifles(r,['mats','chest','boxes']);
}

/** The stand of the dolls hangs from the ceiling with all its seven steps, set for the feast. Nobody sits on it: the boxes across the room were opened from inside. */
export function dolls(r:Setting){
  const {main:c,second:d,fine,high}=r,tiers=6,w=2.7,rise=.27,run=.36,z0=1.42;
  // Everything here is built upright and turned over as a whole.
  for(const x of [-1.2,1.2])for(const z of [-.5,1.3])c.box(x,(high+r.top)/2,z,.07,r.top-high+.04,.07,'black',ALL&~NY&~PY);
  c.pose({y:high-.02,rz:Math.PI},()=>{
    c.box(0,.03,z0-tiers*run/2+.1,w+.2,.06,tiers*run+.36,'black');
    for(let i=0;i<tiers;i++){const y=(i+1)*rise,z=z0-(tiers-1-i)*run;c.box(0,y/2+.03,z,w,y,run,'red',ALL&~NY&~PZ);for(const x of [-1.05,-.35,.35,1.05])c.box(x,y+.034,z,.05,.004,run,'black',PY);c.box(0,y+.022,z-run/2-.006,w,.03,.016,'gold');
      const seat=(x:number,k=1)=>{c.box(x,y+.05,z-.02,.19*k,.032,.16*k,'linen',ALL&~NY);if(fine)c.box(x,y+.068,z-.02,.12*k,.006,.09*k,'gold',ALL&~NY);};
      if(i===5){seat(-.36,1.25);seat(.36,1.25);screen(c,{y:y+.03,z:z+.11},6,.24,.36,'gold',.4);for(const s of [-1,1]){c.pole([s*.82,y+.03,z],[s*.82,y+.36,z],.009,'black',4);c.lathe([[.045,.34],[.06,.40],[.055,.48],[.03,.52]],fine?8:6,'paper',{x:s*.82,y,z});}}
      else if(i===4)for(const x of [-.5,0,.5])seat(x);else if(i===3)for(let k=-2;k<=2;k++)seat(k*.4,.9);
      else if(i===2){for(const s of [-1,1])seat(s*.95);for(const s of [-.3,.3])tray(c,{x:s,y:y+.034,z},.16,.09);}
      else if(i===1){for(const s of [-1,0,1])seat(s*.4,.9);for(const s of [-1,1]){c.pole([s*1.0,y+.03,z],[s*1.0,y+.17,z],.012,'dark',4);for(let k=0;k<3;k++)c.lathe([[.0,.12],[.085,.17],[.05,.24],[0,.26]],6,s>0?'gold':'red',{x:s*1.0+(k-1)*.06,y:y+(k%2)*.05,z});}}
      else for(let k=-3;k<=3;k++)k%2?tiedBox(c,.17,.13,.14,'black',{x:k*.32,y:y+.034,z},'gold'):c.box(k*.32,y+.09,z,.15,.11,.13,'black');}
  });
  // Below, the empty floor of the stand, swept clean, and one tray with sweets for whoever comes back.
  c.box(0,.11,.10,2.5,.22,2.3,'black',ALL&~NY);c.box(0,.235,.10,2.3,.03,2.1,'red');c.box(0,.205,-1.06,2.5,.03,.02,'gold');tray(c,{y:.25,z:-.5,ry:.2},.4,.15);bowl(c,{x:-.05,y:.41,z:-.52},.06,.05);c.lathe([[.02,0],[.05,.02],[.03,.055],[0,.07]],6,'linen',{x:-.05,y:.435,z:-.52});
  c.block(0,.05,2.6,2.5,.5);
  // Boxes of pale wood, lids pushed off, straw over the rims.
  for(const [i,[x,y,z,ry]] of ([[-.55,0,.45,.05],[.35,0,.5,-.1],[-.1,0,-.3,.35],[-.42,.40,.42,.3],[.75,0,-.2,-.5]] as const).entries())d.pose({x,y,z,ry},()=>{
    const b=.56,h=.38,t=.022;for(const s of [-1,1]){d.box(s*(b-t)/2,h/2,0,t,h,.44,'wood',ALL&~NY);d.box(0,h/2,s*(.44-t)/2,b-t*2,h,t,'wood',ALL&~NY);}d.box(0,.05,0,b-t*2,.02,.40,'dark',PY);
    pad(d,b-.05,.24,.38,'rope',{y:.10},.7);if(i!==2)d.pose({x:.34,y:i===3?-.36:.02,z:.12,rz:-1.12+i*.05},()=>d.box(0,.27,0,.03,.58,.46,'wood'));else d.box(.5,.02,-.42,.58,.03,.46,'wood');
    for(let k=0;k<(fine?6:3);k++)d.limb([[r.between(-.2,.2),h-.04,-.16],[r.between(-.24,.24),h+.05,-.26],[r.between(-.3,.3),h-.12,-.34]],.005,3,'rope',false);});
  d.block(.05,.05,1.95,1.75,.8);r.andon(c,-1.3,-1.18,{tall:.62,power:8});trifles(r,['boxes','leaves','cushions']);
}

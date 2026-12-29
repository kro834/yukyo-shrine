import {ALL,NY,PY,PZ,flowing,slack,type V} from './craft.ts';
import type {Setting} from './setting.ts';
import {hung,spread} from './house-scenes.ts';
import {bowl,pad,pair,trifles} from './things.ts';

/** 外縁: what a small town brought into the house when it was given up. */
const INWARDS=Math.PI/4;

/** Shelves of trays for silkworms up to the ceiling. The trays are eaten through, and everything is spun together, the lamp too. */
export function silk(r:Setting){
  const {main:c,second:d,fine,high}=r,top=Math.min(high,3.6)-.12,rows=fine?9:7,w=3.1,dep=1.1,z0=.55;
  for(const x of [-w/2,-.02,w/2])for(const z of [z0-dep/2,z0+dep/2])c.box(x,top/2,z,.075,top,.075,'dark',ALL&~NY);
  for(let j=0;j<rows;j++){const y=.28+j*(top-.35)/rows;for(const z of [z0-dep/2,z0+dep/2])c.box(0,y,z+(z<z0?-.05:.05),w+.1,.045,.04,'wood');
    for(const s of [-1,1]){const out=r.chance(.3)?-r.between(.2,.5):0;c.pose({x:s*w/4,y:y+.05,z:z0+out,rz:r.between(-.015,.015)},()=>{const a=w/2-.16,b=dep-.05;for(const k of [-1,1]){c.box(0,.03,k*b/2,a,.07,.025,'rope');c.box(k*a/2,.03,0,.025,.07,b,'rope');}
      // Bitten mats: a rim of plaited straw is left, more or less of it.
      const e=r.between(.15,.42),n=fine?9:6;c.sheet(n*2,1,(u,v)=>{const t=u*Math.PI*2,k=v?e+.10*Math.sin(t*5+j*2.1)+.07*Math.sin(t*9+s):1,q=Math.max(Math.abs(Math.cos(t)),Math.abs(Math.sin(t)));return [Math.cos(t)/q*(a/2-.01)*k,.012,Math.sin(t)/q*(b/2-.01)*k];},'tatami');});}}
  // Threads: sheets of them between the posts, from the shelves to the ceiling and to the floor.
  const web=(p:V,q:V,o:V,s:V)=>c.sheet(fine?5:3,fine?4:3,(u,v)=>{const b=.18*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),l=(i:0|1|2)=>(p[i]*(1-u)+q[i]*u)*(1-v)+(o[i]*(1-u)+s[i]*u)*v;return [l(0),l(1)-b*.4,l(2)-b];},'paper');
  web([-w/2,top,-.02],[-1.0,top-.05,-.05],[-w/2,top-.75,-.02],[-1.32,top-.42,-.05]);web([.55,1.5,-.03],[1.25,1.35,-.03],[.6,1.05,-.10],[1.15,.85,-.08]);
  for(let i=0;i<(fine?46:18);i++){const x=r.between(-w/2,w/2),y=r.between(.9,top);c.limb([[x,y,-.03],[x+r.between(-.7,.7),i%2?r.top:.02,r.between(-1.5,-.5)]],.005,3,'paper',false);}
  const pod=(x:number,y:number,z:number,k:number)=>c.lathe([[0,-.5],[.24,-.40],[.30,0],[.24,.40],[0,.5]].map(([a,b])=>[a*k,b*k]),fine?7:5,'linen',{x,y,z,rz:r.between(-.6,.6),rx:r.between(-.6,.6)});
  for(let i=0;i<(fine?34:16);i++)pod(r.between(-w/2,w/2),r.between(.4,top),z0-dep/2-r.between(.02,.10),r.between(.10,.17));
  // One cocoon is as large as a sack of rice, and open at its upper end.
  c.pose({x:-.85,y:1.62,z:-.85,rz:.12},()=>{c.lathe([[.0,-.72],[.30,-.60],[.44,-.2],[.42,.25],[.28,.58],[.19,.66]],fine?14:9,'paper');c.lathe([[.19,.66],[.24,.4],[0,.1]],fine?14:9,'dark');for(let i=0;i<5;i++)c.limb([[Math.cos(i*1.3)*.2,.6,Math.sin(i*1.3)*.2],[Math.cos(i*1.3)*.5,r.top-1.64,Math.sin(i*1.3)*.4]],.007,3,'paper',false);});
  c.block(0,.2,3.2,2.2,3);c.block(-.85,-.85,.9,.9,2.4);
  // Mulberry leaves in baskets, stripped to the ribs, and the ladle for the boiling.
  for(const [x,z,k] of [[-.45,.35,1],[.42,.3,.85]] as const)d.pose({x,z,scale:k},()=>{d.lathe([[.32,0],[.42,.42],[.39,.42],[.30,.05],[0,.05]],fine?14:9,'rope');for(let i=0;i<(fine?16:8);i++){const a=i*2.4;d.limb([[Math.cos(a)*.1,.1,Math.sin(a)*.1],[Math.cos(a)*.3,.55,Math.sin(a)*.3],[Math.cos(a)*.42,.62+.05*Math.sin(i),Math.sin(a)*.42]],.008,3,'dark',false);}});
  d.lathe([[.28,0],[.40,.12],[.42,.34],[.46,.36],[.36,.34],[.32,.28],[0,.28]],fine?16:10,'black',{x:0,z:-.45});d.lathe([[.33,.29],[0,.29]],10,'water',{z:-.45});d.block(0,0,1.9,1.72,.7);
  r.lantern(c,.75,-1.45,{y:2.2,power:8});trifles(r,['mats','jars','boxes']);
}

/** A festival float that was built in here and is larger than every door. Its roof stands against the ceiling, its ropes lead under the closed door. */
export function float(r:Setting){
  const {main:c,second:d,fine,high}=r,top=Math.min(high,3.7),R=.62;
  c.pose({ry:INWARDS*.45,x:.1,z:.1},()=>{
    for(const z of [-.95,.95])for(const x of [-.82,.82])c.pose({x,y:R,z,rz:Math.PI/2},()=>{const n=fine?20:12;c.lathe([[R-.13,-.07],[R,-.07],[R,.07],[R-.13,.07],[R-.13,-.07]],n,'black');c.lathe([[0,-.13],[.13,-.13],[.13,.13],[0,.13]],fine?10:7,'black');for(let i=0;i<(fine?10:7);i++){const a=i/(fine?10:7)*Math.PI*2;c.pole([Math.cos(a)*.1,0,Math.sin(a)*.1],[Math.cos(a)*(R-.12),0,Math.sin(a)*(R-.12)],.028,'red',4);}c.hoop(R+.004,.02,'gold',{y:x>0?-.075:.075},n,3);});
    for(const s of [-1,1])c.box(s*.60,.78,0,.14,.18,3.1,'black');for(const z of [-1.2,0,1.2])c.box(0,.80,z,1.3,.14,.14,'black');
    c.box(0,1.00,0,1.75,.12,2.5,'red');c.box(0,1.075,0,1.8,.035,2.55,'gold');
    for(const s of [-1,1]){for(let i=0;i<=(fine?8:5);i++)c.box(s*.84,1.26,-1.18+i*2.36/(fine?8:5),.04,.34,.04,'red',ALL&~NY&~PY);c.box(s*.84,1.45,0,.07,.05,2.5,'black');}c.box(0,1.45,1.2,1.7,.05,.07,'black');
    const eave=top-.74;for(const x of [-.74,.74])for(const z of [-1.08,1.08]){c.pole([x,1.09,z],[x,eave,z],.055,'red',fine?9:6);c.box(x,1.62,z,.14,.06,.14,'gold');}
    c.box(0,eave+.03,0,1.75,.11,2.45,'black');c.sheet(fine?12:6,1,(u,v)=>[(u-.5)*1.7,eave-.02-v*(.22+.07*Math.abs(Math.sin(u*Math.PI*4))),-1.22-.04*v],'red');for(const s of [-1,1])c.sheet(fine?12:6,1,(u,v)=>[s*(.87+.04*v),eave-.02-v*(.22+.07*Math.abs(Math.sin(u*Math.PI*5))),(u-.5)*2.4],'red');
    // The roof has bent where it met the ceiling: it was finished after the walls stood.
    const roof=(u:number,v:number):V=>{const x=(u-.5)*2.5,z=(v-.5)*3.2,q=1-Math.abs(2*u-1);return [x,Math.min(top-.02,eave+.10+.95*q**1.4+.12*Math.abs(2*v-1)**3),z];};c.sheet(fine?12:6,fine?5:3,roof,'black');for(const v of [0,1])c.limb(Array.from({length:fine?11:7},(_,i)=>roof(i/(fine?10:6),v)),.045,fine?5:4,'gold',false);
    // Lanterns that were never lit, in rows at the front.
    for(let j=0;j<2;j++)for(let i=0;i<5;i++)c.lathe([[.045,0],[.085,.07],[.085,.17],[.045,.24]],fine?8:5,i%2?'red':'paper',{x:-.6+i*.3,y:eave-.52-j*.30,z:-1.30});for(let j=0;j<2;j++)c.box(0,eave-.26-j*.30,-1.30,1.45,.03,.03,'black');
    for(const s of [-1,1])c.limb(flowing([[s*.5,.72,-1.55],[s*.55,.28,-1.85],[s*.45,.05,-2.2]],3),.035,fine?6:4,'rope');
  });
  c.block(0,0,3.3,3.3,3);
  // The ropes go across the room to a door.
  const m=r.middle(),[ax,,az]=c.world([-1.1,0,-1.75]),[ox,,oz]=m.world([0,0,0]),x=ax-ox,z=az-oz,way=-Math.sign(z);for(const s of [-1,1])m.limb(flowing([[x+s*.25,.04,z],[x*.55+s*.4,.03,z*.35],[s*.55-.2,.03,way*1.6],[s*.22+(r.hw%4===0?-2:0)*.8,.03,way*(r.hd-1.4)],[s*.18+(r.hw%4===0?-2:0),.03,way*(r.hd-.15)]],fine?5:3),.032,fine?5:4,'rope');
  // Straw sandals of those who pulled, in two rows.
  for(let i=0;i<8;i++){const s=i%2?1:-1;pair(d,s*.30+r.between(-.03,.03),-.70+(i>>1)*.42,r.between(-.1,.1),'rope',!fine);}for(const s of [-1,1])d.limb(slack([s*.9,.0,-.8],[s*.9,.0,.8],-.03),.03,4,'rope');
  for(let i=0;i<4;i++)d.lathe([[.045,0],[.085,.07],[.085,.17],[.045,.24]].map(([a,b])=>[a*1.5,b*1.5]),fine?9:6,i%2?'red':'paper',{x:-.45+i*.3,z:.75+.06*(i%2)});d.block(0,0,1.9,1.72,.4);
  r.andon(c,-1.62,.7,{tall:.9,wide:.34,power:8});trifles(r,['boxes','umbrellas','chest']);
}

/** The ticket office of a line that never came here. The clock has no hands; the suitcases stand in line, the first of them already open. */
export function tickets(r:Setting){
  const {main:c,second:d,fine}=r,w=2.9,h=2.7,z=-.10;
  c.box(0,.50,z,w,1.0,.10,'wood',ALL&~NY);c.box(0,1.04,z-.08,w+.1,.06,.42,'dark');for(let i=0;i<7;i++)c.box(-w/2+.21+i*.415,.52,z-.06,.03,.86,.03,'dark',ALL&~NY);
  for(const x of [-w/2+.05,-.5,.5,w/2-.05])c.box(x,1.75,z,.10,1.5,.10,'dark',ALL&~NY);c.box(0,h-.13,z,w,.30,.12,'dark');c.box(0,1.98,z,w,.05,.06,'dark');
  for(const s of [-1,1]){c.box(s*.97,1.52,z,.84,.90,.012,'glass');c.box(s*.97,1.52,z,.03,.90,.03,'dark');c.box(s*.97,2.27,z,.84,.50,.012,'paper');}
  // The window in the middle: a round hole behind bars, a tray worn hollow by coins, a light behind.
  for(let i=0;i<5;i++)c.pole([-.36+i*.18,1.07,z],[-.36+i*.18,1.96,z],.011,'gold',4);c.box(0,1.085,z-.10,.44,.03,.24,'gold');c.box(0,2.27,z,.86,.5,.012,'washiLit');
  for(const s of [-1,1]){c.box(s*(w/2-.03),h/2,.55,.06,h,1.25,'wood',ALL&~NY);}c.box(0,h/2,1.17,w-.1,h,.05,'wood',ALL&~NY);c.box(0,h+.02,.5,w+.24,.07,1.6,'dark');
  for(let j=0;j<4;j++){c.box(0,1.15+j*.33,1.05,w-.3,.025,.2,'dark');for(let i=0;i<(fine?16:8);i++)if((i*7+j*3)%5)c.box(-w/2+.25+i*(w-.5)/(fine?15:7),1.21+j*.33,1.04,.085,.10,.1,i%3?'paper':'red');}
  r.shine(c,0,2.22,-.45,7);
  // The clock over it.
  c.pose({y:h+.38,z:z-.05,rx:Math.PI/2},()=>{c.lathe([[0,.02],[.36,.02],[.40,-.02],[.40,-.12],[.34,-.10],[0,-.10]].reverse().map(([a,b])=>[a,b]),fine?20:12,'black');c.lathe([[0,-.112],[.345,-.112]],fine?20:12,'paper');for(let i=0;i<12;i++){const a=i*Math.PI/6;c.box(Math.cos(a)*.28,-.118,Math.sin(a)*.28,.03,.012,.03,'black');}});
  c.block(0,.25,3.1,2.15,3);
  // The line.
  const cases:[number,number,number,'dark'|'red'|'linen'|'black'|'wood'][]=[[.62,.46,.22,'dark'],[.55,.40,.20,'red'],[.70,.50,.24,'black'],[.50,.36,.18,'linen'],[.66,.52,.22,'wood']];
  cases.forEach(([a,b,t,key],i)=>c.pose({x:.15-i*.10+r.between(-.05,.05),z:-.62-i*.30,ry:r.between(-.10,.10)},()=>{c.box(0,b/2+.01,0,a,b,t,key);for(const s of [-1,1]){c.box(s*a*.30,b/2+.01,0,.035,b+.012,t+.012,'black',ALL&~NY);c.box(s*a*.47,b-.02,0,.05,.07,t+.014,'steel');}c.limb(flowing([[-.09,b+.01,0],[-.07,b+.07,0],[.07,b+.07,0],[.09,b+.01,0]],2),.012,4,'black',false);}));
  c.block(-.05,-1.15,.95,1.5,.6);
  // A waiting bench, and on it one case that lies open and holds nothing but tickets.
  d.box(0,.44,.45,1.8,.06,.46,'wood');d.box(0,.80,.70,1.8,.34,.045,'wood');for(const s of [-1,1]){d.box(s*.78,.21,.45,.07,.42,.42,'dark',ALL&~NY);d.box(s*.78,.70,.68,.07,.56,.06,'dark');}
  d.box(-.2,.52,.42,.7,.10,.40,'dark',ALL&~PY);d.pose({x:-.2,y:.58,z:.63,rx:-.25},()=>d.box(0,.20,0,.7,.40,.04,'dark'));for(let i=0;i<(fine?26:12);i++)d.pose({x:-.2+r.between(-.3,.3),y:.575+i*.0012,z:.42+r.between(-.16,.16),ry:r.random()*6},()=>d.box(0,0,0,.07,.003,.035,i%4?'paper':'red'));for(let i=0;i<(fine?16:8);i++)d.pose({x:r.between(-.8,.8),y:.004,z:r.between(-.75,.15),ry:r.random()*6},()=>d.box(0,0,0,.07,.003,.035,'paper',PY));
  d.block(0,0,1.9,1.72,1);trifles(r,['boxes','umbrellas','leaves']);
}

/** The wheel of a mill, three metres high, stands in the parlour. What it ground lies white on the floor: bowls, cups, all the china of the town. */
export function mill(r:Setting){
  const {main:c,second:d,fine}=r,R=1.55,n=fine?16:11;
  c.pose({ry:INWARDS,x:.2,z:.2},()=>{
    c.pose({y:R+.02,rx:Math.PI/2,z:.35},()=>{for(const y of [-.36,.36]){c.lathe([[R-.20,y-.035],[R,y-.035],[R,y+.035],[R-.20,y+.035],[R-.20,y-.035]],fine?30:18,'dark');for(let i=0;i<4;i++){const a=i*Math.PI/4+.2;c.bar([Math.cos(a)*(R-.15),y,Math.sin(a)*(R-.15)],[-Math.cos(a)*(R-.15),y,-Math.sin(a)*(R-.15)],.10,.07,'wood');}}
      for(let i=0;i<n*1.5;i++){const a=i/(n*1.5)*Math.PI*2;c.pose({x:Math.cos(a)*(R-.12),z:Math.sin(a)*(R-.12),ry:-a+.5},()=>c.box(0,0,0,.30,.68,.028,'wood'));}
      c.pole([0,-1.35,0],[0,.75,0],.13,'dark',fine?10:7);c.lathe([[.30,-.12],[.34,-.05],[.34,.05],[.30,.12]],10,'dark');});
    // The stamp, the mortar, the heap.
    for(const s of [-1,1])c.box(s*.52,1.15,-.95,.12,2.3,.14,'wood',ALL&~NY);c.box(0,2.25,-.95,1.3,.14,.18,'wood');c.box(0,1.62,-.95,1.0,.09,.12,'wood');c.box(.10,1.45,-.95,.17,1.75,.17,'dark');c.box(.10,.60,-.95,.21,.16,.21,'steel');
    c.lathe([[.34,0],[.42,.10],[.40,.44],[.33,.46],[.24,.22],[0,.18]],fine?14:9,'stone',{x:.10,z:-.95});c.lathe([[.30,.36],[.12,.46],[0,.50]],fine?12:8,'plaster',{x:.10,z:-.95});
    c.sheet(fine?12:7,fine?4:3,(u,v)=>{const a=u*Math.PI*2,k=v*(1.05+.14*Math.sin(a*3+1));return [.10+Math.cos(a)*k,.02+.17*(1-v)**1.6,-1.05-Math.sin(a)*k*.9];},'plaster',true);
  });
  for(let i=0;i<(fine?18:8);i++){const a=r.random()*6.28,k=r.between(.5,1.2);c.pose({x:-.52+Math.cos(a)*k,y:.02,z:-.62+Math.sin(a)*k,ry:a,rx:r.between(-.5,.5)},()=>c.plate([[0,0],[.09,.01],[.07,.07],[.01,.06]],.008,i%3?'paper':'tile',{rx:-Math.PI/2}));}
  c.block(.1,.1,3.2,3.2,3);
  // The next load waits in crates, washed.
  for(const [x,z] of [[-.45,.4],[.45,.4]] as const){d.box(x,.03,z,.82,.06,.7,'wood',ALL&~NY);for(const s of [-1,1]){d.box(x,.24,z+s*.35,.82,.4,.03,'wood',ALL&~NY);d.box(x+s*.40,.24,z,.03,.4,.67,'wood',ALL&~NY);}for(let i=0;i<(fine?9:5);i++)for(let k=0;k<2;k++)if((i+k)%4)bowl(d,{x:x-.27+(i%3)*.26,y:.30+k*.05+.02*(i%2),z:z-.21+Math.floor(i/3)*.21},.11,.075,'paper',i%2?'tile':'paper');}
  for(let k=0;k<7;k++)bowl(d,{x:-.35,y:k*.045,z:-.45},.12,.08,'paper','tile');for(let k=0;k<4;k++)bowl(d,{x:.05,y:k*.045,z:-.5},.12,.08,'tile','paper');bowl(d,{x:.45,z:-.42},.12,.08,'paper','red');d.block(0,0,1.9,1.72,.6);
  r.lantern(c,-1.6,.75,{y:2.35,power:8});trifles(r,['jars','mats','buckets']);
}

/** The barber's chair is tilted back and looks at the wall: every mirror is pasted over. The cloth is on the chair, the basin steams no more. */
export function barber(r:Setting){
  const {main:c,second:d,fine}=r;
  c.pose({x:-.35,z:-.45,ry:.5,scale:1.3},()=>{
    c.lathe([[.34,0],[.36,.03],[.30,.08],[.10,.12],[.09,.42],[.16,.46]],fine?16:10,'steel');
    c.pose({y:.50,rx:-.38},()=>{pad(c,.62,.16,.60,'red',{});c.box(0,-.02,0,.66,.06,.62,'steel');c.pose({y:.08,z:.30,rx:.30},()=>{c.box(0,.40,.06,.62,.82,.05,'steel');pad(c,.58,.14,.76,'red',{y:.42,z:.04,rx:-Math.PI/2});pad(c,.32,.13,.20,'red',{y:.98,z:.04,rx:-Math.PI/2});c.box(0,.90,.06,.05,.24,.03,'steel');});
      for(const s of [-1,1]){c.limb(flowing([[s*.36,.0,.28],[s*.37,.26,.26],[s*.37,.30,-.05],[s*.37,.22,-.28]],3),.024,fine?6:4,'steel');c.box(s*.37,.31,.06,.09,.05,.36,'black');}
      c.bar([0,-.04,-.28],[0,-.26,-.72],.10,.04,'steel');c.pose({y:-.28,z:-.78,rx:.5},()=>c.box(0,0,0,.52,.035,.24,'steel'));});
    // The cloth lies folded over one arm, and there is hair on it.
    c.sheet(fine?4:2,fine?6:4,(u,v)=>{const a=(v-.5)*1.0;return [.40+(v<.5?-.05:.06),.86-Math.abs(a)*1.1+.0*u,-.18+u*.36+.02*Math.sin(v*9)];},'paper');
  });
  // The wall of mirrors behind paper: strips, layer on layer, one corner has come loose and shows black glass.
  const z=1.55;c.box(0,1.55,z+.1,3.2,2.3,.06,'dark');c.box(0,.80,z-.10,3.2,.06,.44,'wood');c.box(0,.40,z-.02,3.1,.76,.26,'dark',ALL&~NY);
  for(let i=0;i<3;i++){const x=-1.05+i*1.05;c.box(x,1.74,z+.05,.86,1.56,.05,'gold');c.box(x,1.74,z+.02,.76,1.46,.012,'glass');const n=fine?11:7;for(let k=0;k<n;k++){if(i===1&&k===2)continue;c.pose({x:x+r.between(-.06,.06),y:1.10+k*1.32/n+r.between(-.05,.05),z:z+.008-k*.0015,rz:r.between(-.16,.16)},()=>c.box(0,0,0,.80,.17,.003,k%4===1?'linen':'paper',ALL&~PZ));}}
  c.sheet(3,3,(u,v)=>[.02+(u-.5)*.30-.10*v,1.36-.36*v,z-.01-.16*v*v],'paper');
  for(let i=0;i<5;i++)c.lathe([[.03,0],[.035,.10],[.015,.14],[.018,.17]],fine?8:5,i%2?'tile':'glass',{x:-1.3+i*.12,y:.83,z:z-.14});c.lathe([[.10,0],[.20,.09],[.19,.10],[0,.03]],fine?14:8,'tile',{x:.55,y:.83,z:z-.12});for(let i=0;i<4;i++)c.box(1.0+i*.09,.838,z-.14,.03,.012,.20,'steel');
  c.block(0,.02,3.3,3.3,2.8);
  // The pole that turned outside stands in here; hair lies swept into one heap, far too much of it.
  d.pose({x:.55,z:.5},()=>{d.lathe([[.17,0],[.19,.08],[.13,.14],[.13,.22]],10,'steel');d.lathe([[.115,.22],[.115,1.72]],fine?14:9,'paper');for(let k=0;k<2;k++)d.limb(Array.from({length:fine?22:12},(_,i)=>{const t=i/(fine?21:11),a=t*11+k*Math.PI;return [Math.cos(a)*.105,.26+t*1.42,Math.sin(a)*.105] as V;}),.030,4,k?'red':'black',false);d.lathe([[.15,1.72],[.16,1.80],[.08,1.90],[0,1.95]],10,'steel');});
  d.sheet(fine?14:8,4,(u,v)=>{const a=u*Math.PI*2,k=v*(.72+.08*Math.sin(a*4)+.05*Math.sin(a*9+1));return [-.25+Math.cos(a)*k,.46*(1-v)**1.4+.03*Math.sin(a*6)*v*(1-v)*3+.004,-.25-Math.sin(a)*k*.8];},'black',true);
  d.pose({x:.28,y:.05,z:-.55,ry:.9},()=>{d.pole([0,.02,0],[0,.62,.95],.014,'wood',5);d.box(0,.03,-.05,.34,.10,.07,'rope');});
  d.block(0,0,1.9,1.72,1);r.lantern(c,-1.45,-1.35,{y:2.45,power:8});trifles(r,['boxes','leaves','cushions']);
}

/** A telephone box in the middle of a sitting room, lit. The receiver hangs down and still turns the other way; notes are pasted over all the panes but one. */
export function phone(r:Setting){
  const {main:c,second:d,fine}=r,a=.52,h=2.45;
  c.box(0,.05,0,1.12,.10,1.12,'stone',ALL&~NY);for(const x of [-1,1])for(const z of [-1,1])c.box(x*a,h/2+.05,z*a,.075,h-.1,.075,'red',ALL&~NY);
  for(const y of [.14,.92,h-.42,h-.02]){for(const s of [-1,1]){c.box(0,y,s*a,a*2-.07,.07,.06,'red');c.box(s*a,y,0,.06,.07,a*2-.07,'red');}}
  c.box(0,h-.21,0,1.0,.32,1.0,'washiLit');for(const s of [-1,1])c.box(0,h-.21,s*.505,.52,.13,.01,'black');c.box(0,h+.05,0,1.22,.08,1.22,'red');c.lathe([[.62,.09],[.42,.24],[0,.30]],fine?14:8,'red',{y:h});
  for(const s of [-1,1]){c.box(0,.53,s*a,a*2-.08,.70,.03,'red');c.box(s*a,.53,0,.03,.70,a*2-.08,'red');c.box(0,1.47,s*a,.03,1.05,.035,'red');c.box(s*a,1.47,0,.035,1.05,.03,'red');}
  // The notes, inside of the glass.
  for(let i=0;i<(fine?52:22);i++){const f=i%4,u=r.between(-.40,.40),y=r.between(1.02,1.92);if(f===0&&u>0)continue;const q=f<2?0:Math.PI/2,s=f%2?1:-1;c.pose({ry:q},()=>c.pose({x:u,y,z:s*(a-.02),rz:r.between(-.2,.2)},()=>c.box(0,0,0,.13,.17,.003,i%9?'paper':'red')));}
  c.box(0,1.36,a-.16,.30,.42,.20,'black');c.lathe([[.10,0],[.105,.015],[.03,.02]],fine?12:8,'steel',{y:1.40,z:a-.27,rx:-Math.PI/2});c.limb(flowing([[.14,1.42,a-.2],[.22,1.05,a-.24],[.10,.72,a-.34],[.13,.60,a-.36]],fine?5:3),.011,4,'black',false);c.pose({x:.13,y:.47,z:a-.36,rz:.12},()=>c.limb([[0,-.12,0],[.04,-.09,0],[.05,0,0],[.04,.09,0],[0,.12,0]],s=>.018+.022*Math.abs(2*s-1)**4,fine?7:5,'black'));
  r.shine(c,0,h-.55,0,8);c.block(0,0,1.14,1.14,2.6);
  // Who waited here sat on a crate, long: cups, and coins in piles as high as a hand.
  d.box(0,.22,.18,.62,.44,.44,'wood',ALL&~NY);pad(d,.44,.07,.40,'red',{y:.44,z:.18});for(let i=0;i<7;i++){const k=2+(i*5)%6;d.lathe([[.022,0],[.022,k*.022],[0,k*.022]],6,'gold',{x:-.38+i*.10,z:-.22+.05*(i%2)});}for(let i=0;i<3;i++)bowl(d,{x:-.32+i*.13,z:-.42},.04,.07,'pottery','black');
  d.block(0,0,1.0,1.0,.55);trifles(r,['leaves','boxes','umbrellas'],1);
}

/** A round post box. It has been full for years: letters have grown out of its mouth, down to the floor and into the corners. */
export function post(r:Setting){
  const {main:c,second:d,fine}=r,n=fine?18:11;
  c.lathe([[.40,0],[.42,.12],[.36,.16],[.34,.20],[.34,1.42],[.40,1.46],[.41,1.52],[.36,1.58],[.20,1.72],[.05,1.80],[0,1.86]],n,'vermilion');c.hoop(.345,.018,'black',{y:.62},n,4);c.box(0,1.26,-.33,.34,.10,.07,'black');c.box(0,.86,-.335,.30,.42,.03,'vermilion');c.box(.09,.86,-.36,.03,.05,.02,'gold');c.box(0,1.36,-.345,.40,.035,.12,'vermilion');
  const letter=(x:number,y:number,z:number,ry:number,rx=0,k=1,key:'paper'|'linen'|'red'='paper')=>c.pose({x,y,z,ry,rx},()=>{c.box(0,0,0,.20*k,.006,.12*k,key);c.box(.06*k,.0035,.03*k,.03*k,.003,.035*k,'red',PY);});
  for(let i=0;i<(fine?24:11);i++)letter(r.between(-.12,.12),1.28-.03*(i%3),-.38-.03*(i%5),r.between(-.4,.4),r.between(.2,1.0));
  // A slope of them, held together by a rounded heap below.
  const heap=(a:number)=>.62+.16*Math.sin(a*3+.7);c.sheet(fine?16:9,fine?5:3,(u,v)=>{const a=u*Math.PI*2,k=.30+v*(heap(a)+(Math.sin(a)>.2?.32*Math.sin(a):0));return [Math.cos(a)*k,.62*(1-v)**1.5*(.75+.25*Math.sin(a)),-Math.sin(a)*k-.05];},'paper',true);
  for(let i=0;i<(fine?110:44);i++){const a=r.random()*Math.PI*2,v=r.random()**.7,k=.32+v*(heap(a)+(Math.sin(a)>.2?.40*Math.sin(a):0));letter(Math.cos(a)*k,.63*(1-v)**1.5*(.75+.25*Math.sin(a))+.015,-Math.sin(a)*k-.05,r.random()*6,r.between(-.15,.15),r.between(.9,1.15),i%5?'paper':'linen');}
  for(let i=0;i<(fine?26:10);i++){const t=i/26;letter(-.9-t*3.4+r.between(-.35,.35),.012,-1.0-t*3.2+r.between(-.4,.4),r.random()*6);}
  c.block(0,0,1.1,1.1,1.8);
  // Across the room a desk with pen and ink, and one address written again and again.
  d.box(0,.66,.10,1.0,.05,.62,'wood');for(const x of [-.42,.42])for(const z of [-.14,.34])d.box(x,.32,z,.06,.64,.06,'dark',ALL&~NY);for(let k=0;k<5;k++)d.box(-.24,.695+k*.012,.12,.22,.011,.14,'paper');d.pose({x:.12,y:.692,z:.08,ry:.15},()=>{d.box(0,0,0,.21,.008,.13,'paper');for(let k=0;k<3;k++)d.box(-.05+k*.05,.005,0,.012,.003,.09,'black',PY);});d.lathe([[.04,0],[.045,.05],[.02,.06]],7,'black',{x:.33,y:.685,z:.2});d.pole([.33,.73,.2],[.40,.95,.24],.007,'wood',4);d.box(0,.24,-.36,.36,.03,.32,'wood');for(const s of [-1,1])d.box(s*.14,.115,-.36,.04,.23,.26,'wood',ALL&~NY);
  d.block(0,0,1.0,1.0,.8);r.lantern(c,-.95,-.65,{y:2.4,power:8});trifles(r,['boxes','chest'],1);
}

/** Two hundred umbrellas hang open under the ceiling. Under one, in a corner, the floor is wet. */
export function umbrellas(r:Setting){
  const {middle,hw,hd,high,fine}=r,m=middle();
  const shade=(x:number,y:number,z:number,R:number,key:'paper'|'red'|'black'|'tatamiTrim',lean:number,ry:number)=>m.pose({x,y,z,ry,rx:Math.PI+lean},()=>{const n=fine?10:6;m.lathe([[R,0],[R*.52,.13],[.03,.24]],n,key);m.lathe([[.03,.225],[R*.52,.115],[R*.99,-.01]],n,key);m.limb([[0,-.52,0],[0,.27,0]],.014,3,'wood',false);});
  const keys=['red','paper','black','paper','red','tatamiTrim'] as const;let i=0;const g=1.42*spread(r);
  if(!r.roofed)for(let z=-hd+1;z<hd-.75;z+=g*.9)m.limb(slack([-hw+.1,high,z],[hw-.1,high,z],.05,4),.009,3,'rope',false);
  // Upside down, handles upwards: they hang by them.
  for(let x=-hw+1;x<hw-.6;x+=g)for(let z=-hd+1;z<hd-.75;z+=g*.9){i++;if(!fine&&i%3===0)continue;const y=high-.62-.16*Math.abs(Math.sin(i*2.3));shade(x+(i%2?.12:-.12),y,z+r.between(-.12,.12),r.between(.56,.72),keys[Math.floor(r.random()*6)],r.between(-.22,.22),r.random()*6);}
  const [c,other]=r.behind(),wet=(x:number,z:number,k:number)=>{c.lathe([[k,.006],[0,.009]],fine?14:9,'water',{x,z});};
  if(c.x){c.pose({x:-.95,z:-.45},()=>{c.lathe([[.62,1.12],[.32,1.27],[.03,1.38]],fine?14:9,'red');c.lathe([[.03,1.36],[.32,1.25],[.61,1.11]],fine?14:9,'red');c.pole([0,.02,0],[0,1.44,0],.016,'wood',5);c.box(0,.03,0,.30,.06,.30,'stone',ALL&~NY);});wet(-.95,-.5,.42);pair(c,-1.0,-.52,.2,'red');}
  for(const k of [other,...r.corners()])if(k.x)for(let n=0;n<3;n++)k.pose({x:-.7-n*.30,z:-.10,rx:.10,rz:r.between(-.08,.08)},()=>{k.lathe([[.012,.05],[.06,.16],[.035,.74],[.012,.80]],6,keys[(n*2+1)%6]);k.pole([0,.78,0],[0,1.08,0],.012,'wood',4);});
  hung(r,m,.75,-.7,high-1.05);
}

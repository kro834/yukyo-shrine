import {ALL,NY,PZ,flowing,slack,type Craft,type V} from './craft.ts';
import type {Setting} from './setting.ts';
import {hung,spread} from './house-scenes.ts';
import {bowl,coil,pad,pail,sacred,trifles} from './things.ts';

/** 深淵: what was let down into the rock, and what came up. */
const INWARDS=Math.PI/4;
/** Links in a line, every second one turned. */
const chain=(c:Craft,p:V,q:V,size:number,sag=0)=>{
  const long=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),n=Math.max(2,Math.round(long/(size*1.55))),line=slack(p,q,sag,n);
  for(let i=0;i<n;i++){const a=line[i],b=line[i+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz);
    c.pose({x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z:(a[2]+b[2])/2,ry:Math.atan2(dx,dz),rx:Math.PI/2-Math.asin(dy/l)},()=>c.pose({ry:i%2?0:Math.PI/2},()=>{const w=size*.36,h=l*.5+size*.18;c.limb([[-w,-h*.6,0],[-w,h*.6,0],[0,h,0],[w,h*.6,0],[w,-h*.6,0],[0,-h,0],[-w,-h*.6,0]],size*.14,c.fine?4:3,'steel',false);}));}
};
const boulder=(c:Craft,x:number,y:number,z:number,w:number,h:number,d:number,seed:number,key:'rock'|'stone'='rock')=>c.pose({x,y,z,ry:seed},()=>c.lathe([[.62,0],[.98,.22],[1,.52],[.78,.84],[.40,.97],[0,1]].map(([a,b],i)=>[a*w/2*(1+.09*Math.sin(seed*7+i*2.3)),b*h]),c.fine?9:6,key,{scale:1,rz:.04*Math.sin(seed*5),rx:(d/w-1)*.05}));

/** A boat hangs on four chains at the height of the eyes. It drips; the pool under it is the only water far and wide. */
export function boat(r:Setting){
  const {main:c,second:d,fine}=r,L=4.3,W=.80,y=2.18;
  c.pose({ry:INWARDS+Math.PI/2,x:.1,z:.1},()=>{
    const form=(s:number)=>(u:number,v:number):V=>{const q=Math.abs(2*u-1),w=W*(1-q**2.6)**.62*s+.012,t=.52*(1-.35*q**2)*s,a=(v-.5)*Math.PI;return [(u-.5)*L*(s>.95?1:.94),y+.34*q**2.2-Math.cos(a)**.8*t,Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.8*w];};
    c.pose({rz:.05,y:-.05},()=>{
      c.sheet(fine?16:9,fine?8:5,(u,v)=>form(1)(u,1-v),'wood',true);c.sheet(fine?16:9,fine?8:5,form(.93),'dark',true);
      for(const s of [0,1])c.limb(Array.from({length:fine?17:9},(_,i)=>{const p=form(.97)(i/(fine?16:8),s);return [p[0],p[1]+.02,p[2]] as V;}),.036,fine?5:4,'dark',false);
      for(const x of [-1.2,-.3,.7])c.box(x,y-.06,0,.20,.035,1.36,'wood');
      // Nobody sits on the thwarts, but in the bottom lie nets, and a lamp has been left burning.
      pad(c,1.0,.26,.7,'rope',{x:.25,y:y-.42},.3);r.flame(c,-.75,y-.04,0,8);c.lathe([[0,-.05],[.09,-.05],[.09,-.02],[0,-.02]],8,'dark',{x:-.75,y:y});
      for(const x of [-1.45,1.45])for(const s of [-1,1])chain(c,[x,y+.10,s*.52],[x*.82,r.top+.05,s*.30],fine?.13:.20);
      c.bar([-1.9,y+.14,.45],[1.9,y+.10,.95],.05,.07,'wood');c.pose({x:2.0,y:y+.10,z:.97,ry:-.13},()=>c.box(0,0,0,.75,.03,.17,'wood'));
      for(let i=0;i<(fine?9:5);i++){const u=.2+i*.07,p=form(1)(u,.5);c.limb([[p[0],p[1]+.02,0],[p[0]+.02,p[1]-.16-.05*(i%3),.01],[p[0],p[1]-.36-.12*(i%2),0]],s=>.018*(1-s*.8),3,'tatamiTrim',false);}
    });
    c.sheet(fine?20:11,2,(u,v)=>{const a=u*Math.PI*2,k=v*(1+.10*Math.sin(a*3)+.06*Math.sin(a*5+1));return [Math.cos(a)*k*1.75,.012,-Math.sin(a)*k*.95];},'water',true);
  });
  c.block(0,0,3.0,3.0,2.9);
  // What was thrown out to make it lighter.
  boulder(d,-.45,0,.4,.8,.55,.7,1.3);boulder(d,.15,0,.55,.55,.38,.5,2.2);coil(d,{x:.5,z:-.1},.34,4,.028);d.lathe([[.20,0],[.26,.18],[.25,.42],[.20,.56],[.17,.56],[.17,.1],[0,.1]],fine?12:8,'wood',{x:-.35,z:-.35});d.pole([-.9,.05,-.65],[.9,.05,-.5],.035,'wood');d.block(0,0,1.9,1.72,.6);trifles(r,['mats','jars','buckets']);
}

/** One well and nine pails. Eight stand full in a ring, the ninth is upside down, and something keeps it down with a stone. */
export function pails(r:Setting){
  const {main:c,second:d,fine,high}=r,R=.92,n=fine?14:9;
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){const a=(i+(j%2)/2)/n*Math.PI*2;c.pose({x:Math.cos(a)*R,z:Math.sin(a)*R,y:.15+j*.27,ry:-a+Math.PI/2+r.between(-.05,.05)},()=>c.box(0,0,0,R*2*Math.PI/n*.96,.255,.34+r.between(-.03,.05),'rock',ALL&~NY));}
  c.lathe([[R-.17,0],[R-.17,.84]].reverse() as [number,number][],n,'black');c.lathe([[R-.16,.40],[0,.40]],n,'water');
  const top=Math.min(high-.2,3.35);for(const s of [-1,1]){c.box(s*1.28,top/2,0,.20,top,.20,'dark',ALL&~NY);c.bar([s*1.28,top-.75,0],[s*.7,top-.08,0],.11,.12,'dark');}c.box(0,top,0,3.3,.24,.24,'dark');
  c.pose({y:top-.52,rx:Math.PI/2},()=>{c.hoop(.33,.05,'black',{},fine?18:11,5);for(let i=0;i<3;i++){const a=i*Math.PI/3;c.bar([Math.cos(a)*.3,0,Math.sin(a)*.3],[-Math.cos(a)*.3,0,-Math.sin(a)*.3],.05,.04,'black');}});c.box(0,top-.25,0,.08,.55,.05,'steel');
  c.pole([.33,top-.52,0],[.33,.42,0],.022,'rope',fine?6:4);c.limb(flowing([[-.33,top-.52,0],[-.38,1.5,-.2],[-.7,.92,-.85],[-1.2,.05,-1.3],[-1.6,.03,-1.0]],3),.022,fine?5:4,'rope',false);
  for(let i=0;i<9;i++){const a=Math.PI*(1.02+i*.114),k=1.62,x=Math.cos(a)*k,z=Math.sin(a)*k;if(i===4){pail(c,{x,z,y:.27,rx:Math.PI,ry:.4},{r:.18,h:.27,bail:false});boulder(c,x,.27,z,.26,.19,.24,3.1);sacred(c,[x-.24,.16,z-.02],[x+.24,.16,z-.02],.04,2,.014);}else pail(c,{x,z,ry:a},{r:.18,h:.27,water:true});}
  c.block(.0,.0,2.5,2.5,2.9);
  // Across the room everybody who drew water has made a stroke on the rock.
  boulder(d,-.1,-.02,.25,1.7,1.35,1.2,.8);boulder(d,.62,0,-.35,.7,.5,.6,2.6);for(let j=0;j<4;j++)for(let i=0;i<(fine?11:7);i++)d.pose({x:-.62+i*(fine?.10:.16),y:.42+j*.17,z:-.64+j*.055,rx:-.3,rz:r.between(-.08,.08)},()=>d.box(0,0,0,.014,.11,.02,'paper',PZ|32));bowl(d,{x:-.6,z:-.7},.09,.06);d.block(0,0,1.9,1.72,1.2);
  r.lantern(c,.78,-1.12,{y:2.35,power:8});trifles(r,['buckets','jars','mats']);
}

/** Beds cut into the rock, three over three. Five have straw, a bowl and a peg for the clothes; the sixth has been walled up from outside, not long ago. */
export function beds(r:Setting){
  const {main:c,second:d,fine}=r,w=3.3,h=3.05,z0=.45,dep=2.3,wall=.30,cell=(w-wall*3)/2;
  c.box(0,h/2,z0+dep/2-.12,w,h,.24,'rock',ALL&~NY);for(const x of [-w/2+wall/2,0,w/2-wall/2])c.box(x,h/2,z0-.12,wall,h,dep-.24,'rock',ALL&~NY);
  for(let j=0;j<4;j++)for(const s of [-1,1])c.box(s*(cell+wall)/2,.16+j*.90,z0-.12,cell,j?.24:.32,dep-.24,'rock',j?ALL:ALL&~NY);
  for(let i=0;i<(fine?9:5);i++)boulder(c,-w/2+.2+i*(w-.4)/(fine?8:4),h-.12,z0-dep/2+.5+.5*(i%3),.95,.42+.14*(i%2),.8,i*1.7);
  let k=0;for(const j of [0,1,2])for(const s of [-1,1]){const x=s*(cell+wall)/2,y=.32+j*.90-(j?.04:0);k++;
    if(k===4){for(let b=0;b<4;b++)for(let i=0;i<3;i++)c.pose({x:x-cell/2+cell*(i+.5+(b%2)*.0)/3+r.between(-.02,.02),y:y+.085+b*.158,z:z0-dep/2+.16,ry:r.between(-.08,.08)},()=>c.box(0,0,0,cell/3-.02,.145,.24+r.between(-.03,.05),b%2?'stone':'concrete'));c.box(x,y+.32,z0-dep/2+.20,cell,.64,.20,'plaster');continue;}
    pad(c,cell-.08,.13,dep-.5,'rope',{x,y,z:z0-.12},.2);pad(c,cell-.18,.10,1.15,k===5?'red':'linen',{x:x+r.between(-.03,.03),y:y+.10,z:z0+.1+r.between(-.2,.1),ry:r.between(-.06,.06)},.3);pad(c,.42,.10,.2,'linen',{x,y:y+.12,z:z0-dep/2+.36,ry:r.between(-.2,.2)});
    c.pole([x-s*(cell/2-.04),y+.52,z0-dep/2-.05],[x-s*(cell/2-.04),y+.52,z0-dep/2+.2],.014,'wood',5);}
  for(const s of [-1,1])c.bar([-.10+s*.2,0,z0-dep/2-.42],[-.10+s*.17,2.3,z0-dep/2-.06],.05,.06,'wood');for(let i=1;i<7;i++){const t=i/7;c.pole([-.30,t*2.3,z0-dep/2-.42+t*.36],[.10,t*2.3,z0-dep/2-.42+t*.36],.02,'wood',5);}
  c.block(0,z0-.15,w,2.6,3);
  // The trough of mortar, the trowel, bricks that were too many.
  for(let i=0;i<(fine?12:7);i++)d.pose({x:.42+(i%3)*.22-.1,y:.075+Math.floor(i/3)*.15,z:.35+r.between(-.03,.03),ry:Math.PI/2+r.between(-.08,.08)},()=>d.box(0,0,0,.34,.145,.2,i%2?'stone':'concrete'));
  d.box(-.4,.06,-.1,.95,.12,.62,'wood',ALL&~NY);for(const s of [-1,1]){d.box(-.4,.17,-.1+s*.31,.95,.18,.04,'wood');d.box(-.4+s*.47,.17,-.1,.04,.18,.6,'wood');}pad(d,.86,.12,.54,'plaster',{x:-.4,y:.10,z:-.1},.2);d.pose({x:-.25,y:.24,z:-.12,rx:-.3,ry:.6},()=>{d.plate([[-.07,0],[.07,0],[.02,.22],[-.02,.22]],.008,'steel',{rx:-Math.PI/2});d.pole([0,.02,.0],[0,.06,.16],.018,'wood',6);});pail(d,{x:.5,z:-.45},{water:true});
  d.block(0,0,1.9,1.72,.6);r.lantern(c,.95,-1.32,{y:2.3,power:8});trifles(r,['mats','buckets','jars']);
}

/** A windlass for eight men. Its chain leads down through the floor and is taut; the bars are lashed, so that it does not turn back. */
export function windlass(r:Setting){
  const {main:c,second:d,fine}=r;
  c.lathe([[1.0,0],[1.0,.14],[.62,.18],[.40,.30],[.40,1.0],[.60,1.10],[.60,1.36],[.52,1.46],[0,1.48]],fine?18:10,'dark',{x:.1,z:.1});for(let i=0;i<8;i++){const a=i*Math.PI/4;c.bar([.1+Math.cos(a)*.40,.2,.1+Math.sin(a)*.40],[.1+Math.cos(a)*.40,1.05,.1+Math.sin(a)*.40],.09,.12,'wood');}
  for(let i=0;i<8;i++){const a=i*Math.PI/4+.12,k=i===5?1.05:1.75;c.bar([.1+Math.cos(a)*.5,1.23,.1+Math.sin(a)*.5],[.1+Math.cos(a)*k,1.23+(i===5?.05:0),.1+Math.sin(a)*k],.085,.085,'wood');}for(const y of [1.11,1.35])c.hoop(.615,.028,'steel',{x:.1,y,z:.1},fine?18:10,4);
  for(let j=0;j<4;j++)c.hoop(.47,.055,'steel',{x:.1,y:.38+j*.125,z:.1,rx:.03},fine?16:10,fine?5:4);
  // The hole it comes from: a frame of beams, broken from below at one side.
  c.pose({x:-1.05,z:-1.02,ry:INWARDS},()=>{for(const s of [-1,1]){c.box(s*.42,.10,0,.18,.20,1.1,'dark',ALL&~NY);c.box(0,.10,s*.46,.66,.20,.18,'dark',ALL&~NY);}c.box(0,.012,0,.7,.01,.76,'black');for(let i=0;i<4;i++)c.pose({x:-.25+i*.17,y:.24,z:.30,rx:-.6-r.random()*.5},()=>c.box(0,.12,0,.14,.30,.03,'wood'));});
  chain(c,[-1.05,.0,-1.02],[-.32,.62,-.30],fine?.20:.28);chain(c,[-.32,.62,-.30],[-.22,.50,.42],fine?.20:.28);
  // Lashed to a post that already leans.
  c.pose({x:1.35,z:-1.25,rz:.10,rx:.08},()=>{c.box(0,r.top/2,0,.24,r.top+.1,.24,'dark',0b111011);for(let j=0;j<5;j++)c.hoop(.19,.028,'rope',{y:1.05+j*.06,rz:.05*(j%2)},8,4);});for(let k=0;k<3;k++)c.limb(slack([1.2,1.12+k*.05,-1.2],[.95,1.2+k*.03,-.82],.02+.02*k,3),.026,4,'rope');
  c.block(.05,.05,3.3,3.3,1.5);
  // Eight pairs of gloves would hang here. There are eight shoulder straps, and all of them have torn.
  for(const s of [-1,1])d.box(s*.85,.9,.45,.10,1.8,.10,'wood',ALL&~NY);d.box(0,1.72,.45,1.9,.09,.07,'wood');for(let i=0;i<8;i++){const x=-.68+i*.195,l=.5+.55*((i*5)%8)/8;d.pole([x,1.70,.36],[x,1.70,.45],.013,'steel',4);d.sheet(1,fine?4:2,(u,v)=>[x+(u-.5)*(.09-.03*v)+.03*Math.sin(v*5+i),1.70-v*l,.37-.03*Math.sin(v*3)],'rope');}coil(d,{x:.1,z:-.35},.42,4,.036);d.block(0,0,1.9,1.72,1.8);
  r.lantern(c,-1.25,.85,{y:2.4,power:8});trifles(r,['jars','mats']);
}

/** A pagoda of thirteen stones has fallen over in the hall. It has not broken: it lies there bent, like a spine. */
export function spine(r:Setting){
  const {main:c,second:d,fine}=r,n=11,line=(t:number):V=>[1.35-2.85*t-.35*Math.sin(t*Math.PI),.50+1.25*Math.sin(Math.PI*Math.min(1,t*1.08))**1.2*(1-t*.25),-1.35+2.85*t-.35*Math.sin(t*Math.PI)+.25*Math.sin(t*6)];
  for(let i=0;i<n;i++){const t=i/(n-1),p=line(t),q=line(Math.min(1,t+.05)),o=line(Math.max(0,t-.05)),dx=q[0]-o[0],dy=q[1]-o[1],dz=q[2]-o[2],l=Math.hypot(dx,dy,dz),k=1.32-t*.72;
    c.pose({x:p[0],y:p[1],z:p[2],ry:Math.atan2(dx,dz),rx:Math.PI/2-Math.asin(dy/l)},()=>c.pose({ry:.10*Math.sin(i*2.7)},()=>{const a=k*.62,e=.12;
      // One storey: a block, a roof with raised corners.
      c.box(0,-.02,0,k*.52,.26,k*.52,'stone');const s=fine?3:2;c.sheet(s*2,2,(u,v)=>{const x=(u-.5)*2,edge=(1-v)*a+v*k*.24;return [x*edge,.12+v*.13+(1-v)*e*Math.abs(x)**3*.6,-edge];},'stone',true);
      for(let f=1;f<4;f++)c.pose({ry:f*Math.PI/2},()=>c.sheet(s*2,2,(u,v)=>{const x=(u-.5)*2,edge=(1-v)*a+v*k*.24;return [x*edge,.12+v*.13+(1-v)*e*Math.abs(x)**3*.6,-edge];},'stone',true));
      c.box(0,.10,0,a*1.94,.035,a*1.94,'stone');}));}
  c.lathe([[.62,0],[.66,.10],[.50,.16],[.50,.40],[.62,.46],[.62,.56],[0,.57]],4,'stone',{x:1.35,z:-1.38,ry:.5});
  const e=line(1);c.pose({x:e[0]-.12,y:.16,z:e[2]+.16,ry:-INWARDS,rx:1.45},()=>{c.lathe([[.06,0],[.12,.05],[.05,.10],[.11,.16],[.05,.22],[.10,.28],[.04,.34],[.07,.42],[0,.52]],fine?8:6,'stone');});
  for(let i=0;i<5;i++)boulder(c,-1.25+i*.5,0,-.35+i*.36-.3*(i%2),.38,.24,.3,i*1.9,'stone');c.block(0,0,3.2,3.2,1.5);
  // Its little bells were taken off beforehand. They lie on a cloth in the order in which they hung.
  d.box(0,.015,0,1.75,.012,1.5,'linen');for(let j=0;j<4;j++)for(let i=0;i<7-j;i++)d.pose({x:(i-(6-j)/2)*.235,z:-.5+j*.33,y:.02,rz:j===2&&i===1?1.5:0},()=>{const k=1-j*.13;d.lathe([[.07*k,0],[.062*k,.03],[.05*k,.11*k],[.02*k,.14*k],[0,.145*k]],fine?8:5,'gold');});d.block(0,0,1.9,1.72,.3);
  r.andon(c,-1.62,-.1,{tall:.95,wide:.36,power:8});trifles(r,['mats','jars','boxes']);
}

/** A sluice gate, shut, and it bulges into the room. Eleven props hold it. Water stands on this side already. */
export function sluice(r:Setting){
  const {main:c,second:d,fine,high}=r,w=3.0,h=Math.min(2.95,high-.35),z=1.05,n=fine?9:6;
  for(const s of [-1,1])c.box(s*(w/2+.14),high/2,z,.30,high,.42,'stone',ALL&~NY);c.box(0,h+.20,z,w+.5,.34,.44,'stone');
  const swell=(x:number,y:number)=>.55*Math.cos(x/w*Math.PI)*Math.sin(Math.PI*Math.min(1,y/h*.9+.08));
  for(let j=0;j<n;j++){const y=(j+.5)*h/n,m=fine?6:4;for(let i=0;i<m;i++){const x1=-w/2+i*w/m,x2=x1+w/m;c.bar([x1-.01,y,z-swell(x1,y)+.012*(j%2)],[x2+.01,y,z-swell(x2,y)+.012*(j%2)],.10,h/n-.012,j%4===2?'dark':'wood');}}
  for(const x of [-.75,.75])for(let j=0;j<3;j++){const y1=.05+j*h/3,y2=y1+h/3-.05;c.bar([x,y1,z-swell(x,y1)-.08],[x,y2,z-swell(x,y2)-.08],.13,.09,'steel');}
  c.pole([0,h+.2,z-.30],[0,r.top,z-.30],.045,'steel',6);c.hoop(.42,.035,'rust',{y:h+.16,z:z-.42,rx:Math.PI/2},fine?18:11,5);for(let i=0;i<3;i++){const a=i*Math.PI/3;c.bar([Math.cos(a)*.4,h+.16+Math.sin(a)*.4,z-.42],[-Math.cos(a)*.4,h+.16-Math.sin(a)*.4,z-.42],.03,.03,'rust');}
  // Eleven props: beams, an oar, a bench, the leg of a table.
  for(let i=0;i<11;i++){const x=-1.25+i*.25,y=.75+((i*7)%11)/11*1.65,out=-.55-((i*5)%7)*.14,k=i===4?.05:.09+.04*(i%3),key=i%4===1?'dark':'wood';c.bar([x+.10*Math.sin(i*3),.03,out],[x,y,z-swell(x,y)-.10],k,k,key);if(i%2)c.box(x+.10*Math.sin(i*3),.05,out-.06,.32,.10,.14,'dark',ALL&~NY);}
  c.sheet(fine?18:10,2,(u,v)=>{const a=u*Math.PI*2,k=v*(1+.09*Math.sin(a*3+1)+.05*Math.sin(a*7));return [Math.cos(a)*k*1.7,.012,-Math.sin(a)*k*1.55-.25];},'water',true);for(let i=0;i<(fine?7:3);i++){const x=r.between(-1.1,1.1),y=r.between(.6,2.3);c.limb([[x,y,z-swell(x,y)-.07],[x,y*.55,z-swell(x,y)-.30],[x,.02,z-swell(x,y)-.42]],s=>.010+.008*s,3,'water',false);}
  c.block(0,.05,3.3,3.1,3);
  // Sandbags, the last bucket, an axe laid ready: for the props or for whoever comes too late.
  for(let j=0;j<3;j++)for(let i=0;i<4-j;i++)pad(d,.52,.20,.36,'rope',{x:-.68+i*.45+j*.22,y:j*.165,z:.42+r.between(-.03,.03),ry:r.between(-.1,.1)});pail(d,{x:-.6,z:-.35},{water:true});d.pose({x:.25,y:.05,z:-.35,ry:.4},()=>{d.pole([-.45,0,0],[.42,0,0],.020,'wood',6);d.plate([[-.03,-.02],[.07,-.02],[.10,.20],[-.08,.20]],.024,'steel',{x:.38,rx:-Math.PI/2});});d.block(0,0,1.9,1.72,.7);
  r.lantern(c,-1.05,-1.35,{y:2.3,power:8});trifles(r,['mats','buckets']);
}

/** Ribs, higher than the hall is wide between the pillars. Mats lie between them, and lamps hung there once: they were used as rafters. */
export function ribs(r:Setting){
  const {main:c,second:d,middle,fine,high}=r,m=middle(),[ax,,az]=c.world([0,0,0]),[ox,,oz]=m.world([0,0,0]),yaw=Math.atan2(ax-ox,az-oz),top=high-.10;
  // The spine runs under the ceiling from corner to corner; only in one do the ribs come down to the ground.
  m.pose({ry:yaw},()=>{const reach=Math.hypot(ax-ox,az-oz)+1.5,n=fine?17:11;
    for(let i=0;i<=n;i++){const z=-reach+i*2*reach/n;m.pose({y:top-.12-.04*Math.sin(i),z,rz:.05*Math.sin(i*2)},()=>{m.lathe([[.10,-.16],[.19,-.12],[.15,0],[.19,.12],[.10,.16]],fine?7:5,'plaster',{rx:Math.PI/2});m.box(0,-.17,0,.055,.22,.16,'plaster');});}
    for(const e of [-1,1])for(let i=0;i<4;i++){const z=e*(reach-.55-i*.80);for(const s of [-1,1]){if(e<0&&i===1&&s>0)continue;const k=1.55-.12*i;
      // Over the way between two doors they have been sawn off, higher than one reaches.
      if(e<0){m.limb(flowing([[s*.12,top-.12,z],[s*k*.62,top-.22,z-.06],[s*k*.98,Math.max(2.2,top*.70)+.10*(i%2),z-.14]],fine?3:2),t=>.10-.025*t,fine?6:5,'plaster');continue;}
      m.limb(flowing([[s*.12,top-.12,z],[s*k*.62,top-.22,z+e*.06],[s*k,top*.62,z+e*.16],[s*k*.92,top*.28,z+e*.22],[s*k*.66,0,z+e*.18]],fine?3:2),t=>.10-.045*t+.02*Math.sin(t*7),fine?6:5,'plaster');}}
  });
  c.block(0,0,3.0,3.0,3.2);
  // A bed of straw inside the first of them, a lamp between two ribs, bowls. Somebody has counted days on the bone.
  c.pose({ry:INWARDS},()=>{pad(c,1.1,.16,1.9,'rope',{},.2);pad(c,1.0,.12,1.1,'linen',{y:.13,z:.2});bowl(c,{x:-.75,z:-.5});});r.flame(c,-.85,.0,-.85,8);
  d.pose({ry:.4},()=>{d.lathe([[.0,-.55],[.18,-.48],[.12,-.2],[.11,.2],[.2,.46],[0,.56]],fine?9:6,'plaster',{y:.19,rx:Math.PI/2,ry:.7});d.lathe([[.0,-.45],[.15,-.4],[.10,-.15],[.10,.15],[.17,.38],[0,.46]],fine?9:6,'plaster',{x:.5,y:.16,z:-.35,rx:Math.PI/2,ry:-.5});});d.block(0,0,1.9,1.72,.5);trifles(r,['mats','jars']);
}

/** A hill of wax as high as a man, burnt down from thousands of candles. One of them is burning. */
export function wax(r:Setting){
  const {main:c,second:d,fine}=r,n=fine?20:12,rows=fine?8:5;
  const form=(u:number,v:number):V=>{const a=u*Math.PI*2,folds=.10*Math.sin(a*5+v*3)+.06*Math.sin(a*9-v*6)+.05*Math.sin(a*14),k=.60*(1-v)**.62*(1+folds*(1-v*.4))+.10*(1-v)**8+.10*v*(1-v);return [Math.cos(a)*k,1.62*v**.92+.05*Math.sin(a*3)*v*(1-v)*4,-Math.sin(a)*k];};
  c.sheet(n,rows,(u,v)=>form(1-u,v),'paper',true);for(let i=0;i<(fine?46:18);i++){const v=r.random()**.8*.95,u=r.random(),p=form(u,v),h=r.between(.05,.20),q=r.between(.016,.034);c.lathe([[q*1.5,-.05],[q,.02],[q*.95,h],[q*.5,h+.004],[0,h-.006]],5,i%7?'paper':'red',{x:p[0]*.96,y:p[1],z:p[2]*.96});}
  for(let i=0;i<(fine?26:10);i++){const a=i*2.4,k=r.between(.62,.95);c.lathe([[.05,0],[.03,.012],[.022,r.between(.03,.14)],[0,.05]],5,'paper',{x:Math.cos(a)*k,z:Math.sin(a)*k});}
  c.lathe([[.045,-.1],[.036,.0],[.034,.26],[0,.255]],fine?9:6,'paper',{y:1.58});c.lathe([[0,.27],[.015,.30],[.010,.34],[0,.39]],6,'light',{y:1.58});r.shine(c,0,2.02,0,9);c.block(0,0,1.12,1.12,1.7);
  // Fresh ones in bundles, for years.
  for(let j=0;j<3;j++)for(let i=0;i<3-j;i++)d.pose({x:-.30+i*.30+j*.15,y:.12+j*.20,z:.1,rx:Math.PI/2},()=>{for(let k=0;k<(fine?7:4);k++){const a=k*1.05,q=k?.068:0;d.lathe([[.034,-.26],[.034,.26],[0,.26]],5,'paper',{x:Math.cos(a)*q,z:Math.sin(a)*q});d.lathe([[0,-.26],[.034,-.26]],5,'paper',{x:Math.cos(a)*q,z:Math.sin(a)*q});}d.hoop(.108,.010,'red',{},8,3);});
  d.block(0,0,1.0,1.0,.6);trifles(r,['jars','boxes'],1);
}

/** A stone that grows from the floor, and one that comes to meet it. A finger's breadth is missing. Bowls stand round it for the drops, one of them runs over. */
export function drop(r:Setting){
  const {main:c,second:d,fine,top:high}=r,n=fine?13:8,grow=(h:number,w:number,seed:number,k:number):(readonly [number,number])[]=>Array.from({length:k+1},(_,i)=>{const t=i/k;return [w*(1-t)**.75*(1+.10*Math.sin(t*19+seed))+.022*(1-t),h*t] as const;});
  c.lathe(grow(1.86,.52,1,fine?13:8),n,'rock');c.lathe(grow(-(high-1.90),.60,2.4,fine?14:8).map(([a,b])=>[a,high+b] as const).reverse(),n,'rock');
  for(const [x,z,h] of [[.42,.25,.62],[-.38,.36,.46],[.30,-.42,.30]] as const)c.lathe(grow(h,.15,x*9,5),fine?8:6,'rock',{x,z});for(const [x,z,h] of [[.5,.4,.9],[-.6,.2,.7],[.2,-.65,.5],[-.35,-.5,.8]] as const)c.lathe(grow(-h,.17,x*7,5).map(([a,b])=>[a,high+b] as const).reverse(),fine?8:6,'rock',{x,z});
  c.hoop(.40,.045,'rope',{y:.78,rx:.05},n,5);for(let i=0;i<4;i++)c.pose({ry:i*Math.PI/2+.4},()=>c.sheet(1,3,(u,v)=>[(u-.5)*.09+(Math.round(v*3)%2)*.05,.76-v*.30,-.45-.02*v],'paper'));
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9+.2;bowl(c,{x:Math.cos(a)*.76,z:Math.sin(a)*.76},.10,.07,i%3?'pottery':'black',i===6?'water':'black');}
  c.sheet(12,1,(u,v)=>{const a=u*Math.PI*2,k=.24*v*(1+.2*Math.sin(a*3));return [Math.cos(6*Math.PI*2/9+.2)*.86+Math.cos(a)*k,.008,Math.sin(6*Math.PI*2/9+.2)*.86-Math.sin(a)*k];},'water',true);
  c.block(0,0,1.1,1.1,2.9);boulder(d,0,0,.1,.95,.42,.8,1.2);d.lathe([[.13,0],[.19,.09],[.17,.10],[0,.03]],fine?12:8,'pottery',{y:.41,z:.08});for(let i=0;i<3;i++)bowl(d,{x:-.3+i*.27,z:-.42},.10,.07,'pottery','black');d.block(0,0,1.0,1.0,.5);
  r.flame(c,-.86,.0,-.90,8);trifles(r,['jars','buckets'],1);
}

/** The anchor of a large ship, upright, one arm in the ground. No water ever reached this room. The chain goes up through the ceiling. */
export function anchor(r:Setting){
  const {main:c,second:d,fine}=r;
  c.pose({rz:.16,y:-.30,x:.05,ry:0},()=>{
    c.limb([[0,.2,0],[0,1.2,0],[0,2.55,0]],s=>.115-.035*s,fine?9:6,'rust');c.pose({ry:.0},()=>{c.limb(flowing([[-1.02,1.12,0],[-.86,.62,0],[-.45,.24,0],[0,.12,0],[.45,.24,0],[.86,.62,0],[1.02,1.12,0]],fine?3:2),s=>.055+.10*Math.sin(Math.PI*s),fine?8:5,'rust');for(const s of [-1,1])c.pose({x:s*.90,y:.90,rz:s*-.42},()=>{c.plate([[-.0,.42],[-.19,.05],[-.14,-.18],[.14,-.18],[.19,.05]],.05,'rust',{ry:Math.PI/2});});});
    c.pole([0,2.30,-.85],[0,2.30,.85],.055,'dark',fine?8:5);for(const s of [-1,1])c.lathe([[0,-.09],[.09,-.03],[.09,.03],[0,.09]],8,'dark',{y:2.30,z:s*.86,rx:Math.PI/2});c.hoop(.17,.035,'rust',{y:2.76,rx:Math.PI/2},fine?14:9,5);
  });
  chain(c,[-.42,2.48,0],[-.05,r.top+.08,.05],fine?.26:.34);
  for(let i=0;i<(fine?11:6);i++){const a=i*.62+.3;boulder(c,.42+Math.cos(a)*.42,0,Math.sin(a)*.42,.34,.20+.08*(i%2),.3,i*1.3);}for(let i=0;i<(fine?9:4);i++){const x=-.7+i*.17;c.limb([[x*.8,.75-.5*Math.cos(x*1.4),-.10],[x*.8+.03,.55-.5*Math.cos(x*1.4),-.13],[x*.8,.30-.4*Math.cos(x*1.4)-.05*(i%3),-.11]],s=>.022*(1-.7*s),3,'tatamiTrim',false);}
  c.block(0,0,1.1,1.1,2.8);
  // Shells and sand in a neat ring, as if somebody had wanted to make it feel at home.
  d.sheet(fine?14:8,3,(u,v)=>{const a=u*Math.PI*2;return [Math.cos(a)*v*.52,.09*(1-v*v),-Math.sin(a)*v*.52];},'earth',true);for(let i=0;i<(fine?16:9);i++){const a=i/(fine?16:9)*Math.PI*2;d.lathe([[.045,0],[.035,.02],[0,.04]],6,i%4?'paper':'tile',{x:Math.cos(a)*.50,y:.015,z:Math.sin(a)*.50,rx:.3,ry:a});}d.lathe([[.0,-.12],[.10,-.08],[.12,.02],[.06,.12],[0,.20]],fine?9:6,'plaster',{y:.14,rz:1.3});d.block(0,0,1.0,1.0,.3);
  r.lantern(c,-1.2,.35,{y:2.15,power:8});trifles(r,['mats','jars'],1);
}

/** Nets hang from the whole ceiling, heavy with glass floats. In one place they are torn, from above. */
export function nets(r:Setting){
  const {middle,hw,hd,high,fine}=r,m=middle(),tear:V=[-hw*.45,0,hd*.42];
  const y=(x:number,z:number)=>high-.18-.52*Math.abs(Math.sin(x*.55+.4)*Math.cos(z*.5))-.10*Math.sin(x*1.7+z)*.5;
  const step=(fine?.86:1.3)*spread(r),nx=Math.floor((hw*2-.6)/step),nz=Math.floor((hd*2-.6)/step),at=(i:number,j:number):V=>{const x=-hw+.3+i*step,z=-hd+.3+j*step;return [x,y(x,z),z];},near=(p:V)=>Math.hypot(p[0]-tear[0],p[2]-tear[2])<1.15;
  // Lozenges: every knot is joined to the two diagonal ones of the next row.
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const p=at(i,j),q=at(i+1,j+1),o=at(i+1,j),s=at(i,j+1);if(!near(p)&&!near(q))m.limb([p,q],.012,3,'rope',false);if(!near(o)&&!near(s))m.limb([o,s],.012,3,'rope',false);}
  for(let i=0;i<(fine?12:7);i++){const a=i/(fine?12:7)*Math.PI*2,x=tear[0]+Math.cos(a)*1.25,z=tear[2]+Math.sin(a)*1.25;m.limb([[x,y(x,z),z],[x-Math.cos(a)*.15,y(x,z)-.4,z],[x-Math.cos(a)*.1,2.75-.2*(i%3),z-Math.sin(a)*.05]],.011,3,'rope',false);}
  for(let i=0;i<(fine?24:11);i++){const x=r.between(-hw+.8,hw-.8),z=r.between(-hd+.8,hd-.8),k=r.between(.09,.19);if(near([x,0,z]))continue;m.lathe([[0,-1],[.78,-.62],[1,0],[.78,.62],[0,1]].map(([a,b])=>[a*k,b*k]),fine?10:6,i%3?'tile':'pottery',{x,y:y(x,z)-k*.9,z});}
  // Along the walls the nets come down to the ground and lie there in heaps.
  for(const c of [...r.corners(),...r.behind()]){for(const along of [false,true]){if(!(along?c.z:c.x))continue;const n=fine?5:2;for(let i=0;i<n;i++)for(const s of [-1,1]){const u=-.3-i*.42,p=(v:number,k:number):V=>{const t=u+k,w=-.10-.38*v*v;return along?[w,high-.3-v*(high-.45),t]:[t,high-.3-v*(high-.45),w];};c.limb([p(0,0),p(.33,s*.2),p(.66,0),p(1,s*.2)],.012,3,'rope',false);}}
    pad(c,1.5,.30,.62,'rope',{x:-1.35,z:-.42,ry:.06},.4);for(let i=0;i<3;i++)c.lathe([[0,-1],[.7,-.7],[1,0],[.7,.7],[0,1]].map(([a,b])=>[a*.13,b*.13]),fine?9:6,i?'tile':'pottery',{x:-.95-i*.36,y:.28,z:-.46+.05*(i%2)});}
  hung(r,m,.85,.7,high-1.05);
}

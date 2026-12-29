import {ALL,NX,NY,PX,PY} from '../../static-batch.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {height,sounding} from '../lift.ts';
import {box,plan} from '../plan.ts';
import {around} from './sazae-wall.ts';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {Kind,Placed,Plan,Shape,Skin} from '../types.ts';

/** Highest crest in metres. The masks' eyes, the flash and the lamps still measure along a flat floor, and 1.4 m is the
 * most a deck may rise before that stops being true. With a sight that knows the ground, 2.2 hides a man from the far bank. */
export const CREST=1.4;
/** Half the width of the deck, and the height of its rail over the middle of the side. */
const HALF=1.45,RAIL=1.53;
const crestOf=(cells:number)=>Math.min(CREST,.4*cells);
const arch=(cells:number):Shape=>({k:'arch',axis:0,length:cells*4,crest:crestOf(cells)});
const bridge=(n:number):Plan=>plan({rows:['o'.repeat(n)],mouths:[[0,0,2],[n-1,0,0]],need:2,stub:0,turns:[0,1],gain:10,water:true,outer:()=>'rail',
  lifts:Object.fromEntries(Array.from({length:n},(_,i)=>[i+',0',arch(n)])),boxes:[box(0,1.68,n*4,.64,.95),box(0,-1.68,n*4,.64,.95)],
  // Hollow boards over water: a run on them carries a third further.
  zones:[{kind:'hush',value:1.3,rects:[[-n*2,-2,n*2,2]]}]});

/** The bow with everything a carpenter measures on it. */
type Bow={b:Bench;kit:Kit;fine:boolean;random:()=>number;/** length */L:number;/** pieces it is bent from */n:number;H:(u:number)=>number;/** the surface of its moat, which may lie far below the banks */W:number;pool:MaterialKey};
const spans=(n:number,visit:(u0:number,u1:number,i:number)=>void,from=-1,to=1)=>{for(let i=0;i<n;i++)visit(from+(to-from)*i/n,from+(to-from)*(i+1)/n,i);};
/** A member that follows the bow at a side and a height over the deck. */
const bent=({b,L,n,H}:Bow,z:number,over:number,w:number,h:number,key:MaterialKey,pieces=n,top=true)=>
  spans(pieces,(a,c)=>b.beam([a*L/2,H(a*L/2)+over,z],[c*L/2,H(c*L/2)+over,z],w,h,key,false,top));
/** The walked surface in one bend, for decks that are not of boards. */
const skinOf=({b,L,n,H}:Bow,half:number,over:number,key:MaterialKey,up=true)=>spans(n,(a,c)=>{
  const u=a*L/2,v=c*L/2,p:P3=[u,H(u)+over,half],q:P3=[v,H(v)+over,half],r:P3=[v,H(v)+over,-half],s:P3=[u,H(u)+over,-half];if(up)b.quad(key,p,q,r,s);else b.quad(key,s,r,q,p);});

/** Single boards across the way, none quite level with the next, over the dark; foot battens where it is steep. */
function boards(o:Bow,key:MaterialKey,tread:MaterialKey){
  const {b,L,H,fine,random}=o,count=Math.round(L/(fine?.36:1));skinOf(o,HALF-.02,-.09,'dark',false);
  if(fine)skinOf(o,HALF-.04,-.085,'black');
  spans(count,(a,c)=>{
    const u=a*L/2+.007,v=c*L/2-(fine?.012:.007),j=fine?(random()-.5)*.012:0,lean=fine?(random()-.5)*.03:0,y0=H(u)+j,y1=H(v)+j,w=HALF+(fine?(random()-.5)*.05:0),k=random()<.07?tread:key;
    b.quad(k,[u+lean,y0,w],[v+lean,y1,w],[v-lean,y1,-w],[u-lean,y0,-w],[[u,y0,w],[u,y0,-w]]);
    if(fine)for(const s of [1,-1])b.quad(k,...(s>0?[[u+lean,y0-.09,w],[v+lean,y1-.09,w],[v+lean,y1,w],[u+lean,y0,w]]:[[v-lean,y1-.09,-w],[u-lean,y0-.09,-w],[u-lean,y0,-w],[v-lean,y1,-w]]) as [P3,P3,P3,P3]);
  });
  const step=fine?1.02:2,m=Math.floor((L/2-.4)/step);
  for(let i=-m;i<=m;i++){const u=i*step,y=H(u);if(Math.abs(u)<L*.12)continue;b.quad(tread,[u-.03,y+.024,1.18],[u+.03,y+.024,1.18],[u+.03,y+.024,-1.18],[u-.03,y+.024,-1.18],[[u,y,1],[u,y,-1]]);for(const s of [-1,1]){const p=u+s*.04,q=u+s*.03;b.quad(tread,...(s>0?[[p,y-.01,1.18],[p,y-.01,-1.18],[q,y+.024,-1.18],[q,y+.024,1.18]]:[[p,y-.01,-1.18],[p,y-.01,1.18],[q,y+.024,1.18],[q,y+.024,-1.18]]) as [P3,P3,P3,P3]);}}
}
/** 高欄: three rails on short posts, and 擬宝珠 where the bow begins, at its ends and on the shoulders. */
function* railing(o:Bow,key:MaterialKey,cap:MaterialKey):Generator<void>{
  const {b,L,n,H,fine}=o,knobs=fine?[-L/2+.12,-L/6,L/6,L/2-.12]:[-L/2+.12,L/2-.12];
  for(const z of [-RAIL,RAIL]){
    bent(o,z,.90,.12,.10,key);if(fine)bent(o,z,.55,.055,.08,key,Math.ceil(n*.7),false);bent(o,z,.10,.12,.14,key,Math.ceil(n*.7));
    const m=Math.round(L/(fine?1.2:2.2));for(let i=1;i<m;i++){const u=-L/2+L*i/m;if(knobs.some(k=>Math.abs(k-u)<.3))continue;b.box(u,H(u)+.49,z,.085,.76,.085,key,ALL&~PY&~NY);}
    for(const u of knobs){
      const y=H(u);b.post(u,z,y-.34,y+1.10,.095,key,false,fine?8:5);
      b.lathe(fine?[[.115,0],[.115,.07],[.07,.13],[.125,.25],[.11,.35],[0,.50]]:[[.11,0],[.08,.10],[.12,.24],[0,.46]],y+1.08,cap,fine?7:5,u,z);
    }
    // The top rail runs out over the bank and turns up a little, as every shrine rail does.
    for(const e of [-1,1])b.beam([e*(L/2-.02),H(L/2-.02)+.90,z],[e*(L/2+.34),1.0,z],.11,.09,key);
    b.done();yield;
  }
}
/** 刎木: four tiers of timber leaning out of each bank, each longer than the one it lies on and each end under a little
 * roof of its own. They come out of the water, so that the bow seems to grow from the bottom of the moat. */
function tiers(o:Bow,key:MaterialKey,cover:MaterialKey){
  const {b,L,H,fine}=o,WATER=Math.max(-1.1,o.W),deep=.27,under=(d:number)=>H(L/2-d)-.36,tierCount=fine?4:3;
  for(const e of [-1,1])for(let t=0;t<tierCount;t++){
    const reach=L*(.105+.265*t/(tierCount-1)),drop=(tierCount-1-t)*deep+deep/2,tip=under(reach)-drop,root=Math.max(-.2,reach-2.9),foot=Math.min(under(Math.max(0,root))-drop,WATER-.12),at=(d:number,y:number,z:number):P3=>[e*(L/2-d),y,z];
    for(const z of fine?[-1.16,0,1.16]:[-1.16,1.16])b.beam(at(root,foot,z),at(reach,tip,z),.25,deep-.03,key,true,false);
    if(tip-deep/2<WATER)continue;
    b.box(e*(L/2-reach+.16),tip+deep*.52,0,.2,.17,3.3,key);
    const y=tip+deep/2+.05,a=reach-.06,c=reach+.34;
    const slope=[at(a,y+.10,1.62),at(c,y-.07,1.62),at(c,y-.07,-1.62),at(a,y+.10,-1.62)];e<0?b.quad(cover,slope[0],slope[1],slope[2],slope[3]):b.quad(cover,slope[3],slope[2],slope[1],slope[0]);
    const lip=[at(c,y-.13,1.62),at(c,y-.13,-1.62),at(c,y-.07,-1.62),at(c,y-.07,1.62)];e<0?b.quad(key,lip[0],lip[1],lip[2],lip[3]):b.quad(key,lip[1],lip[0],lip[3],lip[2]);
    if(fine){const low=[at(a,y+.04,1.62),at(c,y-.13,1.62),at(c,y-.13,-1.62),at(a,y+.04,-1.62)];e<0?b.quad(key,low[3],low[2],low[1],low[0]):b.quad(key,low[0],low[1],low[2],low[3]);}
  }
}
/** Dressed stone under both ends; the water stands against it. */
function banks({b,L,fine,random,W}:Bow,key:MaterialKey='stone'){
  for(const e of [-1,1]){
    // Over deep water the banks are walls: one more course for every man's height, each a little forward of the one above.
    for(let y=-1.15,n=1;y>W-.2;y-=1.2,n++)b.box(e*(L/2-.2-.05*n),Math.max(W-.4,y-1.2)/2+y/2,0,.78+.1*n,y-Math.max(W-.4,y-1.2)+.04,3.78+.1*n,key,ALL&~NY);
    if(!fine){b.box(e*(L/2-.2),-.62,0,.7,1.1,3.7,key,ALL&~NY);continue;}
    b.box(e*(L/2-.12),-.12,0,.5,.22,3.84,key,ALL&~NY);
    let z=-1.9;while(z<1.5){const w=Math.min(1.9-z,.8+random()*.6);b.box(e*(L/2-.16-random()*.06),-.72,z+w/2,.62,.98,w-.03,key,ALL&~NY&~PY);z+=w;}
  }
}
/** Lamps stand at opposite corners: whoever crosses has one before and one behind him, and is seen from both banks. */
const lampSpots=(L:number):readonly (readonly [number,number,number])[]=>[[-L/2+.42,1.78,1.8],[L/2-.42,1.78,-1.8]];
function lamps({b,L,fine}:Bow,frame:MaterialKey,roof:MaterialKey,color='#ffb066'){
  for(const [x,y,z] of lampSpots(L)){
    b.box(x,(y-.32-.62)/2,z,.13,y-.32+.62,.13,frame,ALL&~NY);b.box(x,y-.29,z,.44,.06,.44,frame);b.box(x,y,z,.27,.46,.27,'light',ALL&~PY&~NY);
    if(fine)for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])b.box(x+i*.15,y,z+j*.15,.035,.52,.035,frame,ALL&~PY&~NY);
    const e=.36,yy=y+.25,top:P3=[x,y+.50,z],c:P3[]=[[x-e,yy,z+e],[x+e,yy,z+e],[x+e,yy,z-e],[x-e,yy,z-e]];
    for(let i=0;i<4;i++)b.quad(roof,c[i],c[(i+1)%4],top,top);b.quad(frame,c[3],c[2],c[1],c[0]);
    b.fixture(x,y,z,color,5);
  }
}
/** The other half of the circle: the bow once more, hanging under the surface. Only what a reflection shows of it, the
 * sides and what lies underneath. Where the moat is drawn as clear dark water it stands there at every quality, without
 * a second picture of the world. */
function mirrored({b,L,n,H,fine,W:WATER}:Bow,side:MaterialKey,rail:MaterialKey|null,lit=true){
  const down=(y:number)=>2*WATER-y,m=fine?n:Math.ceil(n*.7);
  const strip=(z:number,lo:number,hi:number,key:MaterialKey)=>spans(m,(a,c)=>{
    const u=a*L/2,v=c*L/2,A:P3=[u,down(H(u)+hi),z],B:P3=[v,down(H(v)+hi),z],C:P3=[v,down(H(v)+lo),z],D:P3=[u,down(H(u)+lo),z];z>0?b.quad(key,A,B,C,D):b.quad(key,B,A,D,C);});
  for(const z of [-1.5,1.5]){strip(z,-.42,.02,side);if(rail){strip(z,.84,.96,rail);strip(z,.04,.18,rail);
    const posts=Math.round(L/(fine?2.6:4));for(let i=0;i<=posts;i++){const u=-L/2+.12+(L-.24)*i/posts;b.box(u,down(H(u)+.55),z,.1,1.1,.03,rail,ALL&~PY&~NY&~PX&~NX);}}}
  spans(m,(a,c)=>{const u=a*L/2,v=c*L/2;b.quad(side,[u,down(H(u)-.42),1.5],[v,down(H(v)-.42),1.5],[v,down(H(v)-.42),-1.5],[u,down(H(u)-.42),-1.5]);});
  if(lit)for(const [x,y,z] of lampSpots(L))b.box(x,down(y),z,.27,.46,.27,'light',ALL&~PY&~NY);
}
/** An opaque moat would hide the image, so it is built only for a house whose water is clear. */
function moat(o:Bow,side:MaterialKey,rail:MaterialKey|null){
  if((o.kit as Kit&{clearWater?:boolean}).clearWater){o.b.done();mirrored(o,side,rail);return;}
  for(let u=-o.L/2+2;u<o.L/2;u+=4)o.b.box(u,o.W-.02,0,4,.04,4,o.pool,PY);
}

/** 祭殿, エラー: a black bow, vermilion rails, bronze caps. */
function* drum(o:Bow){
  boards(o,'planks','wood');o.b.done();yield;
  for(const z of [-1.36,1.36])bent(o,z,-.24,.17,.32,'dark');bent(o,0,-.25,.24,.28,'dark',Math.ceil(o.n/2),false);
  yield* railing(o,'red','gold');
  tiers(o,'dark','roofMetal');o.b.done();yield;banks(o);lamps(o,'dark','roofMetal');moat(o,'dark','red');
}
/** 外縁: 土橋, trodden earth on round logs. No rail; reeds stand where it would be. */
function* earthen(o:Bow){
  const {b,L,H,fine,random}=o;skinOf(o,1.42,0,'earth');for(const z of [-1.42,1.42])bent(o,z,-.03,.26,.2,'earth');
  // Round logs across, their ends in a row under the edge.
  const m=Math.round(L/(fine?.42:.95));for(let i=0;i<=m;i++){const u=-L/2+.1+(L-.2)*i/m,y=H(u)-.24;b.beam([u,y,-1.72-random()*.1],[u,y,1.72+random()*.1],.2,.2,'wood',true,false);}
  b.done();yield;
  for(const z of [-1.05,1.05])bent(o,z,-.45,.26,.24,'dark',undefined,false);tiers(o,'wood','rope');b.done();yield;banks(o,'rock');
  const reeds=fine?L*7:L*2.4;for(let i=0;i<reeds;i++){const s=i&1?1:-1,u=(random()-.5)*(L+.6),z=s*(1.6+random()*.32),l=.55+random()*.75,lean=(random()-.5)*.4,y=H(Math.max(-L/2,Math.min(L/2,u)))-.1,p:P3=[u-.02,y,z],q:P3=[u+.02,y,z],t:P3=[u+lean,y+l,z+s*.12];b.quad('rope',p,q,t,t);b.quad('rope',q,p,t,t);}
  b.done();yield;lamps(o,'wood','rope');moat(o,'earth',null);
}
/** 深淵: what the water left standing of a wall of rock. Boulders on both sides keep feet from the edge. */
function* natural(o:Bow){
  const {b,L,H,fine,random}=o,n=fine?14:8,ring=fine?7:5,rough=Array.from({length:(n+1)*ring},()=>random());
  const at=(i:number,k:number):P3=>{const u=-L/2+L*i/n,a=Math.PI*k/(ring-1),r=rough[i*ring+k],edge=k===0||k===ring-1,deep=.55+1.5*Math.pow(Math.abs(2*u/L),3);return [u+(edge||!i||i===n?0:(r-.5)*.5),edge?H(u)-.02:H(u)-Math.sin(a)*deep*(.8+r*.45),-Math.cos(a)*(1.78+(edge?0:r*.3))];};
  skinOf(o,1.8,0,'rock');for(let i=0;i<n;i++)for(let k=0;k+1<ring;k++)b.quad('rock',at(i+1,k),at(i+1,k+1),at(i,k+1),at(i,k));
  b.done();yield;
  // Boulders that came to rest along the edge, no two of a size and with gaps between them: a row of equal points would be the back of a dragon.
  const count=Math.round(L/(fine?.62:1.2)),sides=fine?6:4;
  for(const s of [-1,1])for(let i=0;i<count;i++){
    const tall=random()*random(),wide=random(),inward=random()*.1,turn=random()*2-1;if(wide<.24)continue;
    const u=-L/2+L*(i+.5)/count+turn*.12,l=.16+wide*wide*.42,d=.15+wide*.1,h=.16+l*.45+tall*.4,z=s*(1.66+inward),y=H(Math.max(-L/2,Math.min(L/2,u)))-.08,ring=(k:number,f:number,up:number):P3=>{const a=k/sides*Math.PI*2+turn;return [u+Math.cos(a)*l*f+(up>.1?turn*.07:0),y+up*(1+.22*Math.sin(a*2+turn*5)),z-Math.sin(a)*d*f];};
    for(let k=0;k<sides;k++){b.quad('rock',ring(k,1,0),ring(k+1,1,0),ring(k+1,.86,h*.6),ring(k,.86,h*.6));b.quad('rock',ring(k,.86,h*.6),ring(k+1,.86,h*.6),ring(k+1,.42,h),ring(k,.42,h));}
    for(let k=1;k+1<sides;k+=2)b.quad('rock',ring(0,.42,h),ring(k,.42,h),ring(k+1,.42,h),ring(Math.min(k+2,sides),.42,h));
  }
  b.done();yield;lamps(o,'steel','steel','#8fd0c4');if(o.W<-1.2)banks(o,'rock');moat(o,'rock',null);
}
/** サーカス: a ringmaster's plank way; over it the frame of a tightrope, its rope still taut. */
function* tightrope(o:Bow){
  const {b,L,H,fine}=o;boards(o,'circusIvoryPaint','circusRed');b.done();yield;
  for(const z of [-1.36,1.36])bent(o,z,-.24,.16,.32,'circusPaint');yield* railing(o,'circusPaint','circusBrass');
  for(const e of [-1,1]){const u=e*(L/2-1.1),y=H(u);for(const z of [-1,1]){b.beam([u-e*.9,y-.4,z*1.78],[u,3.9,z*.16],.13,.13,'circusIvoryPaint');b.beam([u+e*.5,y-.4,z*1.78],[u,3.9,z*.16],.1,.1,'circusPaint');}b.box(u,3.9,0,.9,.07,.7,'circusPaint');if(fine)b.lathe([[.0,0],[.16,.08],[.2,.2],[.12,.34],[0,.4]],3.94,'circusBrass',8,u,0);else b.box(u,4.06,0,.24,.26,.24,'circusBrass');}
  // The rope sags by a hand's breadth, as if somebody had just stepped off.
  const y=(u:number)=>3.98-.12*(1-(u/(L/2-1.1))**2),m=fine?8:4;spans(m,(a,c)=>{const u=a*(L/2-1.1),v=c*(L/2-1.1);b.beam([u,y(u),0],[v,y(v),0],.035,.035,'rope',false);});
  const flags=fine?14:7;for(let i=1;i<flags;i++){const u=(i/flags*2-1)*(L/2-1.1),h=y(u),p:P3=[u-.13,h,.0],q:P3=[u+.13,h,0],t:P3=[u,h-.34,.02],k:MaterialKey=i&1?'circusRed':'circusIvory';b.quad(k,t,q,p,p);b.quad(k,t,p,q,q);}
  b.done();yield;banks(o);lamps(o,'circusPaint','circusBrass');moat(o,'circusPaint','circusIvoryPaint');
}
/** オーケストラ: the treads are the keys of a piano, the cheeks its lid; two candlesticks. */
function* keyboard(o:Bow){
  const {b,L,H,fine}=o,keys=Math.round(L/(fine?.36:.9));skinOf(o,HALF,-.1,'dark',false);
  spans(keys,(a,c,i)=>{
    const u=a*L/2+.008,v=c*L/2-.008,y0=H(u),y1=H(v),g=[[u,y0,HALF],[u,y0,-HALF]] as const;b.quad('circusIvoryPaint',[u,y0,HALF],[v,y1,HALF],[v,y1,-HALF],[u,y0,-HALF],g);
    // Black keys in their twos and threes, on one side of the way, half a finger high and lying with the slope: a foot feels them, nobody trips.
    if([0,1,3,4,5].includes(i%7)&&i+1<keys){
      const m=v+.004,w=(v-u)*.28,l=m-w,r=m+w,yl=H(l)+.024,yr=H(r)+.024;b.quad('black',[l,yl,-.1],[r,yr,-.1],[r,yr,-HALF],[l,yl,-HALF]);
      if(fine){b.quad('black',[l,yl-.05,-.07],[r,yr-.05,-.07],[r,yr,-.1],[l,yl,-.1]);b.quad('black',[r,yr-.05,-.1],[r,yr-.05,-HALF],[r,yr,-HALF],[r,yr,-.1]);b.quad('black',[l,yl-.05,-HALF],[l,yl-.05,-.1],[l,yl,-.1],[l,yl,-HALF]);}}
  });
  b.done();yield;for(const z of [-1.36,1.36])bent(o,z,-.24,.17,.34,'black');
  for(const s of [-1,1]){spans(o.n,(a,c)=>{const u=a*L/2,v=c*L/2;b.panel([u,H(u)-.05,s*RAIL],[v,H(v)-.05,s*RAIL],.82,.82,.07,'black',false);});bent(o,s*RAIL,.82,.17,.10,'dark');bent(o,s*RAIL,.68,.09,.035,'gold',Math.ceil(o.n*.7),false);}
  b.done();yield;tiers(o,'dark','red');b.done();yield;banks(o);lamps(o,'gold','gold');moat(o,'black','gold');
}
/** 霧嶺: the ore line's iron arch, its rails still on it. No water under it, only fog. */
function* oreBridge(o:Bow){
  const {b,L,H,fine}=o;boards(o,'planks','rust');b.done();yield;
  for(const z of [-1.36,1.36])bent(o,z,-.26,.12,.34,'rust');for(const z of [-.45,.45])bent(o,z,.05,.07,.09,'steel');
  for(const z of [-RAIL,RAIL]){
    bent(o,z,.92,.07,.07,'steel');bent(o,z,.50,.05,.05,'steel',Math.ceil(o.n*.7));const m=Math.round(L/2);for(let i=0;i<=m;i++){const u=-L/2+.1+(L-.2)*i/m;b.box(u,H(u)+.36,z,.07,1.2,.07,'steel',ALL&~PY&~NY);}
  }
  b.done();yield;
  // Lower chord and struts: the truss is what one sees from the slope below.
  const low=(u:number)=>-.55-1.1*(2*u/L)**2,cells=fine?Math.round(L/2):Math.round(L/4);
  for(const z of [-1.36,1.36])spans(cells,(a,c,i)=>{const u=a*L/2,v=c*L/2;b.beam([u,low(u),z],[v,low(v),z],.14,.14,'rust',false);b.beam([u,low(u),z],[u+.01,H(u)-.4,z],.09,.09,'rust',false);b.beam(i&1?[u,H(u)-.4,z]:[u,low(u),z],i&1?[v,low(v),z]:[v,H(v)-.4,z],.07,.09,'steel',false);});
  banks(o,'concrete');lamps(o,'steel','rust','#ffc890');
}
/** パラレル: a footbridge over a road that is water; a height mark warns the lorries. */
function* footbridge(o:Bow){
  const {b,L,H,fine}=o;skinOf(o,1.42,0,'parallelGreen');skinOf(o,1.42,-.12,'steel',false);for(const z of [-1.42,1.42])bent(o,z,-.27,.12,.46,'parallelBlue');
  const lines=Math.round(L/(fine?.9:2));for(let i=0;i<lines;i++){const u=-L/2+L*(i+.5)/lines,y=H(u)+.012;if(Math.abs(u)<L*.1)continue;b.quad('candyYellow',[u-.03,y,1.3],[u+.03,y,1.3],[u+.03,y,-1.3],[u-.03,y,-1.3]);}
  b.done();yield;
  for(const z of [-RAIL,RAIL]){bent(o,z,.94,.07,.07,'parallelPaint');bent(o,z,.12,.05,.05,'parallelPaint',Math.ceil(o.n*.7));const m=Math.round(L/(fine?.26:.8));for(let i=0;i<=m;i++){const u=-L/2+.06+(L-.12)*i/m;b.box(u,H(u)+.5,z,.03,.82,.03,'parallelPaint',ALL&~PY&~NY);}b.done();yield;}
  for(const z of [-1.5,1.5]){b.box(0,H(0)-.27,z,2.6,.4,.03,'candyYellow');for(let i=0;i<5;i++)b.box(-1.04+i*.52,H(0)-.27,z*1.012,.2,.4,.03,'black');}
  banks(o,'concrete');lamps(o,'steel','steel','#dfe9e6');moat(o,'parallelBlue','parallelPaint');
}
/** 紅玉旅館: a glazed passage between two wings, brass ribs, a runner with its rods. */
function* glazed(o:Bow){
  const {b,L,H,fine}=o;skinOf(o,HALF,0,'hotelOak');skinOf(o,.95,.014,'parallelVelvet');skinOf(o,HALF,-.12,'dark',false);for(const z of [-1.4,1.4])bent(o,z,-.22,.16,.44,'hotelOak');
  const rods=Math.round(L/(fine?.8:2));for(let i=1;i<rods;i++){const u=-L/2+L*i/rods;b.box(u,H(u)+.018,0,.02,.02,2.05,'hotelBrass',ALL&~NY);}
  b.done();yield;
  for(const z of [-RAIL,RAIL]){bent(o,z,.92,.10,.07,'hotelBrass');bent(o,z,.08,.12,.14,'hotelOak');}
  const ribs=Math.round(L/(fine?2:4)),sides=fine?6:4,point=(a:number):[number,number]=>[Math.cos(a)*1.66,1.55+Math.sin(a)*.95];
  for(let i=0;i<=ribs;i++){
    const u=-L/2+.1+(L-.2)*i/ribs,y=H(u);for(const z of [-1.66,1.66])b.box(u,y+.62,z,.06,1.86,.06,'hotelBrass',ALL&~PY&~NY);
    for(let k=0;k<sides;k++){const p=point(Math.PI*k/sides),q=point(Math.PI*(k+1)/sides);b.beam([u,y+p[1],p[0]],[u,y+q[1],q[0]],.05,.05,'hotelBrass',false);}
  }
  for(const k of fine?[0,2,3,4,6]:[0,2,4]){const [z,y]=point(Math.PI*k/sides);bent(o,z,y,.035,.035,'hotelBrass',Math.ceil(o.n/2));}
  b.done();yield;banks(o);lamps(o,'hotelBrass','hotelBrass');moat(o,'hotelOak','hotelBrass');
}
const SKINS:Record<Skin['stage'],(o:Bow)=>Generator<void>>={shrine:drum,error:drum,outer:earthen,abyss:natural,circus:tightrope,orchestra:keyboard,mountain:oreBridge,parallel:footbridge,ultrareal:glazed};

function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const a=around(kit,p),shape=arch(p.plan.rows[0].length),L=p.plan.rows[0].length*4;
  const o:Bow={b:bench(kit,p.centre.x,p.centre.z,p.turn),kit,fine:skin.fine&&!kit.mobile,random:skin.random,L,n:kit.mobile||!skin.fine?6+L/8:Math.round(L*.6)+2,H:u=>height(shape,0,0,u,0),W:Math.min(-.45,a.level),pool:kit.layout?.plan?.gardens?'pond':'water'};
  yield* SKINS[skin.stage](o);o.b.done();
}
const MARK=['............','............','............','....####....','..##.##.##..','.#.######.#.','#.##....##.#','.##......##.','.#........#.','............','###.####.###','............'];
const kind:Kind={id:'taiko',name:()=>'太鼓橋',plans:[bridge(3),bridge(4),bridge(5)],max:2,top:3,underDeck:true,tris:{high:3000,phone:1300,crown:0},mark:()=>MARK,build,
  // Whatever it is made of, there is nothing but air under it.
  rule:(p,ctx)=>sounding(p,ctx,'hollow',1.15)};
export default kind;

import * as THREE from 'three';
import type {MaterialKey} from '../world-materials.ts';
import {B,F,L,PAPER,R,T,type BayPen} from './pen.ts';
import {CLOCK,LABELS,PLATES,SPINES} from './papers.ts';
import {SKINS,brass,conduit,field,hang,oak,opening,pipes,rail,sconce,stone} from './wall.ts';
import {ALL,dried,drape,soft,tableLamp,type Bay} from './guest-bays.ts';

const steel:MaterialKey='steel';
/** A bulb in a wire cage, or a tube behind a grille: the lamps of the people who work here. */
function bulkhead(p:BayPen,t:number,y:number,d:number,lit:boolean,power=6.5){
  p.box(t-.17,t+.17,y-.08,y+.08,d-.02,d,steel,ALL);p.box(t-.14,t+.14,y-.055,y+.055,d-.07,d-.02,lit?'coolLight':'hotelShade',ALL);if(!p.plain)for(const x of [-.09,0,.09])p.box(t+x-.005,t+x+.005,y-.07,y+.07,Math.max(.001,d-.08),d-.07,steel,F|L|R);if(lit)p.lamp(t,y,SKINS[p.area].lamp,power);
}
/** Half of a wall behind a counter: forty pigeonholes, a few keys, and the letters nobody has asked for. */
const keys:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.30),w=1.44,y0=1.08,y1=2.36,m=9,n=5,a=2*w/m,b=(y1-y0)/n;opening(p,-w,w,y0,y1,oak,{w:.10,key:oak,deep:D});
  for(let i=1;i<m;i++)p.box(-w+i*a-.009,-w+i*a+.009,y0,y1,.02,D,oak,p.plain?F:F|L|R);for(let j=1;j<n;j++)p.box(-w,w,y0+j*b-.009,y0+j*b+.009,.018,D,oak,p.plain?F:F|T|B);
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){const k=Math.imul(h+i*31+j*17,2654435761)>>>27,t=-w+(i+.5)*a,y=y0+j*b;if(k<9)p.box(t-.10,t+.03+k*.006,y+.012,y+.13+k*.004,D*.55,D*.55+.004,'hotelLinen',F|T);else if(k>21){p.box(t-.006,t+.006,y+.12,y+.17,.045,.055,brass,F);p.box(t-.018,t+.018,y+.03,y+.12,.04,.055,k>26?'parallelVelvet':brass,F|L|R);}}
  p.box(-w-.10,w+.10,.96,1.0,-.0,.06,brass,ALL);p.box(-.34,.34,y1+.12,y1+.17,.0,.06,brass,ALL);p.box(-.32,.32,y1+.105,y1+.12,.01,.05,lit?'hotelBulb':'hotelShade',F|B);if(lit)p.lamp(0,2.2,SKINS[p.area].lamp,7);
};
/** A mirror as high as a door between two lamps: the lobby seems twice as long, and just as empty. */
const tallMirror:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.16);opening(p,-.95,.95,1.0,2.70,'hotelGlass',{w:.12,key:brass,deep:D*.6});if(!p.plain)for(const t of [-.32,.32])p.box(t-.006,t+.006,1.0,2.70,D*.6-.006,D*.6,brass,F);
  p.box(-1.12,1.12,.90,.95,-.0,PAPER,stone,ALL);for(const s of [-1,1]){p.box(s*.9-.06,s*.9+.06,.30,.90,.02,PAPER,stone,F|L|R);sconce(p,s*1.42,1.92,.10,lit&&s===(h&1?1:-1),SKINS[p.area].lamp,7);}
  dried(p,(h&1?-1:1)*.62,.95,.058,1.05,brass,h);
};
/** It stopped at sixteen past two, some year. */
const clock:Bay=(p,h,lit)=>{
  const D=p.deep,wide=D>.3,d=wide?.10:.0;if(wide)opening(p,-.62,.62,0,2.72,'parallelPaint',{key:stone,lining:stone});else field(p,-2,2);
  const back=wide?D:PAPER;p.box(-.30,.30,0,.42,d,back,oak,ALL);p.box(-.22,.22,.42,1.62,d+.03,back,oak,F|L|R);p.box(-.30,.30,1.62,2.24,d,back,oak,ALL);p.box(-.34,.34,2.24,2.30,d-.0,back,oak,ALL);p.box(-.16,.16,2.30,2.40,d+.02,back,oak,ALL);
  p.print(0,1.93,.46,.46,d-.002+.0,CLOCK);p.box(-.13,.13,.56,1.50,d+.024,d+.03,'hotelGlass',F);p.box(-.006,.006,.86,1.5,d+.018,d+.024,brass,F);p.put(new THREE.CircleGeometry(.062,p.plain?8:18),.0,.84,d+.017,brass);
  if(!p.plain)for(const s of [-1,1])p.round(s*.255,1.64,2.22,d+.012,.018,.018,brass,8);if(lit)sconce(p,wide?1.10:.86,1.95,.10,true,SKINS[p.area].lamp,7);else if(!wide&&h&1)hang(p,1.2,1.86,h>>>4,1);
};
/** Bottles on their sides, neck to the front, as far as the cellarman could reach. */
const cellar:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.30),w=1.36,y1=2.30;opening(p,-w,w,.30,y1,'black',{w:.09,key:oak,lining:oak,deep:D});for(const t of [-.45,.45])p.box(t-.02,t+.02,.30,y1,.015,D,oak,F|L|R);
  const m=p.plain?5:9,b=(y1-.30)/m;for(let j=0;j<m;j++){const y=.30+j*b;if(j)p.box(-w,w,y-.010,y+.006,.03,D,oak,F|T|B);if(p.plain){for(let i=0;i<3;i++)p.print((i-1)*.905,y+b/2,.86,.11,.06,LABELS);continue;}
    for(let i=0;i<3;i++)if((Math.imul(h+j*7+i,2654435761)>>>29)>0){const cut=((h>>(i+j%5))&3)*16;p.print((i-1)*.905,y+b/2,.84,.105,.05,[LABELS[0]+cut,LABELS[1],LABELS[2]-64,LABELS[3]]);}}
  p.box(-.5,.5,y1+.10,y1+.125,-.0,.05,brass,ALL);p.box(-.48,.48,y1+.088,y1+.10,.008,.04,lit?'hotelBulb':'hotelShade',F|B);if(lit)p.lamp(0,2.18,SKINS[p.area].lamp);
};
/** The shutter between the dining room and the kitchen is half down; plates wait on the sill. */
const hatch:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.16,y0=1.0,y1=1.98;opening(p,-w,w,y0,y1,'black',{w:.10,key:oak,lining:steel});p.box(-w-.12,w+.12,y0-.05,y0,-.0,D,steel,ALL);p.box(-w,w,1.60,y1,D*.5,D*.5+.01,steel,F|B);if(!p.plain)for(let i=0;i<6;i++)p.box(-w,w,1.612+i*.062,1.622+i*.062,D*.5-.006,D*.5,steel,F|T|B);
  const r=Math.min(.115,D/2-.012);for(const [i,t] of [-.80,-.46,.06,.74].entries()){const n=1+(h>>(i*2)&3);p.round(t,y0,y0+n*.022,D/2,r*.7,r,stone,14,false);}if(D>.3)p.put(new THREE.SphereGeometry(.12,12,5,0,Math.PI*2,0,Math.PI/2),.40,y0,.24,steel);
  p.print(0,2.24,.62,.124,.02,PLATES.kitchen);if(lit){p.box(-.9,.9,1.585,1.60,D*.5+.01,D-.01,'coolLight',B|F);p.lamp(0,1.52,'#cfd6cc');}
};
/** Buttoned leather under a long mirror; the table has been carried away, its lamp has not. */
const banquette:Bay=(p,h,lit)=>{
  const D=p.deep;opening(p,-1.46,1.46,0,2.30,oak,{key:oak});p.box(-1.46,1.46,1.24,2.18,D-.02,D,'hotelGlass',F);p.box(-1.46,1.46,1.18,1.24,D-.15,D,brass,F|T);p.box(-1.46,1.46,0,.16,.12,D,'black',F);
  soft(p,-1.44,1.44,.16,.44,.05,D,'hotelLeather',.05);const n=p.plain?4:7;for(let i=0;i<n;i++)soft(p,-1.44+i*2.88/n+.005,-1.44+(i+1)*2.88/n-.005,.44,1.18,D-.14,D,'hotelLeather',.05);
  for(const t of [-.70,.70])p.box(t-.012,t+.012,1.24,2.18,D-.03,D-.02,brass,F|L|R);tableLamp(p,h&1?-1.18:1.18,1.24,D-.075,lit,.62);if(h&2)p.box(-.32,.0,.44,.452,.18,.42,'hotelLinen',ALL);
};
/** Glasses for forty, turned upside down. */
const sideboard:Bay=(p,h,lit)=>{
  const D=p.deep,wide=D>.3,w=1.22;opening(p,-w,w,0,2.24,oak,{key:oak});const d=wide?.08:.0;p.box(-w,w,0,.88,d,D,oak,F);p.box(-w,w,.88,.92,Math.max(0,d-.03),D,stone,F|T);for(let i=0;i<4;i++){const a=-w+i*2*w/4;p.box(a+.04,a+2*w/4-.04,.12,.80,d-.012+.012*+(!wide),d+.002,oak,p.plain?F:ALL);p.box(a+w/4-.04,a+w/4+.04,.70,.72,d-.02+.02*+(!wide),d,brass,F|T|B);}
  for(const y of [1.34,1.74])p.box(-w,w,y-.022,y,D*.35,D,oak,F|T|B);const r=Math.min(.034,D*.2);
  for(const [j,y] of [.92,1.34,1.74].entries()){const n=p.plain?4:9;for(let i=0;i<n;i++){if((Math.imul(h+i*5+j,2654435761)>>>29)<2)continue;const t=-w+(i+.5)*2*w/n;if(j===1)p.round(t,y,y+.13+(i%3)*.05,D*.72,r*1.1,r*.8,i%3?'hotelGlass':brass,8,false);else p.round(t,y,y+.12,D*.72,r*1.05,r*.7,stone,8,false);}}
  if(lit)tableLamp(p,(h&1?-1:1)*.86,.92,wide?.26:.055,true,wide?1:.8);
};
/** Glass bricks in an arch, and behind them the light of a pool that is never switched off. */
const glassbricks:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.20),w=1.08,spring=1.52,crown=2.42,n=p.plain?6:10;field(p,-2,-w-.12);field(p,w+.12,2);field(p,-w-.12,w+.12,crown+.10);
  // The arch: steps of the wall that follow the curve, each with its own underside.
  const at=(t:number)=>spring+(crown-spring)*Math.sqrt(Math.max(0,1-(t/w)**2));for(let i=0;i<n;i++){const a=-w+i*2*w/n,b=a+2*w/n,y=Math.min(at(a),at(b)),far=Math.max(at(a),at(b));p.box(a,b,(y+far)/2,crown+.10,.02,D,'tile',F|B|(a<0?R:L));p.box(a,b,(y+far)/2-.0,(y+far)/2+.07,.0,.02,stone,ALL);}
  for(const s of [-1,1])p.box(Math.min(s*w,s*(w+.12)),Math.max(s*w,s*(w+.12)),0,crown+.10,.0,D,'tile',F|L|R);p.box(-w,w,0,.34,.0,D,stone,F|T);
  const m=p.plain?6:10,q=p.plain?6:10,a=2*w/m,b=(crown-.34)/q;p.box(-w,w,.34,crown,D-.012,D,lit?'washiLit':'parallelWindow',F);
  for(let i=0;i<=m;i++)p.box(-w+i*a-.014,-w+i*a+.014,.34,crown,D-.034,D-.012,stone,p.plain?F:F|L|R);for(let j=0;j<=q;j++)p.box(-w,w,.34+j*b-.014,.34+j*b+.014,D-.032,D-.012,stone,p.plain?F:F|T|B);
  if(lit)p.lamp(0,1.25,'#bfe0d8',7);
};
const towels:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.10;opening(p,-w,w,.52,2.10,'parallelBlue',{w:.08,key:stone,lining:stone});for(const y of [1.02,1.52])p.box(-w,w,y-.03,y,.02,D,stone,F|T|B);
  for(const [j,y] of [.52,1.02,1.52].entries())for(let i=0;i<5;i++){const k=Math.imul(h+i*3+j*11,2654435761)>>>29;if(k<2)continue;const t=-w+(i+.5)*2*w/5,r=Math.min(.062,D/2-.014);for(let v=0;v<(p.plain?1:k>4?3:2);v++){if(D>.3)p.put(new THREE.CylinderGeometry(r,r,Math.min(.36,D-.12),p.plain?6:10).rotateX(Math.PI/2),t+(v===2?0:(v?1:-1)*r*1.04),y+r+(v===2?r*1.72:0),D*.52,v===2?'hotelShade':'hotelLinen');else soft(p,t-.17,t+.17,y+v*.09+.002,y+(v+1)*.09-.004,.02,D-.01,v===1?'hotelShade':'hotelLinen',.03);}}
  p.box(-w,w,2.075,2.10,.03,.08,lit?'coolLight':stone,B|F);if(lit)p.lamp(0,1.92,SKINS[p.area].lamp);
};
const basin:Bay=(p,h,lit)=>{
  const D=p.deep,wide=D>.3,w=1.20;if(wide)opening(p,-w,w,0,2.24,'tile',{w:.08,key:stone,lining:'tile'});else{field(p,-2,2);}
  const back=wide?D:.088,d=wide?.06:.0;p.box(-w,w,.80,.88,d,back,stone,wide?F|T|B:ALL);for(const s of [-1,1]){p.box(s*.56-.36,s*.56+.36,1.14,1.96,back-.014,back,'hotelGlass',F);if(!p.plain)for(const e of [-1,1])p.box(s*.56+e*.37-.012,s*.56+e*.37+.012,1.12,1.98,back-.024,back,brass,F|L|R);
    if(wide){p.put(new THREE.CylinderGeometry(.20,.13,.12,p.plain?8:16,1,true).translate(0,.06,0),s*.56,.88,.28,stone);p.put(new THREE.CircleGeometry(.13,p.plain?8:16).rotateX(-Math.PI/2),s*.56,.90,.28,'hotelGlass');}p.box(s*.56-.012,s*.56+.012,1.02,1.05,wide?.30:.02,back,brass,ALL);}
  if(wide)p.box(-w,w,.0,.80,.36,D,'tile',F);p.box(-.12,.12,.88,.90,wide?.14:.01,back-.01,'hotelLinen',ALL);for(const t of [-1.0,0,1.0]){p.box(t-.03,t+.03,1.98,2.08,back-.06,back,brass,ALL);p.box(t-.055,t+.055,1.90,1.98,back-.075,back-.01,lit&&t===0?'coolLight':'hotelShade',ALL);}if(lit)p.lamp(0,1.90,SKINS[p.area].lamp);
};
/** Doors that open both ways, each with its round window. On the other side the light is off. */
const swing:Bay=(p,h,lit)=>{
  const D=p.deep,w=.92,top=2.20,kitchen=p.area==='kitchen';opening(p,-w,w,0,top,'black',{w:.10,key:steel});
  for(const s of [-1,1]){const a=s>0?.008:-w,b=s>0?w:-.008,m=(a+b)/2;p.box(a,b,.02,top-.01,D-.05,D,kitchen?steel:'hotelShade',F);p.box(a+.01,b-.01,.10,.42,D-.056,D-.05,steel,F|T);p.box(a+.01,b-.01,.84,1.02,D-.058,D-.05,steel,F|T|B);
    p.put(new THREE.CircleGeometry(.155,p.plain?10:20),m,1.55,D-.053,lit?'parallelWindow':'hotelGlass');p.put(new THREE.RingGeometry(.15,.19,p.plain?10:20),m,1.55,D-.058,steel);}
  p.print(0,top+.05,.50,.10,-.006,kitchen?PLATES.kitchen:PLATES.staff);if(!kitchen){pipes(p);}bulkhead(p,1.34,1.92,.085,lit);p.box(-1.62,-1.22,1.26,1.62,.05,.088,brass,ALL);if(!p.plain)for(let i=0;i<6;i++)p.box(-1.58+(i%3)*.12,-1.50+(i%3)*.12,1.30+(i>>1)*.10,1.37+(i>>1)*.10,.044,.05,'hotelLinen',F);
};
/** The trolley stands where it was let go of: linen above, a sack at its end, one glove. */
const trolley:Bay=(p,h,lit)=>{
  const D=p.deep;opening(p,-1.36,1.36,0,2.26,paintOf(p),{w:.08,key:steel});const s=h&1?1:-1,x=s*-.18;pipes(p);
  for(const a of [-1,1])for(const d of [.14,D-.08])p.round(x+a*.50,0,.94,d,.016,.016,steel,6);for(const y of [.18,.55,.92])p.box(x-.54,x+.54,y-.018,y+.012,.10,D-.04,steel,F|T|B|L|R);
  for(const [y,n] of [[.192,3],[.562,2],[.932,2]] as const)for(let i=0;i<3;i++)for(let k=0;k<(p.plain?1:n-(i+h&1));k++)soft(p,x-.50+i*.345,x-.17+i*.345-(k%2)*.012,y+k*.072+.002,y+(k+1)*.072-.004+(p.plain?.07:0),.13,D-.07,(i+k)%3===2?'hotelShade':'hotelLinen',.022);
  p.put(new THREE.CylinderGeometry(.19,.22,.70,p.plain?8:14,1,false),x+s*.80,.40,.32,'hotelLinen');p.put(new THREE.TorusGeometry(.195,.014,5,p.plain?10:18).rotateX(Math.PI/2),x+s*.80,.75,.32,steel);p.box(x-s*.30-.06,x-s*.30+.06,1.02,1.03,.16,.30,'parallelBlue',ALL);
  for(let i=0;i<(p.plain?2:4);i++){const t=x-.44+i*.17;p.round(t,.932,1.10+(i&1)*.05,D-.11,.032,.026,i&1?'hotelGlass':'parallelGreen',8,false);}bulkhead(p,0,2.05,D,lit);
};
const paintOf=(p:BayPen):MaterialKey=>p.area==='service'?'concrete':'parallelPaint';
/** Meters, fuses, a card to punch: the hotel as the caretaker knows it. */
const fuses:Bay=(p,h,lit)=>{
  field(p,-2,2);rail(p);pipes(p);p.box(-1.30,-.50,1.10,2.10,.01,.10,steel,ALL);for(const [i,t] of [-1.12,-.90,-.68].entries()){for(const y of [1.30,1.52,1.74]){p.box(t-.05,t+.05,y-.06,y+.06,-.0,.01,(h>>(i+Math.round(y*5)))%5?'black':brass,ALL);}p.box(t-.05,t+.05,1.90,1.96,.002,.01,'hotelShade',F);}
  p.box(.10,.70,1.14,1.94,.03,.10,oak,ALL);p.print(.40,1.72,.34,.34,.026,CLOCK);for(let i=0;i<(p.plain?3:7);i++)p.box(.16+i*(p.plain?.17:.074),.20+i*(p.plain?.17:.074)+.01,1.20,1.36,.018,.03,'hotelLinen',F|T);
  for(const [t,r,key] of [[1.02,.035,steel],[1.16,.05,'rust'],[1.32,.03,brass]] as const)p.round(t,0,2.80,.055,r,r,key,8);p.put(new THREE.TorusGeometry(.085,.013,5,p.plain?8:14),1.16,1.44,.008+.013,'parallelVelvet');bulkhead(p,-.10,2.28,.10,lit);
};
/** Copper and steel on their hooks, big to small. One hook is empty. */
const pans:Bay=(p,h,lit)=>{
  field(p,-2,2);p.box(-1.6,1.6,1.98,2.02,.01,.09,steel,ALL);p.box(-1.6,1.6,.90,.94,.0,.09,steel,ALL);p.box(-1.6,1.6,1.34,1.36,.02,.09,steel,ALL);
  for(let i=0;i<7;i++){if(i===h%7)continue;const t=-1.38+i*.46,r=.17-(i*3+h)%4*.022;p.put(new THREE.CylinderGeometry(r,r*.88,.055,p.plain?8:16).rotateX(Math.PI/2),t,1.70-(.17-r),.055,i%3===1?'rust':steel);p.box(t-.012,t+.012,1.70,1.97,.03,.045,steel,F|L|R);}
  for(let i=0;i<8;i++)if((Math.imul(h+i,2654435761)>>>30)>0)p.round(-1.4+i*.40,.94,1.06+(i%3)*.06,.048,.045,.042,i%4===1?stone:steel,8,false);for(let i=0;i<9;i++)if(i%4!==h%4)p.round(-1.4+i*.35,1.36,1.46+(i&1)*.03,.052,.032,.032,i%3?'hotelGlass':stone,7,false);
  bulkhead(p,0,2.22,.088,lit);
};
const sink:Bay=(p,h,lit)=>{
  const D=p.deep,wide=D>.3,back=wide?D:.088;if(wide)opening(p,-1.3,1.3,0,2.10,'tile',{w:.07,key:steel,lining:'tile'});else field(p,-2,2);
  p.box(-1.28,1.28,.66,.92,.0,back,steel,ALL);if(wide){for(const s of [-1,1])p.box(s*.58-.48,s*.58+.48,.921,.923,.07,D-.10,'black',T);p.box(-1.22,1.22,.28,.31,.06,D,steel,F|T|B);for(const [t,r] of [[-.8,.16],[-.3,.12],[.5,.17]] as const)p.round(t,.31,.50+r*.5,.30,r,r,steel,12);}
  for(const t of [-.58,.58]){p.round(t,.92,1.22,back-.03,.013,.013,steel,6);p.box(t-.013,t+.013,1.21,1.235,Math.max(.01,back-.24),back-.02,steel,ALL);}p.box(-1.0,1.0,1.52,1.54,back-.075,back,steel,ALL);for(let i=0;i<6;i++)if((h>>i&3)>0)p.round(-.85+i*.34,1.54,1.66,back-.04,.03,.034,i&1?stone:'hotelGlass',8,false);
  if(h&1)p.box(.86,1.10,.70,.93,-.003,.0,'hotelLinen',F);bulkhead(p,0,wide?1.92:2.12,back,lit);
};
/** Every guest who ever signed. The shelves sag in the middle. */
const ledgers:Bay=(p,h,lit)=>{
  const D=Math.min(p.deep,.42),w=1.56,m=6;opening(p,-w,w,.10,2.62,'black',{w:.06,key:steel,lining:steel,deep:D});for(const t of [-.52,.52])p.box(t-.014,t+.014,.10,2.62,.0,D,steel,F|L|R);
  for(let j=0;j<m;j++){const y=.10+j*.42;if(j)p.box(-w,w,y-.022,y,.01,D,steel,F|T|B);for(let i=0;i<3;i++){const t=(i-1)*1.04,k=Math.imul(h+i*13+j*29,2654435761)>>>28;if(k<2)continue;if(k<5){for(let v=0;v<3;v++)p.box(t-.36+v*.01,t+.22-v*.02,y+v*.075,y+v*.075+.07,D*.35,D,v&1?'hotelShade':'hotelLeather',F|T|L|R);continue;}const cut=(k&3)*28;p.print(t,y+.155,.96,.30,D*.42,[SPINES[0]+cut,SPINES[1],168,SPINES[3]],.8);p.box(t-.48,t+.48,y+.305,y+.307,D*.42,D,'black',T);}}
  if(lit)bulkhead(p,0,2.78,.09,true);
};
/** Forty drawers with brass handles; one has been left open. */
const drawers:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.30,m=p.plain?4:8,n=6,a=2*w/m,b=1.44/n;field(p,-2,-w);field(p,w,2);field(p,-w,w,1.62);conduit(p);p.box(-w,w,0,.14,.02,PAPER,'black',F);p.box(-w-.02,w+.02,1.58,1.62,-.0,PAPER,oak,ALL);
  for(const s of [-1,1])p.box(s*w-.02,s*w+.02,0,1.58,.0,PAPER,oak,F|L|R);for(let i=0;i<m;i++)for(let j=0;j<n;j++){const t=-w+i*a,y=.14+j*b,out=i===h%m&&j===(h>>4)%n?.018:0;p.box(t+.012,t+a-.012,y+.010,y+b-.010,.030-out,.05,oak,p.plain?F:ALL);p.box(t+a/2-.05,t+a/2+.05,y+b*.62,y+b*.80,.024-out,.03-out,'hotelShade',F);p.box(t+a/2-.035,t+a/2+.035,y+b*.30,y+b*.38,.012-out*.6,.03-out,brass,p.plain?F:F|T|B);}
  p.box(-w,w,.14,1.58,.05,.055,'black',F);if(D>.0)tableLamp(p,(h&1?-1:1)*.8,1.62,.052,lit,.9);for(let i=0;i<3;i++)p.box(-.3+i*.012,.12-i*.03,1.62+i*.05,1.665+i*.05,.02,.10,i&1?'hotelShade':'hotelLeather',ALL);
};
/** Wire and a padlock. Behind it somebody has kept what was never called for. */
const cage:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.34;opening(p,-w,w,0,2.46,paintOf(p),{w:.05,key:steel});const things=D>.3;if(things){p.box(-w,w,1.14,1.17,.12,D,steel,F|T|B);for(let i=0;i<4;i++){const t=-.98+i*.64,k=h>>(i*2)&3;soft(p,t-.26,t+.26,0,.34+k*.08,.16,D-.03,k&1?'hotelLeather':oak,.03);p.box(t-.05,t+.05,.34+k*.08,.37+k*.08,.26,.30,brass,F|T|L|R);if(k)soft(p,t-.22,t+.20,1.17,1.40+k*.05,.18,D-.03,k===2?'hotelLeather':'hotelShade',.03);}}
  else{p.box(-w,w,1.14,1.17,.05,D,steel,F|T);for(let i=0;i<4;i++)p.box(-1.2+i*.62,-.72+i*.62,i&1?1.17:0,i&1?1.50:.44+(h>>i&1)*.2,.06,D,i&1?'hotelLeather':oak,F|T|L|R);}
  const n=p.plain?7:17;for(let i=1;i<n;i++)p.box(-w+i*2*w/n-.004,-w+i*2*w/n+.004,0,2.46,.026,.034,steel,F);for(let j=1;j<n-1;j++)p.box(-w,w,j*2.46/n-.004,j*2.46/n+.004,.024,.030,steel,F);for(const t of [-.44,.46])p.box(t-.022,t+.022,0,2.46,.0,.03,steel,F|L|R);p.box(.36,.44,1.02,1.12,-.0,.03,brass,ALL);
  bulkhead(p,0,2.62,.09,lit);
};
/** Tall glass to the garden side; the rain has left its light on it. */
const window:Bay=(p,h,lit)=>{
  const D=p.deep,w=1.40,y1=2.72;opening(p,-w,w,.30,y1,lit?'parallelWindow':'hotelGlass',{w:.10,key:stone,lining:stone});for(const t of [-.70,0,.70])p.box(t-.022,t+.022,.30,y1,D-.07,D,'steel',F|L|R);for(const y of [.95,1.6,2.25])p.box(-w,w,y-.014,y+.014,D-.05,D,'steel',F|T|B);
  if(!p.plain)for(let i=0;i<14;i++){const t=-1.3+((i*37+h)%53)/53*2.6,y=.5+((i*23+h)%41)/41*1.9;p.box(t-.002,t+.002,y,y+.08+(i%4)*.06,D-.004,D-.002,'hotelShade',F);}
  for(const s of [-1,1])drape(p,s>0?1.02:-1.44,s>0?1.44:-1.02,.04,y1+.02,D>.3?.14:.06,.07,'hotelLinen',4);p.box(-w-.1,w+.1,y1-.04,y1+.10,.0,.05,stone,ALL);if(lit)p.lamp(0,1.9,SKINS[p.area].lamp,6.5);
};
/** Ivy on laths. It has been watered; the can stands in the corner. */
const trellis:Bay=(p,h,lit)=>{
  field(p,-2,2);const w=1.5,n=p.plain?5:9;for(let i=0;i<=n;i++)p.box(-w+i*2*w/n-.012,-w+i*2*w/n+.012,.56,2.9,.055,.07,oak,p.plain?F:F|L|R);for(let j=0;j<=(p.plain?4:7);j++){const y=.62+j*2.24/(p.plain?4:7);p.box(-w-.05,w+.05,y-.012,y+.012,.04,.055,oak,p.plain?F:F|T|B);}
  ivy(p,-1.45,1.45,.55,2.75,.034,p.plain?34:110,h);if(lit)sconce(p,0,2.12,.036,true);
};
/** Leaves in front of the wall, thick below and thin above. Each is one bent square. */
function ivy(p:BayPen,t0:number,t1:number,y0:number,y1:number,d:number,n:number,h:number){
  const position=new Float32Array(n*12),normal=new Float32Array(n*12),uv=new Float32Array(n*8),index:number[]=[];let v=h>>>0;const next=()=>{v=Math.imul(v^v>>>15,0x2c1b3c6d)+0x6D2B79F5>>>0;return ((v^v>>>13)>>>0)/4294967296;};
  for(let i=0;i<n;i++){
    const strand=Math.floor(next()*6),y=y0+(y1-y0)*next()**1.5,x=t0+(t1-t0)*(strand+.5+Math.sin(y*3+strand*2)*.32+(next()-.5)*.5)/6,s=.045+next()*.04,a=next()*6.28,tilt=next()*.6-.3,c=Math.cos(a)*s,e=Math.sin(a)*s,z=next()*.022;
    for(const [k,[px,py]] of [[c,e],[-e,c],[-c,-e],[e,-c]].entries()){const o=(i*4+k)*3;position[o]=x+px;position[o+1]=y+py;position[o+2]=z+(k&1?.008:-.004);const l=Math.hypot(tilt,.35,1);normal[o]=tilt/l;normal[o+1]=.35/l;normal[o+2]=1/l;uv[(i*4+k)*2]=(k&1)*.2;uv[(i*4+k)*2+1]=(k>>1)*.2;}
    index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(position,3));g.setAttribute('normal',new THREE.BufferAttribute(normal,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(index);g.userData.surfaceUV='authored';p.put(g,0,0,d,'parallelGreen');
}
const planter:Bay=(p,h,lit)=>{
  const D=p.deep;opening(p,-1.4,1.4,0,2.66,'parallelPaint',{w:.10,key:stone,lining:stone});p.paper(-1.4,1.4,.6,2.66,D-.003,'night');p.box(-1.4,1.4,0,.56,.06,D,'stone',F|T);p.box(-1.36,1.36,.555,.565,.10,D-.02,'earth',T);ivy(p,-1.3,1.3,.5,2.4,D-.06,p.plain?26:80,h+9);
  for(const [i,t] of [-.95,-.2,.62].entries())for(let k=0;k<(p.plain?3:7);k++){const a=(k-3)*.30+(i&1?.1:0),l=.5+((k*5+h)%4)*.12;p.put(new THREE.PlaneGeometry(.075,l,1,p.plain?1:2).translate(0,l/2,0).rotateX(.16).rotateZ(-a*.55),t,.56,.30,'parallelGreen');}
  p.round(1.12,.0+.56,.80,.24,.075,.085,steel,10);if(lit)p.lamp(0,2.3,SKINS[p.area].lamp);p.box(-1.0,1.0,2.60,2.64,.06,.12,lit?'coolLight':stone,B|F);
};
export const HOUSE_BAYS:Readonly<Record<string,Bay>>={keys,mirror:tallMirror,clock,cellar,hatch,banquette,sideboard,glassbricks,towels,basin,swing,trolley,fuses,pans,sink,ledgers,drawers,cage,window,trellis,planter};

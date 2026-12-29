import {NY,PY} from '../static-batch.ts';
import {pointed,rib,type P} from '../gothic-architecture.ts';
import {scrollCard} from '../house/boards.ts';
import {turned} from '../house/court-shapes.ts';
import type {Style} from './bays.ts';
import {frame,type Joiner,type P3} from './joiner.ts';
import {CLEAR,RAIL,carcass,plaster,velvet} from './quiet-bays.ts';
import {THICK,cut,type Recess} from './recess.ts';
import {underUpperDeck,UNDER_DECK} from '../ground-clearance.ts';

const HALF=CLEAR/2;
const ring=(n:number,at:(a:number)=>P3):P3[]=>Array.from({length:n+1},(_,i)=>at(i/n*Math.PI*2));
/** An opening in the wall: the cloth stops at its edge. */
type Hole=Pick<Recess,'half'|'low'|'high'>;
/** The wall behind a thing that brings none of its own: in the foyer cloth, elsewhere bare plaster. */
function behind(j:Joiner,style:Style,h:number,o:{dado?:boolean;foot?:boolean}={},hole?:Hole){
  carcass(j,style,h,o);if(style!=='foyer')return;const low=o.dado===false?.18:RAIL+.03,top=h-.34;
  if(!hole){j.pane('circusRed',-HALF,HALF,low,top,.02);return;}
  for(const s of [-1,1])j.pane('circusRed',s<0?-HALF:hole.half,s<0?-hole.half:HALF,low,top,.02);
  if(hole.high<top)j.pane('circusRed',-hole.half,hole.half,hole.high,top,.02);if(hole.low>low)j.pane('circusRed',-hole.half,hole.half,low,hole.low,.02);
}
/** A round-headed rim of stone or wood about an opening. */
function archivolt(j:Joiner,half:number,low:number,spring:number,crown:number,key:'stone'|'dark'|'gold'){
  const wall=key==='gold'?'circusRed':'concrete',o=key==='gold'?.02:.004;
  const path:P[]=[[-half,low],...pointed(half,spring,crown,j.fine?6:3),[half,low]];j.put(rib(path,.06,.03,false,true),key,0,0,.03);
  // The square hole behind it is closed down to the curve.
  for(let k=2;k<path.length-1;k++){const [ax,ay]=path[k-1],[bx,by]=path[k];j.quad(wall,[ax,ay,o],[bx,by,o],[bx,crown+.01,o],[ax,crown+.01,o]);}
}

/** A bust on its column, larger than life, in a niche whose curtain nobody has drawn back all the way. The wreath says who it was: a composer. */
export function bust(j:Joiner,h:number,style:Style,pick:number){
  const half=.62,low=.50,high=2.74,side=pick&1?1:-1,n=j.fine?14:8;behind(j,style,h,{dado:false,foot:false},{half,low,high});cut(j,h,{half,low,high,deep:.92,lining:style==='foyer'?'circusRed':'concrete'});
  archivolt(j,half,low,2.08,high,style==='foyer'?'gold':'stone');j.bar(0,low-.05,.14,half*2+.34,.10,style==='foyer'?'dark':'stone',PY|NY);
  j.put(turned([[.25,0],[.25,.06],[.17,.10],[.15,.52],[.20,.58],[.22,.64],[0,.64]],n),'stone',0,low,-.36);
  const y=low+.64,m='paper' as const;
  j.put(turned([[.11,0],[.12,.05],[.07,.09],[.08,.14],[.25,.30],[.29,.40],[.24,.47],[.10,.52],[.08,.64]],n,.62),m,0,y,-.36);
  j.put(turned([[0,0],[.075,.02],[.105,.10],[.128,.20],[.125,.28],[.085,.36],[0,.385]],n,1.12).rotateX(.10).rotateY(side*.35),m,0,y+.58,-.34);
  if(j.fine){j.put(turned([[.132,0],[.150,.022],[.132,.044]],n,1.14).rotateX(-.16).rotateY(side*.35),'gold',0,y+.80,-.34);j.quad(m,[.02,y+.70,-.195],[.055,y+.70,-.215],[.028,y+.82,-.205],[.012,y+.82,-.20]);}
  // The curtain: gathered on one side, a rail before the arch.
  j.tube([[-half-.12,high+.10,.10],[half+.12,high+.10,.10]],.018,5,'gold');
  const w=j.fine?6:3,a=side*(half+.04),b=side*-.04;for(let i=0;i<w;i++){const p=(k:number)=>a+(b-a)*k/w,q=(k:number)=>a+(b-a)*k/w*.42,o=(k:number)=>.06+(k&1?.05:0),l=side>0?i+1:i,r=side>0?i:i+1;
    j.quad('circusRed',[q(l),low+.62,o(l)],[q(r),low+.62,o(r)],[p(r),high+.10,o(r)],[p(l),high+.10,o(l)]);j.quad('circusRed',[q(l)*1.0,low+.02,o(l)],[q(r),low+.02,o(r)],[q(r),low+.62,o(r)],[q(l),low+.62,o(l)]);}
}
/** Scores under glass, each open where somebody stopped. One is gone, and its pins are still there. */
export function scores(j:Joiner,h:number,style:Style,pick:number){
  const y0=1.12,y1=2.12,w=2.7,gone=pick%3;behind(j,style,h);const y=(y0+y1)/2;
  j.bar(0,y,.05,w,y1-y0,'linen');frame(j,0,y,w,y1-y0,.09,.17,'dark');frame(j,0,y,w-.05,y1-y0-.05,.022,.176,'gold');
  for(let i=0;i<3;i++){
    const t=(i-1)*.88;if(i===gone){j.bar(t,y,.056,.70,.52,'paper');for(const s of [-1,1])for(const v of [-1,1])j.bar(t+s*.33,y+v*.24,.07,.018,.018,'gold');continue;}
    for(const s of [-1,1]){
      j.quad('paper',[t+(s<0?-.36:0),y-.27,s<0?.075:.10],[t+(s<0?0:.36),y-.27,s<0?.10:.075],[t+(s<0?0:.36),y+.27,s<0?.10:.075],[t+(s<0?-.36:0),y+.27,s<0?.075:.10]);
      const rows=j.fine?5:3;for(let r=0;r<rows;r++){if(i===2-gone&&s>0&&r>1)break;const v=y+.20-r*.40/(rows-1),x0=t+(s<0?-.32:.05),x1=x0+.27,o0=s<0?.081:.1,o1=s<0?.1:.081;
        j.quad('dark',[x0,v-.014,o0],[x1,v-.014,o1],[x1,v+.014,o1],[x0,v+.014,o0]);if(j.fine)for(let k=0;k<4;k++){const x=x0+.03+((k*37+r*53+i*19+pick)%23)/100;j.quad('black',[x,v-.03,.106],[x+.012,v-.03,.106],[x+.012,v+.045,.106],[x,v+.045,.106]);}}
    }
  }
  j.bar(0,2.42,.12,.9,.05,'gold',PY|NY|j.SIDES);
}
/** Bills of evenings that did not take place: a red strip across each, and the bright patch of the one somebody took home. */
export function bills(j:Joiner,h:number,style:Style,pick:number){
  const w=3.0,y=1.78,hh=1.44;behind(j,style,h);j.bar(0,y,.045,w,hh,'planks');frame(j,0,y,w,hh,.08,.10,'dark');
  const gone=(pick>>3)%5;
  for(let i=0;i<5;i++){
    const t=(i-2)*.57,lean=((pick>>i*2&3)-1.5)*.012,v=y+((pick>>i&1)?.02:-.02);
    if(i===gone){j.bar(t,v,.05,.42,1.17,'linen');continue;}
    j.put(scrollCard([0,2,3,7,4,6,1][(pick+i*3)%7],.46,1.24).rotateZ(lean),'sign',t,v,.056+i*.0015);
    if((pick>>i+5&3)===0)continue;
    const a=v-.16+((pick>>i&3)-1)*.09,s=pick>>i&1?.07:-.07;j.quad('red',[t-.25,a-s-.055,.066],[t+.25,a+s-.055,.066],[t+.25,a+s+.055,.066],[t-.25,a-s+.055,.066]);
  }
  for(const s of [-1,1])j.bar(s*.9,y+hh/2+.17,.14,.34,.06,'gold',PY|NY|j.SIDES);
}
/** The cloakroom: brass numbers on their pegs, and what one guest never came back for. */
export function cloaks(j:Joiner,h:number,style:Style,pick:number){
  const half=1.0,low=1.02,high=2.46;behind(j,style,h,{dado:false},{half,low,high});cut(j,h,{half,low,high,deep:.95,lining:'dark'});
  frame(j,0,(low+high)/2,half*2,high-low,.14,.10,'dark');frame(j,0,(low+high)/2,half*2-.03,high-low-.03,.02,.115,'gold');
  // Counter, its front in three fields.
  j.box(0,low+.03,.02,half*2+.36,.07,.34,'planks');j.bar(0,.60,.05,half*2+.28,.80,'dark',j.SIDES);for(const t of [-.70,0,.70])j.bar(t,.60,.085,.52,.56,'dark',j.SIDES|PY|NY);
  // The board of numbers hangs right behind the opening, where the light still reaches it.
  const cols=j.fine?9:6,rows=2;j.box(0,high-.26,-.33,half*2,.44,.03,'black',j.f.IN|NY);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){if(((pick>>c)+r*3+c)%4===0)continue;const t=(c-(cols-1)/2)*half*1.8/(cols-1),v=high-.17-r*.20;j.quad('gold',[t-.042,v-.05,-.31],[t+.042,v-.05,-.305],[t+.042,v+.04,-.31],[t-.042,v+.04,-.315]);}
  j.tube([[-half,1.86,-.62],[half,1.86,-.62]],.016,5,'gold');for(let i=0;i<(j.fine?6:3);i++){const t=-.8+i*.3+(pick>>i&1)*.08;j.tube([[t-.17,1.70,-.62],[t,1.78,-.62],[t+.17,1.70,-.62]],.012,4,'wood');}
  // A hat on the counter, an umbrella against the jamb.
  const t=pick&1?-.42:.38,n=j.fine?14:8;j.put(turned([[.215,0],[.22,.012],[.135,.02],[.128,.09],[.140,.225],[.0,.235]],n,.86),'black',t,low+.065,-.02);j.put(turned([[.131,0],[.134,.035]],n,.86),'red',t,low+.092,-.02);
  j.tube([[-t*1.9,low+.07,-.16],[-t*2.1,low+.78,-.30]],i=>i?.02:.045,6,'black');
}
/** Door of a box. The rope is hooked in, a number shines, and in the wood at the height of an eye there is a hole with light in it. */
export function box(j:Joiner,h:number,style:Style,pick:number){
  const half=.50,top=2.16,n=j.fine?12:8;behind(j,style,h,{foot:false});
  j.bar(0,(top+.02)/2,.055,half*2,top,'dark',0);for(const [v,hh] of [[.55,.72],[1.52,.92]] as const)frame(j,0,v,half*2-.34,hh,.035,.08,'dark');
  frame(j,0,top/2,half*2,top,.13,.15,style==='chapel'?'stone':'dark');j.bar(0,top+.24,.17,half*2+.52,.09,style==='chapel'?'stone':'dark',PY|NY|j.SIDES);
  j.put(turned([[0,0],[.10,0],[.10,.012],[0,.014]],n,.72).rotateX(Math.PI/2),'gold',0,1.86,.06);
  // The hole, its worn rim, and the line that the same light draws over the floor.
  const y=1.50;j.put(turned([[.026,0],[.040,.006],[.044,0]],n).rotateX(Math.PI/2),'gold',.02,y,.06);j.put(turned([[0,0],[.026,0]],n).rotateX(-Math.PI/2),'light',.02,y,.062);j.bar(0,.014,.062,half*2-.04,.022,'light');
  // The hooked rope.
  for(const s of [-1,1]){j.box(s*.66,1.0,.14,.05,.05,.10,'gold');}
  j.tube(Array.from({length:j.fine?9:5},(_,i):P3=>{const q=i/(j.fine?8:4);return [-.66+1.32*q,1.0-.26*4*q*(1-q),.185-.02];}),.022,j.fine?6:4,'circusRed');
  if(style==='foyer')for(const s of [-1,1])for(let i=0;i<(j.fine?4:2);i++){const w=(j.fine?.13:.26),t=s*(.80+i*w),o=(k:number)=>.05+(k&1?.06:0);j.quad('circusRed',[t-w/2,.18,o(i)],[t+w/2,.18,o(i+1)],[t+w/2,h-.42,o(i+1)],[t-w/2,h-.42,o(i)]);}
}
/** Outline of the case of a string instrument, its middle on 0, one metre high. */
const CASE:readonly (readonly [number,number])[]=[[0,0],[.13,.01],[.20,.08],[.215,.20],[.185,.34],[.165,.42],[.18,.52],[.165,.62],[.10,.69],[.075,.76],[.075,.90],[.06,.97],[0,1]];
/** Cases of cellos and basses in their rack. They stand like the lids in an undertaker's window. */
export function cases(j:Joiner,h:number,style:Style,pick:number){
  const half=1.0,low=.10,high=2.42;behind(j,style,h,{dado:false,foot:false},{half,low,high});cut(j,h,{half,low,high,deep:.90,lining:'dark'});frame(j,0,(low+high)/2,half*2,high-low,.12,.09,'wood');
  const sizes=[[2.06,1.12],[1.62,1.10],[1.86,1.18]] as const,first=pick%3;
  for(let i=0;i<3;i++){
    const [tall,k]=sizes[(i+first)%3],t=(i-1)*.62,front=-.02-((i+first)%3)*.03,back=front-.34,side=([x,y]:readonly [number,number],s:number):[number,number]=>[t+x*s*k*tall*.5*1.02,low+.06+y*tall],line=[...CASE.map(p=>side(p,1)),...CASE.slice(1,-1).reverse().map(p=>side(p,-1))],c=[t,low+.06+tall*.45] as const;
    const key=(i+pick)%2?'black':'dark';
    for(let q=0;q<line.length;q++){const a=line[q],b=line[(q+1)%line.length];j.quad(key,[a[0],a[1],back],[b[0],b[1],back],[b[0],b[1],front-.05],[a[0],a[1],front-.05]);
      // The lid swells a little: a bevel, then the flat of it.
      const m=(p:readonly [number,number]):P3=>[c[0]+(p[0]-c[0])*.84,c[1]+(p[1]-c[1])*.955,front];j.quad(key,[a[0],a[1],front-.05],[b[0],b[1],front-.05],m(b),m(a));j.quad(key,m(a),m(b),[c[0],c[1],front],[c[0],c[1],front]);}
    for(const v of [.22,.55])for(const s of [-1,1]){const [x,y]=side([v<.3?.205:.165,v],s);j.box(x-s*.03,y,front-.03,.07,.055,.05,'gold');}
    j.box(t,low+.06+tall*.36,front+.02,.05,.17,.04,'gold');
  }
  j.box(0,low+.95,.02,half*2,.07,.05,'wood');j.box(0,low+.03,-.45,half*2,.06,.9,'planks',PY|j.f.IN);
}
/** Where the shaft over a ladder ends. Under the second storey it stops below that floor, or its rails would stand in the room above. */
function shaftTop({f,face}:Joiner,h:number,half:number,deep:number){
  const a=f.point(-half,face+THICK),b=f.point(half,face+deep),over=underUpperDeck(Math.min(a[0],b[0]),Math.max(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[1],b[1]));
  return over?Math.min(h+1.9,UNDER_DECK):h+1.9;
}
/** The way up into the flies: a ladder, a rope that runs over a wheel nobody sees, and the bag of sand that balances a sky. */
export function ladder(j:Joiner,h:number,style:Style,pick:number){
  const half=.62,deep=1.0,high=h-.62,top=shaftTop(j,h,half,deep);behind(j,style,h,{dado:false,foot:false},{half,low:.02,high});cut(j,h,{half,low:.02,high,deep,lining:'planks',shaft:top});frame(j,0,(.02+high)/2,half*2,high-.02,.12,.09,'wood');
  const side=pick&1?1:-1,x=side*-.14,lean=(y:number)=>-.30-.30*y/top;
  for(const s of [-1,1])j.tube([[x+s*.21,.02,lean(0)],[x+s*.21,top-.1,lean(top)]],.032,4,'wood');
  const n=Math.floor((top-.4)/.31);for(let i=0;i<n;i++){if(i===5)continue;const y=.34+i*.31;j.tube([[x-.21,y,lean(y)],[x+.21,y,lean(y)]],.019,j.fine?5:3,'wood');}
  const r=side*.40;j.tube([[r,1.42,-.34],[r,top-.1,-.34]],.014,4,'rope');j.put(turned([[0,0],[.10,.02],[.135,.14],[.12,.30],[.05,.40],[.03,.46]],j.fine?10:6),'linen',r,1.0,-.34);
  j.tube([[side*.50,.95,-.40],[side*.50,top-.1,-.46]],.012,4,'rope');
  if(style==='wings'){j.bar(-side*1.32,1.6,.05,.5,.16,'planks');}
}
/** A gilt frame with nothing in it. Somebody cut the picture out along the edge and left in a hurry. */
export function empty(j:Joiner,h:number,style:Style,pick:number){
  const w=1.50,hh=1.62,y=Math.min(2.32,h-1.6),x0=w/2,y0=hh/2;if(style==='foyer')plaster(j,h);else behind(j,style,h);
  j.bar(0,y,.05,w,hh,'black');for(const [a,r,k] of [[.15,.13,'gold'],[.06,.165,'dark']] as const)frame(j,0,y,w+(k==='dark'?.10:0),hh+(k==='dark'?.10:0),a,r,k);frame(j,0,y,w-.04,hh-.04,.03,.15,'gold');
  // Threads and tatters of canvas along the rim.
  const n=j.fine?9:4;for(let e=0;e<4;e++)for(let i=0;i<n;i++){const q=((pick>>i%9)*31+i*47+e*71)%19/19,l=.05+q*q*.20,along=(e&1?hh:w)/n,s=-(e&1?y0:x0)+i*along,r=s+along*(.7+.3*q),m=(s+r)/2;
    const at=(p:number,d:number):P3=>e===0?[p,y-y0+d,.058]:e===1?[x0-d,y+p,.058]:e===2?[-p,y+y0-d,.058]:[-x0+d,y-p,.058];j.quad('linen',at(s,0),at(r,0),at(m+.03,l),at(m-.03,l*.8));}
  if(j.fine)for(const s of [-1,1])for(const v of [-1,1])j.put(turned([[0,.05],[.07,.045],[.12,.012],[.13,0]],8).rotateX(Math.PI/2),'gold',s*(x0+.075),y+v*(y0+.075),.13);
  for(const s of [-1,1])j.tube([[s*.5,y+y0+.1,.10],[s*.16,h-.36,.05]],.008,3,'rope');
}
/** Front of an organ that breathes no more: pipes that rise to the middle, their mouths in a wave. */
export function organ(j:Joiner,h:number,style:Style){
  const n=j.fine?11:9,w=3.0/n,sill=1.22,top=h-.62;behind(j,style,h,{dado:false});j.bar(0,.70,.14,3.3,1.04,'dark',PY|j.SIDES);for(const t of [-1.08,0,1.08])j.bar(t,.70,.17,.86,.72,'dark',j.SIDES|PY|NY);
  j.bar(0,sill,.18,3.42,.07,'dark',PY|NY|j.SIDES);j.bar(0,(sill+top)/2+.1,.01,3.3,top-sill+.2,'black');
  for(let i=0;i<n;i++){
    const q=Math.abs(i-(n-1)/2)/((n-1)/2),t=(i-(n-1)/2)*w,r=w*(.46-.06*q),tall=(top-sill)*(1-.42*q*q-(i&1?.05:0)),mouth=sill+.26+.16*(1-q),key=i%2?'steel':'gold',m=j.fine?6:4;
    // Half of a pipe: the other half is in the wall.
    const point=(k:number,y:number,rr:number):P3=>{const a=Math.PI*k/m;return [t+Math.cos(a)*rr,y,.014+Math.sin(a)*rr];};
    for(let k=0;k<m;k++){j.quad(key,point(k,sill+.17,r),point(k,sill+tall,r),point(k+1,sill+tall,r),point(k+1,sill+.17,r));j.quad(key,point(k,sill+.02,r*.35),point(k,sill+.17,r),point(k+1,sill+.17,r),point(k+1,sill+.02,r*.35));}
    j.quad('black',[t-r*.55,mouth,r+.018],[t+r*.55,mouth,r+.018],[t+r*.55,mouth+.055,r+.018],[t-r*.55,mouth+.055,r+.018]);j.quad('gold',[t-r*.6,mouth-.035,r+.022],[t+r*.6,mouth-.035,r+.022],[t+r*.6,mouth,r+.019],[t-r*.6,mouth,r+.019]);
  }
  // A carved head that the middle pipes seem to carry.
  const line=pointed(1.56,sill+(top-sill)*.62,h-.40,j.fine?6:4);j.put(rib(line,.05,.03,false,true),'dark',0,0,.13);
}
/** The rail of the flymen: a pin for every rope, a rope for every heaven. */
export function ropes(j:Joiner,h:number,style:Style,pick:number){
  const n=j.fine?8:5;behind(j,style,h,{dado:style!=='wings'});if(style==='wings')j.f.boards(0,j.face-.02,CLEAR,.18,h-.24,j.fine?.305:.61,pick%7,'planks');
  j.bar(0,1.20,.15,CLEAR,.13,'wood',PY|NY);j.bar(0,h-.42,.15,CLEAR,.14,'wood',NY);
  for(let i=0;i<n;i++){
    const t=-1.56+i*3.12/(n-1),slim=(pick>>i&1)?0:1;j.put(turned([[.012,-.17],[.018,.02],[.026,.05],[.03,.13],[.016,.19],[0,.20]],j.fine?6:4),'wood',t,1.20,.13);
    if((pick>>i&7)===3)continue;
    j.quad('rope',[t-.011,1.26,.15],[t+.011,1.26,.15],[t+.011,h-.44,.14],[t-.011,h-.44,.14]);if(j.fine)j.quad('rope',[t+.011,1.26,.15],[t+.011,1.26,.128],[t+.011,h-.44,.118],[t+.011,h-.44,.14]);
    const long=.24+(pick>>i%5&3)*.05;j.tube(ring(j.fine?9:6,a=>[t+Math.sin(a)*(.06+slim*.02),1.18-long+Math.cos(a)*long,.145+Math.sin(a*2)*.01]),.02+slim*.006,j.fine?5:3,'rope');
  }
  const t=pick&1?1.18:-1.18;j.put(turned([[0,0],[.085,.02],[.11,.13],[.095,.26],[.04,.34],[.02,.40]],j.fine?9:6,.8),'linen',t,.20,.09);
}
/** A stand before a chair that is not there, the score open at the last page. */
export function stand(j:Joiner,h:number,style:Style,pick:number){
  const half=.68,low=.16,high=2.56,s=pick&1?1:-1;behind(j,style,h,{dado:false,foot:false},{half,low,high});cut(j,h,{half,low,high,deep:.80,lining:'concrete'});archivolt(j,half,low,1.88,high,style==='foyer'?'gold':'stone');j.bar(0,low-.04,.15,half*2+.3,.14,'stone',PY);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3+.5;j.tube([[0,low+.20,-.34],[Math.cos(a)*.26,low+.02,-.34+Math.sin(a)*.26]],.014,4,'steel');}
  j.tube([[0,low+.10,-.34],[0,1.22,-.34]],.014,5,'steel');
  const y=1.20,d=-.20,at=(t:number,v:number,o=0):P3=>[t,y+v*.94,d-v*.42+o];
  j.quad('steel',at(-.27,0),at(.27,0),at(.27,.36),at(-.27,.36));j.quad('steel',at(.27,0,-.012),at(-.27,0,-.012),at(-.27,.36,-.012),at(.27,.36,-.012));j.box(0,y,d+.02,.54,.02,.06,'steel');
  for(const q of [-1,1]){j.quad('paper',at(q<0?-.25:0,.02,q<0?.012:.03),at(q<0?0:.25,.02,q<0?.03:.012),at(q<0?0:.25,.34,q<0?.03:.012),at(q<0?-.25:0,.34,q<0?.012:.03));
    for(let r=0;r<(q>0?2:4);r++){const v=.29-r*.07,x=q<0?-.22:.03;j.quad('dark',at(x,v-.012,.034),at(x+.19,v-.012,.034),at(x+.19,v+.012,.034),at(x,v+.012,.034));}}
  // The baton lies where a hand put it down.
  j.tube([[-.16*s,y+.05,d+.05],[.18*s,y+.035,d+.06]],.007,3,'linen');
  j.put(turned([[.19,0],[.20,.05],[.17,.07],[0,.075]],j.fine?12:7),'circusRed',s*.36,low+.44,-.55);j.tube([[s*.36,low,-.55],[s*.36,low+.45,-.55]],.03,5,'dark');
}
/** Two folding seats of the ushers, both up. */
export function seats(j:Joiner,h:number,style:Style,pick:number){
  if(style==='foyer')velvet(j,h);else behind(j,style,h);
  for(const t of pick&1?[-.62,.62]:[-.95,-.25]){
    j.bar(t,.66,.165,.50,.44,'circusRed',j.SIDES|PY|NY);j.bar(t,.44,.175,.54,.045,'dark',j.SIDES|PY|NY);j.bar(t,1.22,.14,.48,.24,'circusRed',j.SIDES|PY|NY);j.bar(t,1.36,.15,.54,.05,'gold',j.SIDES|PY|NY);
    for(const s of [-1,1])j.bar(t+s*.29,.60,.17,.035,.74,'steel',j.SIDES|PY);j.bar(t,1.50,.13,.10,.075,'gold',j.SIDES|PY);
  }
}

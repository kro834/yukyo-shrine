import {F,L,R,SHOWN,T,U,letters} from './shell.ts';
import {board,dial,hollow,pane,reach,surround,wheel,type Bay,type Hole,type Works} from './bays.ts';
import {SPRING} from './mine.ts';

/** Poured concrete: a foot that stands out, one course after the other, and the joint between two days of work. */
function poured(b:Bay,hole?:Hole,foot=.34){
  const {s}=b,[a,z]=reach(b),top=b.vault?SPRING.y:b.top,open=!!hole&&hole[2]<foot;
  if(open){s.box('concreteWall',(a+hole![0])/2,foot/2,b.u,hole![0]-a,foot,(b.u-b.near)*2-.02,F|R|T);s.box('concreteWall',(z+hole![1])/2,foot/2,b.u,z-hole![1],foot,(b.u-b.near)*2-.02,F|L|T);}
  else s.box('concreteWall',(a+z)/2,foot/2,b.u,z-a,foot,(b.u-b.near)*2-.02,F|T);
  // In a gallery the wall leans in to where the vault takes over.
  if(b.vault){pane(b,'concreteWall',open?0:foot,2.42,hole);s.quad('concreteWall',[a,2.42,b.u],[z,2.42,b.u],[z,top,SPRING.u],[a,top,SPRING.u]);}else pane(b,'concreteWall',open?0:foot,top,hole);
}
const joint=(b:Bay,y:number)=>{const [a,z]=reach(b);b.s.box('black',(a+z)/2,y,b.u-.002,z-a,.022,.012,F);};
/** Over a door: a lintel poured first, and the wall that was poured on top of it. */
function over(b:Bay,from:number){const {s,v}=b;pane(b,'concreteWall',from,b.top);s.box('concreteWall',0,from+.13,b.near+.05,4,.26,.12,F|T|U);s.box('black',0,from+.275,b.u-.002,4,.022,.012,F);letters(s,['一','二','三','上','下','中'][v%6],-1.2+(v>>4&3)*.8,from+.58,b.u-.008,.26);}
function quiet(b:Bay,other:boolean){
  const {s,low}=b;poured(b);joint(b,1.28);if(!other){for(const t of low?[]:[-1.3,0,1.3])for(const y of [.82,1.86])s.disc('black',t,y,b.u-.006,.035,5);return;}
  // Two cables from box to box, and where they come from.
  const u=b.u-.05;for(const [t,m] of [[-1.45,'steel'],[1.45,'steel']] as const)s.box(m,t,2.16,u,.34,.46,.10,SHOWN);for(const [y,m] of [[2.10,'black'],[2.20,'rust']] as const)if(!low||m==='rust')s.bar(m,[-1.3,y,u],[1.3,y,u],.026,5);s.bar('steel',[1.45,2.38,u],[1.45,b.vault?2.86:b.top,u],.03,5);
}
/** A rib of the dam, with a haunch that carries the beam. */
function rib(b:Bay){
  const {s}=b,top=b.vault?SPRING.y:b.top,d=b.u-b.near+.04;poured(b);s.box('concreteWall',0,top/2,b.near+d/2,.62,top,d,F|L|R);
  for(const t of [-1,1]){s.quad('concreteWall',...(t<0?[[-.46,0,b.u],[-.31,0,b.near],[-.31,top,b.near],[-.46,top,b.u]]:[[.31,0,b.near],[.46,0,b.u],[.46,top,b.u],[.31,top,b.near]]) as [[number,number,number],[number,number,number],[number,number,number],[number,number,number]]);}
  s.box('black',0,1.28,b.near-.002,.60,.022,.006,F);letters(s,['一','二','三','上','下','中'][b.v%6],0,1.86,b.near-.006,.34);
}
/** 水圧管: a riser as thick as a man is tall is long, with its flanges and its wheel. */
function penstock(b:Bay){
  const {s,low}=b,h:Hole=[-.90,.90,0,2.42],u=b.u,d=Math.min(b.deep,.96),r=.40,at=u+d-.46,n=low?8:12;poured(b,h);hollow(s,h,u,u+d,'concreteWall');
  s.bar('rust',[0,0,at],[0,2.42,at],r,n);for(const y of [.42,1.72])s.bar('rust',[0,y-.05,at],[0,y+.05,at],r+.10,n,r+.10,3);
  s.bar('steel',[0,1.06,at-r+.02],[0,1.06,u-.03],.07,6);wheel(s,0,1.06,u-.05,.29);if(!low)for(let i=0;i<6;i++){const g=i/6*Math.PI*2;s.bar('steel',[Math.cos(g)*(r+.05),1.64,at+Math.sin(g)*(r+.05)],[Math.cos(g)*(r+.05),1.80,at+Math.sin(g)*(r+.05)],.018,4);}
  s.bar('steel',[.70,0,u+.12],[.70,2.42,u+.12],.05,5);
}
/** 計器盤: three dials. Two stand at nought. */
function gauges(b:Bay){
  const {s,v,low}=b,u=b.near+.03;poured(b);s.box('steel',0,1.60,u+.04,2.00,.92,.08,SHOWN);for(const [i,t] of [-.62,0,.62].entries())dial(s,t,1.70,u-.006,.20,i===v%3?.6:3.9);
  for(const [i,t] of [-.62,0,.62].entries()){s.box('linen',t,1.30,u-.005,.26,.06,.008,F);s.bar(i===1?'rust':'steel',[t,0,u+.05],[t,1.15,u+.05],.035,5);}
  if(!low)for(const y of [.34,.80])s.box('steel',0,y,u+.05,1.6,.035,.05,F|T|U);
}
/** 水密扉: an iron door in the dam. The wheel is on this side. */
function gate(b:Bay){
  const {s,low}=b,h:Hole=[-.60,.60,.16,2.16],u=b.u,d=Math.min(b.deep,.30);poured(b,h);hollow(s,h,u,u+d,'concreteWall',null);const w=u+d-.05;
  s.face('rust',-.60,.60,.16,2.16,w);surround(s,'steel',[-.52,.52,.24,2.08],w-.02,.08,.04);wheel(s,0,1.18,w-.09,.24,'steel');for(const y of [.62,1.74])s.box('steel',-.42,y,w-.04,.24,.07,.05,F|T|U);
  if(!low)for(let i=0;i<4;i++)for(const t of [-.50,.50])s.disc('black',t,.45+i*.46,w-.045,.022,5);letters(s,'水',0,2.44,u-.006,.26);
}
/** 水面窓: an opening onto the basin. The water stands quite still, a hand below the sill. */
function basin(b:Bay){
  const {s,low}=b,h:Hole=[-.94,.94,.86,1.98],u=b.u,d=Math.min(b.deep,.95);poured(b,h);hollow(s,h,u,u+d,'concreteWall');s.quad('black',[-.94,.90,u+.10],[.94,.90,u+.10],[.94,.90,u+d],[-.94,.90,u+d]);
  s.box('concrete',0,.86,u-.03,2.08,.09,.16,F|T|U|L|R);s.box('linen',.50,1.42,u+d-.02,.13,1.1,.02,F);for(let i=0;i<(low?4:9);i++)s.box('black',.50+(i&1?.03:0),.98+i*(low?.22:.10),u+d-.034,i&1?.06:.12,.018,.004,F);
  for(const t of [-.62,-.31,0,.31,.62])s.bar('steel',[t,.90,u+.03],[t,1.98,u+.03],.016,4);
}
/** 錆の滝: lime and rust below a crack, grown for sixty years. */
function weeping(b:Bay){
  const {s,v}=b;poured(b);const u=b.u-.004;
  for(const [i,[t,w,y0,y1]] of ([[-.95,.13,.36,2.05],[-.55,.24,.40,2.30],[.10,.09,.9,2.24],[.55,.17,.34,2.18],[1.05,.08,1.1,2.0]] as const).entries()){const m=(v>>i)&1?'linen':'rust',k=((v>>i+3)&3)*.03;s.quad(m,[t-w*.55+k,y0,u-i*.0015],[t+w*.75+k,y0,u-i*.0015],[t+w*.35,y1,u-i*.0015],[t-w*.30,y1,u-i*.0015]);}
  const c=(t:number)=>2.22+.10*Math.sin(t*3.1+v%7);for(let i=0;i<4;i++){const t=-1.3+i*.7;s.quad('black',[t,c(t)-.012,u-.012],[t+.7,c(t+.7)-.012,u-.012],[t+.7,c(t+.7)+.012,u-.012],[t,c(t)+.012,u-.012]);}
}
/** 昇降口: rungs in the wall up to a hatch that is open. */
function hatch(b:Bay){
  // In a gallery the way up goes through the wall, below where the vault begins.
  const {s,low}=b,u=b.near+.05,[y0,y1]=b.vault?[1.92,2.40]:[2.94,3.66],n=Math.round((y0-.30)/.29);poured(b);for(let i=0;i<n;i++){const y=.34+i*.29;s.box('rust',0,y,u,.44,.028,.028,F|T|U);if(!low)for(const t of [-.21,.21])s.box('rust',t,y,(u+b.u)/2,.028,.028,b.u-u,F|U|(t<0?R:L));}
  s.face('black',-.36,.36,y0,y1,b.u-.006);surround(s,'steel',[-.36,.36,y0,y1],b.u-.03,.07,.05);board(s,'steel',[.42,y1-.04,b.u-.05],[.95,y1-.16,b.u-.10],.10);
}
export const DAM:Works={style:'dam',post:'concreteWall',quiet,frame:rib,
  over,specials:[{id:'penstock',deep:.9,make:penstock},{id:'gauges',deep:0,make:gauges},{id:'basin',deep:.9,make:basin},{id:'weeping',deep:0,make:weeping},{id:'gate',deep:.25,make:gate},{id:'hatch',deep:0,make:hatch}]};

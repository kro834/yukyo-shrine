import {F,L,R,SHOWN,T,U,letters,type P} from './shell.ts';
import {board,heap,hollow,reach,type Bay,type Hole,type Works} from './bays.ts';

/** Unevenness of hewn rock, from -1 to 1. It only knows the place in the world, so two bays always meet without a step. */
export const rough=(a:number,y:number,line:number)=>.46*Math.sin(a*1.31+line*2.1+Math.sin(y*1.7+line))+.32*Math.sin(a*2.9+y*2.3+line*.7)+.22*Math.sin(y*4.3-a*2.2+line*1.3);
/** Where the vault of a drift springs from its walls: here every bay is level, whatever it is made of. */
export const SPRING={y:2.86,u:1.93} as const;
const relief=(b:Bay,t:number,y:number,back=0)=>{const free=b.u-b.near;return b.vault&&y>SPRING.y-.02?SPRING.u:Math.max(b.near+.01,b.u+back+rough(b.along+t*sense(b),y,b.line)*Math.min(.15,free*.9)*(back?.3:1)-(y<.05&&!back?free*.55:0));};
/** Metres to the right may count down in the world. */
const sense=(b:Bay)=>b.s.dir===0||b.s.dir===3?1:-1;
/** Corners of the net on which a wall of rock is drawn. */
const net=(b:Bay,hole?:Hole)=>{
  const [a,z]=reach(b),ts=hole?[a,(a+hole[0])/2,hole[0],...hole[1]-hole[0]>1&&!b.low?[(hole[0]+hole[1])/2]:[],hole[1],(hole[1]+z)/2,z]:b.low?[a,-.7,.7,z]:[a,-1,0,1,z];
  // The rows of a bay with an opening are those of every other bay as well: along the seam the neighbour bends at each of them, and a
  // straight edge from the head of a chute down to the floor left a spindle beside it through which one saw the night.
  const rows=b.low?[0,1.2,b.top]:[0,.55,1.5,Math.min(2.5,b.top-.35),b.top],ys=hole?[...new Set([...rows,...hole[2]>.05?[hole[2]]:[],hole[3]])].sort((p,q)=>p-q):rows;
  return {ts,ys,rows};
};
/** Hewn rock with one opening at most. Its corners lie on the plane, so that whatever is built into it meets the rock. `back`: metres that it has been cut back to make room for timber; its foot stays where the floor ends. */
export function rockWall(b:Bay,hole?:Hole,back=0){
  const {s}=b,{ts,ys,rows}=net(b,hole),last=ts.length-1;
  // A row that only the opening needs lies on the straight edge of the neighbour where the two bays meet.
  const seam=(t:number,y:number)=>{const j=rows.findIndex(v=>v>=y),q=j<1?0:(y-rows[j-1])/(rows[j]-rows[j-1]);return j<1||rows[j]===y?relief(b,t,y):relief(b,t,rows[j-1])*(1-q)+relief(b,t,rows[j])*q;};
  const on=(t:number,y:number)=>!!hole&&t>=hole[0]-.001&&t<=hole[1]+.001&&y>=hole[2]-.051&&y<=hole[3]+.001;
  s.sheet('rock',ts.length-1,ys.length-1,(i,j)=>[ts[i],ys[j],on(ts[i],ys[j])?b.u:i&&i<last?relief(b,ts[i],ys[j],j?back:0):seam(ts[i],ys[j])],hole&&((i,j)=>on(ts[i],ys[j])&&on(ts[i+1],ys[j+1])));
}
/** Where the rock of a wall without openings really is: between the corners of its net it is flat, and what lies on it has to know that. */
function onRock(b:Bay,t:number,y:number){
  const {ts,ys}=net(b),i=Math.max(0,Math.min(ts.length-2,ts.findIndex(v=>v>t)-1)),j=Math.max(0,Math.min(ys.length-2,ys.findIndex(v=>v>y)-1)),p=(t-ts[i])/(ts[i+1]-ts[i]),q=(y-ys[j])/(ys[j+1]-ys[j]),r=(m:number,n:number)=>relief(b,ts[m],ys[n]);
  return (r(i,j)*(1-p)+r(i+1,j)*p)*(1-q)+(r(i,j+1)*(1-p)+r(i+1,j+1)*p)*q;
}
const post=(b:Bay,t:number,top:number,u=b.near+.135)=>b.s.bar('wood',[t,0,u],[t+.02,top,u+.02],.13,b.low?5:7,.115);
/** Over a door the rock hangs lower than anywhere: a cap of round timber carries it, with boards driven in between. */
function over(b:Bay,from:number){
  const {s,v,low}=b,n=low?2:6;s.sheet('rock',n,2,(i,j)=>{const t=-2+i*4/n,y=from+(b.top-from)*j/2;return [t,y,b.u-(i&&i<n?.045*(1+rough(b.along+t*sense(b),y,b.line)):0)];});
  s.bar('wood',[-1.98,from+.11,b.near-.02],[1.98,from+.13,b.near-.02],.115,low?5:8,.105);
  if(!low)for(let i=0;i<5;i++){const k=(v>>i*3)&7;if(k<2)continue;const t=-1.5+i*.75+(k-4)*.03;s.quad('planks',[t-.13,from+.2,b.near-.005],[t+.13,from+.2,b.near-.005],[t+.12+k*.006,b.top-.12-(k&1)*.05,b.near+.05],[t-.13+k*.006,b.top-.10-(k&1)*.05,b.near+.05]);}
}
const CUT=.16;
/** 坑木: two props with boards behind them that keep the rock back. */
function timbered(b:Bay){
  const {s}=b,top=b.vault?2.9:b.top-.02;rockWall(b,undefined,CUT);
  for(const t of [-1,1])post(b,t,top);if(!b.vault)s.box('wood',0,top-.32,b.near+.15,3.9,.2,.2,F|L|R|U|T);
  const n=b.low?3:5;for(let i=0;i<n;i++){const y=.42+i*(2.3/n),k=(b.v>>i*3)&7;if(k===0&&i)continue;board(s,'planks',[-1.72-k*.02,y+(k-3)*.006,b.u+CUT-.08],[1.60+k*.04,y-(k-3)*.008,b.u+CUT-.08],.24);}
}
/** 塞がれた坑口: a heading that was given up, boards across it, and behind them nothing. */
function heading(b:Bay){
  const {s,v}=b,h:Hole=[-.86,.86,0,2.16],u=b.u;rockWall(b,h);hollow(s,h,u,u+Math.min(b.deep,.92),'rock','black');
  for(const t of [-.80,.80])s.bar('wood',[t,0,u+.10],[t*.95,2.06,u+.10],.11,b.low?5:7,.10);s.bar('wood',[-1.02,2.12,u+.08],[1.02,2.12,u+.08],.12,b.low?5:7,.12,3);
  for(let i=0;i<4;i++){const y=.42+i*.44,k=((v>>i*3)&7)-3.5;board(s,'planks',[-.90,y+k*.03,u-.035-(i&1)*.02],[.90,y-k*.03,u-.035-(i&1)*.02],.21);}
  s.box('linen',.12,1.30,u-.085,.40,.42,.02,F);letters(s,'止',.12,1.30,u-.10,.32);
}
/** 漏斗: the mouth of an ore chute, its gate not quite shut. */
function chute(b:Bay){
  const {s,v}=b,h:Hole=[-.82,.82,0,2.34],u=b.u,d=Math.min(b.deep,.94);rockWall(b,h);hollow(s,h,u,u+d,'rock','black');
  s.quad('planks',[-.62,1.02,u-.08],[.62,1.02,u-.08],[.62,2.05,u+d],[-.62,2.05,u+d]);
  for(const t of [-1,1]){s.quad('planks',...((t<0?[[-.62,1.02,u-.08],[-.62,2.05,u+d],[-.62,2.34,u+d],[-.62,1.52,u-.08]]:[[.62,2.05,u+d],[.62,1.02,u-.08],[.62,1.52,u-.08],[.62,2.34,u+d]]) as [P,P,P,P]));s.bar('wood',[t*.70,0,u-.02],[t*.70,2.30,u-.02],.09,b.low?5:6);}
  s.box('wood',0,.93,u-.02,1.50,.16,.16,F|T|U);s.box('rust',0,1.28,u-.10,1.20,.36,.03,SHOWN);for(const t of [-.45,.45])s.box('steel',t,1.45,u-.125,.07,1.0,.03,F|L|R);
  s.bar('steel',[.45,1.90,u-.12],[1.05,2.25,u-.06],.022,5);heap(s,.05,0,u+.30,1.30,.62,.72,v);
}
/** 山神: the god of the mountain in a hollow, with rope and paper. Somebody lit the candle. */
function shrine(b:Bay){
  const {s}=b,h:Hole=[-.56,.56,.92,1.98],u=b.u;rockWall(b,h);hollow(s,h,u,u+.46,'rock','black');s.box('wood',0,.93,u+.16,1.22,.06,.52,F|T|U);
  s.box('wood',0,1.24,u+.24,.36,.34,.26,F|L|R);s.box('black',0,1.22,u+.105,.17,.23,.01,F);s.box('wood',0,1.02,u+.20,.46,.09,.34,F|L|R|T);
  for(const t of [-1,1])s.quad('wood',...((t<0?[[-.30,1.38,u+.02],[0,1.60,u+.02],[0,1.60,u+.42],[-.30,1.38,u+.42]]:[[0,1.60,u+.02],[.30,1.38,u+.02],[.30,1.38,u+.42],[0,1.60,u+.42]]) as [P,P,P,P]));
  s.bar('linen',[-.60,1.98,u-.05],[0,1.88,u-.06],.034,5,.045);s.bar('linen',[0,1.88,u-.06],[.60,1.98,u-.05],.045,5,.034);
  for(const t of [-.34,0,.34]){const y=1.86+Math.abs(t)*.16;s.quad('linen',[t-.045,y-.24,u-.05],[t+.045,y-.20,u-.06],[t+.03,y,u-.06],[t-.03,y,u-.05]);}
  for(const t of [-.38,.38]){s.bar('linen',[t,.96,u+.10],[t,1.06+(t>0?.05:0),u+.10],.018,5);if(t>0)s.bar('light',[t,1.11,u+.10],[t,1.16,u+.10],.011,4,.002);}
}
/** 札掛け: every miner hung his tag here when he came out. */
function tally(b:Bay){
  const {s,v}=b,u=b.near+.05;rockWall(b);s.box('wood',0,1.55,u+.03,2.06,1.24,.05,F|T|U|L|R);for(const y of [2.20,.90])s.box('wood',0,y,u,2.16,.09,.09,F|T|U);for(const t of [-1.03,1.03])s.box('wood',t,1.55,u,.09,1.24,.09,F|L|R);
  const columns=b.low?6:9;for(let j=0;j<3;j++){s.box('rust',0,2.02-j*.37,u+.0,1.9,.015,.015,F|U);for(let i=0;i<columns;i++){const k=(v>>>(i+j*5)%23)&3;if(k<2)continue;const t=-.84+i*1.68/(columns-1),y=1.90-j*.37,w=k===2?.012:-.014;s.quad(k===2?'linen':'planks',[t-.045+w,y-.13,u-.004],[t+.045+w,y-.13,u-.004],[t+.045,y+.10,u-.004],[t-.045,y+.10,u-.004]);}}
}
/** 斜坑: a shaft that goes down behind a windlass. One hears nothing from below. */
function winze(b:Bay){
  const {s}=b,h:Hole=[-.86,.86,0,2.2],u=b.u,d=Math.min(b.deep,.94);rockWall(b,h);hollow(s,h,u,u+d,'rock','rock');s.quad('black',[-.80,.012,u+.16],[.80,.012,u+.16],[.80,.012,u+d],[-.80,.012,u+d]);
  s.box('wood',0,.09,u+.08,1.72,.18,.16,F|T);for(const t of [-.70,.70])s.bar('wood',[t,0,u+.12],[t,1.22,u+.12],.06,5);s.bar('wood',[-.80,1.12,u+.12],[.80,1.12,u+.12],.10,b.low?6:8,.10,3);s.bar('linen',[-.22,1.12,u+.12],[.20,1.12,u+.12],.13,b.low?6:8,.13,3);s.bar('linen',[.05,1.02,u+.24],[.05,.02,u+.30],.014,4);
  s.bar('steel',[.80,1.12,u+.10],[.80,.86,u+.02],.018,4);for(const t of [-.55,-.20])s.bar('wood',[t,.01,u+d-.16],[t,2.1,u+d-.05],.03,4);for(let i=0;i<5;i++)s.box('wood',-.375,.30+i*.36,u+d-.14+i*.018,.35,.04,.04,F|T);
}
/** 鑿岩: the face as the last shift left it, drilled and never fired. */
function drilled(b:Bay){
  const {s,v}=b;rockWall(b);
  for(const [i,[t,y]] of ([[-1.1,2.1],[-.35,2.2],[.4,2.05],[1.1,2.15],[-1.0,1.35],[-.3,1.45],[.45,1.3],[1.05,1.4],[-.6,.7],[.7,.65]] as const).entries())if(!b.low||i&1)s.disc('black',t+((v>>i)&3)*.05,y,Math.max(b.near,onRock(b,t,y)-.03),.042,6);
  for(const [t,l,k] of [[1.42,1.9,.10],[1.55,1.6,-.04],[1.66,2.1,.05]] as const)s.bar('rust',[t,0,b.near+.03],[t+k,l,b.near+.10],.02,4);
}
/** 石英脈: a white vein in the dark rock, for which all of this was dug. It stands out of the wall as broken stone does: a ridge that wanders, with a lit
 * and a shaded flank, narrowing to nothing at both ends, and two threads that leave it. One flat band of light looked like cut paper. */
function vein(b:Bay){
  const {s,v,low}=b;rockWall(b);const rise=(v&1?1:-1)*.42,n=low?9:22,wob=(t:number,k:number)=>.5*Math.sin(t*3.1+k*1.7)+.3*Math.sin(t*7.3+k*2.9)+.2*Math.sin(t*15.7+k);
  const thread=(t0:number,t1:number,at:(q:number)=>number,wide:number,k:number,steps:number)=>{
    const on=(t:number,y:number,out:number):P=>[t,y,Math.max(b.near-.01,onRock(b,t,y)-out)];
    s.sheet('plaster',steps,2,(i,j)=>{
      const q=i/steps,t=t0+(t1-t0)*q,thick=wide*Math.sin(Math.PI*Math.min(1,.04+q*.96))**.6*(.45+.55*Math.abs(wob(t*1.9,k+4)))+.002,y=at(q)+.07*wob(t,k)+(j-1)*thick*(1+.35*wob(t*2.7,k+j*3));
      // The rims lie a hair under the rock, the ridge stands before it.
      return on(t,y,j===1?.012+thick*.55:-.004);
    },undefined,(p,w)=>[(w[0]+w[2])*.9,p[1]*.9]);
  };
  const main=(q:number)=>1.45+rise*(q-.5)*2;thread(-1.8,1.8,main,.055,v%13,n);
  if(!low){const a=.28+(v>>3&3)*.05,c=.62+(v>>5&3)*.04;thread(-1.8+3.6*a,-1.8+3.6*a+1.1,q=>main(a)+(rise>0?-.42:.42)*q,.022,v%7+3,9);thread(-1.8+3.6*c,-1.8+3.6*c+.9,q=>main(c)+(rise>0?.38:-.38)*q,.018,v%5+8,8);}
}
export const MINE:Works={style:'mine',post:'wood',frame:timbered,
  quiet(b){rockWall(b);},
  over,specials:[{id:'heading',deep:.9,make:heading},{id:'tally',deep:0,make:tally},{id:'chute',deep:.9,make:chute},{id:'vein',deep:0,make:vein},{id:'shrine',deep:.45,make:shrine},{id:'drilled',deep:0,make:drilled},{id:'winze',deep:.9,make:winze}]};

import {F,L,R,SHOWN,T,U,letters,type P} from './shell.ts';
import {board,glazed,hollow,reach,surround,type Bay,type Hole,type Works} from './bays.ts';

const LOG=.32;
/** Logs laid one on the other: every one bulges a little and throws its shadow on the next. */
function logs(b:Bay,hole?:Hole){
  const {s,low}=b,[a,z]=reach(b),bulge=Math.min(.055,b.u-b.near-.02),n=Math.round(b.top/LOG);
  const wall=(t0:number,t1:number,y0:number,y1:number)=>{
    if(t1-t0<.02||y1-y0<.02)return;if(low){s.face('planks',t0,t1,y0,y1,b.u);return;}
    for(let i=0;i<n;i++){const lo=Math.max(y0,i*b.top/n),hi=Math.min(y1,(i+1)*b.top/n);if(hi-lo<.03)continue;const m=(lo+hi)/2,c=((i*37+(b.v>>>4))%9)/9,k=(t:number)=>.02+(t+2.2)*.21,uv=(e:number,f:number)=>[[k(t0),e],[k(t1),e],[k(t1),f],[k(t0),f]],v=c*.86+.03;
      s.quad('wood',[t0,lo,b.u],[t1,lo,b.u],[t1,m,b.u-bulge],[t0,m,b.u-bulge],uv(v,v+.045));s.quad('wood',[t0,m,b.u-bulge],[t1,m,b.u-bulge],[t1,hi,b.u],[t0,hi,b.u],uv(v+.045,v+.09));}
  };
  if(!hole){wall(a,z,0,b.top);return;}wall(a,hole[0],0,b.top);wall(hole[1],z,0,b.top);wall(hole[0],hole[1],0,hole[2]);wall(hole[0],hole[1],hole[3],b.top);
}
/** Over a door the logs run on, on a lintel that two dowels hold. */
function over(b:Bay,from:number){const {s}=b,u=b.near+.04;logs(b,[-2,2,0,from]);s.box('wood',0,from+.10,u,4,.20,.12,F|T|U);if(!b.low)for(const t of [-1.1,1.1])s.box('dark',t,from+.10,u-.065,.05,.05,.03,F|L|R|T|U);}
function quiet(b:Bay,other:boolean){
  const {s}=b;logs(b);s.box('wood',0,.09,b.near+.05,4,.18,.08,F|T);
  // A rail with pegs; nothing hangs there any more.
  if(other){s.box('wood',0,1.72,b.near+.06,2.7,.10,.05,F|T|U);if(!b.low)for(let i=0;i<5;i++)s.box('steel',-1.08+i*.54,1.70,b.near+.03,.022,.022,.07,F|T);}
}
/** Post and braces of the frame. */
function timber(b:Bay){const {s}=b,u=b.near+.08;logs(b);s.box('wood',0,b.top/2,u,.24,b.top,.16,F|L|R);for(const t of [-1,1])s.bar('wood',[t*.10,b.top-.95,u+.02],[t*.80,b.top-.10,u+.02],.06,4);s.box('wood',0,b.top-.10,u,4,.20,.16,F|U);}
/** 氷花: frost has grown over the panes from outside, and the moon stands behind it. */
function frost(b:Bay){
  const {s,v,low}=b,h:Hole=[-.70,.70,1.02,2.12],u=b.u-.012;logs(b,h);glazed(s,h,u,2,2,'wood',v,'coolLight',.05);surround(s,'wood',h,b.near+.06,.11,.09);
  // Where a hand once wiped, and where the snow has settled.
  if(!low)for(const [t,y,w,k] of [[-.70,1.02,.44,.30],[.02,1.02,.68,.17],[-.70,1.57,.20,.55],[.44,1.57,.26,.55]] as const)s.quad('linen',[t,y,u-.004],[t+w,y,u-.004],[t+w*.55,y+k*.6,u-.004],[t,y+k,u-.004]);s.box('linen',0,1.045,b.near+.05,1.36,.05,.10,F|T);
}
/** 蚕棚: two berths in the wall. Both blankets are folded. */
function bunks(b:Bay){
  const {s,low}=b,h:Hole=[-.94,.94,.26,2.36],u=b.u,d=Math.min(b.deep,.95);logs(b,h);hollow(s,h,u,u+d,'planks');surround(s,'wood',h,b.near+.07,.10,.12);
  for(const y of [.40,1.42]){s.box('planks',0,y,u+d/2,1.88,.05,d,F|T|U);s.box('wood',0,y+.06,u+.01,1.88,.17,.05,F|T);s.box('linen',.04,y+.09,u+d/2+.02,1.74,.13,d-.16,F|T|R);s.bar('linen',[-.76,y+.24,u+.14],[-.76,y+.24,u+d-.10],.11,low?6:8,.11,1);}
  if(!low){for(const t of [.62,.88])s.box('wood',t,1.10,u-.02,.045,1.66,.045,F|L|R);for(let i=0;i<4;i++)s.box('wood',.75,.62+i*.30,u-.02,.24,.035,.03,F|T|U);}
}
/** 薪とストーブ: the stove is cold, and the wood beside it has been dry for years. */
function stove(b:Bay){
  const {s,v,low}=b,h:Hole=[-.94,.94,0,2.20],u=b.u,d=Math.min(b.deep,.94),c=u+.45;logs(b,h);hollow(s,h,u,u+d,'concreteWall');surround(s,'wood',h,b.near+.07,.12,.12,false);
  s.box('steel',-.42,.48,c,.62,.60,.58,SHOWN);s.box('steel',-.42,.80,c,.72,.05,.68,SHOWN);s.box('rust',-.42,.50,c-.30,.34,.30,.03,SHOWN);s.box('black',-.42,.26,c-.295,.30,.07,.012,F);for(const [t,w] of [[-.68,.16],[-.16,.16]] as const)s.box('steel',t,.09,c-.22,.06,.18,.06,F|L|R);s.bar('steel',[-.42,.82,c+.12],[-.42,2.20,c+.12],.075,low?6:9);
  const n=low?3:5;for(let j=0;j<n;j++)for(let i=0;i<3;i++){const r=.095,t=.32+i*.20+(j&1?.09:0);if(j===n-1&&(v>>i)&1)continue;s.bar('wood',[t,.10+j*.17,u+.14],[t,.10+j*.17,u+.72],r,low?5:6,r,1);}
}
/** What climbers leave: a coil of rope, two axes, and the names of their party. */
function gear(b:Bay){
  const {s,v,low}=b,u=b.near+.05;logs(b);s.box('wood',0,2.06,u+.02,2.5,.12,.05,F|T|U);s.disc('linen',-.80,1.58,u-.006,.27,low?8:14,.17);s.disc('planks',-.76,1.55,u-.016,.24,low?8:14,.19);s.box('steel',-.80,2.02,u-.02,.03,.03,.07,SHOWN);
  for(const [t,k] of [[.02,.05],[.34,-.04]] as const){s.bar('wood',[t+k,1.06,u],[t,1.98,u],.018,5);board(s,'steel',[t-.20,1.90,u-.005],[t+.16,1.99,u-.005],.045,.02);}
  s.box('planks',.98,1.55,u+.02,.56,.72,.03,F|T|U|L|R);for(let i=0;i<(low?2:4);i++)s.quad('linen',...([[.75+(v>>i&1)*.03,1.27+i*.155,u],[1.17,1.26+i*.155,u],[1.17,1.37+i*.155,u],[.75+(v>>i&1)*.03,1.38+i*.155,u]] as [P,P,P,P]));
}
/** 登山届: the board with the slips of those who went up. */
function register(b:Bay){
  const {s,v,low}=b,u=b.near+.05,h:Hole=[-.85,.85,1.05,2.02];logs(b);s.face('planks',-.85,.85,1.05,2.02,u+.02);surround(s,'wood',h,u+.01,.08,.07);letters(s,'入',-.58,1.66,u+.008,.30);letters(s,'山',-.58,1.32,u+.008,.30);
  const n=low?3:7;for(let i=0;i<n;i++){const t=-.22+(i%4)*.29,y=1.72-Math.floor(i/4)*.42,k=((v>>i*2)&3)*.012;s.quad('linen',[t-.11+k,y-.17,u+.006],[t+.11+k,y-.17,u+.006],[t+.11,y+.16,u+.006],[t-.11,y+.16,u+.006]);if(!low)s.box('black',t,y+.05,u+.002,.13,.012,.002,F);}
}
export const HUT:Works={style:'hut',post:'wood',quiet,frame:timber,
  over,specials:[{id:'frost',deep:0,make:frost},{id:'bunks',deep:.9,make:bunks},{id:'gear',deep:0,make:gear},{id:'stove',deep:.88,make:stove},{id:'register',deep:0,make:register}]};

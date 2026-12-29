import {F,L,R,SHOWN,T,U,type P} from './shell.ts';
import {dial,drum,glazed,heap,hollow,pane,reach,surround,type Bay,type Hole,type Works} from './bays.ts';

/** Corrugated iron: the waves are there, so that a lamp from the side draws every one of them. */
function sheets(b:Bay,y0:number,y1:number,hole?:Hole){
  const {s}=b,[a,z]=reach(b);
  const piece=(t0:number,t1:number,v0:number,v1:number)=>{
    if(t1-t0<.05||v1-v0<.05)return;if(b.low){s.face('rust',t0,t1,v0,v1,b.u);return;}const n=Math.max(2,Math.round((t1-t0)/.21)&~1);
    s.sheet('rust',n,1,(i,j)=>[t0+(t1-t0)*i/n,j?v1:v0,b.u+(i&1?.030:-.020)]);
  };
  if(!hole){piece(a,z,y0,y1);return;}piece(a,hole[0],y0,y1);piece(hole[1],z,y0,y1);piece(hole[0],hole[1],y0,hole[2]);piece(hole[0],hole[1],hole[3],y1);
}
const DADO=.92;
function dado(b:Bay,hole?:Hole){
  const {s}=b,[a,z]=reach(b),d=b.u-b.near+.04,m=b.near+d/2,cut=hole&&hole[2]<DADO,one=(t0:number,t1:number,f:number)=>s.box('concreteWall',(t0+t1)/2,DADO/2,m,t1-t0,DADO,d,f);
  if(cut){one(a,hole[0],F|T|R);one(hole[1],z,F|T|L);}else one(a,z,F|T);
}
/** Foot, iron, and an angle along the ceiling that hides where the waves end. */
function clad(b:Bay,hole?:Hole){dado(b,hole);sheets(b,DADO,b.top,hole);const [a,z]=reach(b);b.s.box('steel',(a+z)/2,b.top-.07,b.u-.045,z-a,.14,.09,F|U);}
/** Over a door: the iron comes down to a channel that carries it. */
function over(b:Bay,from:number){const {s}=b;sheets(b,from,b.top,[-2,2,0,from]);s.box('steel',0,b.top-.07,b.u-.045,4,.14,.09,F|U);s.box('steel',0,from+.09,b.u-.055,4,.18,.09,F|T|U);if(!b.low)for(let i=0;i<8;i++)s.box('rust',-1.75+i*.5,from+.09,b.u-.104,.035,.035,.014,F|T|U);}
function quiet(b:Bay,other:boolean){clad(b);const [a,z]=reach(b),{s}=b;s.box('steel',(a+z)/2,2.32,b.u-.05,z-a,.12,.07,F|T|U);if(other&&!b.low){s.bar('rust',[-2,1.18,b.near+.06],[2,1.18,b.near+.06],.045,6);for(const t of [-1.2,1.2])s.box('steel',t,1.18,b.near+.09,.05,.16,.10,F|L|R);}}
/** A column of the frame, flanges and web, with the plate that carries the truss. */
function column(b:Bay){
  const {s}=b,h=b.top,u=b.near+.012;clad(b);s.box('steel',0,h/2,u,.26,h,.022,F|L|R);s.box('steel',0,h/2,u+.09,.03,h,.17,L|R);s.box('steel',0,.10,u+.03,.40,.20,.10,F|T|L|R);
  s.box('steel',0,2.32,b.u-.05,4,.12,.07,F|T|U);if(!b.low)for(const t of [-1,1])s.quad('steel',...((t<0?[[-.11,h-.62,u+.02],[-.11,h-.60,u+.02],[-.75,h-.06,u+.10],[-.75,h-.14,u+.10]]:[[.11,h-.62,u+.02],[.75,h-.14,u+.10],[.75,h-.06,u+.10],[.11,h-.60,u+.02]]) as [P,P,P,P]));
}
/** The long window of the sorting floor, blind with dust. */
function windows(b:Bay){const h:Hole=[-1.35,1.35,1.36,2.52];clad(b,h);surround(b.s,'steel',h,b.u-.04,.07,.08);glazed(b.s,h,b.u-.002,b.low?4:6,b.low?2:3,'steel',b.v);}
/** 鉱石ホッパー: an iron funnel that came down through the wall. */
function hopper(b:Bay){
  const {s,v,low}=b,h:Hole=[-.92,.92,0,2.62],u=b.u,d=Math.min(b.deep,.95);clad(b,h);hollow(s,h,u,u+d,'concreteWall','black');
  const top:P[]=[[-.86,2.62,u+.02],[.86,2.62,u+.02],[.86,2.62,u+d-.02],[-.86,2.62,u+d-.02]],foot:P[]=[[-.20,1.22,u+.22],[.20,1.22,u+.22],[.20,1.22,u+.60],[-.20,1.22,u+.60]];
  for(const [i,j] of [[0,1],[1,2],[3,0]] as const)s.quad('rust',foot[i],foot[j],top[j],top[i]);s.box('steel',0,1.12,u+.41,.46,.22,.44,F|L|R|U);s.box('rust',.30,1.10,u+.20,.50,.05,.05,F|T|U);
  if(!low)for(const t of [-.36,.36])s.box('steel',t*1.15,1.95,u+.10,.05,1.2,.04,F|L|R);for(const t of [-.84,.84])s.box('steel',t,1.31,u+.10,.09,2.62,.09,F|L|R);
  heap(s,0,0,u+.42,1.45,.66,.84,v);
}
/** 選鉱ベルト: the belt comes out of the dark, and there is still ore on it. */
function belt(b:Bay){
  const {s,v,low}=b,h:Hole=[-.92,.92,.55,2.30],u=b.u,d=Math.min(b.deep,.95),at=(q:number)=>.92+q*.55;clad(b,h);hollow(s,h,u,u+d,'concreteWall','black');
  s.quad('black',[-.46,at(0),u-.04],[.46,at(0),u-.04],[.46,at(d),u+d],[-.46,at(d),u+d]);for(const t of [-1,1])s.quad('steel',...((t<0?[[-.52,at(0)-.10,u-.06],[-.46,at(0)-.10,u-.06],[-.46,at(0)+.12,u-.06],[-.52,at(0)+.12,u-.06]]:[[.46,at(0)-.10,u-.06],[.52,at(0)-.10,u-.06],[.52,at(0)+.12,u-.06],[.46,at(0)+.12,u-.06]]) as [P,P,P,P]));
  for(const t of [-1,1])s.quad('steel',...((t>0?[[.46,at(0)-.10,u+0],[.46,at(d)-.10,u+d],[.46,at(d)+.12,u+d],[.46,at(0)+.12,u]]:[[-.46,at(d)-.10,u+d],[-.46,at(0)-.10,u],[-.46,at(0)+.12,u],[-.46,at(d)+.12,u+d]]) as [P,P,P,P]));
  s.bar('steel',[-.46,at(0)-.09,u+.02],[.46,at(0)-.09,u+.02],.085,low?6:9);heap(s,(v&3)*.05-.08,at(.42),u+.42,.62,.22,.60,v);
  for(let i=0;i<5;i++)s.face('linen',-.86+i*.35,-.86+i*.35+.30,1.62+((v>>i)&1)*.05,2.30,u+d-.12);
}
/** 配電盤: knife switches. All are open but one. */
function switches(b:Bay){
  const {s,v,low}=b,u=b.near+.05;clad(b);s.box('steel',0,1.52,u+.03,1.84,1.22,.07,SHOWN);dial(s,-.55,1.86,u-.008,.13,2.6);dial(s,.55,1.86,u-.008,.13,3.7);s.box('linen',0,1.87,u-.006,.42,.14,.008,F);
  const n=low?4:6;for(let i=0;i<n;i++){const t=-.68+i*1.36/(n-1),on=i===v%n;s.box('linen',t,1.44,u-.008,.12,.05,.018,F|T|U);s.box('linen',t,1.14,u-.008,.12,.05,.018,F|T|U);if(on)s.box('gold',t,1.29,u-.020,.035,.34,.02,F|L|R);else s.quad('gold',[t-.018,1.14,u-.02],[t+.018,1.14,u-.02],[t+.10,1.42,u-.045],[t+.064,1.42,u-.045]);}
  for(const t of [-.7,-.5,.6])s.bar('steel',[t,2.13,u+.03],[t,b.top,u+.03],.028,5);
}
/** Drums that were never collected. */
function drums(b:Bay){const {s,v}=b,h:Hole=[-.94,.94,0,2.05],u=b.u,d=Math.min(b.deep,.92);clad(b,h);hollow(s,h,u,u+d,'concreteWall');surround(s,'steel',h,u-.02,.09,.08,false);drum(s,-.55,u+.40,.29,.88);drum(s,.12,u+.50,.29,.88,v&1?'steel':'rust');if(v&2)drum(s,.66,u+.34,.25,.70,'steel');drum(s,-.20,u+.48,.27,.80,'steel',.88);}
export const ORE:Works={style:'ore',post:'steel',quiet,frame:column,
  over,specials:[{id:'hopper',deep:.9,make:hopper},{id:'windows',deep:0,make:windows},{id:'belt',deep:.9,make:belt},{id:'switches',deep:0,make:switches},{id:'drums',deep:.85,make:drums}]};

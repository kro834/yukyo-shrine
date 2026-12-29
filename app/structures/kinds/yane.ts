import {CylinderGeometry} from 'three';
import {ALL,NX,NY,PX,PY} from '../../static-batch.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {planLift,shapeAt,sounding} from '../lift.ts';
import {box,DIR,openMouths,plan,ramp,winder} from '../plan.ts';
import {around,plinth,stoneOf} from './sazae-wall.ts';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {Dir,Kind,Placed,Plan,Shape,Skin} from '../types.ts';

/** Height of the eaves one steps out on, slope of the tiles, and half the width of roof and turret. */
const EAVE=3.6,PITCH=.375,ROOF=6,TURRET=2,CROWN=EAVE+PITCH*(ROOF-TURRET);
/** Half the width of the hall that stands under it. */
const HALL=4.7;
const hip:Shape={k:'hip',eave:EAVE,pitch:PITCH,half:ROOF,cx:0,cz:0};
const eaves=[[-6,4.1,6,6],[-6,-6,6,-4.1],[-6,-4.1,-4.1,4.1],[4.1,-4.1,6,4.1]] as const;
/** `a`: side of the western foot, `b`: of the eastern one. A stair that turns winds round a newel. */
const roof=(a:Dir,b:Dir):Plan=>plan({rows:['  ooooo','  o#o  ','ooooo  '],mouths:[[0,2,a],[6,0,b]],need:2,stub:2,gain:8,
  outer:(i,j,to)=>i+DIR[to][0]===3&&j+DIR[to][1]===1?'wall':'rail',
  lifts:{...Object.fromEntries(['2,2','3,2','4,2','2,1','4,1','2,0','3,0','4,0'].map(k=>[k,hip])),
    '0,2':a===2?ramp(0,0,1.4):winder(a,0,0,1.4),'1,2':ramp(0,1.4,EAVE),'5,0':ramp(0,EAVE,1.4),'6,0':b===0?ramp(0,1.4,0):winder(2,b,1.4,0)},
  boxes:[...(a&1?[box(-10,a===1?6:2,1.2,1.2)]:[]),...(b&1?[box(10,b===1?-2:-6,1.2,1.2)]:[])],
  zones:[{kind:'loud',value:1,rects:[[-6,-6,6,6]]},{kind:'lookout',value:3,rects:eaves}]});
/** One tile on each side that has come off its nail; both feet of the house lie on the way past two of them. */
const LOOSE=[[-3.1,4.9],[4.7,2.3],[2.9,-5.1],[-4.9,-2.6]] as const;

/** What the same roof is made of in each house. `vault`: no sky over it but a second roof, and boards instead of tiles. */
type Look={skin:MaterialKey;edge:MaterialKey;rib:MaterialKey|null;timber:MaterialKey;post:MaterialKey;wall:MaterialKey;glow:MaterialKey;rail:MaterialKey;tread:MaterialKey;turret:MaterialKey;light:string;
  head:'drum'|'tent'|'cabin'|'box'|'shaft';vault?:MaterialKey};
const TILED:Look={skin:'stone',edge:'dark',rib:'tile',timber:'wood',post:'wood',wall:'plaster',glow:'washiLit',rail:'red',tread:'planks',turret:'plaster',light:'#ffb066',head:'drum'};
const LOOKS:Partial<Record<Skin['stage'],Look>>={
  outer:{...TILED,skin:'roofMetal',rib:'dark',wall:'wood',rail:'wood',turret:'wood',light:'#ffc184'},
  abyss:{...TILED,skin:'planks',rib:null,wall:'stone',rail:'steel',turret:'dark',light:'#8fd0c4',head:'shaft',vault:'rock'},
  orchestra:{...TILED,skin:'planks',rib:null,wall:'dark',glow:'light',rail:'gold',turret:'dark',light:'#ffc890',head:'shaft',vault:'roofMetal'},
  ultrareal:{...TILED,skin:'planks',rib:null,wall:'hotelOak',glow:'light',rail:'hotelBrass',turret:'hotelOak',light:'#ffd2a0',head:'shaft',vault:'roofMetal'},
  circus:{...TILED,skin:'circusRed',rib:'circusIvory',edge:'circusPaint',timber:'circusIvoryPaint',post:'circusPaint',wall:'circusIvory',glow:'circusGlow',rail:'circusIvoryPaint',turret:'circusIvory',head:'tent'},
  mountain:{...TILED,skin:'roofMetal',rib:'rust',edge:'steel',timber:'steel',post:'rust',wall:'rust',glow:'light',rail:'steel',turret:'rust',light:'#ffc890',head:'cabin'},
  parallel:{...TILED,skin:'concrete',rib:null,edge:'steel',timber:'concrete',post:'concrete',wall:'parallelPaint',glow:'parallelWindow',rail:'parallelPaint',tread:'concrete',turret:'parallelPaint',light:'#dfe9e6',head:'box'}};

type Work={b:Bench;kit:Kit;p:Placed;look:Look;fine:boolean;random:()=>number;H:(u:number,w:number)=>number};
/** Runs a member once along each of the four sides: `f(along, out, y)` is the point `out` metres from the middle. */
const sides=(visit:(f:(along:number,out:number,y:number)=>P3,side:number,normal:readonly [number,number])=>void)=>([[0,1],[1,0],[0,-1],[-1,0]] as const).forEach(([nx,nz],k)=>visit((s,o,y)=>[nx*o+nz*s,y,nz*o-nx*s],k,[nx,nz]));

/** 基壇: under hall and stairs lies one bed of dressed stone, down into the water or the moss of its garden. From below the
 * eaves, and through the gaps of the stair, one looks at wet stone in the light of the paper and not into nothing. */
const BED=-.2;
function bed({b,kit,p,fine}:Work){
  plinth(kit,b,p,around(kit,p),fine,BED,.22);
  const sheet=(x0:number,x1:number,z0:number,z1:number)=>b.quad(stoneOf(kit),[x0,BED,z1],[x1,BED,z1],[x1,BED,z0],[x0,BED,z0]);
  for(const x of [-6,0])for(const z of [-6,0])sheet(x,x+6,z,z+6);sheet(-14,-6,2,6);sheet(6,14,-6,-2);
}
/** The hall nobody enters: posts, a boarded foot, and paper with a lamp burning behind it. */
function hall({b,look,fine}:Work){
  const top=EAVE+.32,bays=fine?4:2,step=2*HALL/bays;
  sides(f=>{
    const face=(s0:number,s1:number,y0:number,y1:number,out:number,key:MaterialKey)=>b.quad(key,f(s0,out,y0),f(s1,out,y0),f(s1,out,y1),f(s0,out,y1));
    face(-HALL,HALL,-.25,1.02,HALL-.03,look.wall==='plaster'?'dark':look.wall);face(-HALL,HALL,1.02,2.42,HALL-.10,look.glow);face(-HALL,HALL,2.42,top,HALL-.03,look.wall);
    for(const [y,h,w] of fine?[[.05,.24,.30],[1.02,.13,.17],[2.42,.18,.20],[3.05,.12,.12]]:[[1.02,.13,.17],[2.42,.18,.20]])b.beam(f(-HALL,HALL,y),f(HALL,HALL,y),w,h,look.post,false);
    for(let i=0;i<=bays;i++)if(i<bays){const p=f(-HALL+i*step,HALL,0);b.box(p[0],(top-.25)/2,p[2],.26,top+.25,.26,look.post,ALL&~PY&~NY);}
    // Bars in front of the paper: from the lane their shadows are the only sign that something burns in there.
    if(fine)for(let i=0;i<bays;i++)b.lattice(f(-HALL+i*step+.13,HALL-.04,1.08),f(-HALL+(i+1)*step-.13,HALL-.04,1.08),1.26,.29,.05,look.post,true);
    else for(let i=0;i<bays;i++)b.lattice(f(-HALL+i*step,HALL-.04,1.08),f(-HALL+(i+1)*step,HALL-.04,1.08),1.26,1.57,.08,look.post,true);
  });
}
/** The floor of this place. Two pitches of rolls: the closer one along the edge, where the cover tiles end in a disc. */
function* tiles({b,look,fine,random}:Work):Generator<void>{
  b.roof({e:ROOF,ye:EAVE,i:TURRET-.02,yi:CROWN+.01,wall:HALL,lift:0,sag:0,courses:look.rib?6:4,across:look.vault||!look.rib?2:4,pitch:fine?1:2.3,skin:look.skin,timber:look.timber,edge:look.edge,laps:!!look.rib,ceiling:false});
  if(!look.rib)return;
  b.done();yield;
  const roll=(f:(s:number,o:number,y:number)=>P3,s:number,inner:number,r:number,key:MaterialKey)=>{
    const lie=(o:number)=>EAVE+PITCH*(ROOF-o)+.02,o0=ROOF+.03,L=(o:number,k:number,h:number)=>f(s+k*r,o,lie(o)+h);
    b.quad(key,L(o0,-1,0),L(o0,-.3,r*.95),L(inner,-.3,r*.95),L(inner,-1,0),[f(s,o0,0),f(s,inner,0)]);b.quad(key,L(o0,.3,r*.95),L(o0,1,0),L(inner,1,0),L(inner,.3,r*.95),[f(s,o0,0),f(s,inner,0)]);b.quad(key,L(o0,-.3,r*.95),L(o0,.3,r*.95),L(inner,.3,r*.95),L(inner,-.3,r*.95),[f(s,o0,0),f(s,inner,0)]);
    b.quad(look.edge,f(s-r,o0,lie(o0)-.05),f(s+r,o0,lie(o0)-.05),f(s+r*.7,o0,lie(o0)+r),f(s-r*.7,o0,lie(o0)+r));
  };
  const step=fine?.6:1.5,n=Math.floor((ROOF-.2)/step);
  sides(f=>{for(let k=-n;k<=n;k++){const s=k*step,inner=Math.max(TURRET,Math.abs(s)+.12);if(ROOF-inner>.2)roll(f,s,inner,fine?.085:.11,look.rib!);}});
  if(fine)for(const [u,w] of LOOSE){
    // Lies crooked and a finger too high: whoever looks where he steps goes round it.
    const y=EAVE+PITCH*Math.min(ROOF-Math.abs(u),ROOF-Math.abs(w))+.10,a=.5+random()*.5,c=Math.cos(a)*.26,s=Math.sin(a)*.26,P=(i:number,k:number):P3=>{const x=u+i*c-k*s,z=w+i*s+k*c;return [x,y+PITCH*(Math.abs(w)>Math.abs(u)?Math.abs(w)-Math.abs(z):Math.abs(u)-Math.abs(x))+i*.02,z];},q=[P(-1,1),P(1,1),P(1,-1),P(-1,-1)];
    b.quad(look.skin,q[0],q[1],q[2],q[3]);for(let i=0;i<4;i++){const m=q[i],o=q[(i+1)%4];b.quad(look.edge,[m[0],m[1]-.09,m[2]],[o[0],o[1]-.09,o[2]],o,m);}
  }
}
/** Rail along one closed edge of a cell, following the floor. */
function guard({b,look,fine,p,H}:Work,i:number,j:number,to:Dir){
  const [dx,dz]=DIR[to],cx=(i-3)*4,cz=(j-1)*4,s=shapeAt(p.plan,i,j)!,level=s.k==='hip'||s.k==='flat',n=s.k==='winder'?(fine?4:2):1;
  // At a corner of the roof the floor falls away to the side: the rail keeps its level, the posts take up the difference.
  const at=(along:number):P3=>{const x=cx+dx*1.86-dz*along,z=cz+dz*1.86+dx*along;return [x,level?EAVE+.05:H(x,z),z];};
  const up=(q:P3,h:number):P3=>[q[0],q[1]+h,q[2]];
  let a=at(-2);
  for(let k=1;k<=n;k++){
    const c=at(-2+4*k/n);
    b.beam(up(a,.92),up(c,.92),.10,.09,look.rail,false);if(fine)b.beam(up(a,.52),up(c,.52),.05,.07,look.rail,false);b.beam(up(a,.12),up(c,.12),.10,.12,look.rail,false);
    a=c;
  }
  const posts=fine?4:2;for(let k=0;k<posts;k++){const q=at(-2+4*k/posts+.02);b.box(q[0],q[1]+.46,q[2],.09,.98,.09,look.rail,ALL&~NY);}
}
/** The two stairs: treads that follow the walked slope, closed with boards down to the stones. */
function stairs(work:Work){
  const {b,look,fine,p,H}=work,open=openMouths(p);
  for(const [i,j] of [[0,2],[1,2],[5,0],[6,0]] as const){
    const s=shapeAt(p.plan,i,j)!,cx=(i-3)*4,cz=(j-1)*4;
    if(s.k==='ramp'){
      const n=Math.max(4,Math.round(Math.abs(s.h1-s.h0)/(fine?.2:.25))),up=s.h1>s.h0?1:-1;
      for(let k=0;k<n;k++){
        // Each tread half above and half below the slope the eyes glide on.
        const u0=cx-2+4*k/n,u1=u0+4/n,y=s.h0+(s.h1-s.h0)*(k+.5)/n,below=y-Math.abs(s.h1-s.h0)/n;
        b.quad(look.tread,[u0,y,cz+1.84],[u1,y,cz+1.84],[u1,y,cz-1.84],[u0,y,cz-1.84],[[u0,y,cz+1.84],[u0,y,cz-1.84]]);
        const x=up>0?u0:u1,z=1.84*up;b.quad(look.edge,[x,below,cz-z],[x,below,cz+z],[x,y,cz+z],[x,y,cz-z]);
      }
    }else if(s.k==='winder'){
      const [ax,az]=DIR[s.from],[bx,bz]=DIR[s.to],hx=cx+2*(ax+bx),hz=cz+2*(az+bz),n=fine?8:6,turn=ax*bz-az*bx,rise=(s.h1-s.h0)/n;
      // Radial edge number k, from the entry (against `to`) round to the exit (against `from`), out to the square.
      const rim=(k:number,y:number,r=1):P3=>{const t=Math.PI/2*k/n,c=Math.cos(t),v=Math.sin(t),l=r*3.84/Math.max(c,v);return [hx-(bx*c+ax*v)*l,y,hz-(bz*c+az*v)*l];};
      for(let k=0;k<n;k++){
        const y=s.h0+rise*(k+.5),q=[rim(k,y,.14),rim(k,y),rim(k+1,y),rim(k+1,y,.14)],e=rise>0?k:k+1,lo=y-Math.abs(rise);
        if(turn>0)b.quad(look.tread,q[0],q[1],q[2],q[3]);else b.quad(look.tread,q[3],q[2],q[1],q[0]);
        const r=[rim(e,lo,.14),rim(e,lo),rim(e,y),rim(e,y,.14)];if(turn<0===rise>0)b.quad(look.edge,r[1],r[0],r[3],r[2]);else b.quad(look.edge,r[0],r[1],r[2],r[3]);
      }
      // The newel is what keeps a foot off the steep inner end.
      const nx=hx-(ax+bx)*.3,nz=hz-(az+bz)*.3,top=Math.max(s.h0,s.h1)+1.35;b.box(nx,top/2-.15,nz,.56,top+.3,.56,look.post,ALL&~PY&~NY);b.box(nx,top+.06,nz,.72,.12,.72,look.edge);
      b.lathe(fine?[[.20,.12],[.13,.22],[.24,.42],[.20,.56],[0,.80]]:[[.18,.12],[.24,.44],[0,.80]],top,look.rail==='red'?'gold':look.rail,fine?8:4,nx,nz);
    }
    b.done();
    for(const to of [0,1,2,3] as const){
      const [dx,dz]=DIR[to];if(shapeAt(p.plan,i+dx,j+dz)||open.some(m=>m[0]===i&&m[1]===j&&m[2]===to))continue;
      guard(work,i,j,to);
      const n=s.k==='winder'&&fine?4:s.k==='winder'?2:1,q=(k:number):P3=>{const v=-2+4*k/n,x=cx+dx*1.9-dz*v,z=cz+dz*1.9+dx*v;return [x,-.3,z];},h=(e:P3)=>H(cx+(e[0]-cx)*.97,cz+(e[2]-cz)*.97)+.3;
      for(let k=0;k<n;k++){const u=q(k),v=q(k+1);b.panel(u,v,h(u),h(v),.10,look.wall==='plaster'?'wood':look.wall,false);}
    }
  }
}
/** Lamps at both feet, on the corner of the stair that is never a mouth. */
function feet({b,look,fine}:Work){
  for(const s of [-1,1]){
    const x=s*13.78,z=-s*5.78,y=1.86;b.box(x,y/2-.3,z,.13,y,.13,look.post,ALL&~NY);b.box(x,y-.30,z,.40,.05,.40,look.edge);b.box(x,y,z,.26,.44,.26,look.glow==='washiLit'?'light':look.glow,ALL&~PY&~NY);
    const e=.33,h=y+.24,t:P3=[x,h+.24,z],c:P3[]=[[x-e,h,z+e],[x+e,h,z+e],[x+e,h,z-e],[x-e,h,z-e]];for(let i=0;i<4;i++)b.quad(look.edge,c[i],c[(i+1)%4],t,t);if(fine)b.quad(look.edge,c[3],c[2],c[1],c[0]);
    b.fixture(x,y,z,look.light,4);
  }
}
/** 太鼓楼: four posts, a lattice, and the drum as a black disc before the light. */
function turret(work:Work){
  const {b,kit,look,fine}=work,foot=CROWN-.12,sill=5.75,{head}=look,top=head==='shaft'?8.9:head==='box'?8.2:8.5;
  sides((f,k)=>{
    const face=(s0:number,s1:number,y0:number,y1:number,out:number,key:MaterialKey)=>b.quad(key,f(s0,out,y0),f(s1,out,y0),f(s1,out,y1),f(s0,out,y1)),w=TURRET-.12;
    face(-w,w,foot,sill,w-.02,look.post);face(-w,w,sill,top-.55,w-.10,look.turret);face(-w,w,top-.55,top+(head==='box'||head==='shaft'?0:.42),w-.02,look.turret==='plaster'?'dark':look.turret);
    // Paper is lost in the fog at thirty metres; a lamp behind it is not.
    face(-1.02,1.02,sill+.12,top-.75,w-.07,look.glow==='washiLit'?'light':look.glow);
    for(const [y,h] of [[sill,.14],[top-.55,.18]])b.beam(f(-w,w,y),f(w,w,y),.16,h,look.post,false);
    const p=f(-w,w,0);b.box(p[0],(foot+top)/2+.1,p[2],.24,top-foot+.2,.24,look.post,ALL&~PY&~NY);
    if(fine)for(const s of [-1.05,1.05]){const q=f(s,w-.02,0);b.box(q[0],(sill+top-.55)/2,q[2],.13,top-.55-sill,.13,look.post,ALL&~PY&~NY);}
    if(head==='drum'||head==='shaft'){
      const r=.62,y=(sill+top-.63)/2,m=fine?12:8,point=(i:number,q:number,out:number)=>f(Math.cos(i/m*2*Math.PI)*q,out,y+Math.sin(i/m*2*Math.PI)*q),middle=f(0,w-.03,y);
      if(head==='drum'||k&1)for(let i=0;i<m;i+=2)b.quad('black',middle,point(i,r,w-.03),point(i+1,r,w-.03),point(i+2,r,w-.03));
    }
    if(fine&&head!=='box')b.lattice(f(-.98,w+.01,sill+.12),f(.98,w+.01,sill+.12),top-.85-sill,.28,.045,look.post,true);
  });
  // The tiles one walks on climb from 3.6 m to 5.1 m, through the line where one storey of the lamp map ends and the next begins. A lamp
  // that belonged to the upper one lit a ring round the turret, cut off as with a ruler: counted to the ground, it shines up and down.
  const [lx,,lz]=b.at([0,0,0]);kit.fixture(lx,7.4,lz,look.light,0,0,look.vault?15:6);b.done();
  // The four walls under the turret shut its light into a single cell. Only the glow of
  // the high windows reaches across the boards. Let it die at the eaves, before the stairs.
  if(kit.stage==='orchestra'||kit.stage==='abyss')kit.pool(lx,7.4,lz,ROOF,look.light,15,0,'square');
  if(head==='shaft')return;
  if(head==='box'){
    // A machine room, and what grows on every flat roof of such a town.
    b.box(0,top+.08,0,4.3,.16,4.3,'concrete');b.geometry(tank(),'steel');
    for(const [x,z,h] of [[1.3,1.2,2.0],[-1.4,.9,1.7]] as const){b.box(x,top+.16+h/2,z,.05,h,.05,'steel',ALL&~NY);for(let i=0;i<(fine?6:3);i++)b.box(x,top+h*.55+i*(h*.45/(fine?6:3)),z,1.1-i*.13,.03,.03,'steel',ALL&~PX&~NX);}
    for(const s of [-1,1])b.beam([s*1.6,top+.95,-1.6],[s*1.6,top+.95,1.6],.03,.03,'steel',false);
    return;
  }
  const tent=head==='tent',cabin=head==='cabin';
  b.roof({e:tent?2.7:3.05,ye:top+.08,i:.12,yi:tent?10.0:cabin?9.3:9.7,wall:TURRET-.1,lift:tent||cabin?0:.26,sag:tent?.10:cabin?0:.12,courses:cabin?2:4,across:tent||cabin?2:4,pitch:tent?.9:fine?.5:1.9,skin:tent?'circusRed':look.skin,timber:look.timber,edge:look.edge,laps:false});
  if(head==='drum'){b.hoju(9.65,.5);for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]] as const)if(fine)b.futaku(x*2.96,top+.22,z*2.96);}
  else if(tent){b.box(0,10.15,0,.05,.7,.05,'circusBrass',ALL&~NY);b.quad('circusIvory',[0,10.22,0],[.62,10.35,.04],[.62,10.35,.04],[0,10.48,0]);b.quad('circusIvory',[.62,10.35,.04],[0,10.22,0],[0,10.48,0],[.62,10.35,.04]);
    // Masts at the corners of the tent, guyed to its crown.
    for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]] as const){b.box(x*5.86,5.3,z*5.86,.14,3.4,.14,'circusIvoryPaint',ALL&~NY);b.beam([x*5.86,6.95,z*5.86],[x*2.6,top+.1,z*2.6],.03,.03,'rope',false);b.box(x*5.86,7.05,z*5.86,.26,.14,.26,'circusBrass');}}
  else{b.box(0,9.75,0,.12,1.1,.12,'steel',ALL&~NY);for(const s of [-1,1])b.beam([s*1.5,9.0,0],[0,10.2,0],.08,.08,'steel',false);}
}
const tank=()=>{const g=new CylinderGeometry(.75,.75,1.1,12,1,false);g.translate(-.5,9.05,-.8);return g;};
/** 小屋裏: a second roof over the whole of it on six trusses. One looks up from the boards into the dark of it. */
function* vault({b,look,fine,H}:Work):Generator<void>{
  const skin=look.vault!,under:MaterialKey=skin==='rock'?'rock':'dark',eave=6.05,ridge=9.6,e=6.5,inner=.4,at=(o:number)=>eave+(ridge-eave)*(e-o)/(e-inner);
  // Rock takes its picture from world coordinates on both faces. The boarded underside needs its grain on each panel.
  const n=fine&&skin!=='rock'?4:2;
  sides((f,k)=>{
    const row=(r:number)=>{
      const o=e+(inner-e)*r/n,y=at(o),top:P3[]=[],low:P3[]=[];
      for(let c=0;c<=n;c++){const s=(-1+2*c/n)*o;top.push(f(s,o,y));low.push(f(s,o,y-.12));}
      return {top,low};
    };
    let prev=row(0);
    for(let r=1;r<=n;r++){
      const next=row(r);
      for(let c=0;c<n;c++){
        b.quad(skin,prev.top[c],prev.top[c+1],next.top[c+1],next.top[c]);
        b.quad(under,next.low[c],next.low[c+1],prev.low[c+1],prev.low[c]);
      }
      prev=next;
    }
    b.quad(look.edge,f(-e,e,eave-.14),f(e,e,eave-.14),f(e,e,eave+.04),f(-e,e,eave+.04));
    // Principal rafters and hips, a purlin half way, a tie between the outer posts.
    b.beam(f(e-.3,e-.3,at(e-.3)-.26),f(1.6,1.6,at(1.6)-.26),.18,.24,look.timber);for(const s of fine?[-3,0,3]:[0])b.beam(f(s,e-.3,at(e-.3)-.25),f(s,Math.max(TURRET,Math.abs(s)),at(Math.max(TURRET,Math.abs(s)))-.25),.13,.2,look.timber,false);
    b.beam(f(-4.1,4.1,at(4.1)-.36),f(4.1,4.1,at(4.1)-.36),.13,.16,look.timber,false);b.beam(f(-5.86,5.86,eave-.02),f(5.86,5.86,eave-.02),.18,.22,look.timber,false);
    for(const s of [-5.86,-1.95,1.95]){const q=f(s,5.86,0),y0=H(q[0]*.999,q[2]*.999)-.2;b.box(q[0],(y0+eave)/2,q[2],.18,eave-y0,.18,look.timber,ALL&~PY&~NY);if(fine&&Math.abs(s)<3)for(const t of [-1,1])b.beam(f(s,5.86,eave-.95),f(s+t*.85,5.86,eave-.12),.09,.12,look.timber,false);}
    if(!k)b.box(0,ridge+.05,0,2*inner+.1,.2,2*inner+.1,look.edge,ALL&~NY);
  });
  b.done();yield;
}

function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const lift=planLift(p.plan),fine=skin.fine&&!kit.mobile,b=bench(kit,p.centre.x,p.centre.z,p.turn),look=LOOKS[skin.stage]??TILED;
  const work:Work={b,kit,p,look,fine,random:skin.random,H:(u,w)=>lift(u,w)??0};
  bed(work);hall(work);b.done();yield;yield* tiles(work);b.done();yield;
  stairs(work);b.done();yield;
  for(const c of p.cells)if(c.floor&&shapeAt(p.plan,c.i,c.j)===hip)for(const to of [0,1,2,3] as const){const [i,j]=[c.i+DIR[to][0],c.j+DIR[to][1]];if(!shapeAt(p.plan,i,j)&&!(i===3&&j===1))guard(work,c.i,c.j,to);}
  feet(work);b.done();yield;turret(work);b.done();yield;
  if(look.vault)yield* vault(work);
}
const MARK=['.....##.....','.....##.....','....####....','...######...','.....##.....','...######...','..########..','.##########.','############','..#......#..','..#.#..#.#..','..#......#..'];
const kind:Kind={id:'yane',name:()=>'大屋根',plans:[roof(2,0),roof(1,3),roof(2,3)],max:1,top:10.5,underDeck:false,tris:{high:6000,phone:2500,crown:2000},mark:()=>MARK,build,
  rule:(p,ctx)=>sounding(p,ctx,'tile',.95,LOOSE)};
export default kind;

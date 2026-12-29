import type {Bench,P3} from '../structures/joinery.ts';
import {ALL,NY,PY} from '../static-batch.ts';

/** Heights of the shell over the seats: where the galleries round it end, the two tiers, and the lid. */
const FOOT=4.12,TIERS=[[4.5,7.0],[7.0,9.5]] as const,LID=10.12;
/** Half the breadth of the hall. Its walls stand on the line where the galleries end, over the heads of everybody. */
const EDGE=10,BOXES=7,CORNER=.7;
/** One wall as one sees it from the seats: `a` metres to the right, `y` up, `d` away from the hall. */
type Wall={at:(a:number,y:number,d:number)=>P3;half:number};
const walls=(rows:number):Record<'north'|'south'|'east'|'west',Wall>=>({
  north:{at:(a,y,d)=>[a,y,-rows*2-d],half:EDGE},south:{at:(a,y,d)=>[-a,y,rows*2+d],half:EDGE},
  east:{at:(a,y,d)=>[EDGE+d,y,a],half:rows*2},west:{at:(a,y,d)=>[-EDGE-d,y,-a],half:rows*2},
});
/** An upright strip between two places of a wall, seen from the seats. */
type Key=Parameters<Bench['quad']>[0];
const strip=(b:Bench,{at}:Wall,key:Key,a0:number,a1:number,y0:number,d0:number,y1=y0,d1=d0)=>b.quad(key,at(a0,y0,d0),at(a1,y0,d0),at(a1,y1,d1),at(a0,y1,d1));
/** The boxes with a light on behind them, by wall and tier: forty years ago somebody forgot to put them out. */
const TAKEN:Record<string,readonly number[]>={north0:[1],north1:[5],east0:[4],east1:[1],west0:[2,5],west1:[]};

/** Breast of a tier: it swells towards the hall and runs through from corner to corner, with a gilt line and a cushion of velvet on it. */
function breast(b:Bench,w:Wall,lo:number,a0:number,a1:number,fine:boolean){
  const rail=lo+.92,line=fine?[[lo,0],[lo+.14,-.05],[lo+.50,-.20],[rail-.10,-.12],[rail,-.12]] as const:[[lo,0],[lo+.45,-.16],[rail,-.12]] as const;
  for(let i=1;i<line.length;i++)strip(b,w,'linen',a0,a1,line[i-1][0],line[i-1][1],line[i][0],line[i][1]);
  b.quad('circusRed',w.at(a0,rail,-.14),w.at(a1,rail,-.14),w.at(a1,rail+.06,.0),w.at(a0,rail+.06,.0));b.quad('circusRed',w.at(a0,rail+.06,0),w.at(a1,rail+.06,0),w.at(a1,rail,.16),w.at(a0,rail,.16));
  strip(b,w,'gold',a0,a1,rail-.13,-.135,rail-.09,-.135);if(fine){strip(b,w,'gold',a0,a1,lo+.12,-.055,lo+.155,-.07);
    // A garland on every breast: two bows of gilt plaster.
    const n=6,m=(a0+a1)/2,l=(a1-a0)*.40;for(let i=0;i<n;i++){const q0=i/n*2-1,q1=(i+1)/n*2-1,y=(q:number)=>lo+.66-.20*(1-(2*Math.abs(q)-1)**2);b.quad('gold',w.at(m+q0*l,y(q0)-.03,-.205),w.at(m+q1*l,y(q1)-.03,-.205),w.at(m+q1*l,y(q1)+.03,-.195),w.at(m+q0*l,y(q0)+.03,-.195));}}
}
/** The arch over an opening, with the wall above it. A phone gets two straight pieces, never one. */
function head(b:Bench,w:Wall,a0:number,a1:number,spring:number,crown:number,hi:number,fine:boolean){
  const n=fine?6:2,a=(q:number)=>a0+(a1-a0)*q,y=(q:number)=>spring+(crown-spring)*Math.sin(Math.PI*q)**.7;
  for(let k=0;k<n;k++){const p=k/n,q=(k+1)/n;b.quad('concrete',w.at(a(p),y(p),0),w.at(a(q),y(q),0),w.at(a(q),hi,0),w.at(a(p),hi,0));b.quad('gold',w.at(a(p),y(p)-.03,-.02),w.at(a(q),y(q)-.03,-.02),w.at(a(q),y(q)+.045,-.02),w.at(a(p),y(p)+.045,-.02));}
}
function box(b:Bench,w:Wall,lo:number,hi:number,a0:number,a1:number,lit:boolean,fine:boolean){
  const rail=lo+.92,deep=1.15,s=.10,l=a0+s,r=a1-s,m=(a0+a1)/2;breast(b,w,lo,a0,a1,fine);
  strip(b,w,lit?'washiLit':'black',l,r,rail-.3,deep,hi,deep);
  b.quad('dark',w.at(l,rail-.3,0),w.at(l,rail-.3,deep),w.at(l,hi,deep),w.at(l,hi,0));b.quad('dark',w.at(r,rail-.3,deep),w.at(r,rail-.3,0),w.at(r,hi,0),w.at(r,hi,deep));b.quad('dark',w.at(l,hi-.12,deep),w.at(r,hi-.12,deep),w.at(r,hi-.12,.02),w.at(l,hi-.12,.02));
  for(const [p,q] of [[a0,l],[r,a1]])strip(b,w,'concrete',p,q,rail,0,hi,0);
  head(b,w,l,r,hi-.78,hi-.22,hi,fine);
  // Two curtains, tied back at the height of a shoulder.
  for(const e of [-1,1]){const x=e<0?l:r,t=x-e*.62,u=x-e*.20,y=rail+.52,d=.16;const face=(p:number,q:number,h0:number,v:number,z:number,h1:number)=>e<0?b.quad('circusRed',w.at(p,h0,d),w.at(q,h0,d),w.at(z,h1,d),w.at(v,h1,d)):b.quad('circusRed',w.at(q,h0,d),w.at(p,h0,d),w.at(v,h1,d),w.at(z,h1,d));face(x,u,y,x,t,hi-.15);face(x,x-e*.34,rail,x,u,y);}
  // The back of one chair, where a lamp is left to show it.
  if(lit)for(const e of [-.42,.30]){strip(b,w,'black',m+e-.17,m+e+.17,rail,.5,rail+.36,.55);}
}
/** The box in the middle goes through both tiers. Its curtain is drawn but for a hand's breadth, and behind that there is light. */
function royal(b:Bench,w:Wall,a0:number,a1:number,fine:boolean){
  const lo=TIERS[0][0],hi=TIERS[1][1],rail=lo+.92,top=hi-.55,s=.20;breast(b,w,lo,a0-.02,a1+.02,fine);
  for(const [p,q] of [[a0,a0+s],[a1-s,a1]]){strip(b,w,'gold',p,q,rail,-.10,hi,-.10);strip(b,w,'dark',p+.06,q-.06,rail+.2,-.112,hi-.5,-.112);b.quad('gold',w.at(q,rail,-.10),w.at(q,rail,.3),w.at(q,hi,.3),w.at(q,hi,-.10));b.quad('gold',w.at(p,rail,.3),w.at(p,rail,-.10),w.at(p,hi,-.10),w.at(p,hi,.3));}
  strip(b,w,'light',-.16,.16,rail-.1,.34,top,.34);
  const n=fine?7:3;for(const e of [-1,1]){const x0=e*.055,x1=e*((a1-a0)/2-s);for(let i=0;i<n;i++){const p=x0+(x1-x0)*i/n,q=x0+(x1-x0)*(i+1)/n,o=(k:number)=>k&1?.05:.17;if(e>0)b.quad('circusRed',w.at(p,rail-.1,o(i)),w.at(q,rail-.1,o(i+1)),w.at(q,top+.1,o(i+1)),w.at(p,top+.1,o(i)));else b.quad('circusRed',w.at(q,rail-.1,o(i+1)),w.at(p,rail-.1,o(i)),w.at(p,top+.1,o(i)),w.at(q,top+.1,o(i+1)));}}
  // Pelmet in three bows, fringe, and a crown of gilt that has lost a point.
  const m=fine?12:6,x=(k:number)=>a0+s+(a1-a0-2*s)*k/m,y=(k:number)=>top-.10-.26*Math.abs(Math.sin(Math.PI*3*k/m));
  for(let k=0;k<m;k++){b.quad('circusRed',w.at(x(k),y(k),-.02),w.at(x(k+1),y(k+1),-.02),w.at(x(k+1),hi,-.02),w.at(x(k),hi,-.02));b.quad('gold',w.at(x(k),y(k)-.07,-.03),w.at(x(k+1),y(k+1)-.07,-.03),w.at(x(k+1),y(k+1)+.02,-.03),w.at(x(k),y(k)+.02,-.03));}
  strip(b,w,'gold',a0-.1,a1+.1,hi-.06,-.16,hi+.10,-.16);for(let i=0;i<5;i++){if(i===3)continue;const c=(i-2)*.24,h=.34+.14*(2-Math.abs(i-2));b.quad('gold',w.at(c-.11,hi+.10,-.17),w.at(c+.11,hi+.10,-.17),w.at(c+.015,hi+.10+h,-.21),w.at(c-.015,hi+.10+h,-.21));}
}
/** What joins galleries, tiers and lid: a band below, corner piers, a cornice and the hollow over it. */
function carcass(b:Bench,w:Wall,fine:boolean,tiers:boolean){
  const h=w.half,low=TIERS[0][0],top=TIERS[1][1];
  strip(b,w,'linen',-h,h,FOOT,-.04,low,-.04);strip(b,w,'gold',-h,h,low-.10,-.055,low-.05,-.055);b.quad('concrete',w.at(-h,FOOT,.02),w.at(h,FOOT,.02),w.at(h,FOOT,-.04),w.at(-h,FOOT,-.04));
  strip(b,w,'linen',-h,h,top,0,top+.12,-.17);strip(b,w,'gold',-h,h,top+.12,-.17,top+.17,-.17);strip(b,w,'concrete',-h,h,top+.17,-.17,LID,-.95);
  if(tiers)for(const [p,q] of [[-h,-h+CORNER],[h-CORNER,h]]){strip(b,w,'concrete',p,q,low,-.03,top,-.03);if(fine){const m=(p+q)/2;strip(b,w,'gold',m-.18,m-.15,low+.3,-.045,top-.3,-.045);strip(b,w,'gold',m+.15,m+.18,low+.3,-.045,top-.3,-.045);}}
}
/** The stage seen from the seats: a gilt frame, and in it the curtain, drawn up in bows so that its hem hangs over the heads of those who stand there. */
function proscenium(b:Bench,w:Wall,fine:boolean){
  const half=8.3,top=8.75,bows=5,wide=half*2/bows,m=fine?6:3,tiers=[4.10,5.65,7.2,top+.1];
  for(const e of [-1,1]){const [p,q]=e<0?[-w.half,-half]:[half,w.half],c=(p+q)/2;strip(b,w,'concrete',p,q,4.5,-.03,top,-.03);strip(b,w,'gold',e<0?q-.24:p,e<0?q:p+.24,FOOT,-.22,top+.1,-.22);b.quad('gold',...(e<0?[w.at(q-.24,FOOT,-.03),w.at(q-.24,FOOT,-.22),w.at(q-.24,top+.1,-.22),w.at(q-.24,top+.1,-.03)]:[w.at(p+.24,FOOT,-.22),w.at(p+.24,FOOT,-.03),w.at(p+.24,top+.1,-.03),w.at(p+.24,top+.1,-.22)]) as [P3,P3,P3,P3]);
    b.quad('concrete',w.at(q,3.9,.04),w.at(p,3.9,.04),w.at(p,5.7,.04),w.at(q,5.7,.04));
    for(const [y0,y1] of [[4.75,6.5],[6.7,8.5]]){strip(b,w,'circusRed',c-.42,c+.42,y0,-.045,y1,-.045);for(const s of [-1,1])strip(b,w,'gold',c+s*.45-.025,c+s*.45+.025,y0-.05,-.06,y1+.05,-.06);for(const y of [y0-.05,y1])strip(b,w,'gold',c-.45,c+.45,y,-.06,y+.05,-.06);}}
  strip(b,w,'concrete',-w.half,w.half,top+.1,-.04,TIERS[1][1],-.04);strip(b,w,'gold',-half-.24,half+.24,top+.06,-.24,top+.26,-.24);b.quad('gold',w.at(-half-.24,top+.06,-.03),w.at(half+.24,top+.06,-.03),w.at(half+.24,top+.06,-.24),w.at(-half-.24,top+.06,-.24));
  // Cloth, bow by bow; every bow hangs out a little over the one below.
  for(let r=0;r<3;r++)for(let i=0;i<bows;i++)for(let k=0;k<m;k++){
    const x=(q:number)=>-half+(i+q)*wide,sag=(q:number)=>4*q*(1-q),low=(q:number)=>tiers[r]-.48*sag(q),out=(q:number)=>-.10-.24*Math.sin(Math.PI*q),q0=k/m,q1=(k+1)/m;
    b.quad('circusRed',w.at(x(q0),low(q0),out(q0)),w.at(x(q1),low(q1),out(q1)),w.at(x(q1),tiers[r+1]-.10*sag(q1),-.08-.05*r),w.at(x(q0),tiers[r+1]-.10*sag(q0),-.08-.05*r));
    // Who stands on the stage has the back of the lowest bows over his head, up to the ceiling of the stage.
    if(!r)b.quad('circusRed',w.at(x(q1),low(q1),out(q1)+.006),w.at(x(q0),low(q0),out(q0)+.006),w.at(x(q0),tiers[1]-.10*sag(q0),-.074),w.at(x(q1),tiers[1]-.10*sag(q1),-.074));
    if(r===0||fine){b.quad('gold',w.at(x(q0),low(q0)-(r?.05:.12),out(q0)-.008),w.at(x(q1),low(q1)-(r?.05:.12),out(q1)-.008),w.at(x(q1),low(q1)+.02,out(q1)-.008),w.at(x(q0),low(q0)+.02,out(q0)-.008));
      // The stage sees the fringe as well.
      if(!r)b.quad('gold',w.at(x(q1),low(q1)-.12,out(q1)+.008),w.at(x(q0),low(q0)-.12,out(q0)+.008),w.at(x(q0),low(q0)+.02,out(q0)+.008),w.at(x(q1),low(q1)+.02,out(q1)+.008));}
  }
  // What is left of its sides stands at both posts, no broader than a rolled carpet.
  for(const e of [-1,1]){const n=fine?5:2;for(let k=0;k<n;k++){const p=e*(9.96-k*.52/n),q=e*(9.96-(k+1)*.52/n),o=(v:number)=>-.06-(v&1?.13:0);b.quad('circusRed',...(e<0?[w.at(p,.0,o(k)),w.at(q,.0,o(k+1)),w.at(q,4.3,o(k+1)),w.at(p,4.3,o(k))]:[w.at(q,.0,o(k+1)),w.at(p,.0,o(k)),w.at(p,4.3,o(k)),w.at(q,4.3,o(k+1))]) as [P3,P3,P3,P3]);}
    b.box(-e*9.70,1.55,w.at(0,0,-.13)[2],.60,.07,.24,'gold');}
}
/** The lid: dark coffers, and in the middle a painted night whose stars have kept their gilt. */
function* heaven(b:Bench,rows:number,fine:boolean):Generator<void>{
  const X=EDGE-.95,Z=rows*2-.95,nx=fine?6:4,nz=fine?rows+1:4;
  for(let i=0;i<nx;i++)for(let k=0;k<nz;k++){const x0=-X+i*2*X/nx,x1=x0+2*X/nx,z0=-Z+k*2*Z/nz,z1=z0+2*Z/nz;b.quad((i+k)&1?'red':'dark',[x0,LID,z0],[x1,LID,z0],[x1,LID,z1],[x0,LID,z1]);}
  for(let i=1;i<nx;i++)for(const s of [-1,0,1])b.box(-X+i*2*X/nx,LID-.10,s*Z*2/3,.26,.20,Z*2/3,'dark',ALL&~PY);
  for(let k=1;k<nz;k++)for(const s of [-1,0,1])b.box(s*X*2/3,LID-.09,-Z+k*2*Z/nz,X*2/3,.18,.26,'dark',ALL&~PY);
  b.done();yield;
  const R=4.5,n=fine?24:12,y=LID-.26,on=(k:number,r:number,h:number):P3=>[Math.cos(k/n*Math.PI*2)*r,h,Math.sin(k/n*Math.PI*2)*r];
  for(let k=0;k<n;k++){b.quad('black',[0,y,0],[0,y,0],on(k+1,R,y),on(k,R,y));b.quad('concrete',on(k,R,y-.02),on(k+1,R,y-.02),on(k+1,R+.42,y-.02),on(k,R+.42,y-.02));b.quad('gold',on(k,R-.03,y-.03),on(k+1,R-.03,y-.03),on(k+1,R+.05,y-.03),on(k,R+.05,y-.03));b.quad('concrete',on(k+1,R+.42,y-.02),on(k,R+.42,y-.02),on(k,R+.42,LID),on(k+1,R+.42,LID));}
  // Sunflower order: even everywhere and nowhere in rows.
  const stars=fine?46:20;for(let i=0;i<stars;i++){const r=1.0+(R-1.35)*Math.sqrt((i+.5)/stars),a=i*2.39996,s=.035+(i*7%5)*.012,x=Math.cos(a)*r,z=Math.sin(a)*r;b.quad('gold',[x-s,y-.012,z],[x,y-.012,z-s],[x+s,y-.012,z],[x,y-.012,z+s]);}
  b.done();yield;
}
/** The great chandelier. Nobody has lit it since; it has been let down halfway, as if for cleaning, and has stayed there. */
function* chandelier(b:Bench,fine:boolean):Generator<void>{
  const n=fine?14:8,y=6.0,rings=[[1.75,0],[1.15,.85],[.62,1.60]] as const;
  b.lathe([[0,-.55],[.09,-.48],[.16,-.30],[.10,-.12],[.22,.02],[.12,.30],[.07,.70],[.16,1.0],[.08,1.4],[.05,2.1],[.10,2.25],[.03,2.4]],y,'gold',fine?10:6);b.box(0,(y+2.4+LID-.3)/2,0,.035,LID-.3-y-2.4,.035,'black',ALL&~PY&~NY);
  const on=(k:number,m:number,r:number,h:number,turn=0):P3=>[Math.cos((k+turn)/m*Math.PI*2)*r,h,Math.sin((k+turn)/m*Math.PI*2)*r];
  for(const [i,[r,h]] of rings.entries()){const m=n-i*(fine?4:2),t=y+h;
    for(let k=0;k<m;k++){
      b.quad('gold',on(k+1,m,r,t-.05),on(k,m,r,t-.05),on(k,m,r+.03,t+.05),on(k+1,m,r+.03,t+.05));b.quad('gold',on(k,m,r-.04,t-.05),on(k+1,m,r-.04,t-.05),on(k+1,m,r-.02,t+.05),on(k,m,r-.02,t+.05));b.quad('gold',on(k,m,r,t-.05),on(k+1,m,r,t-.05),on(k+1,m,r-.04,t-.05),on(k,m,r-.04,t-.05));
      // A candle burnt to a stump, and the strings of glass, grey with dust, from ring to ring.
      const [cx,,cz]=on(k,m,r,0);if((k*5+i)%7)b.box(cx,t+.05+(.07+(k*3%4)*.025),cz,.05,.14+(k*3%4)*.05,.05,'linen',ALL&~NY);b.box(cx,t+.045,cz,.13,.02,.13,'gold');
      const q0=on(k,m,r,t+.02),q1=on(k+1,m,r,t+.02),mid:P3=[(q0[0]+q1[0])*.5,t-.30,(q0[2]+q1[2])*.5],drop=.035;
      for(const [p,q] of [[q0,mid],[mid,q1]] as const){b.quad('linen',[p[0],p[1]-drop,p[2]],[q[0],q[1]-drop,q[2]],[q[0],q[1],q[2]],[p[0],p[1],p[2]]);b.quad('linen',[q[0],q[1]-drop,q[2]],[p[0],p[1]-drop,p[2]],[p[0],p[1],p[2]],[q[0],q[1],q[2]]);}
      if(fine&&i<2){const [r2,h2]=rings[i+1],p=on(k,m,r,t+.04),q=on(k,m,r2+.05,y+h2-.04);b.beam(p,q,.03,.03,'linen',false);}
    }
    for(let k=0;k<4;k++)b.beam(on(k,4,r,t,i*.5),on(k,4,.07,t+.42,i*.5),.045,.045,'gold',false);
    b.done();yield;
  }
}
/** Everything over the heads of the hall, piece by piece. */
export function* auditorium(b:Bench,rows:number,fine:boolean):Generator<void>{
  const sides=walls(rows);
  for(const name of ['north','east','west'] as const){
    const w=sides[name],wide=(w.half-CORNER)*2/BOXES;carcass(b,w,fine,true);
    for(const [t,[lo,hi]] of TIERS.entries()){for(let i=0;i<BOXES;i++){if(name==='north'&&i===3)continue;const a=-w.half+CORNER+i*wide;box(b,w,lo,hi,a,a+wide,TAKEN[name+t].includes(i),fine);}b.done();yield;}
    if(name==='north')royal(b,w,-wide/2,wide/2,fine);b.done();yield;
  }
  carcass(b,sides.south,fine,false);proscenium(b,sides.south,fine);b.done();yield;
  yield* heaven(b,rows,fine);yield* chandelier(b,fine);
  // Four globes still burn on the breast of the lower tier: two before the royal box, and one on either side.
  const y=TIERS[0][0]+.92+.30,globe=(w:Wall,a:number)=>{const [x,,z]=w.at(a,0,-.10);b.lathe([[.02,-.24],[.07,-.20],[.03,-.12],[.05,-.10]],y,'gold',8,x,z);b.lathe([[.04,-.10],[.11,-.03],[.12,.04],[.08,.12],[0,.15]],y,'light',fine?10:6,x,z);};
  globe(sides.north,-1.62);globe(sides.north,1.62);globe(sides.east,1.33);globe(sides.west,1.33);
  b.fixture(0,y+.2,-rows*2+1.0,'#ffc488',10);for(const [w,a] of [[sides.east,1.33],[sides.west,1.33]] as const){const [x,,z]=w.at(a,0,-.75);b.fixture(x,y+.1,z,'#ffc488',7);}
  b.done();yield;
}

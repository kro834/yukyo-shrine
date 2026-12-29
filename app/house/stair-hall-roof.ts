import {seededRandom} from '../seeded-random.ts';
import {ALL,DOWN_Z,NX,NY,NZ,PX,PY,PZ,SIDES,TOP,VOID,facing,table,type Bench,type Kit,type Look,type P3} from './stair-hall-look.ts';

const {minX:W,maxX:E,minZ:N,maxZ:S}=VOID,X=(W+E)/2,Z=(N+S)/2;
/** Where the walls of the roof lantern end, and its ridge. */
export const EAVE=10.7,RIDGE=12.9;
/** The four edges of the opening, seen from inside: from a to b, with the way inwards. */
const EDGES=[[[W,N],[E,N],[0,1]],[[E,S],[W,S],[0,-1]],[[W,S],[W,N],[1,0]],[[E,N],[E,S],[-1,0]]] as const;
/** The roof over the void. Whatever its shape, it starts from the same curb, and the thing in the middle hangs from its beams. */
export function* buildVoidRoof(kit:Kit,L:Look){
  const b=table(kit);
  for(const [[x1,z1],[x2,z2],[ix,iz]] of EDGES){const l=Math.abs(x2-x1)+Math.abs(z2-z1),n=Math.ceil(l/7.9),ew=z1===z2;for(let i=0;i<n;i++){const t=(i+.5)/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;b.box(x-ix*.02,TOP-.14,z-iz*.02,ew?l/n:.36,.62,ew?.36:l/n,L.edge,ALL&~PY);b.box(x+ix*.05,TOP-.47,z+iz*.05,ew?l/n:.36,.07,ew?.36:l/n,L.cap==='rope'?L.beam:L.cap,ALL&~PY);}}
  ({gable,glass,dome,tent,shaft,mirror})[L.roof](kit,b,L);b.done();yield;
}
/** Beams from side to side: what hangs in the void needs something to hang from. */
function ties(b:Bench,L:Look,y:number,at:readonly number[],deep=.34){for(const x of at)b.box(x,y,Z,.26,deep,S-N,L.beam,ALL);}
/** 越屋根: a band of moonlit windows under a boarded roof. */
function gable(kit:Kit,b:Bench,L:Look){
  const fine=!kit.mobile,y0=TOP+.15,h=EAVE-y0;
  for(const [[x1,z1],[x2,z2],[ix,iz]] of EDGES){
    const l=Math.abs(x2-x1)+Math.abs(z2-z1),ew=z1===z2,n=Math.round(l/4);
    for(let i=0;i<n;i++){const t=(i+.5)/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
      b.box(x-ix*.06,y0+h*.5,z-iz*.06,ew?3.9:.05,h-.36,ew?.05:3.9,L.sky,ew?PZ|NZ:PX|NX);b.box(x,y0+.09,z,ew?4:.22,.18,ew?.22:4,L.timber,ALL&~NY);
      // Close bars turn a bright pane into moonlight that comes through a shutter.
      for(let k=fine?11:5;k>=0;k--){const s=((k+.5)/(fine?12:6)-.5)*4;b.box(ew?x+s:x+ix*.05,y0+h*.5,ew?z+iz*.05:z+s,ew?.16:.10,h-.3,ew?.10:.16,L.timber,SIDES);}
    }
    for(let i=0;i<=n;i++){const x=x1+(x2-x1)*i/n,z=z1+(z2-z1)*i/n;b.box(x,y0+h/2,z,.24,h,.24,L.timber,SIDES);}
    b.beam([x1,EAVE-.05,z1],[x2,EAVE-.05,z2],.3,.26,L.beam);
  }
  pitched(b,L,EAVE,RIDGE,fine);
  for(const x of [W+4,X,E-4]){b.box(x,EAVE-.1,Z,.28,.36,S-N,L.beam,ALL);b.box(x,(EAVE+RIDGE)/2,Z,.24,RIDGE-EAVE-.3,.24,L.beam,SIDES);for(const s of [-1,1])b.beam([x,EAVE+.1,Z+s*3.2],[x,RIDGE-.9,Z+s*.2],.16,.18,L.beam,false);}
  b.box(X,RIDGE-.32,Z,E-W,.32,.26,L.beam,DOWN_Z);
}
/** Two slopes, boards and rafters inside, the skin outside, and the triangles at both ends. */
function pitched(b:Bench,L:Look,low:number,high:number,fine:boolean){
  for(const [z0,s] of [[N,1],[S,-1]] as const){
    const o=z0-s*.7,lo=low-.7*(high-low)/(S-Z);
    for(let i=0;i<3;i++){const x1=W-.5+i*(E-W+1)/3,x2=W-.5+(i+1)*(E-W+1)/3;facing(b,L.timber,[[x1,lo,o],[x2,lo,o],[x2,high,Z],[x1,high,Z]],[0,-1,s*.3]);facing(b,L.skin,[[x1,lo+.16,o],[x2,lo+.16,o],[x2,high+.16,Z],[x1,high+.16,Z]],[0,1,0]);facing(b,L.beam,[[x1,lo-.02,o],[x2,lo-.02,o],[x2,lo+.17,o],[x1,lo+.17,o]],[0,0,-s]);}
    for(let x=W+1;x<E;x+=fine?1:2)b.beam([x,low-.07,z0],[x,high-.09,Z],.09,.13,L.beam,false,false);
    b.beam([W,(low+high)/2-.16,(z0+Z)/2],[E,(low+high)/2-.16,(z0+Z)/2],.16,.18,L.beam,false,false);
  }
  for(const [x,s] of [[W,1],[E,-1]] as const)for(const o of [0,-.12])facing(b,o?L.skin:L.timber,[[x+o*s,low,N],[x+o*s,low,S],[x+o*s,high,Z],[x+o*s,high,Z]],[o?-s:s,0,0]);
}
/** A flat lantern of iron and dusty glass with the night over it. */
function glass(kit:Kit,b:Bench,L:Look){
  const y=EAVE+.4,fine=!kit.mobile;walls(b,L,TOP+.1,y,L.wall);
  for(let i=0;i<3;i++)facing(b,L.sky,[[W+i*8,y,N],[W+i*8+8,y,N],[W+i*8+8,y,S],[W+i*8,y,S]],[0,-1,0]);
  for(let x=W+2;x<E;x+=2)b.box(x,y-.07,Z,(x-W)%8===0?.18:.06,(x-W)%8===0?.34:.12,S-N,L.timber,NY|PX|NX);
  for(let z=N+(fine?1.5:3);z<S;z+=fine?1.5:3)b.box(X,y-.05,z,E-W,.08,.05,L.timber,DOWN_Z);
  // One pane is gone. Nobody has come to see to it.
  b.box(W+17,y-.02,N+3.75,1.94,.02,1.42,'black',NY);
  for(const z of [N+.3,S-.3])b.box(X,y-.2,z,E-W,.3,.3,L.edge,ALL&~PY);ties(b,L,y-.35,[X],.24);
}
function walls(b:Bench,L:Look,y0:number,y1:number,key:Look['wall']){for(const [[x1,z1],[x2,z2],[ix,iz]] of EDGES){const n=Math.ceil((Math.abs(x2-x1)+Math.abs(z2-z1))/7.9);for(let i=0;i<n;i++){const p=(t:number,y:number,o=0):P3=>[x1+(x2-x1)*t-ix*o,y,z1+(z2-z1)*t-iz*o],a=i/n,c=(i+1)/n;facing(b,key,[p(a,y0),p(c,y0),p(c,y1),p(a,y1)],[ix,0,iz]);facing(b,L.skin,[p(a,y0,.2),p(c,y0,.2),p(c,y1,.2),p(a,y1,.2)],[-ix,0,-iz]);}}}
/** Four coves of plaster that rise to a dark mirror in a gilded frame, with ribs on their edges. */
function dome(kit:Kit,b:Bench,L:Look){
  const steps=kit.mobile?3:6,p=(k:number)=>{const a=k/steps*Math.PI/2;return {o:4.2*(1-Math.cos(a)),y:TOP+.15+3.5*Math.sin(a)};};
  for(let k=0;k<steps;k++){const u=p(k),v=p(k+1),key=k===0||k===steps-1?L.edge:L.wall;
    const ring=(o:number,y:number):P3[]=>[[W+o,y,N+o],[E-o,y,N+o],[E-o,y,S-o],[W+o,y,S-o]],lo=ring(u.o,u.y),hi=ring(v.o,v.y);
    for(let i=0;i<4;i++){const j=(i+1)%4,n:P3=[[0,-.4,1],[-1,-.4,0],[0,-.4,-1],[1,-.4,0]][i] as unknown as P3;const mid=(a:P3,c:P3,t:number):P3=>[a[0]+(c[0]-a[0])*t,a[1],a[2]+(c[2]-a[2])*t];for(let q=0;q<3;q++)facing(b,key,[mid(lo[i],lo[j],q/3),mid(lo[i],lo[j],(q+1)/3),mid(hi[i],hi[j],(q+1)/3),mid(hi[i],hi[j],q/3)],n);b.beam(lo[i],hi[i],.22,.24,L.cap,false);}
    if(k)for(const x of [W+4,W+8,X,E-8,E-4])for(const s of [-1,1]){const z=s<0?N:S;if(x>W+v.o&&x<E-v.o)b.beam([x,u.y-.02,z-s*u.o],[x,v.y-.02,z-s*v.o],.14,.16,L.cap,false);}
  }
  const t=p(steps);facing(b,'black',[[W+t.o,t.y,N+t.o],[E-t.o,t.y,N+t.o],[E-t.o,t.y,S-t.o],[W+t.o,t.y,S-t.o]],[0,-1,0]);
  for(const s of [-1,1]){b.box(X,t.y-.06,Z+s*((S-N)/2-t.o),E-W-2*t.o,.2,.3,L.cap,ALL&~PY);b.box(X+s*((E-W)/2-t.o),t.y-.06,Z,.3,.2,S-N-2*t.o,L.cap,ALL&~PY);}
}
/** The canvas goes up to the king pole's ring in stripes. */
function tent(kit:Kit,b:Bench,L:Look){
  const top=14.2,ring=.9,n=kit.mobile?4:8;
  for(const [[x1,z1],[x2,z2],[ix,iz]] of EDGES){const m=z1===z2?n*2:n;for(let i=0;i<m;i++){
    const lo=(t:number):P3=>[x1+(x2-x1)*t,TOP+.1,z1+(z2-z1)*t],hi=(t:number):P3=>{const q=lo(t);return [X+(q[0]-X)/(E-W)*2*ring,top,Z+(q[2]-Z)/(S-N)*2*ring];},mid=(t:number):P3=>{const a=lo(t),c=hi(t);return [(a[0]+c[0])/2,(a[1]+c[1])/2-.55,(a[2]+c[2])/2];};
    const key=i%2?L.skin:L.timber,down:P3=[ix,-1,iz],a=i/m,c=(i+1)/m;facing(b,key,[lo(a),lo(c),mid(c),mid(a)],down);facing(b,key,[mid(a),mid(c),hi(c),hi(a)],down);
  }}
  b.lathe([[1.4,-.12],[1.5,0],[1.4,.12]],top,'circusBrass',16,X,Z);b.box(X,top+.1,Z,2.6,.05,2.6,'circusDark',NY);b.box(X,TOP+.35,Z,E-W,.2,.2,'circusMetal',ALL);
}
/** A crack in the rock with a little of a paler dark at its end. */
function shaft(kit:Kit,b:Bench,L:Look){
  const random=seededRandom(kit.seed^0x2b77e1),rows=kit.mobile?3:5,cols=kit.mobile?12:24,high=15.5;
  const point=(i:number,r:number):P3=>{const a=i/cols*Math.PI*2,k=r/rows,s=Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))),e=1/s,o=r?1-.72*k**.8:1,jag=r?1+(jags[r*cols+i%cols]-.5)*.34:1;return [X+Math.cos(a)*e*(E-W)/2*o*jag,TOP+.1+(high-TOP)*k+(r&&r<rows?(jags[(r*7+i%cols)%jags.length]-.5)*.9:0),Z+Math.sin(a)*e*(S-N)/2*o*jag];};
  const jags=Array.from({length:(rows+1)*cols+8},random);
  for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const a=(i+.5)/cols*Math.PI*2;facing(b,'rock',[point(i,r),point(i+1,r),point(i+1,r+1),point(i,r+1)],[-Math.cos(a),-.35,-Math.sin(a)]);}
  b.box(X,high-.15,Z,9,.05,5,'parallelWindow',NY);
}
/** エラー: over the void lies the same hall once more, head down. Its floor is the ceiling, its lanterns stand up on it. */
function mirror(kit:Kit,b:Bench,L:Look){
  const y=13.2,fine=!kit.mobile;walls(b,L,TOP+.15,y,'plaster');
  for(let i=0;i<3;i++)facing(b,'planks',[[W+i*8,y,N],[W+i*8+8,y,N],[W+i*8+8,y,S],[W+i*8,y,S]],[0,-1,0]);
  // The same red cloth leads from the foot of one flight to the foot of the other.
  b.box(X,y-.03,Z,8.2,.05,2.4,L.lane,ALL&~PY);
  for(const s of [-1,1]){
    const foot=X+s*4.1,n=16,run=.42,rise=.2;
    for(let i=0;i<n;i++){const x=foot+s*(i+.5)*run,h=(i+1)*rise;b.box(x,y-h/2,Z,run,h,3.4,L.tread,NY|PZ|NZ|(s>0?NX:PX));b.box(x-s*run/2,y-h-.012,Z,.06,.026,3.4,'gold',ALL&~PY);b.box(x,y-h-.012,Z,run-.05,.02,1.6,L.lane,NY|(s>0?NX:PX));}
    const end=foot+s*n*run;b.box((end+(s>0?E:W))/2,y-n*rise+.1,Z,Math.abs((s>0?E:W)-end),.2,3.4,'planks',NY|PZ|NZ);
    for(const z of [Z-1.7,Z+1.7]){b.beam([foot,y-1.05,z],[end,y-n*rise-1.05,z],.10,.10,'red');b.beam([end,y-n*rise-1.05,z],[s>0?E:W,y-n*rise-1.05,z],.10,.10,'red',false);for(let i=0;i<=8;i++){const t=i/8,x=foot+(end-foot)*t;b.box(x,y-n*rise*t-.52,z,.08,1.05,.08,'red',SIDES);}
      b.box(foot-s*.25,y-.75,z,.16,1.5,.16,'red',ALL&~PY);b.lathe([[.012,-.32],[.075,-.22],[.085,-.12],[.05,0]],y-1.5,'gold',8,foot-s*.25,z);}
  }
  // Paper lamps stand on the boards up there as on any floor; their flames burn downwards for whoever looks from here.
  for(const [x,z] of [[W+3,N+2.4],[X-2.6,N+2.2],[X+2.6,S-2.2],[E-3,S-2.4],[W+3,S-2.4],[E-3,N+2.4]] as const){b.box(x,y-.04,z,.5,.08,.5,'dark',ALL&~PY);b.box(x,y-.5,z,.36,.84,.36,'washiLit',ALL&~PY);b.box(x,y-.95,z,.44,.06,.44,'dark',ALL);if(fine)for(const [a,c] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(x+a*.18,y-.5,z+c*.18,.035,.9,.035,'dark',SIDES);}
  kit.fixture(X-2.6,y-1,N+2.2,undefined,9.6,0,7);kit.fixture(X+2.6,y-1,S-2.2,undefined,9.6,0,7);
}

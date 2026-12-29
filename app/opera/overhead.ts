import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import {limb,turned,type V3} from '../house/court-shapes.ts';
import {seededRandom} from '../seeded-random.ts';
import {Heap,pose} from './heap.ts';

/** What hangs about the lamp in the middle of a room. The floor there belongs to whoever walks through, the walls to the
 * furniture; the ceiling is free, and it is what one tells about afterwards. Nothing comes lower than a raised hand. */
export const CLEARANCE=2.55;
export type Piece='violins'|'pipes'|'canopy'|'scores'|'bellropes'|'shoes'|'sandbags'|'dial'|'moon';
/** The places of this stage by the cells they are made of, as their names tell it: the makers of instruments, the works of the organ, the street of small theatres, the crypt … */
const PLACES:Record<string,Piece>={shop:'violins',factory:'pipes',yokocho:'canopy',passage:'canopy',hall:'scores',stone:'bellropes',cave:'shoes',cistern:'sandbags',bath:'dial',field:'moon'};
const THEMES:Record<string,Piece>={'orchestra-organ':'pipes','orchestra-strings':'violins','orchestra-curtain':'moon','orchestra-clock':'dial'};
export function pieceOf(kit:Pick<Kit,'layout'>,room:Room):Piece|null{
  if(room.themeId)return THEMES[room.themeId]??null;
  return PLACES[kit.layout.grid.get(Math.floor((room.x1+room.x2)/2)+','+Math.floor((room.z1+room.z2)/2))?.kind??'']??null;
}
type Around=(n:number,k:number,r:number,shift?:number)=>readonly [x:number,z:number,a:number];
const around:Around=(n,k,r,shift=0)=>{const a=(k+shift)/n*Math.PI*2;return [Math.cos(a)*r,Math.sin(a)*r,a];};
const cord=(h:Heap,x:number,z:number,from:number,to:number,x2=x,z2=z)=>h.tube('rope',[[x,from,z],[x2,to,z2]],.007,3,undefined,false);

/** A dozen violins hung by their scrolls to dry, a lamp among them. The varnish shines on the side that looks at it. */
function violins(h:Heap,top:number,random:()=>number){
  const outline:readonly (readonly [number,number])[]=[[0,-.36],[.15,-.33],[.19,-.22],[.12,-.06],[.115,.0],[.15,.13],[.11,.23],[0,.25]],shape=[...outline,...outline.slice(1,-1).reverse().map(([x,y])=>[-x,y] as const)];
  const rings=h.fine?[[5,1.0],[8,1.9]] as const:[[4,1.0],[4,1.9]] as const;
  for(const [n,r] of rings)for(let k=0;k<n;k++){
    const [x,z,a]=around(n,k,r,r>1.5?.3:0),y=Math.max(CLEARANCE+.38,top-.95-random()*.35),m=pose(x,y,z,(random()-.5)*.12,-a+Math.PI/2+(random()-.5)*.9,(random()-.5)*.08),d=.045;
    h.sheet('red',shape.slice(1,-1).flatMap((p,i):[V3,V3,V3,V3][]=>[[[shape[0][0],shape[0][1],d],[p[0],p[1],d],[shape[i+2][0],shape[i+2][1],d],[shape[i+2][0],shape[i+2][1],d]],[[shape[0][0],shape[0][1],-d],[shape[i+2][0],shape[i+2][1],-d],[p[0],p[1],-d],[p[0],p[1],-d]]]),m,false);
    h.sheet('dark',shape.map((p,i):[V3,V3,V3,V3]=>{const q=shape[(i+1)%shape.length];return [[p[0],p[1],-d],[q[0],q[1],-d],[q[0],q[1],d],[p[0],p[1],d]];}),m,false);
    h.box('black',0,.20,d+.015,.036,.56,.018,m);h.box('dark',0,.44,d*.2,.034,.32,.032,m);h.box('dark',0,.60,.01,.05,.07,.05,m);h.box('linen',0,-.06,d+.022,.075,.03,.012,m);if(h.fine)for(const s of [-1,1])h.box('black',s*.072,-.07,d+.002,.012,.11,.004,m);
    const p=[0,.62,0] as const;h.tube('rope',[[x+p[0],y+p[1],z],[x,top,z]],.007,3,undefined,false);
  }
}
/** Pipes that were never put back: a wreath of them, mouths down, the long ones towards the door one came through. */
function pipes(h:Heap,top:number){
  const n=h.fine?22:14;for(let k=0;k<n;k++){const [x,z,a]=around(n,k,1.55+(k&1)*.26),q=.5+.5*Math.cos(a-.7),low=CLEARANCE+.04+(1-q)*(top-CLEARANCE)*.62,r=.055+.055*q,m=pose(x,low,z,0,-a,0);
    h.add(k%3===1?'gold':'steel',turned([[r*.82,.14],[r*.84,0],[r,0],[r,top-low-.10],[r*.35,top-low]],h.fine?9:6),m);h.box('black',r*.93,.16,0,.02,.07,r*1.1,m);}
  h.tube('gold',Array.from({length:h.fine?25:13},(_,k):V3=>{const [x,z]=around(h.fine?24:12,k,1.68);return [x,top-.26,z];}),.03,4,undefined,false);for(let k=0;k<4;k++)h.tube('gold',[[around(4,k,1.68)[0],top-.26,around(4,k,1.68)[1]],[0,top-.05,0]],.018,4,undefined,false);
}
/** Red cloth from the lamp to all four walls, as in a tent: the small theatres hung it to look larger. */
function canopy(h:Heap,top:number,W:number,D:number){
  const n=h.fine?6:3,bands=h.fine?4:2,ridge=top-.04,wall=Math.min(top-.12,3.75),R=.62;
  for(let s=0;s<4;s++){
    const long=s&1?D:W,deep=s&1?W:D,to=(t:number,d:number,y:number):V3=>s===0?[t,y,d]:s===1?[d,y,-t]:s===2?[-t,y,-d]:[-d,y,t];
    // Four bands to a side, each hanging a little deeper in its middle than where it is nailed on.
    for(let b=0;b<bands;b++){const q0=b/bands*2-1,q1=(b+1)/bands*2-1,at=(q:number,v:number)=>{const e=R+(deep/2-.16-R)*v,t=q*(R*.7+(long/2-.16-R*.7)*v),side=Math.sin(Math.PI*((q+1)*bands/2%1||0)),sag=Math.sin(Math.PI*v)*(.46+.10*Math.abs(side));return to(t,e,Math.max(CLEARANCE+.06,ridge+(wall-ridge)*v-sag));};
      const parts=h.fine?2:1;for(let i=0;i<parts;i++)for(let k=0;k<n;k++){const u0=q0+(q1-q0)*i/parts+1e-4,u1=q0+(q1-q0)*(i+1)/parts-1e-4;h.sheet('circusRed',[[at(u0,k/n),at(u1,k/n),at(u1,(k+1)/n),at(u0,(k+1)/n)]]);}
      h.sheet('gold',Array.from({length:n},(_,k):[V3,V3,V3,V3]=>{const p=at(q0+1e-4,k/n),q=at(q0+1e-4,(k+1)/n),w=.025,x=s&1?0:w,z=s&1?w:0;return [[p[0]-x,p[1]-.012,p[2]-z],[p[0]+x,p[1]-.012,p[2]+z],[q[0]+x,q[1]-.012,q[2]+z],[q[0]-x,q[1]-.012,q[2]-z]];}));
      // Half a side is as much as may leave in one piece, or sight could never hide it.
      if((b+1)%(bands/2)===0)h.done();}
  }
  h.tube('gold',Array.from({length:h.fine?17:9},(_,k):V3=>{const [x,z]=around(h.fine?16:8,k,R);return [x,ridge-.02,z];}),.03,4,undefined,false);
}
/** The parts of a whole symphony on lines across the room, pegged up like washing. */
function scores(h:Heap,top:number,W:number,random:()=>number){
  const lines=h.fine?5:3,wide=Math.min(W/2-.5,3.85);
  for(let l=0;l<lines;l++){const z=(l-(lines-1)/2)*(h.fine?.82:1.4),end=top-.12-(l&1)*.10,sag=(x:number)=>end-.26*(1-(x/wide)**2),parts=h.fine?8:4;
    h.tube('rope',Array.from({length:parts+1},(_,k):V3=>{const x=-wide+2*wide*k/parts;return [x,sag(x),z];}),.007,3,undefined,false);
    for(let x=-wide+.35+random()*.3;x<wide-.3;x+=(h.fine?.44:.78)+random()*.34){if(Math.hypot(x,z)<.5)continue;const y=sag(x),w=.15,tall=.40,o=(random()-.5)*.16,t=(random()-.5)*.06;
      h.sheet('paper',[[[x-w,y-tall+t,z+o],[x+w,y-tall-t,z+o*1.2],[x+w,y,z],[x-w,y,z]]]);
      if(h.fine)for(let r=0;r<4;r++){const v=.08+r*.08,q=o*v/tall;for(const e of [-1,1])h.sheet('black',[[[x-w*.8,y-v-.008,z+q+e*.004],[x+w*.8,y-v-.008,z+q*1.15+e*.004],[x+w*.8,y-v+.008,z+q*1.15+e*.004],[x-w*.8,y-v+.008,z+q+e*.004]]]);}}
  }
}
/** Ropes for bells that hang somewhere above. Their woollen grips are red, and all of them end a hand above one's own. */
function bellropes(h:Heap,top:number){
  const n=h.fine?12:8;for(let k=0;k<n;k++){const [x,z]=around(n,k,1.5+(k&1)*.22),low=CLEARANCE+.03+(k*5%4)*.05;
    h.tube('rope',[[x,low,z],[x,low+.12,z]],.024,5);h.tube('circusRed',[[x,low+.12,z],[x,low+.24,z],[x,low+.62,z],[x,low+.72,z]],i=>[.022,.052,.052,.02][i],h.fine?8:5);h.tube('rope',[[x,low+.72,z],[x,top,z]],.016,4,undefined,false);h.add('gold',turned([[.05,-.05],[.09,0]],h.fine?8:5),pose(x,top-.02,z));}
}
/** Pairs of dancing shoes by their ribbons, a season's worth of worn-out ones. */
function shoes(h:Heap,top:number,random:()=>number){
  const n=h.fine?21:11;for(let k=0;k<n;k++){
    const r=.75+1.5*Math.sqrt((k+.5)/n),a=k*2.39996,x=Math.cos(a)*r,z=Math.sin(a)*r,y=CLEARANCE+.27+random()*Math.max(.05,top-CLEARANCE-.95),turn=random()*6.3;
    for(const s of [-1,1]){const m=pose(x+s*.045*Math.cos(turn),y-(s>0?.05:0),z-s*.045*Math.sin(turn),.10*s,turn,s*.10),w=h.fine?7:4;
      h.add('linen',limb([[0,0,0],[0,-.08,.012],[0,-.17,.016],[0,-.225,.012]],i=>[.036,.042,.036,.02][i],w,{coat:'metre'},true),m);h.box('dark',0,-.10,-.032,.026,.16,.008,m);}
    h.tube('red',[[x,y,z],[x+(random()-.5)*.05,(y+top)/2,z+(random()-.5)*.05],[x,top,z]],.007,3,undefined,false);
  }
}
/** Bags of sand that balanced painted skies: their ropes run over a beam, and not two hang at one height. */
function sandbags(h:Heap,top:number,random:()=>number){
  const n=h.fine?13:8;for(const s of [-1,1])h.box('wood',0,top-.13,s*1.25,4.6,.12,.14);
  for(let k=0;k<n;k++){const s=k&1?1:-1,x=-2.1+4.2*k/(n-1),z=s*1.25+(random()-.5)*.06,tall=.42+random()*.16,low=Math.max(CLEARANCE,top-.45-tall-random()*(top-CLEARANCE-.45-tall)),r=.10+random()*.045;
    h.add('linen',turned([[0,0],[r*.8,.02],[r,tall*.28],[r*.86,tall*.66],[r*.35,tall*.86],[r*.2,tall*.90],[r*.42,tall]],h.fine?9:6),pose(x,low,z));h.tube('rope',[[x,low+tall*.88,z],[x,top-.1,z]],.012,4,undefined,false);if(h.fine)h.tube('rope',[[x-.035,low+tall*.84,z],[x,low+tall*.88,z+.04],[x+.035,low+tall*.84,z]],.012,3);}
}
/** The dial of the tower clock, taken down and hung level under the ceiling. It has stopped; one walks through below the hours. */
function dial(h:Heap,top:number,seed:number){
  const n=h.fine?36:20,y=Math.max(CLEARANCE+.12,top-.62),R=2.15,r=1.42,on=(k:number,q:number,v=y):V3=>{const [x,z]=around(n,k,q);return [x,v,z];};
  h.sheet('paper',Array.from({length:n},(_,k):[V3,V3,V3,V3]=>[on(k,r),on(k+1,r),on(k+1,R),on(k,R)]));
  for(const [q,w] of [[R,.045],[r,.03]] as const)h.tube('gold',Array.from({length:n+1},(_,k)=>on(k,q)),w,4,undefined,false);
  // Strokes instead of figures: every third one is a double.
  for(let k=0;k<12;k++){const a=k*Math.PI/6,m=pose(0,y-.022,0,0,-a);for(const s of k%3?[0]:[-1,1])h.box('black',(R+r)/2+(k%3?.08:0),0,s*.075,k%3?.34:.52,.012,k%3?.05:.07,m);}
  const hour=seed%12+.4;for(const [q,l,w] of [[hour/12,1.35,.10],[.4,1.95,.06]] as const){const m=pose(0,y-.07-(w>.08?0:.03),0,0,-q*Math.PI*2);h.box('dark',l/2+.30,0,0,l-.60,.02,w,m);h.box('gold',l-.02,0,0,.20,.022,w*2.1,m);}
  h.tube('dark',Array.from({length:(h.fine?16:10)+1},(_,k):V3=>{const [x,z]=around(h.fine?16:10,k,.32);return [x,y-.085,z];}),.035,4,undefined,false);
  for(let k=0;k<4;k++){const [x,z]=around(4,k,R,.5);cord(h,x,z,y,top,x*.86,z*.86);const [u,v]=around(4,k,r,.5);h.tube('gold',[[u,y,v],[u*.23,y-.08,v*.23]],.018,4,undefined,false);}
}
/** The moon of the stage and three of its clouds, cut from board, on the ropes that used to let it rise. */
function moon(h:Heap,top:number){
  const n=h.fine?24:14,low=CLEARANCE+.02,R=Math.min(.74,(top-low)/2-.06),y=low+R,z=-1.35,disc=(q:number,o:number):V3[]=>Array.from({length:n},(_,k)=>{const a=k/n*Math.PI*2;return [Math.cos(a)*q-.35,y+Math.sin(a)*q,z+o];}),fan=(l:V3[]):[V3,V3,V3,V3][]=>l.slice(1,-1).map((p,i)=>[l[0],p,l[i+2],l[i+2]]);
  h.sheet('paper',fan(disc(R,.0)));h.sheet('gold',disc(R,.012).map((p,i,l):[V3,V3,V3,V3]=>{const q=l[(i+1)%n],s=(v:V3):V3=>[(v[0]+.35)*.93-.35,y+(v[1]-y)*.93,v[2]];return [p,q,s(q),s(p)];}));
  if(h.fine)for(const [a,b,c] of [[-.22,.16,.13],[.20,-.10,.18],[.02,.34,.08],[-.12,-.34,.10]] as const)h.sheet('linen',fan(Array.from({length:9},(_,k):V3=>{const q=k/9*Math.PI*2;return [-.35+(a+Math.cos(q)*c)*R/.74,y+(b+Math.sin(q)*c*.8)*R/.74,z+.008];})));
  for(const s of [-1,1])cord(h,-.35+s*R*.6,z,y+R*.76,top);
  for(const [cx,cz,w,v] of [[1.05,-1.1,1.7,.10],[-1.5,-.95,1.5,.0],[.1,1.3,2.1,.16]] as const){
    const m=h.fine?18:10,crest=(q:number)=>low+v+.10+(.20+.13*Math.abs(Math.sin(q*Math.PI*3.1+w)))*Math.sin(Math.PI*Math.min(1,Math.max(0,q)))**.5,x=(q:number)=>cx+(q-.5)*w,q=(k:number)=>k/m;
    h.sheet('linen',Array.from({length:m},(_,k):[V3,V3,V3,V3]=>[[x(q(k)),low+v+.03*Math.sin(k),cz],[x(q(k+1)),low+v+.03*Math.sin(k+1),cz],[x(q(k+1)),crest(q(k+1)),cz],[x(q(k)),crest(q(k)),cz]]));
    h.sheet('dark',Array.from({length:m},(_,k):[V3,V3,V3,V3]=>[[x(q(k)),crest(q(k))-.035,cz+.006],[x(q(k+1)),crest(q(k+1))-.035,cz+.006],[x(q(k+1)),crest(q(k+1)),cz+.006],[x(q(k)),crest(q(k)),cz+.006]]));for(const s of [.22,.78])cord(h,x(s),cz,crest(s)-.02,top);}
}
export function overhead(kit:Kit,room:Room){
  const piece=pieceOf(kit,room);if(!piece)return;const x=(room.x1+room.x2)*2,z=(room.z1+room.z2)*2,W=(room.x2-room.x1+1)*4-.3,D=(room.z2-room.z1+1)*4-.3,top=room.h-.01,random=seededRandom(kit.seed^0x2e71c5^Math.imul(room.x1*97+room.z1+4001,0x9e3779b1)),h=new Heap(kit,x,z,0);
  if(piece==='violins')violins(h,top,random);else if(piece==='pipes')pipes(h,top);else if(piece==='canopy')canopy(h,top,W,D);else if(piece==='scores')scores(h,top,W,random);else if(piece==='bellropes')bellropes(h,top);else if(piece==='shoes')shoes(h,top,random);else if(piece==='sandbags')sandbags(h,top,random);else if(piece==='dial')dial(h,top,kit.seed+room.x1*5+room.z1);else moon(h,top);
  h.done();
}

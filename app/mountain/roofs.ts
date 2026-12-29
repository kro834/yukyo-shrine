import {DIR,type Dir} from '../corridor-plans.ts';
import {siteOf,chance,HOUSE,OPEN,UNDER,VOID,type Site,type Style} from './site.ts';
import {B,F,L,R,SHOWN,T,U,shell,type P} from './shell.ts';
import {CEILING,choose,depthOf} from './inside.ts';
import {rough} from './mine.ts';
import {frontOf,CORNER} from './fronts.ts';
import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';

/** The works from outside: a mound of rock over the mine, turf over the basins, iron over the ore, shingles over the huts. `pitch`: metres of height for one of depth. */
const COVER:Readonly<Record<Style,{m:MaterialKey;pitch:number;most:number;out:number}>>={mine:{m:'rock',pitch:.62,most:3.1,out:.30},dam:{m:'earth',pitch:.30,most:1.2,out:.30},ore:{m:'roofMetal',pitch:.42,most:2.4,out:.55},hut:{m:'planks',pitch:.55,most:2.7,out:.60}};
const EAVE=3.94;
const roofed=(site:Site,x:number,z:number)=>site.at(x,z)===UNDER;
/** Roof over one covered cell: as high as the nearest eave is far, which makes ridges over lanes and hips over rooms by itself. */
export function raiseRoof(kit:Kit,x:number,z:number){
  const site=siteOf(kit);if(site.covered(x,z))return;
  const style=site.style(x,z),{m,pitch,most,out}=COVER[style],s=shell(kit,x,z,0),low=kit.mobile;
  // Metres from a point of the two-metre net to the nearest square without a roof.
  const px=x*4,pz=z*4,inside=(i:number,j:number)=>{const ax=px+i*2,az=pz+j*2;let near=9;for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){const far=Math.max(Math.abs((x+a)*4-ax),Math.abs((z+b)*4-az))-2;if(far<near&&!roofed(site,x+a,z+b))near=Math.max(0,far);}return near;};
  const bare=(d:number)=>!roofed(site,x+DIR[d][0],z+DIR[d][1]),edge=[bare(0),bare(1),bare(2),bare(3)];
  // t runs along z here and u along x.
  const point=(i:number,j:number):P=>{const h=inside(j,i),t=i*2+(i>0&&edge[2]?out:i<0&&edge[3]?-out:0),u=j*2+(j>0&&edge[0]?out:j<0&&edge[1]?-out:0),lift=style==='mine'&&h>0?.55*rough((px+u)*.45,(pz+t)*.5,7):0;return [t,EAVE-(h?0:.10)+Math.min(most,h*pitch)+lift,u];};
  if(style==='mine'||style==='dam')s.sheet(m,2,2,(i,j)=>point(i-1,j-1),undefined,(_,w)=>m==='rock'?[w[0]/2.7,w[2]/2.7]:[w[0],w[2]]);
  else for(let i=-1;i<1;i++)for(let j=-1;j<1;j++){const q:[P,P,P,P]=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
    // Every quarter folds along the line that leads to the ridge.
    const h=q.map(p=>p[1]),turn=Math.abs(h[0]-h[2])<Math.abs(h[1]-h[3]);if(turn){s.quad(m,q[0],q[1],q[2],q[2]);s.quad(m,q[0],q[2],q[3],q[3]);}else{s.quad(m,q[1],q[2],q[3],q[3]);s.quad(m,q[1],q[3],q[0],q[0]);}}
  for(const d of [0,1,2,3] as Dir[])if(edge[d]&&(site.at(x+DIR[d][0],z+DIR[d][1])!==VOID||site.seen(x+DIR[d][0],z+DIR[d][1]))){const f=shell(kit,x,z,d),y=EAVE-.10;f.quad(style==='mine'?'rock':style==='dam'?'concreteWall':style==='ore'?'steel':'wood',[2,y-.22,2+out],[-2,y-.22,2+out],[-2,y,2+out],[2,y,2+out]);f.quad(style==='mine'?'rock':'concreteWall',[-2,y-.20,2+out],[2,y-.20,2+out],[2,y-.20,1.9],[-2,y-.20,1.9]);f.done();}
  // Something stands on every fifth roof that shows what lies below.
  const v=chance(kit.seed,x,z,21);if(v%5===0&&!edge.some(Boolean)||v%17===0){const y=point(0,0)[1];
    if(style==='dam'){for(const t of [-.5,.5])s.bar('steel',[t,y-.2,0],[t,y+.9,0],.13,low?5:8,.13);if(!low)for(const t of [-.5,.5])s.bar('rust',[t,y+.9,0],[t,y+1.06,0],.24,8,.05);}
    else if(style==='ore'){s.box('roofMetal',0,y+.10,0,1.5,.75,1.3,F|B|L|R|T);s.box('black',0,y+.16,0,1.1,.36,1.32,F|B);}
    else if(style==='hut'){s.bar('steel',[.3,y-.5,.2],[.3,y+1.1,.2],.10,low?5:8);s.bar('steel',[.3,y+1.12,.2],[.3,y+1.26,.2],.20,low?5:8,.03);}
    else if(!low){s.bar('wood',[-.7,y-.3,0],[0,y+2.6,.1],.07,5);s.bar('wood',[.7,y-.3,0],[0,y+2.6,.1],.07,5);s.bar('steel',[-.05,y+2.4,-.05],[.05,y+2.4,.2],.25,10,.25,3);}}
  if(style==='hut'&&!low&&v%3===0)for(const [t,u] of [[-1.1,.8],[1.2,-.9]] as const){const p=point(Math.sign(t),Math.sign(u)),q=point(0,0),w=.55;s.box('rock',t,q[1]*(1-w)+p[1]*w+.10,u,.34,.22,.28,F|B|L|R|T);}
  s.done();
}
/** The outer side of a wall behind which nobody can stand. Bays that were hollowed out bulge, and get a little roof of their own. */
export function raiseBack(kit:Kit,x:number,z:number,d:Dir){
  const site=siteOf(kit),style=site.style(x,z),house=site.at(x,z)===HOUSE,[dx,dz]=DIR[d],s=shell(kit,x,z,d),low=kit.mobile,top=EAVE,m:MaterialKey=house?({ridge:'planks',guide:'rust',summit:'concreteWall'} as const)[frontOf(site.area(x,z))]:({mine:'rock',dam:'concreteWall',ore:'roofMetal',hut:'planks'} as const)[style];
  const seen=site.seen(x+dx,z+dz),u=2.30,special=choose(site,style,x,z,d,depthOf(site,x,z,d)).special,deep=special&&special.deep>.05?2+special.deep+.12:0;
  if(style==='mine'&&!house){
    if(!seen){s.outside('rock',-2,2,-.7,top,u);s.done();return;}
    // The works lie in the hill: its foot runs out towards the terraces.
    const l=site.turn(x,z,d,-1)==='in',r=site.turn(x,z,d,1)==='in',along=d<2?z*4:x*4,sense=d===0||d===3?1:-1,n=low?2:4;
    s.sheet('rock',n,low?1:2,(i,j)=>{const q=1-i/n,f=j/(low?1:2),swell=(1-f)*.95+.10,y=-.7+f*(top+.62),t=-2+q*4,k=(i===0&&r||i===n&&l)?0:.22*rough((along+t*sense)*.8,y*1.4,x*.9+z*.4),uu=u+swell+k*(1-f*.8);return [i===0&&r?t+uu-2:i===n&&l?t-uu+2:t,y,uu];});
    s.done();return;
  }
  const l=site.turn(x,z,d,-1)==='in'?-u:-2,r=site.turn(x,z,d,1)==='in'?u:2;s.outside(m,l,r,-.7,top,u);if(!seen){s.done();return;}
  s.box(m==='planks'?'rock':'concreteWall',(l+r)/2,-.05,u+.05,r-l+.1,1.1,.10,B|T|L|R);
  if(deep&&deep>u+.1){const w=1.12,cap:MaterialKey=m==='concreteWall'?'concreteWall':'roofMetal',y=2.72;s.box(m,0,1.0,(u+deep)/2,w*2,3.4,deep-u,B|L|R);s.quad(cap,[w+.12,y-.10,deep+.14],[-w-.12,y-.10,deep+.14],[-w-.12,y+.42,u],[w+.12,y+.42,u]);for(const e of [-1,1])s.quad(m,...((e>0?[[w,y,deep],[w,y+.40,u],[w,y-.2,u],[w,y-.2,u]]:[[-w,y+.40,u],[-w,y,deep],[-w,y-.2,u],[-w,y-.2,u]]) as [P,P,P,P]));}
  else{const letter=site.letter(x,z,d);
    if(letter==='frame')for(const t of [-1.2,1.2])s.box(m==='planks'?'wood':m==='roofMetal'||m==='rust'?'steel':'concreteWall',t,(top-.6)/2,u+.08,.24,top+.6,.16,B|L|R);
    else if(letter==='special'&&style!=='dam'){s.outside('black',-.7,.7,1.25,2.25,u+.01);for(const y of [1.22,2.28])s.box('wood',0,y,u+.04,1.6,.09,.08,B|T|U);for(const t of [-.72,0,.72])s.box('wood',t,1.75,u+.04,.08,1.0,.08,B|L|R);}
    else if(style==='dam'&&!low){s.bar('rust',[-.6,.4,u+.02],[-.6,.4,u+.36],.12,7);s.outside('rust',-.68,-.50,-.7,.32,u+.012);}
    else if(!low)s.box(m==='planks'?'wood':'steel',0,2.55,u+.03,r-l,.12,.06,B|T|U);}
  s.done();
}
/** The roof of a house on a terrace, over all of its cells at once. */
export function raiseHouseRoof(kit:Kit,r:Room){
  const site=siteOf(kit),cx=(r.x1+r.x2)/2,cz=(r.z1+r.z2)/2,k=frontOf(site.area(r.x1,r.z1)),low=kit.mobile;for(let x=r.x1;x<=r.x2;x++)for(let z=r.z1;z<=r.z2;z++)if(site.at(x,z)!==HOUSE||site.covered(x,z))return;
  // An eave stands out only over open ground. Beside another roof it would come down inside that house.
  const free=(d:number)=>{const [dx,dz]=DIR[d];for(let i=dx?r.z1:r.x1;i<=(dx?r.z2:r.x2);i++){const q=dx?site.at(dx>0?r.x2+1:r.x1-1,i):site.at(i,dz>0?r.z2+1:r.z1-1);if(q!==OPEN&&q!==VOID)return .12;}return .62;};
  const long=r.x2-r.x1>=r.z2-r.z1,s=shell(kit,cx,cz,long?2:0,(r.z2-r.z1+1)*2+1),a=(long?r.x2-r.x1:r.z2-r.z1)*2+2,b=(long?r.z2-r.z1:r.x2-r.x1)*2+2;
  // Seen along the ridge: `t` runs with it. For a long room t counts down in x, for the other up in z.
  const e0=a+free(long?0:3),e1=a+free(long?1:2),f1=b+free(long?2:0),f0=b+free(long?3:1),y=EAVE-.02;
  if(k==='summit'){
    s.quad('concreteWall',[-e0,y+.30,-f0],[e1,y+.30,-f0],[e1,y+.30,f1],[-e0,y+.30,f1]);for(const [t0,t1,u,w] of [[-e0,e1,-f0,1],[-e0,e1,f1,-1]] as const)s.box('concreteWall',(t0+t1)/2,y+.24,u+w*.10,t1-t0,.62,.20,F|B|T|U);for(const [t,w] of [[-e0,1],[e1,-1]] as const)s.box('concreteWall',t+w*.10,y+.24,(f1-f0)/2,.20,.62,f0+f1,L|R|T|U);
    dome(kit,s,chance(kit.seed,r.x1,r.z1,4),y+.30,Math.min(a,b)*.62);s.done();return;
  }
  const m:MaterialKey=k==='ridge'?'planks':'roofMetal',slope=k==='ridge'?.50:.34,rise=b*slope,ridge=y+rise,n=Math.max(1,Math.round((e0+e1)/4));
  for(let i=0;i<n;i++){const t0=-e0+(e0+e1)*i/n,t1=-e0+(e0+e1)*(i+1)/n,drop=(f:number)=>ridge-f*slope;
    s.quad(m,[t0,drop(f0),-f0],[t1,drop(f0),-f0],[t1,ridge,0],[t0,ridge,0]);s.quad(m,[t0,ridge,0],[t1,ridge,0],[t1,drop(f1),f1],[t0,drop(f1),f1]);
    // Underneath, where the eaves stand out over whoever waits at the door.
    s.quad(m,[t0,drop(b)-.05,-b],[t1,drop(b)-.05,-b],[t1,drop(f0)-.05,-f0],[t0,drop(f0)-.05,-f0]);s.quad(m,[t0,drop(f1)-.05,f1],[t1,drop(f1)-.05,f1],[t1,drop(b)-.05,b],[t0,drop(b)-.05,b]);}
  const beam=CORNER[k],mid=(e1-e0)/2,w=e0+e1;for(const [f,sgn] of [[f0,-1],[f1,1]] as const)s.box(beam,mid,ridge-f*slope-.05,sgn*f,w,.16,.05,F|B|U|T);s.box(beam,mid,ridge+.03,0,w,.10,.30,F|B|T);
  for(const e of [-1,1]){const t=e*(a+.02),q:P[]=[[t,y-.12,-b-.05],[t,y-.12,b+.05],[t,ridge,0]];s.quad(m,...((e>0?[q[0],q[1],q[2],q[2]]:[q[1],q[0],q[2],q[2]]) as [P,P,P,P]));
    const o=e>0?e1:-e0;for(const sgn of [-1,1]){const f=sgn<0?f0:f1,p:P[]=[[o,ridge-f*slope-.13,sgn*f],[o,ridge-.13,0],[o,ridge+.03,0],[o,ridge-f*slope+.03,sgn*f]];s.quad(beam,...((e*sgn<0?p:[p[1],p[0],p[3],p[2]]) as [P,P,P,P]));}
    if(!low){s.box(beam,t+e*.03,y+rise*.42,0,.05,.55,.62,(e>0?R:L)|T|F|B);s.box('black',t+e*.06,y+rise*.42,0,.02,.40,.46,e>0?R:L);}}
  if(k==='ridge'){for(let i=0;i<(low?4:14);i++){const v=chance(kit.seed,r.x1*3+i,r.z1,6),t=-e0+.5+(v%97)/97*(w-1),u=((v>>>8)%91/91-.5)*2*(b-.4);s.box('rock',t,ridge-Math.abs(u)*slope+.08,u,.30+(v&3)*.05,.20,.28,F|B|L|R|T);}s.bar('steel',[a*.45,ridge-1.2,.9],[a*.45,ridge+.95,.9],.10,low?5:8);s.bar('steel',[a*.45,ridge+.98,.9],[a*.45,ridge+1.12,.9],.20,low?5:8,.03);}
  else{const l=a*.55;s.box('roofMetal',0,ridge+.24,0,l*2,.52,1.1,F|B|L|R|T);s.box('black',0,ridge+.26,0,l*2-.3,.26,1.12,F|B);s.box('steel',0,ridge+.52,0,l*2+.3,.06,1.5,SHOWN|B);}
  s.done();
}
/** 観測所: half a globe of iron with a slit that has been left open, or a mast where there is no dome. */
function dome(kit:Kit,s:ReturnType<typeof shell>,v:number,y:number,r:number){
  const low=kit.mobile;
  if(v%3===0){s.bar('steel',[0,y,0],[0,y+5.2,0],.09,low?5:8,.04);for(const h of [2.2,3.6])s.bar('steel',[-.9,y+h,0],[.9,y+h,0],.02,4);if(!low)for(const [t,u] of [[-2.4,-2],[2.4,-2],[0,2.6]] as const)s.bar('steel',[0,y+4.2,0],[t,y,u],.012,4);s.box('steel',.9,y+.45,.9,1.1,.9,.8,F|B|L|R|T);return;}
  const n=low?10:18,m=low?3:5,wall=.55;s.bar('concreteWall',[0,y,0],[0,y+wall,0],r,n);
  s.sheet('roofMetal',n,m,(i,j)=>{const g=i/n*Math.PI*2,e=j/m*Math.PI/2;return [Math.cos(g)*Math.cos(e)*r*.98,y+wall+Math.sin(e)*r*.98,Math.sin(g)*Math.cos(e)*r*.98];},undefined,(p)=>[(p[0]+p[2])*.42,p[1]*.42]);
  const q=(e:number,w:number):P=>[w,y+wall+Math.sin(e)*r*1.01,-Math.cos(e)*r*1.01];for(let i=0;i<4;i++){const a=.25+i*.32,b=a+.32;s.quad('black',q(a,-.26),q(a,.26),q(b,.26),q(b,-.26));}
}

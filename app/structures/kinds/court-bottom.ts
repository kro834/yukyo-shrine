import type {Kit} from '../../build-kit.ts';
import {bench,type P3} from '../joinery.ts';
import type {Placed,Skin} from '../types.ts';
import {Below,DROWNED,SIDES,WATER,bellRule,createPond,face,over,shift,stick,under,type CourtView,type Flame,type Hours,type Paint,type Rgb,type Side} from '../water.ts';
import type {Court,CourtSite} from './court.ts';
import {bank,causeway,depth,pondOf,wayOf} from './court-tower.ts';

/** Height of the drowned garden. The ridge of the house comes to three metres under the boards. */
export const BED=-7.5;
const RIDGE=4.5;
const MOSS:Rgb=[.10,.13,.075],SAND:Rgb=[.21,.21,.165],SLAB:Rgb=[.36,.37,.33],TILE:Rgb=[.19,.215,.22],TIMBER:Rgb=[.20,.14,.092],PLASTER:Rgb=[.40,.40,.35],LEAF:Rgb=[.065,.10,.052],MAT:Rgb=[.34,.31,.19],PAPER:Rgb=[.55,.50,.40],LACQUER:Rgb=[.26,.055,.035],BOWL:Rgb=[.62,.60,.54];
const LAMPLIGHT:Rgb=[1.9,.86,.30];
/** While the lamp in the house burns; after the third bell nobody has turned it out, it is only no longer lit. */
const LIT:Hours=[0,2];

/** Four walls and a lid, the shape of nearly everything that stands in a garden. */
const chest=(b:Below,x:number,z:number,w:number,d:number,h0:number,h1:number,batter=0)=>{
  const at=(a:number,h:number,c:number):P3=>[x+a,h,z+c],[p,q,r,s]=[w/2,d/2,w/2-batter,d/2-batter];
  b.quad(at(-p,h0,q),at(p,h0,q),at(r,h1,s),at(-r,h1,s));b.quad(at(p,h0,-q),at(-p,h0,-q),at(-r,h1,-s),at(r,h1,-s));
  b.quad(at(p,h0,q),at(p,h0,-q),at(r,h1,-s),at(r,h1,s));b.quad(at(-p,h0,-q),at(-p,h0,q),at(-r,h1,s),at(-r,h1,-s));b.quad(at(-r,h1,s),at(r,h1,s),at(r,h1,-s),at(-r,h1,-s));
};
type Garden={rows:number;fine:boolean;random:()=>number;/** middle of the house */hx:number;hz:number;/** middle of the gate */gx:number;gz:number};
// The front faces whoever comes in, and the house stands as far north as the pond lets it: from the place where the night begins the edge
// of the boards hides everything steeper than 23°, and nearer than this its lit front lay behind them.
export const gardenOf=(rows:number,fine:boolean,random:()=>number):Garden=>{const {north,south}=pondOf(rows);return {rows,fine,random,hx:-2.3,hz:north+3.6,gx:4.3,gz:south-2.6};};
/** Half length and half depth of the house, floor, lintel, eave. */
const L=3.3,W=2.6,FLOOR=.5,HEAD=2.35,EAVE=2.8;
const doorFlame=(g:Garden):Flame=>[g.hx+2.64,1.35,g.hz+W+.3,[1.3,.58,.20]],frontFlame=(g:Garden):Flame=>[g.hx,1.5,g.hz+W+.2,[2.2,1,.35]],eastFlame=(g:Garden):Flame=>[g.hx+L+.25,1.5,g.hz+.4,[1.1,.5,.17]],gateFlame=(g:Garden):Flame=>[g.gx-.95,1.75,g.gz-.35,[1.5,.72,.27]];
/** Whatever lies near the door or the gate is there once for every hour: the light on it is painted, not cast. */
function byHour(b:Below,g:Garden,near:(f:Flame)=>boolean,paint:Paint,lay:()=>void){
  const always=[frontFlame(g),eastFlame(g)],door=doorFlame(g),gate=gateFlame(g),d=near(door),t=near(gate);
  const once=(show:Hours,flames:readonly Flame[])=>{b.light(flames).use({...paint,show,burn:LIT});lay();};
  if(!d&&!t){once([0,3],always);return;}
  if(d)once([0,0],always);else once([0,1],always);if(d)once(t?[1,1]:[1,3],[...always,door]);if(t)once([2,3],[...always,...(d?[door]:[]),gate]);
}
/** Moss and raked sand, a little uneven, and the walls of whatever was filled with water here. */
function ground(b:Below,g:Garden){
  const {south}=pondOf(g.rows),nx=g.fine?14:8,nz=Math.round(nx*south/10),w=20/nx,d=2*south/nz,swell=(x:number,z:number)=>.10*Math.sin(x*.9+z*.35)+.07*Math.sin(z*1.3-x*.5)-.02;
  // Straight under the way there is swept sand, wide enough to show that it was a garden.
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=-10+i*w,z=-south+j*d,mx=x+w/2,mz=z+d/2,sand=mx>-1.9&&mx<3.2||Math.abs(mz-(g.hz+W+1.6))<1.3&&mx<3,at=(a:number,c:number):P3=>[a,Math.abs(a-g.hx)<L+.4&&Math.abs(c-g.hz)<W+.9?0:swell(a,c),c];
    byHour(b,g,f=>Math.hypot(f[0]-mx,f[2]-mz)<2.6,{rgb:sand?SAND:MOSS,open:.9,even:true},()=>b.quad(at(x,z+d),at(x+w,z+d),at(x+w,z),at(x,z)));
  }
  b.light([]);SIDES.forEach((f,i)=>{const out=i&1?10:south,long=i&1?south:10,high=WATER-BED;
    for(let u=-long;u<long-.1;u+=4)for(const [h0,h1,c] of g.fine?[[-.3,2.4,.62],[2.4,4.9,.8],[4.9,high+.1,1.1]] as const:[[-.3,high+.1,.85]] as const){b.use({rgb:[.14*c,.17*c,.155*c],open:.8});face(b,f,u,u+4,h0,h1,-out);}});
}
/** Slabs from the gate, under the visitor's feet and on to the veranda. */
function path(b:Below,g:Garden){
  const steps=g.fine?17:11,ends=[[g.gx,g.gz-.6],[1.4,g.gz-2.6],[g.hx+2.2,g.hz+W+2.6],[g.hx+.2,g.hz+W+1.25]] as const;
  for(let i=0;i<steps;i++){
    const t=i/(steps-1),s=1-t,k=[s*s*s,3*s*s*t,3*s*t*t,t*t*t],x=ends.reduce((n,e,j)=>n+e[0]*k[j],0)+.12*(g.random()-.5),z=ends.reduce((n,e,j)=>n+e[1]*k[j],0)+.12*(g.random()-.5),r=.30+.07*g.random(),a=g.random()*3,sides=g.fine?6:4;
    const at=(n:number,o:number,h:number):P3=>{const w=a-n*2*Math.PI/sides;return [x+Math.cos(w)*o*(1+.12*Math.sin(n*2.3+i)),h,z+Math.sin(w)*o*(1+.12*Math.sin(n*2.3+i))];};
    byHour(b,g,f=>Math.hypot(f[0]-x,f[2]-z)<2.2,{rgb:SLAB,open:1},()=>{for(let n=0;n+2<sides;n+=2)b.quad(at(0,r,.15),at(n+1,r,.15),at(n+2,r,.15),at((n+3)%sides,r,.15));});
  }
}
function house(b:Below,g:Garden){
  const {fine,hx,hz,random}=g,inside:Flame=[hx,1.95,hz+W-1.25,LAMPLIGHT],near=[frontFlame(g),eastFlame(g)],sides=SIDES.map(f=>shift(f,hx,hz)),half=[L,W,L,W],out=[W,L,W,L];
  const paint=(rgb:Rgb,open=.35,more:Partial<Paint>={})=>b.use({rgb,open,burn:LIT,...more});
  // ---- plinth, veranda boards, posts and walls ----
  b.light(near);
  sides.forEach((f,i)=>{const w=half[i],o=out[i],front=i<2;
    paint(TIMBER,.7);stick(b,f,-w-(front&&i===0?.0:0),w+(front?.75:0),FLOOR-.16,FLOOR-.04,o,o+(front?.75:.12),'ft');
    for(let k=0;k<=5;k++){const u=-w+2*w*k/5;stick(b,f,u-.06,u+.06,FLOOR,EAVE,o-.05,o+.06,fine&&front?'fs':'f');}
    paint(TIMBER,.4);stick(b,f,-w,w,HEAD,HEAD+.14,o-.05,o+.05,'f');paint(PLASTER);face(b,f,-w,w,HEAD+.14,EAVE+.1,o);
    if(i>1){paint(PLASTER);face(b,f,-w,w,FLOOR+.7,HEAD,o);paint(TIMBER);face(b,f,-w,w,FLOOR,FLOOR+.7,o+.01);}
  });
  const [south,east]=sides,bay=2*L/5,shoji=(f:Side,u0:number,u1:number,o:number,glow:Rgb,show:Hours=[0,3])=>{
    paint(PAPER,.3,{glow,lamp:.35,show});face(b,f,u0,u1,FLOOR+.38,HEAD,o);paint(TIMBER,.3,{show});face(b,f,u0,u1,FLOOR,FLOOR+.38,o+.005);
    const n=fine?4:2;for(let k=0;k<=n;k++){const u=u0+(u1-u0)*k/n;face(b,f,u-.014,u+.014,FLOOR+.38,HEAD,o+.012);}if(fine)for(let k=1;k<4;k++){const h=FLOOR+.38+(HEAD-FLOOR-.38)*k/4;face(b,f,u0,u1,h-.010,h+.010,o+.014);}
  };
  // South: a boarded bay, paper, two bays standing open, and the door that opens after the first bell.
  paint(TIMBER);face(b,south,-L,-L+bay,FLOOR,HEAD,W);shoji(south,-L+bay,-L+2*bay,W-.02,[.80,.36,.125]);shoji(south,L-bay,L,W-.02,[.62,.27,.09],[0,0]);
  shoji(south,L-2*bay+.06,L-bay+.06,W-.07,[.62,.27,.09],[1,3]);
  // East: the lit window beside the way, low as in a room where people sit on the floor.
  paint(PLASTER);face(b,east,-W,W,FLOOR,FLOOR+.35,L);face(b,east,-W,-W+1.2,FLOOR+.35,HEAD,L);face(b,east,W-1.6,W,FLOOR+.35,HEAD,L);
  paint(PAPER,0,{glow:[1.15,.50,.165],lamp:.5});face(b,east,-W+1.2,W-1.6,FLOOR+.35,HEAD,L-.04);paint(TIMBER);
  for(let k=0;k<=(fine?6:3);k++){const u=-W+1.2+2.4*k/(fine?6:3);face(b,east,u-.018,u+.018,FLOOR+.35,HEAD,L-.01);}for(const h of fine?[1.15,1.45,1.75,2.05]:[1.6])face(b,east,-W+1.2,W-1.6,h-.012,h+.012,L-.005);
  // ---- the room ----
  b.light([inside]);const x0=hx-L+bay,x1=hx+L-.1,z0=hz-.6,z1=hz+W;
  paint(MAT,0);for(let k=0;k<4;k++){const a=x0+(x1-x0)*k/4,c=x0+(x1-x0)*(k+1)/4;b.quad([a+.02,FLOOR,z1],[c-.02,FLOOR,z1],[c-.02,FLOOR,z0],[a+.02,FLOOR,z0]);}
  paint(PLASTER,0);b.quad([x0,FLOOR,z0],[x1,FLOOR,z0],[x1,HEAD+.1,z0],[x0,HEAD+.1,z0]);b.quad([x0,FLOOR,z1],[x0,FLOOR,z0],[x0,HEAD+.1,z0],[x0,HEAD+.1,z1]);b.quad([x1,FLOOR,z0],[x1,FLOOR,z1],[x1,HEAD+.1,z1],[x1,HEAD+.1,z0]);
  // The table is laid for four. One cushion lies a little further off than the others.
  const tx=hx,tz=hz+W-1.05;paint(LACQUER,0);chest(b,tx,tz,1.0,.82,FLOOR+.26,FLOOR+.33);
  for(const [dx,dz,far] of [[-.34,0,.1],[.34,0,.1],[0,-.27,.1],[0,.27,.45]] as const){
    const n=Math.hypot(dx,dz);paint(BOWL,0);chest(b,tx+dx,tz+dz,.13,.13,FLOOR+.33,FLOOR+.40,-.02);if(fine){paint(LACQUER,0);chest(b,tx+dx*.82+.12*(dz?1:0),tz+dz*.82+.12*(dx?1:0),.10,.10,FLOOR+.33,FLOOR+.39,-.015);}
    paint([.11,.13,.21],0);chest(b,tx+dx/n*(.68+far),tz+dz/n*(.60+far),.50,.50,FLOOR,FLOOR+.07,.04);}
  paint(BOWL,0);chest(b,tx,tz,.20,.20,FLOOR+.33,FLOOR+.47,.02);
  paint(PAPER,0,{glow:[2.0,.96,.35],lamp:.9});chest(b,tx,tz,.36,.36,1.72,1.92,.07);under(b,shift(SIDES[0],tx,tz),-.18,.18,-.18,.18,1.72);
  // ---- roof: two slopes, ribs of round tiles; some have slid down in the current and left dark lanes ----
  const e=W+.85,l=L+.75,slope=(z:number,h=0):number=>RIDGE-.12-(RIDGE-.12-EAVE)*Math.abs(z)/e+h;b.light([]);
  for(const s of [1,-1]){
    const at=(u:number,z:number,h=0):P3=>[hx+u*s,slope(z,h),hz+z*s];
    paint([TILE[0]*.62,TILE[1]*.62,TILE[2]*.62],1);const n=fine?6:2;for(let k=0;k<n;k++){const z0=e*(k+1)/n,z1=e*k/n;b.quad(at(-l,z0),at(l,z0),at(l,z1),at(-l,z1));}
    const ribs=fine?25:13;for(let k=0;k<=ribs;k++){const u=-l+.06+(2*l-.12)*k/ribs,from=random()<.86?0:e*(.25+.5*random()),r=fine?.075:.10;paint(TILE,1);b.quad(at(u-r,e+.03,.015),at(u,e+.03,.095),at(u,from,.095),at(u-r,from,.015));b.quad(at(u,e+.03,.095),at(u+r,e+.03,.015),at(u+r,from,.015),at(u,from,.095));}
    paint(TIMBER,.5);b.light(near);b.quad(at(l,e,-.14),at(-l,e,-.14),at(-l,W-.1,-.14),at(l,W-.1,-.14));b.quad(at(-l,e,-.14),at(l,e,-.14),at(l,e),at(-l,e));b.light([]);
    // Bargeboard and gable at one end each; the other slope draws the other end.
    for(const q of [1,-1]){paint(TIMBER,.8);const o=(z:number,h:number):P3=>[hx+q*l,slope(z,h),hz+z*s];if(q*s>0)b.quad(o(e,-.2),o(0,-.2),o(0,.06),o(e,.06));else b.quad(o(0,-.2),o(e,-.2),o(e,.06),o(0,.06));}
  }
  paint(PLASTER,.6);for(const q of [1,-1]){const x=hx+q*L,a:P3=[x,EAVE,hz+W*q],c:P3=[x,EAVE,hz-W*q],t:P3=[x,RIDGE-.3,hz];b.quad(a,c,t,t);}
  paint(TILE,1);chest(b,hx,hz,2*l,.34,RIDGE-.18,RIDGE+.10,.06);for(const q of [1,-1])chest(b,hx+q*l,hz,.16,.52,RIDGE-.30,RIDGE+.30,.05);
}
/** Gate with its small roof and lamp, hedge, lantern of stone, and a pine that has kept only its branches. */
function around(b:Below,g:Garden){
  const {gx,gz,fine,random}=g,{south}=pondOf(g.rows),lamp=gateFlame(g),night=(rgb:Rgb,open=1,more:Partial<Paint>={})=>b.use({rgb,open,burn:[2,2],...more});
  b.light([lamp]);night(TIMBER);for(const s of [-1,1]){chest(b,gx+s*.95,gz,.17,.17,0,2.2);if(fine)chest(b,gx+s*.95,gz-.55,.12,.12,0,1.5);}
  chest(b,gx,gz,2.5,.16,1.98,2.16);
  for(const s of [1,-1]){const at=(u:number,z:number,h:number):P3=>[gx+u*s,h,gz+z*s];night(TILE);b.quad(at(-1.5,.68,2.22),at(1.5,.68,2.22),at(1.5,0,2.66),at(-1.5,0,2.66));night(TIMBER,.4);b.quad(at(1.5,.68,2.16),at(-1.5,.68,2.16),at(-1.5,0,2.16),at(1.5,0,2.16));face(b,shift(SIDES[s>0?0:2],gx,gz),-1.5,1.5,2.14,2.24,.68);
    if(fine)for(let k=0;k<=9;k++){const u=-1.44+.32*k;night(TILE);b.quad(at(u-.06,.70,2.23),at(u,.70,2.29),at(u,0,2.73),at(u-.06,0,2.67));b.quad(at(u,.70,2.29),at(u+.06,.70,2.23),at(u+.06,0,2.67),at(u,0,2.73));}}
  // One leaf of the gate stands open, inward.
  night(TIMBER,.6,{both:true});b.quad([gx+.86,.12,gz],[gx+.62,.12,gz-.84],[gx+.62,1.8,gz-.84],[gx+.86,1.8,gz]);
  night(PAPER,.8,{show:[0,1]});chest(b,lamp[0],lamp[2]+.05,.22,.22,1.45,1.82);night(PAPER,0,{show:[2,3],glow:[2.0,.98,.38],lamp:.9});chest(b,lamp[0],lamp[2]+.05,.22,.22,1.45,1.82);
  const step=fine?.95:1.7,hedge=(x0:number,z0:number,x1:number,z1:number)=>{const far=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(far/step)),alongX=Math.abs(x1-x0)>Math.abs(z1-z0);
    for(let i=0;i<n;i++){const t=(i+.5)/n,h=1.0+.28*random(),w=.62+.22*random(),k=far/n+.04;night(LEAF);chest(b,x0+(x1-x0)*t+.1*(random()-.5),z0+(z1-z0)*t+.1*(random()-.5),alongX?k:w,alongX?w:k,-.1,h,.10);}};
  hedge(-9.2,gz+.1,gx-1.25,gz+.1);hedge(gx+1.25,gz+.1,9.0,gz+.1);hedge(9.0,gz-.4,9.0,-south+1.2);
  // Stone lantern beside the path; nobody ever lights this one.
  const sx=2.75,sz=g.hz+1.1;b.light([]);night(SLAB);chest(b,sx,sz,.62,.62,0,.22,.05);chest(b,sx,sz,.24,.24,.22,1.05,.02);chest(b,sx,sz,.50,.50,1.05,1.18,-.04);chest(b,sx,sz,.34,.34,1.18,1.52);chest(b,sx,sz,.86,.86,1.52,1.80,.34);
  tree(b,5.9,g.hz+1.6,fine);
}
/** Bare limbs that reach almost to the surface: from the way they are the nearest thing down there. */
function tree(b:Below,x:number,z:number,fine:boolean){
  b.use({rgb:[.17,.15,.115],open:1});const limb=(a:P3,c:P3,r0:number,r1:number)=>{
    const at=(p:P3,r:number,k:number):P3=>{const w=-k*Math.PI*2/3;return [p[0]+Math.cos(w)*r,p[1],p[2]+Math.sin(w)*r];};for(let k=0;k<3;k++)b.quad(at(a,r0,k),at(a,r0,k+1),at(c,r1,k+1),at(c,r1,k));};
  const trunk:P3[]=[[x,-.1,z],[x-.25,1.5,z+.12],[x+.15,2.9,z-.10],[x-.35,4.2,z+.22],[x-.10,5.4,z+.05],[x-.45,6.3,z+.18]];for(let i=0;i<5;i++)limb(trunk[i],trunk[i+1],.24-.042*i,.20-.042*i);
  const arms=fine?11:5;for(let i=0;i<arms;i++){const s=1+3.7*(i+.5)/arms,k=Math.floor(s),t=s-k,p=trunk[k],q=trunk[k+1],o:P3=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t],a=i*2.4,r=2.1-.13*i,m:P3=[o[0]+Math.cos(a)*r*.6,o[1]+.10,o[2]+Math.sin(a)*r*.6],e:P3=[o[0]+Math.cos(a+.35)*r,o[1]+.52,o[2]+Math.sin(a+.35)*r];
    limb(o,m,.075,.05);limb(m,e,.05,.012);if(fine)limb(m,[m[0]+Math.cos(a-.8)*r*.4,m[1]+.36,m[2]+Math.sin(a-.8)*r*.4],.038,.010);}
}
export function* sinkHouse(rows:number,skin:Pick<Skin,'fine'|'random'>):Generator<void,Below>{
  const b=new Below(false,DROWNED,skin.random,BED),g=gardenOf(rows,skin.fine,skin.random);
  ground(b,g);yield;path(b,g);house(b,g);yield;around(b,g);return b;
}
/** Above the water there is a landing stage of steel and one work lamp, teal as everything down here. */
function* landing(kit:Kit,p:Placed,skin:Skin){
  yield* bank(kit,p,skin,{stake:'steel',line:'steel',paper:false});
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),{south}=pondOf(depth(p)),x=-1.62,z=south-.30;
  b.box(x,.95,z,.07,2.2,.07,'steel');b.beam([x,2.02,z],[x+.42,2.02,z],.05,.05,'steel');b.box(x+.36,1.93,z,.22,.10,.16,'steel');b.box(x+.36,1.865,z,.17,.03,.12,'light');b.fixture(x+.36,1.80,z,'#7fd8cc',3);b.done();
}
const bottom:Court={
  name:'水底の家',plan:causeway(4),plans:[causeway(5),causeway(4)],top:3,tris:{high:4600,phone:2200,crown:0},
  mark:['............','.##...##....','#..#.#..#..#','....#....##.','............','.....##.....','...######...','.##########.','...#....#...','...#.##.#...','...#.##.#...','............'],
  build:landing,rule:bellRule,
  *view(o:CourtSite):Generator<void,CourtView>{
    const rows=depth(o.placed),{south,north,mid}=pondOf(rows),b=yield* sinkHouse(rows,o);
    return createPond({...o,look:'clear',below:b.build(),half:10,south,north,way:wayOf(rows),tint:[.0010,.0085,.0072],deep:[.0010,.0068,.0062],thick:.10,shine:[.020,.070,.066],moon:0,murk:[0,mid+1,5.5,8]});
  },
};
export default bottom;

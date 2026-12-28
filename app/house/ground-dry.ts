import * as THREE from 'three';
import {DIR,type Garden} from '../corridor-plans.ts';
import {leafCard} from '../garden-materials.ts';
import {seededRandom} from '../seeded-random.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {boulder,limb,set,turned} from './court-shapes.ts';
import {lanternPlace} from './ground-lantern.ts';
import {Sheet,chance,dealt,joined,squaresOf,survey,type Plot} from './ground-plan.ts';
import {flag} from './ground-water.ts';
/** Gardens that somebody still sweeps: moss with a drain of gravel under the eaves, a stone with a rope, a basin with its
 * ladle, and the one garden of エラー that is everywhere. */
const GROUND=0x39c70b,THINGS=0x64e2d9,/** The same number in every world and every garden: the stone of エラー has one shape. */ONE=0x15a3;
type Swell=(x:number,z:number)=>number;
type Yard={kit:Kit;garden:Garden;plots:readonly Plot[];/** Metres to the rim, 0 outside, up to 5. */clear:Swell;/** Height of the ground. */rise:Swell;/** The freest place in the middle. */heart:{x:number;z:number};random:()=>number;turf:MaterialKey;edging:MaterialKey;/** Plants grow here. */green:boolean};
const smooth=(t:number)=>{const v=Math.max(0,Math.min(1,t));return v*v*(3-2*v);};
export function yardOf(kit:Kit,garden:Garden):Yard|null{
  const map=survey(kit.layout),plots=(map.of.get(garden.id)??[]).filter(p=>!p.bridge);if(!plots.length)return null;
  const own=new Set(plots.map(p=>p.x+','+p.z)),memo=new Map<number,number>();
  const clear=(x:number,z:number)=>{
    const id=Math.round(x*16)*8192+Math.round(z*16),old=memo.get(id);if(old!==undefined)return old;const cx=Math.round(x/4),cz=Math.round(z/4);let best=5;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(!own.has((cx+i)+','+(cz+j)))best=Math.min(best,Math.hypot(Math.max(0,Math.abs(x-(cx+i)*4)-2),Math.max(0,Math.abs(z-(cz+j)*4)-2)));
    memo.set(id,best);return best;};
  const random=dealt(kit,GROUND,garden.id),mx=plots.reduce((n,p)=>n+p.x*4,0)/plots.length,mz=plots.reduce((n,p)=>n+p.z*4,0)/plots.length;
  const heart=plots.flatMap(p=>[[0,0],[-2,0],[0,-2],[-2,-2]].map(([a,b])=>({x:p.x*4+a,z:p.z*4+b}))).reduce((a,b)=>{const v=(s:{x:number;z:number})=>Math.min(4,clear(s.x,s.z))-.03*Math.hypot(s.x-mx,s.z-mz);return v(b)>v(a)+1e-9?b:a;});
  // Two swellings, one broad and one steep, never in the middle: there stands what the garden is about.
  const mounds=[0,1].map(k=>{const p=plots[Math.floor(random()*plots.length)],r=k?1.5+random()*.4:1.9+random()*1.1,h=k?.26+random()*.09:.18+random()*.1;return {x:p.x*4+(random()-.5)*1.6,z:p.z*4+(random()-.5)*1.6,r,h};});
  const rise=(x:number,z:number)=>{
    const rim=smooth((clear(x,z)-DRAIN)/1.1);if(rim<=0)return 0;let y=0;for(const m of mounds)y=Math.max(y,m.h*smooth(1.25-1.25*Math.hypot(x-m.x,z-m.z)/m.r));
    return Math.min(.35,(y+(kit.mobile||kit.circus?0:.045*(1+Math.sin(x*1.7+z*.6)*Math.cos(z*1.3-x*.5))))*rim);};
  const outside=!garden.sky||kit.circus;
  return {kit,garden,plots,clear,rise,heart,random,turf:kit.circus?'earth':'moss',edging:kit.circus?'circusPaint':'stone',green:!outside};
}
/** Breadth of the gravel into which the rain runs off the eaves. */
const DRAIN=1;
/** Moss inside, gravel along every wall that has a roof, small stones between the two. */
export function* raiseTurf(yard:Yard):Generator<void>{
  const {kit,plots,rise,turf}=yard,map=survey(kit.layout),gravel=new Map<string,readonly [number,number]>(),soft=new Map<string,readonly [number,number]>(),fine=!kit.mobile;
  kit.level(plots[0].level);
  // Which of the four quarters of the rim lie below a roof, corners round the house included.
  const roofed=(x:number,z:number)=>{const c=kit.layout.grid.get(x+','+z);return !!c&&!map.at(x,z)&&c.section!=='structure';};
  for(const p of plots)for(const [i,j] of squaresOf(p,1)){
    const x=i+.5,z=j+.5,sx=x-p.x*4,sz=z-p.z*4,ex=Math.abs(sx)>1?Math.sign(sx):0,ez=Math.abs(sz)>1?Math.sign(sz):0;
    const drained=!kit.circus&&(ex&&roofed(p.x+ex,p.z)||ez&&roofed(p.x,p.z+ez)||ex&&ez&&roofed(p.x+ex,p.z+ez));(drained?gravel:soft).set(i+','+j,[i,j]);
  }
  const flat=new Sheet();for(const r of joined(gravel.values(),1)){flat.level(r,0);flat.into(kit,'gravel');}yield;
  // Ground that bends is cut into metres, on a phone only where it does bend.
  const level:(readonly [number,number])[]=[];
  for(const p of plots){
    const s=new Sheet(),known=new Map<string,number>(),at=(x:number,z:number)=>{const k=x+','+z;let n=known.get(k);if(n===undefined){const e=.25,dx=(rise(x+e,z)-rise(x-e,z))/(2*e),dz=(rise(x,z+e)-rise(x,z-e))/(2*e),l=Math.hypot(dx,1,dz);known.set(k,n=s.point(x,rise(x,z),z,-dx/l,1/l,-dz/l));}return n;};
    const mine=[...squaresOf(p,1)].filter(([i,j])=>soft.has(i+','+j)),bent=fine&&!kit.circus||mine.some(([i,j])=>rise(i,j)+rise(i+1,j)+rise(i,j+1)+rise(i+1,j+1)>.012);
    if(!bent){level.push(...mine);continue;}for(const [i,j] of mine)s.face(at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j));s.into(kit,turf);yield;
  }
  for(const r of joined(level,1)){flat.level(r,0);flat.into(kit,turf);}yield;
  yield* edging(yard,gravel,soft);
}
/** The stones between moss and gravel, every one a little higher or lower than the last. A phone gets the top and the side toward the gravel: from over a rail nobody sees more. */
function* edging({kit,edging:key,plots}:Yard,gravel:ReadonlyMap<string,unknown>,soft:ReadonlyMap<string,readonly [number,number]>):Generator<void>{
  const plain=kit.mobile,runs=new Map<string,number[]>();for(const [i,j] of soft.values())for(const [dx,dz] of DIR)if(gravel.has((i+dx)+','+(j+dz))){const k=[dx?'z':'x',dx?i+(dx+1)/2:j+(dz+1)/2,dx+dz].join(),l=runs.get(k);if(l)l.push(dx?j:i);else runs.set(k,[dx?j:i]);}
  kit.air='garden';let n=0;
  for(const [k,list] of runs){
    const [axis,line,way]=k.split(','),c=+line,alongX=axis==='x',v=list.sort((a,b)=>a-b),outer=alongX?(+way>0?PZ:NZ):+way>0?PX:NX;
    for(let i=0;i<v.length;){
      const most=plain?6:4+Math.floor(chance(c,v[i])*2.4);let m=1;while(m<most&&v[i+m]===v[i]+m)m++;const a=v[i],mid=a+m/2,h=.05+chance(c,a,2)*.035,first=v[i-1]!==a-1,last=v[i+m]!==a+m,more=alongX?.06:-.06,x1=a-(first?more:0),x2=a+m+(last?more:0),w=x2-x1;
      const faces=plain?PY|outer:PY|(alongX?PZ|NZ:PX|NX)|(first?alongX?NX:NZ:0)|(last?alongX?PX:PZ:0);
      kit.box(alongX?(x1+x2)/2:c,h/2-.04,alongX?c:(x1+x2)/2,alongX?w:.12,h+.08,alongX?.12:w,key,faces);i+=m;
    }
    if(++n%6===0)yield;
  }
  kit.air=null;kit.level(plots[0].level);yield;
}
/** The fronds of a fern lean outward from one root, or crossed cards would stand there like a small fir tree; grass stands upright. */
export function* tuft(kind:'fern'|'grass',w:number,h:number,yaw:number,cards:number,lean=kind==='fern'?.95:0):Generator<THREE.BufferGeometry>{
  for(let i=0;i<cards;i++)yield leafCard(kind,w,h*(1-(i*2%3)*.12)).rotateX(lean?lean+(i%2?.2:-.2):0).rotateY(yaw+i*(lean?2:1)*Math.PI/cards+(lean?(i%3)*.17:0));
}
const leaf=({kit,rise}:Yard,kind:'fern'|'grass',x:number,z:number,w:number,h:number,yaw:number,cards:number)=>{for(const g of tuft(kind,w,h,yaw,cards))kit.add(set(g,x,rise(x,z)-.03,z),'foliage');};
/** Ferns, tufts and stray stones: along walls and in corners, where a broom does not reach. */
export function* raiseWeeds(yard:Yard,share:number):Generator<void>{
  const {kit,plots,clear,green,random}=yard,map=survey(kit.layout),outer=kit.stage==='outer';if(outer)share*=.57;kit.level(plots[0].level);
  for(const p of plots)for(let i=0;i<(outer?3:2);i++){
    const a=random(),b=random(),c=random(),d=random(),x=p.x*4-1.9+a*3.8,z=p.z*4-1.9+b*3.8,rim=clear(x,z);if(c>share*(kit.mobile?.5:1))continue;
    const near=[0,1,2,3].some(e=>{const s=map.side(p,e as 0|1|2|3);return (s==='mass'||s==='grove')&&(x-p.x*4)*DIR[e][0]+(z-p.z*4)*DIR[e][1]>.4;});if(!near&&rim<1.25||rim<.25)continue;
    kit.air='garden';
    if(green&&d<.78){const h=outer?.35+d*.45:.3+d*.35;leaf(yard,outer||d<.2?'grass':'fern',x,z,outer?h*1.1:.26+d*.2,h*1.2,a*6,outer||d<.2?kit.mobile?1:2:kit.mobile?2:4);}
    else{const w=.22+a*.3;kit.add(set(boulder(w,.08+b*.14,w*.8,random,kit.mobile?5:6,2),x,yard.rise(x,z)-.02,z,d*6),'stone');}
    kit.air=null;
  }
  yield;
}
/** One upright stone, a head lower than a child, with a rope round it. */
export function* raiseStanding(yard:Yard):Generator<void>{
  const {kit,heart:{x,z},rise}=yard,random=dealt(kit,THINGS,yard.garden.id),y=rise(x,z)-.03,fine=!kit.mobile;kit.level(yard.plots[0].level);kit.air='garden';
  if(kit.circus)podium(kit,x,y,z,random);
  else if(kit.stage==='outer')tiles(kit,x,y,z,random);
  else{
    const h=Math.min(1.09-y,.9+random()*.16),w=.8+random()*.16,yaw=random()*3,body=menhir(w,h,w*.52,random,fine?9:7),ring=girdle(body,h*.45,.014);
    const rough=body.toNonIndexed();body.dispose();rough.computeVertexNormals();kit.add(set(rough,x,y,z,yaw),'stone');kit.add(set(limb(ring,()=>.019,fine?4:3,{coat:'metre'}),x,y,z,yaw),'rope');
    if(fine)for(const t of [.1,.35,.6,.85]){const c=Math.cos(yaw),s=Math.sin(yaw),q=ring[Math.floor(t*(ring.length-1))],px=q[0]*1.06,pz=q[2]*1.06;kit.add(set(new THREE.BoxGeometry(.055,.19,.006),x+px*c+pz*s,y+q[1]-.115,z-px*s+pz*c,yaw+Math.atan2(px,pz)),'paper');}
    for(const s of [-1,1]){const a=yaw+s*(1+random()*.6),d=.62+random()*.2,b=.3+random()*.2,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;kit.add(set(boulder(b,.14+random()*.14,b*.8,random,fine?7:5,2),px,rise(px,pz)-.03,pz,random()*6),'stone');}
  }
  kit.air=null;yield;
}
/** A stone that somebody chose and set upright: a slab as it broke from the rock, one shoulder higher than the other. */
function menhir(w:number,h:number,d:number,random:()=>number,sides:number){
  const rows=[[1,-.08],[1.07,.2],[1.02,.52],[.86,.78],[.56,.93]] as const,wave=Array.from({length:sides},()=>.86+random()*.2),side=random()<.5?-1:1,p:number[]=[],index:number[]=[];
  for(const [r,y] of rows)for(let k=0;k<sides;k++){
    const a=k/sides*Math.PI*2,q=r*wave[k]*(1+(random()-.5)*.12),x=Math.cos(a)*q*w/2+side*.09*y*y;
    // Above the middle everything falls off toward one side.
    p.push(x,h*(y-(y>.3?(y-.3)*.52*Math.max(0,Math.min(1,.5-side*x/w)):0)),Math.sin(a)*q*d/2);
  }
  const peak=p.length/3;p.push(side*w*.2,h,(random()-.5)*d*.3);
  for(let j=1;j<rows.length;j++)for(let k=0;k<sides;k++){const a=(j-1)*sides+k,b=(j-1)*sides+(k+1)%sides;index.push(a,a+sides,b,b,a+sides,b+sides);}
  for(let k=0;k<sides;k++)index.push(peak-sides+k,peak,peak-sides+(k+1)%sides);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2));g.setIndex(index);return g;
}
/** The line that a rope takes round a body at one height, `slack` metres off its skin. */
function girdle(g:THREE.BufferGeometry,y:number,slack:number):[number,number,number][]{
  const p=g.getAttribute('position'),index=g.index!,found=new Map<string,[number,number]>();
  for(let i=0;i<index.count;i+=3)for(const [a,b] of [[0,1],[1,2],[2,0]] as const){let u=index.getX(i+a),v=index.getX(i+b);if(p.getY(u)>p.getY(v))[u,v]=[v,u];const y0=p.getY(u),y1=p.getY(v);if(y0>y||y1<=y)continue;const t=(y-y0)/(y1-y0);found.set(u+','+v,[p.getX(u)+(p.getX(v)-p.getX(u))*t,p.getZ(u)+(p.getZ(v)-p.getZ(u))*t]);}
  const line=[...found.values()].sort((a,b)=>Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0])).map(([x,z]):[number,number,number]=>{const r=Math.hypot(x,z);return [x*(1+slack/r),y+.03*x/r,z*(1+slack/r)];});line.push(line[0]);return line;
}
/** 外縁: roof tiles, stacked for a roof that was never mended. */
function tiles(kit:Kit,x:number,y:number,z:number,random:()=>number){
  const rows=kit.mobile?4:8,yaw=random()<.5,all=.72;
  for(const [dx,part] of [[-.52,1],[.52,.62]] as const){const h=all*part,n=Math.ceil(rows*part);for(let i=0;i<n;i++){const t=h/n,sx=(random()-.5)*.05,sz=(random()-.5)*.04,w=.92+random()*.04,d=.34,px=(yaw?0:dx)+sx,pz=(yaw?dx:0)+sz;kit.box(x+px,y+(i+.5)*t,z+pz,yaw?d:w,t-.012,yaw?w:d,'stone',i===n-1?ALL&~NY:PX|NX|PZ|NZ|PY);}}
}
/** サーカス: the drum on which an animal used to stand. */
function podium(kit:Kit,x:number,y:number,z:number,random:()=>number){
  const n=kit.mobile?8:12,yaw=random();kit.add(set(new THREE.CylinderGeometry(.46,.62,.5,n,1,true),x,y+.27,z,yaw),'circusPaint');kit.add(set(new THREE.CylinderGeometry(.5,.5,.07,n),x,y+.55,z,yaw),'circusIvoryPaint');kit.add(set(new THREE.CylinderGeometry(.64,.64,.06,n,1,true),x,y+.06,z,yaw),'circusBrass');
}
/** 蹲: a basin that is still full, its ladle laid across it, and the two stones for lamp and pail. */
export function* raiseBasin(yard:Yard):Generator<void>{
  const {kit,heart:{x,z},rise}=yard,random=dealt(kit,THINGS,yard.garden.id),y=rise(x,z)-.02,fine=!kit.mobile,n=fine?11:7,yaw=random()*6,tub=kit.circus,body:MaterialKey=tub?'circusPaint':'stone';
  kit.level(yard.plots[0].level);kit.air='garden';
  const stone=turned([[.26,-.05],[.31,.14],[.3,.4],[.27,.49],[.2,.5],[.18,.4]],n).toNonIndexed();if(!tub){const p=stone.getAttribute('position');for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.07*Math.sin(a*2+yaw)+.04*Math.sin(a*5);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);}stone.computeVertexNormals();}
  kit.add(set(stone,x,y,z),body);kit.add(set(new THREE.CircleGeometry(.2,n).rotateX(-Math.PI/2),x,y+.455,z),'pond');
  if(tub)for(const h of [.12,.38])kit.add(set(new THREE.CylinderGeometry(.325,.325,.03,n,1,true),x,y+h,z),'circusBrass');
  // Two rods over the rim, and the ladle on them, its cup turned down as one leaves it for the next.
  const c=Math.cos(yaw),s=Math.sin(yaw),over=(u:number,h:number,v:number):[number,number,number]=>[x+u*c-v*s,y+h,z+u*s+v*c],rod=(a:[number,number,number],b:[number,number,number],r:number)=>kit.add(limb([a,b],()=>r,fine?5:3,{plank:.3}),'wood');
  if(fine)for(const v of [-.05,.06])rod(over(-.3,.512,v),over(.3,.512,v+.01),.011);
  rod(over(-.42,.535,-.12),over(.16,.53,.1),.009);kit.add(set(new THREE.CylinderGeometry(.045,.04,.07,fine?8:5),...over(.18,.53,.11)),'wood');
  if(!tub)for(const [a,w,h] of [[1.1,.42,.2],[-1.25,.36,.26]] as const){const px=x+Math.cos(yaw+a)*.66,pz=z+Math.sin(yaw+a)*.66;kit.add(set(boulder(w,h,w*.85,random,fine?7:5,2),px,rise(px,pz)-.03,pz,random()*6),'stone');}
  if(yard.green)leaf(yard,'fern',x+Math.cos(yaw+2.6)*.62,z+Math.sin(yaw+2.6)*.62,.32,.52,yaw,fine?5:3);
  kit.air=null;yield;
}
/** Flat stones that lead from the nearest rail to what the garden is about, as if somebody still went there. */
export function* raisePath(yard:Yard):Generator<void>{
  const {kit,plots,heart,clear,rise}=yard;if(kit.mobile||kit.circus)return;const random=dealt(kit,THINGS^0xff,yard.garden.id),rails=kit.layout.plan.edges.filter(e=>e.garden===yard.garden.id&&e.bay==='rail').map(e=>({x:e.x*4+DIR[e.dir][0]*2.6,z:e.z*4+DIR[e.dir][1]*2.6}));if(!rails.length)return;
  const from=rails.reduce((a,b)=>Math.hypot(b.x-heart.x,b.z-heart.z)<Math.hypot(a.x-heart.x,a.z-heart.z)-.01?b:a),d=Math.hypot(heart.x-from.x,heart.z-from.z),steps=Math.min(7,Math.floor((d-.8)/.68));kit.level(plots[0].level);kit.air='garden';
  for(let i=0;i<=steps;i++){const t=i*.68/d,off=(i%2?.12:-.12),x=from.x+(heart.x-from.x)*t+(heart.z-from.z)/d*off,z=from.z+(heart.z-from.z)*t-(heart.x-from.x)/d*off;if(clear(x,z)<.3)continue;const w=.42+random()*.1;kit.add(set(flag(w,w*.84,.1,random,7),x,rise(x,z)-.055,z,random()*6),'stone');}
  kit.air=null;yield;
}
/** 坪庭 of エラー: one stone, one fern, one lantern, always at the same places. In one garden the lantern is missing. */
export function* raiseTsubo(kit:Kit,garden:Garden):Generator<void>{
  const plots=(survey(kit.layout).of.get(garden.id)??[]).filter(p=>!p.bridge);if(!plots.length)return;kit.level(plots[0].level);
  const flat=new Sheet();let n=0;for(const r of joined(plots.flatMap(p=>[...squaresOf(p,2)]),2)){flat.level(r,0);flat.into(kit,'gravel');if(++n%8===0)yield;}
  const north=Math.min(...plots.map(p=>p.z)),rim=plots.filter(p=>p.z===north),mid=(Math.min(...rim.map(p=>p.x))+Math.max(...rim.map(p=>p.x)))/2,cell=rim.reduce((a,b)=>Math.abs(b.x-mid)<Math.abs(a.x-mid)-.01?b:a);
  const [cx,cz]=garden.lamp??[cell.x,cell.z],{x,z}=lanternPlace([cx,cz],false),once=seededRandom(ONE),fine=!kit.mobile;kit.air='garden';
  // The stone lies on an island of moss with two furrows raked round it.
  const ring=(r:number,y:number)=>Array.from({length:fine?15:9},(_,i,l=fine?14:8):[number,number,number]=>{const a=i/l*Math.PI*2;return [Math.cos(a)*r,y,Math.sin(a)*r*.86];});
  const ix=x+.92,iz=z+1.18;kit.add(set(turned([[.5,-.04],[.47,.035],[.3,.075],[0,.09]],fine?12:7,.86),ix,0,iz),'moss');for(const r of fine?[.62,.78]:[.66])kit.add(set(limb(ring(r,-.006),()=>.034,fine?4:3,{coat:'metre'}),ix,0,iz),'gravel');
  kit.add(set(boulder(.52,.74,.4,once,fine?8:6,fine?4:3),ix,.05,iz,.6),'stone');
  for(const g of tuft('fern',.36,.62,.3,fine?5:3))kit.add(set(g,x-.62,-.02,z+.3),'foliage');
  kit.air=null;yield;
}

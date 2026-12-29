import * as THREE from 'three';
import {DIR,type Dir,type Garden} from '../corridor-plans.ts';
import {leafCard} from '../garden-materials.ts';
import {PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {boulder,limb,set} from './court-shapes.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {occupied,raiseWaters,settle} from '../opera/wells.ts';
import {Sheet,WATER,chance,dealt,joined,squaresOf,survey,type Plot,type Survey} from './ground-plan.ts';
/** Black water: the moat between the houses and the ponds under the planks, held by stone on every side. */
const BANKS=0x51ab07,POSTS=0x2f60c3,PONDS=0x4ad91e,REEDS=0x6b3f27;
/** How far the foot of a stone goes below the ground: deeper than anybody can see through black water. */
const FOOT=-.42;
const stoneOf=(kit:Kit):MaterialKey=>kit.stage==='abyss'?'rock':'stone';

/** The surfaces, joined over cells, gardens and bridges that share a level. */
export function* raiseWater(kit:Kit):Generator<void>{
  const levels=new Map<number,Plot[]>();for(const p of survey(kit.layout).plots.values())if(p.wet&&p.mine){const k=Math.round(p.level*1000),l=levels.get(k);if(l)l.push(p);else levels.set(k,[p]);}
  for(const plots of levels.values()){
    let n=0;for(const r of joined(plots.flatMap(p=>[...squaresOf(p,2)]),2)){kit.level(plots[0].level);const s=new Sheet();s.level(r,WATER);s.into(kit,'pond',.25);if(++n%12===0)yield;}
    yield;
  }
}
/** A wall of dressed stone from `low` to `high`, laid in courses where it is higher than a man's knee, between `u0` and `u1`.
 * `look` are the faces that somebody can see, `crown` those that only its last course shows. */
function masonry(kit:Kit,f:EdgeFrame,u0:number,u1:number,low:number,high:number,look:number,key:MaterialKey,crown=0){
  // Where two walls cross at a corner, one of them ends a finger lower: their crowns may not lie in one plane.
  if(f.dx)high-=.012;const plain=kit.mobile,rows=high-low<.95?1:Math.max(2,Math.round((high-low)/(plain?1.2:.62))),h=(high-low)/rows,shared=look&f.IN&&look&f.OUT;
  for(let r=0;r<rows;r++){
    // Every course stands back a finger's breadth from the one below it, and its joint is never above theirs.
    const last=r===rows-1,d=u1-u0+(plain?0:(rows-1-r)*.03),joint=plain||rows===1?0:(chance(f.cx,f.cz,f.dir+r*7)-.5)*2.2,cuts=joint?[-2,joint,2]:[-2,2];
    for(let i=1;i<cuts.length;i++){const thick=d+(joint?chance(f.cx+i,f.cz,r)*.025:0);f.box((cuts[i]+cuts[i-1])/2,low+(r+.5)*h,shared?(u0+u1)/2:look&f.OUT?u0+thick/2:u1-thick/2,cuts[i]-cuts[i-1],h,thick,key,look|(last?PY|crown:plain?0:PY));}
  }
}
/** Three stones, none like the other and never as high as those they meet round a corner, at the foot of a wall: `rise` is what they reach up to, above the ground of the water. */
function stones(kit:Kit,f:EdgeFrame,inner:number,outer:number,rise:number,random:()=>number,key:MaterialKey,ends:readonly [boolean,boolean],back=false){
  const n=kit.mobile?1:3,a=n===1?4:1.05+random()*.6,b=n===1?0:1.05+random()*.6,cut=n===1?[-2,2]:[-2,-2+a,2-b,2],high=Math.max(rise,WATER);
  for(let i=0;i<n;i++){
    const middle=n===1||i===1,depth=outer-inner+(middle?.05:-.05)+random()*.07,top=high+(middle?.065:.035)+(f.dx?0:.013)+random()*.011;
    f.box((cut[i]+cut[i+1])/2,(FOOT+top)/2,outer-depth/2,cut[i+1]-cut[i],top-FOOT,depth,key,f.IN|PY|(back?f.OUT:0)|(n>1&&middle||i===0&&ends[0]?f.LEFT:0)|(n>1&&middle||i===n-1&&ends[1]?f.RIGHT:0));
  }
}
/** Under trees the bank is nobody's work: earth that slides into the water, moss on it up to the crest on
 * which the trees of eaves.ts stand, a few stones. */
function wildBank(kit:Kit,f:EdgeFrame,random:()=>number){
  const s=new Sheet(),n=kit.mobile?1:3,corner=(t:number)=>{const [x,z]=f.point(t,2);return chance(x,z,3);};let last:number[]|null=null;
  for(let i=0;i<=n;i++){
    const t=-2+4*i/n,w=i===0||i===n?corner(t):random(),foot=1.05+w*.5,[x0,z0]=f.point(t,foot),[x1,z1]=f.point(t,2.02),[x2,z2]=f.point(t,2.68),rise=.26+.12*w,l=Math.hypot(rise+.3,.7),row=[s.point(x0,FOOT+.16,z0,-f.dx*(rise+.3)/l,.7/l,-f.dz*(rise+.3)/l),s.point(x1,rise-.12,z1,-f.dx*.4,.916,-f.dz*.4),s.point(x2,.515,z2,-f.dx*.3,.954,-f.dz*.3)];
    if(last){s.face(last[0],row[0],row[1],last[1]);s.face(last[1],row[1],row[2],last[2]);}last=row;
  }
  s.into(kit,kit.circus?'earth':kit.stage==='abyss'?'rock':'moss');
  for(let i=kit.mobile?1:2;i>0;i--){const [x,z]=f.point(-1.5+random()*3,1.05+random()*.45),w=.5+random()*.6;kit.add(set(boulder(w,.2+random()*.24,w*(.6+random()*.3),random,kit.mobile?5:6,2),x,WATER-.03,z,random()*3),kit.stage==='abyss'?'rock':'stone');}
  if(kit.stage!=='abyss'&&random()<.6)reeds(kit,...f.point(-1.6+random()*3.2,1.0+random()*.3),random);
}
/** A tuft of grass that stands in the water, lower than the hand on a rail. */
function reeds(kit:Kit,x:number,z:number,random:()=>number){
  kit.air='garden';const h=.55+random()*.35,yaw=random()*3;for(let i=kit.mobile?1:2;i>0;i--)kit.add(set(leafCard('grass',h*1.15,h),x,WATER-.04,z,yaw+i*1.6),'foliage');kit.air=null;
}
/** Everything that holds the water, seen from each of its cells. */
export function* raiseBanks(kit:Kit):Generator<void>{
  const {layout}=kit,map=survey(layout),key=stoneOf(kit),random=dealt(kit,BANKS);
  for(const p of map.plots.values()){
    if(!p.mine)continue;kit.level(p.level);
    for(const d of [0,1,2,3] as const){
      const side=map.side(p,d);if(side==='same')continue;const f=edgeFrame(kit,p.x,p.z,d);
      if(side==='step')meet(kit,map,p,f,random,key);
      else if(side==='landing')landing(kit,map,p,f,random,key);
      else if(!p.wet)continue;
      else if(side==='grove'&&!kit.gothic&&!kit.hotel)wildBank(kit,f,random);
      else stones(kit,f,1.64,2.02,0,random,key,ends(map,p,d));
    }
    if(p.wet)corners(kit,map,p,key);yield;
  }
}
/** Whether the bank stops at either end instead of going on in the next cell or running against another. */
function ends(map:Survey,p:Plot,d:Dir):[boolean,boolean]{
  const [dx,dz]=DIR[d],stops=(s:number)=>{const n=map.at(p.x+(-dz||0)*s,p.z+dx*s);if(!n||!n.wet||Math.abs(n.level-p.level)>.01)return false;const next=map.side(n,d);return next==='grove'||next==='step';};
  return [stops(-1),stops(1)];
}
/** Two gardens at different heights, or water against ground: one wall closes the step, drawn once. */
function meet(kit:Kit,map:Survey,p:Plot,f:EdgeFrame,random:()=>number,key:MaterialKey){
  const n=map.at(p.x+f.dx,p.z+f.dz)!,rise=n.level-p.level,own=p.wet?WATER:0,other=rise+(n.wet?WATER:0);
  // Whoever lies higher holds what is his; on one level the water brings the stones.
  if(p.wet&&!n.wet&&rise>=-.05){if(rise>.4)masonry(kit,f,1.7,2.06,FOOT,rise+.05,f.IN,key,f.OUT);else stones(kit,f,1.7,2.12,rise,random,key,[true,true],true);return;}
  if(!p.wet&&n.wet&&rise<=.05&&(n.mine||rise>-.05))return;
  if(own>other+.005)masonry(kit,f,1.94,2.42,other-.28,own+(p.wet?.07:.05),f.IN|f.OUT|f.LEFT|f.RIGHT,key);
  else if(!n.mine)masonry(kit,f,1.62,2.06,own-.28,other+(n.wet?.07:.05),f.IN|f.OUT|f.LEFT|f.RIGHT,key);
}
/** Where planks reach a floor, or run along a wall: from the side one would look under the house. */
function landing(kit:Kit,map:Survey,p:Plot,f:EdgeFrame,random:()=>number,key:MaterialKey){
  const floor=kit.layout.relief.plane(p.x,p.z),low=Math.min(...[-2,2].flatMap(t=>[1.6,2].map(u=>floor(...f.point(t,u)))))-p.level-.085;
  masonry(kit,f,1.82,2,p.wet?FOOT:-.1,low,f.IN,key);if(p.wet&&!kit.mobile)stones(kit,f,1.55,1.9,0,random,key,ends(map,p,f.dir));
}
/** Where the bank goes round a corner of the house, one square stone takes both of its arms. */
function corners(kit:Kit,map:Survey,p:Plot,key:MaterialKey){
  for(const e of [0,1] as const)for(const s of [2,3] as const){
    if(map.side(p,e)!=='same'||map.side(p,s)!=='same')continue;const x=p.x+DIR[e][0],z=p.z+DIR[s][1],n=map.at(x,z);if(n?.wet&&Math.abs(n.level-p.level)<.01)continue;
    const f=edgeFrame(kit,p.x,p.z,e),t=(s===2)===(e===0)?1:-1,w=.44+chance(x,z,5)*.08,rise=n&&!n.wet&&n.level-p.level<.4?Math.max(0,n.level-p.level):0,top=rise+.1+chance(x,z,9)*.02;
    f.box((2.02-w/2)*t,(FOOT+top)/2,2.02-w/2,w,top-FOOT,w,key,f.IN|PY|(t>0?f.LEFT:f.RIGHT));
  }
}
/** Here and there a post to which nobody has tied a boat for a long time. Never two in a line: a row of them would look like somebody's plan, or like somebody. */
export function* raisePosts(kit:Kit):Generator<void>{
  if(kit.gothic)yield* settle(kit);
  const map=survey(kit.layout),random=dealt(kit,POSTS),set:Plot[]=[];
  for(const p of map.plots.values()){
    if(p.garden.motif!=='moat'||p.bridge||p.deck)continue;const wants=random()<.09,a=random(),b=random(),h=.5+random()*.36,lean=.05+random()*.12,turn=random()*Math.PI*2;
    if(!wants||set.some(o=>(o.x===p.x||o.z===p.z)&&Math.abs(o.x-p.x)+Math.abs(o.z-p.z)<14||Math.hypot(o.x-p.x,o.z-p.z)<4))continue;set.push(p);if(kit.gothic&&occupied(kit,p))continue;
    const x=p.x*4-1.2+a*2.4,z=p.z*4-1.2+b*2.4,dx=Math.cos(turn)*lean,dz=Math.sin(turn)*lean,sides=kit.mobile?5:7,at=(y:number):[number,number,number]=>[x+dx*(y+.5)/1.3,y,z+dz*(y+.5)/1.3];
    kit.level(p.level);kit.air='garden';
    kit.add(limb([at(-.5),at(h*.6),at(h)],i=>[.095,.088,.07][i],sides,{plank:a},true),'wood');
    if(!kit.mobile){kit.add(limb([at(h*.62),at(h*.62+.05),at(h*.62+.1)],i=>i===1?.112:.094,sides,{coat:'metre'}),'rope');}
    kit.air=null;yield;
  }
  if(kit.gothic)yield* raiseWaters(kit);
}
const FLAGS=5,STRIDE=.74;
/** Where the stones of a building begin: at a rail, so that whoever leans on it sees the row start at his own feet, and
 * in the pond that lies most open. `d` is the way they go. */
export function steppingPlace({layout}:Pick<Kit,'layout'>,building:number):{garden:Garden;p:Plot;d:Dir}|null{
  const map=survey(layout),{plan}=layout,{pool}=plan,rails=new Set(plan.edges.filter(e=>e.bay==='rail').map(e=>[e.x,e.z,e.dir].join()));let best:{garden:Garden;p:Plot;d:Dir}|null=null,most=-1;
  for(const garden of plan.gardens){
    if(garden.motif!=='pond'||garden.building!==building)continue;
    for(const p of map.of.get(garden.id)??[])for(const d of [0,1,2,3] as const){
      if(p.bridge||map.side(p,(d^1) as Dir)!=='house')continue;let run=0;for(let q:Plot|undefined=p;q&&!q.bridge&&q.garden===garden;q=map.at(q.x+DIR[d][0],q.z+DIR[d][1]))run++;
      if(run<2||pool&&Math.abs(p.x*4-pool.x)<9&&Math.abs(p.z*4-pool.z)<9||garden.lamp&&garden.lamp[0]===p.x&&garden.lamp[1]===p.z)continue;
      // Out in the open rather than along a wall.
      const open=Math.min(run,4)+2*[2,3].filter(k=>map.side(p,(k^d&2) as Dir)==='same').length+(rails.has([p.x-DIR[d][0],p.z-DIR[d][1],d].join())?20:0);if(open>most){most=open;best={garden,p,d};}
    }
  }
  return best;
}
/** Five stones lead from the rim into the pond and stop in its middle. One pond in every building at most has them. */
function* stepping(kit:Kit,building:number):Generator<void>{
  const place=steppingPlace(kit,building);yield;if(!place)return;const {garden,p,d}=place,f=edgeFrame(kit,p.x,p.z,(d^1) as Dir),random=dealt(kit,PONDS,garden.id),stone=stoneOf(kit);kit.level(p.level);kit.air='garden';
  for(let i=0;i<FLAGS;i++){const [x,z]=f.point((i%2?.13:-.13)+(random()-.5)*.1,1.35-i*STRIDE),w=.5+random()*.1;kit.add(set(flag(w,w*(.78+random()*.12),.2,random,kit.mobile?6:9),x,WATER-.12,z,random()*6),stone==='parallelTiles'?'stone':stone);}
  kit.air=null;yield;
}
/** What grows in a pond, and what the circus hung over it. The first pond of a building also brings the stones, wherever they lie. */
export function* raisePond(kit:Kit,garden:Garden,used:Set<number>):Generator<void>{
  if(!used.has(garden.building)){used.add(garden.building);yield* stepping(kit,garden.building);}
  const map=survey(kit.layout),plots=(map.of.get(garden.id)??[]).filter(p=>!p.bridge),random=dealt(kit,REEDS,garden.id);kit.level(kit.layout.relief.gardens[garden.id].ground);
  for(const p of plots)if(!kit.hotel&&!kit.gothic&&kit.stage!=='abyss'&&!p.deck&&random()<(kit.mobile?.15:.4)){const d=([0,1,2,3] as const).find(e=>map.side(p,e)==='mass'||map.side(p,e)==='house');if(d!==undefined)reeds(kit,...edgeFrame(kit,p.x,p.z,d).point(-1.5+random()*3,1.35),random);}
  if(kit.circus&&plots.length>=3)yield* net(kit,plots,random);yield;
}
/** A flat stone to step on, its rim broken, `h` thick. */
export function flag(w:number,d:number,h:number,random:()=>number,sides:number){
  const s:number[]=[],index:number[]=[],r=Array.from({length:sides},()=>.86+random()*.16);
  for(const [k,y] of [[1.04,0],[1,h-.03],[.9,h]] as const)for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2;s.push(Math.cos(a)*r[i]*k*w/2,y,Math.sin(a)*r[i]*k*d/2);}
  for(let row=0;row<2;row++)for(let i=0;i<sides;i++){const a=row*sides+i,b=row*sides+(i+1)%sides;index.push(a,a+sides,b,b,a+sides,b+sides);}for(let i=2;i<sides;i++)index.push(sides*2,sides*2+i,sides*2+i-1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(s.length/3*2),2));g.setIndex(index);const flat=g.toNonIndexed();flat.computeVertexNormals();return flat;
}
/** Over the walled ponds of the circus hangs the net that caught nobody: slack, with holes as large as what fell through. Its lowest thread is higher than any head. Where only rails stand round the water nothing could hold it. */
function* net(kit:Kit,plots:readonly Plot[],random:()=>number):Generator<void>{
  const map=survey(kit.layout);let walls=0,open=0;for(const p of plots)for(const d of [0,1,2,3] as const){const s=map.side(p,d);if(s==='house'||s==='mass')walls++;else if(s!=='same'||map.at(p.x+DIR[d][0],p.z+DIR[d][1])!.bridge)open++;}if(walls<open*4)return;
  const own=new Set(plots.filter(p=>!p.deck).map(p=>p.x+','+p.z)),inside=(x:number,z:number)=>[-.1,.1].every(a=>[-.1,.1].every(b=>own.has(Math.round((x+a)/4)+','+Math.round((z+b)/4)))),phase=random()*9,step=kit.mobile?2:1,LONG=2,half=.009;
  // Heights belong to knots two metres apart, and everything between lies on the lines that join them: crossing threads touch.
  const knot=(x:number,z:number)=>inside(x,z)?2.78+.13*Math.sin(x*1.3+z*.7+phase):3.3,sag=(x:number,z:number)=>{const i=Math.floor(x/2)*2,j=Math.floor(z/2)*2,u=(x-i)/2,v=(z-j)/2;return (knot(i,j)*(1-u)+knot(i+2,j)*u)*(1-v)+(knot(i,j+2)*(1-u)+knot(i+2,j+2)*u)*v;};
  const torn=(x:number,z:number)=>Math.sin(x*.83+phase)*Math.cos(z*.71-phase*1.7)+.35*Math.sin(x*2.1-z*1.7)>.42;
  for(const p of plots){
    if(p.deck)continue;const s=new Sheet();kit.level(p.level);kit.air='garden';
    for(const alongX of [true,false])for(let i=0;i<4;i+=alongX?LONG:step)for(let j=0;j<4;j+=alongX?step:LONG){
      const x=p.x*4-2+i,z=p.z*4-2+j,x2=x+(alongX?LONG:0),z2=z+(alongX?0:LONG),a=alongX?0:half,b=alongX?half:0;if(torn((x+x2)/2,(z+z2)/2))continue;
      const q=[s.point(x-a,sag(x,z),z-b,0,-1),s.point(x2-a,sag(x2,z2),z2-b,0,-1),s.point(x2+a,sag(x2,z2),z2+b,0,-1),s.point(x+a,sag(x,z),z+b,0,-1)];if(alongX)s.face(q[0],q[1],q[2],q[3]);else s.face(q[0],q[3],q[2],q[1]);
    }
    s.into(kit,'rope',1);kit.air=null;yield;
  }
}

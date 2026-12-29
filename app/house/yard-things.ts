import * as THREE from 'three';
import {NY,PY} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import {seededRandom} from '../seeded-random.ts';
import {boulder,limb,set,turned} from './court-shapes.ts';
import type {EdgeFrame} from './frame.ts';
import {Sheet,WATER,chance,joined,squaresOf,survey} from './ground-plan.ts';
import {sceneOf,type Bay,type Scene} from './yard-bays.ts';
import {raiseDock} from './yard-dock.ts';
import {DOCK,SERVICE,type Yard} from './yards.ts';
/** What stands round the towers of the stages without a sky. Their water, walls and lids come from the builders of the gardens; here is what makes a place of them:
 * a sunken cavern with a shrine to which no way leads, the scenery dock of the opera, the light court of the hotel. */
const THINGS=0x2b91d7,/** Cells that make a yard worth furnishing. */ROOM=7;
export function* raiseYardThings(kit:Kit):Generator<void>{
  for(const g of kit.layout.plan?.gardens??[]){
    if(!('towers' in g))continue;const yard=g as Yard,plots=survey(kit.layout).of.get(yard.id)??[];if(!plots.length)continue;
    kit.level(plots[0].level);
    if(yard.motif===DOCK||yard.motif===SERVICE){const s=new Sheet();let n=0;for(const r of joined(plots.flatMap(p=>[...squaresOf(p,2)]),2)){s.level(r,0);s.into(kit,yard.motif===DOCK?'planks':'parallelTiles',yard.motif===DOCK?1/1.5:1/1.9);if(++n%8===0)yield;}yield;}
    // A gap of a few cells beside a mouth is no place: ground, walls and what hangs over it are enough.
    const scene=plots.length<ROOM?null:sceneOf(kit,yard);yield;if(!scene){kit.level(0);continue;}const random=seededRandom(kit.seed^THINGS^Math.imul(yard.id+1,0x9e3779b1));
    yield* yard.motif===DOCK?raiseDock(scene):yard.motif===SERVICE?raiseCourt(scene,random):raiseCavern(scene,random);
    kit.level(0);yield;
  }
  kit.level(0);
}

/** 光庭: the shaft that a hotel is built round. Nobody has a room with this view by choice: row over row of windows, a few of them awake, machines that
 * breathe out the air of the corridors, and one lamp over the door to the laundry. */
function* raiseCourt({kit,walls,high,heart}:Scene,random:()=>number):Generator<void>{
  const fine=!kit.mobile;let door:Bay|undefined,n=0;
  for(const w of walls)for(const b of w){
    // The storeys above: as many rows as fit under the glass.
    for(let y=4.15,row=0;y+1.9<high;y+=2.75,row++)windowBay(kit,b.f,y,awake(b,row));
    if(b.blind&&!b.narrow){
      const roll=chance(b.p.x,b.p.z,b.d+3);if(!door&&w.length>1){door=b;laundry(kit,b,random,fine);}else if(roll<.4)machine(kit,b,high,fine);else if(roll<.62)pipes(kit,b,high,fine);
    }
    if(++n%2===0)yield;
  }
  if(!door){const b=walls.flat().find(b=>b.blind)??walls[0]?.[0];if(b)lampOver(kit,b,2.62);}
  const x=heart.x*4,z=heart.z*4;kit.box(x,.012,z,.6,.024,.6,'steel',PY);
  if(fine)for(const s of [-1,1]){kit.box(x+s*.42,.008,z,.03,.016,4,'steel',PY);}
  yield;
}
/** About one window in four, in ragged groups: whoever sleeps here does not sleep. */
const awake=({p,d}:Bay,row:number)=>chance(p.x*2+d,p.z*3,row+51)<.27;
/** One window of the upper floors, its sill at `y`. */
export function windowBay(kit:Kit,f:EdgeFrame,y:number,lit:boolean,W=2.3){
  const U=1.77,H=1.55,fine=!kit.mobile;f.box(0,y+H/2,U,W,H,.03,lit?'light':'hotelGlass',f.IN);
  for(const s of [-1,1])f.box(s*(W/2+.05),y+H/2,U-.03,.1,H+.2,.1,'hotelOak',f.IN|f.LEFT|f.RIGHT);f.box(0,y+H+.05,U-.03,W,.1,.1,'hotelOak',f.IN|NY);f.box(0,y-.05,U-.07,W+.3,.1,.2,'concrete',f.IN|PY|NY|f.LEFT|f.RIGHT);
  f.box(0,y+H/2,U-.03,.07,H,.06,'hotelOak',fine?f.IN|f.LEFT|f.RIGHT:f.IN);if(!fine)return;
  // A drawn curtain on one side, never the shape of anybody.
  const s=chance(f.cx,f.cz,Math.round(y*4))<.5?-1:1,w=.38+.4*chance(f.cz,f.cx,Math.round(y*4));for(let i=0;i<4;i++)f.box(s*(W/2-w*(i+.5)/4),y+H/2,U-.025-(i%2)*.012,w/4,H,.012,'hotelLinen',f.IN);
}
function lampOver(kit:Kit,{f}:Bay,y:number){
  f.box(0,y+.16,1.58,.5,.05,.5,'steel');f.box(0,y+.08,1.54,.24,.12,.24,'hotelBulb');f.fixture(0,y-.05,1.3,'#ffd6a0',0,20);
}
function laundry(kit:Kit,b:Bay,random:()=>number,fine:boolean){
  const {f}=b,U=1.74;f.box(-.55,1.08,U,1.0,2.16,.06,'steel',f.IN);f.box(.5,1.08,U,1.0,2.16,.06,'steel',f.IN);f.box(-.02,1.08,U-.02,.03,2.16,.06,'black',f.IN);f.box(0,2.22,U-.04,2.3,.12,.14,'concrete');for(const s of [-1,1])f.box(s*1.1,1.1,U-.04,.12,2.2,.14,'concrete',f.IN|f.LEFT|f.RIGHT);
  f.box(0,.09,U-.4,2.5,.18,.8,'concrete',f.IN|PY|f.LEFT|f.RIGHT);if(fine)for(const s of [-.18,.14])f.box(s,1.05,U-.07,.03,.4,.05,'hotelBrass');
  lampOver(kit,b,2.5);
  // Two carts that nobody has fetched: linen in bundles, one of them over the rim.
  for(const [t,u,yaw] of [[-1.35,.35,.2],[1.5,.55,-.5]] as const){
    const put=(g:THREE.BufferGeometry,key:Parameters<Kit['add']>[1])=>f.put(g.rotateY(yaw).translate(t,0,-u),key);
    for(const s of [-1,1]){put(new THREE.BoxGeometry(1.05,.62,.025).translate(0,.52,s*.31),'linen');put(new THREE.BoxGeometry(.025,.62,.62).translate(s*.52,.52,0),'linen');put(new THREE.BoxGeometry(1.1,.035,.035).translate(0,.85,s*.32),'steel');}
    put(new THREE.BoxGeometry(1.08,.04,.64).translate(0,.2,0),'steel');for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]])put(new THREE.CylinderGeometry(.06,.06,.04,fine?10:6).rotateX(Math.PI/2).translate(i*.45,.08,j*.26),'black');
    for(let i=0;i<(fine?3:1);i++)put(boulder(.52,.34,.42,random,fine?9:6,fine?4:3).translate(-.28+i*.28,.62+(i%2)*.06,(random()-.5)*.12),'hotelLinen');
  }
}
/** A condenser on a bracket, its grille, and the duct that goes up past all the windows. */
function machine(kit:Kit,{f}:Bay,high:number,fine:boolean){
  for(const [t,y] of fine?[[-1.05,.5],[-1.05,1.45]] as const:[[-1.05,.6]] as const){
    f.box(t,y+.4,1.42,1.05,.78,.42,'concrete');f.put(new THREE.CylinderGeometry(.3,.3,.03,fine?20:10).rotateX(Math.PI/2).translate(t-.14,y+.4,-1.2),'black');if(fine)for(let i=-3;i<=3;i++)f.box(t-.14,y+.4+i*.085,1.18,.6,.014,.02,'steel',f.IN|PY);f.box(t,y-.03,1.42,1.15,.06,.5,'steel');
  }
  const top=high-.35;f.box(1.45,top/2+.5,1.52,.5,top-1,.42,'steel',f.IN|f.LEFT|f.RIGHT|NY);for(let y=1.8;y<top;y+=1.6)f.box(1.45,y,1.5,.58,.06,.5,'steel');
}
function pipes(kit:Kit,{f}:Bay,high:number,fine:boolean){
  for(const [t,r] of fine?[[1.72,.075],[1.5,.05],[-1.7,.06]] as const:[[1.72,.075]] as const){f.put(new THREE.CylinderGeometry(r,r,high-.1,fine?9:6,1,true).translate(t,high/2,-1.62),'concrete');for(let y=1.2;y<high;y+=2.4)f.box(t,y,1.68,r*3,.07,.16,'steel');}
  if(!fine)return;f.put(new THREE.TorusGeometry(.16,.05,7,10,Math.PI/2).rotateY(-Math.PI/2).translate(1.72,.1,-1.46),'concrete');
}

/** 水底の祠: rock stands in black water up to the roof, and on the farthest stone a little house for a god has a light in it. No path leads there. */
function* raiseCavern({kit,plots,walls,high,heart,tower}:Scene,random:()=>number):Generator<void>{
  const fine=!kit.mobile,map=survey(kit.layout),far=[...plots].filter(p=>!p.bridge).map(p=>({p,d:Math.hypot(p.x*4-tower.x,p.z*4-tower.z),open:[0,1,2,3].filter(d=>map.side(p,d as 0)==='same').length}));if(!far.length)return;
  // Far enough from the tower to be looked for, and with water before it.
  const seat=far.reduce((a,b)=>b.d+b.open*1.1>a.d+a.open*1.1?b:a).p,sx=seat.x*4,sz=seat.z*4,yaw=Math.atan2(tower.x-sx,tower.z-sz);
  kit.add(set(boulder(2.7,.62,2.3,random,fine?11:7,fine?5:3),sx,WATER-.1,sz,random()*6),'rock');for(let i=0;i<(fine?3:1);i++){const a=yaw+1+i*1.7,r=1.35+random()*.3;kit.add(set(boulder(.8,.42,.7,random,7,3),sx+Math.sin(a)*r,WATER-.1,sz+Math.cos(a)*r,random()*6),'rock');}
  hokora(kit,sx,.36,sz,yaw,fine);yield;
  let n=0;
  for(const {p,d} of far){
    if(p===seat||d<8)continue;const r=chance(p.x,p.z,61),x=p.x*4+(r-.5)*1.4,z=p.z*4+(chance(p.z,p.x,62)-.5)*1.4,narrow=walls.some(w=>w.some(b=>b.p===p&&b.narrow));
    if(r<.3&&!narrow&&n<(fine?5:3)&&p!==heart){column(kit,x,z,high,random,fine);n++;yield;}
    else if(r<.75){fang(kit,x,z,high,.9+r*2.2,random,fine);if(r>.55)kit.add(set(boulder(1+r,.3+r*.5,.9,random,fine?8:6,3),x+.6,WATER-.1,z-.4,random()*6),'rock');yield;}
  }
}
/** Where a fang from the roof has met the one that grew towards it. */
function column(kit:Kit,x:number,z:number,high:number,random:()=>number,fine:boolean){
  const w=.55+random()*.35,phase=random()*6,sides=fine?10:6,steps=fine?9:5,ring:[number,number][]=[];
  for(let i=0;i<=steps;i++){const v=i/steps,y=-.5+(high+.6)*v,waist=.34+.66*Math.pow(Math.abs(v-.55)/.55,1.6);ring.push([w*waist*(1.15+.12*Math.sin(v*17+phase)),y]);}
  const g=turned(ring,sides);rough(g,phase);kit.add(set(g,x,0,z,random()*6),'rock');
}
function fang(kit:Kit,x:number,z:number,high:number,long:number,random:()=>number,fine:boolean){
  const l=Math.min(long,high-4.2);if(l<.5)return;for(let i=0;i<(fine?3:1);i++){const s=i?.42+.2*random():1,a=random()*6,r=i?.5:0,g=turned([[.02,-l*s],[.09*s,-l*s*.66],[.2*s,-l*s*.3],[.42*s,.5]],fine?8:5);rough(g,a);kit.add(set(g,x+Math.cos(a)*r,high-.6,z+Math.sin(a)*r,a),'rock');}
}
function rough(g:THREE.BufferGeometry,phase:number){const p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.16*Math.sin(a*2+y*1.7+phase)+.09*Math.sin(a*5-y*3.1);p.setXYZ(i,x*k,y,z*k);}g.computeVertexNormals();}
/** A shrine no higher than a child: four posts, a steep roof, two lit leaves of paper, a rope with its tufts. */
function hokora(kit:Kit,x:number,y:number,z:number,yaw:number,fine:boolean){
  const put=(g:THREE.BufferGeometry,key:Parameters<Kit['add']>[1])=>kit.add(g.rotateY(yaw).translate(x,y,z),key),box=(px:number,py:number,pz:number,w:number,h:number,d:number,key:Parameters<Kit['add']>[1])=>put(new THREE.BoxGeometry(w,h,d).translate(px,py,pz),key);
  box(0,.09,0,1.15,.18,.95,'stone');box(0,.24,0,.95,.12,.75,'wood');for(const s of [-1,1])for(const t of [-1,1])box(s*.38,.68,t*.27,.07,.78,.07,'wood');
  box(0,.68,-.27,.72,.76,.03,'wood');for(const s of [-1,1]){box(s*.38,.68,0,.03,.76,.5,'wood');box(s*.18,.67,.25,.32,.66,.015,'light');if(fine)for(const v of [.5,.67,.84])box(s*.18,v,.262,.32,.014,.012,'dark');}
  const roof=new THREE.Shape();roof.moveTo(-.82,1.02);roof.quadraticCurveTo(-.3,1.14,0,1.62);roof.quadraticCurveTo(.3,1.14,.82,1.02);roof.lineTo(.8,1.1);roof.quadraticCurveTo(.34,1.22,.02,1.72);roof.lineTo(-.02,1.72);roof.quadraticCurveTo(-.34,1.22,-.8,1.1);roof.closePath();
  put(new THREE.ExtrudeGeometry(roof,{depth:1.15,bevelEnabled:false,curveSegments:fine?5:2}).translate(0,0,-.55),'tile');box(0,1.74,.02,.12,.1,1.25,'wood');box(0,1.08,.27,.86,.08,.06,'wood');
  if(fine){kit.add(limb([[-.46,1.0,.36],[-.2,.93,.38],[.2,.93,.38],[.46,1.0,.36]],i=>i===0||i===3?.02:.035,6,{coat:'metre'}).rotateY(yaw).translate(x,y,z),'rope');for(const t of [-.25,0,.25])box(t,.84,.385,.07,.16,.006,'paper');}
  // The light behind the paper, and what it throws over the water towards the tower.
  const [fx,fz]=[Math.sin(yaw),Math.cos(yaw)];kit.fixture(x+fx*.75,y+.8,z+fz*.75,'#ffb765',kit.floor,0,22);
}

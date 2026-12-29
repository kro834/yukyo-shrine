import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {DIR,UNDER_CANVAS,band,type Dir} from '../app/corridor-plans.ts';
import type {Kit} from '../app/build-kit.ts';
import {cellUnderDeck,openLane,openSides} from '../app/house/bridges.ts';
import {litWall,raiseEaves} from '../app/house/eaves.ts';
import {FACE,PRECINCT} from '../app/house/facades.ts';
import {POST} from '../app/house/interior.ts';
import {dirOf} from '../app/house/panels.ts';
import {buildPosts,buildTransoms,buildWall,buildWallFittings,insideOf} from '../app/house/walls.ts';
import type {Wall} from '../app/shrine-layout.ts';
import type {StageId} from '../app/stage-profile.ts';
import {createWallPostCollector} from '../app/wall-posts.ts';
import {STAGES,layoutOf,raised,type Piece} from './house-bench.ts';

const OPEN=STAGES.filter(s=>s!=='parallel'&&s!=='mountain'),TIMBER=['shrine','outer','error'] as const;
const runs=new Map<string,ReturnType<typeof raised>>(),outside=(stage:StageId,seed:number,mobile=false)=>{const k=stage+seed+mobile;let r=runs.get(k);if(!r)runs.set(k,r=raised(stage,seed,raiseEaves,{mobile}));return r;};
/** All walls of a house as the raiser builds them. */
function* raiseWalls(kit:Kit){
  const posts=createWallPostCollector();for(const w of kit.layout.walls){if(w.open)continue;kit.stand(...insideOf(w));buildWall(kit,w,posts);}yield;
  buildPosts(kit,posts);buildTransoms(kit);yield;if(!kit.hotel&&!kit.gothic&&!kit.circus&&!kit.parallel&&!kit.mountain)buildWallFittings(kit);
}
const middle=(p:Piece)=>[(p.min[0]+p.max[0])/2,(p.min[2]+p.max[2])/2] as const;
const cellAt=(v:number)=>Math.round(v/4);
/** Pieces by the four-metre square of their middle, so that a bay finds its own without a walk through the world. */
function squares(pieces:readonly Piece[]){const m=new Map<string,Piece[]>();for(const p of pieces){const [x,z]=middle(p),k=cellAt(x)+','+cellAt(z),l=m.get(k);if(l)l.push(p);else m.set(k,[p]);}return m;}
/** The bays that raiseEaves dresses: the cell in front, the direction the bay looks, the garden. */
function bays(stage:StageId,seed:number){
  const {walls,backs,structures,grid}=layoutOf(stage,seed),list:{wall:Wall;gx:number;gz:number;dir:Dir;garden:number;back:boolean}[]=[];
  for(const w of walls){if(w.garden===undefined||w.open)continue;const [x,z]=insideOf(w),gx=x-w.insideX,gz=z-w.insideZ;if(grid.has(x+','+z)&&!(structures!.at(gx,gz)>=0))list.push({wall:w,gx,gz,dir:dirOf(-w.insideX,-w.insideZ),garden:w.garden,back:false});}
  for(const w of backs){if(w.open||w.garden!<0)continue;const gx=Math.round((w.x+w.insideX*2)/4),gz=Math.round((w.z+w.insideZ*2)/4);if(!(structures!.at(gx,gz)>=0||structures!.at(gx-w.insideX,gz-w.insideZ)>=0))list.push({wall:w,gx,gz,dir:dirOf(w.insideX,w.insideZ),garden:w.garden!,back:true});}
  return list;
}

/** What the pieces of `raised` do not tell: which faces of a box are drawn, and the shape of a rock. */
type Face={axis:number;sign:number;plane:number;lo:[number,number];hi:[number,number];material:string;centre:string};
function faces(stage:StageId,seed:number,raise:(kit:Kit)=>Iterable<unknown>){
  const list:Face[]=[],rock:THREE.BufferGeometry[]=[],black:THREE.BufferGeometry[]=[];
  const r=raised(stage,seed,kit=>{
    const {batch}=kit,{box,geometry}=batch;
    batch.box=(m,x,y,z,w,h,d,uv,mask=63,style)=>{const c=[x,y+(batch.lift?.(x,z)??0),z],s=[w,h,d];for(let k=0;k<6;k++)if(mask>>k&1){const axis=k>>1,sign=k&1?-1:1,[a,b]=[0,1,2].filter(v=>v!==axis);list.push({axis,sign,plane:c[axis]+sign*s[axis]/2,lo:[c[a]-s[a]/2,c[b]-s[b]/2],hi:[c[a]+s[a]/2,c[b]+s[b]/2],material:m,centre:c.map(v=>v.toFixed(3)).join()});}box.call(batch,m,x,y,z,w,h,d,uv,mask,style);};
    batch.geometry=(m,g)=>{if(m==='rock')rock.push(g.clone());if(m==='black')black.push(g.clone());geometry.call(batch,m,g);};
    return raise(kit);
  });
  return {...r,faces:list,rock,black};
}
/** Square metres on which two drawn faces lie in one plane and look the same way, by the two materials. */
function fights(list:readonly Face[]){
  const planes=new Map<string,Face[]>(),sum=new Map<string,number>();for(const f of list){const k=f.axis+','+f.sign+','+Math.round(f.plane*500),l=planes.get(k);if(l)l.push(f);else planes.set(k,[f]);}
  for(const l of planes.values()){l.sort((a,b)=>a.lo[0]-b.lo[0]);for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length&&l[j].lo[0]<l[i].hi[0]-.002;j++){
    const a=l[i],b=l[j],w=Math.min(a.hi[0],b.hi[0])-b.lo[0],h=Math.min(a.hi[1],b.hi[1])-Math.max(a.lo[1],b.lo[1]);if(h<.002||Math.abs(a.plane-b.plane)>.0015||a.centre===b.centre)continue;
    const k=[a.material,b.material].sort().join(' ');sum.set(k,(sum.get(k)??0)+w*h);
  }}
  return sum;
}

test('every stage raises for any seed, desktop and phone; the closed ones get nothing',()=>{
  for(const stage of STAGES)for(const [seed,mobile] of [[3,false],[17,true]] as const){
    const r=raised(stage,seed,raiseEaves,{mobile});if(stage==='parallel'||stage==='mountain'){assert.equal(r.pieces.length,0,stage);continue;}
    assert.ok(r.total>20000,stage+' '+r.total);assert.equal(r.obstacles.length,0,'walls and backs are in the layout already');
    for(const p of r.pieces)for(const v of [...p.min,...p.max,p.lift])assert.ok(Number.isFinite(v),stage+' '+p.material);
  }
});
test('walls of all stages raise, and the same seed builds the same house',()=>{
  for(const stage of STAGES)assert.ok(raised(stage,4,raiseWalls,{mobile:true}).total>1000,stage);
  for(const raise of [raiseEaves,raiseWalls]){const [a,b]=[0,1].map(()=>raised('shrine',5,raise));assert.deepEqual(a.pieces,b.pieces);assert.deepEqual(a.lamps,b.lamps);}
});
test('every wall that a garden can see is closed from the ground of the garden up to three metres and more',()=>{
  for(const stage of OPEN)for(const seed of [1,2]){
    const {pieces,layout}=outside(stage,seed),at=squares(pieces),{relief}=layout;
    for(const b of bays(stage,seed)){
      // Under the canvas there is no outside: the cloth hangs down to the boards on both of its sides.
      if(UNDER_CANVAS.has(layout.plan.gardens[b.garden].motif))continue;
      const [dx,dz]=DIR[b.dir],ground=relief.gardens[b.garden].ground,line=[b.wall.x,b.wall.z],own=[at.get(b.gx+','+b.gz)??[],at.get((b.gx-dx)+','+(b.gz-dz))??[]].flat().filter(p=>{const [x,z]=middle(p),u=(x-line[0])*dx+(z-line[1])*dz,t=Math.abs((x-line[0])*dz)+Math.abs((z-line[1])*dx);return u>-2.2&&u<.9&&t<2.05;});
      const low=Math.min(...own.map(p=>p.min[1]+p.lift)),high=Math.max(...own.map(p=>p.max[1]+p.lift)),where=`${stage} ${seed} ${b.wall.x},${b.wall.z} ${b.wall.kind}`;
      assert.ok(low<=ground+.02,where+' stands in the air '+(low-ground).toFixed(2));if(b.wall.h>=2)assert.ok(high>=Math.min(layout.plan.gardens[b.garden].sky?Infinity:ground+6,b.back?relief.gardens[b.garden].eaves+2.95:layout.land(b.gx*4-dx*4,b.gz*4-dz*4)+2.7)||cellUnderDeck(b.gx,b.gz)||cellUnderDeck(b.gx-dx,b.gz-dz),where+' ends too low '+high.toFixed(2));
    }
  }
});
test('nothing of the outside is seen inside, nothing rises into a deck, nothing stands in a structure, no piece is too long',()=>{
  for(const stage of OPEN)for(const seed of [1,2]){
    const {pieces,layout}=outside(stage,seed),{grid,structures,relief}=layout;
    for(const p of pieces){
      const [x,z]=middle(p),cx=cellAt(x),cz=cellAt(z),where=`${stage} ${seed} ${p.material} ${x.toFixed(1)},${z.toFixed(1)} ${(p.min[1]).toFixed(2)}..${p.max[1].toFixed(2)}`,long=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]);
      assert.ok(long<=7.9,where+' long '+long);
      if(cellUnderDeck(cellAt(x-.05),cellAt(z-.05))&&cellUnderDeck(cellAt(x+.05),cellAt(z+.05)))assert.ok(p.max[1]+p.lift<=4.6,where+' in the deck '+(p.max[1]+p.lift));
      for(let i=cellAt(p.min[0]);i<=cellAt(p.max[0]);i++)for(let k=cellAt(p.min[2]);k<=cellAt(p.max[2]);k++){
        const c=grid.get(i+','+k);if(!c)continue;const x0=Math.max(p.min[0],i*4-1.75),x1=Math.min(p.max[0],i*4+1.75),z0=Math.max(p.min[2],k*4-1.75),z1=Math.min(p.max[2],k*4+1.75);if(x1-x0<.01||z1-z0<.01)continue;
        const floor=relief.plane(i,k),low=p.min[1]+p.lift-Math.max(floor(x0,z0),floor(x1,z1),floor(x0,z1),floor(x1,z0));assert.ok(low>=2.8||p.max[1]+p.lift<=Math.min(floor(x0,z0),floor(x1,z1),floor(x0,z1),floor(x1,z0))+.01,where+` stands in ${i},${k} at ${low.toFixed(2)}`);
      }
    }
    for(const b of bays(stage,seed))assert.ok(!((structures?.at(b.gx,b.gz)??-1)>=0));
  }
});
test('no slender thing of a garden ends between the knee and the crown of the head',()=>{
  for(const stage of OPEN){
    const {pieces,layout}=outside(stage,1);
    for(const p of pieces){
      const [x,z]=middle(p),g=layout.relief.gardens.findIndex((_,i)=>layout.plan.gardens[i].cells.some(([a,b])=>a===cellAt(x)&&b===cellAt(z)));if(g<0||p.material==='foliage')continue;
      const thin=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<.45,ground=layout.relief.gardens[g].ground;if(!thin||p.max[1]-p.min[1]<.5)continue;
      // What is fixed to a wall is part of the wall: only what stands more than half a metre before it counts.
      const c=[Math.abs(x-cellAt(x)*4),Math.abs(z-cellAt(z)*4)];if(Math.max(...c)>1.5)continue;for(const y of [p.min[1],p.max[1]])assert.ok(y+p.lift-ground<1.2||y+p.lift-ground>2.4,`${stage} ${p.material} ${x},${z} ends at ${(y+p.lift-ground).toFixed(2)}`);
    }
  }
});
test('budgets: triangles per bay of the house, of a back, of a grove',()=>{
  for(const mobile of [false,true])for(const [stage,seed] of [['shrine',1],['shrine',2],['outer',1],['error',1]] as const){
    const {pieces,layout}=outside(stage,seed,mobile),sum={house:0,back:0,grove:0,fence:0},count={...sum},list=bays(stage,seed),near=new Map<string,typeof list>();
    const kind=(b:typeof list[number])=>b.back?layout.plan.gardens[b.garden].sky&&!cellUnderDeck(b.gx,b.gz)&&band(b.gx-DIR[b.dir][0])&&band(b.gz-DIR[b.dir][1])?'grove':'back':b.wall.h<2?'fence':'house';
    for(const b of list){count[kind(b)]++;for(const k of [b.gx+','+b.gz,(b.gx-DIR[b.dir][0])+','+(b.gz-DIR[b.dir][1])]){const l=near.get(k);if(l)l.push(b);else near.set(k,[b]);}}
    for(const p of pieces){const [x,z]=middle(p),all=near.get(cellAt(x)+','+cellAt(z));if(!all)continue;let best=all[0],d=Infinity;for(const b of all){const e=Math.hypot(b.wall.x-x,b.wall.z-z);if(e<d){d=e;best=b;}}sum[kind(best)]+=p.triangles;}
    const per=(k:keyof typeof sum)=>sum[k]/Math.max(1,count[k]),line=`${stage} ${seed} ${mobile?'phone':'desktop'} ${(Object.keys(sum) as (keyof typeof sum)[]).map(k=>k+' '+count[k]+' x '+per(k).toFixed(1)).join(', ')}`;
    if(process.env.SHOW)console.log(line);
    assert.ok(per('house')<=(mobile?78:126),line);assert.ok(per('back')<=(mobile?50:120),line);assert.ok(per('grove')<=(mobile?62:92),line);
  }
});
test('front of room C, in the first picture of the night: two bays of lit paper beside a door that stays dark',()=>{
  const {pieces,layout}=raised('shrine',1,raiseWalls),lit=pieces.filter(p=>p.material==='washiLit'&&Math.abs((p.min[2]+p.max[2])/2+14)<.3&&Math.abs(middle(p)[0])<7);
  assert.ok(lit.length>=8,'three panels and a transom a side: '+lit.length);
  for(const s of [-1,1]){
    const side=lit.filter(p=>middle(p)[0]*s>0),panels=side.filter(p=>p.max[1]-p.min[1]>1.5),over=side.filter(p=>p.max[1]-p.min[1]<.6);assert.equal(panels.length,3);assert.ok(over.length>=1);
    for(const p of panels){assert.ok(Math.abs(p.max[1]-p.min[1]-1.9)<.02);assert.ok(Math.abs(p.min[1]-.45)<.02,'sill '+p.min[1]);}
    for(const p of over){assert.ok(p.min[1]>=2.44&&p.max[1]<=2.86,p.min[1]+' '+p.max[1]);}
    for(const p of side)assert.ok(Math.abs(middle(p)[0]-s*4)<=1.75,'beside the door, not over it');
  }
  const lamps=outside('shrine',1).lamps.filter(l=>Math.abs(l.position.z+14)<1&&Math.abs(l.position.x)<7);assert.equal(lamps.length,2);for(const l of lamps)assert.ok(l.position.y===1.4&&l.power===2.5&&Math.abs(Math.abs(l.position.x)-4)<.01);assert.ok(layout.walls.length>0);
});
test('rooms are the lanterns of the gardens: lit paper only where a gallery or a garden looks at a room, one lamp a run',()=>{
  for(const stage of OPEN)for(const seed of [1,2]){
    const {layout,lamps}=outside(stage,seed),lit=layout.walls.filter(w=>litWall(layout,w));assert.ok(lit.length>=20,stage+' '+lit.length);assert.ok(lamps.length<=lit.length&&lamps.length*2>=lit.length/2);
    for(const w of lit){assert.ok(!w.open&&w.h>=2);const [x,z]=insideOf(w);assert.equal(layout.grid.get(x+','+z)?.section,'room',stage+' '+w.x+','+w.z);}
  }
  for(const stage of TIMBER)assert.equal(raised(stage,1,raiseWalls).lamps.length,0,'the low lamps of the old walls are gone');
});
test('walls close up to the higher of two ceilings, and between them the way stays free',()=>{
  for(const stage of TIMBER){
    const {pieces,layout}=raised(stage,2,raiseWalls),{grid,relief}=layout,at=squares(pieces);
    for(const w of layout.walls){
      if(w.open||w.h<2||w.kind==='cave')continue;const [x,z]=insideOf(w),inner=grid.get(x+','+z)!,outer=w.twoSided?grid.get((x-w.insideX)+','+(z-w.insideZ)):undefined,{covers}=openSides(layout),h=(c:typeof inner)=>covers.get(c.x+','+c.z)?.h??(c.kind==='field'?PRECINCT:c.kind==='yokocho'&&openLane(stage,c)?3.8:c.h);
      const own=[at.get(cellAt(w.x)+','+cellAt(w.z)),at.get(x+','+z),at.get((x-w.insideX)+','+(z-w.insideZ))].flatMap(l=>l??[]).filter(p=>Math.hypot(middle(p)[0]-w.x,middle(p)[1]-w.z)<.4),need=Math.max(h(inner),outer?h(outer):0,0),top=Math.max(...own.map(p=>p.max[1]+p.lift))-relief.plane(x,z)(w.x,w.z);
      assert.ok(top>=need-.07||cellUnderDeck(x,z)&&top+relief.plane(x,z)(w.x,w.z)>=4.5,`${stage} ${w.x},${w.z} ${w.kind} ${inner.section} ends at ${top.toFixed(2)} under ${need}`);
    }
    for(const p of pieces){const [x,z]=middle(p),c=grid.get(cellAt(x)+','+cellAt(z));if(!c)continue;const u=[Math.max(p.min[0]-c.x*4,-(p.max[0]-c.x*4)),Math.max(p.min[2]-c.z*4,-(p.max[2]-c.z*4))];assert.ok(Math.max(...u)>.68||p.min[1]>=2.8,`${stage} ${p.material} over the way at ${x},${z}`);}
  }
});
test('the walls of 祭殿回廊 cost no more than the ones they replace',()=>{
  const was=368924,now=raised('shrine',1,raiseWalls).total,phone=raised('shrine',1,raiseWalls,{mobile:true}).total;if(process.env.SHOW)console.log('walls',now,phone);assert.ok(now<=was,String(now));assert.ok(phone<now*.85,String(phone));
});
test('no two members of a front lie in one plane: rails between posts, stones round a corner, the shared posts of the walls inside',()=>{
  for(const stage of OPEN){
    const {faces:list}=faces(stage,1,raiseEaves),upright=fights(list.filter(f=>f.axis!==1)),all=[...upright.values()].reduce((a,b)=>a+b,0),line=stage+' '+[...upright].map(([k,v])=>k+' '+v.toFixed(2)).join(', ');
    if(process.env.SHOW)console.log(line);assert.ok(all<15&&(upright.get('dark dark')??0)<4,line);
  }
  // The posts of the timber walls come out to 2.18: what lies flat on the front stands before them.
  assert.ok(FACE>=2+POST/2+.008);
});
test('one cannot look into a wall: every bay without posts shows its ends, and an earthen wall is closed round its free corner',()=>{
  const KINDS=new Set(['shop','factory','bath','cistern','yokocho']);let closed=0,free=0;
  for(const stage of TIMBER){
    const {faces:list,layout}=faces(stage,1,raiseWalls),{grid}=layout,ends=new Map<string,number>();
    for(const f of list){if(f.axis===1)continue;const k=f.centre.split(',');ends.set(k[0]+','+k[2],(ends.get(k[0]+','+k[2])??0)|1<<(f.axis+(f.sign>0?0:1)));}
    const plaster=list.filter(f=>f.axis!==1&&(f.material==='plaster'||f.material==='rock'));
    for(const w of layout.walls){
      if(w.open||w.h<2)continue;const [x,z]=insideOf(w),bridge=openSides(layout).covers.has(x+','+z);
      if(KINDS.has(w.kind??'')&&!(bridge&&w.kind==='yokocho')){closed++;assert.equal(ends.get(w.x.toFixed(3)+','+w.z.toFixed(3)),15,`${stage} ${w.kind} ${w.x},${w.z}`);}
      if(w.kind!=='field'||bridge)continue;
      for(const e of [-1,1]){
        const [rx,rz]=w.alongX?[e,0]:[0,e],has=(a:number,b:number)=>grid.has(a+','+b);if(!has(x+rx,z+rz)||!has(x+rx-w.insideX,z+rz-w.insideZ)||[...layout.walls.filter(v=>!v.open&&v.h>=2),...layout.doors].some(v=>v.x===w.x+rx*4&&v.z===w.z+rz*4))continue;
        const axis=w.alongX?2:0,corner=(w.alongX?w.x:w.z)+e*2,own=plaster.filter(f=>f.axis===axis&&Math.abs(f.plane-(w.alongX?w.z:w.x))<.2&&f.lo[0]<=(axis?corner:Infinity)&&(axis?e>0?f.hi[0]>corner+.12&&f.lo[0]<corner:f.lo[0]<corner-.12&&f.hi[0]>corner:e>0?f.hi[1]>corner+.12&&f.lo[1]<corner:f.lo[1]<corner-.12&&f.hi[1]>corner));free++;assert.ok(own.length,`${stage} ${w.x},${w.z} is open at ${corner}`);
      }
    }
  }
  assert.ok(closed>100&&free>0,closed+' '+free);
});
test('behind a wall of rock or of the alley there is the front of the house, and never the front before the rock',()=>{
  for(const stage of ['shrine','outer','abyss'] as const){
    const {rock,faces:list,layout}=faces(stage,1,raiseWalls);let seen=0;
    for(const g of rock){
      const w=g.userData.wall as Wall|undefined;if(!w||w.garden===undefined||w.twoSided)continue;seen++;const p=g.getAttribute('position'),n=g.getAttribute('normal');let deep=0;
      for(let i=0;i<p.count;i++){deep=Math.max(deep,(w.x-p.getX(i))*w.insideX+(w.z-p.getZ(i))*w.insideZ);assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-4);}
      assert.ok(deep<FACE-2,`${stage} ${w.x},${w.z} rock is ${deep.toFixed(2)} deep`);assert.ok(g.boundingBox!.containsPoint(new THREE.Vector3(p.getX(0),p.getY(0),p.getZ(0))));
    }
    assert.ok(seen>5,stage+' '+seen);
    for(const w of layout.walls)if(w.kind==='yokocho'&&!w.open&&!w.twoSided&&w.garden!==undefined)for(const f of list)if(f.material==='dark'&&f.axis===(w.alongX?2:0)&&f.sign===-(w.insideX+w.insideZ)&&f.lo[0]<=(w.alongX?w.x:Infinity)){const [x,,z]=f.centre.split(',').map(Number);if(Math.abs(x-w.x)<.5&&Math.abs(z-w.z)<.5)assert.ok((f.plane-(w.alongX?w.z:w.x))*f.sign<FACE-2,`${stage} ${w.x},${w.z} back of the shop at ${f.plane}`);}
  }
});
test('the side of a grove stands beside the gable of the next house, and the survey lets a frame pass',()=>{
  let cheeks=0;
  for(const g of faces('shrine',1,raiseEaves).black){
    const p=g.getAttribute('position'),index=g.index,at=(i:number,a:number)=>{const k=index?index.getX(i):i;return a?p.getZ(k):p.getX(k);};
    for(let i=0;i<(index?.count??p.count);i+=3)for(const a of [0,1]){const v=at(i,a);if(Math.abs(at(i+1,a)-v)+Math.abs(at(i+2,a)-v)>1e-4)continue;const t=Math.abs(v-Math.round(v/4)*4);if(t<1.9)continue;cheeks++;assert.ok(t<1.975,`a cheek at ${v.toFixed(3)} lies in the line between two bays`);}
  }
  assert.ok(cheeks>4,String(cheeks));
  // Fifteen hundred edges in one go were the longest step of the whole unit.
  let asked=0;raised('shrine',1,function*(kit){
    const {layout}=kit,{grid}=layout,get=grid.get;openSides(layout);assert.ok(layout.plan.edges.length>1000);
    grid.get=k=>{asked++;return get.call(grid,k);};try{raiseEaves(kit).next();}finally{grid.get=get;}
  });assert.ok(asked>0&&asked<1000,'cells asked for before the first frame: '+asked);
});

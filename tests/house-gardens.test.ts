import assert from 'node:assert/strict';
import test from 'node:test';
import {UNDER_CANVAS,DIR,HEADROOM,type Dir} from '../app/corridor-plans.ts';
import {buildHood,cellUnderDeck,openLane,openSides} from '../app/house/bridges.ts';
import {raiseRails,roofedCells} from '../app/house/gardens.ts';
import {NX,NY,NZ,PX,PZ} from '../app/static-batch.ts';
import {STAGES,layoutOf,raised,type Piece} from './house-bench.ts';
import type {Kit} from '../app/build-kit.ts';
import type {StageId} from '../app/stage-profile.ts';

type World=ReturnType<typeof raised>;
/** Where a piece lies as somebody sees it who looks out over this edge: right, up from the floor, outwards. */
function seen(p:Piece,x:number,z:number,dir:Dir,floor:number){
  const [dx,dz]=DIR[dir],rx=-dz,rz=dx,cx=x*4,cz=z*4,t=[p.min,p.max].flatMap(a=>[p.min,p.max].map(b=>(a[0]-cx)*rx+(b[2]-cz)*rz)),u=[p.min,p.max].flatMap(a=>[p.min,p.max].map(b=>(a[0]-cx)*dx+(b[2]-cz)*dz));
  return {t0:Math.min(...t),t1:Math.max(...t),u0:Math.min(...u),u1:Math.max(...u),y0:p.min[1]+p.lift-floor,y1:p.max[1]+p.lift-floor,material:p.material,triangles:p.triangles};
}
const near=(a:number,b:number,e=.015)=>Math.abs(a-b)<=e;

/** Nothing hangs over the way, stands in it, or rises into a deck, and a structure has its garden to itself. */
function clearOfTheWay(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,{lift}=layout.relief;
  for(const p of pieces){
    // One piece can hold the soffit of a roof and the wall that steps down from it to the next one, so its lowest point is held against the lowest floor that it covers.
    const top=p.max[1]+p.lift;let floor=Infinity;for(const x of [p.min[0]+.02,(p.min[0]+p.max[0])/2,p.max[0]-.02])for(const z of [p.min[2]+.02,(p.min[2]+p.max[2])/2,p.max[2]-.02])if(layout.grid.has(Math.round(x/4)+','+Math.round(z/4)))floor=Math.min(floor,lift(x,z));
    // A gable stands in the plane between two cells and belongs to neither: with a deck over both it ends below it.
    const flat=[0,2].find(i=>p.max[i]-p.min[i]<.01);
    if(flat!==undefined&&[-.1,.1].every(o=>cellUnderDeck(Math.round(((p.min[0]+p.max[0])/2+(flat?0:o))/4),Math.round(((p.min[2]+p.max[2])/2+(flat?o:0))/4))))assert.ok(top<=4.57,`${stage} ${seed} flat ${p.material} ${top} under a deck`);
    for(let x=Math.round((p.min[0]+.01)/4);x<=Math.round((p.max[0]-.01)/4);x++)for(let z=Math.round((p.min[2]+.01)/4);z<=Math.round((p.max[2]-.01)/4);z++){
      const c=layout.grid.get(x+','+z);if(c){
        for(const [dx,dz] of DIR){
          if(!layout.grid.has((x+dx)+','+(z+dz)))continue;
          // The strip from the middle of the cell to this side.
          const a=[x*4-(dx?0:.68)+Math.min(0,dx*2),x*4+(dx?0:.68)+Math.max(0,dx*2)],b=[z*4-(dz?0:.68)+Math.min(0,dz*2),z*4+(dz?0:.68)+Math.max(0,dz*2)];
          if(p.max[0]<=a[0]+.01||p.min[0]>=a[1]-.01||p.max[2]<=b[0]+.01||p.min[2]>=b[1]-.01)continue;
          const here=lift(x*4,z*4),under=Math.min(floor,here);
          assert.ok(top<=here+1.05||p.min[1]+p.lift>=under+HEADROOM-.001,`${stage} ${seed} ${x},${z} ${p.material} hangs at ${(p.min[1]+p.lift-under).toFixed(2)}`);
        }
      }
      // A roof beside a deck may touch its edge but not reach under it.
      if(cellUnderDeck(x,z)&&p.min[0]>x*4-2.02&&p.max[0]<x*4+2.02&&p.min[2]>z*4-2.02&&p.max[2]<z*4+2.02)assert.ok(top<=4.57,`${stage} ${p.material} ${top} under a deck`);
      if((layout.structures?.at(x,z)??-1)>=0&&layout.structures.placed[layout.structures.at(x,z)].kind!=='court'){
        // Bounds of a roof that turns a corner touch the corner of the cell diagonally behind it; only what runs along a side stands in it.
        const over=[0,2].map(i=>Math.min(p.max[i],(i?z:x)*4+2)-Math.max(p.min[i],(i?z:x)*4-2)),into=Math.min(...over);assert.ok(into<(Math.max(...over)>1?.1:.37),`${stage} ${seed} ${x},${z} ${p.material} stands ${into.toFixed(2)} m in a structure`);
      }
    }
  }
}
/** No piece spans more than the culling can work with. */
function smallPieces(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,climbs=new Set(layout.relief.climbs.map(c=>c.x+','+c.z));
  for(const p of pieces){const w=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]),k=Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8);assert.ok(w<=(climbs.has(k)?5.85:7.9),`${stage} ${p.material} ${w}`);}
}
/** A stilt ends at its bridge, and nothing else in a garden is as tall as a person. */
function nobodyThere(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,garden=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[x+','+z,layout.relief.gardens[g.id].ground] as const)));
  for(const p of pieces){
    const ground=garden.get(Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8)),foot=p.min[1]+p.lift,top=p.max[1]+p.lift;
    if(ground!==undefined&&foot<ground+.3&&Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<.6)assert.ok(top<ground+1.2||top>ground+2.4,`${stage} ${p.material}`);
  }
}
// One world at a time: twenty of them side by side would fill the memory of a small machine.
for(const stage of STAGES)test(`${stage}: every seed raises, and the laws and budgets hold`,()=>{
  for(const [seed,mobile] of [[1,false],[2,false],[2,true]] as const){
    const world=raised(stage,seed,raiseRails,{mobile}),{plan}=world.layout;
    if(stage==='parallel'||stage==='mountain'){assert.equal(world.pieces.length,0);continue;}
    assert.equal(world.obstacles.length,0,'rails are in the layout already');
    for(const p of world.pieces)for(const v of [...p.min,...p.max,p.lift])assert.ok(Number.isFinite(v),p.material);
    clearOfTheWay(world,stage,seed);smallPieces(world,stage,seed);nobodyThere(world,stage,seed);
    const bay=world.total/plan.edges.length,row=`${stage} ${seed} ${mobile?'phone':'desktop'}: ${world.total} triangles, ${plan.edges.length} sides, ${bay.toFixed(0)} a side, ${world.lamps.length} lamps, ${Object.keys(world.triangles).length} materials`;console.log(row);
    assert.ok(bay<=(mobile?115:200),row);assert.ok(world.slices>=openSides(world.layout).edges.size*.9,'one breath a cell');
  }
});
test('the same seed builds the same pieces',()=>{
  const [a,b]=[0,1].map(()=>raised('shrine',5,raiseRails));assert.deepEqual(a.pieces,b.pieces);assert.deepEqual(a.lamps,b.lamps);
});
test('the measures of the specification: rail 1.10, lintel, lip, ridge',()=>{
  const {pieces,layout}=raised('shrine',2,raiseRails),{covers}=openSides(layout);let galleries=0,halls=0;
  const by=new Map<string,Piece[]>();for(const p of pieces){const k=Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const [x,z]=k.split(',').map(Number),n=(x+i)+','+(z+j),l=by.get(n);if(l)l.push(p);else by.set(n,[p]);}}
  for(const e of layout.plan.edges){
    const c=layout.grid.get(e.x+','+e.z)!,cover=covers.get(e.x+','+e.z);if(e.bay!=='rail'||layout.relief.slope(e.x*4,e.z*4))continue;
    const own=by.get(e.x+','+e.z)!.map(p=>seen(p,e.x,e.z,e.dir,layout.relief.lift(e.x*4,e.z*4))).filter(s=>s.t0<.5&&s.t1>-.5);
    assert.ok(own.some(s=>near(s.y1,1.1)&&near(s.u0,1.92)&&near(s.u1,2.08)),'cap at '+e.x+','+e.z);
    // Boards from the floor to the cap, with no gap along the bay: a crouching body disappears.
    const boards=by.get(e.x+','+e.z)!.map(p=>seen(p,e.x,e.z,e.dir,layout.relief.lift(e.x*4,e.z*4))).filter(s=>near(s.u0,1.97,.002)&&near(s.u1,1.97,.002)&&near(s.y0,0)&&s.y1>=1.01).sort((a,b)=>a.t0-b.t0);
    let to=-1.95;for(const b of boards)if(b.t0<=to+.002)to=Math.max(to,b.t1);assert.ok(to>=1.95,`rail open at ${e.x},${e.z}: ${to}`);
    if(!cover||cover.level!==layout.relief.lift(e.x*4,e.z*4)||cover.tight)continue;
    if(c.section==='gallery'&&c.h===3.45){
      galleries++;assert.ok(own.some(s=>s.material==='dark'&&near(s.y0,3.27)&&near(s.y1,3.45)),'lintel');
      assert.ok(own.some(s=>near(s.u1,2.9)&&near(s.y0,2.7)&&s.y1>=2.79),'lip at '+e.x+','+e.z);
    }
    if(c.section==='hall'&&c.h===5.6){halls++;assert.ok(own.some(s=>near(s.y0,4.2)&&near(s.y1,4.38)));assert.ok(own.some(s=>near(s.u1,2.35)&&near(s.y0,4.25)&&s.y1>=4.34),'high lip');assert.ok(!own.some(s=>s.u0<2.3&&s.u1>2.45&&s.y1>2.5&&s.y0<4.2&&s.t1-s.t0>1),`no hood under a hall ${e.x},${e.z},${e.dir}`);}
    if(c.section==='gallery')for(const top of [1.55,1.68])assert.ok(own.some(s=>near(s.y1,cover.h+top,.02)),`${top===1.55?'ridge':'tiles on the ridge'} at ${e.x},${e.z}`);
  }
  assert.ok(galleries>100&&halls>20,galleries+' '+halls);
});
test('the eaves run on over the way out into the first court',()=>{
  const layout=layoutOf('shrine',2),{edges,covers}=openSides(layout),mouths=[...edges].filter(([,l])=>l.some(e=>e.bay==='mouth'));
  assert.ok(mouths.length>=2);for(const [k,l] of mouths){assert.ok(covers.has(k),k);for(const e of l)if(e.bay==='mouth')assert.ok(layout.grid.has((e.x+DIR[e.dir][0])+','+(e.z+DIR[e.dir][1])),'a mouth leads somewhere');}
});
test('the lookouts leave out what has a roof here',()=>{
  const layout=layoutOf('shrine',2),set=roofedCells(layout);for(const k of openSides(layout).covers.keys())assert.ok(set.has(k));for(const c of layout.cells)if(c.sky)assert.ok(set.has(c.x+','+c.z));
});
/** Every box and post of the open sides with the faces it was given, and the sides themselves with what goes on at each end. */
function joints(stage:StageId,seed:number){
  type Box={min:number[];max:number[];faces:number;material:string};
  const boxes=new Map<string,Box[]>(),{layout}=raised(stage,seed,function*(kit:Kit){
    const {box}=kit.batch,geometry=kit.batch.geometry,note=(b:Box)=>{const floor=kit.batch.lift?.((b.min[0]+b.max[0])/2,(b.min[2]+b.max[2])/2)??0;b.min[1]+=floor;b.max[1]+=floor;const cx=Math.round((b.min[0]+b.max[0])/8),cz=Math.round((b.min[2]+b.max[2])/8);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(cx+i)+','+(cz+j),l=boxes.get(k);if(l)l.push(b);else boxes.set(k,[b]);}};
    kit.batch.box=(m,x,y,z,w,h,d,uv,faces=63,style)=>{note({min:[x-w/2,y-h/2,z-d/2],max:[x+w/2,y+h/2,z+d/2],faces,material:m});box.call(kit.batch,m,x,y,z,w,h,d,uv,faces,style);};
    kit.batch.geometry=(m,g)=>{geometry.call(kit.batch,m,g);const {min,max}=g.boundingBox!;note({min:min.toArray(),max:max.toArray(),faces:63,material:m});};
    yield* raiseRails(kit);
  }),{edges,covers}=openSides(layout);
  const at=(x:number,z:number,dx:number,dz:number)=>edges.get(x+','+z)?.find(e=>DIR[e.dir][0]===dx&&DIR[e.dir][1]===dz);
  const ends=layout.plan.edges.flatMap(e=>([-1,1] as const).map(s=>{
    const [dx,dz]=DIR[e.dir],rx=-dz*s||0,rz=dx*s||0,out=at(e.x,e.z,rx,rz),across=at(e.x+dx+rx,e.z+dz+rz,-rx||0,-rz||0),on=at(e.x+rx,e.z+rz,dx,dz),next=out??across??on,floor=layout.relief.plane(e.x,e.z)(e.x*4+rx*2,e.z*4+rz*2);
    // Metres towards this end, up from the floor there, and outwards.
    const own=(boxes.get(e.x+','+e.z)??[]).map(b=>{const f=(i:number,m:'min'|'max',a:number,c:number)=>(b[m][i]-(i?e.z:e.x)*4)*(i?c:a),t=[f(0,'min',rx,rz)+f(2,'min',rx,rz),f(0,'max',rx,rz)+f(2,'max',rx,rz)],u=[f(0,'min',dx,dz)+f(2,'min',dx,dz),f(0,'max',dx,dz)+f(2,'max',dx,dz)];return {t0:Math.min(...t),t1:Math.max(...t),u0:Math.min(...u),u1:Math.max(...u),y0:b.min[1]-floor,y1:b.max[1]-floor,faces:b.faces,material:b.material,ending:!!(b.faces&(rx>0?PX:rx<0?NX:rz>0?PZ:NZ))};});
    return {edge:e,s,next,own,turn:out?'out':across?'in':on?'on':'',roofed:covers.has(e.x+','+e.z),nextRoofed:!!next&&(covers.has(next.x+','+next.z)||!layout.grid.get(next.x+','+next.z)!.sky&&!openLane(stage,layout.grid.get(next.x+','+next.z)!)),where:`${stage} ${seed} ${e.x},${e.z},${e.dir} ${s}`};
  }));
  return {layout,ends};
}
test('nothing at the joints is hollow: caps from below, beams where the roof ends, lattices beside rails',()=>{
  let lone=0,slits=0,caps=0;
  for(const {edge,next,own,turn,roofed,nextRoofed,where} of joints('shrine',2).ends){
    if(next&&next.bay!=='mouth'&&roofed&&!nextRoofed&&turn){
      // Beyond this end there is only the night: the lintel shows its end there and has a post of its own under it.
      lone++;const lintel=own.filter(b=>b.material==='dark'&&near(b.y1-b.y0,.18)&&near(b.u0,1.925,.002)&&near(b.u1,2.075,.002)&&b.t1>1.9&&b.t0<0);assert.ok(lintel.length&&lintel.every(b=>b.ending),`hollow lintel ${where} ${turn}`);
      assert.ok(own.some(b=>near(b.t1-b.t0,.16,.03)&&near(b.u1-b.u0,.16,.03)&&b.t1>1.9&&b.t0>1.8&&b.y0<1.2&&b.y1>3.1),`no post under the end of ${where} ${turn}`);
      assert.ok(turn==='on'||!own.some(b=>b.material==='gold'&&b.t0>1.8&&b.t1<2.2&&b.u0>1.8&&b.u1<2.2),`a knob in the post of ${where}`);
    }
    if(edge.bay==='lattice'&&next?.bay==='rail'){slits++;assert.ok(own.some(b=>b.t0>1.85&&b.t1<=2.03&&near(b.u0,turn==='on'?1.922:1.95,.002)&&near(b.u1,2.09,.002)&&b.y0<=-.3&&b.y1>=2.6&&b.ending),`slit beside the lattice ${where} ${turn}`);}
    if(edge.bay==='rail')for(const b of own)if(near(b.y1-b.y0,.09,.001)&&near(b.u1-b.u0,.16,.001)&&b.t0<0&&b.t1>1){caps++;assert.ok(b.faces&NY,'cap open from below '+where);}
    // The wall over a neighbour that lies lower keeps clear of the plaster of the bay itself.
    for(const a of own)if(a.material==='plaster'&&a.u1-a.u0<.001&&a.u0>2&&a.u0<2.02)assert.ok(!own.some(b=>b.material==='plaster'&&b.u1-b.u0>.05&&Math.abs(b.u1-a.u0)<.003&&Math.min(a.t1,b.t1)-Math.max(a.t0,b.t0)>.1&&Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>.1),'two sheets of plaster in one plane '+where);
  }
  assert.ok(lone>40&&slits>200&&caps>1000,`${lone} ${slits} ${caps}`);
});
test('the sheets of a lattice reach up behind what closes the bay above them',()=>{
  let fills=0;
  for(const [stage,seed] of [['shrine',2],['orchestra',1]] as const)for(const {edge,own,where} of joints(stage,seed).ends){
    if(edge.bay!=='lattice')continue;const sheet=own.filter(b=>near(b.u0,2.06,.002)&&near(b.u1,2.09,.002)&&Math.abs(b.t0+b.t1)<.3);assert.ok(sheet.length,where);
    // Whoever leans on the lattice looks up at the plaster over it.
    for(const b of own)if(near(b.u0,1.95,.002)&&near(b.u1,2.01,.002)&&b.t1>1.8&&b.y0>1.7){fills++;assert.ok(b.faces&NY,'plaster open from below '+where);}
    // The lowest of the plaster and the lintel over this bay.
    const above=own.filter(b=>Math.abs(b.t0+b.t1)<.3&&b.t1>1.8&&b.u0>1.9&&b.u1<2.08&&b.u1-b.u0>.05&&b.y0>1.7&&b.y1-b.y0>.15).map(b=>b.y0);if(above.length)assert.ok(sheet.some(b=>b.y1>=Math.min(...above)+.03),`slit over the lattice ${where}: ${sheet.map(b=>b.y1.toFixed(2))} under ${above.map(y=>y.toFixed(2))}`);
  }
  assert.ok(fills>100,'fills '+fills);
});
test('in a corner of the garden the eaves of its two sides meet, and neither runs into the other',()=>{
  const seenAt=new Set<string>();let boards=0,twice=0;
  raised('shrine',2,function*(kit:Kit){
    const {geometry}=kit.batch;
    kit.batch.geometry=(m,g)=>{
      geometry.call(kit.batch,m,g);if(m!=='dark')return;const p=g.getAttribute('position'),n=g.index?g.index.count:p.count,at=(i:number)=>g.index?g.index.getX(i):i;
      for(let i=0;i<n;i+=3){
        const [a,b,c]=[at(i),at(i+1),at(i+2)],y=p.getY(a),X=[a,b,c].map(v=>p.getX(v)),Z=[a,b,c].map(v=>p.getZ(v)),turn=(X[1]-X[0])*(Z[2]-Z[0])-(Z[1]-Z[0])*(X[2]-X[0]);
        // Level boards that one sees from below, in points a tenth of a metre apart that lie on no joint.
        if(Math.abs(p.getY(b)-y)>1e-4||Math.abs(p.getY(c)-y)>1e-4||turn<=0)continue;const h=y+(kit.batch.lift?.((Math.min(...X)+Math.max(...X))/2,(Math.min(...Z)+Math.max(...Z))/2)??0);
        for(let u=Math.ceil((Math.min(...X)-.0337)*10);u*.1+.0337<Math.max(...X);u++)for(let v=Math.ceil((Math.min(...Z)-.0413)*10);v*.1+.0413<Math.max(...Z);v++){
          const x=u*.1+.0337,z=v*.1+.0413;if([0,1,2].some(k=>{const l=(k+1)%3;return (X[l]-X[k])*(z-Z[k])-(Z[l]-Z[k])*(x-X[k])<0;}))continue;
          const key=u+','+v+','+Math.round(h*50);boards++;if(seenAt.has(key))twice++;else seenAt.add(key);
        }
      }
    };
    yield* raiseRails(kit);
  });
  assert.ok(boards>20000,'boards '+boards);assert.equal(twice,0,'points of the eaves with two boards at one height');
});
test('a rafter ends behind the board of the lip',()=>{
  // Its two sides have no third one at the tip: hanging below the board they would show an open trough to the garden.
  for(const [reach,drop] of [[.9,.7],[.35,.1]] as const){
    const parts:number[][]=[],kit={mobile:false,air:null,add:(g:{getAttribute(n:string):{array:ArrayLike<number>}},m:string)=>{if(m==='dark')parts.push(Array.from(g.getAttribute('position').array));}} as unknown as Kit;
    buildHood(kit,{point:(t,u)=>[t,u],dx:0,dz:1},3.5,reach,drop,{lip:0,closed:false},{lip:0,closed:false},{top:'wood',under:'wood',rafter:'dark'});
    const rafters=parts.at(-1)!;assert.ok(rafters.length>100);let deep=0;
    for(let i=0;i<rafters.length;i+=3){const y=rafters[i+1],u=rafters[i+2];if(u>2+reach-.05)assert.ok(y>=3.5-drop-.051,`tip at ${y.toFixed(3)} under ${(3.5-drop-.05).toFixed(3)}`);else if(y<3.5-.12)deep++;}
    assert.ok(deep>0,'at the wall they are as deep as timber');
  }
});
test('over a flatter or a lower roof next door the higher one is closed',()=>{
  let steps=0;
  for(const [stage,seed] of [['shrine',2],['outer',2]] as const){
    const {pieces,layout}=raised(stage,seed,raiseRails),{covers}=openSides(layout);
    for(const c of covers.values())for(const [i,[dx,dz]] of DIR.entries()){
      const n=covers.get((c.x+dx)+','+(c.z+dz));if(!n||Math.abs(n.level+n.h-c.level-c.h)>.02||n.rise>c.rise-.1||c.edges.some(e=>e.dir===i))continue;
      steps++;const a=dx?0:2,at=dx?c.x*4+dx*2:c.z*4+dz*2,b=2-a,mid=(dx?c.z:c.x)*4;
      assert.ok(pieces.some(p=>(p.material==='plaster')&&p.min[a]<=at+.01&&p.max[a]>=at-.01&&p.min[b]<=mid-1.9&&p.max[b]>=mid+1.9&&p.max[1]+p.lift>=c.level+c.h+c.rise),`${stage} ${seed} ${c.x},${c.z} open towards ${n.x},${n.z}`);
    }
  }
  assert.ok(steps>3,'steps '+steps);
  // And over a lower one the wall goes down to it, clear of the strip of ceiling that ends in the plane between the cells.
  const {pieces,layout}=raised('circus',1,raiseRails),{covers}=openSides(layout);let drops=0;
  for(const c of covers.values())for(const [i,[dx,dz]] of DIR.entries()){
    const n=covers.get((c.x+dx)+','+(c.z+dz)),low=n&&c.level+c.h-n.level-n.h;if(!low||low<.1||c.edges.some(e=>e.dir===i||/* The ring has the canopy above it and no roof. */UNDER_CANVAS.has(layout.plan.gardens[e.garden].motif)))continue;
    drops++;const a=dx?0:2,s=dx+dz,at=(dx?c.x:c.z)*4+s*2.006,b=2-a,mid=(dx?c.z:c.x)*4,base=c.level+c.h+.08;
    assert.ok(pieces.some(p=>near(s>0?p.max[a]:p.min[a],at,.001)&&p.min[b]<=mid-1.9&&p.max[b]>=mid+1.9&&p.min[1]+p.lift<=base-Math.min(low,2.6)+.01&&p.max[1]+p.lift>=base+c.rise-.1),`circus 1 ${c.x},${c.z} over ${n!.x},${n!.z}`);
  }
  assert.ok(drops>10,'drops '+drops);
});
test('where the eaves end beside a wall the wedge between the two slopes is closed',()=>{
  const wedges:string[]=[];let found=0;
  const {layout}=raised('shrine',2,function*(kit:Kit){
    const {geometry}=kit.batch;kit.batch.geometry=(m,g)=>{
      geometry.call(kit.batch,m,g);if(m!=='plaster')return;const p=g.getAttribute('position'),n=g.index?g.index.count:p.count,at=(i:number)=>g.index?g.index.getX(i):i;
      for(let i=0;i<n;i+=3)wedges.push([0,1,2].map(k=>{const v=at(i+k);return [p.getX(v),p.getY(v),p.getZ(v)].map(q=>Math.round(q*20)).join();}).sort().join(' '));
    };
    yield* raiseRails(kit);
  }),{covers}=openSides(layout),all=new Set(wedges),faces=(k:string,d:number)=>covers.get(k)?.edges.some(e=>e.dir===d);
  for(const c of covers.values())if(!c.tight)for(const e of c.edges)for(const s of [2,3]){
    const [dx,dz]=DIR[e.dir],[ex,ez]=DIR[e.dir^s],k=(c.x+ex)+','+(c.z+ez),n=covers.get(k),beyond=covers.get((c.x+ex+dx)+','+(c.z+ez+dz)),base=c.h+.08;
    if(!n||n.tight||n.h!==c.h||n.level!==c.level||faces(k,e.dir)||faces(c.x+','+c.z,e.dir^s)||beyond&&beyond.level+beyond.h===c.level+c.h||(layout.structures?.at(c.x+dx,c.z+dz)??-1)>=0)continue;
    const P=(u:number,y:number)=>[c.x*4+ex*2+dx*u,y,c.z*4+ez*2+dz*u].map(q=>Math.round(q*20)).join();found++;
    assert.ok(all.has([P(0,base+c.rise),P(2.35,base),P(2,base)].sort().join(' ')),`open wedge at ${c.x},${c.z} towards ${k}`);
  }
  assert.ok(found>30,'wedges '+found);
});

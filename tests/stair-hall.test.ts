import assert from 'node:assert/strict';
import test from 'node:test';
import {ANNEX,STAIRS,UPPER_HEIGHT,VOID,VOID_CELLS,floorHeightAt,overVoid,stairRails,upperBarriers,upperDoors,upperPartitions,voidRails} from '../app/annex.ts';
import {buildCell} from '../app/house/cells.ts';
import {hallCell,raiseStairHall} from '../app/house/stair-hall.ts';
import {movePlayer,type Obstacle} from '../app/movement.ts';
import {Doors,raiseWays,segmentBlocked} from '../app/shrine-gameplay.ts';
import {pointHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {SECOND_DECK,highRails} from '../app/vertical-layout.ts';
import {createSight} from '../app/world-sight.ts';
import {STAGES,layoutOf,raised} from './house-bench.ts';

const upper=():Obstacle[]=>[...SECOND_DECK.walls,...highRails,...upperPartitions,...upperBarriers,...stairRails,...new Doors(upperDoors).framesFor(UPPER_HEIGHT)];
const key=(x:number,z:number)=>Math.round(x/4)+','+Math.round(z/4);
const built=new Map<string,ReturnType<typeof raised>>(),hall=(stage:StageId,seed=1,mobile=false)=>{const id=stage+seed+mobile;let r=built.get(id);if(!r)built.set(id,r=raised(stage,seed,function*(kit){
  for(const c of kit.layout.cells)if(hallCell(c)){kit.stand(c.x,c.z);buildCell(kit,c);}kit.level(0);yield* raiseStairHall(kit);
},{mobile}));return r;};

test('the void is closed for a body of any width, from every side of the gallery',()=>{
  const walls=upper();
  for(const r of [.34,.7])for(let x=ANNEX.minX+1;x<ANNEX.maxX;x+=.5)for(let z=ANNEX.minZ+1;z<ANNEX.maxZ;z+=.5){
    if(overVoid({x,z})||pointHits(walls,x,z,r))continue;
    // Whoever stands on the gallery and goes straight for the middle of the void ends at its rail.
    let p={x,z};const far=Math.hypot(VOID.minX+12-x,VOID.minZ+6-z);if(far>17)continue;
    const dx=(VOID.minX+12-x)/far,dz=(VOID.minZ+6-z)/far;for(let i=0;i<40;i++){const n={x:p.x+dx*.25,z:p.z+dz*.25};if(pointHits(walls,n.x,n.z,r))break;p=n;}
    assert.ok(!overVoid(p),`${x},${z} with ${r}`);
  }
  for(const start of [{x:56,z:20},{x:84,z:20},{x:70,z:28}]){let p=start;for(let i=0;i<400;i++)p=movePlayer(p,VOID.minX+12-p.x,VOID.minZ+6-p.z,0,true,.05,walls);assert.ok(!overVoid(p));}
  // Only the ground is under whatever flies over the rail, and nobody loses the floor beside it.
  assert.equal(floorHeightAt({x:70,z:20},UPPER_HEIGHT),0);for(const p of [{x:56,z:20},{x:70,z:27},{x:70,z:13},{x:84,z:15}])assert.equal(floorHeightAt(p,UPPER_HEIGHT),UPPER_HEIGHT);
  for(const o of voidRails)assert.ok(o.minY===UPPER_HEIGHT&&o.maxY===UPPER_HEIGHT+1.1);
});
test('every door of the gallery and the way to the decks are reached from both flights',()=>{
  const run=raiseWays(layoutOf('shrine',1).walked,[]);let step=run.next();while(!step.done)step=run.next();
  const {nodes,graph}=step.value[1];for(const c of VOID_CELLS)assert.ok(!nodes.has(c.x+','+c.z));
  for(const s of STAIRS){
    const from=key((s.minX+s.maxX)/2,s.maxZ+2),seen=new Set([from]),line=[from];assert.ok(nodes.has(from));
    for(let i=0;i<line.length;i++)for(const n of graph.get(line[i])??[])if(!seen.has(n)){seen.add(n);line.push(n);}
    for(const [x,z] of [[80,28],[80,32],[80,52],[56,12],[84,12],[60,32],[84,32],[70,0],[48,4],[92,4],[64,8],[76,8]])assert.ok(seen.has(key(x,z)),`${x},${z} from ${s.minX}`);
  }
});
test('nobody walks into the back of a flight from below, and the flights still lead up and down',()=>{
  const r=hall('shrine'),ground=[...r.layout.obstacles,...stairRails,...r.obstacles],walls=upper();
  for(const s of STAIRS){
    const x=(s.minX+s.maxX)/2;let p={x,z:s.maxZ+3},h=0;for(let i=0;i<60;i++){p=movePlayer(p,0,-1,0,true,.05,ground);h=floorHeightAt(p,h);}assert.equal(h,0);assert.ok(p.z>s.maxZ);
    p={x,z:s.minZ-1.5};h=0;for(let i=0;i<60;i++){p=movePlayer(p,0,1,0,true,.05,h>4.5?walls:ground);h=floorHeightAt(p,h);}assert.equal(h,UPPER_HEIGHT);
    for(let i=0;i<70;i++){p=movePlayer(p,0,-1,0,true,.05,h>4.5?walls:ground);h=floorHeightAt(p,h);}assert.equal(h,0);
  }
});
test('what stands in the hall closes no way, no mouth, no door and no foot of a flight',()=>{
  for(const stage of STAGES)for(const seed of [1,17]){
    const r=hall(stage,seed),{layout,obstacles}=r,at=(x:number,z:number)=>layout.grid.has(x+','+z);
    for(const o of obstacles){
      const near=(x:number,z:number)=>Math.hypot(Math.max(o.minX-x,0,x-o.maxX),Math.max(o.minZ-z,0,z-o.maxZ)),name=`${stage} ${seed} ${JSON.stringify(o)}`;
      for(const d of layout.doors)if(!d.floor)assert.ok(near(d.x,d.z)>=1.2,name);
      const back=o.maxZ===26&&o.maxX-o.minX===4;if(!back)for(const s of STAIRS)assert.ok(near((s.minX+s.maxX)/2,s.minZ-1.2)>=1.2,name);
      for(const c of layout.cells)if(hallCell(c))for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&!hallCell(n))assert.ok(near(c.x*4+dx*2,c.z*4+dz*2)>=1.2,name+' at '+c.x+','+c.z);}
      for(const c of layout.cells){if(!hallCell(c)||c.z>1&&c.z<7&&(c.x===13||c.x===22))continue;const a={x:c.x*4,z:c.z*4};assert.ok(!pointHits([o],a.x,a.z,.7),name);
        for(const [dx,dz] of [[1,0],[0,1]])if(at(c.x+dx,c.z+dz)&&!(c.z+dz>1&&c.z+dz<7&&(c.x+dx===13||c.x+dx===22))&&!layout.obstacles.some(w=>segmentBlocked(a,{x:a.x+dx*4,z:a.z+dz*4},[w])))
          assert.ok(!segmentBlocked(a,{x:a.x+dx*4,z:a.z+dz*4},[o]),`${name} on ${c.x},${c.z}`);}
    }
  }
});
test('eyes and lamps pass through the void in both directions',()=>{
  const layout=layoutOf('shrine',1),sight=createSight('shrine',layout,[])!;
  const seen=(x:number,z:number,layer:number,X:number,Z:number,to:number)=>{sight.look(x+.01,z+.01,layer,60);return !!sight.seen[to*sight.columns*sight.rows+(Math.round(Z/4)-sight.minZ)*sight.columns+Math.round(X/4)-sight.minX];};
  assert.ok(seen(70,20,0,56,20,1));assert.ok(seen(70,20,0,70,28,1));assert.ok(seen(70,28,1,70,20,0));assert.ok(seen(56,20,1,72,20,0));
});
test('the great hall is raised in all nine places within its budget',()=>{
  for(const stage of STAGES)for(const mobile of [false,true]){
    const r=hall(stage,1,mobile);for(const p of r.pieces)for(const v of [...p.min,...p.max])assert.ok(Number.isFinite(v),`${stage} ${p.material}`);
    assert.ok(r.total<(mobile?80000:135000),`${stage} ${mobile}: ${r.total}`);assert.ok(r.lamps.length>=38&&r.lamps.length<=52,`${stage}: ${r.lamps.length} lamps`);
    // The hotel draws its walls with its cells: whoever draws the cells of the hall draws them.
    if(stage==='ultrareal')assert.ok(r.pieces.some(p=>Math.abs(p.max[0]-46)<.4&&p.max[1]>8&&p.min[1]<4),'the hotel has walls');
    // Nothing hangs into the way of a tall mask, and nothing but the floor lies under the void.
    for(const p of r.pieces){const x=(p.min[0]+p.max[0])/2,z=(p.min[2]+p.max[2])/2;if(x>VOID.minX+1&&x<VOID.maxX-1&&z>VOID.minZ+1&&z<VOID.maxZ-1&&!(stage==='ultrareal'&&Math.hypot(x-70,z-22)<2))assert.ok(p.min[1]>2.6||p.max[1]<.05,`${stage} ${p.material} ${p.min} ${p.max}`);}
  }
});
test('the same seed furnishes the same hall',()=>{const once=(s:StageId)=>{built.delete(s+'1false');return JSON.stringify(hall(s).pieces.map(p=>[p.material,p.min,p.max]));};for(const s of ['shrine','error'] as const)assert.equal(once(s),once(s));});

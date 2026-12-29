import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import * as THREE from 'three';
import type {Kit} from '../app/build-kit.ts';
import {DIR,type Dir} from '../app/corridor-plans.ts';
import {UNDER_DECK,underUpperDeck} from '../app/ground-clearance.ts';
import {dirOf} from '../app/house/panels.ts';
import {raiseGardenGround} from '../app/house/garden-ground.ts';
import {WATER,survey} from '../app/house/ground-plan.ts';
import {insideOf} from '../app/house/walls.ts';
import {auditorium} from '../app/opera/auditorium.ts';
import {bayAt,bayPlan,sconceAt,type Bay} from '../app/opera/bays.ts';
import {CLEARANCE,overhead,pieceOf} from '../app/opera/overhead.ts';
import {buildOperaWall} from '../app/opera/wall.ts';
import {scenes} from '../app/opera/wells.ts';
import {bench} from '../app/structures/joinery.ts';
import {layoutOf,raised} from './house-bench.ts';
/** Half the breadth of the hall. */
const EDGE=10;
/** The opera from inside: its lanes, the hall over the seats, its wells and what hangs in its rooms. */
const kitOf=(seed:number)=>({layout:layoutOf('orchestra',seed),seed,stage:'orchestra',gothic:true,mobile:false}) as unknown as Kit;
const QUIET=new Set<Bay['kind']>(['velvet','plaster','arch','arcade','flats','laths','sconce','window','low']);
/** Every straight lane: cells in a row, both hands closed, by what stands on them. */
function* lanes(kit:Kit){
  const {grid,cells}=kit.layout,look=(x:number,z:number,along:0|2)=>{const c=grid.get(x+','+z);if(!c||c.section==='room')return null;const sides=(along===0?[2,3]:[0,1]).map(d=>bayAt(kit,x,z,d as Dir));return sides[0]&&sides[1]?sides.map(b=>b!.style+b!.kind).join('/')+(sconceAt(kit,x,z)??''):null;};
  for(const along of [0,2] as const){const [dx,dz]=DIR[along];for(const c of cells){if(look(c.x-dx,c.z-dz,along)||!look(c.x,c.z,along))continue;const row:string[]=[];for(let i=0;;i++){const s=look(c.x+dx*i,c.z+dz*i,along);if(!s)break;row.push(s);}yield row;}}
}
test('no lane shows the same bay twice running, and a stretch of twelve metres always has something of its own',()=>{
  for(let seed=1;seed<=12;seed++){
    const kit=kitOf(seed),kinds=new Set<string>();let long=0,low=0;
    for(const b of bayPlan(kit).bays.values())if(!QUIET.has(b.kind))kinds.add(b.kind);assert.ok(kinds.size>=10,`${seed}: ${[...kinds]}`);
    for(const row of lanes(kit)){
      for(let i=3;i<row.length;i++){if(row.slice(i-3,i+1).every(s=>s.includes('low'))){low++;continue;}assert.ok(new Set(row.slice(i-3,i+1)).size>1,`${seed}: ${row.slice(i-3,i+1)}`);}
      if(row.length<4)continue;long++;
      if(!row.some(s=>s.includes('low')))for(let i=3;i<row.length;i++)assert.ok(new Set(row.slice(i-3,i+1)).size>=3,`${seed}: ${row.slice(i-3,i+1)}`);
    }
    assert.ok(long>12,`${seed} ${long}`);assert.ok(low<40,`${seed} low ${low}`);
  }
});
const walls=function*(kit:Kit){for(const w of kit.layout.walls){if(w.open)continue;kit.stand(...insideOf(w));buildOperaWall(kit,w);yield w;}};
test('nothing on a wall stands in the way, and a bay stays inside its budget',()=>{
  for(const mobile of [false,true]){
    let bays=0;const {total}=raised('orchestra',17,function*(kit){for(const _ of walls(kit)){bays++;yield;}},{mobile});
    assert.ok(total/bays<(mobile?275:425),`${mobile?'phone':'desktop'} ${(total/bays).toFixed(0)} a wall`);
  }
  const {pieces,layout}=raised('orchestra',17,walls);let seen=0;
  for(const p of pieces){
    const x=(p.min[0]+p.max[0])/2,z=(p.min[2]+p.max[2])/2,cx=Math.round(x/4),cz=Math.round(z/4),dx=x-cx*4,dz=z-cz*4,alongX=Math.abs(dz)>Math.abs(dx);if(!layout.grid.has(cx+','+cz))continue;
    // How near to the middle of its cell the piece comes. A visitor's shoulder keeps 1.62 m from the line of the wall at 2.
    const a=alongX?2:0,near=alongX?dz>0?p.min[a]-cz*4:cz*4-p.max[a]:dx>0?p.min[a]-cx*4:cx*4-p.max[a];if(p.min[1]>2.05){assert.ok(near>1.35,`${p.material} ${near.toFixed(2)} at ${p.min[1].toFixed(2)}`);continue;}
    seen++;assert.ok(near>1.64,`${p.material} stands ${(1.85-near).toFixed(2)} out of the wall at ${p.min.map(v=>v.toFixed(2))} ${p.max.map(v=>v.toFixed(2))}`);
  }
  assert.ok(seen>10000);
});
test('the shaft over a ladder ends below the floor of the second storey',()=>{
  let under=0;
  for(const seed of [3,18])for(const mobile of [false,true]){
    const {pieces,layout}=raised('orchestra',seed,function*(kit){for(const w of kit.layout.walls){const [cx,cz]=insideOf(w);if(w.open||bayAt(kit,cx,cz,dirOf(-w.insideX,-w.insideZ))?.kind!=='ladder')continue;kit.stand(cx,cz);buildOperaWall(kit,w);yield;}},{mobile});
    // Only what stands behind the wall can come up through a floor: the wall itself ends under it anyway.
    for(const p of pieces){const x0=p.min[0]+.02,x1=p.max[0]-.02,z0=p.min[2]+.02,z1=p.max[2]-.02;if(x1<=x0||z1<=z0||layout.grid.has(Math.round((x0+x1)/8)+','+Math.round((z0+z1)/8))||!underUpperDeck(x0,x1,z0,z1))continue;under++;assert.ok(p.max[1]+p.lift<=UNDER_DECK+.01,`${seed} ${p.material} up to ${p.max[1].toFixed(2)} at ${p.min.map(v=>v.toFixed(1))}`);}
  }
  assert.ok(under>50,String(under));
});
test('the same seed builds the same walls',()=>{const a=raised('orchestra',3,walls),b=raised('orchestra',3,walls);assert.deepEqual(a.pieces,b.pieces);});
test('the hall over the seats is closed on every side and above, and nothing of it hangs at the height of a head',()=>{
  for(const rows of [4,5])for(const fine of [true,false]){
    const group:THREE.BufferGeometry[]=[],floor:number[]=[],kit={mobile:!fine,floor:0,fixture(){},
      add(g:THREE.BufferGeometry){group.push(g);g.computeBoundingBox();const b=g.boundingBox!;if(b.min.y<4&&Math.abs(b.min.x)<9.3&&Math.abs(b.max.x)<9.3)floor.push(b.min.y);},
      box(x:number,y:number,z:number,w:number,h:number,d:number){const g=new THREE.BoxGeometry(w,h,d).translate(x,y,z);group.push(g);}} as unknown as Kit;
    for(const _ of auditorium(bench(kit,0,0),rows,fine));
    assert.ok(floor.every(y=>y>=3.4),`${rows} ${floor}`);
    const meshes=group.map(g=>{const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial());m.updateMatrixWorld();return m;}),ray=new THREE.Raycaster(),hit=(o:THREE.Vector3,d:THREE.Vector3)=>{ray.set(o,d.normalize());return ray.intersectObjects(meshes)[0];};
    // From three seats up into every direction above the galleries: there is a face, and it looks at us.
    for(const [x,z] of [[0,0],[6.3,-4.1],[-5.2,5.3]])for(let a=0;a<48;a++)for(const up of [.62,.9,1.3,2.2,5,30]){const d=new THREE.Vector3(Math.cos(a/24*Math.PI+.01),up,Math.sin(a/24*Math.PI+.01)),o=new THREE.Vector3(x,1.6,z),t=Math.min(...[[EDGE-x*Math.sign(d.x||1),Math.abs(d.x)],[rows*2-z*Math.sign(d.z||1),Math.abs(d.z)]].map(([l,v])=>v>1e-6?l/v:1e9));
      if(1.6+up*t<4.75)continue;const h=hit(o,d);assert.ok(h,`${rows} ${fine} open from ${x},${z} towards ${d.toArray().map(v=>v.toFixed(2))}`);assert.ok(h.point.y<=10.2);}
  }
});
test('in every large well and water one thing is to be made out, in no two neighbours the same, and nobody could take it for a visitor',()=>{
  for(const seed of [1,2,17]){
    const kit=kitOf(seed),all=[...scenes(kit).values()].filter(s=>s.at),kinds=new Set(all.map(s=>s.kind));assert.ok(all.length>40&&kinds.size===7,`${seed} ${all.length} ${[...kinds]}`);
    for(const a of all){const near=all.filter(b=>b!==a).sort((p,q)=>Math.hypot(p.at!.x-a.at!.x,p.at!.z-a.at!.z)-Math.hypot(q.at!.x-a.at!.x,q.at!.z-a.at!.z))[0];if(Math.hypot(near.at!.x-a.at!.x,near.at!.z-a.at!.z)<5)assert.notEqual(near.kind,a.kind);}
  }
  for(const mobile of [false,true]){
    const {pieces,layout,lamps}=raised('orchestra',2,raiseGardenGround,{mobile}),map=survey(layout),spots=scenes({layout,seed:2,stage:'orchestra',gothic:true,mobile} as unknown as Kit);let tall=0;
    for(const p of pieces){
      if(!p.garden)continue;const x=Math.round((p.min[0]+p.max[0])/8),z=Math.round((p.min[2]+p.max[2])/8),plot=map.at(x,z),name=`${p.material} ${p.min.map(v=>v.toFixed(2))} ${p.max.map(v=>v.toFixed(2))}`;assert.ok(plot,name);
      assert.ok(p.max[0]-p.min[0]<=7.9&&p.max[2]-p.min[2]<=7.9&&p.max[1]-p.min[1]<=9.4,'long '+name);if(p.max[1]>2.6)tall++;
      // Either it reaches over every head, or it lies lower than a hand on the rail.
      if(p.material!=='black')assert.ok(p.max[1]<=1.15||p.min[1]>2.6||p.min[1]<1&&p.max[1]>2.6,'height '+name);
      const at=spots.get(plot!.garden.id)?.at;if(at&&plot!.wet&&Math.hypot((p.min[0]+p.max[0])/2-at.x*4,(p.min[2]+p.max[2])/2-at.z*4)<1.6)assert.ok(p.min[1]<=WATER+.15||p.min[1]>2.6||p.material==='black'||p.material==='paper'||p.material==='rope',`floats ${name}`);
    }
    assert.ok(tall>40);
    for(const s of spots.values())if(s.at)assert.ok(lamps.some(l=>Math.hypot(l.position.x-s.at!.x*4,l.position.z-s.at!.z*4)<.5&&l.position.y>3),'no lamp over the '+s.kind);
  }
});
test('what hangs in the rooms leaves everybody room to walk under it',()=>{
  const seen=new Set<string>();
  for(const mobile of [false,true]){
    const {pieces,layout}=raised('orchestra',1,function*(kit){for(const r of kit.layout.rooms){const k=pieceOf(kit,r);if(k)seen.add(k);kit.level(kit.layout.land((r.x1+r.x2)*2,(r.z1+r.z2)*2));overhead(kit,r);yield;}},{mobile});
    assert.ok(pieces.length>60);for(const p of pieces){assert.ok(p.min[1]>=CLEARANCE-.02,`${p.material} ${p.min[1]}`);assert.ok(Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<=7.9);const c=layout.grid.get(Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8));assert.ok(c&&p.max[1]<=c.h+.001,`${p.material} ${p.max[1]}`);}
  }
  assert.ok(seen.size>=8,[...seen].join());
});

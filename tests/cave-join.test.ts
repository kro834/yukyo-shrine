import test from 'node:test';
import assert from 'node:assert/strict';
import {type BufferGeometry,type IUniform,type MeshStandardMaterial,Ray,ShaderLib,Vector3,type WebGLRenderer} from 'three';
import {createBuildKit} from '../app/build-kit.ts';
import {caveDeckLimit,createCaveSurfaces} from '../app/cave-surfaces.ts';
import {buildCell,seam} from '../app/house/cells.ts';
import {FACE} from '../app/house/facades.ts';
import {buildWall,insideOf} from '../app/house/walls.ts';
import {withYards} from '../app/house/yards.ts';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';
import {createWorldMaterials} from '../app/world-materials.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {withoutStructures} from '../app/structures/index.ts';
import {SECOND_DECK} from '../app/vertical-layout.ts';
import {createWallPostCollector} from '../app/wall-posts.ts';

type Patch={points:Vector3[];indices:number[]};
void test('outer 1: the cave vault meets the wall behind the garden front',async t=>{
 const layout=withYards(withoutStructures(createSectorLayout(1,'outer')));
 for(const detail of ['high','low'] as const){
  const cave=createCaveSurfaces(layout.cells,layout.walls,1,{detail,ceilingLimit:caveDeckLimit(SECOND_DECK.cells)});
  const kit=createBuildKit({stage:'outer',seed:1,layout,mobile:detail==='low',obstacles:[],site:{cave,civic:[]}}),posts=createWallPostCollector();
  const n=cave.roofSegments,parts=new Map<string,Patch>();
  // Capture the pieces after wall dressing, with the same slope as StaticBatch.
  kit.batch.geometry=(_,g)=>{
   const part=g.userData.cavePart;if(!part)return;
   const p=g.getAttribute('position'),points=Array.from({length:p.count},(_,i)=>{
    const v=new Vector3().fromBufferAttribute(p,i);
    v.y=Math.fround(v.y+(kit.batch.lift?.(v.x,v.z)??0));return v;
   });
   if(part!=='portal'||points.every(p=>p.z===-150))parts.set(part,{points,indices:Array.from(g.index!.array)});
  };
  const bay=(x:number,z:number)=>{
   const w=layout.walls.find(v=>v.x===x&&v.z===z&&v.kind==='cave'&&!v.open);assert.ok(w);
   const [cx,cz]=insideOf(w),c=layout.grid.get(cx+','+cz);assert.ok(c);
   parts.clear();kit.stand(cx,cz);buildCell(kit,c);buildWall(kit,w,posts);
   const wall=parts.get('wall'),roof=parts.get('roof');assert.ok(wall&&roof);
   const crown=wall.points.slice(-n-1),edge=crown.map((_,i)=>roof.points[w.alongX?i+(w.insideZ>0?0:n*(n+1)):i*(n+1)+(w.insideX>0?0:n)]);
   return {w,wall,roof,crown,edge,portal:parts.get('portal')};
  };
  // Two sloping bays along z, then a garden wall that turns into ordinary rock along x.
  const bays=[bay(106,-148),bay(106,-144),bay(92,-138),bay(96,-138)];
  await t.test(detail+' — the rock stays behind the front and returns to full depth',()=>{
   for(const {w,wall,edge} of bays.slice(0,3)){
    assert.notEqual(w.garden,undefined);
    for(const p of [...wall.points,...edge])assert.ok((w.x-p.x)*w.insideX+(w.z-p.z)*w.insideZ<FACE-2,'rock through front at '+[w.x,w.z]);
   }
   assert.equal(bays[3].w.garden,undefined);
   assert.ok(bays[3].crown[n].z < -138.23);
  });
  await t.test(detail+' — every crown sample meets the roof, including the adjacent bay',()=>{
   for(const {w,crown,edge} of bays)for(let i=0;i<=n;i++)assert.ok(crown[i].distanceTo(edge[i])<.00002,'open seam at '+[w.x,w.z]+' sample '+i);
   for(const i of [0,2])assert.deepEqual(bays[i].edge[n],bays[i+1].edge[0]);
  });
  await t.test(detail+' — the lintel joins the bent vault to the straight timber ceiling',()=>{
   const {roof,portal}=bays[0],gallery=layout.grid.get('26,-38');assert.ok(portal&&gallery);
   const used=(p:Vector3)=>portal.indices.some(i=>p.distanceTo(portal.points[i])<.00002);
   for(const p of roof.points.slice(0,n+1))assert.ok(used(p),'missing vault joint at '+p.toArray());
   // Pulling both edges into the rock would move the ends of the timber joint off the grid.
   const y=seam(kit,gallery)+layout.land(104,-150);
   for(const x of [102,106])assert.ok(used(new Vector3(x,y,-150)),'missing timber joint at x='+x);
  });
  if(detail==='high')await t.test('the view from the low corridor stops at the rock',()=>{
   const eye=new Vector3(104,layout.land(104,-148)+1.68,-148),target=new Vector3(106.0092,4.05,-149.4167);
   const ray=new Ray(eye,target.clone().sub(eye).normalize()),hit=new Vector3();
   const blocked=({points:p,indices:a}:Patch)=>{
    // The repaired vault can meet the ray well before the old hole. It must stop it inside the facade.
    for(let i=0;i<a.length;i+=3)if(ray.intersectTriangle(p[a[i]],p[a[i+1]],p[a[i+2]],true,hit)&&hit.x<eye.x+FACE)return true;
    return false;
   };
   assert.ok(blocked(bays[0].roof)||blocked(bays[0].wall),'the garden is visible through the crown');
  });
  kit.dispose();
 }
});

void test('the triangles at the ends of a cave face the same way as their vertex normals',()=>{
 const a=new Vector3(),b=new Vector3(),p=new Vector3(),n=new Vector3();
 // A dark point can appear at a single bad vertex even when the average normal of its face looks right.
 const check=(g:BufferGeometry)=>{
  const pos=g.getAttribute('position'),normal=g.getAttribute('normal'),indices=g.index!.array;
  for(let i=0;i<indices.length;i+=3){
   p.fromBufferAttribute(pos,indices[i]);
   a.fromBufferAttribute(pos,indices[i+1]).sub(p);b.fromBufferAttribute(pos,indices[i+2]).sub(p);
   a.cross(b).normalize();
   for(let j=i;j<i+3;j++)if(!(a.dot(n.fromBufferAttribute(normal,indices[j]))>0))assert.fail('fold at '+p.toArray());
  }
  g.dispose();
 };
 for(const stage of ['outer','abyss'] as const){
  const layout=withYards(withoutStructures(createSectorLayout(1,stage)));
  for(const detail of ['high','low'] as const){
   const cave=createCaveSurfaces(layout.cells,layout.walls,1,{detail,ceilingLimit:caveDeckLimit(SECOND_DECK.cells)});
   for(const w of layout.walls)if(w.kind==='cave'&&!w.open&&!w.twoSided)check(cave.wall(w));
   for(const c of layout.cells)if(c.kind==='cave')check(cave.roof(c));
  }
 }
});

void test('the rounded vault keeps its diffuse light where a grazing board goes dark',()=>{
 const {mats}=createWorldMaterials(false),u=lampFieldUniforms();
 const compile=(m:MeshStandardMaterial)=>{
  lampFieldFinish(m,u,{lift:3});
  const {vertexShader,fragmentShader}=ShaderLib.physical,shader={uniforms:{} as Record<string,IUniform>,vertexShader,fragmentShader};
  m.onBeforeCompile(shader as unknown as Parameters<typeof m.onBeforeCompile>[0],undefined as unknown as WebGLRenderer);
  return shader;
 };
 const rock=compile(mats.rock),board=compile(mats.planks),earth=compile(mats.earth);
 // Sharing the terrain program must not share the rock's lighting choice.
 assert.equal(rock.fragmentShader,earth.fragmentShader);
 assert.equal(rock.uniforms.lampDiffuseKeep.value,1);
 for(const s of [board,earth])assert.equal(s.uniforms.lampDiffuseKeep.value,0);
 assert.match(rock.fragmentShader,/directDiffuse\*=max\(lampEdge,lampDiffuseKeep\)/);
 assert.match(rock.fragmentShader,/directSpecular\*=lampEdge\*/);
 for(const m of Object.values(mats))m.dispose();
});

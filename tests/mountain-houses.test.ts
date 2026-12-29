import assert from 'node:assert/strict';
import test from 'node:test';
import {layoutOf} from './house-bench.ts';
import {DIR,type Dir} from '../app/corridor-plans.ts';
import {buildMountainCell,buildMountainLane,buildMountainRoom,buildMountainWall} from '../app/mountain-scenery.ts';
import {siteOf,HOUSE,OPEN,OTHER,UNDER,VOID,type Site} from '../app/mountain/site.ts';
import {choose,depthOf,raiseBay,WORKS} from '../app/mountain/inside.ts';
import {raiseEdge} from '../app/mountain/terrace.ts';
import {raiseFront} from '../app/mountain/fronts.ts';
import type {Kit} from '../app/build-kit.ts';

type Piece={key:string;position:Float32Array;index:number[]|Uint16Array;attributes:string[];y:number};
type Lamp={x:number;y:number;z:number};
/** A kit that only listens: what the builders hand over is what is looked at here, before anything is lifted to the height of the land. */
function listener(seed:number,mobile=false){
  const pieces:Piece[]=[],lamps:Lamp[]=[],blocks:{x:number;z:number;w:number;d:number}[]=[],layout=layoutOf('mountain',seed);
  const kit={layout,seed,mobile,ground:true,batch:{},mountain:true,
    add:(g:{getAttribute:(n:string)=>{array:Float32Array};index:{array:Uint16Array}|null;attributes:object},key:string)=>{pieces.push({key,position:g.getAttribute('position').array,index:g.index!.array,attributes:Object.keys(g.attributes),y:0});},
    fixture:(x:number,y:number,z:number)=>{lamps.push({x,y,z});},block:(x:number,z:number,w:number,d:number)=>{blocks.push({x,z,w,d});}} as unknown as Kit;
  return {kit,pieces,lamps,blocks,site:siteOf(kit),layout};
}
const triangles=(p:readonly Piece[])=>p.reduce((n,q)=>n+q.index.length/3,0);
/** Every side that is clad, with the builder that clads it. */
function* sides(site:Site,layout:ReturnType<typeof listener>['layout']){
  for(const c of layout.cells){const at=site.at(c.x,c.z);if(at===OTHER)continue;for(const d of [0,1,2,3] as Dir[]){const side=site.side(c.x,c.z,d);if(side&&side!=='door')yield {x:c.x,z:c.z,d,at,side,lined:site.lined(c.x,c.z)};}}
}
const EVERY=[1,2,3,4,5,6,7,8,9,10,11,12],THREE_SEEDS=[1,2,17];

void test('along every way of the mountain the walls change before one has walked twelve metres',()=>{
  for(const seed of EVERY){
    const {site,layout}=listener(seed),name=(x:number,z:number,d:Dir)=>{const at=site.at(x,z);if(at===OPEN)return site.letter(x,z,d);const {letter,special}=choose(site,site.style(x,z),x,z,d,depthOf(site,x,z,d));return special?special.id:letter;};
    for(const {x,z,d} of sides(site,layout)){
      const [rx,rz]=d<2?[0,1]:[1,0],row:string[]=[];
      for(let i=0;i<4;i++){const side=site.side(x+rx*i,z+rz*i,d);if(!side||side==='door'||site.at(x+rx*i,z+rz*i)!==site.at(x,z)||site.busy(x+rx*i,z+rz*i,d))break;row.push(name(x+rx*i,z+rz*i,d));}
      if(row.length===4)assert.ok(new Set(row).size>1,`seed ${seed}: four times ${row[0]} from ${x},${z} side ${d}`);
      for(let i=1;i<row.length;i++)assert.ok(row[i]!==row[i-1]||['quiet','frame','plain'].includes(row[i]),`seed ${seed}: twice ${row[i]} at ${x},${z}`);
    }
  }
});

void test('every kind of works shows at least four different things on its walls',()=>{
  for(const seed of THREE_SEEDS){
    const {site,layout}=listener(seed),seen=new Map<string,Set<string>>();
    for(const {x,z,d,at} of sides(site,layout)){if(at===OPEN)continue;const style=site.style(x,z),{special}=choose(site,style,x,z,d,depthOf(site,x,z,d));if(special)(seen.get(style)??seen.set(style,new Set()).get(style)!).add(special.id);}
    for(const style of ['mine','dam','ore','hut'])assert.ok((seen.get(style)?.size??0)>=4,`seed ${seed}: ${style} has ${[...seen.get(style)??[]].join(', ')}`);
  }
});

void test('no wall, rail or front reaches into the way, and no recess into anything behind the wall',()=>{
  for(const seed of THREE_SEEDS)for(const mobile of [false,true]){
    const {kit,pieces,site,layout}=listener(seed,mobile);
    for(const {x,z,d,at,side,lined} of sides(site,layout)){
      pieces.length=0;if(at===OPEN){if(lined)continue;if(side==='rail')raiseEdge(kit,x,z,d);else raiseFront(kit,x,z,d);}else raiseBay(kit,x,z,d);
      const [dx,dz]=DIR[d],limit=lined?1.36:1.82,open=at===OPEN?side==='rail':site.hollow(x,z,d);
      for(const p of pieces)for(let i=0;i<p.index.length;i+=3){
        let near=9,far=-9,low=9;for(let k=0;k<3;k++){const v=p.index[i+k]*3,u=(p.position[v]-x*4)*dx+(p.position[v+2]-z*4)*dz;near=Math.min(near,u);far=Math.max(far,u);low=Math.min(low,p.position[v+1]);}
        assert.ok(low>2.79||near>limit-.001,`seed ${seed} ${x},${z} side ${d}: ${p.key} stands at ${near.toFixed(3)}, ${low.toFixed(2)} high`);
        if(!open)assert.ok(far<2.19,`seed ${seed} ${x},${z} side ${d}: ${p.key} goes ${far.toFixed(2)} deep where somebody can stand`);
        assert.ok(open&&at===OPEN||far<3.32,`seed ${seed} ${x},${z} side ${d}: ${p.key} goes ${far.toFixed(2)} deep`);
      }
    }
  }
});

void test('behind a recess lies nothing: no cell, no garden and no structure',()=>{
  for(const seed of EVERY){const {site,layout}=listener(seed);for(const {x,z,d} of sides(site,layout)){if(!site.hollow(x,z,d))continue;const [dx,dz]=DIR[d];assert.equal(site.at(x+dx,z+dz),VOID,`seed ${seed} ${x},${z}`);assert.ok(layout.structures.at(x+dx,z+dz)<0,`seed ${seed} ${x},${z}: a structure`);}}
});

/** The whole of the works, as the house asks for it. */
function build(seed:number,mobile=false){
  const o=listener(seed,mobile),{kit,layout}=o;for(const c of layout.cells)if(o.site.at(c.x,c.z)!==OTHER)buildMountainCell(kit,c);
  for(const w of layout.walls)if(!w.open)buildMountainWall(kit,w);for(const n of layout.narrows)buildMountainLane(kit,n);for(const r of layout.rooms)buildMountainRoom(kit,r,false);return o;
}
void test('everything that is handed over can be drawn, and the same night builds the same mountain',()=>{
  for(const seed of THREE_SEEDS){
    const {pieces,lamps}=build(seed),again=build(seed);assert.equal(again.pieces.length,pieces.length);assert.deepEqual(again.lamps,lamps);
    pieces.forEach((p,i)=>{
      assert.ok(p.attributes.includes('position')&&p.attributes.includes('uv'),p.key);assert.ok(p.index.length>0);const n=p.position.length/3;
      for(const v of p.index)assert.ok(v<n);let sum=0;for(const v of p.position)sum+=v;assert.ok(Number.isFinite(sum),`${p.key} has a hole in its numbers`);
      let other=0;for(const v of again.pieces[i].position)other+=v;assert.equal(other,sum);
    });
  }
});

void test('no bay costs more than it shows',()=>{
  for(const mobile of [false,true]){
    const {kit,pieces,site,layout}=listener(1,mobile),of=new Map<string,number[]>();
    for(const {x,z,d,at,lined} of sides(site,layout)){if(at===OPEN||lined)continue;pieces.length=0;raiseBay(kit,x,z,d);const style=site.style(x,z),{letter,special}=choose(site,style,x,z,d,depthOf(site,x,z,d)),k=style+' '+(special?special.id:letter);(of.get(k)??of.set(k,[]).get(k)!).push(triangles(pieces));}
    for(const [k,n] of of){const mean=n.reduce((a,b)=>a+b,0)/n.length,special=!/quiet|frame|plain/.test(k);assert.ok(mean<=(special?450:mobile?100:130),`${k}: ${mean.toFixed(0)} triangles`);}
  }
});

void test('lamps hang where a head cannot meet them, and the thing of a room leaves its doors free',()=>{
  for(const seed of THREE_SEEDS){
    const {lamps,blocks,layout,site}=build(seed);for(const l of lamps)assert.ok(l.y>=1.3&&l.y<3.6);
    for(const b of blocks)for(const o of layout.doors){const dx=Math.max(0,Math.abs(o.x-b.x)-b.w/2),dz=Math.max(0,Math.abs(o.z-b.z)-b.d/2);assert.ok(Math.hypot(dx,dz)>.75,`seed ${seed}: something at ${b.x},${b.z} stands before a door`);}
    assert.ok(layout.rooms.some(r=>site.at(r.x1,r.z1)===HOUSE)&&layout.rooms.some(r=>site.at(r.x1,r.z1)===UNDER));
  }
});
void test('every special bay has a name of its own',()=>{for(const w of Object.values(WORKS)){const ids=w.specials.map(s=>s.id);assert.equal(new Set(ids).size,ids.length);assert.ok(ids.length>=4);}});

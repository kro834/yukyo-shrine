import assert from 'node:assert/strict';
import test from 'node:test';
import type {Kit} from '../app/build-kit.ts';
import {DIR,type Dir} from '../app/corridor-plans.ts';
import {insideOf} from '../app/house/panels.ts';
import {parallelArea,parallelOpen,type ParallelArea} from '../app/parallel-world.ts';
import {SPECIALS,bayAt,hollow,isLined,wallAt} from '../app/parallel/bays.ts';
import {layCell} from '../app/parallel/cells.ts';
import {NEEDS,dressLining,dressWall} from '../app/parallel/dress.ts';
import {furnishRoom} from '../app/parallel/room.ts';
import type {Cell} from '../app/shrine-layout.ts';
import {layoutOf,raised,type Piece} from './house-bench.ts';

const at=(c:{x:number;z:number})=>c.x+','+c.z;
/** Everything this place raises in its low field, with the pieces of every cell by themselves. */
function lanes(seed:number,mobile=false){
  const from=new Map<string,[number,number][]>(),flaws:string[]=[];let count=0;
  const out=raised('parallel',seed,kit=>{
    const {layout,add,batch}=kit,note=(k:string,run:()=>void)=>{const a=count;run();const l=from.get(k)??[];l.push([a,count]);from.set(k,l);};
    for(const m of ['box','board','geometry','slab'] as const){const own=(batch as any)[m];(batch as any)[m]=(...a:unknown[])=>{count++;return own.apply(batch,a);};}
    kit.add=(g,m)=>{for(const name of ['position','normal','uv'])if(!g.getAttribute(name))flaws.push(m+' lacks '+name);add(g,m);};
    for(const c of layout.cells){kit.stand(c.x,c.z);note(at(c),()=>layCell(kit as Kit,c));}
    for(const w of layout.walls){if(w.open)continue;const [x,z]=insideOf(w);kit.stand(x,z);note(x+','+z,()=>dressWall(kit,w));}
    for(const n of layout.narrows){const c=layout.grid.get(Math.round(n.x/4)+','+Math.round(n.z/4))!;kit.stand(c.x,c.z);note(at(c),()=>dressLining(kit,c,n.alongX));}
    return [];
  },{mobile});
  return {...out,flaws,of:(k:string)=>(from.get(k)??[]).flatMap(([a,b])=>out.pieces.slice(a,b))};
}
const special=(layout:ReturnType<typeof layoutOf>,seed:number,c:Cell)=>{
  const b=bayAt(layout,seed,c);const front=b.front as Dir;if(b.special<0||b.front<0||b.sloping||b.ends[front])return false;const [dx,dz]=DIR[front];
  return b.edges[front]==='wall'?isLined(layout,c.x,c.z)||hollow(layout,c.x+dx,c.z+dz):b.edges[front]==='rail'&&hollow(layout,c.x+dx,c.z+dz);
};

void test('no four cells in a row look alike, and neighbouring specials differ',()=>{
  for(let seed=1;seed<=12;seed++){
    const layout=layoutOf('parallel',seed),seen:Partial<Record<ParallelArea,Set<number>>>={};
    for(const c of layout.cells){
      const b=bayAt(layout,seed,c);if(special(layout,seed,c))(seen[b.area]??=new Set()).add(b.special);
      for(const [dx,dz] of [DIR[0],DIR[2]]){
        const row=[0,1,2,3].map(i=>layout.grid.get((c.x+dx*i)+','+(c.z+dz*i)));if(row.some(o=>!o||o.section==='structure'||o.section==='room'))continue;
        const kinds=row.map(o=>{const p=bayAt(layout,seed,o!);return p.area+':'+(p.special>=0?'s'+p.special:'q'+p.quiet);});
        assert.ok(new Set(kinds).size>1,`seed ${seed}: four alike from ${at(c)}: ${kinds[0]}`);
        const [a,,,d]=row.map(o=>bayAt(layout,seed,o!));if(a.special>=0&&d.special>=0&&a.area===d.area)assert.notEqual(a.special,d.special,`seed ${seed}: the same bay again after ${at(c)}`);
      }
    }
    for(const area of Object.keys(SPECIALS) as ParallelArea[])assert.ok((seen[area]?.size??0)>=(area==='office'||area==='pool'?4:2),`seed ${seed}: ${area} shows ${[...seen[area]??[]]}`);
  }
});
void test('nothing stands in the way, and nothing is let into a wall that has something behind it',()=>{
  for(const [seed,mobile] of [[1,false],[17,false],[2,true]] as const){
    const {layout,of,flaws}=lanes(seed,mobile),wrong=new Map<string,string>();assert.deepEqual(flaws.slice(0,5),[]);
    for(const c of layout.cells){
      const b=bayAt(layout,seed,c),along=layout.narrows.find(n=>n.x===c.x*4&&n.z===c.z*4)?.alongX;
      for(const p of of(at(c))){
        for(const v of [...p.min,...p.max])assert.ok(Number.isFinite(v),`seed ${seed}: not a number at ${at(c)}`);
        const low=p.min[1],high=p.max[1];if(high<=.06||low>=2.799)continue;
        const reach=DIR.map(([dx,dz],d)=>{const lined=along!==undefined&&(along?d>=2:d<2);return b.edges[d]==='open'||b.edges[d]==='door'?9:lined?1.36:1.82;});
        const inside=p.max[0]>c.x*4-reach[1]+SLACK&&p.min[0]<c.x*4+reach[0]-SLACK&&p.max[2]>c.z*4-reach[3]+SLACK&&p.min[2]<c.z*4+reach[2]-SLACK;
        const own=()=>JSON.stringify([p.min,p.max].map(v=>[(v[0]-c.x*4).toFixed(2),v[1].toFixed(2),(v[2]-c.z*4).toFixed(2)])),who=`${b.area} bay ${b.special} ${p.material}`;if(inside&&!onTread(p,b.sloping)&&!inCorner(p,c,(x,z)=>layout.grid.has(x+','+z)))wrong.set(who+' in the way',`${at(c)} ${b.edges} ${own()}`);
        DIR.forEach(([dx,dz],d)=>{
          const out=dx>0?p.max[0]-c.x*4:dx<0?c.x*4-p.min[0]:dz>0?p.max[2]-c.z*4:c.z*4-p.min[2];if(out<2.25)return;
          if(out>=3.9||b.edges[d]==='open'||b.edges[d]==='door'||b.edges[d]==='shared'||!hollow(layout,c.x+dx,c.z+dz))wrong.set(who+' reaches into something',`${out.toFixed(2)} ${at(c)} ${b.edges} ${own()}`);
        });
      }
    }
    assert.deepEqual([...wrong],[],`seed ${seed}${mobile?' phone':''}`);
  }
});
/** The hand of a clock lies on its dial: a finger of tolerance. */
const SLACK=.016;
/** A post in a corner of the walk that no way goes round. */
const inCorner=(p:Piece,c:Cell,has:(x:number,z:number)=>boolean)=>{const x=(p.min[0]+p.max[0])/2-c.x*4,z=(p.min[2]+p.max[2])/2-c.z*4;return Math.min(Math.abs(x),Math.abs(z))>1.9&&!has(c.x+Math.sign(x),c.z+Math.sign(z));};
/** The risers of a climb stand across the way: that is what they are for. */
const onTread=(p:Piece,sloping:boolean)=>sloping&&p.max[1]<.2;
void test('the same seed raises the same house, another seed another one',()=>{
  const sum=(seed:number)=>{let h=0;for(const p of lanes(seed).pieces)for(const v of [...p.min,...p.max])h=Math.imul(h,31)+Math.round(v*1000)|0;return h;};
  const a=sum(3);assert.equal(sum(3),a);assert.notEqual(sum(4),a);
});
void test('every stretch has exactly one lamp, in its own cell and over something that shines',()=>{
  for(const mobile of [false,true]){
    const {layout,lamps,pieces}=lanes(17,mobile),count=new Map<string,number>(),shine=pieces.filter(p=>['light','coolLight','washiLit'].includes(p.material));
    for(const l of lamps){const k=Math.round(l.position.x/4)+','+Math.round(l.position.z/4);count.set(k,(count.get(k)??0)+1);assert.ok(layout.grid.has(k),'a lamp outside the house at '+k);}
    for(const c of layout.cells){
      assert.equal(count.get(at(c))??0,c.lamp===true?1:0,`${parallelArea(c.kind)} ${at(c)}`);if(c.lamp!==true)continue;
      const l=lamps.find(o=>Math.round(o.position.x/4)===c.x&&Math.round(o.position.z/4)===c.z)!,y=l.position.y;
      const bright=shine.some(p=>Math.hypot(...[0,1,2].map(i=>{const v=i===1?y:i===0?l.position.x:l.position.z;return Math.max(p.min[i]-v,0,v-p.max[i]);}))<1.1);
      assert.ok(bright,`${parallelArea(c.kind)} bay ${bayAt(layout,17,c).special} ${at(c)}: light out of nothing`);
    }
  }
});
void test('a bay costs what it may',()=>{
  for(const [mobile,mean,most] of [[false,240,1600],[true,160,900]] as const){
    let worst=0,which='';const {layout,of,total}=lanes(17,mobile),sums=new Map<string,[number,number]>();
    for(const c of layout.cells){const b=bayAt(layout,17,c),k=b.area+(special(layout,17,c)?' '+b.special:' –'),n=of(at(c)).reduce((s,p)=>s+p.triangles,0),v=sums.get(k)??[0,0];v[0]+=n;v[1]++;sums.set(k,v);if(n>worst){worst=n;which=k+' '+at(c);}}
    if(process.env.SHOW)console.log(mobile?'phone':'desk',total,[...sums].sort().map(([k,[n,m]])=>`${k}: ${Math.round(n/m)} x${m}`).join('\n'));
    assert.ok(worst<=most,`${which}: ${worst}`);assert.ok(total/layout.cells.length<=mean,`${mobile?'phone':'desk'} ${total/layout.cells.length} a cell`);
  }
});
void test('rooms keep the ground that was always theirs',()=>{
  const {layout,pieces,obstacles}=raised('parallel',17,kit=>{for(const r of kit.layout.rooms){kit.level(kit.layout.land((r.x1+r.x2)*2,(r.z1+r.z2)*2));furnishRoom(kit,r,false);}return [];});
  const own=(p:Piece)=>obstacles.some(o=>p.min[0]>=o.minX-.12&&p.max[0]<=o.maxX+.12&&p.min[2]>=o.minZ-.35&&p.max[2]<=o.maxZ+.35);
  for(const p of pieces)assert.ok(p.max[1]<=.06||p.min[1]>=2.79||own(p),`${p.material} ${JSON.stringify([p.min,p.max])}`);
  assert.ok(layout.rooms.length*2>=obstacles.length);
  for(const w of layout.walls.slice(0,40))if(!w.twoSided)assert.ok(wallAt(layout,...insideOf(w),DIR.findIndex(([dx,dz])=>dx===-w.insideX&&dz===-w.insideZ) as Dir));
  assert.ok(layout.cells.some(c=>parallelOpen(c.kind)));
});

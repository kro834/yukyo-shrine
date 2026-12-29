import assert from 'node:assert/strict';
import test from 'node:test';
import {DIR} from '../app/corridor-plans.ts';
import {BOARD,boardPlace,bridgeMouths,nameCard,nameParts,raiseBoards,scrollCard,SCROLLS,signPicture} from '../app/house/boards.ts';
import {boatCeiling} from '../app/house/cells.ts';
import {END_POWER,maskHomes,planEnds,raiseEnds,TWIN_CLEAR,TWINS} from '../app/house/ends.ts';
import {buildNarrow,lampSide,NICHE_POWER} from '../app/house/narrows.ts';
import {NICHE} from '../app/narrow-interior.ts';
import type {Kit} from '../app/build-kit.ts';
import {gatedCells} from '../app/movers.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {layoutOf,perCell,raised,STAGES,type Piece} from './house-bench.ts';

/** The step of raise.ts that builds the linings. */
function* raiseNarrows(kit:Kit){for(const n of kit.layout.narrows){yield;kit.stand(Math.round(n.x/4),Math.round(n.z/4));buildNarrow(kit,n);}}
const PLAIN:ReadonlySet<string>=new Set(['shrine','abyss','outer','error']);
const print=(pieces:readonly Piece[])=>pieces.map(p=>p.material+[...p.min,...p.max].map(v=>v.toFixed(3)).join()).join('|');
/** A piece seen from the edge that something stands at: how near it comes to the middle of the cell, and how far it goes. */
const depth=(p:Piece,x:number,z:number,dx:number,dz:number)=>dx?[(dx>0?p.min[0]-x:x-p.max[0]),(dx>0?p.max[0]-x:x-p.min[0])]:[(dz>0?p.min[2]-z:z-p.max[2]),(dz>0?p.max[2]-z:z-p.min[2])];

test('nothing of a lining stands out of its plane or comes under 2.80 m over the middle, on all nine stages',()=>{
  for(const stage of STAGES)for(const mobile of [false,true]){
    const {pieces,layout,obstacles,slices}=raised(stage,1,raiseNarrows,{mobile});assert.equal(slices,layout.narrows.length);assert.equal(obstacles.length,0);
    const cells=new Map(layout.narrows.map(n=>[Math.round(n.x/4)+','+Math.round(n.z/4),n]));
    for(const p of pieces){
      const n=cells.get(Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8));assert.ok(n,stage+': a piece outside every lined cell');
      const c=n.alongX?2:0,at=c?n.z:n.x,near=Math.max(p.min[c]-at,at-p.max[c]);
      if(near<.68)assert.ok(p.min[1]>=2.797,`${stage}: ${p.material} hangs at ${p.min[1].toFixed(3)} over the middle`);
      // Stages with walls of their own have reliefs of a few centimetres, as they always had.
      if(p.min[1]<2.3&&p.max[1]>.03)assert.ok(near>=(PLAIN.has(stage)?1.359:1.22),`${stage}: ${p.material} stands ${near.toFixed(3)} from the middle at ${p.min[1].toFixed(2)}`);
    }
  }
});
test('every lined cell with a lamp has one andon, low and in the wall, and the sides alternate',()=>{
  for(const stage of ['shrine','abyss','outer','orchestra','error'] as const){
    const {lamps,layout}=raised(stage,2,raiseNarrows),lit=layout.narrows.filter(n=>layout.grid.get(n.x/4+','+n.z/4)?.lamp);assert.equal(lamps.length,lit.length,stage);
    lamps.forEach((l,i)=>{
      const n=lit[i],u=n.alongX?l.position.z-n.z:l.position.x-n.x;assert.equal(l.power,NICHE_POWER);assert.equal(Math.sign(u),lampSide(n.x/4,n.z/4));assert.ok(Math.abs(u)>1.1&&Math.abs(u)<1.36);
      if(layout.grid.get(n.x/4+','+n.z/4)!.kind!=='yokocho')assert.ok(Math.abs(l.position.y-NICHE.y)<.05);
    });
  }
  for(const step of [1,3])for(let i=0;i<9;i++)assert.equal(lampSide(i*step,4),-lampSide((i+1)*step,4));
});
test('something lit stands at the end of every long view, against its wall and inside its budget',()=>{
  for(const stage of STAGES)for(const mobile of [false,true]){
    const seed=mobile?2:1,{pieces,layout,lamps,obstacles,slices}=raised(stage,seed,raiseEnds,{mobile}),ends=planEnds(layout,seed,stage);
    assert.ok(ends.length>=layout.plan.ends.length-6,`${stage}: ${ends.length} of ${layout.plan.ends.length}`);assert.equal(slices,ends.length);assert.equal(lamps.length,ends.length);assert.ok(lamps.every(l=>l.power===END_POWER));
    assert.equal(obstacles.length,ends.filter(e=>e.twin==='bell'||e.twin==='stand').length);
    const count=perCell(pieces),same=new Map<string,number>();for(const e of ends)same.set(e.x+','+e.z,(same.get(e.x+','+e.z)??0)+1);
    ends.forEach((e,i)=>{
      const [dx,dz]=DIR[e.dir],x=e.x*4,z=e.z*4,k=e.x+','+e.z,c=layout.grid.get(k)!;assert.ok(layout.structures.at(e.x,e.z)<0);
      const u=(lamps[i].position.x-x)*dx+(lamps[i].position.z-z)*dz;assert.ok(u>1.2&&u<1.45,'the flame burns before the wall');
      if(same.get(k)!>1)return;
      // Where a stage draws all six faces of every box, the same few boxes weigh twice as much.
      const limit=e.twin?mobile?420:960:stage==='mountain'?420:160;assert.ok(count.get(k)!<=limit,`${stage} ${e.twin??e.sort}: ${count.get(k)} triangles`);
      for(const p of pieces){if(Math.abs((p.min[0]+p.max[0])/2-x)>2||Math.abs((p.min[2]+p.max[2])/2-z)>2)continue;const [near,far]=depth(p,x,z,dx,dz),floor=e.twin==='bell'?.98:e.twin==='stand'?1.3:1.445;
        assert.ok(near>=floor-.001&&far<=2.001,`${stage} ${e.twin??e.sort}: ${p.material} from ${near.toFixed(2)} to ${far.toFixed(2)}`);assert.ok(p.max[1]<=(boatCeiling({stage,...flags(stage)} as Kit,c)?c.h-.48:c.h-.2)+(stage==='mountain'?60:0),`${stage} ${e.sort} reaches ${p.max[1].toFixed(2)} under ${c.h}`);}
    });
  }
});
const flags=(stage:string)=>({hotel:stage==='ultrareal',mountain:stage==='mountain',parallel:stage==='parallel',circus:stage==='circus',gothic:stage==='orchestra'});
test('the same seed deals the same ends, another seed others, and never one sort twice running',()=>{
  const a=planEnds(layoutOf('shrine',1),1,'shrine');assert.deepEqual(planEnds(layoutOf('shrine',1),1,'shrine'),a);assert.notDeepEqual(planEnds(layoutOf('shrine',1),9,'shrine').map(e=>e.sort),a.map(e=>e.sort));
  assert.equal(print(raised('shrine',1,raiseEnds).pieces),print(raised('shrine',1,raiseEnds).pieces));
  for(const stage of STAGES){const ends=planEnds(layoutOf(stage,1),1,stage);for(let i=1;i<ends.length;i++)assert.notEqual(ends[i].sort,ends[i-1].sort);
    const twice=ends.filter((e,i)=>ends.some((o,j)=>j<i&&o.dir===e.dir&&o.sort===e.sort&&Math.abs(o.x-e.x)+Math.abs(o.z-e.z)===1)).length;assert.ok(twice<=4,`${stage}: ${twice} neighbours alike`);assert.ok(new Set(ends.map(e=>e.sort)).size>=4,stage);}
});
test('four honest twins, far from every mask and every lantern, and none where no mask pretends to be a thing',()=>{
  for(const stage of STAGES)for(const seed of [1,2,3]){
    const layout=layoutOf(stage,seed),twins=planEnds(layout,seed,stage).filter(e=>e.twin);
    if(stage==='ultrareal'||stage==='parallel'||stage==='error'){assert.equal(twins.length,0);continue;}
    assert.deepEqual(twins.map(e=>e.twin).sort(),[...TWINS].sort(),stage+seed);
    for(const e of twins){
      for(const h of maskHomes(layout))assert.ok(Math.hypot(h.x-e.x*4,h.z-e.z*4)>=TWIN_CLEAR.home);
      for(const [x,z] of layout.plan.lanterns)assert.ok(Math.abs(x-e.x)+Math.abs(z-e.z)>=TWIN_CLEAR.lantern);
      assert.ok(!layout.plan.gardens.some(g=>g.cells.some(([x,z])=>x===e.x&&z===e.z)));
    }
  }
});
test('the homes that the twins keep away from are the homes of the masks',()=>{
  for(const [stage,seed] of [['shrine',2],['outer',1],['orchestra',3]] as const){
    const l=layoutOf(stage,seed),shuts=gatedCells(l.movers,l.plan),real=new Enemies(l.walked,[...l.obstacles,...new Doors(l.doors).frames],undefined,p=>shuts.has(p.x/4+','+p.z/4)||l.structures.reserved(p.x/4,p.z/4)).actors.filter(e=>!e.homeFloor),known=maskHomes(l);
    assert.equal(real.length,known.length);real.forEach((e,i)=>assert.ok(Math.hypot(e.home.x-known[i].x,e.home.z-known[i].z)<.01,`${stage} ${i}`));
    for(const e of planEnds(l,seed,stage))if(e.twin)for(const m of real)assert.ok(Math.hypot(m.home.x-e.x*4,m.home.z-e.z*4)>=TWIN_CLEAR.home,stage+' '+e.twin);
  }
});
test('a board hangs at the right hand of every mouth of a bridge and names the house beyond',()=>{
  for(const stage of STAGES){
    const {pieces,layout,obstacles}=raised(stage,1,raiseBoards),mouths=bridgeMouths(layout),signs=pieces.filter(p=>p.material==='sign');assert.equal(obstacles.length,0);
    assert.ok(mouths.length>=layout.plan.bridges.length*2-4,`${stage}: ${mouths.length} mouths of ${layout.plan.bridges.length} bridges`);
    for(const m of mouths){
      const [dx,dz]=DIR[m.dir],{t,u}=boardPlace({layout,mobile:false},m),x=m.x*4+dx*u-dz*t,z=m.z*4+dz*u+dx*t;
      if(layout.narrows.some(n=>n.x===m.x*4&&n.z===m.z*4))continue;
      const s=signs.filter(p=>Math.hypot((p.min[0]+p.max[0])/2-x,(p.min[2]+p.max[2])/2-z)<.25);assert.ok(s.length>=1,stage+': no name at a mouth');for(const p of s)assert.ok(stage==='mountain'||p.min[1]>.6&&p.max[1]<=BOARD.top+.001,`${stage} ${layout.grid.get(m.x+','+m.z)!.section} ${p.min[1]} ${p.max[1]}`);
      assert.ok(m.ahead!==m.behind&&layout.plan.buildings[m.ahead]);
    }
    // They keep out of the middle of the way.
    for(const p of pieces)assert.ok(mouths.some(m=>Math.abs((p.min[0]+p.max[0])/2-m.x*4)<=2.01&&Math.abs((p.min[2]+p.max[2])/2-m.z*4)<=2.01));
  }
});
test('every name has its own part of the picture, and without a document there is no picture',()=>{
  assert.equal(signPicture(['一の渦']),null);
  const range=(g:ReturnType<typeof nameCard>)=>{const uv=g.getAttribute('uv'),x=[...Array(uv.count).keys()].map(i=>uv.getX(i)),y=[...Array(uv.count).keys()].map(i=>uv.getY(i));return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)];};
  const parts=[...Array.from({length:25},(_,i)=>range(nameCard(i,.36,1.6))),...Array.from({length:SCROLLS},(_,i)=>range(scrollCard(i,.45,1.5)))];
  parts.forEach((a,i)=>{assert.ok(a.every(v=>v>=0&&v<=1));parts.forEach((b,j)=>{if(j>i)assert.ok(a[1]<=b[0]||b[1]<=a[0]||a[3]<=b[2]||b[3]<=a[2],i+' over '+j);});});
  assert.deepEqual(nameParts('縁の下・一の渦'),{place:'縁の下',which:'一の',what:'渦'});assert.deepEqual(nameParts('はじまりの間'),{place:'',which:'',what:'はじまりの間'});
});
test('the boards are written anew when the font of the game arrives, stroke for stroke at the same place, and never after the world is gone',async()=>{
  type Fonts={check:()=>boolean;load:()=>Promise<unknown[]>};const holder=globalThis as {document?:unknown},before=holder.document;
  const write=async(fonts:Fonts|undefined,leave=false)=>{
    const words:string[]=[],plain=()=>{},pen=new Proxy({} as Record<string,unknown>,{get:(own,k)=>k in own?own[k as string]:k==='fillText'?(...a:unknown[])=>{words.push(a.join());}:k==='createLinearGradient'?()=>({addColorStop:plain}):plain,set:(own,k,v)=>{own[k as string]=v;return true;}});
    holder.document={fonts,createElement:()=>({width:0,height:0,getContext:()=>pen})};
    const picture=signPicture(['拝殿','縁の下・一の渦'])!;assert.ok(picture);const first=words.length,version=picture.version;if(leave)picture.dispose();await new Promise(done=>setTimeout(done,0));
    return {first:words.slice(0,first),later:words.slice(first),redrawn:picture.version>version};
  };
  try{
    const late=await write({check:()=>false,load:async()=>[{}]});assert.ok(late.first.length>0);assert.deepEqual(late.later,late.first);assert.ok(late.redrawn);
    for(const [fonts,leave] of [[{check:()=>true,load:async()=>[{}]},false],[{check:()=>false,load:async()=>[]},false],[{check:()=>false,load:async()=>{throw new Error('offline');}},false],[{check:()=>false,load:async()=>[{}]},true],[undefined,false]] as [Fonts|undefined,boolean][]){const once=await write(fonts,leave);assert.ok(once.first.length>0);assert.equal(once.later.length,0);}
  }finally{if(before===undefined)delete holder.document;else holder.document=before;}
});

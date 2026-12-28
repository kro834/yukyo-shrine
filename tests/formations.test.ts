import test from 'node:test';
import assert from 'node:assert/strict';
import {DIR,LONGEST,POOL,UNDER,turned} from '../app/corridor-plans.ts';
import {FORMATIONS,type Formation} from '../app/formations.ts';
/** The drawings by themselves, before any bridge is laid: whatever is wrong here is wrong in every world that uses them. */
const SIGNS=' o~.,=T^bABCD',WAY='.,=T^b',EDGE=8,/** They keep the shape they had in the lattice, and bridges, stairs and rails are fitted to it: corridor on the outermost line, longer lines, wider floor. */FIXED=new Set(['annex','ring']);
/** The great stair never has a fourth room, and the ring brings its own walls. */
const ROOMS:Readonly<Record<string,string>>={annex:'ABC'};
type At=readonly [x:number,z:number];
const name=([x,z]:At)=>x+','+z,within=[...Array(17).keys()].map(i=>i-EDGE);
/** One drawing with its fourth room, or with a yard in its place. */
function read(f:Formation,four:boolean){
 const sign=(x:number,z:number)=>{const c=f.rows[z+EDGE]?.[x+EDGE]??' ';return c==='D'&&!four?'y':c;},way=(x:number,z:number)=>WAY.includes(sign(x,z)),cells=within.flatMap(z=>within.filter(x=>way(x,z)).map((x):At=>[x,z]));
 const next=([x,z]:At)=>DIR.map(([a,b]):At=>[x+a,z+b]).filter(([u,v])=>way(u,v));
 /** How many ways hang together with the first one, one step left out. */
 const reach=(a='',b='')=>{const seen=new Set([name(cells[0])]),list=[cells[0]];for(const c of list)for(const n of next(c)){const k=name(c),m=name(n);if(seen.has(m)||k===a&&m===b||k===b&&m===a)continue;seen.add(m);list.push(n);}return seen.size;};
 return {id:f.id+(four?' ABCD':' ABC'),fixed:FIXED.has(f.id),names:[...(ROOMS[f.id]??'ABCD')].filter(n=>four||n!=='D'),sign,way,cells,next,reach};
}
const DRAWINGS=FORMATIONS.flatMap(f=>[true,false].map(four=>read(f,four))),OPEN=DRAWINGS.filter(d=>!d.fixed);

test('a drawing is 17 rows of 17 known signs, and every building that is dealt has one',()=>{
 for(const f of FORMATIONS){assert.equal(f.rows.length,17,f.id);for(const [i,row] of f.rows.entries()){assert.equal(row.length,17,f.id+' row '+i);for(const c of row)assert.ok(SIGNS.includes(c),f.id+' row '+i+': '+c);}}
 const drawn=new Set(FORMATIONS.map(f=>f.id));assert.equal(drawn.size,FORMATIONS.length);
 const dealt=new Set([POOL,UNDER].flatMap(p=>Object.values(p)).flatMap(list=>list.map(([id])=>id)));for(const id of [...dealt,'haiden','tsukimichi','annex','ring'])assert.ok(drawn.has(id),id);
 assert.equal(drawn.size,dealt.size+4,'none is drawn that nobody builds');
});
test('nothing walkable lies on the outermost line, where the moat begins',()=>{
 for(const d of OPEN)assert.deepEqual(d.cells.filter(([x,z])=>Math.abs(x)===EDGE||Math.abs(z)===EDGE),[],d.id);
});
test('every room is a rectangle of 3 to 5 cells with a way on two sides or more',()=>{
 for(const d of DRAWINGS)for(const n of d.names){
  const cells=within.flatMap(z=>within.filter(x=>d.sign(x,z)===n).map((x):At=>[x,z])),xs=cells.map(c=>c[0]),zs=cells.map(c=>c[1]);assert.ok(cells.length,d.id+' has no room '+n);
  const w=Math.max(...xs)-Math.min(...xs)+1,h=Math.max(...zs)-Math.min(...zs)+1;assert.equal(w*h,cells.length,d.id+' room '+n+' is no rectangle');assert.ok(Math.min(w,h)>=3&&Math.max(w,h)<=5,d.id+' room '+n+' '+w+'×'+h);
  assert.ok(DIR.filter(([a,b])=>cells.some(([x,z])=>d.way(x+a,z+b))).length>=2,d.id+' room '+n+' has one side');
 }
});
test('all ways hang together without passing through a room',()=>{
 for(const d of DRAWINGS)assert.equal(d.reach(),d.cells.length,d.id);
});
test('no way ends blind',()=>{
 for(const d of DRAWINGS)assert.deepEqual(d.cells.filter(c=>d.next(c).length<2),[],d.id);
});
test('no single step parts a building in two',()=>{
 for(const d of DRAWINGS)for(const c of d.cells)for(const [a,b] of [[1,0],[0,1]]){const n:At=[c[0]+a,c[1]+b];if(d.way(...n))assert.equal(d.reach(name(c),name(n)),d.cells.length,d.id+' '+name(c)+' > '+name(n));}
});
test('only halls are wider than one cell, and the shores of 洲浜',()=>{
 for(const d of OPEN)for(const [x,z] of d.cells){
  const square=[[0,0],[1,0],[0,1],[1,1]].map(([a,b])=>d.sign(x+a,z+b));if(!square.every(c=>WAY.includes(c)))continue;
  // The corridors of 洲浜 run along its islands of floor, and once round a bend beside each other.
  assert.ok(square.every(c=>c==='=')||d.id.startsWith('suhama')&&square.every(c=>c==='='||c==='.'),d.id+' '+x+','+z);
 }
});
test('no straight line is longer than the longest of a plan',()=>{
 for(const d of OPEN)for(const [x,z] of d.cells)for(const [a,b] of [[1,0],[0,1]]){let n=1;while(d.way(x+a*n,z+b*n))n++;assert.ok(n<=LONGEST,d.id+' '+x+','+z+' runs '+n);}
});
test('every building has a crossing for its lantern',()=>{
 for(const d of DRAWINGS)assert.ok(d.cells.some(c=>d.next(c).length>=3),d.id);
});
test('a wished height stands on a way of its drawing, and the climbs between them can be walked',()=>{
 for(const f of FORMATIONS)for(const four of [true,false]){
  const d=read(f,four);for(const [x,z] of f.wish)assert.ok(d.way(x,z),d.id+' '+x+','+z);
  // One metre a cell is the steepest there is: two wishes closer than their difference would pull each other flat.
  for(const [x,z,m] of f.wish){const far=new Map([[name([x,z]),0]]),list:At[]=[[x,z]];for(const c of list)for(const n of d.next(c))if(!far.has(name(n))){far.set(name(n),far.get(name(c))!+1);list.push(n);}
   for(const [u,v,o] of f.wish)assert.ok(Math.abs(o-m)<=far.get(name([u,v]))!,d.id+' '+x+','+z+' to '+u+','+v);}
 }
});
test('eight positions are eight different pictures of one drawing, and none loses a cell',()=>{
 const spots=within.flatMap(z=>within.map((x):At=>[x,z]));
 for(let t=0;t<8;t++)assert.equal(new Set(spots.map(([x,z])=>name(turned(x,z,t)))).size,17*17);
 assert.equal(new Set([0,1,2,3,4,5,6,7].map(t=>name(turned(3,1,t)))).size,8);
 for(const [x,z] of spots)for(let t=0;t<8;t++){const [u,v]=turned(x,z,t);assert.equal(Math.abs(u)+Math.abs(v),Math.abs(x)+Math.abs(z));}
});

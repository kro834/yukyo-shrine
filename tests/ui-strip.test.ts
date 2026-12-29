import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {seededRandom} from '../app/seeded-random.ts';
import {slot,stepAngle,wrapAngle} from '../app/hud-motion.ts';
import {stripHeld} from '../app/hud-rules.ts';
/** The marks on the band, moved by the code of the component itself: a bare Node cannot load it, so the piece without markup is cut out and run. */
const source=readFileSync(new URL('../app/bearing-strip.tsx',import.meta.url),'utf8'),from=source.indexOf('/** Percent of the element'),to=source.indexOf('/** Two marks are named only');assert.ok(from>0&&to>from);
const js=stripTypeScriptTypes(source.slice(from,to)).replace(/\/\*\*[^]*?\*\//g,'');
type Key='torii'|'bundle'|'stairs'|'station'|'toll';type Frame=Record<Key,number>;
type Mark={key:Key;room:number;named?:true};type El={dataset:Record<string,string|undefined>;style:Record<string,string>};
const {places,MARKS,letters}=new Function('slot','stepAngle','stripHeld',js+';return {places,MARKS,letters};')(slot,stepAngle,stripHeld) as {places:(root:unknown)=>(f:Frame)=>void;MARKS:readonly Mark[];letters:(s:string)=>number};
const NONE:Frame={torii:NaN,bundle:NaN,stairs:NaN,station:NaN,toll:NaN};
/** A band of `width` pixels in letters of `px`, with a word beside every mark that has one. */
function band(width:number,px:number,words:Partial<Record<Key,string>>){
 let writes=0;const els=new Map<Key,El>();
 for(const m of MARKS)els.set(m.key,{dataset:words[m.key]?{wide:letters(words[m.key]!).toFixed(1)}:{wide:'0'},style:new Proxy({} as Record<string,string>,{set(o,k,v){writes++;o[k as string]=v as string;return true;}})});
 const root={dataset:{em:(px/width*100).toFixed(2)},querySelector:(q:string)=>els.get(/data-mark=(\w+)/.exec(q)![1] as Key)},move=places(root);
 /** What is really painted, in pixels: an 18 px sign, its arrow at an end, its word. */
 const drawn=()=>MARKS.flatMap(m=>{
  const e=els.get(m.key)!;if(e.dataset.off!==undefined||e.style.opacity!=='1')return [];
  const word=words[m.key]&&e.dataset.near!=='word'?words[m.key]!:'',edge=Number(e.dataset.edge??0),wide=18+(edge?px*.62:0)+(word?px*letters(word):0),x=parseFloat(e.style.transform.slice(12))/100*width,a=edge<0?x:edge>0?x-wide:x-wide/2;
  return [{key:m.key,word,edge,a,b:a+wide}];
 });
 return {move:(f:Partial<Frame>)=>move({...NONE,...f}),drawn,els,writes:()=>writes};
}
const longest=[...readFileSync(new URL('../app/circus-plan.ts',import.meta.url),'utf8').matchAll(/name:'([^']+)乗り場'/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
test('no name and no distance lies over another sign, on any band, in letters of any size',()=>{
 assert.ok(longest.length>=5,longest);const next=seededRandom(0x57a1);
 for(const [width,px] of [[196,12],[196,18],[200,12],[200,18],[264,18],[360,13],[360,20],[810,44]] as const){
  const b=band(width,px,{torii:'245m',station:longest,bundle:'3'});
  for(let i=0;i<1500;i++){
   const f:Partial<Frame>={};for(const m of MARKS)if(next()<.75)f[m.key]=(next()*2-1)*Math.PI;b.move(f);const seen=b.drawn();
   for(const p of seen)for(const q of seen)if(p.word&&p.key!==q.key&&p.key!=='bundle')assert.ok(Math.min(p.b,q.b)-Math.max(p.a,q.a)<3,`${width}/${px}: ${p.key} ${p.word} over ${q.key}, ${JSON.stringify([p,q])}`);
  }
 }
});
test('alone at the end of the band the altar keeps its distance; beside the bundle it gives it up',()=>{
 const b=band(264,12,{torii:'122m',bundle:'3'});b.move({torii:3});assert.deepEqual(b.drawn().map(d=>[d.key,d.word,d.edge]),[['torii','122m',1]]);
 b.move({torii:3,bundle:2.6});const [bundle,torii]=b.drawn();assert.equal(torii.word,'');assert.ok(bundle.b<=torii.a+1,'they wait one after the other');
});
test('of two signs on one spot the more important stays, and one that is fading holds no place',()=>{
 const b=band(264,12,{torii:'20m'});b.move({torii:.4,toll:.42});assert.deepEqual(b.drawn().map(d=>d.key),['toll']);
 b.els.get('toll')!.dataset.off='';b.move({torii:.4,toll:.42});assert.deepEqual(b.drawn().map(d=>[d.key,d.word]),[['torii','20m']]);
 b.move(NONE);assert.deepEqual(b.drawn(),[]);
});
test('standing still writes nothing, and a turn by less than half a degree neither',()=>{
 const b=band(264,12,{torii:'122m',station:longest}),f={torii:stepAngle(.5),station:stepAngle(-1.9),stairs:stepAngle(.1)};b.move(f);const n=b.writes();
 for(let i=0;i<300;i++)b.move({torii:wrapAngle(f.torii+.002*Math.sin(i)),station:f.station,stairs:f.stairs});assert.equal(b.writes(),n);
});

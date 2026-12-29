import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_BINDINGS} from '../app/bindings.ts';
import {LORE} from '../app/lore.ts';
import {PREFERENCES_KEY,createMemory} from '../app/page-memory.ts';
import {DEFAULTS} from '../app/preferences.ts';
const shelf=(from:Record<string,unknown>={})=>{const kept=new Map(Object.entries(from).map(([k,v])=>[k,typeof v==='string'?v:JSON.stringify(v)]));return {kept,getItem:(k:string)=>kept.get(k)??null,setItem(k:string,v:string){kept.set(k,v);}};};
const desk={mobile:false,lessMotion:false},opened=(s=shelf())=>{const m=createMemory();m.load(s,desk);return m;};
test('before storage is read the page shows what a server knows',()=>{const m=createMemory();assert.equal(m.now().prefs,DEFAULTS);assert.equal(m.now().newcomer,true);assert.deepEqual(m.now().last,{stage:'shrine',mode:'normal'});});
test('damaged and foreign values cost the memory of that shelf and nothing else',()=>{
 const m=opened(shelf({[PREFERENCES_KEY]:'{broken','yukyo-records-v1':'[1','yukyo-archive-v1':'"x"','yukyo-guidance-v1':'7','yukyo-bindings-v1':'null','yukyo-last-v1':{stage:'nowhere',mode:'??'},'yukyo-roads-v1':{a:1}}));
 assert.deepEqual(m.now().bindings,DEFAULT_BINDINGS);assert.deepEqual([m.now().records,m.now().archive,m.now().roads],[{},[],[]]);assert.equal(m.now().last.stage,'shrine');assert.equal(m.now().prefs.fov,DEFAULTS.fov);
});
test('a forbidden or full storage throws nowhere',()=>{
 const bad={getItem():string{throw new Error('denied');},setItem(){throw new Error('full');}},m=createMemory();m.load(bad,desk);
 assert.equal(m.prefer({fov:90}).fov,90);m.found(LORE.shrine.notes[0].id);m.entered({stage:'outer',mode:'hard',replay:false});m.load(null,desk);assert.equal(m.prefer({fov:88}).fov,88);
});
test('preferences of an older release are converted alike on every visit, and once written never again',()=>{
 const s=shelf({[PREFERENCES_KEY]:{stickSensitivity:1.6,touchSensitivity:1,mouseSensitivity:2,fov:80}}),fast=(m:ReturnType<typeof opened>)=>[m.now().prefs.stickSensitivity,m.now().prefs.mouseSensitivity];
 assert.deepEqual(fast(opened(s)),[1,2.85]);const m=opened(s);assert.deepEqual(fast(m),[1,2.85]);m.prefer({fov:75});const n=opened(s);assert.deepEqual([...fast(n),n.now().prefs.fov],[1,2.85,75]);
});
test('a system that asks for less motion is heard until the visitor decides',()=>{
 const s=shelf({[PREFERENCES_KEY]:{fov:80}}),m=createMemory(),calm={mobile:false,lessMotion:true};m.load(s,calm);assert.equal(m.now().prefs.lessMotion,true);m.prefer({lessMotion:false});m.load(s,calm);assert.equal(m.now().prefs.lessMotion,false);
 m.prefer({motionRule:'auto'});assert.equal(m.now().prefs.lessMotion,true);m.heard(false);assert.equal(m.now().prefs.lessMotion,false);m.prefer({motionRule:'less'});m.heard(false);assert.equal(m.now().prefs.lessMotion,true);
});
test('what was chosen, found and won is there on the next visit; a replay changes neither the offer nor the roads',()=>{
 const s=shelf(),m=opened(s),note=LORE.outer.notes[1].id;
 m.entered({stage:'outer',mode:'nightmare',replay:false});m.entered({stage:'abyss',mode:'hard',replay:true});m.found(note);m.found(note);m.cleared({},'red');m.cleared({},'red');
 const n=opened(s).now();assert.deepEqual(n.last,{stage:'outer',mode:'nightmare'});assert.equal(n.newcomer,false);assert.deepEqual(n.archive,[note]);assert.deepEqual(n.roads,['red']);
});
test('a night cleared in another tab meanwhile is not written over',()=>{
 const s=shelf(),line={clears:1,bestTime:600,bestScore:5000,bestRank:'A' as const,fewestDeaths:0},here=opened(s),there=opened(s);
 there.cleared({...there.reread().records,'abyss:hard':line},'blue');here.cleared({...here.reread().records,'shrine:normal':line},'red');
 assert.deepEqual(Object.keys(opened(s).now().records).sort(),['abyss:hard','shrine:normal']);
 // Where nothing is remembered, this visit still knows what it has seen.
 const m=createMemory();m.load(null,desk);m.cleared({'shrine:normal':line});assert.deepEqual(m.reread().records,{'shrine:normal':line});
});

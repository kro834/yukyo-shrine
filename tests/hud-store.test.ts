import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore,INITIAL_HUD,type HudState} from '../app/hud-store.ts';

const count=()=>{const store=createStore<HudState>(INITIAL_HUD);let told=0;const stop=store.subscribe(()=>told++);return {store,stop,told:()=>told};};
test('six hundred equal patches tell nobody and keep every object',()=>{
 const {store,told}=count(),before=store.get(),{beads,seals,marks}=before;
 for(let i=0;i<600;i++)assert.equal(store.set({beads:structuredClone(beads),seals:structuredClone(seals),marks:structuredClone(marks),pacts:[],focus:null,light:true}),false);
 assert.equal(told(),0);assert.equal(store.get(),before);assert.equal(store.get().beads,beads);
});
test('one patch with two news tells once, and only what changed loses its identity',()=>{
 const {store,told}=count(),old=store.get();
 assert.equal(store.set({light:false,seals:{...old.seals,burst:{...old.seals.burst,ready:false,busy:14}}}),true);
 assert.equal(told(),1);const now=store.get();
 assert.notEqual(now.seals,old.seals);assert.notEqual(now.seals.burst,old.seals.burst);
 // A new wrapper round equal contents, as the sampler makes it, may not wake the other three seals.
 store.set({seals:structuredClone({...now.seals,burst:{...now.seals.burst,busy:13}})});
 assert.equal(told(),2);assert.equal(store.get().seals.stop,old.seals.stop);assert.equal(store.get().seals.mirror,old.seals.mirror);assert.equal(store.get().seals.burst.busy,13);
 assert.equal(old.seals.burst.busy,0,'the first state is never written to');
});
test('lists compare by content and by length; null, dropped keys and NaN are values like any other',()=>{
 const {store,told}=count();
 assert.equal(store.set({pacts:[{id:'bolt',spent:false}]}),true);const list=store.get().pacts;
 assert.equal(store.set({pacts:[{id:'bolt',spent:false}]}),false);assert.equal(store.get().pacts,list);
 assert.equal(store.set({pacts:[{id:'bolt',spent:false},{id:'net',spent:false}]}),true);assert.equal(store.get().pacts[0],list[0]);
 assert.equal(store.set({pacts:[]}),true);assert.ok(Array.isArray(store.get().pacts));
 assert.equal(store.set({rite:{seconds:8,breath:0}}),true);assert.equal(store.set({rite:null}),true);assert.equal(store.set({rite:null}),false);
 assert.equal(told(),5);
 const other=createStore<{a:{x?:number;y?:number};n:number}>({a:{x:1,y:2},n:NaN});
 assert.equal(other.set({n:NaN}),false);assert.equal(other.set({a:{x:1}}),true);assert.deepEqual(other.get().a,{x:1});assert.equal(other.set({a:{y:1}}),true);assert.deepEqual(other.get().a,{y:1});
});
test('a patch is not written to, and a listener may leave while it is told',()=>{
 const {store}=count(),patch=structuredClone(store.get().beads);patch.blue.held=2;const copy=structuredClone(patch);
 store.set({beads:patch});assert.deepEqual(patch,copy);assert.equal(store.get().beads.red,INITIAL_HUD.beads.red);
 let first=0,second=0;const stop=store.subscribe(()=>{first++;stop();});store.subscribe(()=>second++);
 store.set({light:false});store.set({light:true});assert.deepEqual([first,second],[1,2]);
});

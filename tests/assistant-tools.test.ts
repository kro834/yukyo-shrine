import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantTools,registerTools} from '../app/assistant-tools.ts';
import {DEFAULTS,type Preferences} from '../app/preferences.ts';
const make=()=>{let prefs:Preferences=DEFAULTS;const lights:boolean[]=[],[view,light]=assistantTools({prefs:()=>prefs,prefer:p=>prefs=p,light:on=>{lights.push(on);}});return {view,light,lights,prefs:()=>prefs};};
test('a helper changes settings one by one and is refused whole when one is wrong',()=>{
 const t=make();t.view.execute({fov:80,invertY:true});assert.deepEqual([t.prefs().fov,t.prefs().invertY],[80,true]);
 for(const wrong of [null,[],'fov',{fov:200},{speed:9},{quality:'best'},{fov:60,brightness:9}])assert.throws(()=>t.view.execute(wrong));assert.equal(t.prefs().fov,80);
});
test('the flashlight takes exactly one boolean',()=>{const t=make();assert.deepEqual(t.light.execute({enabled:false}),{enabled:false});assert.deepEqual(t.lights,[false]);for(const wrong of [{},null,{enabled:1},{enabled:true,more:1}])assert.throws(()=>t.light.execute(wrong));});
test('every property of the schema is a preference, and a browser without the place or with a refusal costs nothing',async()=>{
 const {view,light}=make();for(const key of Object.keys((view.inputSchema as {properties:object}).properties))assert.ok(key in DEFAULTS,key);
 const {signal}=new AbortController(),names:string[]=[];registerTools({} as Document,[view],signal);
 registerTools({modelContext:{registerTool:(t:{name:string})=>{names.push(t.name);return Promise.reject(new Error('no'));}}} as unknown as Document,[view,light],signal);registerTools({modelContext:{registerTool(){throw new Error('no');}}} as unknown as Document,[view],signal);
 await new Promise(r=>setTimeout(r,5));assert.deepEqual(names,['configure_shrine_view','set_shrine_flashlight']);
});

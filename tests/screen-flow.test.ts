import test from 'node:test';
import assert from 'node:assert/strict';
import {flow,initialFlow,readLast,VEIL_LABELS,type Flow,type FlowEvent} from '../app/screen-flow.ts';
const session={stage:'abyss',mode:'hard',replay:false} as const;
const EVENTS:readonly FlowEvent[]=[{type:'choose'},{type:'title'},{type:'start',session},{type:'progress',share:.5,label:'x'},{type:'built'},{type:'cancel'},{type:'input'},{type:'pause'},{type:'resume'},{type:'cards'},{type:'answered'},{type:'cleared'},{type:'fault',text:'t'}];
const LEGAL:Record<Flow['phase'],Record<string,string>>={
 title:{choose:'select',start:'veil'},select:{title:'title',start:'veil'},veil:{progress:'veil',built:'ready',cancel:'select',fault:'fault'},ready:{input:'play',pause:'pause',fault:'fault'},
 play:{pause:'pause',cards:'cards',cleared:'result',fault:'fault'},cards:{answered:'play',fault:'fault'},pause:{resume:'ready',start:'veil',title:'title',fault:'fault'},
 result:{start:'veil',choose:'select',title:'title'},fault:{choose:'select',title:'title'}};
const at=(phase:Flow['phase']):Flow=>({...initialFlow(),phase});
test('only legal transitions happen; a late event changes nothing, not even the object',()=>{
 for(const phase of Object.keys(LEGAL) as Flow['phase'][])for(const e of EVENTS){
  const f=at(phase),g=flow(f,e),to=LEGAL[phase][e.type];
  if(to)assert.equal(g.phase,to,phase+' '+e.type);else assert.equal(g,f,phase+' '+e.type);
 }
});
test('choosing never asks for a world: only start leads to the veil, and only a built world leaves it for the night',()=>{
 for(const phase of Object.keys(LEGAL) as Flow['phase'][])for(const e of EVENTS)if(flow(at(phase),e).phase==='veil'&&phase!=='veil')assert.equal(e.type,'start');
 let f=flow(initialFlow(),{type:'choose'});assert.equal(f.phase,'select');assert.equal(f.share,0);
 f=flow(f,{type:'start',session});assert.deepEqual([f.phase,f.session,f.share],['veil',session,0]);
 f=flow(f,{type:'cancel'});assert.equal(f.phase,'select');assert.equal(flow(f,{type:'built'}),f,'a build that ends after 戻る opens nothing');
});
test('the night begins with an input and with nothing else; coming back from the book needs one too',()=>{
 for(const e of EVENTS)assert.equal(flow(at('ready'),e).phase==='play',e.type==='input');
 assert.equal(flow(at('pause'),{type:'resume'}).phase,'ready');assert.equal(flow(at('play'),{type:'cards'}).phase,'cards');
 for(const phase of Object.keys(LEGAL) as Flow['phase'][])if(phase!=='play')assert.equal(flow(at(phase),{type:'cards'}).phase,phase);
});
test('the lanterns of the veil never go out again',()=>{
 let f=at('veil');f=flow(f,{type:'progress',share:.6,label:VEIL_LABELS.enemies});f=flow(f,{type:'progress',share:.2,label:''});
 assert.deepEqual([f.share,f.label],[.6,'闇を満たしています']);
 assert.equal(flow(f,{type:'progress',share:NaN,label:''}),f);assert.equal(flow(f,{type:'progress',share:9,label:''}).share,1);assert.equal(flow(f,{type:'built'}).share,1);
 assert.equal(flow(f,{type:'fault',text:'x'}).fault,'x');assert.equal(flow(flow(f,{type:'fault',text:'x'}),{type:'choose'}).fault,null);
});
test('the last place is read from untrusted storage',()=>{
 assert.deepEqual(readLast({stage:'outer',mode:'nightmare'}),{stage:'outer',mode:'nightmare'});
 for(const raw of [null,undefined,7,'x',[],{stage:'__proto__',mode:'constructor'},{stage:'gone'}])assert.deepEqual(readLast(raw),{stage:'shrine',mode:'normal'});
 assert.deepEqual(readLast({stage:'error',mode:3}),{stage:'error',mode:'normal'});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {judge,roadOf,summarize,type EndedNight} from '../app/night-outcome.ts';
import type {PactId} from '../app/pacts.ts';
import type {Records} from '../app/records.ts';
import type {OmenId} from '../app/run-omens.ts';
const night=(o:{omens?:OmenId[];pacts?:PactId[];red?:number;gold?:number;elapsed?:number}={}):EndedNight=>({
 runStatus:()=>({elapsed:o.elapsed??760,deaths:0,escapes:2,hunts:1}),noteStatus:()=>({found:['a'],total:3}),nightStatus:()=>({clearPhase:1}),omenStatus:()=>({ids:o.omens??[],multiplier:1.1}),
 collection:()=>({redOffered:o.red??0,goldOffered:o.gold,surplus:{blue:1,red:0}}),pactStatus:()=>(o.pacts??[]).map(id=>({id})),
});
const NONE={records:{},roads:[]} as const;
test('the gate remembers how it was opened',()=>{assert.equal(roadOf({redOffered:0}),'blue');assert.equal(roadOf({redOffered:2}),'red');assert.equal(roadOf({redOffered:2,goldOffered:1}),'gold');});
test('a first clear is a first, a slower and poorer one is nothing, a replay leaves the records alone',()=>{
 const play=(elapsed:number,replay:boolean,records:Records)=>judge(summarize(night({elapsed}),{stage:'shrine',mode:'normal',replay}),[],{records,roads:[]});
 const first=play(700,false,{});assert.equal(first.outcome.best,'first');assert.ok(first.outcome.next.length>0);
 assert.equal(play(3000,false,first.records).outcome.best,null);const again=play(200,true,first.records);assert.equal(again.outcome.best,null);assert.deepEqual(again.records,first.records);
});
test('契り and 兆し are named, a calm night has no omen worth a line',()=>{
 const facts=(w:EndedNight)=>judge(summarize(w,{stage:'shrine',mode:'normal',replay:false}),w.pactStatus().map(p=>p.id),NONE).outcome.facts;
 assert.deepEqual(facts(night({omens:['newmoon'],pacts:['bolt','seal']})),[{label:'契り',value:'閂・封じの閃'},{label:'兆し',value:'新月'}]);assert.deepEqual(facts(night({omens:['calm']})),[]);
});
test('a walk through the gallery has no rank and no road, but its time and its notes',()=>{
 const run=summarize(night(),{stage:'outer',mode:'gallery',replay:false}),{outcome}=judge(run,[],NONE);assert.equal(run.road,undefined);assert.equal(outcome.score.rank,null);assert.deepEqual(outcome.facts.map(f=>f.label),['時間','手記']);
});

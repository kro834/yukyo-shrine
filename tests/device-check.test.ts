import test from 'node:test';
import assert from 'node:assert/strict';
import {firstSeed,NightMeter} from '../app/device-check.ts';

void test('only a valid unsigned seed can pin the first visit, never the next night',()=>{
 for(const n of [0,17,0xffffffff])assert.equal(firstSeed('?fps=1&seed='+n,0),n);
 for(const v of ['','1.5','-1','NaN','0x20','1e3','4294967296','+1'])assert.equal(firstSeed('?seed='+v,0),undefined);
 assert.equal(firstSeed('',0),undefined);assert.equal(firstSeed('?seed=17',1),undefined);
});
void test('menus, background tabs and first frames cost no play time; long live frames count in full',()=>{
 const m=new NightMeter();m.picture(10000);m.interrupt();m.picture(40000);
 assert.deepEqual(m.summary(),{seconds:0,fps:null,slow:0,worst:0,first:null,latest:null});
 m.picture(40050);m.picture(40250);m.interrupt();m.picture(90400);m.picture(91150);
 assert.deepEqual(m.summary(),{seconds:1,fps:3,slow:2,worst:750,first:null,latest:null});
});
void test('the last complete block is separate from the first and ignores a short tail',()=>{
 const m=new NightMeter();
 for(let t=0;t<=30000;t+=20)m.picture(t);
 assert.equal(m.summary().first,50);assert.equal(m.summary().latest,null);
 m.interrupt();for(let t=90000;t<=120000;t+=40)m.picture(t);
 m.picture(120200);
 assert.deepEqual(m.summary(),{seconds:60,fps:37.4,first:50,latest:25,slow:1,worst:200});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {joinCode} from '../scripts/devices/join.mjs';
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

void test('the invitation encodes only the local launcher address, with the expected QR modules',()=>{
 // Independent reference: qrcode 1.5.4, byte mode, version 2-L, mask 0. One 25-bit number per row.
 const matrix=joinCode('http://192.168.50.19:4173/');
 assert.ok(matrix);
 assert.equal(matrix.map(row=>row.reduce((n:number,black:boolean)=>n*2+Number(black),0).toString(16)).join(' '),
  '1fc4f7f 1048641 175255d 174935d 174935d 1047b41 1fd557f 12f00 1df1cc4 149b461 18e7577 152ddf2 1f67f6b f264e9 17f0db7 d25aea 1273ff8 14d1f 1fd8353 1050b1b 1750df0 1744f94 1750799 1055d9a 1fd4de3');
 assert.equal(joinCode('http://192.168.50.19:4173/?seed=17'),null);
 assert.equal(joinCode('https://example.org/'),null);
});

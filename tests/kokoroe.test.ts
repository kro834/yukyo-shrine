import test from 'node:test';
import assert from 'node:assert/strict';
import {BANNED,LESSONS} from '../app/kokoroe.ts';
import {objective} from '../app/objective.ts';
import {PLAY_MODES} from '../app/play-mode.ts';
import {STAGES} from '../app/stage-profile.ts';
import {PACTS} from '../app/pacts.ts';

test('the eight lessons fit one line of the book each and use the words of the house',()=>{
 assert.equal(LESSONS.length,8);assert.equal(new Set(LESSONS.map(l=>l.id)).size,8);
 for(const l of LESSONS){assert.ok([...l.line].length<=34,l.line);assert.ok(l.line.endsWith('。'));assert.doesNotMatch(l.title+l.line,BANNED);}
});
test('the ban catches what it is for and leaves ordinary words alone',()=>{
 for(const word of ['敵が来る','時間停止','フラッシュ','〇を押す','△','👁'])assert.match(word,BANNED,word);
 for(const word of ['影が集まる','時を止めて離れろ','閃光','2Fへ','あと24m','勾玉 · 青'])assert.doesNotMatch(word,BANNED,word);
});
test('the objective says one thing at a time in the words of the house',()=>{
 const none={blue:0,red:0,gold:0,blueOffered:0,redOffered:0,unlocked:false,finale:null} as const;
 assert.deepEqual(objective('normal',{...none,search:'次は北東の辻'}),{step:'collect',title:'勾玉を探せ',detail:'次は北東の辻'});
 assert.deepEqual(objective('normal',none),{step:'collect',title:'勾玉を探せ',detail:'青は六つ、赤は二つ、金は一つ'});
 assert.equal(objective('hard',{...none,red:1,redOffered:1}).detail,'勾玉は揃った');assert.equal(objective('hard',{...none,gold:1,finale:'hatred'}).detail,'憎悪が追ってくる');
 assert.deepEqual(objective('normal',{...none,blue:6,finale:'wrath',omen:true}),{step:'offer',title:'祭壇へ走れ',detail:'憤怒が目を覚ます'});
 assert.deepEqual(objective('normal',{...none,unlocked:true,rite:{progress:.5,remaining:3.2}}),{step:'gate',title:'輪の中で耐えろ',detail:'あと 4 秒'});
 assert.deepEqual(objective('normal',{...none,unlocked:true}),{step:'gate',title:'封門をくぐれ',detail:'祭壇の奥へ'});assert.equal(objective('gallery',none).title,'自由に歩く');
 for(const o of [objective('gallery',none),objective('normal',none),objective('normal',{...none,unlocked:true})]){assert.doesNotMatch(o.title+o.detail,BANNED);assert.ok([...o.detail].length<=20);}
});
test('pacts, difficulties and places keep to the same words',()=>{
 const strings=(v:unknown):string[]=>typeof v==='string'?[v]:v&&typeof v==='object'?Object.values(v).flatMap(strings):[];
 for(const s of [...strings(PACTS),...strings(PLAY_MODES),...strings(STAGES)])assert.doesNotMatch(s,BANNED,s);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGE_ORDER,STAGES} from '../app/stage-profile.ts';
import {PLAY_MODES} from '../app/play-mode.ts';
test('the list of places is a permutation of the stages with the first night first',()=>{
 assert.deepEqual([...STAGE_ORDER].sort(),Object.keys(STAGES).sort());assert.equal(STAGE_ORDER[0],'shrine');assert.equal(STAGE_ORDER.at(-1),'error');
});
test('places and modes speak the words of the game',()=>{
 const words=[...Object.values(STAGES).flatMap(s=>[s.name,s.subtitle,s.description,s.challenge]),...PLAY_MODES.flatMap(m=>[m.name,m.detail,m.label])];
 for(const w of words)assert.doesNotMatch(w,/〇|バースト|フラッシュ|敵|異形|追手|ダッシュ|しゃが|スタン|時間停止/,w);
});
test('what stands beside the picture stays short enough for the largest letters',()=>{
 for(const [id,s] of Object.entries(STAGES)){assert.ok(s.description.length<=64,id+' '+s.description.length);assert.ok(s.challenge.length<=24,id+' '+s.challenge.length);}
});

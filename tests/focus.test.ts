import test from 'node:test';import assert from 'node:assert/strict';
import {pickFocus,type FocusInput} from '../app/focus.ts';
const none:FocusInput={mechanism:'',altar:false,gold:false,lantern:null,front:null,behind:null,sprinting:false};
test('one thing at a time, in the order in which a press is spent',()=>{
 const all:FocusInput={mechanism:'〇 誘導灯を点ける',altar:true,gold:true,lantern:{id:'わ',again:false,progress:.4},front:{id:'a',open:false},behind:'b',sprinting:false};
 const order:string[]=[];let i=all;
 for(const off of [{mechanism:''},{altar:false},{gold:false},{lantern:null},{front:null},{behind:null}]){order.push(pickFocus(i)!.kind);i={...i,...off};}
 assert.deepEqual(order,['mechanism','altar','gold','lantern','door','behind']);assert.equal(pickFocus(i),null);
});
test('a mechanism gives its verb to the thumb and its sentence to the caption',()=>{
 for(const [text,verb] of [['〇 エレベーター · 2Fへ','2Fへ'],['〇 エレベーターを呼ぶ','呼ぶ'],['〇 舞台裏駅から乗車','乗る'],['〇 舞台裏駅へトロッコを呼ぶ','呼ぶ'],['〇 回転台を回転板を90°回す','回す'],['〇 回転板を戻す','戻す'],['誘導灯を消す','消す'],['開閉幕を閉じる','閉める'],['跳ね橋を開く','開ける'],['祈る','使う']] as const){
  const f=pickFocus({...none,mechanism:text})!;assert.equal(f.verb,verb);assert.equal(f.detail,text.replace('〇 ',''));assert.ok(f.verb.length<=4);
 }
});
test('verbs of doors, lanterns, altar and gold',()=>{
 assert.equal(pickFocus({...none,front:{id:'a',open:false}})!.verb,'開ける');assert.equal(pickFocus({...none,front:{id:'a',open:true}})!.verb,'閉める');
 assert.deepEqual(pickFocus({...none,front:{id:'a',open:true},sprinting:true}),{kind:'behind',id:'a',verb:'閉める',detail:'',progress:0},'a runner is offered to shut it behind them');
 assert.equal(pickFocus({...none,front:{id:'a',open:false},sprinting:true})!.kind,'door');assert.equal(pickFocus({...none,behind:'b'})!.verb,'閉める');
 assert.equal(pickFocus({...none,lantern:{id:'わ',again:true,progress:3}})!.progress,1);assert.equal(pickFocus({...none,lantern:{id:'わ',again:true,progress:0}})!.verb,'移し直す');
 assert.equal(pickFocus({...none,altar:true})!.verb,'捧げる');assert.equal(pickFocus({...none,gold:true})!.verb,'金を取る');
});

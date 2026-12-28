import test from 'node:test';
import assert from 'node:assert/strict';
import {DARK_HOME,NOTICE_CAPACITY,NOTICE_TTL,NoticeQueue,REPLY,caughtLines,floorSeconds,lanternLine,lessonNotice,noticesFor,readSeconds,replyFor,type Notice,type NoticeContext,type NoticeRank} from '../app/notices.ts';
import {LESSON_TEXT,type CaptureCause} from '../app/capture-cause.ts';
import {BANNED} from '../app/kokoroe.ts';
import type {WorldCue} from '../app/world-cues.ts';

const N=(key:string,rank:NoticeRank,text='あいうえおかきくけこ',after?:string):Notice=>({key,rank,text,...after?{after}:{}});
const run=(q:NoticeQueue,seconds:number,each?:(n:Notice|null)=>void)=>{let last:Notice|null=null;for(let i=0;i<Math.round(seconds*60);i++){last=q.step(1/60);each?.(last);}return last;};
const seen=(q:NoticeQueue,seconds:number)=>{const keys:string[]=[];run(q,seconds,n=>{if(n&&keys.at(-1)!==n.key)keys.push(n.key);});return keys;};
const context=(p:Partial<NoticeContext>={}):NoticeContext=>({finales:0,first:{fire:false,gold:false},tolls:1,reward:null,left:{blue:6,red:2},unlocked:false,bellMoved:0,bellTaught:false,pactName:null,gallery:false,...p});
const texts=(batch:WorldCue[],p:Partial<NoticeContext>={})=>noticesFor(batch,context(p)).map(n=>n.text);
const toll:WorldCue={kind:'bell',beat:'toll',count:1},finale:WorldCue={kind:'finale',foe:'hatred'};

test('a finale swallows the bead that woke it and its own three tolls',()=>{
 for(const batch of [[{kind:'pickup',color:'red'},toll,finale,toll,toll],[finale,{kind:'bell',beat:'warning',count:1},{kind:'escape'}]] as WorldCue[][])assert.deepEqual(noticesFor(batch,context({finales:1})),[{key:'finale',rank:3,text:'憎悪が目を覚ます。｜祭壇へ走れ'}]);
 assert.deepEqual(texts([finale],{finales:2}),['憎悪が戻った。｜祭壇へ走れ']);
 assert.deepEqual(texts([finale,{kind:'finale',foe:'hatred'}],{gallery:true}),[]);
});
test('won things have no sentence, an offering says what is still missing',()=>{
 assert.deepEqual(texts([{kind:'pickup',color:'blue'},{kind:'mirror-pickup'},{kind:'note',id:'a'},{kind:'purify'},{kind:'item',action:'pickup'}]),[]);
 const offer:WorldCue={kind:'offer',unlocked:false};
 assert.deepEqual(texts([offer,{kind:'purify'}],{left:{blue:2,red:2}}),['捧げた。青はあと二つ']);assert.deepEqual(texts([offer],{left:{blue:4,red:1}}),['捧げた。赤はあと一つ']);
 assert.deepEqual(texts([offer],{left:{blue:2,red:2},bellMoved:5}),['青はあと二つ。鐘が遠のいた']);assert.deepEqual(texts([offer]),['捧げた']);
 assert.deepEqual(texts([{kind:'offer',unlocked:true,rite:true},{kind:'rite',beat:'start'}]),['輪の中で、｜三つ息を耐えろ']);assert.deepEqual(texts([{kind:'offer',unlocked:true}]),['封門が開いた。くぐれ']);assert.deepEqual(texts([{kind:'offer',unlocked:true,surplus:true}]),[]);
 assert.deepEqual(texts([{kind:'rite',beat:'complete'}]),['封門が開いた。くぐれ']);
});
test('the night, the rite and the pacts',()=>{
 assert.deepEqual([1,2,3,9].map(tolls=>texts([toll],{tolls})[0]),['夜半。眠る影が歩き出す','丑三つ時。青い辻も危ない','鐘が鳴った。影が集まる','鐘が鳴った。影が集まる']);
 const warning:WorldCue={kind:'bell',beat:'warning',count:1};assert.deepEqual(texts([warning]),['鐘の余韻。離れろ']);assert.deepEqual(texts([warning],{bellTaught:true}),[]);
 const end:WorldCue={kind:'bell',beat:'end',count:1,survived:true};assert.deepEqual([null,'bell','ward'].map(reward=>texts([end],{reward:reward as NoticeContext['reward']})[0]),['鐘を凌いだ','鐘を凌いだ。鈴を授かった','鐘を凌いだ。御札を授かった']);assert.deepEqual(texts([{...end,survived:false}]),[]);
 assert.deepEqual(([[1,false],[2,false],[1,true],[2,true]] as const).map(([count,knelt])=>texts([{kind:'breath',count,knelt}])[0]),['一の息','二の息。あと一つ','一の息。影が膝をついた','二の息。影が膝をついた']);
 assert.deepEqual(texts([{kind:'pact',act:'bound',id:'bolt'}],{pactName:'閂'}),['契りを結んだ。閂']);assert.deepEqual(texts([{kind:'pact',act:'ask'}]),[]);
});
test('a lantern answers in one line, and the first fire of all is heard after it',()=>{
 const l=(p:Partial<Extract<WorldCue,{kind:'lantern'}>>):Extract<WorldCue,{kind:'lantern'}>=>({kind:'lantern',act:'lit',colour:'blue',count:0,lean:null,kana:'わ',upstairs:false,spent:false,...p});
 assert.deepEqual([l({count:3}),l({count:1,colour:'red',kana:'る'}),l({count:1,colour:'gold',kana:'よ'}),l({lean:1,kana:'ね'}),l({upstairs:true,kana:'ね'}),l({spent:true,kana:'ね'})].map(lanternLine),
  ['わの辻。青が三つ、｜襖の奥に','るの辻。赤が一つ、この辻に','よの辻。金がこの辻に眠る','ねの辻。青はない。｜炎は北東へ','ねの辻。残る青は上の層に','ねの辻。青はもう尽きた']);
 const q=new NoticeQueue();for(const n of noticesFor([l({count:3})],context({first:{fire:true,gold:false}})))q.push(n);assert.deepEqual(seen(q,12),['lantern','fire']);
});
test('answers to the hand and the lines of a capture',()=>{
 const burst=(hits:number):WorldCue=>({kind:'burst',hits});assert.equal(replyFor([burst(0)],context()),'missed');assert.equal(replyFor([burst(2)],context()),null);
 assert.equal(replyFor([{kind:'gold-touch'}],context({first:{fire:false,gold:true}})),'goldHand');assert.equal(replyFor([{kind:'gold-touch'}],context()),null);
 assert.deepEqual(caughtLines({dropped:3,scattered:0,items:true}),['勾玉は、捕まった場所に落ちている']);assert.deepEqual(caughtLines({dropped:0,scattered:2,items:false}),['失ったものはない','前に落とした分は、元の部屋へ戻った']);
 assert.equal(lessonNotice('bell').text,LESSON_TEXT.bell);
});
test('no line is longer than it can be read, none uses a foreign word',()=>{
 const length=(s:string)=>[...s.replaceAll('｜','')].length,all=new Set<string>();
 const cues:WorldCue[]=[finale,{kind:'finale',foe:'wrath'},{kind:'homeward',count:2},{kind:'escape'},toll,...[1,2].flatMap(count=>[true,false].map(knelt=>({kind:'breath',count,knelt}) as WorldCue)),...(['possible','bound','declined','spent'] as const).map(act=>({kind:'pact',act}) as WorldCue),{kind:'offer',unlocked:false},{kind:'offer',unlocked:true},{kind:'rite',beat:'start'},{kind:'bell',beat:'warning',count:1},{kind:'bell',beat:'end',count:1,survived:true}];
 for(const colour of ['blue','red','gold'] as const)for(let count=0;count<=7;count++)for(const lean of [null,0,1,2,3,4,5,6,7])for(const upstairs of [true,false])cues.push({kind:'lantern',act:'lit',colour,count,lean,kana:'わ',upstairs,spent:false});
 for(const c of cues)for(const tolls of [1,2,3])for(const finales of [1,2])for(const bellMoved of [0,9])for(const reward of ['bell','ward'] as const)for(const n of noticesFor([c],context({tolls,finales,bellMoved,reward,left:{blue:5,red:1},pactName:'封じ火',first:{fire:true,gold:true}})))all.add(n.text);
 for(const cause of Object.keys(LESSON_TEXT) as CaptureCause[])all.add(lessonNotice(cause).text);all.add(DARK_HOME.text);
 assert.ok(all.size>60);for(const s of all){assert.ok(length(s)<=20,s);assert.doesNotMatch(s,BANNED,s);}
 for(const s of Object.values(REPLY)){assert.ok(length(s)<=12,s);assert.doesNotMatch(s,BANNED,s);}
});
test('rank decides who speaks: life at once, a rule after the floor, and a line cut unread returns',()=>{
 const q=new NoticeQueue();q.push(N('bell',2));q.step(.1);q.push(N('toll',1));q.push(N('rite',3));assert.equal(q.step(1/60)?.key,'rite');
 assert.deepEqual(seen(q,14),['rite','bell','toll']);
 const p=new NoticeQueue();p.push(N('toll',1));p.step(1/60);p.push(N('offer',2));const floor=floorSeconds(N('',1).text);assert.equal(run(p,floor-.1)?.key,'toll');assert.equal(run(p,.2)?.key,'offer');assert.deepEqual(seen(p,9),['offer'],'read once is read');
 const d=new NoticeQueue();d.push(N('escape',0),true);assert.equal(d.step(.1),null,'nothing won is told in danger');
});
test('a line keeps its object while it stands, a repeat starts it again, and it leaves when read',()=>{
 const q=new NoticeQueue();q.push(N('a',1));const first=q.step(.1);assert.equal(q.step(.1),first);
 const read=readSeconds(N('a',1).text);run(q,read);assert.ok(q.step(0));q.push(N('a',1,'別の言葉'));assert.equal(q.step(.01)?.text,'別の言葉');assert.equal(run(q,readSeconds('別の言葉')+1.1),null);
 q.push(N('b',1));q.step(.1);q.reset();assert.equal(q.step(.1),null);
});
test('waiting lines go stale by rank, only four wait, and larger letters are given more time',()=>{
 const q=new NoticeQueue();q.push(N('long',3,'あ'.repeat(30)));q.step(.1);q.push(N('won',0));assert.equal(NOTICE_TTL[0]<readSeconds('あ'.repeat(30)),true);assert.deepEqual(seen(q,9),['long']);
 const c=new NoticeQueue();c.push(N('now',3));c.step(.1);for(const [k,r] of [['a',0],['b',2],['c',2],['d',1],['e',2]] as const)c.push(N(k,r));assert.equal(NOTICE_CAPACITY,4);const keys=seen(c,30);assert.ok(!keys.includes('a'));assert.deepEqual(keys.slice(0,4),['now','b','c','e']);
 const stands=(pace:number)=>{const s=new NoticeQueue(()=>pace);s.push(N('a',1));let n=0;run(s,20,x=>{if(x)n++;});return n/60;};assert.ok(stands(1.5)>stands(1)*1.3);assert.equal(stands(NaN),stands(1));
});
test('no order of events breaks the rules of the queue (400 runs of 900 frames)',()=>{
 let a=7;const random=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 let turns=0,cuts=0;
 for(let r=0;r<400;r++){
  const q=new NoticeQueue();let now:Notice|null=null,age=0,pushed=new Set<string>();
  for(let f=0;f<900;f++){
   if(random()<.02){const n=N('k'+Math.floor(random()*6),Math.floor(random()*4) as NoticeRank,'あ'.repeat(4+Math.floor(random()*15)));q.push(n);pushed.add(n.key);if(n.key===now?.key){now=n;age=0;}}
   const next=q.step(1/60);age+=1/60;
   if(next===now)continue;
   if(now&&next&&next.key!==now.key){
    turns++;assert.ok(next.rank>now.rank||age>=readSeconds(now.text)-1e-6,'a lesser line cut a greater one');
    if(age<floorSeconds(now.text)-1e-6){cuts++;assert.equal(next.rank,3);}
   }
   if(now&&!next)assert.ok(age>=readSeconds(now.text));if(next)assert.ok(pushed.has(next.key));
   now=next;age=0;
  }
 }
 assert.ok(turns>1000&&cuts>20,turns+' '+cuts);
});
test('what a nightmare hides from the light is told in the words of the book',()=>{assert.deepEqual([DARK_HOME.text,DARK_HOME.rank],['灯りを消せば、鳥居が見える',1]);});

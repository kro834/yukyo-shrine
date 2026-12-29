import test from 'node:test';
import assert from 'node:assert/strict';
import {FIRE} from '../app/attention.ts';
import {captureCause,HEARD_FOR,LESSON_TEXT} from '../app/capture-cause.ts';
import {OPEN_DOOR} from '../app/open-door-watch.ts';
test('the cause is the thing that first gave the visitor away',()=>{
 const cause=(e:object,torch=false,clock=100)=>captureCause({kind:'normal',...e},clock,torch);
 assert.equal(cause({kind:'hatred',hunting:9,heard:'door',heardAt:99}),'hatred');assert.equal(cause({kind:'wrath'},true),'wrath');
 assert.equal(cause({hunting:12,heard:'steps',heardAt:99,alertSource:'lit'},true),'bell','the bell sent it here');assert.equal(cause({hunting:0,alertSource:'lit'},true),'light');
 assert.equal(cause({heard:'door',heardAt:95,alertSource:'lit'},true),'door');assert.equal(cause({heard:'fire',heardAt:95},true),'fire');
 assert.equal(cause({heard:'steps',heardAt:95,alertSource:'lit'},true),'light','a lit runner learns about the light first');assert.equal(cause({heard:'steps',heardAt:95,alertSource:'lit'}),'steps');
 assert.equal(cause({heard:'steps',heardAt:95,alertSource:'dark'},true),'steps');
 assert.equal(cause({heard:'bell',heardAt:99,alertSource:'dark'}),'near','a thrown bell is not the shrine\'s bell');assert.equal(cause({heard:'bell',heardAt:99,alertSource:'lit'},true),'light');
 assert.equal(cause({alertSource:'lit'}),'light','put out too late');assert.equal(cause({alertSource:'dark'}),'near');assert.equal(cause({}),'near');assert.equal(cause({},true),'light');
});
test('an old noise explains nothing',()=>{
 for(const heardAt of [100-HEARD_FOR-.1,NaN,undefined,101])assert.equal(captureCause({kind:'normal',heard:'steps',heardAt,alertSource:'dark'},100,false),'near');
 assert.equal(captureCause({kind:'normal',heard:'steps',heardAt:100-HEARD_FOR},100,false),'steps');assert.equal(captureCause({kind:'normal',heard:null,heardAt:99},100,true),'light');
});
test('whoever is called from the far end of a noise is still explained by it when it arrives',()=>{
 // 3.3 m/s to the noise, then the chase that ends in the capture.
 const called=(heard:'fire'|'door',metres:number)=>captureCause({kind:'normal',heard,heardAt:100,alertSource:'lit'},100+metres/3.3+8,true);
 for(const metres of [10,60,FIRE.reach,FIRE.reach*FIRE.phase[2]])assert.equal(called('fire',metres),'fire',metres+' m');
 assert.equal(called('door',OPEN_DOOR.reach),'door');
 for(const [heard,after] of [['fire',80],['door',40]] as const)assert.equal(captureCause({kind:'normal',heard,heardAt:100,alertSource:'dark'},100+after,false),'near','but not for ever');
});
test('every cause has one short sentence, and none names a tool or an old word',()=>{
 const lines=Object.values(LESSON_TEXT);assert.equal(lines.length,8);assert.equal(new Set(lines).size,8);
 for(const line of lines){assert.ok([...line].length<=20,line);assert.doesNotMatch(line,/敵|追手|異形|バースト|ダッシュ|フラッシュ/);}
});

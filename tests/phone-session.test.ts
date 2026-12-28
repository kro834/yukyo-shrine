import test from 'node:test';import assert from 'node:assert/strict';
import {guardBack,WakeHold,enterFullscreen} from '../app/phone-session.ts';
const browser=()=>{const on=new Set<(e:PopStateEvent)=>void>(),stack:unknown[]=[{router:1}];let at=0;const calls:string[]=[];
 const win={history:{get state(){return stack[at];},pushState(s:unknown,_t:string,url?:string){calls.push('push'+(url??''));stack.length=at+1;stack.push(s);at++;}},addEventListener:(_:string,f:(e:PopStateEvent)=>void)=>on.add(f),removeEventListener:(_:string,f:(e:PopStateEvent)=>void)=>on.delete(f)} as unknown as Window;
 const go=(d:number)=>{at+=d;for(const f of [...on])f({state:stack[at]} as PopStateEvent);};return{win,stack,calls,go,on,get at(){return at;}};};
test('the back gesture pauses once and never navigates; arming twice adds one entry',()=>{
 const b=browser();let paused=0;const g=guardBack(b.win,()=>paused++);g.arm();g.arm();assert.deepEqual(b.calls,['push']);assert.equal((b.win.history.state as {router:number}).router,1,'the router keeps what it stored');
 b.go(-1);assert.equal(paused,1);assert.equal(b.at,0);
 g.arm();assert.deepEqual(b.calls,['push','push']);g.disarm();g.arm();assert.equal(b.calls.length,2,'the entry is used again');b.go(-1);assert.equal(paused,2);
 b.go(1);assert.equal(paused,2,'forward to our own entry is not back');g.arm();g.disarm();b.go(-1);assert.equal(paused,2,'on the title it is the visitor’s own way out');
 g.dispose();assert.equal(b.on.size,0);
 const shut=browser();(shut.win.history as {pushState:unknown}).pushState=()=>{throw new Error('too many');};let n=0;const q=guardBack(shut.win,()=>n++);q.arm();shut.go(0);assert.equal(n,0);
});
type Lock={released:boolean;release():Promise<void>};
const phone=()=>{const locks:Lock[]=[],seen=new Set<()=>void>(),page={visibilityState:'visible',addEventListener:(_:string,f:()=>void)=>seen.add(f),removeEventListener:(_:string,f:()=>void)=>seen.delete(f)};let deny=false;
 const nav={wakeLock:{async request(){await null;if(deny)throw new Error('low battery');const l:Lock={released:false,async release(){l.released=true;}};locks.push(l);return l;}}};
 return{nav:nav as unknown as Navigator,page:page as unknown as Document,locks,seen,deny(v:boolean){deny=v;},show(v:boolean){page.visibilityState=v?'visible':'hidden';if(!v)for(const l of locks)l.released=true;for(const f of [...seen])f();}};};
const later=()=>new Promise<void>(r=>setTimeout(r,2));
test('the screen stays awake, also after the page was hidden, and may sleep when the run ends',async()=>{
 const p=phone(),w=new WakeHold(p.nav,p.page);w.set(true);w.set(true);await later();assert.equal(p.locks.length,1);
 p.show(false);await later();assert.equal(p.locks.length,1);p.show(true);p.show(true);await later();assert.equal(p.locks.length,2);assert.ok(!p.locks[1].released);
 w.set(false);await later();assert.ok(p.locks.every(l=>l.released));assert.equal(p.seen.size,0);p.show(true);await later();assert.equal(p.locks.length,2);
 w.set(true);w.set(false);await later();assert.ok(p.locks.every(l=>l.released),'ended while still being asked for');
 w.set(true);w.set(false);w.set(true);await later();assert.equal(p.locks.filter(l=>!l.released).length,1);w.set(false);
 p.deny(true);w.set(true);await later();p.deny(false);p.show(true);await later();assert.equal(p.locks.filter(l=>!l.released).length,1,'refused once, asked again');w.set(false);
 new WakeHold({} as Navigator,p.page).set(true);
});
test('fullscreen: asked for without bars, also in the old spelling, and a refusal is only a no',async()=>{
 const page={} as {fullscreenElement?:unknown},asked:unknown[]=[];let calls=0;const el=(o:object)=>({ownerDocument:page,...o}) as unknown as HTMLElement;
 assert.equal(await enterFullscreen(el({requestFullscreen:async(o:unknown)=>{asked.push(o);}})),true);assert.deepEqual(asked,[{navigationUI:'hide'}]);
 assert.equal(await enterFullscreen(el({requestFullscreen:async()=>{throw new Error('no gesture');}})),false);assert.equal(await enterFullscreen(el({webkitRequestFullscreen(){calls++;}})),true);assert.equal(calls,1);assert.equal(await enterFullscreen(el({})),false);
 page.fullscreenElement={};assert.equal(await enterFullscreen(el({})),true);
});

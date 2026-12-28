import test from 'node:test';import assert from 'node:assert/strict';
import {ACTIONS,ACTION_NAMES,DEFAULT_BINDINGS,assign,isReserved,sanitizeBindings,type ActionId,type Bindings,type Family} from '../app/bindings.ts';
import {actionGlyph,padFamily,tokenGlyph} from '../app/input-glyphs.ts';
/** Where a thumb finds each action; the touch layer implements exactly these. */
const TOUCH:Readonly<Record<ActionId,string>>={forward:'ring',back:'ring',left:'ring',right:'ring',sprint:'ring',sprintLock:'ring',crouch:'crouch',use:'use',light:'light',burst:'burst',timeStop:'stop',mirror:'petal mirror',item:'kit',bell:'petal bell',ward:'petal ward',turn:'crouch while running, yank',map:'strip',menu:'menu'};
const tokens=(b:Bindings,f:Family)=>ACTIONS.flatMap(a=>b[f][a]??[]);
const walk=['forward','back','left','right'];
test('no token twice in a family, none reserved, every action on every device',()=>{
 for(const f of ['keys','pad'] as const){const all=tokens(DEFAULT_BINDINGS,f);assert.equal(new Set(all).size,all.length,f);for(const t of all)assert.equal(isReserved(f,t),false,t);}
 for(const a of ACTIONS){assert.ok(TOUCH[a],a);assert.ok(ACTION_NAMES[a]);assert.equal(!!DEFAULT_BINDINGS.pad[a]?.length,!walk.includes(a),a);if(a!=='sprintLock')assert.ok(DEFAULT_BINDINGS.keys[a]?.length,a);}
 assert.equal(tokens(DEFAULT_BINDINGS,'pad').length,17,'all of a DualSense but the PS button');
});
test('taking a token swaps it with its owner',()=>{
 const r=assign(DEFAULT_BINDINGS,'keys','light',0,'KeyQ');assert.equal(r.refused,null);assert.equal(r.swapped,'burst');
 assert.deepEqual(r.bindings.keys.light,['KeyQ']);assert.deepEqual(r.bindings.keys.burst,['KeyF','Mouse2']);assert.deepEqual(DEFAULT_BINDINGS.keys.light,['KeyF'],'the old table is untouched');
 const second=assign(DEFAULT_BINDINGS,'keys','light',1,'Mouse2');assert.deepEqual(second.bindings.keys.light,['KeyF','Mouse2']);assert.deepEqual(second.bindings.keys.burst,['KeyQ'],'an empty slot gives nothing back');
 const pad=assign(DEFAULT_BINDINGS,'pad','turn',0,'Pad1');assert.equal(pad.swapped,'use');assert.deepEqual(pad.bindings.pad.use,['Pad0']);assert.equal(pad.bindings.keys,DEFAULT_BINDINGS.keys);
 const free=assign(DEFAULT_BINDINGS,'keys','map',0,'KeyG');assert.equal(free.swapped,null);assert.deepEqual(free.bindings.keys.map,['KeyG','KeyM']);
 assert.deepEqual(assign(DEFAULT_BINDINGS,'keys','map',0,'KeyM').bindings.keys.map,['KeyM','Tab'],'its own second key only changes places');
 assert.equal(assign(DEFAULT_BINDINGS,'keys','map',0,'Tab').bindings,DEFAULT_BINDINGS);
});
test('refuses what belongs to the browser and what a run cannot do without',()=>{
 for(const t of ['Escape','F1','F12','ControlLeft','AltRight','MetaLeft','Mouse3','Mouse4','ArrowUp','Pad3','','nonsense key'].filter(Boolean)){const r=assign(DEFAULT_BINDINGS,'keys','light',0,t);assert.equal(r.refused,'reserved',t);assert.equal(r.bindings,DEFAULT_BINDINGS);}
 assert.equal(assign(DEFAULT_BINDINGS,'pad','light',0,'Pad16').refused,'reserved');assert.equal(assign(DEFAULT_BINDINGS,'pad','light',0,'KeyE').refused,'reserved');assert.equal(assign(DEFAULT_BINDINGS,'pad','forward',0,'Pad12').refused,'reserved');
 assert.equal(assign(DEFAULT_BINDINGS,'keys','light',1,'KeyW').refused,'required');assert.equal(assign(DEFAULT_BINDINGS,'keys','light',0,'KeyW').swapped,'forward');
 assert.equal(assign(DEFAULT_BINDINGS,'keys','menu',0,'').refused,'required');assert.deepEqual(assign(DEFAULT_BINDINGS,'keys','mirror',0,'').bindings.keys.mirror,[]);
});
test('unreadable storage gives the defaults, readable storage survives a round trip',()=>{
 for(const raw of [null,undefined,7,'x',[],{},{keys:3,pad:[]},{keys:{light:'KeyF',nope:['KeyX']}}])assert.deepEqual(sanitizeBindings(raw),DEFAULT_BINDINGS);
 let b:Bindings={...assign(DEFAULT_BINDINGS,'keys','light',0,'KeyQ').bindings,menuSwap:true};b=assign(b,'keys','mirror',0,'').bindings;
 assert.deepEqual(sanitizeBindings(JSON.parse(JSON.stringify(b))),b);
 const messy=sanitizeBindings({keys:{light:['KeyE','KeyE','Escape',4],use:['KeyE'],forward:[]},pad:{menu:['Pad16'],burst:['Pad9']}});
 for(const f of ['keys','pad'] as const){const all=tokens(messy,f);assert.equal(new Set(all).size,all.length);for(const a of ['use','menu'] as const)assert.ok(messy[f][a]!.length,f+a);}
 assert.ok(messy.keys.forward!.length);assert.deepEqual(messy.pad.menu,['Pad9']);
});
test('glyphs name what this hand holds',()=>{
 const g=(a:Parameters<typeof actionGlyph>[0],d:'touch'|'kbm'|'pad',f:'playstation'|'letters'|'place'='playstation',b=DEFAULT_BINDINGS)=>actionGlyph(a,d,b,f);
 assert.equal(padFamily('DualSense Wireless Controller (Vendor: 054c Product: 0ce6)','auto'),'playstation');assert.equal(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)','auto'),'letters');
 assert.equal(padFamily('045e-02ea','auto'),'letters');assert.equal(padFamily('8BitDo','auto'),'place');assert.equal(padFamily(undefined,'auto'),'place');assert.equal(padFamily('xbox','playstation'),'playstation');
 assert.equal(g('use','kbm').label,'E');assert.equal(g('use','pad').label,'○');assert.equal(g('use','pad','letters').label,'B');assert.deepEqual([g('use','pad','place').shape,g('use','pad','place').place],['place',1]);
 assert.equal(g('item','pad').label,'タッチパッド');assert.equal(g('item','pad','letters').label,'↑');assert.equal(g('move','kbm').label,'WASD');assert.equal(g('move','pad').label,'Lスティック');
 assert.equal(g('confirm','pad').label,'×');assert.equal(g('confirm','pad','playstation',{...DEFAULT_BINDINGS,menuSwap:true}).label,'○');assert.equal(g('cancel','pad','playstation',{...DEFAULT_BINDINGS,menuSwap:true}).label,'×');
 assert.equal(g('light','kbm','place',assign(DEFAULT_BINDINGS,'keys','light',0,'ShiftLeft').bindings).label,'Shift');assert.equal(g('sprintLock','kbm').label,'未設定');
 for(const a of [...ACTIONS,'move','look','confirm','cancel'] as const)for(const d of ['touch','kbm','pad'] as const)for(const f of ['playstation','letters','place'] as const){const v=g(a,d,f);assert.ok(v.aria,a+d);assert.ok(v.label||v.shape==='place',a+d+f);}
 for(let i=0;i<18;i++)for(const f of ['playstation','letters','place'] as const)assert.ok(tokenGlyph('Pad'+i,f).aria.length>1);
});

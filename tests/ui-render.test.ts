import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import ts from 'typescript';
import {createElement,type ComponentType} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createStore,INITIAL_HUD,type HudState} from '../app/hud-store.ts';
import {createMotionBus} from '../app/hud-motion.ts';
import {HudContext} from '../app/use-hud.ts';
import {DEFAULT_BINDINGS} from '../app/bindings.ts';
import {HINT_TEXTS,handParts} from '../app/guidance.ts';
import {pickFocus} from '../app/focus.ts';
import {hudBit} from '../app/hud-rules.ts';
/** The components of the night themselves, printed as text: Node reads no markup in source, so it is translated on the way in. */
registerHooks({resolve(name,context,next){try{return next(name,context);}catch(e){if(!name.startsWith('.'))throw e;return next(name+'.ts',context);}},load(url,context,next){return url.endsWith('.tsx')?{format:'module',shortCircuit:true,source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText}:next(url,context);}});
const {Hud,Prompt,Hand}=await import(new URL('../app/hud.tsx',import.meta.url).href) as Record<'Hud'|'Prompt'|'Hand',ComponentType<object>>,{TouchLayer}=await import(new URL('../app/touch-layer.tsx',import.meta.url).href) as {TouchLayer:ComponentType<object>};
const page=(part:ComponentType<object>,s:Partial<HudState>,props:object={})=>{
 const store=createStore<HudState>({...INITIAL_HUD,phase:'play',...s}),bus=createMotionBus();
 return renderToStaticMarkup(createElement(HudContext,{value:{store,bus,bindings:DEFAULT_BINDINGS,family:'playstation',turned:false}},createElement(part,{...props,...part===TouchLayer?{store,bus,handle:{current:null},root:{current:null},prefs:{mirror:false,scale:1,runMode:'ring',text:1},onTouchStart(){}}:{}})));
};
const words=(html:string)=>html.replace(/<[^>]*>/g,'|').replace(/\|+/g,'|').replace(/^\||\|$/g,'');
const none={altar:false,gold:false,lantern:null,front:null,behind:null,sprinting:false};
const MACHINES=['鐘を撞く','押して回す','飛び降りる','縄をつたう','紐を引く','歯止めを外す','水昇りを呼ぶ','エレベーター · 2Fへ','エレベーターを呼ぶ','見世物小屋乗り場から乗車','見世物小屋乗り場へトロッコを呼ぶ','跳ね上げ舞台橋を閉じる','からくり緞帳を開く'];
test('beside a key a machine says its sentence once; under a thumb the key has the verb and the line the sentence',()=>{
 for(const mechanism of MACHINES){
  const focus=pickFocus({...none,mechanism}),bell=mechanism==='鐘を撞く'?'影は、鐘のもとへ集まる':'';
  for(const device of ['kbm','pad'] as const)assert.equal(words(page(Prompt,{device,focus})).replace(/^E\|/,''),mechanism+(bell&&'|'+bell),device);
  assert.equal(words(page(Prompt,{device:'touch',focus})),bell||mechanism);
 }
 assert.equal(page(Prompt,{device:'touch',focus:pickFocus({...none,mechanism:'',altar:true})}),'','the leaf on the key says it all');
});
test('no hint names a key and then begins with its name again',()=>{
 for(const text of HINT_TEXTS)for(const device of ['kbm','pad','touch'] as const){
  const said=words(page(Hand,{device,hand:{kind:'hint',parts:handParts(text),done:false}})).split('|').join('');assert.ok(said.endsWith(text.replace(/^.*\] ?/,'')),said);
  assert.doesNotMatch(said,/^(.{2,})\1/,text);
 }
 assert.match(page(Hand,{device:'touch',hand:{kind:'hint',parts:handParts('[light] 灯りを消せ。勾玉は襖に滲む'),done:false}}),/<b class="glyph-word">灯り<\/b>を消せ/);
});
test('a quiet night keeps to 140 nodes, on a desk and under two thumbs',()=>{
 const count=(html:string)=>html.match(/<[a-z]/g)!.length-1,view=hudBit('strip')|hudBit('beadsDim')|hudBit('dockDim'),marks={...INITIAL_HUD.marks,torii:120};
 const desk=count(page(Hud,{device:'kbm',view,marks})),glass=count(page(Hud,{device:'touch',view,marks}))+count(page(TouchLayer,{device:'touch',view,marks}));
 assert.ok(desk<=140,`desk ${desk}`);assert.ok(glass<=140,`glass ${glass}`);
});
test('the wheel is drawn when it opens, and 走る only for who wants a key for it',()=>{
 const code=readFileSync(new URL('../app/touch-layer.tsx',import.meta.url),'utf8');
 assert.match(code,/case 'wheel':if\(value\)\{count\(\);setOpened\(true\);\}/);assert.match(code,/\{seen&&<><i className="plate"\/><Thing name=\{id\}\/><\/>\}/);assert.match(code,/seen=\{opened\}/);
 const html=page(TouchLayer,{device:'touch'});for(const slot of ['bell','ward','mirror','run'])assert.match(html,new RegExp(`<button[^>]*data-slot="${slot}"[^>]*></button>`),slot);
});

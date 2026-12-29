import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {LORE} from '../app/lore.ts';
import {CREST,RANK,signature,cover,soft} from '../app/seals.ts';
import {STAGES,STAGE_ORDER} from '../app/stage-profile.ts';
const read=(f:string)=>readFileSync(new URL('../app/'+f,import.meta.url),'utf8'),css=read('screens.css').replace(/\/\*[^]*?\*\//g,'').replace(/url\("[^"]*"\)/g,'none');
/** Splits at the top level only: calc(a,b) stays whole. */
const parts=(s:string)=>{const out=[''];let deep=0;for(const c of s){if(c==='(')deep++;if(c===')')deep--;if(c===','&&!deep)out.push('');else out[out.length-1]+=c;}return out;};
/** The smallest value a length can take: smallest unit of each format, text at 100 %. */
const least=(v:string,u:number):number=>{v=v.trim();
 const f=/^(max|min|clamp|calc)\(([^]*)\)$/.exec(v);if(f&&f[1]!=='calc'){const n=parts(f[2]).map(p=>least(p,u));return f[1]==='max'?Math.max(...n):f[1]==='min'?Math.min(...n):Math.max(n[0],Math.min(n[1],n[2]));}
 const body=(f?f[2]:v).replace(/max\(12px,\s*([\d.]+)\*var\(--u\)\)/g,(_,n)=>String(Math.max(12,n*u))).replace(/min\(var\(--t[sxbc]\),\s*[\d.]+\)|var\(--t[sxbc]\)/g,'1').replace(/var\(--u\)/g,String(u)).replace(/([\d.]+)px/g,'$1');
 return /^[\d.*+() -]+$/.test(body)?Number(new Function('return '+body)()):Infinity;};
test('nothing on a screen is written smaller than twelve pixels',()=>{
 const small:string[]=[],pictures=/print|sign|relic|mark|lanterns|goshuin h1|goshuin-rank b/;
 for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){if(pictures.test(m[1]))continue;
  for(const d of m[2].split(';')){const v=/^\s*font-size:([^]+)$/.exec(d)?.[1]??/^\s*font:\s*\d+\s+([^]+?)\/[\d.]+\s+var/.exec(d)?.[1]??/^\s*--fs-\d+:([^]+)$/.exec(d)?.[1];if(v&&least(v.replace('!important',''),.8)<12)small.push(m[1].trim()+' '+v);}}
 assert.deepEqual(small,[]);
});
test('one gold leaf per screen, no filter over the picture',()=>{
 assert.doesNotMatch(css,/(?:^|[;{\s])(?:backdrop-)?filter:/);
 for(const f of ['front.tsx','veil.tsx','pause-book.tsx','pact-cards.tsx','result.tsx','archive.tsx','settings-panel.tsx','bindings-panel.tsx'])
  for(const part of read(f).split(/\n(?:export )?function /))assert.ok((part.match(/className="(?:[^"]* )?leaf(?: [^"]*)?"/g)??[]).length<=1,f+': '+part.slice(0,30));
});
test('ranks differ in sign and form, places in their character',()=>{
 assert.equal(new Set(Object.values(RANK).map(r=>r.sign)).size,5);assert.deepEqual([RANK.S.round,RANK.A.round,RANK.A.solid,RANK.B.solid],[true,undefined,true,undefined]);
 assert.equal(new Set(STAGE_ORDER.map(s=>CREST[s])).size,9);
});
test('every note is signed with one or two characters and lies on one of three scrolls',()=>{
 const authors=STAGE_ORDER.flatMap(s=>LORE[s].notes.map(n=>n.author));assert.equal(authors.length,27);
 for(const a of authors){const n=[...signature(a)].length;assert.ok(n===1||n===2,a);}
 assert.deepEqual([...new Set(authors.map(cover))].sort(),[0,1,2]);
});
test('names of places break between their words and nowhere else',()=>{
 for(const id of STAGE_ORDER){const name=STAGES[id].name,cut=soft(name);assert.equal(cut.replaceAll('\u200b',''),name);for(const part of cut.split('\u200b'))assert.ok(part.length<=7,name+': '+part);}
 assert.match(css,/\.screen\{line-break:strict\}/);assert.match(css,/\.scroll-text p\{word-break:normal[;}]/);
});
test('the picture and the sheets of the style agree on where a page is held upright',()=>{
 assert.deepEqual([...new Set([...css.matchAll(/aspect-ratio(?:<|>=)(\d+\/\d+)/g)].map(m=>m[1]))],['1/1','2/1']);assert.match(read('place-backdrop.tsx'),/const shape=w<h\?2:h<480\?1:0;/);
});
test('the reader hears the right stick and the wheel, although its lines run sideways; a reset asks the device again',()=>{
 const archive=read('archive.tsx');assert.match(archive,/scroll:\(?dy\b/);assert.match(archive,/onWheel=/);
 const panel=read('settings-panel.tsx');assert.match(panel,/startupPreferences\(null,/);assert.doesNotMatch(panel,/DEFAULTS/);
});
test('large letters keep their place on small screens',()=>{
 // Seen at 150 %: words of the four qualities ran into each other, the nine places lay over the name of the one that was chosen, 左クリック over the next slot.
 assert.match(css,/\.row\[data-many\]\{[^}]*flex-wrap:wrap/);assert.match(read('settings-panel.tsx'),/data-many=\{options\.length>3/);assert.match(css,/aspect-ratio<2\/1\)\{\s*\.tile\{min-width:0\}/);
 assert.match(css,/\.ledger tbody th\{white-space:nowrap/);assert.match(css,/\.bind \.key-sign:is\(\[data-shape=wide\],\[data-shape=mouse\]\)/);
});
test('the sheet stays small and leans on names that exist',()=>{
 const whole=read('screens.css');assert.ok(Buffer.byteLength(whole)<=52*1024,Buffer.byteLength(whole)+' bytes');
 // Names a component or the page writes onto the element itself.
 const given=/^--(?:tex-\w+(?:-tall)?|p|i|n|r|ts|held|seen)$/,made=whole+read('hud.css');
 for(const [,name] of css.matchAll(/var\((--[\w-]+)/g))assert.ok(given.test(name)||new RegExp(name+'\\s*:').test(made),name);
 assert.equal((whole.match(/\{/g)??[]).length,(whole.match(/\}/g)??[]).length);
});
test('no dash of a foreign script stands in a sentence',()=>{
 for(const f of ['front.tsx','veil.tsx','pause-book.tsx','pact-cards.tsx','result.tsx','archive.tsx','settings-panel.tsx','bindings-panel.tsx'])assert.doesNotMatch(read(f),/\u2014/,f);
});
test('less motion is one answer for every screen, and lines drawn before or after a thing obey it too',()=>{
 // The sheet used to ask the system by itself: 切 and 入 of the settings changed nothing outside the night, and no pseudo element was ever still.
 assert.doesNotMatch(css,/prefers-reduced-motion/);assert.match(css,/\.screen\[data-still\] \*,\.screen\[data-still\] ::before,\.screen\[data-still\] ::after\{[^}]*transition-duration:\.01ms!important;animation-duration:\.01ms!important/);
 for(const f of ['front.tsx','veil.tsx','pause-book.tsx','pact-cards.tsx','result.tsx','archive.tsx'])for(const [tag] of read(f).matchAll(/<div data-ui="" className="screen[^>]*>/g))if(!tag.endsWith('"screen">'))assert.match(tag,/data-still=\{/,f+' '+tag);
 assert.equal((read('result.tsx').match(/className="screen">/g)??[]).length,1,'only the fault page, on which nothing moves');assert.match(read('settings-panel.tsx'),/pick\('motionRule',/);
});
test('a finger closes the waiting slot it opened',()=>{assert.match(read('bindings-panel.tsx'),/pointerType!=='mouse'\)\{if\(!\(e\.target as Element\)\.closest\('\[data-waiting\]'\)\)end\(''\);return;\}/);});
test('the four face buttons of a pad without a name are told apart',()=>{
 // The sheet asked for data-place=top while the glyph says 0 to 3: 使う, 屈む, 振り向く and 鏡 all showed the same dot in the middle.
 assert.match(read('bindings-panel.tsx'),/glyph\.shape==='place'\|\|glyph\.shape==='round'\)return <KeyCap/);
 assert.doesNotMatch(css,/data-place=[a-z]/);
});
test('words on a painted place keep a dark edge or a pool, and the notch keeps its room',()=>{
 // All seen in pictures: gold on the red beam, a place name on the moon, the double rule under the notch, a row 7 px out of line, night rows of four heights.
 for(const [what,rule] of [
  ['the title in portrait stands in a dark pool',/radial-gradient\(64cqw 26cqh at 86cqw 20cqh,#060a13e6/],
  ['the head of the choice is shaded below the notch',/linear-gradient\(#060a13e6 calc\(34\*var\(--u\) \+ var\(--safe-t\)\),transparent/],
  ['words of low screens have an edge',/:is\(\.veil-place,\.veil-tale,\.choice-place\)\{-webkit-text-stroke:3px #060a13d9;paint-order:stroke fill\}/],
  ['the pause book begins below the notch',/\.pause\{inset:var\(--safe-t\) 0 0;/],
  ['a row of many answers starts where the others do',/\.row\[data-many\]>:first-child\{flex-basis:calc\(\(100% - /],
  ['the ledger fades where it goes on',/\.ledger\{[^}]*mask:linear-gradient\(#000 calc\(100% - 18px\),#0000\)/],
  ['on a short phone at 150 % 踏み入れる stays on the page and long names take two columns',/\(height<700px\)\{\.choice\{gap:var\(--d4\)\}\.tile>span:not\(\.sr\)\{white-space:normal;max-height:68cqh/],
  ['オーケストラ・ツー stands clear of the rank on low screens',/\.goshuin h1\{left:calc\(36\*var\(--u\)\)/],
  ['a night of the records is one row',/\.book-nights div\{display:flex;flex-wrap:wrap;min-height:0\}/],
 ] as const)assert.match(css,rule,what);
});
test('戻る of the veil is reached with the directions alone',()=>{
 // It stands beside the last row of the first night: neither below it for down, nor free for right, which changes the answer.
 const veil=read('veil.tsx');assert.match(veil,/name="veil-flash"/);assert.match(veil,/at\.name!=='veil-flash'\)return false;[^\n]*'\.veil-back'/);assert.match(veil,/take:m=>ready\|\|m==='down'&&leave\(\)/);
});

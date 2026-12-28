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
 const body=(f?f[2]:v).replace(/max\(12px,\s*([\d.]+)\*var\(--u\)\)/g,(_,n)=>String(Math.max(12,n*u))).replace(/min\(var\(--t[sxb]\),\s*[\d.]+\)|var\(--t[sxb]\)/g,'1').replace(/var\(--u\)/g,String(u)).replace(/([\d.]+)px/g,'$1');
 return /^[\d.*+() -]+$/.test(body)?Number(new Function('return '+body)()):Infinity;};
test('nothing on a screen is written smaller than twelve pixels',()=>{
 const small:string[]=[],pictures=/print|sign|relic|mark|lanterns|goshuin h1|goshuin-rank b|key-sign i/;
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
test('a long name breaks between its words and stays the same name',()=>{
 for(const s of STAGE_ORDER){const name=STAGES[s].name,cut=soft(name);assert.equal(cut.replace(/\u200b/g,''),name);for(const part of cut.split('\u200b'))assert.ok([...part].length<=8,part);}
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
test('four words in one row may leave the line of their name',()=>{assert.match(css,/\.row\[data-many\]\{[^}]*flex-wrap:wrap/);assert.match(read('settings-panel.tsx'),/data-many=\{options\.length>3/);});

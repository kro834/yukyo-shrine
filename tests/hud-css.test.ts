import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../app/hud.css',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),each=(property:string)=>[...css.matchAll(new RegExp('(?:^|[;{\\s])'+property+'\\s*:([^;}]*)','g'))].map(m=>m[1]);
test('over a running night only transform and opacity move',()=>{
 const moved=[...each('transition'),...each('transition-property')];assert.ok(moved.length);
 for(const value of moved)for(const part of value.replace(/\([^()]*\)/g,'').split(','))assert.match(part.trim(),/^(opacity|transform|visibility|none)\b/,value);
 const frames=[...css.matchAll(/@keyframes\s+[\w-]+\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].map(m=>m[1]);assert.ok(frames.length>=4);
 for(const f of frames)for(const [,property] of f.matchAll(/[{;]\s*([\w-]+)\s*:/g))assert.ok(['transform','opacity'].includes(property),property);
});
test('nothing is blurred over the picture and few layers are kept alive',()=>{
 assert.doesNotMatch(css,/backdrop-filter/);assert.deepEqual(each('filter').filter(v=>v.trim()!=='none'),[]);
 assert.ok(each('will-change').length<=8);assert.ok(each('will-change').every(v=>v.trim()==='transform'));
});
test('letters never fall below twelve pixels at the smallest unit',()=>{
 for(const value of [...each('--fs-small'),...each('--fs-label'),...each('--fs-body')])assert.match(value,/max\(1[23]px/);
 for(const value of each('font-size'))if(/\d+px/.test(value)&&!/max\(|min\(|calc\(/.test(value))assert.ok(parseFloat(value)>=12,value);
});
test('colours are written once, as tokens; braces and nesting are plain enough for older browsers',()=>{
 let depth=0,deepest=0;for(const c of css.replace(/url\("[^"]*"\)/g,'')){if(c==='{')deepest=Math.max(deepest,++depth);if(c==='}')depth--;assert.ok(depth>=0);}
 assert.equal(depth,0);assert.ok(deepest<=4,'layer, container, keyframes, rule');
 for(const name of new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map(m=>m[1])))if(name!=='--n')assert.match(css,new RegExp(name+'\\s*:|@property '+name),name+' is defined');
});
test('the note keeps to its corner on a low screen, whatever comes earlier in the sheet',()=>{
 const low=css.match(/@container stage \(height<480px\)[^{]*\{\s*\.note-card\{([^}]*)\}((?:[^{}]*\{[^{}]*\})*)/);assert.ok(low);
 assert.match(low[1],/top:64px;right:auto;left:/);assert.match(low[2],/\.note-card small\{position:absolute;opacity:0\}/,'it would reach the ring of the thumb in large letters');
 for(const m of css.slice(low.index!+low[0].length).matchAll(/\.note-card\{([^}]*)\}/g))assert.doesNotMatch(m[1],/(?:^|;)(?:top|right|left):/,'a later rule would undo it');
});
test('the ink under a line of words never lies over the band, the beads or a slip of paper',()=>{
 for(const part of ['.strip','.tray','.note-card'])assert.ok([...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].some(([,heads,body])=>heads.split(',').some(h=>h.trim()===part)&&/z-index:1\b/.test(body)),part);
 for(const part of ['.tell','.hand','.prompt'])for(const [,heads,body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g))if(heads.split(',').some(h=>h.trim()===part))assert.doesNotMatch(body,/z-index/,part);
});
test('who asks the game for less movement gets it in the night as well, not only who asks the machine',()=>{
 const own=css.match(/\.stage\[data-still\] \*,\.stage\[data-still\] ::before,\.stage\[data-still\] ::after\{([^}]*)\}/);assert.ok(own);
 assert.match(own[1],/animation-duration:\.01ms!important/);assert.match(own[1],/transition-duration:\.01ms!important/);
 // The page asks the machine once, for 自動. A sheet that asked as well would overrule 切.
 for(const f of ['hud','map','touch'])assert.doesNotMatch(readFileSync(new URL(`../app/${f}.css`,import.meta.url),'utf8'),/prefers-reduced-motion/,f);
});
test('on the smallest phone the first hint stands under the goal, and a warning still finds its own place',()=>{
 const small=css.match(/@container stage \(height<700px\) and \(aspect-ratio<3\/4\)\{((?:[^{}]*\{[^{}]*\})*)\}/);assert.ok(small);
 const top=(rule:string)=>+(small[1].split(rule+'{top:calc(var(--safe-t) + ')[1]??'').split('px')[0],plain=top('.hud .hand'),under=top('.hud:where(:has(.goal:not([data-off]))) .hand');
 // The goal begins at 106 px and holds a title of 19 px and two lines of 14 px at most.
 assert.ok(under>=106+19*1.4+14*1.5*2+14*.7&&under>plain,'the hint would lie on the goal: '+under);
 assert.match(small[1],/\.goal b\{font-size:min\(var\(--fs-body\),19px\)\}\.goal small\{font-size:min\(var\(--fs-small\),14px\)\}/);
});
test('the sheets of the night keep to their size',()=>{
 for(const [f,most] of [['hud',30],['map',7],['touch',10]] as const)assert.ok(readFileSync(new URL(`../app/${f}.css`,import.meta.url)).length<=most*1024,f);
});
test('on a lying phone a slip hangs clear of the signs above it, and the arc of the idle stick is not drawn over its words',()=>{
 const low=css.match(/height<480px\) and \(aspect-ratio>=3\/4\)\{\.note-card\{top:(\d+)px/),band=css.match(/\.strip\{top:10px;--w:260px\}/);
 assert.ok(low&&band);assert.ok(+low[1]>=10+52+2,'the band is 52 px high there and the signs stand on its foot');
 assert.match(css.slice(css.indexOf('@layer state{')),/\.stage:has\(\.note-card\) \.stick:not\(\[data-live\]\) \.stick-run\{visibility:hidden\}/);
});
test('on the smallest lying phone the longest station fits on one line of the prompt',()=>{
 // 568 - 420 px, less .3em of 21 px on either side: 見世物小屋乗り場へ has nine signs of 14 px. At 1em it broke into three lines and the hint lay on the last.
 const narrow=css.slice(css.indexOf('(width<741px){')),rule=narrow.match(/\.prompt\{top:50%;max-width:calc\(100% - (\d+)px\);padding-inline:\.(\d)em\}/);
 assert.ok(rule);assert.ok(568-+rule[1]-2*+rule[2]/10*21>=9*14);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
/** 紺紙金泥 over all four sheets: one place for every colour, and every word light enough on the darkest and the brightest ground it can meet. */
const SHEETS=['hud','map','touch','screens'] as const,raw=Object.fromEntries(SHEETS.map(f=>[f,readFileSync(new URL(`../app/${f}.css`,import.meta.url),'utf8').replace(/\/\*[^]*?\*\//g,'')])) as Record<(typeof SHEETS)[number],string>;
/** Declarations of the first rule that opens with `head`, up to its closing brace; strings may hold braces. */
const block=(css:string,head:string)=>{const from=css.indexOf(head);assert.ok(from>=0,head);let i=from+head.length,quoted=false;for(;i<css.length;i++){if(css[i]==='"')quoted=!quoted;else if(css[i]==='}'&&!quoted)break;}return css.slice(from+head.length,i);};
const values=(body:string)=>{const out=new Map<string,string>();for(const m of body.matchAll(/(--[\w-]+)\s*:\s*((?:"[^"]*"|[^;"])*)/g))if(!out.has(m[1]))out.set(m[1],m[2].trim());return out;};
const night=block(raw.hud,':root{'),tokens=values(night),copy=values(block(raw.screens,'.screen{'));
const hex=(name:string)=>{const v=tokens.get(name);assert.match(v??'',/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i,name);return v!;};
type RGB=readonly [number,number,number];
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as unknown as RGB,alpha=(h:string)=>h.length===9?parseInt(h.slice(7),16)/255:1;
const linear=(v:number)=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;},luminance=(c:RGB)=>.2126*linear(c[0])+.7152*linear(c[1])+.0722*linear(c[2]);
const contrast=(a:RGB,b:RGB)=>{const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05);};
const over=(top:string,ground:RGB)=>rgb(top).map((v,i)=>v*alpha(top)+ground[i]*(1-alpha(top))) as unknown as RGB,darker=(c:RGB,by:number)=>c.map(v=>v*by) as unknown as RGB;
const paper=rgb(hex('--paper')),WHITE:RGB=[255,255,255],LIT:RGB=[236,196,128];
test('words read on every ground they can lie on, at 4.5 to 1',()=>{
 const pairs:[string,RGB,string[]][]=[
  ['indigo page',rgb(hex('--konshi-1')),['--washi','--washi-2','--washi-3','--gilt','--gilt-hi','--shu-text']],
  ['raised indigo',rgb(hex('--konshi-3')),['--washi','--washi-2','--gilt-hi','--gilt']],
  ['deepest indigo',rgb(hex('--konshi-0')),['--ember','--washi']],
  ['paper at its darkest fibre',darker(paper,.94),['--on-paper','--on-paper-2','--on-paper-shu']],
  ['paper at night',darker(over('#060a1330',paper),.94),['--on-paper','--on-paper-2-night','--on-paper-shu-night']],
  ['gold leaf at its darkest spot',darker(rgb(hex('--leaf')),.86),['--on-leaf']],
  ['stain over white',over(hex('--scrim'),WHITE),['--washi','--gilt-hi']],
  ['stain over a lit paper wall',over(hex('--scrim'),LIT),['--washi','--washi-2','--shu-text','--ember']],
  ['plate over white',over(hex('--plate'),WHITE),['--washi','--gilt']],
 ];
 for(const [name,ground,words] of pairs)for(const w of words){const c=contrast(rgb(hex(w)),ground);assert.ok(c>=4.5,`${w} on ${name}: ${c.toFixed(2)}`);}
});
test('lines and marks that mean something stand out at 3 to 1',()=>{
 const page=rgb(hex('--konshi-1'));
 for(const w of ['--gilt','--gilt-2','--bead-blue','--bead-red','--bead-gold','--drop','--hemp','--frost']){const c=contrast(rgb(hex(w)),page);assert.ok(c>=3,`${w}: ${c.toFixed(2)}`);}
});
test('the brushed stain is as dark as the token it stands for',()=>{
 const svg=decodeURIComponent(tokens.get('--tex-stain')!),lets=[...svg.matchAll(/fill-opacity='([\d.]+)'/g)].reduce((v,m)=>v*(1-Number(m[1])),1);
 assert.ok(svg.includes(`fill='${hex('--konshi-0')}'`));assert.ok(1-lets>=alpha(hex('--scrim')),(1-lets).toFixed(3));
});
/** Matter, not interface: light on a pressed leaf, lamp light in pictures (two), the chip 授 (two), the gap round a card in focus, water on the map,
 * the roller ends of the three scrolls. True black is the absence of light and needs no name: a shadow, the darkness one adjusts the picture to. */
const MATTER=new Set(['#fff3cf','#f0b45a','#f2c77c','#f3e8ce','#7a5a1e','#0a0d14','#8fa9c9','#1a0c08','#7a1c14','#2a2622','#000000']);
const full=(h:string)=>{const v=h.toLowerCase();return v.length<6?'#'+[...v.slice(1,4)].map(c=>c+c).join(''):v.slice(0,7);};
test('below the token block every colour is a token, a shade of one, or matter',()=>{
 const known=new Set([...tokens.values()].filter(v=>v.startsWith('#')).map(full)),strange:string[]=[];
 for(const f of SHEETS){
  const css=(f==='hud'?raw.hud.replace(night,''):raw[f]).replace(/"[^"]*"/g,'""');
  for(const m of css.matchAll(/([\w-]+)\s*:([^;{}]*)/g))for(const [h] of m[2].matchAll(/#[0-9a-f]{3,8}\b/gi)){
   const c=full(h),clear=/^#(?:0000|00000000)$/.test(h);
   // A token may be written again for a reader who asks for more contrast.
   if(!(known.has(c)||MATTER.has(c)||clear||tokens.has(m[1])||/mask/.test(m[1])&&c==='#ffffff'))strange.push(`${f}: ${m[1]} ${h}`);
  }
 }
 assert.deepEqual(strange,[]);
});
test('every name that is used is defined, and a name written twice says the same',()=>{
 const all=SHEETS.map(f=>raw[f]).join('\n'),defined=new Set([...all.matchAll(/(--[\w-]+)\s*:/g)].map(m=>m[1]));for(const m of all.matchAll(/@property\s+(--[\w-]+)/g))defined.add(m[1]);
 const code=['hud.tsx','glyph.tsx','touch-layer.tsx','place-backdrop.tsx','place-picture.ts','map-sheet.tsx','pact-cards.tsx','result.tsx','front.tsx','veil.tsx','archive.tsx','pause-book.tsx','settings-panel.tsx','bindings-panel.tsx','shrine.tsx'].map(f=>readFileSync(new URL('../app/'+f,import.meta.url),'utf8')).join('\n');
 // `var(--x,fallback)` may stay undefined; a paper that is painted at run time or a number set by a component counts as defined.
 const missing=new Set([...all.matchAll(/var\((--[\w-]+)\)/g)].map(m=>m[1]).filter(n=>!defined.has(n)&&!code.includes(n)));assert.deepEqual([...missing],[]);
 const same=(v:string)=>v.replace(/calc\(1\*var\(--u\)\)/g,'var(--u)').replace(/\s+/g,'');
 for(const [name,value] of copy)if(tokens.has(name))assert.equal(same(value),same(tokens.get(name)!),name);
});
test('nothing under a running night asks for a filter or a layout',()=>{
 for(const f of ['hud','map','touch'] as const){
  const css=raw[f].replace(/"[^"]*"/g,'""');assert.doesNotMatch(css,/(?:^|[;{\s])(?:-webkit-)?(?:backdrop-)?filter\s*:\s*(?!none)/,f);
  for(const m of css.matchAll(/transition(?:-property)?\s*:([^;}]*)/g))assert.doesNotMatch(m[1],/\b(?:width|height|left|top|right|bottom|margin|padding|all|box-shadow)\b/,f+m[1]);
 }
});

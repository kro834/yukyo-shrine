import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {BEAD,beadDistance} from '../app/relics/geometry.ts';
import {SHOW_POSE} from '../app/relics/motion.ts';
import {actionGlyph,tokenGlyph,type PadFamily} from '../app/input-glyphs.ts';
import {ACTIONS,DEFAULT_BINDINGS,type Token} from '../app/bindings.ts';
/** The signs live in components, which a bare Node cannot load: the literal of a constant is cut out of the text and read as what it is, data. */
const app=new URL('../app/',import.meta.url),read=(f:string)=>readFileSync(new URL(f,app),'utf8'),night=read('glyph.tsx'),screens=read('place-backdrop.tsx');
const literal=<T>(source:string,name:string):T=>{
 const from=source.search(new RegExp(`const ${name}(?::[^=]*)?=\\s*\\{`));assert.ok(from>=0,name);
 const open=source.indexOf('{',source.indexOf('=',from));let depth=0,quote='',i=open;
 for(;i<source.length;i++){const c=source[i];if(quote){if(c===quote)quote='';continue;}if(c==="'"||c==='`'||c==='"')quote=c;else if(c==='{')depth++;else if(c==='}'&&--depth===0)break;}
 const outside=[...source.matchAll(/(?:^|,|const )(RING|MOUSE)='([^']*)'/gm)];
 return new Function(...outside.map(m=>m[1]),`return (${source.slice(open,i+1)})`)(...outside.map(m=>m[2])) as T;
};
type Ink={T?:string;t?:string;f?:string};
const INK=literal<Record<string,Ink>>(night,'INK'),SIGNS=literal<Record<string,Ink>>(screens,'INK'),BEADS=literal<Record<'blue'|'red'|'gold',{d:string;hole?:readonly number[]}>>(night,'BEADS'),FACES=literal<Record<string,string>>(night,'FACES');
/** Every point a path runs through or is pulled towards, absolute, as far as our signs use the language: M L H V C A Q Z, both cases. */
const points=(d:string)=>{
 const out:[number,number][]=[];let x=0,y=0,sx=0,sy=0;const size:Record<string,number>={M:2,L:2,H:1,V:1,C:6,Q:4,S:4,A:7,Z:0};
 for(const [,k,rest] of d.matchAll(/([MLHVCQSAZ])([^MLHVCQSAZ]*)/gi)){
  const K=k.toUpperCase(),own=k!==K,n:number[]=[];
  // The two flags of an arc may be written without a gap.
  let text=rest;while(text=text.replace(/^[\s,]+/,'')){const flag=K==='A'&&(n.length%7===3||n.length%7===4),m=(flag?/^[01]/:/^-?(?:\d+\.?\d*|\.\d+)/).exec(text);assert.ok(m,`${k}${rest}`);n.push(Number(m[0]));text=text.slice(m[0].length);}
  if(K==='Z'){x=sx;y=sy;continue;}
  assert.ok(n.length>0&&n.length%size[K]===0,`${k}${rest}`);
  for(let i=0;i<n.length;i+=size[K]){
   const p=n.slice(i,i+size[K]),ox=own?x:0,oy=own?y:0;
   if(K==='H')x=p[0]+ox;else if(K==='V')y=p[0]+oy;
   else{if(K!=='A')for(let j=0;j<p.length-2;j+=2)out.push([p[j]+ox,p[j+1]+oy]);x=p[p.length-2]+ox;y=p[p.length-1]+oy;if(K==='M'&&i===0){sx=x;sy=y;}}
   out.push([x,y]);
  }
 }
 return out;
};
const sound=(name:string,d:string)=>{
 assert.match(d,/^M/,name);assert.doesNotMatch(d,/NaN|undefined|Infinity/,name);
 for(const p of points(d))for(const v of p)assert.ok(Number.isFinite(v)&&v>=0&&v<=24,`${name}: ${p}`);
};
test('every sign is a sound path that keeps inside its square',()=>{
 for(const [set,ink] of [['night',INK],['screens',SIGNS]] as const)for(const [name,i] of Object.entries(ink)){assert.ok(i.T||i.t||i.f,name);for(const part of ['T','t','f'] as const)if(i[part])sound(`${set} ${name}.${part}`,i[part]!);}
 for(const [name,d] of Object.entries(FACES))sound('key '+name,d);
});
test('a sign that both sets know is the same drawing in both',()=>{
 const both=Object.keys(INK).filter(n=>n in SIGNS);assert.ok(both.length>0);for(const n of both)assert.deepEqual(INK[n],SIGNS[n],n);
});
test('every sign that a component names is there',()=>{
 const code=readdirSync(app).filter(f=>f.endsWith('.tsx')).map(f=>read(f)).join('\n');
 for(const [tag,ink] of [['Icon',INK],['Sign',SIGNS]] as const){
  const used=new Set<string>();
  for(const [,plain,free] of code.matchAll(new RegExp(`<${tag}\\s[^>]*?name=(?:"(\\w+)"|\\{([^}]*)\\})`,'g'))){if(plain)used.add(plain);else for(const m of free.matchAll(/'(\w+)'/g))if(!/===?\s*$/.test(free.slice(0,m.index)))used.add(m[1]);}
  assert.ok(used.size>0,tag);for(const n of used)assert.ok(n in ink,`${tag} ${n}`);
 }
});
/** Points along the outline itself: cubic pieces between absolute points, as the tracer wrote them. */
const along=(d:string)=>{const p=points(d),out:[number,number][]=[];for(let i=1;i+2<p.length;i+=3)for(const t of [.25,.5,.75,1]){const [a,b,c,e]=[p[i-1],p[i],p[i+1],p[i+2]],u=1-t;out.push([0,1].map(k=>u**3*a[k]+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*e[k]) as [number,number]);}return out;};
test('the outline of an empty bead is the outline of the bead itself',()=>{
 // Height of its picture and the middle of it, in metres; the picture is taken in SHOW_POSE.
 const FRAME={blue:[.224,.014],red:[.236,.013],gold:[.402,.016]} as const;
 for(const kind of ['blue','red','gold'] as const){
  const [h,middle]=FRAME[kind],[,turn,lean]=SHOW_POSE[kind],k=BEAD[kind].size/BEAD[kind].span,c=Math.cos(lean),s=Math.sin(lean),line=along(BEADS[kind].d);assert.ok(line.length>=64,kind);
  for(let i=0;i<64;i++){
   const [px,py]=line[Math.floor(i*line.length/64)],x=(px-12)*h/24,y=(12-py)*h/24+middle,off=beadDistance(kind,(x*c+y*s)/Math.cos(turn)/k,(y*c-x*s)/k)*k/h*24;
   assert.ok(Math.abs(off)<=.35,`${kind} ${px.toFixed(2)},${py.toFixed(2)}: ${off.toFixed(2)}`);
  }
 }
});
test('every button that a hint can name has a face: a letter, a drawing, or a place on the cross',()=>{
 const seen=new Map<string,string>(),show=(g:ReturnType<typeof tokenGlyph>,from:string)=>{
  seen.set(g.label||'place '+g.place,from);assert.ok(g.aria.length>0,from);
  if(g.shape==='place'){assert.ok(g.place!==undefined&&g.place>=0&&g.place<4,from);return;}
  assert.ok(g.label.length>0&&!/undefined|Pad\d|Mouse\d/.test(g.label),`${from}: ${g.label}`);
  if(g.shape==='mouse')assert.ok(g.label in FACES,`${from}: ${g.label}`);
  // Shapes that are no letters are drawn; a font need not have them.
  if(/^[○×□△]$/.test(g.label))assert.ok(g.label in FACES,g.label);
  if(!(g.label in FACES)&&g.shape!=='word')assert.ok(g.label.length<=5,`${from}: ${g.label} does not fit a cap`);
 };
 const families:readonly PadFamily[]=['playstation','letters','place'];
 for(const f of families)for(const a of [...ACTIONS,'move','look','confirm','cancel'] as const)for(const d of ['kbm','pad','touch'] as const)show(actionGlyph(a,d,DEFAULT_BINDINGS,f),`${a} ${d} ${f}`);
 // Whoever binds anew can reach every token the pad and the mouse have.
 for(const f of families)for(let i=0;i<18;i++)show(tokenGlyph(`Pad${i}` as Token,f),`Pad${i} ${f}`);
 for(let i=0;i<3;i++)show(tokenGlyph(`Mouse${i}`,'place'),'Mouse'+i);
 for(const f of Object.keys(FACES))assert.ok([...seen.keys()].includes(f),f+' is drawn but never shown');
});

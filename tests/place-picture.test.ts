import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {paintPlace,placePainter,placeShapes,PLACE_SEED,STEPS,type Shape} from '../app/place-picture.ts';
import {STAGE_ORDER} from '../app/stage-profile.ts';
const VIEW={near:1.2,vx:.4,vy:.5,seed:PLACE_SEED,w:1280,h:720};
const box=(shapes:readonly Shape[])=>{let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;for(const s of shapes)if(!s.glow)for(let i=0;i<s.points.length;i+=2){l=Math.min(l,s.points[i]);r=Math.max(r,s.points[i]);t=Math.min(t,s.points[i+1]);b=Math.max(b,s.points[i+1]);}return {w:r-l,h:b-t};};
/** Refuses what a phone paints in software: a filter anywhere, a shadow. */
function recorder(){const calls:string[]=[];const ctx=new Proxy({} as Record<string,unknown>,{get:(_,k:string)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):(...a:unknown[])=>{calls.push(k+a.map(v=>typeof v==='number'?v.toFixed(2):'').join());},set:(_,k:string)=>{assert.ok(!/filter|shadow/.test(k),'sets '+k);return true;}});return {ctx:ctx as unknown as CanvasRenderingContext2D,calls};}
/** As text: when thousands of shapes differ, the list of differences of deepEqual takes minutes to write. */
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
test('nine places, nine motifs',()=>{
 const seen=new Set(STAGE_ORDER.map(s=>JSON.stringify(placeShapes(s,VIEW).map(q=>q.points.slice(0,4).map(Math.round)))));assert.equal(seen.size,9);
});
test('the frames come towards the reader: each floor is wider than the one before, and the nearest reaches past the picture or stands in front of it',()=>{
 for(const stage of STAGE_ORDER){
  const shapes=placeShapes(stage,VIEW),steps=[...new Set(shapes.map(s=>s.step))];
  assert.deepEqual(steps,[...steps].sort((a,b)=>a-b),stage+' is painted from far to near');assert.equal(steps[0],0);assert.equal(steps.at(-1),STEPS);assert.ok(steps.length>=12,stage+' '+steps.length);
  let width=0;for(const k of steps.slice(1)){const floor=shapes.find(s=>s.step===k)!.points,w=floor[4]-floor[6];assert.ok(w>width,`${stage} step ${k}: ${w} <= ${width}`);width=w;}
  assert.ok(box(shapes.filter(s=>s.step===STEPS)).h>VIEW.h*.4,stage);
 }
});
test('the same seed paints the same picture, another one moves what is loose',()=>{
 for(const stage of STAGE_ORDER)assert.ok(same(placeShapes(stage,VIEW),placeShapes(stage,{...VIEW})),stage);
 assert.ok(!same(placeShapes('abyss',VIEW),placeShapes('abyss',{...VIEW,seed:1})));
});
test('at most 1,200 shapes of finite numbers at every size a screen asks for',()=>{
 for(const stage of STAGE_ORDER)for(const [w,h] of [[1280,720],[390,844],[844,390],[1600,900]]){
  const shapes=placeShapes(stage,{...VIEW,w,h,figure:true,dawn:true});assert.ok(shapes.length<=1200,stage+' '+shapes.length);
  for(const s of shapes){assert.ok(s.points.every(Number.isFinite)&&Number.isFinite(s.alpha)&&s.alpha>=0&&s.alpha<=1,stage+' '+s.step+' '+s.alpha);assert.ok(s.line!==undefined||/^(#[0-9A-F]{6}|rgb\(\d+,\d+,\d+\))$/i.test(s.fill),s.fill);}
 }
});
test('painting needs neither filter nor shadow, and step by step gives the same picture as at once',()=>{
 for(const stage of STAGE_ORDER){
  const a=recorder(),b=recorder();paintPlace(a.ctx,stage,VIEW);
  const paint=placePainter(b.ctx,stage,VIEW);for(let k=0;k<=STEPS;k++)assert.equal(paint(k),k);assert.equal(paint(99),STEPS);assert.equal(paint(3),STEPS,'never backwards');
  assert.ok(same(a.calls,b.calls),stage);assert.ok(a.calls.length>100);
 }
});
test('every way bends, falls or climbs; only the concert hall is symmetrical, because the place is',()=>{
 const source=readFileSync(new URL('../app/place-motifs.ts',import.meta.url),'utf8'),ways=[...source.matchAll(/^ (\w+):\{from:\d+,bend:(-?[\d.]+)/gm)].map(m=>[m[1],Math.abs(Number(m[2]))] as const);
 assert.equal(ways.length,9);assert.deepEqual(ways.filter(w=>w[1]<.1).map(w=>w[0]),['orchestra']);
});

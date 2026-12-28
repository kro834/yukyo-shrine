import test from 'node:test';
import assert from 'node:assert/strict';
import {BuildProgress} from '../app/build-progress.ts';
import {raiseWorld} from '../app/shrine-world.ts';
import {stagedCanvas} from './raised-place.ts';

/** Raises a world step by step and calls it off at the first step that `enough` says yes to. */
function raise(enough:(progress:BuildProgress)=>boolean){
  const {canvas,renderer}=stagedCanvas();let taken=0;renderer.dispose=()=>{taken++;};
  const work=raiseWorld(canvas,renderer,17,'shrine'),progress=new BuildProgress(),shares:number[]=[],parts:string[]=[];
  for(;;){
    const step=work.next();if(step.done)return {world:step.value,shares,parts,taken:()=>taken};
    progress.step(step.value);shares.push(progress.share);if(parts.at(-1)!==progress.part)parts.push(progress.part);
    if(enough(progress)){work.return(undefined as never);assert.equal(work.next().done,true);return {world:null,shares,parts,taken:()=>taken};}
  }
}
test('the veil hears of steady progress, and a finished world is left alone',()=>{
  const {world,shares,parts,taken}=raise(()=>false);assert.ok(world);assert.equal(taken(),0);
  for(const part of ['start','batch','enemies','doors','air','lamps'])assert.ok(parts.includes(part),part);assert.ok(parts.length>=10);
  for(let i=1;i<shares.length;i++){assert.ok(shares[i]>=shares[i-1],'never back');assert.ok(shares[i]-shares[i-1]<.3,'no leap over most of it');}
  assert.ok(shares[0]<.05&&shares.at(-1)!>.95&&shares.at(-1)!<=1);world!.dispose();assert.equal(taken(),1);
});
test('a world that is called off half-way gives its canvas back, wherever it stands',()=>{
  for(const [name,enough] of [['at once',()=>true],['in the house',(p:BuildProgress)=>p.share>.3],['among the masks',(p:BuildProgress)=>p.part==='enemies'],['before the lamps',(p:BuildProgress)=>p.part==='lamps']] as [string,(p:BuildProgress)=>boolean][]){
    const {world,taken}=raise(enough);assert.equal(world,null,name);assert.equal(taken(),1,name);
  }
});

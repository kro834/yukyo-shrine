import test from 'node:test';
import {moonLeaf,gateLeaf,blindSheet,platePane} from '../app/house/mover-leaves.ts';
import {raiseGateFrames} from '../app/house/movers.ts';
import {raised} from './house-bench.ts';
test('x',()=>{for(const m of [false,true])console.log([moonLeaf(m),gateLeaf(m),blindSheet(m),platePane()].map(g=>g.index!.count/3));
for(const s of ['shrine','circus','parallel'] as const){const r=raised(s,17,raiseGateFrames);console.log(s,r.total,r.triangles,r.lamps.length,r.slices);}});

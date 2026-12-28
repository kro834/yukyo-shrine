import assert from 'node:assert/strict';
import test from 'node:test';
import {raiseRails} from '../app/house/gardens.ts';
import {raised} from './house-bench.ts';
test('x',()=>{for(const m of [false,true]){const r=raised('shrine',2,raiseRails,{mobile:m});console.log(r.total,r.triangles,r.slices,r.pieces.length,r.lamps.length);}});

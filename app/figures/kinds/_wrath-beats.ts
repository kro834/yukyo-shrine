import type {Design} from '../figure.ts';
import {wrath} from './wrath.ts';
export const rush:Design={...wrath,beat:e=>e.brain.mode==='chase'?{beat:'rush',into:.5}:null},recover:Design={...wrath,beat:e=>e.brain.mode==='chase'?{beat:'recover',into:.6}:null},
 beats:Design={...wrath,beat:e=>e.brain.mode!=='chase'?null:e.inRing?{beat:'recover',into:.6}:e.traitTime>0?wrath.beat!(e):{beat:'rush',into:.5}};

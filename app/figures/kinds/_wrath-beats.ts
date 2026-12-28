import type {Design} from '../figure.ts';
import {wrath} from './wrath.ts';
export const beats:Design={...wrath,beat:e=>e.brain.mode!=='chase'?null:(e as {inRing?:boolean}).inRing?{beat:'recover',into:.6}:e.traitTime>0?wrath.beat!(e):{beat:'rush',into:.5}};

import assert from 'node:assert/strict';
import test from 'node:test';
import {DIR,band} from '../app/corridor-plans.ts';
import {OPEN_WALL} from '../app/house/panels.ts';
import {raiseEaves} from '../app/house/eaves.ts';
import {raiseEnds} from '../app/house/ends.ts';
import {raiseRails} from '../app/house/gardens.ts';

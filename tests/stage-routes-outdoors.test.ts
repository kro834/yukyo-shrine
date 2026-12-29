import test from 'node:test';
import {routes} from './stage-routes.ts';

test('outer, circus, parallel, mountain can collect and offer every route, then physically enter the goal',t=>routes(t,['outer','circus','parallel','mountain']));

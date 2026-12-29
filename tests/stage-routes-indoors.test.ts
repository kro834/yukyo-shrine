import test from 'node:test';
import {routes} from './stage-routes.ts';

test('ultrareal, abyss, orchestra, error can collect and offer every route, then physically enter the goal',t=>routes(t,['ultrareal','abyss','orchestra','error']));

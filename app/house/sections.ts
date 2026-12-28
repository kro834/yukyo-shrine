import type {Kit} from '../build-kit.ts';
/** What makes a hall, a low passage, a file of gates and a crossing: columns and coffers, the ceiling like the bottom of a
 * boat, torii, the raised coffer with its lamp. */
export function* raiseSections(kit:Kit):Generator<void>{if(!kit.layout.plan)yield;}

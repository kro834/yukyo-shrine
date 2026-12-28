import type {Kit} from '../build-kit.ts';
/** The quiet gardens: moat, pond, moss, standing stones, basins, tsubo, the light wells of the roofed stages, what hangs over
 * a garden without sky, and the stone lanterns on the northern rims. */
export function* raiseGardenGround(kit:Kit):Generator<void>{if(!kit.layout.plan)yield;}

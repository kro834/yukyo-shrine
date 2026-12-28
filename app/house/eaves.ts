import type {Kit} from '../build-kit.ts';
import type {Wall} from '../shrine-layout.ts';
/** The house from outside: walls that border on a garden, the backs of what nobody can enter, and the groves. */
export function* raiseEaves(kit:Kit):Generator<void>{if(!kit.layout.plan)yield;}
/** Whether this bay of a room wall is lit paper: the rooms are the lanterns of the garden. */
export function litWall(_layout:Kit['layout'],_w:Wall):boolean{return false;}

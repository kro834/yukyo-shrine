import type * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
/** 関: the board at the mouth of every bridge, with the name of the house on the other side. */
export function* raiseBoards(kit:Kit):Generator<void>{if(!kit.layout.plan)yield;}
/** All the names of a world on one picture for the material `sign`. Null leaves the material as it is. */
export function signPicture(_names:readonly string[]):THREE.Texture|null{return null;}

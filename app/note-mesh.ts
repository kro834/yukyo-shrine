import type * as THREE from 'three';
import type {Position} from './movement.ts';
import {noteRelic} from './relics/motion.ts';
import type {Relics} from './relics/relics.ts';
/** Card, reader, slips of the book and the scroll in the corridor all ask here which cover a document has. */
export {noteCover} from './relics/motion.ts';
export type NotePickup={id:string;position:Position;floor:number;collected:boolean};
/** Handscrolls on their slings, each in the cover of its author. `relics.step` moves them. */
export function createNoteMeshes(scene:THREE.Scene,notes:NotePickup[],relics:Relics){
 const meshes=notes.map(n=>relics.hang(scene,'note-pickup',noteRelic(n.id),'scroll',n));
 return {update(){},dispose(){for(const m of meshes)m.removeFromParent();}};
}

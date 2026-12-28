import {SECOND_DECK} from './vertical-layout.ts';
/** The underside of the second storey's floor. Walls beneath it reach this high; any gap would show the world behind. */
export const UNDER_DECK=4.56;
/** Ground scenery must stay below the underside of any overlapping upper walkway. Bounds that only touch the deck count
 * as well: floor plans keep that much distance, and which rooms they choose depends on it. */
export function belowUpperDeck(minX:number,maxX:number,minZ:number,maxZ:number){
  for(let x=Math.floor((minX+2)/4);x<=Math.floor((maxX+2)/4);x++)
    for(let z=Math.floor((minZ+2)/4);z<=Math.floor((maxZ+2)/4);z++)
      if(SECOND_DECK.grid.has(x+','+z))return true;
  return false;
}
/** The same question for what is drawn. A cell's own bounds end exactly on its neighbour, so sharing an edge with the
 * deck must not cost a closed room its ceiling. */
export const underUpperDeck=(minX:number,maxX:number,minZ:number,maxZ:number)=>belowUpperDeck(minX+.01,maxX-.01,minZ+.01,maxZ-.01);

/** V ranges of the nine boards in the timber photograph, clear of their dark joints.
 * Every piece used to repeat a single board; choosing among them removes that repetition for free. */
export const PLANKS:readonly (readonly [number,number])[]=[[.875,.985],[.762,.852],[.642,.740],[.541,.620],[.437,.518],[.318,.415],[.214,.294],[.112,.192],[.012,.090]];
export const pieceHash=(x:number,y:number,z:number)=>{const v=Math.sin(x*12.9898+y*37.719+z*78.233)*43758.5453;return v-Math.floor(v);};
export const plankCrop=(hash:number)=>PLANKS[Math.min(PLANKS.length-1,Math.floor(hash*PLANKS.length))];

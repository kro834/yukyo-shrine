import type {Plate} from '../house/panels.ts';
import {NY,PY} from '../static-batch.ts';
import type {MaterialKey} from '../world-materials.ts';

/** How one bay of the hotel looks from its water court: a window from the sill of the floor to under the eaves, in a frame of
 * stone, with the curtains as the guest left them. `n` is a number of the place; one window in seven has a light on behind.
 * Called by `fill` of facades.ts for the bay letters `h` (window), `n` (blind bay between two piers). */
export function hotelFront({bar,kit:{mobile},SIDES}:Plate,bay:string,t:number,w:number,top:number,n:number){
  const stone:MaterialKey='hotelPorcelain',wall:MaterialKey='concrete',k=((n*7)%14+14)%14,high=Math.min(top-.34,2.46);
  bar(t,(top+.16)/2,.006,w,top-.16,wall);/* The posts of the bay round the corner come out to .05. */bar(t,.31,.042,w,.34,'stone');bar(t,.50,.075,w,.05,stone);
  for(const s of [-1,1]){bar(s*1.56,(top+.52)/2,.045,.30,top-.52,wall,mobile?0:SIDES);if(!mobile)bar(s*1.56,.66,.06,.36,.26,stone,SIDES);}
  if(bay==='n'){if(!mobile)for(const [y,h] of [[1.05,.86],[2.02,.80]])bar(0,y,.030,2.3,h,wall,SIDES);return;}
  const lit=k===0;bar(0,(high+.56)/2,.010,2.5,high-.56,lit?'washiLit':'hotelGlass');
  // Curtains: drawn, half drawn, or one side torn from its rings.
  const folds=mobile?3:7,wide=k<5?1.18:k<10?.62:.30;for(const s of [-1,1]){const own=s>0&&k%5===3?wide*.4:wide;for(let i=0;i<folds;i++)bar(s*(1.24-(i+.5)*own/folds),(high+.60)/2,i%2?.014:.022,own/folds,high-.62,lit?'hotelShade':'hotelLinen');}
  for(const s of [-1,1])bar(s*1.27,(high+.54)/2,.07,.07,high-.50,stone,mobile?0:SIDES);bar(0,(high+.56)/2,.055,.05,high-.56,'hotelOak',mobile?0:SIDES);bar(0,1.86,.050,2.48,.045,'hotelOak');
  bar(0,high+.05,.10,2.86,.10,stone,NY);bar(0,.545,.11,2.80,.05,stone,PY);
  // A rail of thin iron before each window; nobody has ever stood at one.
  if(!mobile){for(let i=0;i<9;i++)bar(-1.12+i*.28,.86,.105,.016,.56,'steel',SIDES);bar(0,1.15,.115,2.5,.035,'hotelBrass',SIDES);}
}

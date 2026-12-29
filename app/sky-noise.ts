import {atOnce} from './build-progress.ts';
import {seededRandom} from './seeded-random.ts';

const OCTAVES=4,CELLS=[8,8,12,16];
/** Four independent cloud fields in one tile that repeats without a seam, the same bytes on every device. The night sky
 * reads it for clouds and the moon's seas, the air for drifting damp. */
export const skyNoise=(size=256):Uint8Array=>atOnce(raiseSkyNoise(size));
const made=new Map<number,Uint8Array>();
/** The same a layer at a time. Every world reads the same bytes and none writes them: worked out once for a page. */
export function* raiseSkyNoise(size=256):Generator<void,Uint8Array>{
 const known=made.get(size);if(known)return known;
 const out=new Uint8Array(size*size*4),field=new Float32Array(size*size),left=new Uint16Array(size),right=new Uint16Array(size),blend=new Float32Array(size),row=new Float32Array(size);
 for(let channel=0;channel<4;channel++){
  const random=seededRandom(0x5c1d+channel*977);let low=Infinity,high=-Infinity;field.fill(0);
  for(let octave=0,cells=CELLS[channel],gain=1;octave<OCTAVES;octave++,cells*=2,gain*=.5){
   yield;const lattice=Float32Array.from({length:cells*cells},random);
   // The way across is the same in every row.
   for(let x=0;x<size;x++){const u=(x+.5)/size*cells,i=Math.floor(u),g=u-i;left[x]=i%cells;right[x]=(i+1)%cells;blend[x]=g*g*(3-2*g);}
   for(let y=0,k=0;y<size;y++){
    const v=(y+.5)/size*cells,j=Math.floor(v),f=v-j,t=f*f*(3-2*f),above=j%cells*cells,below=(j+1)%cells*cells;
    for(let c=0;c<cells;c++)row[c]=gain*(lattice[above+c]*(1-t)+lattice[below+c]*t);
    for(let x=0;x<size;x++,k++){const a=row[left[x]];field[k]+=a+(row[right[x]]-a)*blend[x];}
   }
  }
  for(let k=0;k<field.length;k++){const v=field[k];if(v<low)low=v;if(v>high)high=v;}
  // Thresholds in the shaders are written for a field that uses its whole range.
  for(let k=0;k<field.length;k++)out[k*4+channel]=Math.round((field[k]-low)/(high-low)*255);
 }
 made.set(size,out);return out;
}

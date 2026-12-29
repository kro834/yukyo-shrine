import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {STAIRS,UPPER_HEIGHT,VOID} from '../annex.ts';
import {facing} from '../structures/kinds/court-hanging.ts';
import {bench,type Bench,type P3} from '../structures/joinery.ts';
import type {Kit} from '../build-kit.ts';
import type {StageId} from '../stage-profile.ts';
import type {MaterialKey} from '../world-materials.ts';

/** 大階段の間 in measures: the gallery, the eaves of the roof over the void, the low ceiling of the southern neck. */
export const U=UPPER_HEIGHT,TOP=9,LOW=4.5;
/** Under the slab of the gallery: what is hung lower is seen by whoever walks there, and not below this by the tallest mask. */
export const SOFFIT=4.56,HEADROOM=2.95;
/** The middle of the void, over which the thing hangs that people talk about, and the lines on which the columns stand. */
export const MID={x:70,z:20},COLUMNS=[58,66,74,82] as const;
export const SIDES=ALL&~PY&~NY,DOWN_X=NY|PX|NX,DOWN_Z=NY|PZ|NZ,UP_X=PY|PX|NX,UP_Z=PY|PZ|NZ;
export {ALL,NX,NY,NZ,PX,PY,PZ,VOID,STAIRS,facing};
export type {Bench,P3,Kit,MaterialKey};
/** A table whose places are those of the world. */
export const table=(kit:Kit)=>bench(kit,0,0);

export type Look={
  /** Ground floor, gallery floor, boards under the gallery, ceiling of the gallery. */
  floor:MaterialKey;upper:MaterialKey;soffit:MaterialKey;lid:MaterialKey;
  /** Beams, the edge of the void, metal on their ends, columns and what they stand on. */
  beam:MaterialKey;edge:MaterialKey;cap:MaterialKey;column:MaterialKey;foot:MaterialKey;shape:'round'|'square'|'pier'|'rock'|'prop';
  /** Balustrade: posts and handrail, and what fills it. */
  rail:MaterialKey;bars:MaterialKey;fill:'lattice'|'glass'|'rope'|'balusters'|'cross';
  /** The paper rooms over the void: what glows, its frame, its foot, the wall over it. */
  pane:MaterialKey;frame:MaterialKey;dado:MaterialKey;wall:MaterialKey;
  /** What lies on the ground from the mouths to the stairs, its hem, and what lies on the steps. */
  lane:MaterialKey;hem:MaterialKey;tread:MaterialKey;runner:MaterialKey|null;
  roof:'gable'|'glass'|'dome'|'tent'|'shaft'|'mirror';skin:MaterialKey;timber:MaterialKey;sky:MaterialKey;
  lamp:'paper'|'brass'|'tube'|'cage'|'bulb';/** Colour of what falls through the roof. */moon:string;moonPower:number;
};
const SHRINE:Look={floor:'planks',upper:'planks',soffit:'dark',lid:'dark',beam:'wood',edge:'vermilion',cap:'gold',column:'vermilion',foot:'stone',shape:'round',rail:'vermilion',bars:'vermilion',fill:'lattice',
  pane:'washiLit',frame:'dark',dado:'wood',wall:'plaster',lane:'circusRed',hem:'gold',tread:'wood',runner:'circusRed',roof:'gable',skin:'tile',timber:'wood',sky:'coolLight',lamp:'paper',moon:'#9db9ea',moonPower:60};
const LOOKS:Record<StageId,Look>={
  shrine:SHRINE,
  error:{...SHRINE,roof:'mirror',moon:'#c9b7e0'},
  outer:{...SHRINE,beam:'dark',edge:'wood',cap:'steel',column:'wood',rail:'steel',bars:'steel',fill:'cross',frame:'wood',dado:'dark',lane:'pavement',hem:'candyYellow',runner:null,moon:'#a8c4d8'},
  abyss:{...SHRINE,floor:'planks',soffit:'dark',beam:'wood',edge:'wood',cap:'rope',column:'rock',foot:'stone',shape:'rock',rail:'wood',bars:'rope',fill:'rope',frame:'dark',dado:'stone',wall:'rock',lane:'stone',hem:'stone',tread:'stone',runner:null,roof:'shaft',skin:'rock',timber:'rock',moon:'#9fd0cc',moonPower:64},
  circus:{...SHRINE,soffit:'circusDark',lid:'circusDark',beam:'circusPaint',edge:'circusPaint',cap:'circusBrass',column:'circusIvoryPaint',foot:'circusPaint',rail:'circusBrass',bars:'circusBrass',fill:'balusters',pane:'circusGlow',frame:'circusPaint',dado:'circusPaint',wall:'circusIvory',lane:'circusRed',hem:'circusBrass',tread:'planks',roof:'tent',skin:'circusRed',timber:'circusIvory',lamp:'bulb',moon:'#b9c0e2'},
  orchestra:{...SHRINE,floor:'concrete',soffit:'stone',lid:'stone',beam:'stone',edge:'stone',cap:'gold',column:'stone',foot:'dark',shape:'pier',rail:'gold',bars:'gold',fill:'balusters',pane:'washiLit',frame:'gold',dado:'red',wall:'concrete',lane:'circusRed',hem:'gold',tread:'stone',roof:'dome',skin:'stone',timber:'stone',lamp:'brass',moon:'#b8bfe0',moonPower:56},
  parallel:{...SHRINE,floor:'parallelTiles',upper:'parallelTiles',soffit:'parallelCeiling',lid:'parallelCeiling',beam:'parallelPaint',edge:'parallelPaint',cap:'steel',column:'parallelTiles',foot:'steel',shape:'square',rail:'steel',bars:'glass',fill:'glass',pane:'washiLit',frame:'steel',dado:'parallelBlue',wall:'parallelPaint',lane:'parallelCarpet',hem:'steel',tread:'steel',runner:null,roof:'glass',skin:'steel',timber:'steel',sky:'parallelWindow',lamp:'tube',moon:'#b4c9d8'},
  mountain:{...SHRINE,floor:'concrete',upper:'planks',soffit:'roofMetal',lid:'roofMetal',beam:'steel',edge:'rust',cap:'steel',column:'wood',foot:'concrete',shape:'prop',rail:'steel',bars:'rust',fill:'cross',pane:'washiLit',frame:'steel',dado:'roofMetal',wall:'concreteWall',lane:'planks',hem:'steel',tread:'planks',runner:null,skin:'roofMetal',timber:'steel',lamp:'cage',moon:'#a7bdd0'},
  ultrareal:{...SHRINE,floor:'parallelTiles',upper:'parallelCarpet',soffit:'parallelCeiling',lid:'parallelCeiling',beam:'hotelOak',edge:'hotelOak',cap:'hotelBrass',column:'hotelOak',foot:'hotelBrass',shape:'square',rail:'hotelBrass',bars:'hotelBrass',fill:'balusters',pane:'washiLit',frame:'hotelOak',dado:'hotelOak',wall:'parallelPaint',lane:'parallelVelvet',hem:'hotelBrass',tread:'hotelOak',runner:'parallelVelvet',roof:'glass',skin:'hotelOak',timber:'hotelBrass',sky:'parallelWindow',lamp:'brass',moon:'#b3bfd2'},
};
export const lookOf=(kit:Kit)=>LOOKS[kit.stage];
/** Cells of the ground floor under one of the two flights: nobody stands there, and nobody sees their floor. */
export const underFlight=(x:number,z:number)=>STAIRS.some(s=>x*4>s.minX&&x*4<s.maxX&&z*4>s.minZ&&z*4<s.maxZ);
export const overHole=(x:number,z:number)=>x*4>VOID.minX&&x*4<VOID.maxX&&z*4>VOID.minZ&&z*4<VOID.maxZ;

/** A lamp of the hall with its body, hung from `top` or standing (`top` 0) on something. The light belongs to the storey it hangs in. */
export function hallLamp(kit:Kit,b:Bench,L:Look,x:number,y:number,z:number,top:number,power:number,color?:string){
  const floor=y>U?U:0,held=kit.floor;kit.floor=floor;
  if(top>y+.4)b.box(x,(y+.3+top)/2,z,.022,top-y-.3,.022,L.cap,SIDES);
  if(L.lamp==='paper'){kit.lantern(x,y,z,false,power);kit.floor=held;return;}
  if(L.lamp==='tube'){b.box(x,y+.06,z,1.5,.09,.26,'steel',ALL);b.box(x,y-.01,z,1.36,.06,.16,'coolLight',ALL&~PY);if(top>y+.4)for(const s of [-.6,.6])b.box(x+s,(y+.1+top)/2,z,.014,top-y-.1,.014,'steel',SIDES);}
  else if(L.lamp==='cage'){b.lathe([[.30,.02],[.12,.17],[.05,.24]],y,'rust',kit.mobile?6:10,x,z);b.lathe([[.02,-.17],[.10,-.12],[.10,.03]],y,'light',8,x,z);}
  else if(L.lamp==='bulb'){b.lathe([[.02,-.20],[.15,-.12],[.19,0],[.13,.12]],y,'circusGlow',kit.mobile?7:12,x,z);b.lathe([[.21,.10],[.12,.17],[.03,.28]],y,'circusBrass',8,x,z);}
  else{const gothic=kit.gothic;b.lathe([[.17,-.18],[.13,-.13],[.13,-.13]],y,L.cap,8,x,z);b.lathe([[.13,-.13],[.17,.12]],y,gothic?'light':'hotelBulb',10,x,z);b.lathe([[.20,.12],[.05,.24]],y,L.cap,10,x,z);}
  kit.fixture(x,y-.12,z,color,floor,.12,power);kit.floor=held;
}

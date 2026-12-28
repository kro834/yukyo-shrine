import {noise,smooth,type Layer,type Stuff} from './sculpt.ts';

/** The few surfaces all seventeen beings share. Everyone is an object made for a person who never came, so nothing here is
 * new, nothing is a clean colour, and nothing between skin and shell white exists at all. */
const of=(color:string,rough:number,more:Partial<Stuff>={}):Stuff=>({color,rough,mottle:.4,...more});
/** Cloth: mourning hemp, persimmon-tanned, old tea hemp, stagehand cotton, indigo, faded lacquer red. */
export const SUMI=of('#29221d',.88,{weave:1}),SHIBU=of('#2a1a12',.86,{weave:1}),CHA=of('#332c26',.92,{weave:1}),KURO=of('#221e1e',.94,{weave:1}),AI=of('#1b2a38',.90,{weave:1}),BENI=of('#4a1712',.78,{weave:.7});
/** Wood: black lacquer and what shows where it is worn, old dark timber, weathered cedar. */
export const URUSHI=of('#241a14',.34,{grain:.7}),URUSHI_WORN=of('#4a2417',.7,{grain:.7}),KOBOKU=of('#3a3029',.82,{grain:.8}),SHIRAKI=of('#6e655a',.90,{grain:.9});
/** Bodies: dead skin, the same in shadow and underfoot, nails, hair. */
export const HADA=of('#6e655a',.55,{mottle:.35}),HADA_K=of('#57504a',.60),TSUME=of('#1a1512',.30,{mottle:0}),KAMI_NO_KE=of('#1a1512',.38,{wet:.3,grain:.45,mottle:.2});
/** Whites. One patch per being, and it shows only from where that being can see: shell white on wood, cotton, silk one step down, ash and burnt gesso. */
export const GOFUN=of('#d2c8b4',.50,{grain:.55}),MOMEN=of('#d2c8b4',.94,{weave:.6}),KINU=of('#a89e8a',.72,{weave:.5}),HAI=of('#cfc8ba',.96,{grain:.6});
/** Dirt: soot, wet mud, dried mud. */
export const SUSU=of('#1d1917',.96),DORO_WET=of('#241c15',.24,{wet:.7}),DORO_DRY=of('#4a4136',.96);
/** Bronze and its verdigris, the concrete of the stage itself, dirty straw. */
export const DOU=of('#2f342e',.62,{metal:.35}),ROKUSHO=of('#4c5a50',.92),ROKUSHO_EDGE=of('#5f7566',.92),KONKURI=of('#5c5a55',.92),WARA=of('#4c3f27',.95,{grain:.45});
/** A hole returns no light whatever the lamp does. Only a being that hears far owns one. */
export const HOLE:Stuff={color:'#000000',rough:1,cavity:0};

const edge=(x:number,z:number,seed:number)=>.7+.6*noise(x*9+seed,z*9,seed*3.1);
/** What dragging along these floors does to a hem: soaked up to about `top`, a dried tide line above it. */
export const hem=(cloth:Stuff,o:{top?:number;rough?:number;wet?:number;tide?:number;seed?:number}={}):readonly Layer[]=>{
 const top=o.top??.30,seed=o.seed??1;
 return [[{...cloth,rough:o.rough??.30,wet:o.wet??.6},p=>1-smooth(top*.25,top*edge(p.x,p.z,seed),p.y)],
  [DORO_DRY,p=>{const at=top*edge(p.x,p.z,seed);return (o.tide??.55)*smooth(at-.012,at,p.y)*(1-smooth(at+.004,at+.022,p.y));}]];
};
/** Dust that has settled on a shoulder or lid: `up` is where the surface faces the ceiling, 0…1. */
export const dust=(up:Layer[1],amount=.5):Layer=>[DORO_DRY,(p,u,v)=>amount*up(p,u,v)*smooth(.25,.7,noise(p.x*23,p.y*9,p.z*23))];

import type {StageId} from './stage-profile.ts';

export type Rgb=[number,number,number];
/** How a place is lit, what its air is made of and how the picture is developed: the only colour table of the game.
 * Lamps carry the picture; the rest decides what the dark between them looks like. Lamp and sky colours are light, not
 * paint; `accent` is the one paint a stage is remembered by. */
export type StageLook={
 /** Colour of the ordinary lamp and its strength in units of 7 cd. */lamp:string;lamps:number;
 /** Light from above and from below that reaches every surface, and its strength. */above:string;below:string;ambient:number;
 /** Strength of the soft room reflection on polished things. */reflection:number;
 /** What a dark-adapted eye still makes out within a few steps. */eye:number;
 fog:string;density:number;
 /** Lamplight caught by the air, how quickly distance swallows it, and how strongly the flashlight shows in it. */haze:number;extinction:number;beam:number;
 /** Development of the picture: the tints act between the film curve and its outset, where nothing can clip. */
 exposure:number;contrast:number;satLo:number;satHi:number;shadow:Rgb;high:Rgb;vignette:number;bloom:number;grain:number;
 /** Reach of the contact shade in metres. */contact:number;
 accent:string};
type Own=Omit<StageLook,'reflection'|'eye'|'haze'|'extinction'|'beam'|'bloom'|'grain'|'contact'>&Partial<StageLook>;
/** What all nine places share. Haze multiplies lamp strength and `beam`: with stronger lamps it has to be thin, or the
 * air alone paints the whole picture in the colour of the lamps. */
const HOUSE={reflection:.012,eye:1.6,haze:.00025,extinction:.045,beam:1.4,bloom:.13,grain:.022,contact:.60};
const LOOKS:Record<StageId,Own>={
 shrine:{lamp:'#FFC286',lamps:1.9,above:'#3A6EA6',below:'#1E1610',ambient:3.2,fog:'#0D121C',density:.0205,exposure:.94,contrast:1.24,satLo:.86,satHi:1.06,shadow:[-.012,.004,.022],high:[.012,.002,-.01],vignette:.34,accent:'#B3331F'},
 abyss:{lamp:'#E8C08E',lamps:2.6,above:'#3E7488',below:'#0A1E26',ambient:7,fog:'#061820',density:.034,exposure:1.08,contrast:1.18,satLo:.88,satHi:.95,shadow:[-.012,.007,.016],high:[.008,0,-.006],vignette:.36,accent:'#2E6F73'},
 outer:{lamp:'#FFBE80',lamps:2.2,above:'#6E8CC4',below:'#1A2030',ambient:2,fog:'#14243A',density:.012,exposure:1.04,contrast:1.16,satLo:.9,satHi:1.04,shadow:[-.01,.002,.022],high:[.014,.002,-.01],vignette:.3,accent:'#C9472B'},
 orchestra:{lamp:'#FFC98E',lamps:2.2,above:'#5F6A8E',below:'#1C1620',ambient:5.5,fog:'#0C0E18',density:.028,exposure:1.08,contrast:1.14,satLo:.74,satHi:1,shadow:[-.001,-.003,.014],high:[.012,0,-.008],vignette:.34,accent:'#6E1420'},
 circus:{lamp:'#FFC670',lamps:1.8,above:'#5A62A4',below:'#241428',ambient:5.5,fog:'#130F1E',density:.022,exposure:1,contrast:1.18,satLo:.9,satHi:1.14,shadow:[-.008,.007,.008],high:[.014,.002,-.01],vignette:.34,accent:'#2F7F7A'},
 error:{lamp:'#F2DCC4',lamps:2.2,above:'#6E6C7A',below:'#26080C',ambient:4.6,fog:'#110C0F',density:.028,exposure:.94,contrast:1.28,satLo:.55,satHi:.8,shadow:[-.002,.003,.003],high:[.012,-.004,-.006],vignette:.42,accent:'#C4161C'},
 // Under its motorways hangs no lamp, and asphalt gives nothing back: with the share of the other places those halls were a black screen.
 parallel:{lamp:'#E4F0C4',lamps:1.5,above:'#6C7090',below:'#262230',ambient:3.3,eye:2.7,fog:'#1A1B28',density:.01,exposure:.86,contrast:1.18,satLo:.78,satHi:.92,shadow:[-.006,.007,.004],high:[.002,.004,-.003],vignette:.28,accent:'#E0663A'},
 mountain:{lamp:'#FFDCA6',lamps:2.8,above:'#7C90B0',below:'#26241F',ambient:3,fog:'#1E2A34',density:.03,exposure:.92,contrast:1.16,satLo:.7,satHi:.95,shadow:[-.008,.002,.018],high:[.01,.002,-.006],vignette:.28,accent:'#8F4A28'},
 ultrareal:{lamp:'#FFD4A2',lamps:1.05,above:'#567098',below:'#1E1A24',ambient:2.8,fog:'#12161C',density:.012,exposure:1,contrast:1.2,satLo:.9,satHi:1,shadow:[-.004,.001,.008],high:[.006,.001,-.004],vignette:.34,accent:'#3FA36B'},
};
export function stageLook(stage:StageId):StageLook{const own=LOOKS[stage]??LOOKS.shrine;return {...HOUSE,...own,shadow:[...own.shadow],high:[...own.high]};}

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
/** '#rrggbb' as linear light, and back. Mixing lamps by their screen codes would darken every blend. */
export const linear=(hex:string):Rgb=>[1,3,5].map(i=>{const c=parseInt(hex.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}) as Rgb;
export const hex=(c:Rgb)=>'#'+c.map(v=>{const x=clamp(v);return Math.round(255*(x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055)).toString(16).padStart(2,'0');}).join('').toUpperCase();
export const blend=(a:string,b:string,share:number)=>{const x=linear(a),y=linear(b);return hex(x.map((v,i)=>v+(y[i]-v)*share) as Rgb);};

/** What burns in each kind of quarter. In the shrine itself they are the quarters' own lamps; elsewhere the place has its
 * own light and the quarter only colours it. */
const AREA_LAMPS:Record<string,string>={factory:'#FFBC58',bath:'#BFE6DA',cistern:'#8FD0CF',shop:'#FFC48C',cave:'#FFBE7E',yokocho:'#FFB070'};
export function areaLamp(stage:StageId,kind:string):string{
 const base=stageLook(stage).lamp,own=Object.hasOwn(AREA_LAMPS,kind)?AREA_LAMPS[kind]:null;
 return !own?base:stage==='shrine'?own:blend(base,own,.6);
}

/** Lamps, their strength and the light of the dark, relative to dusk. */
export type NightLook={lamp:string;gain:number;fill:number};
const COLD='#BFD2FF';
export function nightLook(base:StageLook,phase:0|1|2,finale:boolean):NightLook{
 if(finale)return {lamp:blend(blend(base.lamp,COLD,.30),base.accent,.30),gain:.94,fill:1};
 if(phase===2)return {lamp:blend(base.lamp,COLD,.55),gain:.89,fill:.97};
 if(phase===1){const [r,g,b]=linear(base.lamp);return {lamp:hex([r,g*.90,b*.80]),gain:.93,fill:.97};}
 return {lamp:base.lamp,gain:1,fill:1};
}

import type {Rank} from './records.ts';
import type {StageId} from './stage-profile.ts';
/** One character per place, on tiles and crests. */
export const CREST:Readonly<Record<StageId,string>>={shrine:'殿',outer:'縁',abyss:'淵',circus:'幕',orchestra:'楽',mountain:'霧',parallel:'隙',ultrareal:'宿',error:'面'};
/** Told by sign and by form, never by colour or by the letter alone. */
export const RANK:Readonly<Record<Rank,{sign:string;solid?:boolean;round?:boolean}>>={S:{sign:'極',solid:true,round:true},A:{sign:'優',solid:true},B:{sign:'良'},C:{sign:'可'},D:{sign:'還'}};
/** A long name breaks between its words and nowhere else; the style asks for keep-all. */
export const soft=(name:string)=>name.replace(/^(パラレル|ウルトラ|夜廻り|オーケストラ・)/,'$1\u200b');
/** What the seal under a note says: 「宮司・朽木」 signs with the name, a nameless 係 with the office. */
export const signature=(author:string)=>{if(author==='ひより')return '日和';const [office,name]=author.split('・');return name?[...name].slice(0,2).join(''):office.length<=2?office:[...office].at(-1)!;};
/** Which of the three scrolls somebody wrote on: 0 the priests, 1 日和, 2 the field survey. The same rule as for the scrolls that hang in the night. */
export const cover=(author:string):0|1|2=>author==='ひより'?1:author.startsWith('調査員')?2:0;
/** Lanterns that burn after `share` of the work: each stands for a ninth that is done, so the ninth one waits for the end. */
export const lanternsLit=(share:number)=>Number.isFinite(share)?Math.max(0,Math.min(9,Math.floor(share*9+1e-6))):0;

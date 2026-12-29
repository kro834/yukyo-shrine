export type FocusKind='mechanism'|'altar'|'gold'|'lantern'|'door'|'behind';
export type Focus={kind:FocusKind;id:string;verb:string;detail:string;progress:number};
/** `mechanism` is the sentence of the lift, cart or device in reach, '' when none can be worked; a leading 〇 of the old copy is dropped. */
export type FocusInput={mechanism:string;altar:boolean;/** nothing to offer yet: whoever sees the altar for the first time learns what it is for */empty?:boolean;gold:boolean;lantern:{id:string;again:boolean;progress:number}|null;front:{id:string;open:boolean}|null;behind:string|null;sprinting:boolean};
/** Four characters at most stand on the thumb button; the full sentence goes into the caption above it. */
const VERBS:readonly (readonly [RegExp,string])[]=[[/(\dF)へ$/,'$1へ'],[/乗(車|る)$/,'乗る'],[/呼ぶ$/,'呼ぶ'],[/回す$/,'回す'],[/戻す$/,'戻す'],[/点ける$/,'点ける'],[/撞く$/,'撞く'],[/降りる$/,'降りる'],[/つたう$/,'つたう'],[/引く$/,'引く'],[/外す$/,'外す'],[/消す$/,'消す'],[/閉(じ|め)る$/,'閉める'],[/(開く|開ける)$/,'開ける']];
function mechanismVerb(sentence:string){for(const [end,verb] of VERBS){const m=end.exec(sentence);if(m)return verb.replace('$1',m[1]);}return '使う';}
const at=(kind:FocusKind,id:string,verb:string,detail='',progress=0):Focus=>({kind,id,verb,detail,progress});
/** One key, one meaning at a time. The list is the order in which a press is spent. */
export function pickFocus(i:FocusInput):Focus|null{
 const sentence=i.mechanism.replace(/^〇\s*/,'').trim();
 if(sentence)return at('mechanism','mechanism',mechanismVerb(sentence),sentence);
 if(i.altar)return at('altar','altar','捧げる',i.empty?'集めた勾玉を、ここへ':'');
 if(i.gold)return at('gold','gold','金を取る','取れば、最後の夜が始まる');
 if(i.lantern)return at('lantern',i.lantern.id,i.lantern.again?'移し直す':'火を移す','',Number.isFinite(i.lantern.progress)?Math.max(0,Math.min(1,i.lantern.progress)):0);
 // A runner never shuts a door in their own face: ahead or behind, the press means "shut it once I am through".
 if(i.front)return i.front.open&&i.sprinting?at('behind',i.front.id,'閉める'):at('door',i.front.id,i.front.open?'閉める':'開ける');
 return i.behind?at('behind',i.behind,'閉める'):null;
}

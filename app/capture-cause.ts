import type {NoiseCause} from './attention.ts';
export type CaptureCause='light'|'steps'|'near'|'bell'|'door'|'fire'|'hatred'|'wrath';
/** Seconds from hearing a noise for which it still explains a capture: the walk there and the look around. A lantern
 * is answered from as far as 174 m at 3.3 m/s, so its walk alone is often longer than any other noise is remembered. */
export const HEARD_FOR=25;
const HEARD_FAR:Partial<Record<NoiseCause,number>>={door:30,fire:65};
/** What first gave the visitor away. Read it before the enemies are reset. The bell's hunters and a single loud
 * event come first, because they are why the mask was there at all; steps come after a burning torch, since a
 * lit runner is both seen and heard and must learn about the light first. */
export function captureCause(e:{kind:string;hunting?:number;alertSource?:'dark'|'lit';heard?:NoiseCause|null;heardAt?:number},clock:number,torch:boolean,/** near where the bell found the visitor; whoever got away from there has learnt that lesson */stayed=true):CaptureCause{
 if(e.kind==='hatred'||e.kind==='wrath')return e.kind;
 if((e.hunting??0)>0&&stayed)return 'bell';
 const age=clock-(e.heardAt??NaN),heard=e.heard&&age>=0&&age<=(HEARD_FAR[e.heard]??HEARD_FOR)?e.heard:null;
 // A thrown 鈴 is the visitor's own lure; the lesson of the shrine's bell would be wrong for it.
 if(heard==='door'||heard==='fire')return heard;
 if(torch&&e.alertSource!=='dark')return 'light';
 if(heard==='steps')return 'steps';
 return e.alertSource==='lit'?'light':'near';
}
export const LESSON_TEXT:Readonly<Record<CaptureCause,string>>={
 light:'灯りを見られた。消して歩け',steps:'足音を聞かれた。歩けば届かない',near:'そばで動いた。止まれば忘れる',bell:'鐘の場所にいた。余韻で離れろ',
 door:'襖の音が響いた。歩けば静かだ',fire:'辻の火が影を呼んだ。長居するな',hatred:'憎悪は止まらない。輪へ走れ',wrath:'憤怒は突進の後、足が止まる',
};

import type {WorldCue} from './world-cues.ts';
import {LESSON_TEXT,type CaptureCause} from './capture-cause.ts';
import {COLOUR_WORDS,COUNT_WORDS,OCTANTS} from './districts.ts';
import {BEAD_REQUIREMENTS} from './goal-rules.ts';
/** 告げ: one line at a time at the top of the screen, and nobody else shows text there.
 * Ranks: 0 won, 1 the night speaks, 2 a rule, 3 your life. */
export type NoticeRank=0|1|2|3;
/** `after`: the key of a line that must have had its say first, whatever the ranks. */
export type Notice={key:string;rank:NoticeRank;text:string;after?:string};
type Waiting=Notice&{born:number;order:number};
/** Seconds a line of each rank may wait before it is stale. */
export const NOTICE_TTL=[3,8,12,20] as const,NOTICE_CAPACITY=4;
const length=(s:string)=>[...s].filter(c=>c!=='｜').length,clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export const readSeconds=(text:string)=>clamp(1.2+length(text)/7,2,5);
/** Before this a line of a lower rank cannot have been read at all, so only rank 3 may cut it. */
export const floorSeconds=(text:string)=>Math.max(1.2,.6+length(text)/10);
/** A line with nothing behind it lingers this long after it has been read. */
const LINGER=1;
export class NoticeQueue{
 private shown:Notice|null=null;private age=0;private waiting:Waiting[]=[];private clock=0;private order=0;private readonly slower:()=>number;
 constructor(slower:()=>number=()=>1){this.slower=slower;}
 private pace(){const s=this.slower();return Number.isFinite(s)?Math.max(1,s):1;}
 /** `danger`: a chase or the last night; what was merely won is not worth a glance then. */
 push(n:Notice,danger=false):void{
  if(danger&&n.rank===0)return;
  if(this.shown?.key===n.key){this.shown=n;this.age=0;return;}
  this.waiting=this.waiting.filter(w=>w.key!==n.key);
  this.waiting.push({...n,born:this.clock,order:this.order++});
  if(this.waiting.length>NOTICE_CAPACITY){const drop=this.waiting.reduce((a,b)=>b.rank<a.rank||b.rank===a.rank&&b.order<a.order?b:a);this.waiting.splice(this.waiting.indexOf(drop),1);}
 }
 /** A chase has begun: a rule that would have prevented it is no use now. */
 forget(key:string){this.waiting=this.waiting.filter(w=>w.key!==key);if(this.shown?.key===key)this.shown=null;}
 /** Danger is being told, or about to be. */
 get urgent(){return this.shown?.rank===3||this.waiting.some(w=>w.rank===3);}
 /** The same object for as long as the same line stands. */
 step(dt:number):Notice|null{
  const time=dt>0&&Number.isFinite(dt)?dt:0,pace=this.pace();this.clock+=time;this.age+=time;
  this.waiting=this.waiting.filter(w=>this.clock-w.born<=NOTICE_TTL[w.rank]*pace);
  const s=this.shown,read=s?readSeconds(s.text)*pace:0,floor=s?floorSeconds(s.text)*pace:0;
  const free=(w:Waiting)=>!w.after||!(s?.key===w.after&&this.age<read)&&!this.waiting.some(o=>o.key===w.after);
  let next:Waiting|null=null;for(const w of this.waiting)if(free(w)&&(!next||w.rank>next.rank||w.rank===next.rank&&w.order<next.order))next=w;
  if(next&&(!s||this.age>=read||next.rank>s.rank&&(next.rank===3||this.age>=floor))){
   // A rule that was cut before anybody could read it comes back; news of a gain does not.
   if(s&&s.rank>=1&&this.age<floor)this.waiting.push({...s,born:this.clock,order:-1});
   this.waiting.splice(this.waiting.indexOf(next),1);
   const {born:_born,order:_order,...line}=next;this.shown=line;this.age=0;
  }else if(s&&!next&&this.age>=read+LINGER)this.shown=null;
  return this.shown;
 }
 reset():void{this.shown=null;this.waiting=[];this.age=0;}
}
/** What the cues themselves do not say. Counts include the batch: `finales` 1 = this is the first one, `tolls` 1 = midnight.
 * `left`: beads still missing per colour. `bellMoved`: seconds the next warning moved away. `first`: never happened before, `fire` in
 * any run, `gold` in this one. */
export type NoticeContext={finales:number;first:{fire:boolean;gold:boolean};tolls:number;reward:'bell'|'ward'|null;left:{blue:number;red:number};unlocked:boolean;bellMoved:number;bellTaught:boolean;pactName:string|null;gallery:boolean};
const FOE={hatred:'憎悪',wrath:'憤怒'} as const,BREATHS=['','一の息','二の息'] as const;
const count=(n:number)=>COUNT_WORDS[Math.max(1,Math.min(COUNT_WORDS.length,Math.round(n)))-1];
type LanternCue=Extract<WorldCue,{kind:'lantern'}>;
/** The whole answer of a lantern in one line: how many, and where the flames lean when there is nothing here. */
export function lanternLine(c:LanternCue):string{
 const at=c.kana+'の辻。',word=COLOUR_WORDS[c.colour];
 if(c.count>0)return c.colour==='gold'?at+'金がこの辻に眠る':at+word+'が'+count(c.count)+'つ、'+(c.colour==='blue'?'｜襖の奥に':'この辻に');
 if(c.lean!==null)return at+word+'はない。｜炎は'+OCTANTS[((c.lean%8)+8)%8]+'へ';
 return at+(c.upstairs?'残る'+word+'は上の層に':word+'はもう尽きた');
}
/** The colour that is nearest to done among those already begun: an offering speaks of the road the player is on. */
function offeredLine(c:NoticeContext):string{
 const begun=(['red','blue'] as const).filter(k=>c.left[k]>0&&c.left[k]<BEAD_REQUIREMENTS[k]).sort((a,b)=>c.left[a]-c.left[b])[0];
 const left=begun?COLOUR_WORDS[begun]+'はあと'+count(c.left[begun])+'つ':'';
 return c.bellMoved>=5?(left||'捧げた')+'。鐘が遠のいた':'捧げた'+(left&&'。'+left);
}
const TOLLS=['夜半。眠る影が歩き出す','丑三つ時。青い辻も危ない','鐘が鳴った。影が集まる'] as const;
/** Every line of one step, read together: a waking finale swallows the bead that woke it and its own three tolls. */
export function noticesFor(batch:readonly WorldCue[],c:NoticeContext):Notice[]{
 if(c.gallery)return [];
 const out:Notice[]=[],say=(key:string,rank:NoticeRank,text:string,after?:string)=>{out.push(after?{key,rank,text,after}:{key,rank,text});};
 const finale=batch.find((b):b is Extract<WorldCue,{kind:'finale'}>=>b.kind==='finale'),rite=batch.some(b=>b.kind==='rite'&&b.beat==='start');
 if(finale)say('finale',3,FOE[finale.foe]+(c.finales>1?'が戻った。':'が目を覚ます。')+'｜祭壇へ走れ');
 for(const b of batch)switch(b.kind){
  case 'rite':if(b.beat==='start')say('rite',3,'輪の中で、｜三つ息を耐えろ');else if(b.beat==='complete')say('gate',3,'封門が開いた。くぐれ');break;
  case 'breath':say('rite',3,BREATHS[b.count]+(b.knelt?'。影が膝をついた':b.count===2?'。あと一つ':''));break;
  case 'offer':
   // Unlocked without a rite to stand through: the gate itself is the news.
   if(b.unlocked){if(!b.surplus&&!b.rite&&!rite)say('gate',3,'封門が開いた。くぐれ');}
   else say('offer',2,offeredLine(c));
   break;
  case 'bell':
   if(finale)break;
   if(b.beat==='warning'){if(!c.bellTaught)say('bell',2,'鐘の余韻。離れろ');}
   else if(b.beat==='toll')say('bell',1,TOLLS[Math.max(1,Math.min(3,Math.round(c.tolls)||3))-1]);
   else if(b.beat==='end'&&b.survived)say('bell',0,'鐘を凌いだ'+(c.reward==='bell'?'。鈴を授かった':c.reward==='ward'?'。御札を授かった':''));
   break;
  case 'lantern':say('lantern',1,lanternLine(b));if(c.first.fire)say('fire',2,'火は影も呼ぶ。｜長居はするな','lantern');break;
  case 'homeward':say('home',1,'灯した火が、｜帰り道を指す');break;
  case 'pact':
   if(b.act==='possible')say('summon',1,'祭壇に捧げれば、｜契りを結べる');
   else if(b.act==='bound')say('pact',2,'契りを結んだ。'+(c.pactName??''));
   else if(b.act==='declined')say('pact',2,'線香が立て直された');
   else if(b.act==='spent')say('pact',2,'形代が、代わりに裂けた');
   break;
  case 'say':say('say:'+b.line,1,b.line);break;
  case 'escape':if(!finale)say('escape',0,'振り切った');break;
 }
 return out;
}
/** Told as a line of its own after the overlay has gone, so that the one sentence worth remembering is alone. */
export const lessonNotice=(cause:CaptureCause):Notice=>({key:'lesson',rank:2,text:LESSON_TEXT[cause]});
/** In a nightmare only the dark shows the way home. */
export const DARK_HOME:Notice={key:'torii',rank:1,text:'灯りを消せば、鳥居が見える'};
/** What a capture took, for the overlay. */
export function caughtLines(r:{dropped:boolean|number;scattered:boolean|number;items:boolean}):string[]{
 return [r.dropped?'勾玉は、捕まった場所に落ちている':r.items?'道具は失われた':'失ったものはない',...r.scattered?['前に落とした分は、元の部屋へ戻った']:[]];
}
/** 手元: the short answer to a press that could not do anything. */
export type ReplyId='noMirror'|'mirrorOn'|'noBell'|'noWard'|'noItem'|'ramp'|'near'|'wardsFull'|'blocked'|'missed'|'noBead'|'hold'|'gateOpen'|'goldHand'|'burstGone'|'noFullscreen';
export const REPLY:Readonly<Record<ReplyId,string>>={
 noMirror:'鏡がない',mirrorOn:'鏡はまだ映っている',noBell:'鈴がない',noWard:'御札がない',noItem:'道具がない',ramp:'ここには置けない',near:'御札が近すぎる',wardsFull:'御札はもう張れない',blocked:'今は使えない',
 missed:'遠い。引きつけてから放て',noBead:'捧げる勾玉がない',hold:'輪の中で耐えろ',gateOpen:'封門は開いている',goldHand:'金は、手を伸ばして取れ',burstGone:'閃光は、もう差し出した',noFullscreen:'全画面にできない',
};
export const REPLY_SECONDS=1.6;
/** Replies that come from the world and not from a refused press. */
export function replyFor(batch:readonly WorldCue[],c:NoticeContext):ReplyId|null{
 if(c.gallery)return null;
 if(batch.some(b=>b.kind==='burst'&&b.hits===0))return 'missed';
 return c.first.gold&&batch.some(b=>b.kind==='gold-touch')?'goldHand':null;
}

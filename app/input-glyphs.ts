import type {ActionId,Bindings,Token} from './bindings.ts';
import type {Device} from './input-device.ts';
export type PadFamily='playstation'|'letters'|'place';
/** `place` 0–3 = below, right, left, above: the standard index of the four face buttons. */
export type Glyph={label:string;shape:'key'|'wide'|'mouse'|'round'|'place'|'word';place?:0|1|2|3;aria:string};
/** An unknown pad is not guessed at: a cross of four with one filled is true on every one of them. */
export function padFamily(id:string|undefined,choice:'auto'|PadFamily):PadFamily{
 if(choice!=='auto')return choice;
 return /054c|sony|dualsense|dualshock|playstation/i.test(id??'')?'playstation':/045e|xbox|xinput/i.test(id??'')?'letters':'place';
}
const PLACES=['下のボタン','右のボタン','左のボタン','上のボタン'];
const FACES={playstation:[['×','バツ'],['○','マル'],['□','シカク'],['△','サンカク']],letters:[['A','A'],['B','B'],['X','X'],['Y','Y']]} as const;
const BODY:Readonly<Record<PadFamily,readonly string[]>>={
 playstation:['L1','R1','L2','R2','Create','Options','L3','R3'],
 letters:['LB','RB','LT','RT','View','Menu','LS','RS'],
 place:['L1','R1','L2','R2','Select','Start','L3','R3'],
};
const CROSS=[['↑','十字キーの上'],['↓','十字キーの下'],['←','十字キーの左'],['→','十字キーの右']] as const;
/** Codes name places; the labels are those printed on a Japanese keyboard. */
const KEYS:Readonly<Record<string,string>>={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ControlLeft:'Ctrl',ControlRight:'右Ctrl',AltLeft:'Alt',AltRight:'右Alt',MetaLeft:'OS',MetaRight:'右OS',ShiftLeft:'Shift',ShiftRight:'右Shift',Space:'Space',Tab:'Tab',Enter:'Enter',Escape:'Esc',Backspace:'BS',Delete:'Del',Insert:'Ins',PageUp:'PgUp',PageDown:'PgDn',Minus:'-',Equal:'^',IntlYen:'¥',BracketLeft:'@',BracketRight:'[',Semicolon:';',Quote:':',Backslash:']',Backquote:'半角',Comma:',',Period:'.',Slash:'/',IntlRo:'ろ',Convert:'変換',NonConvert:'無変換',KanaMode:'かな'};
const MICE=['左クリック','中クリック','右クリック'];
export function tokenGlyph(t:Token,f:PadFamily):Glyph{
 if(t.startsWith('Pad')){
  const i=Number(t.slice(3));
  if(i<4){
   const place=i as 0|1|2|3;
   if(f==='place')return {label:'',shape:'place',place,aria:PLACES[i]};
   const [label,name]=FACES[f][i];return {label,shape:'round',place,aria:name+'ボタン'};
  }
  if(i>=12&&i<16){const [label,aria]=CROSS[i-12];return {label,shape:'key',aria};}
  if(i===17)return {label:'タッチパッド',shape:'word',aria:'タッチパッドを押す'};
  const label=i===16?'PS':BODY[f][i-4];
  return {label,shape:i===8||i===9?'word':'wide',aria:label+'ボタン'};
 }
 if(t.startsWith('Mouse')){const label=MICE[Number(t.slice(5))]??t;return {label,shape:'mouse',aria:label};}
 const label=KEYS[t]??t.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'テンキー');
 return {label,shape:label.length>1?'wide':'key',aria:label+'キー'};
}
const word=(label:string,aria=label):Glyph=>({label,shape:'word',aria});
/** The words that stand on the touch layer, so that a hint names what the thumb can see: the stick lies under the left one or, turned round, under the right one. */
const touchWords=(side:'左'|'右'):Readonly<Record<ActionId|'move'|'look'|'confirm'|'cancel',Glyph>>=>{
 const ring=word(side+'の輪',side+'の輪を倒す'),past=word('輪の外へ',side+'の輪の外へ押し出す');
 return {forward:ring,back:ring,left:ring,right:ring,move:ring,sprint:past,sprintLock:past,look:word('画面をなぞる'),
  crouch:word('屈む'),use:word('使う'),light:word('灯り'),burst:word('閃光'),timeStop:word('時止め'),mirror:word('鏡','道具の中の鏡'),item:word('道具'),bell:word('鈴','道具の中の鈴'),ward:word('御札','道具の中の御札'),
  turn:word('背後'),map:word('上の帯','画面上の帯に触れる'),menu:word('中断','中断のしるし'),confirm:word('触れる'),cancel:word('戻る')};
};
const TOUCH=touchWords('左'),TOUCH_TURNED=touchWords('右');
const UNSET=word('未設定');
export function actionGlyph(a:ActionId|'move'|'look'|'confirm'|'cancel',d:Device,b:Bindings,f:PadFamily,turned=false):Glyph{
 if(d==='touch')return (turned?TOUCH_TURNED:TOUCH)[a];
 if(d==='pad'){
  if(a==='look')return word('Rスティック');
  if(a==='move'||a==='forward'||a==='back'||a==='left'||a==='right')return word('Lスティック');
  if(a==='confirm'||a==='cancel')return tokenGlyph((a==='confirm')===b.menuSwap?'Pad1':'Pad0',f);
  const tokens=b.pad[a]??[];
  // Only Sony pads have a surface to press; elsewhere the second way to the same action is the true one.
  const t=f!=='playstation'&&tokens[0]==='Pad17'&&tokens[1]?tokens[1]:tokens[0];
  return t?tokenGlyph(t,f):UNSET;
 }
 if(a==='look')return {label:'マウス',shape:'mouse',aria:'マウスを動かす'};
 if(a==='confirm')return tokenGlyph('Enter',f);
 // Esc works whatever is bound, and it is the key everybody tries first.
 if(a==='cancel'||a==='menu')return tokenGlyph('Escape',f);
 if(a==='move'){
  const parts=(['forward','left','back','right'] as const).map(x=>{const t=b.keys[x]?.[0];return t?tokenGlyph(t,f).label:'';}),label=parts.join(parts.every(p=>p.length===1)?'':' ');
  return {label,shape:'wide',aria:parts.join('、')+'キー'};
 }
 const t=b.keys[a]?.[0];return t?tokenGlyph(t,f):UNSET;
}

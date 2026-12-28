export type ActionId='forward'|'back'|'left'|'right'|'sprint'|'sprintLock'|'crouch'|'use'|'light'|'burst'|'timeStop'|'mirror'|'item'|'bell'|'ward'|'turn'|'map'|'menu';
export type Family='keys'|'pad';
/** 'KeyE' (e.code, so a kana input method changes nothing), 'Mouse0', 'Pad1' (index of the standard gamepad). */
export type Token=string;
export type Bindings={keys:Partial<Record<ActionId,readonly Token[]>>;pad:Partial<Record<ActionId,readonly Token[]>>;menuSwap:boolean};
export const BINDINGS_KEY='yukyo-bindings-v1';
/** In the order of the table in 操作; the order also settles who keeps a token that corrupt storage gave to two actions. */
export const ACTION_NAMES:Readonly<Record<ActionId,string>>={forward:'前へ',back:'後ろへ',left:'左へ',right:'右へ',sprint:'走る',sprintLock:'走り続ける',crouch:'屈む',use:'使う',light:'灯り',burst:'閃光',timeStop:'時止め',mirror:'鏡',item:'道具',bell:'鈴',ward:'御札',turn:'振り向く',map:'絵図',menu:'メニュー'};
export const ACTIONS=Object.keys(ACTION_NAMES) as readonly ActionId[];
export const DEFAULT_BINDINGS:Bindings={
 keys:{forward:['KeyW'],back:['KeyS'],left:['KeyA'],right:['KeyD'],sprint:['ShiftLeft','ShiftRight'],sprintLock:[],crouch:['KeyC'],use:['KeyE','Mouse0'],light:['KeyF'],burst:['KeyQ','Mouse2'],timeStop:['KeyT'],mirror:['KeyV'],item:['KeyR'],bell:['Digit1'],ward:['Digit2'],turn:['Space','Mouse1'],map:['Tab','KeyM'],menu:['KeyP']},
 pad:{sprint:['Pad4'],sprintLock:['Pad10'],crouch:['Pad3','Pad11'],use:['Pad1'],light:['Pad5'],burst:['Pad7'],timeStop:['Pad6'],mirror:['Pad2'],item:['Pad17','Pad12'],bell:['Pad14'],ward:['Pad15'],turn:['Pad0'],map:['Pad8','Pad13'],menu:['Pad9']},
 menuSwap:false,
};
/** Sticks move the pad's body, so directions are bound on the keyboard only. */
const DIRECTIONS=new Set<ActionId>(['forward','back','left','right']);
/** Without these a run cannot be played or left. */
const REQUIRED:Readonly<Record<Family,ReadonlySet<ActionId>>>={keys:new Set<ActionId>(['forward','back','left','right','use','menu']),pad:new Set<ActionId>(['use','menu'])};
/** Esc always opens the book and arrows always look; the rest belongs to the browser, the system or, for lock keys, never reports a release. */
const TAKEN=/^(Escape|F([1-9]|1\d|2[0-4])|(Control|Alt|Meta|OS)(Left|Right)?|AltGraph|Arrow(Up|Down|Left|Right)|Mouse[3-9]|Pad16|Fn|FnLock|CapsLock|NumLock|ScrollLock|ContextMenu|PrintScreen|Unidentified)$/;
const SHAPE:Readonly<Record<Family,RegExp>>={keys:/^(Mouse[0-2]|(?!Pad\d|Mouse)[A-Z][A-Za-z0-9]{0,23})$/,pad:/^Pad(\d|1[0-7])$/};
export const isReserved=(f:Family,t:Token)=>TAKEN.test(t)||!SHAPE[f].test(t);
export const bindable=(f:Family,a:ActionId)=>f==='keys'||!DIRECTIONS.has(a);
/** One token, one owner: taking a token hands its old owner the one it replaces. An empty token clears the slot. */
export function assign(b:Bindings,f:Family,a:ActionId,slot:0|1,t:Token):{bindings:Bindings;swapped:ActionId|null;refused:'reserved'|'required'|null}{
 const refuse=(refused:'reserved'|'required')=>({bindings:b,swapped:null,refused}),map=b[f],mine=map[a]??[],old=mine[slot]??'';
 if(t!==''&&isReserved(f,t)||!bindable(f,a))return refuse('reserved');
 if(t===old)return {bindings:b,swapped:null,refused:null};
 const put=(tokens:readonly Token[],at:number,next:Token)=>{const out=[tokens[0]??'',tokens[1]??''];out[at]=next;return out.filter(Boolean);};
 const twin=mine.indexOf(t);
 if(t!==''&&twin>=0)return {bindings:{...b,[f]:{...map,[a]:[...mine].reverse()}},swapped:null,refused:null};
 const next=put(mine,slot,t),owner=t===''?null:ACTIONS.find(o=>o!==a&&map[o]?.includes(t))??null;
 const theirs=owner?put(map[owner]!,map[owner]!.indexOf(t),old):null;
 if(!next.length&&REQUIRED[f].has(a)||owner&&!theirs!.length&&REQUIRED[f].has(owner))return refuse('required');
 return {bindings:{...b,[f]:{...map,[a]:next,...owner?{[owner]:theirs}:{}}},swapped:owner,refused:null};
}
function sanitizeFamily(raw:unknown,f:Family):Bindings[Family]{
 const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{},taken=new Set<Token>(),out:Partial<Record<ActionId,readonly Token[]>>={};
 const mine=ACTIONS.filter(a=>bindable(f,a)),claim=(tokens:readonly unknown[])=>{const free:Token[]=[];for(const t of tokens)if(typeof t==='string'&&free.length<2&&!isReserved(f,t)&&!taken.has(t)){taken.add(t);free.push(t);}return free;};
 for(const a of mine)if(Array.isArray(v[a]))out[a]=claim(v[a]);
 // Actions the stored table has never heard of get their defaults, unless the player already uses those for something else.
 for(const a of mine)if(!out[a])out[a]=claim(DEFAULT_BINDINGS[f][a]??[]);
 // Taking a default back can leave another indispensable action empty, so go round until none is; each one can only lose what is not its own.
 for(let a:ActionId|undefined;a=[...REQUIRED[f]].find(x=>!out[x]?.length);){
  const t=DEFAULT_BINDINGS[f][a]![0],owner=mine.find(o=>out[o]?.includes(t));
  if(owner)out[owner]=out[owner]!.filter(x=>x!==t);
  out[a]=[t];
 }
 return out;
}
/** Stored as JSON.stringify(bindings). Anything unreadable falls back to the defaults, action by action. */
export function sanitizeBindings(raw:unknown):Bindings{
 const v=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 return {keys:sanitizeFamily(v.keys,'keys'),pad:sanitizeFamily(v.pad,'pad'),menuSwap:v.menuSwap===true};
}

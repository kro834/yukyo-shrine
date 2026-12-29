import {useEffect,useRef,useState,type ReactElement} from 'react';
import {ACTIONS,ACTION_NAMES,assign,bindable,DEFAULT_BINDINGS,type ActionId,type Bindings,type Family,type Token} from './bindings';
import {KeyCap} from './glyph';
import {actionGlyph,padFamily,tokenGlyph,type Glyph,type PadFamily} from './input-glyphs';
import type {Device} from './input-device';
import type {MenuNav} from './menu-input';
import {Segments} from './settings-panel';
/** The sign of one key or button as it is printed on the thing in the player's hands. The four face buttons look as they do in the night: a pad without a name is told by the place alone. */
export function KeySign({glyph}:{glyph:Glyph}){
 if(glyph.shape==='place'||glyph.shape==='round')return <KeyCap glyph={glyph}/>;
 return <span className="key-sign" data-shape={glyph.shape} role="img" aria-label={glyph.aria}><b aria-hidden="true">{glyph.label}</b></span>;
}
/** Names the pad that is connected, so that the signs match it; an unknown one gets signs that are true on every pad. */
export function usePadFamily(choice:'auto'|PadFamily):PadFamily{
 const id=typeof navigator!=='undefined'&&navigator.getGamepads?[...navigator.getGamepads()].find(p=>p?.connected)?.id:undefined;
 return padFamily(id,choice);
}
/** What the hands can do, in the order in which a night needs it. */
const GUIDE:readonly (ActionId|'move'|'look')[]=['move','look','use','light','sprint','crouch','turn','burst','timeStop','item','mirror','map'];
/** A hand on glass finds no names on it: said in what the fingers do. */
const FINGERS=(turned:boolean)=>[[turned?'右の親指':'左の親指','歩く。輪の外まで押すと走る'],[turned?'左の余白':'右の余白','見回す。中ほどを軽く触れると使う'],['道具','押したまま滑らせて選ぶ'],['方位の帯','触れると絵図']] as const;
export function Controls({device,bindings,family,turned}:{device:Device;bindings:Bindings;family:PadFamily;/** The touch layer is laid out for the left hand. */turned:boolean}){
 if(device==='touch')return <dl className="controls controls-touch">{FINGERS(turned).map(([what,does])=><div key={what}><dt>{what}</dt><dd>{does}</dd></div>)}</dl>;
 return <dl className="controls">{GUIDE.map(a=>{return <div key={a}><dt><KeySign glyph={actionGlyph(a,device,bindings,family)}/></dt><dd>{a==='move'?'歩く':a==='look'?'見回す':ACTION_NAMES[a]}</dd></div>;})}</dl>;
}
type Slot={family:Family;action:ActionId;at:0|1};
const same=(a:Slot|null,b:Slot)=>a?.family===b.family&&a.action===b.action&&a.at===b.at;
const WAIT=8000;
/** Two slots per action and family. A slot waits for the next press; the press it already holds takes it out, so a pad can empty a slot without a second button. */
export function BindingsPanel({bindings,onBindings,devices,nav,family}:{bindings:Bindings;onBindings:(b:Bindings)=>void;devices:ReadonlySet<Device>;nav:MenuNav;family:PadFamily}):ReactElement|null{
 const [slot,setSlot]=useState<Slot|null>(null),[word,setWord]=useState(''),now=useRef({bindings,onBindings});useEffect(()=>{now.current={bindings,onBindings};});
 useEffect(()=>{
  if(!slot)return;
  const end=(say:string)=>{setSlot(null);setWord(say);};
  const take=(t:Token)=>{
   if(t==='Escape'||t.startsWith('Pad')!==(slot.family==='pad'))return end('');
   const {bindings:b,onBindings:put}=now.current,held=b[slot.family][slot.action]?.[slot.at],r=assign(b,slot.family,slot.action,slot.at,t===held?'':t),name=tokenGlyph(t,family).aria;
   if(r.refused==='reserved')return end(name+'は、ほかの役目があるので使えない');
   if(r.refused==='required')return end(t===held?'「'+ACTION_NAMES[slot.action]+'」は空にできない':name+'を取ると、欠かせない動きが空になる');
   if(r.bindings!==b)put(r.bindings);
   end(t===held?name+'を外した':r.swapped?'「'+ACTION_NAMES[r.swapped]+'」と入れ替えた':'「'+ACTION_NAMES[slot.action]+'」に'+name);
  };
  nav.capture?.(take);
  // Any press of the mouse is an answer while a key slot waits, also one beside the table; its click may not press what lies below.
  // A finger on the slot itself is left to its click, which closes the slot; ended here, that click would open it again.
  const mouse=(e:PointerEvent)=>{if(e.pointerType!=='mouse'){if(!(e.target as Element).closest('[data-waiting]'))end('');return;}e.preventDefault();e.stopPropagation();take('Mouse'+e.button);const swallow=(c:Event)=>{c.preventDefault();c.stopPropagation();};for(const k of ['click','contextmenu','auxclick'])addEventListener(k,swallow,{capture:true,once:true});setTimeout(()=>{for(const k of ['click','contextmenu','auxclick'])removeEventListener(k,swallow,{capture:true});},400);};
  addEventListener('pointerdown',mouse,{capture:true});const timer=setTimeout(()=>end(''),WAIT);
  return()=>{nav.capture?.(null);removeEventListener('pointerdown',mouse,{capture:true});clearTimeout(timer);};
 },[slot,nav,family]);
 const families=(['keys','pad'] as const).filter(f=>devices.has(f==='keys'?'kbm':'pad'));if(!families.length)return null;
 const cell=(f:Family,a:ActionId,at:0|1)=>{const s:Slot={family:f,action:a,at},t=bindings[f][a]?.[at],waiting=same(slot,s);
  return <td key={f+at}><button type="button" className="bind" data-waiting={waiting||undefined} aria-label={ACTION_NAMES[a]+' '+(f==='keys'?'キー':'パッド')+(at+1)+' '+(t?tokenGlyph(t,family).aria:'空')} onClick={()=>{setWord('');setSlot(waiting?null:s);}}>{waiting?<span>押す…</span>:t?<KeySign glyph={tokenGlyph(t,family)}/>:<span aria-hidden="true">＋</span>}</button></td>;};
 return <section><h3>割り当て</h3>
  <p className="settings-word" role="status" data-strong={!!(slot||word)||undefined}>{slot?(slot.family==='keys'?'使うキーかマウスのボタンを押す。':'使うボタンを押す。')+'いまと同じなら外れる。':word||'枠を選び、使いたいものを押す。'}</p>
  <table className="bindings" data-families={families.length}><thead><tr><th scope="col"><span className="sr">動き</span></th>{families.map(f=><th key={f} scope="colgroup" colSpan={2}>{f==='keys'?'キーとマウス':'コントローラー'}</th>)}</tr></thead>
   <tbody>{ACTIONS.filter(a=>families.some(f=>bindable(f,a))).map(a=><tr key={a}><th scope="row">{ACTION_NAMES[a]}</th>{families.map(f=>bindable(f,a)?([0,1] as const).map(at=>cell(f,a,at)):<td key={f} colSpan={2}><span className="bind" data-stick="">スティック</span></td>)}</tr>)}</tbody></table>
  {devices.has('pad')&&<Segments name="menuSwap" label="決定と戻るを入れ替える" value={bindings.menuSwap} options={[[false,'切'],[true,'入']]} onChange={menuSwap=>onBindings({...bindings,menuSwap})}/>}
  <div className="row row-acts"><button type="button" className="quiet" onClick={()=>{onBindings(DEFAULT_BINDINGS);setWord('割り当てを初めに戻した');}}>割り当てを初めに戻す</button></div>
 </section>;
}

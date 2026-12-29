import {Fragment,memo,useRef,type ReactElement} from 'react';
import {AbilityDock} from './ability-dock.tsx';
import {BearingStrip} from './bearing-strip.tsx';
import {DEFAULT_BINDINGS,type ActionId} from './bindings.ts';
import {LESSON_TEXT} from './capture-cause.ts';
import {GazeEye} from './gaze-eye.tsx';
import {BEADS,Captive,GlyphMark,Relic,Slash} from './glyph.tsx';
import {slot,stepLevel,type MotionFrame} from './hud-motion.ts';
import {hudBit,type HudPart} from './hud-rules.ts';
import {actionGlyph} from './input-glyphs.ts';
import type {BeadCount,HandPart,Phase} from './hud-store.ts';
import {noteById} from './lore.ts';
import {Print} from './place-backdrop.tsx';
import {cover,signature,soft} from './seals.ts';
import {STAGES} from './stage-profile.ts';
import {useHud,useMotion} from './use-hud.ts';
export {GlyphMark} from './glyph.tsx';
/** Hidden parts keep their last words, so that they fade out as themselves and not as an empty stain. */
const useOff=(part:HudPart)=>useHud(s=>s.view&hudBit(part)?undefined:true);
/** `｜` allows a line to break there and nowhere else. */
const Words=({text}:{text:string})=>text.split('｜').map((part,i)=><Fragment key={i}>{i>0&&<wbr/>}{part}</Fragment>);
/** The bead and the hole it hangs by, in one stroke: nine of them are on the page all night. */
const drawn=({d,hole:[x,y,r]}:(typeof BEADS)[keyof typeof BEADS])=>`${d}M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const ROWS=[['blue','青'],['red','赤'],['gold','金']] as const;
function Beads({colour}:{colour:(typeof ROWS)[number][0]}){
 const b=useHud(s=>s.beads[colour]);
 return <span className="tray-group" data-c={colour} data-none={b.held+b.offered===0||undefined}>{Array.from({length:b.need},(_,i)=>{
  const state=i<b.offered?'offered':i<b.offered+b.held?'held':'empty';
  return <span key={i} className="bead" data-s={state}>{state==='empty'?<svg viewBox="0 0 24 24"><path d={drawn(BEADS[colour])}/></svg>:<Relic name={colour}/>}</span>;
 })}</span>;
}
const told=(name:string,b:BeadCount)=>`${name} ${b.held+b.offered}つ、うち奉納 ${b.offered}`;
/** 勾玉の緒: what is found hangs on the cord; what is offered carries a gold line and cannot be lost. */
export const BeadRow=memo(function BeadRow(){
 const level=useHud(s=>s.view&hudBit('beads')?'bright':s.view&hudBit('beadsDim')?'dim':'off'),label=useHud(s=>ROWS.map(([c,name])=>told(name,s.beads[c])).join('。'));
 return <div className="tray" data-level={level} role="img" aria-label={label}><svg className="cord" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 2.4C30 5.4 70 5.4 100 1.6"/><path d="M0 2.4C30 5.4 70 5.4 100 1.6"/></svg>{ROWS.map(([c])=><Beads key={c} colour={c}/>)}</div>;
});
export const GoalLine=memo(function GoalLine(){
 const g=useHud(s=>s.goal),off=useOff('goal');
 return <p className="goal afloat" data-off={off}><b>{g.title}</b><small>{g.detail}</small></p>;
});
const FLOORS=['','二層','三層'] as const;
export const PlaceName=memo(function PlaceName(){
 const p=useHud(s=>s.place),quiet=useHud(s=>s.mode==='gallery'),off=useOff('place');
 return <p className="place afloat v" data-off={off}><b>{p.area}</b><small>{p.kana}の辻{p.floor>0&&'　'+FLOORS[p.floor]}</small>{!quiet&&<small data-tone={p.tone}>{p.tone==='red'?'影は鋭い':'影は鈍い'}</small>}</p>;
});
/** 告げ. Two regions that are always there, because a reader only speaks what changes inside a region it already knows. */
export const Tell=memo(function Tell(){
 const n=useHud(s=>s.notice),line=n&&<div className="tell-line" data-rank={n.rank} key={n.key+n.text}><p className="afloat"><Words text={n.text}/></p>{n.rank===3&&<Slash/>}</div>;
 return <div className="tell"><div role="status">{n&&n.rank<3&&line}</div><div role="alert">{n?.rank===3&&line}</div></div>;
});
/** Under a thumb the key is called by its word. Where the sentence begins with that very word, 灯りを消せ, it is gilded there and not said before it as well. */
const opening=(key:HandPart|undefined,text:HandPart|undefined)=>{if(!key||!text||!('glyph' in key)||'glyph' in text)return '';const {label}=actionGlyph(key.glyph,'touch',DEFAULT_BINDINGS,'place');return text.text.startsWith(label)?label:'';};
export const Hand=memo(function Hand(){
 const h=useHud(s=>s.hand),touch=useHud(s=>s.device==='touch');
 return <div className="hand" role="status">{h&&<p className="afloat" data-kind={h.kind} data-done={h.done||undefined}>{h.parts.map((p,i,all)=>{
  if('glyph' in p)return touch&&opening(p,all[i+1])?null:<GlyphMark key={i} action={p.glyph}/>;
  const word=touch?opening(all[i-1],p):'';return <span key={i}>{word&&<b className="glyph-word">{word}</b>}{p.text.slice(word.length)}</span>;
 })}</p>}</div>;
});
const draw=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleX(${stepLevel(f.focus).toFixed(3)})`);};
function Work(){const ref=useRef<HTMLElement>(null);useMotion(ref,draw);return <i className="prompt-work" ref={ref}/>;}
/** What a press sets going, where nobody could guess it. */
const FOLLOWS:Readonly<Record<string,string>>={'鐘を撞く':'影は、鐘のもとへ集まる'};
/** Under a thumb the button itself carries the verb, so only the sentence is left here. With a key beside it a machine says its whole sentence, 紐を引く, and not 引く and then again. */
export const Prompt=memo(function Prompt(){
 const f=useHud(s=>s.focus),touch=useHud(s=>s.device==='touch');
 if(!f||touch&&!f.detail)return null;
 const whole=!touch&&f.kind==='mechanism'&&f.detail!=='',after=FOLLOWS[f.detail]??(whole?'':f.detail);
 return <p className="prompt afloat">{!touch&&<span><GlyphMark action="use"/><b>{whole?f.detail:f.verb}<Work/></b></span>}{after&&<small>{after}</small>}</p>;
});
const spend=(el:HTMLElement)=>{const put=slot(el,'transform');return(f:MotionFrame)=>put(`scaleX(${stepLevel(f.stamina).toFixed(3)})`);};
export const Stamina=memo(function Stamina(){
 const ref=useRef<HTMLElement>(null),shown=useHud(s=>s.stamina.shown),empty=useHud(s=>s.stamina.empty);useMotion(ref,spend);
 return <div className="stamina" data-off={!shown||undefined} data-empty={empty||undefined} aria-hidden="true"><i ref={ref}/></div>;
});
const LESSON_LINES:ReadonlySet<string>=new Set(Object.values(LESSON_TEXT));
/** 囚. The last line may be the reason; it is the only one worth remembering and looks like it. */
export const CaughtOverlay=memo(function CaughtOverlay(){
 const lines=useHud(s=>s.caught);if(!lines)return null;
 return <div className="caught" role="alert"><Captive/><h2>囚われた</h2>{lines.map(l=><p key={l} data-lesson={LESSON_LINES.has(l)||undefined}>{l}</p>)}</div>;
});
const HANDS=['priest','girl','scholar'] as const;
/** A page of the scroll that hung there: headed in the colour of its cover, signed with the seal of its author. */
export const NoteCard=memo(function NoteCard(){
 const n=useHud(s=>s.note),note=n&&noteById(n.id);if(!note)return null;
 return <aside className="note-card" data-hand={HANDS[cover(note.author)]} role="status"><Print text={signature(note.author)}/><b>{note.title}</b><small>{note.author}</small>{n.clue&&<em>{n.clue}</em>}</aside>;
});
/** The name of the place, once, over the first steps. */
export const Intro=memo(function Intro(){
 const on=useHud(s=>s.intro),stage=useHud(s=>s.stage);if(!on)return null;
 return <div className="intro"><div><h2>{soft(STAGES[stage].name)}</h2><p>{STAGES[stage].subtitle}</p></div></div>;
});
const SHOWN:ReadonlySet<Phase>=new Set<Phase>(['ready','play']);
/** The frame of all parts. It renders when the phase or the device changes, never in play; every part listens for itself. */
export function Hud({press}:{press:(a:ActionId)=>void}):ReactElement|null{
 const shown=useHud(s=>SHOWN.has(s.phase)),device=useHud(s=>s.device);
 if(!shown)return null;
 return <div className="hud" data-device={device}>
  <BeadRow/><BearingStrip/><GoalLine/><PlaceName/><GazeEye/><Prompt/>{device!=='touch'&&<><Stamina/><AbilityDock press={press}/></>}
  <NoteCard/><Hand/><Tell/><Intro/><CaughtOverlay/>
 </div>;
}

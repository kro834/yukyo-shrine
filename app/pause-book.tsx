import {useEffect,useRef,useState,type ReactElement} from 'react';
import {Reader,Scroll,type Page} from './archive';
import {BindingsPanel,Controls,usePadFamily} from './bindings-panel';
import type {Bindings} from './bindings';
import type {GuidanceStore} from './guidance';
import {BEADS,Relic} from './glyph';
import {createMotionBus} from './hud-motion';
import type {MapSource} from './ink-map';
import type {Device} from './input-device';
import {LESSONS,type LessonId} from './kokoroe';
import {MapSheet} from './map-sheet';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {PadTuning,type Tuning} from './pad-tuning';
import {PACTS,type PactId} from './pacts';
import {Sign,type SignName} from './place-backdrop';
import {PLAY_MODES,modeAids} from './play-mode';
import type {Preferences} from './preferences';
import {pressedAt,REST,rested} from './press-clock';
import type {Session} from './screen-flow';
import {cover} from './seals';
import {Segments,SettingsPanel} from './settings-panel';
import {STAGES} from './stage-profile';
export type PauseStatus={objective:{title:string;detail:string};time:string;captures:number;escapes:number;bells:number;phase:string;omens:readonly {name:string;line:string}[];notes:[number,number];pacts:readonly {id:PactId;spent:boolean}[]};
export type NoteEntry={id:string;title:string;author:string;body:string;open:boolean;clue:string|null};
type Leaf='map'|'lore'|'notes'|'settings';
const LEAVES:readonly {id:Leaf;name:string;sign:SignName}[]=[{id:'map',name:'絵図',sign:'map'},{id:'lore',name:'心得',sign:'lantern'},{id:'notes',name:'手記',sign:'scroll'},{id:'settings',name:'設定',sign:'tune'}];
const LESSON_SIGN:Readonly<Record<Exclude<LessonId,'bead'>,SignName>>={lantern:'crossing',light:'torch',steps:'steps',chase:'mask',bell:'toll',offer:'offer',last:'flame'};
const DEVICE_WORD:Readonly<Record<Device,string>>={kbm:'キーとマウス',pad:'コントローラー',touch:'指'};
/** Leaves the run behind, so it asks once more, in its own words and in its own place. The question goes when the hand does. */
function Twice({first,again,onSure}:{first:string;again:string;onSure:()=>void}){
 const [asked,setAsked]=useState(false),since=useRef(0);
 useEffect(()=>{if(!asked)return;const t=setTimeout(()=>setAsked(false),5000);return()=>clearTimeout(t);},[asked]);
 return <button type="button" className="quiet twice" data-asked={asked||undefined} aria-live="polite" onBlur={()=>setAsked(false)} onClick={e=>{const now=pressedAt(e);if(!asked){since.current=now;setAsked(true);}else if(rested(since.current,now,REST.again))onSure();}}>{asked?again:first}</button>;
}
type BookProps={session:Session;/** Why the night stopped, when nobody asked it to. */halt?:string|null;status:PauseStatus;map:()=>MapSource|null;notes:readonly NoteEntry[];prefs:Preferences;onPrefs:(p:Partial<Preferences>)=>void;bindings:Bindings;onBindings:(b:Bindings)=>void;devices:ReadonlySet<Device>;guidance:GuidanceStore;onHintsReset:()=>void;tuning:Tuning;/** Above zero while the browser does not give the pointer back yet. */resumeWait:number;onResume:()=>void;onRestart:()=>void;onTitle:()=>void;nav:MenuNav;/** The device in hand; without it the one seen last. */device?:Device};
/** 控えの帖: four leaves. It opens on the map, with the way back to the night under the thumb. */
export function PauseBook(p:BookProps):ReactElement{
 const {session,status,nav,onResume,resumeWait}=p,ref=useRef<HTMLDivElement>(null),[leaf,setLeaf]=useState<Leaf>('map'),[page,setPage]=useState<Page|null>(null);
 const resume=()=>{if(resumeWait<=0)onResume();};
 const turn=(step:number)=>{const to=LEAVES[LEAVES.findIndex(l=>l.id===leaf)+step];if(!to)return;setLeaf(to.id);ref.current?.querySelector<HTMLElement>(`[data-leaf=${to.id}]`)?.focus({preventScroll:true});};
 useScope(ref,nav,{back:resume,turn});
 return <><div data-ui="" className="screen screen-book" data-still={p.prefs.lessMotion||undefined} inert={page!==null}><div ref={ref} className="view pause" role="dialog" aria-modal="true" aria-labelledby="pause-title">
  <header className="pause-head"><h2 id="pause-title">{STAGES[session.stage].name}</h2><p>{PLAY_MODES.find(m=>m.id===session.mode)!.name}{session.replay&&'・再訪'}</p><button type="button" className="plain" aria-label="探索に戻る" onClick={resume}><Sign name="close"/></button>{p.halt&&<p className="pause-halt" role="status">{p.halt}</p>}</header>
  <div className="pause-tabs" role="tablist" aria-label="帖">{LEAVES.map(l=><button type="button" key={l.id} role="tab" data-leaf={l.id} aria-selected={l.id===leaf} aria-controls="pause-leaf" onClick={()=>setLeaf(l.id)}><Sign name={l.sign}/><span>{l.name}</span></button>)}</div>
  <section id="pause-leaf" key={leaf} role="tabpanel" className={'leaf-'+leaf} aria-label={LEAVES.find(l=>l.id===leaf)!.name} data-scroll="" tabIndex={-1}>
   {leaf==='map'?<MapLeaf {...p} onResume={resume}/>:leaf==='lore'?<LoreLeaf {...p}/>:leaf==='notes'?<NotesLeaf notes={p.notes} onOpen={setPage}/>:<SettingsLeaf {...p}/>}
  </section>
 </div></div>{page&&<Reader page={page} nav={nav} still={p.prefs.lessMotion} onClose={()=>setPage(null)}/>}</>;
}
function MapLeaf({session,status:s,map,resumeWait,onResume,onRestart,onTitle}:BookProps){
 // The night stands still while the book is open: its own bus tells the sheet once where the reader is.
 const [[source,bus,give]]=useState(()=>{const at=map(),b=createMotionBus();if(at){const q=at.player();b.frame.x=q.x;b.frame.z=q.z;b.frame.yaw=q.yaw;b.frame.floor=q.floor;}return [at,b,()=>at] as const;});
 return <>
  {source?<MapSheet source={give} view="whole" bus={bus}/>:<p className="pause-blank">絵図はまだ白い</p>}
  <div className="pause-now" data-scroll="">
   <h3>{s.objective.title}</h3><p className="pause-detail">{s.objective.detail}</p>
   {s.pacts.length+s.omens.length>0&&<ul className="pause-bonds">{s.pacts.map(b=><li key={b.id} data-spent={b.spent||undefined}><b>{PACTS[b.id].name}</b><span>{b.spent?'もう果たされた':<>授 {PACTS[b.id].gives}<br/>代 {PACTS[b.id].costs}</>}</span></li>)}{s.omens.map(o=><li key={o.name}><b>{o.name}</b><span>{o.line}</span></li>)}</ul>}
   <dl className="pause-facts"><div><dt>時間</dt><dd>{s.time}</dd></div><div><dt>夜</dt><dd>{s.phase}</dd></div><div><dt>囚われ</dt><dd>{s.captures}</dd></div><div><dt>振り切り</dt><dd>{s.escapes}</dd></div><div><dt>鐘</dt><dd>{s.bells}</dd></div><div><dt>手記</dt><dd>{s.notes[0]} / {s.notes[1]}</dd></div></dl>
  </div>
  <div className="pause-acts">
   <button type="button" className="leaf" data-first="" aria-disabled={resumeWait>0||undefined} onClick={onResume}>{resumeWait>0?<span role="status">カーソルを固定しています…</span>:'探索に戻る'}</button>
   <Twice first="最初からやり直す" again={session.replay?'もう一度押すと、同じ夜を\u200b最初から':'もう一度押すと、新しい配置で\u200b最初から'} onSure={onRestart}/>
   <Twice first="タイトルへ戻る" again="もう一度押すと、タイトルへ戻る" onSure={onTitle}/>
  </div>
 </>;
}
function LoreLeaf({guidance,devices,device,bindings,prefs}:BookProps){
 const seen=[...devices],[hand,setHand]=useState<Device>(device??seen.at(-1)??'kbm'),family=usePadFamily(prefs.padGlyphs);
 return <>
  <ol className="lessons">{LESSONS.map(l=><li key={l.id} data-lived={guidance.lived.includes(l.id)||undefined}>{l.id==='bead'?<svg className="sign" viewBox="0 0 24 24" aria-hidden="true"><path d={BEADS.blue.d} strokeWidth={1.3}/><circle cx={BEADS.blue.hole[0]} cy={BEADS.blue.hole[1]} r={BEADS.blue.hole[2]} data-fill=""/></svg>:<Sign name={LESSON_SIGN[l.id]}/>}<div><h3>{l.title}</h3><p>{l.line}</p></div></li>)}</ol>
  <div className="lore-hands"><h3 className="sr">操作</h3>{seen.length>1&&<Segments name="hand" label="手元" value={hand} options={seen.map(d=>[d,DEVICE_WORD[d]] as const)} onChange={setHand}/>}<Controls device={hand} bindings={bindings} family={family} turned={prefs.touchMirror}/></div>
 </>;
}
/** The chosen note lies open; pressing it once more spreads it over the whole screen. */
function NotesLeaf({notes,onOpen}:{notes:readonly NoteEntry[];onOpen:(p:Page)=>void}){
 const [id,setId]=useState(()=>notes.find(n=>n.open)?.id),shown=notes.find(n=>n.open&&n.id===id);
 return <>
  <div className="note-slips" role="group" aria-label="手記">{notes.map(n=>n.open
   ?<button type="button" key={n.id} className="note-slip" aria-pressed={n.id===id} data-first={n.id===id?'':undefined} onClick={()=>{if(n.id===id)onOpen(n);else setId(n.id);}}><Relic name={`scroll${cover(n.author)}`}/><span className="v">{n.title}</span></button>
   :<p key={n.id} className="note-slip"><Sign name="scroll"/><span className="v">まだ見つからない</span></p>)}</div>
  {shown?<Scroll page={shown}/>:<div className="pause-blank notes-none"><Relic name={`scroll${cover(notes[0]?.author??'')}`}/><p>手記は、夜のどこかに落ちている。</p></div>}
 </>;
}
function SettingsLeaf({session,prefs,onPrefs,devices,guidance,onHintsReset,bindings,onBindings,tuning,nav}:BookProps){
 const family=usePadFamily(prefs.padGlyphs);
 return <SettingsPanel prefs={prefs} onPrefs={onPrefs} devices={devices} staminaForced={modeAids(session.mode).staminaForced} onHintsReset={onHintsReset} hintsLearned={guidance.learned.length}>
  <BindingsPanel bindings={bindings} onBindings={onBindings} devices={devices} nav={nav} family={family}/>
  {devices.has('pad')&&<PadTuning tuning={tuning} nav={nav}/>}
 </SettingsPanel>;
}

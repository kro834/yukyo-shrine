import {useEffect,useRef,useState,type ReactElement} from 'react';
import {Reader,signature,type Page} from './archive';
import {BindingsPanel,Controls,usePadFamily} from './bindings-panel';
import type {Bindings} from './bindings';
import type {GuidanceStore} from './guidance';
import {createMotionBus} from './hud-motion';
import type {MapSource} from './ink-map';
import type {Device} from './input-device';
import {LESSONS,type LessonId} from './kokoroe';
import {MapSheet} from './map-sheet';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {PACTS,type PactId} from './pacts';
import {Print,Sign,type SignName} from './place-backdrop';
import {PLAY_MODES,modeAids} from './play-mode';
import type {Preferences} from './preferences';
import type {Session} from './screen-flow';
import {Segments,SettingsPanel} from './settings-panel';
import {STAGES} from './stage-profile';
export type PauseStatus={objective:{title:string;detail:string};time:string;captures:number;escapes:number;bells:number;phase:string;omens:readonly {name:string;line:string}[];notes:[number,number];pacts:readonly {id:PactId;spent:boolean}[]};
export type NoteEntry={id:string;title:string;author:string;body:string;open:boolean;clue:string|null};
type Leaf='map'|'lore'|'notes'|'settings';
const LEAVES:readonly {id:Leaf;name:string;sign:SignName}[]=[{id:'map',name:'絵図',sign:'map'},{id:'lore',name:'心得',sign:'lantern'},{id:'notes',name:'手記',sign:'scroll'},{id:'settings',name:'設定',sign:'tune'}];
const LESSON_SIGN:Readonly<Record<LessonId,SignName>>={bead:'offer',lantern:'lantern',light:'torch',steps:'steps',chase:'door',bell:'toll',offer:'incense',last:'mask'};
const DEVICE_WORD:Readonly<Record<Device,string>>={kbm:'キーとマウス',pad:'コントローラー',touch:'指'};
/** Leaves the run behind, so it asks once more, in its own words and in its own place. The question goes when the hand does. */
function Twice({first,again,onSure}:{first:string;again:string;onSure:()=>void}){
 const [asked,setAsked]=useState(false);
 useEffect(()=>{if(!asked)return;const t=setTimeout(()=>setAsked(false),5000);return()=>clearTimeout(t);},[asked]);
 return <button type="button" className="quiet twice" data-asked={asked||undefined} aria-live="polite" onBlur={()=>setAsked(false)} onClick={()=>{if(asked)onSure();else setAsked(true);}}>{asked?again:first}</button>;
}
type BookProps={session:Session;status:PauseStatus;map:()=>MapSource|null;notes:readonly NoteEntry[];prefs:Preferences;onPrefs:(p:Partial<Preferences>)=>void;bindings:Bindings;onBindings:(b:Bindings)=>void;devices:ReadonlySet<Device>;guidance:GuidanceStore;onHintsReset:()=>void;/** Above zero while the browser does not give the pointer back yet. */resumeWait:number;onResume:()=>void;onRestart:()=>void;onTitle:()=>void;nav:MenuNav;/** The device in hand; without it the one seen last. */device?:Device};
/** 控えの帖: four leaves. It opens on the map, with the way back to the night under the thumb. */
export function PauseBook(p:BookProps):ReactElement{
 const {session,status,nav,onResume,resumeWait}=p,ref=useRef<HTMLDivElement>(null),[leaf,setLeaf]=useState<Leaf>('map'),[page,setPage]=useState<Page|null>(null);
 const resume=()=>{if(resumeWait<=0)onResume();};
 const turn=(step:number)=>{const to=LEAVES[LEAVES.findIndex(l=>l.id===leaf)+step];if(!to)return;setLeaf(to.id);ref.current?.querySelector<HTMLElement>(`[data-leaf=${to.id}]`)?.focus({preventScroll:true});};
 useScope(ref,nav,{back:resume,turn});
 return <><div data-ui="" className="screen screen-book" inert={page!==null}><div ref={ref} className="view pause" role="dialog" aria-modal="true" aria-labelledby="pause-title">
  <header className="pause-head"><h2 id="pause-title">{STAGES[session.stage].name}</h2><p>{PLAY_MODES.find(m=>m.id===session.mode)!.name}{session.replay&&'・再訪'}</p><button type="button" className="plain" aria-label="探索に戻る" onClick={resume}><Sign name="close"/></button></header>
  <div className="pause-tabs" role="tablist" aria-label="帖">{LEAVES.map(l=><button type="button" key={l.id} role="tab" data-leaf={l.id} aria-selected={l.id===leaf} aria-controls="pause-leaf" onClick={()=>setLeaf(l.id)}><Sign name={l.sign}/><span>{l.name}</span></button>)}</div>
  <section id="pause-leaf" key={leaf} role="tabpanel" className={'leaf-'+leaf} aria-label={LEAVES.find(l=>l.id===leaf)!.name} data-scroll="" tabIndex={-1}>
   {leaf==='map'?<MapLeaf {...p} onResume={resume}/>:leaf==='lore'?<LoreLeaf {...p}/>:leaf==='notes'?<NotesLeaf notes={p.notes} onOpen={setPage}/>:<SettingsLeaf {...p}/>}
  </section>
 </div></div>{page&&<Reader page={page} nav={nav} onClose={()=>setPage(null)}/>}</>;
}
function MapLeaf({session,status:s,map,resumeWait,onResume,onRestart,onTitle}:BookProps){
 // The night stands still while the book is open: its own bus tells the sheet once where the reader is.
 const [[source,bus,give]]=useState(()=>{const at=map(),b=createMotionBus();if(at){const q=at.player();b.frame.x=q.x;b.frame.z=q.z;b.frame.yaw=q.yaw;b.frame.floor=q.floor;}return [at,b,()=>at] as const;});
 return <>
  {source?<MapSheet source={give} view="whole" bus={bus}/>:<p className="pause-blank">絵図はまだ白い</p>}
  <div className="pause-now">
   <h3>{s.objective.title}</h3><p className="pause-detail">{s.objective.detail}</p>
   <dl className="pause-facts"><div><dt>時間</dt><dd>{s.time}</dd></div><div><dt>夜</dt><dd>{s.phase}</dd></div><div><dt>囚われ</dt><dd>{s.captures}</dd></div><div><dt>振り切り</dt><dd>{s.escapes}</dd></div><div><dt>鐘</dt><dd>{s.bells}</dd></div><div><dt>手記</dt><dd>{s.notes[0]} / {s.notes[1]}</dd></div></dl>
   {s.pacts.length+s.omens.length>0&&<ul className="pause-bonds">{s.pacts.map(b=><li key={b.id} data-spent={b.spent||undefined}><b>{PACTS[b.id].name}</b><span>{b.spent?'もう果たされた':PACTS[b.id].gives}</span></li>)}{s.omens.map(o=><li key={o.name}><b>{o.name}</b><span>{o.line}</span></li>)}</ul>}
  </div>
  <div className="pause-acts">
   <button type="button" className="leaf" data-first="" aria-disabled={resumeWait>0||undefined} onClick={onResume}>{resumeWait>0?<span role="status">カーソルを固定しています…</span>:'探索に戻る'}</button>
   <Twice first="最初からやり直す" again={session.replay?'もう一度押すと、同じ夜を最初から':'もう一度押すと、新しい配置で最初から'} onSure={onRestart}/>
   <Twice first="タイトルへ戻る" again="もう一度押すと、タイトルへ戻る" onSure={onTitle}/>
  </div>
 </>;
}
function LoreLeaf({guidance,devices,device,bindings,prefs}:BookProps){
 const seen=[...devices],[hand,setHand]=useState<Device>(device??seen.at(-1)??'kbm'),family=usePadFamily(prefs.padGlyphs);
 return <>
  <ol className="lessons">{LESSONS.map(l=><li key={l.id} data-lived={guidance.lived.includes(l.id)||undefined}><Sign name={LESSON_SIGN[l.id]}/><div><h3>{l.title}</h3><p>{l.line}</p></div></li>)}</ol>
  <div className="lore-hands"><h3>操作</h3>{seen.length>1&&<Segments name="hand" label="手元" value={hand} options={seen.map(d=>[d,DEVICE_WORD[d]] as const)} onChange={setHand}/>}<Controls device={hand} bindings={bindings} family={family}/></div>
 </>;
}
const NotesLeaf=({notes,onOpen}:{notes:readonly NoteEntry[];onOpen:(p:Page)=>void})=><ul className="hanging">{notes.map(n=><li key={n.id}>{n.open
 ?<button type="button" className="hanging-note paper" onClick={()=>onOpen(n)}><span className="v"><b>{n.title}</b><small>{n.author}</small></span>{n.clue&&<span className="hanging-clue">余白に書き込み</span>}<Print text={signature(n.author)}/></button>
 :<span className="hanging-blank"><span className="v">まだ見つからない</span></span>}</li>)}</ul>;
function SettingsLeaf({session,prefs,onPrefs,devices,guidance,onHintsReset,bindings,onBindings,nav}:BookProps){
 const family=usePadFamily(prefs.padGlyphs);
 return <SettingsPanel prefs={prefs} onPrefs={onPrefs} devices={devices} staminaForced={modeAids(session.mode).staminaForced} onHintsReset={onHintsReset} hintsLearned={guidance.learned.length}>
  <BindingsPanel bindings={bindings} onBindings={onBindings} devices={devices} nav={nav} family={family}/>
 </SettingsPanel>;
}

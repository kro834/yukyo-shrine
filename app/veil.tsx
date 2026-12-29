import {useEffect,useRef,useState,type CSSProperties,type ReactElement} from 'react';
import {firstDevice,type Device} from './input-device';
import {useScope} from './menu-focus';
import type {MenuNav} from './menu-input';
import {PlaceBackdrop,Sign} from './place-backdrop';
import type {Preferences} from './preferences';
import type {Session} from './screen-flow';
import {lanternsLit} from './seals';
import {Range,Segments} from './settings-panel';
import {STAGES} from './stage-profile';
const hand=():Device=>typeof matchMedia==='function'?firstDevice(matchMedia('(pointer:coarse)').matches,matchMedia('(any-pointer:fine)').matches):'kbm';
/** Between the press and the first step. While the night is built the picture of the cover is painted again, frame by frame with
 * the real progress; when it stands the picture lifts and one line is left. Coming back from the book shows that line alone. */
export function Veil({session,share,label,prologue,ready,needsClick,firstNight,prefs,onPrefs,onCancel,nav,device}:{session:Session;share:number;label:string;prologue:readonly string[];ready:boolean;needsClick:boolean;firstNight:boolean;prefs:Preferences;onPrefs:(p:Partial<Preferences>)=>void;onCancel:()=>void;nav:MenuNav;/** The device in hand; without it the kind of pointer decides. */device?:Device}):ReactElement{
 // The curtain only hangs where something had to be built, and stays one breath longer to lift.
 const [curtain,setCurtain]=useState(!ready);
 useEffect(()=>{if(!ready||!curtain)return;const t=setTimeout(()=>setCurtain(false),prefs.lessMotion?0:700);return()=>clearTimeout(t);},[ready,curtain,prefs.lessMotion]);
 const line=needsClick?'クリックで、踏み入れる':(device??hand())==='touch'?'触れると動き出す':'動けば、始まる';
 return <div data-ui="" className="screen screen-clear" data-ready={ready||undefined} data-still={prefs.lessMotion||undefined}>
  {curtain&&<Curtain {...{session,share,label,prologue,firstNight,prefs,onPrefs,onCancel,nav,ready}}/>}
  {ready&&<p className="ready-line" role="status">{line}</p>}
 </div>;
}
type CurtainProps=Pick<Parameters<typeof Veil>[0],'session'|'share'|'label'|'prologue'|'firstNight'|'prefs'|'onPrefs'|'onCancel'|'nav'|'ready'>;
function Curtain({session,share,label,prologue,firstNight,prefs,onPrefs,onCancel,nav,ready}:CurtainProps){
 const ref=useRef<HTMLDivElement>(null);
 // Across the screen 戻る stands beside the last row and not below it, and right belongs to the row: down leads there.
 const leave=()=>{const at=document.activeElement;if(!(at instanceof HTMLInputElement)||at.name!=='veil-flash')return false;ref.current?.querySelector<HTMLElement>('.veil-back')?.focus({preventScroll:true});return true;};
 useScope(ref,nav,{back:()=>{if(!ready)onCancel();},take:m=>ready||m==='down'&&leave()});
 const lit=lanternsLit(share);
 return <div ref={ref} className="view veil" data-lifting={ready||undefined} inert={ready}>
  <PlaceBackdrop stage={session.stage} mode="veil" lanterns={ready?9:share*9} still={prefs.lessMotion}/>
  <div className="cover-shade" aria-hidden="true"/>
  {/* Only the illustration fades. Its buttons and text would cover the new controls and invitation. */}
  {!ready&&<>
   <div className="veil-tale v">{prologue.map((t,i)=><p key={i} data-told={share>=i*.28||undefined}>{t}</p>)}</div>
   <div className="veil-work"><p role="status">{label}</p><span className="sr" role="progressbar" aria-label="回廊の準備" aria-valuemin={0} aria-valuemax={9} aria-valuenow={lit}/></div>
   {firstNight&&<div className="veil-ease">
    <div className="ease-light"><i className="ease-mark" aria-hidden="true" style={{'--seen':prefs.brightness} as CSSProperties}><Sign name="torii"/></i><label><span>かすかに見える明るさに</span><Range label="明るさ" min={.7} max={1.8} step={.05} value={prefs.brightness} onChange={v=>onPrefs({brightness:v})}/></label></div>
    <Segments name="veil-text" label="文字の大きさ" value={prefs.textScale} options={[[1,'100'],[1.25,'125'],[1.5,'150']]} onChange={v=>onPrefs({textScale:v})}/>
    <Segments name="veil-flash" label="閃光を弱める" value={prefs.softFlash} options={[[false,'切'],[true,'入']]} onChange={v=>onPrefs({softFlash:v})}/>
   </div>}
   <button type="button" className="quiet veil-back" onClick={onCancel}>戻る</button>
   <p className="veil-place"><b>{STAGES[session.stage].name}</b></p>
  </>}
 </div>;
}

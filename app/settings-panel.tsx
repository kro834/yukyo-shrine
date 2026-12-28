import {useId,type CSSProperties,type ReactElement,type ReactNode} from 'react';
import {QUALITY_LABELS,startupPreferences,type GraphicsQuality,type Preferences} from './preferences';
import type {Device} from './input-device';
/** A native range: keys, pad, finger and screen reader already know it. The style sheet draws the line and the lozenge. */
export function Range({label,min,max,step,value,onChange}:{label:string;min:number;max:number;step:number;value:number;onChange:(v:number)=>void}){
 return <input type="range" className="range" aria-label={label} min={min} max={max} step={step} value={value} style={{'--p':(value-min)/(max-min)} as CSSProperties} onChange={e=>{const v=Number(e.currentTarget.value);if(Number.isFinite(v))onChange(Math.round(v*1000)/1000);}}/>;
}
/** One choice out of a few, always all of them in sight. Also every switch: 切 and 入 say what a sliding knob leaves open. */
export function Segments<T extends string|number|boolean>({name,label,value,options,onChange,disabled}:{name:string;label:string;value:T;options:readonly (readonly [T,string])[];onChange:(v:T)=>void;disabled?:boolean}){
 const id=useId();
 return <div className="row" data-off={disabled||undefined} data-many={options.length>3||undefined}><span className="row-label" id={id}>{label}</span><div className="segments" role="radiogroup" aria-labelledby={id}>{options.map(([v,text])=><label key={String(v)}><input type="radio" name={name} disabled={disabled} checked={v===value} onChange={()=>onChange(v)}/><span>{text}</span></label>)}</div></div>;
}
/** Three states once the store knows them: the system's wish, or the visitor's own word against it. */
type Rule='auto'|'full'|'less';
type Slider='stickSensitivity'|'touchSensitivity'|'mouseSensitivity'|'fov'|'brightness'|'masterVolume'|'ambienceVolume'|'effectsVolume'|'vibration'|'touchScale';
type Flag='grain'|'motion'|'stamina'|'invertY'|'hints'|'softFlash'|'lessMotion'|'touchMirror';
const SPEED=[.1,3,.05] as const,SHARE=[0,1,.05] as const;
const percent=(v:number)=>Math.round(v*100)+' %',times=(v:number)=>v.toFixed(2);
/** The settings of a first visit on this device: a phone starts with the light picture, and the system's wish for less motion stands. */
const firstPreferences=()=>startupPreferences(null,navigator.maxTouchPoints>1||/Android|iPhone|iPad/i.test(navigator.userAgent),matchMedia('(prefers-reduced-motion:reduce)').matches);
/** Heading, device it belongs to (none: always), control. What a player cannot use tonight is not listed. */
export function SettingsPanel({prefs,onPrefs,devices,staminaForced,onHintsReset,hintsLearned,children}:{prefs:Preferences;onPrefs:(p:Partial<Preferences>)=>void;devices:ReadonlySet<Device>;/** 悪夢 always limits the breath. */staminaForced:boolean;onHintsReset:()=>void;hintsLearned:number;/** The binding table. */children?:ReactNode}):ReactElement{
 const has=(d:Device)=>devices.has(d),rule=(prefs as Preferences&{motionRule?:Rule}).motionRule;
 const slide=(key:Slider,label:string,[min,max,step]:readonly [number,number,number],show:(v:number)=>string)=><div className="row"><span className="row-label" aria-hidden="true">{label}</span><Range label={label} min={min} max={max} step={step} value={prefs[key]} onChange={v=>onPrefs({[key]:v})}/><output>{show(prefs[key])}</output></div>;
 const flag=(key:Flag,label:string)=><Segments name={key} label={label} value={prefs[key]} options={[[false,'切'],[true,'入']]} onChange={v=>onPrefs({[key]:v})}/>;
 const pick=<K extends keyof Preferences>(key:K,label:string,options:readonly (readonly [Preferences[K]&(string|number),string])[])=><Segments name={key} label={label} value={prefs[key] as Preferences[K]&(string|number)} options={options} onChange={v=>onPrefs({[key]:v})}/>;
 return <div className="settings">
  <section><h3>画面</h3>
   {pick('textScale','文字の大きさ',[[1,'100'],[1.25,'125'],[1.5,'150']])}
   {pick('hud','画面表示',[['auto','おまかせ'],['full','すべて']])}
   {slide('brightness','明るさ',[.7,1.8,.05],times)}
   {slide('fov','視野角',[55,95,1],v=>v+'°')}
   {pick('quality','描画品質',(Object.entries(QUALITY_LABELS) as [GraphicsQuality,string][]))}
   {flag('grain','フィルム\u200bグレイン')}{flag('softFlash','閃光を弱める')}{rule===undefined?flag('lessMotion','動きを減らす'):<Segments<Rule> name="motionRule" label="動きを減らす" value={rule} options={[['auto','自動'],['full','切'],['less','入']]} onChange={v=>onPrefs({motionRule:v} as Partial<Preferences>)}/>}{flag('motion','歩行時の揺れ')}
  </section>
  <section><h3>音</h3>{slide('masterVolume','全体',SHARE,percent)}{slide('ambienceVolume','環境音',SHARE,percent)}{slide('effectsVolume','効果音',SHARE,percent)}</section>
  <section><h3>操作</h3>
   {has('kbm')&&slide('mouseSensitivity','マウスの速さ',SPEED,times)}
   {has('pad')&&slide('stickSensitivity','スティックの速さ',SPEED,times)}
   {has('touch')&&slide('touchSensitivity','指の速さ',[.25,3,.05],times)}
   {flag('invertY','上下を反転')}
   {pick('sprintMode','走る',[['hold','押している間'],['toggle','切り替え']])}
   {pick('crouchMode','屈む',[['toggle','切り替え'],['hold','押している間']])}
   {staminaForced?<Segments name="stamina" label="スタミナ" value={true} options={[[true,'悪夢では常に入']]} onChange={()=>{}} disabled/>:flag('stamina','スタミナ')}
   {(has('pad')||has('touch'))&&slide('vibration','振動',SHARE,percent)}
   {has('pad')&&pick('padGlyphs','ボタン表記',[['auto','自動'],['playstation','○ ×'],['letters','A B'],['place','位置']])}
   {has('touch')&&<>{flag('touchMirror','左右を入れ替える')}{slide('touchScale','ボタンの大きさ',[.8,1.3,.05],percent)}{pick('touchRun','走り方',[['ring','輪の外へ押す'],['button','ボタン']])}</>}
  </section>
  {children}
  <section><h3>手ほどき</h3>{flag('hints','手ほどき')}
   <div className="row row-acts"><button type="button" className="quiet" disabled={hintsLearned===0} onClick={onHintsReset}>手ほどきを初めから</button><button type="button" className="quiet" onClick={()=>onPrefs(firstPreferences())}>設定を初めに戻す</button></div>
  </section>
 </div>;
}

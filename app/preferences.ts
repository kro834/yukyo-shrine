import type {PadFamily} from './input-glyphs.ts';
export type GraphicsQuality='low'|'medium'|'high'|'ultra';
export const QUALITY_LABELS={low:'低',medium:'標準',high:'高画質',ultra:'最高画質'} as const;
export type Preferences={revision:2;stickSensitivity:number;touchSensitivity:number;mouseSensitivity:number;fov:number;brightness:number;quality:GraphicsQuality;invertY:boolean;motion:boolean;stamina:boolean;masterVolume:number;ambienceVolume:number;effectsVolume:number;grain:boolean;
 hud:'auto'|'full';textScale:1|1.25|1.5;hints:boolean;vibration:number;softFlash:boolean;/** The answer in force; who gives it is `motionRule`. */lessMotion:boolean;motionRule:'auto'|'less'|'full';sprintMode:'hold'|'toggle';crouchMode:'toggle'|'hold';touchMirror:boolean;touchScale:number;touchRun:'ring'|'button';padGlyphs:'auto'|PadFamily};
export const DEFAULTS:Preferences={revision:2,stickSensitivity:1,touchSensitivity:1,mouseSensitivity:1,fov:70,brightness:1.15,quality:'high',invertY:false,motion:false,stamina:false,masterVolume:.8,ambienceVolume:.7,effectsVolume:.85,grain:true,
 hud:'auto',textScale:1,hints:true,vibration:.7,softFlash:false,lessMotion:false,motionRule:'auto',sprintMode:'hold',crouchMode:'toggle',touchMirror:false,touchScale:1,touchRun:'ring',padGlyphs:'auto'};
type Fields=Record<string,unknown>;
const fields=(input:unknown):Fields=>input&&typeof input==='object'?input as Fields:{};
/** Revision 2 turns faster on the stick and slower on the mouse. Whoever had tuned a value keeps the speed they tuned, once.
 * Only a complete record of the old kind is converted: it always held all three values, a loose field never came from storage. */
function carryOver(v:Fields):Fields{
 const {stickSensitivity:stick,mouseSensitivity:mouse}=v;
 if(v.revision!==undefined||typeof v.touchSensitivity!=='number'||typeof stick!=='number'||typeof mouse!=='number')return v;
 const scale=(old:number,by:number)=>old===1?1:Math.round(old*by*20)/20;
 return {...v,stickSensitivity:scale(stick,1/1.6),mouseSensitivity:scale(mouse,1.43)};
}
export function sanitizePreferences(input:unknown):Preferences {
 const v=carryOver(fields(input));
 const number=(key:keyof Preferences,min:number,max:number)=>typeof v[key]==='number'&&Number.isFinite(v[key])?Math.max(min,Math.min(max,v[key] as number)):DEFAULTS[key] as number;
 const flag=(key:keyof Preferences)=>typeof v[key]==='boolean'?v[key] as boolean:DEFAULTS[key] as boolean;
 const choice=<K extends keyof Preferences>(key:K,...allowed:readonly Preferences[K][])=>allowed.includes(v[key] as Preferences[K])?v[key] as Preferences[K]:DEFAULTS[key];
 return {revision:2,stickSensitivity:number('stickSensitivity',.1,3),touchSensitivity:number('touchSensitivity',.25,3),mouseSensitivity:number('mouseSensitivity',.1,3),fov:number('fov',55,95),brightness:number('brightness',.7,1.8),quality:choice('quality','low','medium','high','ultra'),
  invertY:flag('invertY'),motion:flag('motion'),stamina:flag('stamina'),masterVolume:number('masterVolume',0,1),ambienceVolume:number('ambienceVolume',0,1),effectsVolume:number('effectsVolume',0,1),grain:flag('grain'),
  hud:choice('hud','auto','full'),textScale:choice('textScale',1,1.25,1.5),hints:flag('hints'),vibration:number('vibration',0,1),softFlash:flag('softFlash'),lessMotion:flag('lessMotion'),motionRule:choice('motionRule','auto','less','full'),sprintMode:choice('sprintMode','hold','toggle'),crouchMode:choice('crouchMode','toggle','hold'),
  touchMirror:flag('touchMirror'),touchScale:number('touchScale',.8,1.3),touchRun:choice('touchRun','ring','button'),padGlyphs:choice('padGlyphs','auto','playstation','letters','place')};
}
/** `auto` follows the system, also while the page is open. */
export const decideMotion=(rule:Preferences['motionRule'],system:boolean)=>rule==='auto'?system:rule==='less';
/** Mobile always boots with the inexpensive material path; users can raise it in settings.
 * The system's wish for less motion counts until the player has said otherwise here. */
export function startupPreferences(input:unknown,mobile:boolean,reducedMotion=false):Preferences {
 const prefs=sanitizePreferences(input),{lessMotion:old,motionRule:said}=fields(input);
 // A record from before the rule: an answer that differs from the system was a decision, an equal one may as well follow it.
 const motionRule=said===undefined&&typeof old==='boolean'&&old!==reducedMotion?old?'less':'full':prefs.motionRule;
 return {...prefs,quality:mobile?'low':prefs.quality,motionRule,lessMotion:decideMotion(motionRule,reducedMotion)};
}

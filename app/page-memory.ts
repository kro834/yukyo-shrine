import {BINDINGS_KEY,DEFAULT_BINDINGS,sanitizeBindings,type Bindings} from './bindings.ts';
import type {PadMapping} from './gamepad-input.ts';
import {Guidance,GUIDANCE_KEY,firstGuidance,sanitizeGuidance,type GuidanceStore} from './guidance.ts';
import {createStore} from './hud-store.ts';
import {ARCHIVE_KEY,sanitizeArchive} from './lore.ts';
import type {PlayMode} from './play-mode.ts';
import {decideMotion,DEFAULTS,sanitizePreferences,startupPreferences,type Preferences} from './preferences.ts';
import {RECORDS_KEY,sanitizeRecords,type Records} from './records.ts';
import {LAST_KEY,readLast,type Session} from './screen-flow.ts';
import type {StageId} from './stage-profile.ts';
export const PREFERENCES_KEY='yukyo-preferences-v1',ROADS_KEY='yukyo-roads-v1';
export type Road='blue'|'red'|'gold';
const ROADS:readonly Road[]=['blue','red','gold'];
/** Everything this browser remembers about its visitor. */
export type Remembered={prefs:Preferences;bindings:Bindings;records:Records;archive:readonly string[];guidance:GuidanceStore;last:{stage:StageId;mode:PlayMode};/** Never been here before. */newcomer:boolean;/** How the gate was opened on earlier nights. */roads:readonly Road[]};
type Shelf=Pick<Storage,'getItem'|'setItem'>;
const BLANK:Remembered={prefs:DEFAULTS,bindings:DEFAULT_BINDINGS,records:{},archive:[],guidance:sanitizeGuidance(null),last:readLast(null),newcomer:true,roads:[]};
const ranked=(records:Records)=>Object.values(records).some(r=>r.bestRank!==null);
/** One place reads and writes storage. Until `load` it shows what a server can know, and a refused shelf costs only the memory. */
export function createMemory(){
 const store=createStore<Remembered>(BLANK);let shelf:Shelf|null=null,system=false;
 const read=(key:string):unknown=>{try{return JSON.parse(shelf?.getItem(key)??'null');}catch{return null;}};
 const write=(key:string,value:unknown)=>{try{shelf?.setItem(key,JSON.stringify(value));}catch{/* full or forbidden */}};
 const now=store.get;
 return {
  store,now,
  load(from:Shelf|null,o:{mobile:boolean;lessMotion:boolean}){
   shelf=from;system=o.lessMotion;const records=sanitizeRecords(read(RECORDS_KEY)),last=read(LAST_KEY);
   store.set({prefs:startupPreferences(read(PREFERENCES_KEY),o.mobile,o.lessMotion),bindings:sanitizeBindings(read(BINDINGS_KEY)),records,archive:sanitizeArchive(read(ARCHIVE_KEY)),guidance:firstGuidance(read(GUIDANCE_KEY),ranked(records)),
    last:readLast(last),newcomer:last===null&&!Object.keys(records).length,roads:ROADS.filter(r=>[read(ROADS_KEY)].flat().includes(r))});
  },
  /** Answers what is now in force. Whoever only says yes or no to motion has decided it. */
  prefer(patch:Partial<Preferences>):Preferences{
   const was=now().prefs,{motionRule:rule=was.motionRule,lessMotion:less=was.lessMotion}=patch,said=rule!==was.motionRule?rule:less!==was.lessMotion?less?'less':'full':rule,prefs=sanitizePreferences({...was,...patch,motionRule:said,lessMotion:decideMotion(said,system)});store.set({prefs});write(PREFERENCES_KEY,prefs);return now().prefs;},
  /** The system changed its mind while the page is open. Nothing is written: it is not the visitor's word. */
  heard(lessMotion:boolean):Preferences{system=lessMotion;store.set({prefs:{...now().prefs,lessMotion:decideMotion(now().prefs.motionRule,system)}});return now().prefs;},
  bind(bindings:Bindings){store.set({bindings});write(BINDINGS_KEY,bindings);},
  /** Takes the guidance of a running night whenever it has learned something. */
  learn(g:Guidance){if(!g.dirty)return;const guidance=sanitizeGuidance(JSON.parse(g.save()));store.set({guidance});write(GUIDANCE_KEY,guidance);},
  teachAgain(){const guidance=Guidance.forget(now().guidance);store.set({guidance});write(GUIDANCE_KEY,guidance);},
  found(note:string){if(now().archive.includes(note))return;const archive=[...now().archive,note];store.set({archive});write(ARCHIVE_KEY,archive);},
  /** What はじめる offers next time. A night played again is a visit, not a choice. */
  entered({stage,mode,replay}:Session){if(replay)return;const last={stage,mode};store.set({last,newcomer:false});write(LAST_KEY,last);},
  cleared(records:Records,road?:Road){
   const roads=!road||now().roads.includes(road)?now().roads:[...now().roads,road];store.set({records,roads});write(RECORDS_KEY,records);write(ROADS_KEY,roads);
  },
  /** The records as they lie on the shelf now: another tab may have cleared a night since this one was opened, and its lines are not to be written over. */
  reread():Remembered{const raw=read(RECORDS_KEY);if(raw)store.set({records:sanitizeRecords(raw)});return now();},
 /** How the sticks of an unknown pad lie, as its owner once showed. */
  calibration:(pad:string):unknown=>read('yukyo-pad:'+pad),
  calibrate(pad:string,mapping:PadMapping){write('yukyo-pad:'+pad,mapping);},
 };
}
export type PageMemory=ReturnType<typeof createMemory>;

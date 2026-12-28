import type {Device} from './input-device.ts';
import type {StageId} from './stage-profile.ts';
import type {PlayMode} from './play-mode.ts';
import type {Focus} from './focus.ts';
import type {PactId} from './pacts.ts';
import type {ActionId} from './bindings.ts';
/** Everything of the interface that a person could read out: words, whole seconds, stepped metres. What only an eye can
 * follow (angles, levels) goes over the motion bus. A field that changes more than twice a second is a bug. */
export type Phase='title'|'select'|'veil'|'ready'|'play'|'cards'|'pause'|'result'|'fault';
/** `busy` and `active` are whole seconds left; `struck`: given away in a pact. */
export type SealState={ready:boolean;busy:number;active:number;count:number|null;struck:boolean};
export type BeadCount={held:number;offered:number;need:number};
export type HandPart={glyph:ActionId|'move'|'look'}|{text:string};
export type HudState={
 phase:Phase;device:Device;stage:StageId;mode:PlayMode;textScale:1|1.25|1.5;full:boolean;
 beads:{blue:BeadCount;red:BeadCount;gold:BeadCount;unlocked:boolean};
 goal:{step:'explore'|'collect'|'offer'|'gate';title:string;detail:string};
 place:{kana:string;colour:'blue'|'red'|'gold';area:string;floor:0|1|2;tone:'blue'|'red'};
 /** `progress` is only 0 or 1 here (a hand is at work); its level is `MotionFrame.focus`. */
 focus:Focus|null;
 seals:{burst:SealState;stop:SealState;item:SealState&{kind:'bell'|'ward'};mirror:SealState};
 light:boolean;crouching:boolean;running:boolean;
 /** `held`: time stands still, or the pursuer was stunned by you. */
 threat:'none'|'gaze'|'search'|'chase'|'held';
 /** `incense` in 24 steps. */
 night:{state:'calm'|'warning'|'hunt'|'lull';phase:0|1|2;incense:number};
 marks:{torii:number|null;bundle:number;stairs:'up'|'down'|null;station:string|null;reading:{colour:'blue'|'red'|'gold';count:number;lean:number|null}|null;toll:boolean};
 rite:{seconds:number;breath:0|1|2|3}|null;
 stamina:{shown:boolean;empty:boolean};
 pacts:readonly {id:PactId;spent:boolean}[];
 notice:{key:string;rank:0|1|2|3;text:string}|null;
 hand:{kind:'reply'|'hint';parts:readonly HandPart[];done:boolean}|null;
 caught:readonly string[]|null;note:{id:string;clue:string|null}|null;intro:boolean;
 /** Bits of `hudView`. */
 view:number;
};
const seal=(count:number|null=null):SealState=>({ready:count===null||count>0,busy:0,active:0,count,struck:false});
export const INITIAL_HUD:HudState={
 phase:'title',device:'kbm',stage:'shrine',mode:'normal',textScale:1,full:false,
 beads:{blue:{held:0,offered:0,need:6},red:{held:0,offered:0,need:2},gold:{held:0,offered:0,need:1},unlocked:false},
 goal:{step:'collect',title:'',detail:''},
 place:{kana:'わ',colour:'blue',area:'',floor:0,tone:'blue'},focus:null,
 seals:{burst:seal(),stop:seal(),item:{...seal(0),kind:'bell'},mirror:seal(0)},
 light:true,crouching:false,running:false,threat:'none',night:{state:'calm',phase:0,incense:24},
 marks:{torii:null,bundle:0,stairs:null,station:null,reading:null,toll:false},
 rite:null,stamina:{shown:false,empty:false},pacts:[],notice:null,hand:null,caught:null,note:null,intro:false,view:0,
};
export type Store<T>={get():T;subscribe(fn:()=>void):()=>void;set(patch:Partial<T>):boolean};
type Plain=Record<string,unknown>;
const plain=(v:unknown):v is Plain=>!!v&&typeof v==='object';
/** The old value wherever nothing in it changed, also inside a changed parent: a component that selected `seals.stop`
 * must not render because `seals.burst` counts down. */
function settle(old:unknown,next:unknown):unknown{
 if(Object.is(old,next)||!plain(old)||!plain(next)||Array.isArray(old)!==Array.isArray(next))return Object.is(old,next)?old:next;
 const keys=Object.keys(next);let same=keys.length===Object.keys(old).length,out:Plain|null=null;
 for(const k of keys){
  const kept=settle(old[k],next[k]);
  if(!Object.is(kept,old[k])||!(k in old))same=false;
  // The caller's object is never written to: it may be the world's own.
  if(!Object.is(kept,next[k]))(out??=(Array.isArray(next)?[...next]:{...next}) as unknown as Plain)[k]=kept;
 }
 return same?old:out??next;
}
/** One notification per `set`, none for a patch that says nothing new. The shell may call it ten times a second. */
export function createStore<T extends object>(initial:T):Store<T>{
 let state=initial;const listeners=new Set<()=>void>();
 return {
  get:()=>state,
  subscribe(fn){listeners.add(fn);return()=>{listeners.delete(fn);};},
  set(patch){
   let next:T|null=null;
   for(const k in patch){const kept=settle(state[k],patch[k]);if(!Object.is(kept,state[k]))(next??={...state})[k]=kept as T[typeof k];}
   if(!next)return false;
   state=next;for(const fn of [...listeners])fn();return true;
  },
 };
}

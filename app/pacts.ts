import {BURST_RECHARGE} from './burst-recharge.ts';
import {BEAD_REQUIREMENTS} from './goal-rules.ts';
export type PactId='bolt'|'doll'|'seal'|'net';export type PactColour='blue'|'red';
export type Pact={id:PactId;colour:PactColour;name:string;gives:string;costs:string;small?:string};
/** 契り: something is won and something is given up, for the rest of the run. Always the same two per colour. */
export const PACTS:Readonly<Record<PactId,Pact>>={
 bolt:{id:'bolt',colour:'blue',name:'閂',gives:'閉めた襖が、影を四秒半とめる',costs:'開け放した襖は、影を呼ぶ'},
 doll:{id:'doll',colour:'blue',name:'形代',gives:'次に囚われても、何も落とさず祭壇で目覚める',costs:'いま、線香が六割燃える',small:'最後の夜には効かない'},
 seal:{id:'seal',colour:'red',name:'封じの閃',gives:'閃光を浴びた影は、その場で眠る',costs:'閃光は四十秒に一度'},
 net:{id:'net',colour:'red',name:'札の結界',gives:'御札を四枚まで張れる。歩く影も縛り、燃えても手に戻る',costs:'閃光を失う'},
};
/** The doll is paid for once, on the night clock, so its price is not an effect that lasts. */
export const DOLL_BURN=.6;
export type PactEffects={doorHold:number|null;openDoorCalls:boolean;doll:boolean;burstSleeps:boolean;burstSealed:boolean;burstRecharge:number;wardCap:number;wardReturn:number;wardBindsPatrol:boolean};
/** `doorHold` null keeps the ordinary delays of openPursuedDoor; `wardReturn` 0 means a burnt ward is gone. */
export const NO_PACT:PactEffects=Object.freeze({doorHold:null,openDoorCalls:false,doll:false,burstSleeps:false,burstSealed:false,burstRecharge:BURST_RECHARGE,wardCap:2,wardReturn:0,wardBindsPatrol:false});
/** The last night takes back what would switch its pursuer off; prices that shape the tools stay. */
export function pactEffects(bound:readonly {id:PactId;spent:boolean}[],finale:boolean):PactEffects{
 if(!bound.length)return NO_PACT;
 const e={...NO_PACT};
 for(const {id,spent} of bound){
  if(id==='bolt'){if(!finale){e.doorHold=4.5;e.openDoorCalls=true;}}
  else if(id==='doll')e.doll=!spent&&!finale;
  else if(id==='seal'){e.burstSleeps=!finale;e.burstRecharge=finale?20:40;}
  else if(id==='net'){e.wardCap=4;e.wardReturn=30;e.wardBindsPatrol=true;e.burstSealed=true;}
 }
 return e;
}
export type PactAsk={colour:PactColour;cards:readonly [Pact,Pact]};
const ASKS:Readonly<Record<PactColour,PactAsk>>={blue:{colour:'blue',cards:[PACTS.bolt,PACTS.doll]},red:{colour:'red',cards:[PACTS.seal,PACTS.net]}};
const COLOURS=['blue','red'] as const;
/** Offered beads of a colour at which the altar asks. */
export const PACT_AT:Readonly<Record<PactColour,number>>={blue:2,red:1};
const whole=(n:number)=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
/** Which pacts are bound, what the altar is asking now, and what it has already said. */
export class PactBook{
 private entries:readonly {id:PactId;spent:boolean}[]=[];private queue:PactColour[]=[];private asked=new Set<PactColour>();private summoned=new Set<PactColour>();
 /** A new array after every change, so that a view can compare by identity. */
 get bound(){return this.entries;}
 get ask():PactAsk|null{return this.queue.length?ASKS[this.queue[0]]:null;}
 /** Totals on the altar after an offering. `open`: no question now (the gate unlocked, a finale runs).
  * The threshold counts as passed all the same: a later bead of that colour is not its first time. */
 offered(o:{blue:number;red:number},open:boolean){
  for(const c of COLOURS)if(whole(o[c])>=PACT_AT[c]&&!this.asked.has(c)){this.asked.add(c);if(!open)this.queue.push(c);}
 }
 /** The colour whose question the held beads would bring, once per colour. An offering that would open the gate brings none;
  * gold alone opens it, and an open gate asks nothing any more. */
 possible(held:{blue:number;red:number;gold?:number},offered:{blue:number;red:number;gold?:number}):PactColour|null{
  if(whole(held.gold??0)+whole(offered.gold??0)>0||COLOURS.some(c=>whole(held[c])+whole(offered[c])>=BEAD_REQUIREMENTS[c]))return null;
  for(const c of COLOURS)if(!this.asked.has(c)&&!this.summoned.has(c)&&whole(held[c])>0&&whole(held[c])+whole(offered[c])>=PACT_AT[c]){this.summoned.add(c);return c;}
  return null;
 }
 /** null declines. False: nothing was asked, or the card belongs to the other colour. */
 answer(id:PactId|null){
  const colour=this.queue[0];if(!colour||id!==null&&PACTS[id]?.colour!==colour)return false;
  this.queue.shift();if(id!==null)this.entries=[...this.entries,{id,spent:false}];return true;
 }
 spend(id:PactId){if(this.entries.some(b=>b.id===id&&!b.spent))this.entries=this.entries.map(b=>b.id===id?{id,spent:true}:b);}
 reset(){this.entries=[];this.queue=[];this.asked.clear();this.summoned.clear();}
}

import {collectItems} from './item-bag.ts';
import {beadWithin,collectMagatama,spendBeads,type Bead} from './magatama.ts';
import type {RunProgress} from './run-progress.ts';
import type {RunNight} from './run-night.ts';
import {apart,type Moment,type Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import {segmentBlocked} from './shrine-gameplay.ts';
import type {Beads} from './world-contract.ts';
/** Metres within which a hand reaches the gold, and within which a note is picked up in passing. */
const GOLD_REACH=1.7,NOTE_REACH=1.4;
const NONE:Beads={blue:0,red:0,gold:0};
/** What lies about to be found: beads, notes, tools, mirrors. */
export function createFinds({camera,beads,notes,itemPickups,mirrors,cues,search}:Place,now:Moment,run:RunProgress,night:RunNight,tools:Tools){
  const held={...NONE},touched:Bead[]=[];let recovering={...NONE},goldTouched=false,finaleBegan=false;
  /** The beads in hand, counted anew into one object. */
  const inHand=()=>{held.blue=held.red=held.gold=0;for(const b of beads)if(b.collected&&!b.offered)held[b.color]++;return held;};
  const clear=(b:Bead)=>!segmentBlocked(camera.position,b.position,now.walls);
  /** The gold wants a hand, for it begins the last night. Once it has been held, or once that night has come, it is a bead like any other. */
  const byFoot=(b:Bead)=>b.color!=='gold'||!!b.dropped||now.mode==='gallery'||finaleBegan;
  const touch=(b:Bead)=>{
    if(byFoot(b)){touched.push(b);return true;}
    if(!goldTouched&&clear(b)){goldTouched=true;cues.push({kind:'gold-touch'});}
    return false;
  };
  const took=(b:Bead)=>{run.pickup(b.color);night.pickup(b.color);cues.push({kind:'pickup',color:b.color});search.took(b);};
  /** The gold that waits for a hand, if it is near and in front. */
  const goldInReach=()=>{const b=beadWithin(beads,'gold',camera.position,camera.rotation.y,now.elevation,now.walls,GOLD_REACH);return b&&!byFoot(b)?b:null;};
  const stepBeads=()=>{
    touched.length=0;if(!collectMagatama(beads,camera.position,now.elevation,now.walls,touch))return;
    let recovered=0;
    for(const b of touched)if(b.collected){if(b.dropped){b.dropped=false;recovered++;recovering[b.color]++;}else took(b);}
    if(!recovered)return;
    cues.push({kind:'recover',count:recovered,...recovering});if(!beads.some(b=>b.dropped&&!b.collected))recovering={...NONE};
  };
  return {
    inHand,
    get dropped(){let n=0;for(const b of beads)if(b.dropped&&!b.collected)n++;return n;},
    /** One of the beads that fell with the visitor and still lie there. */
    get bundle():Bead|null{for(const b of beads)if(b.dropped&&!b.collected)return b;return null;},
    get goldInReach(){return goldInReach()!==null;},
    takeGold(){const b=goldInReach();if(!b)return false;b.collected=true;took(b);return true;},
    spend(used:Beads){spendBeads(beads,used);},
    step(){
      if(mirrors.collect(camera.position,now.elevation,now.walls))cues.push({kind:'mirror-pickup'});
      for(const item of collectItems(itemPickups,tools.bag,camera.position,now.elevation,now.walls))cues.push({kind:'item',action:'pickup',item});
      for(const n of notes)if(!n.collected&&Math.abs(n.floor-now.elevation)<.6&&apart(n.position,camera.position)<NOTE_REACH&&!segmentBlocked(camera.position,n.position,now.walls)){
        // What is scribbled in its margin depends on how many were found before it.
        const clue=search.noted(n);n.collected=true;cues.push({kind:'note',id:n.id,...clue?{clue:clue.text}:{}});
      }
      stepBeads();
    },
    finaleBegan(){finaleBegan=true;},
    /** The bundle fell anew: what was gathered up of the last one no longer counts. */
    fell(){recovering={...NONE};},
    reset(){recovering={...NONE};goldTouched=finaleBegan=false;for(const p of itemPickups)p.collected=false;},
  };
}
export type Finds=ReturnType<typeof createFinds>;

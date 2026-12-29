import {DOLL_BURN,PactBook,pactEffects,type PactAsk,type PactId} from './pacts.ts';
import type {RunDoors} from './run-doors.ts';
import type {Finds} from './run-finds.ts';
import type {RunNight} from './run-night.ts';
import type {Moment,Place} from './run-state.ts';
import type {Tools} from './run-tools.ts';
import type {Beads} from './world-contract.ts';
const any=(b:Beads)=>b.blue>0||b.red>0||b.gold>0;
/** The altar: it takes beads, and it asks for more than beads. `asks` switches the pacts off for good. */
export function createAltar({camera,goal,enemies,cues,signals}:Place,now:Moment,{hands,finds,night,tools}:{hands:RunDoors;finds:Finds;night:RunNight;tools:Tools},asks:boolean){
  const book=new PactBook(),given={blue:0,red:0,gold:0};
  const onAltar=()=>{given.blue=goal.blueOffered;given.red=goal.redOffered;given.gold=goal.goldOffered;return given;};
  /** Everything a pact changes is set here, once per change instead of once per step. */
  const sync=()=>{now.fx=pactEffects(book.bound,!!enemies.finalKind);tools.adopt();hands.adopt();};
  const asked=()=>{if(book.ask)cues.push({kind:'pact',act:'ask'});};
  const answer=(id:PactId|null)=>{
    if(!book.answer(id))return;
    if(id===null){night.clock.renew();cues.push({kind:'pact',act:'declined'});}
    else{
      sync();if(id==='doll')night.clock.burn(DOLL_BURN);if(id==='net')tools.bag.grant('ward',2);
      cues.push({kind:'pact',act:'bound',id});
    }
    asked();
  };
  /** What the page shows while a question is open. One object. */
  const card={get ask():PactAsk|null{return book.ask;},answer};
  /** One press hands over everything that brings the gate nearer. */
  const offerAll=():Beads=>{
    const used={blue:0,red:0,gold:0};
    for(;;){const part=goal.offer(finds.inHand());if(!any(part))return used;finds.spend(part);used.blue+=part.blue;used.red+=part.red;used.gold+=part.gold;}
  };
  return {
    sync,card,get bound(){return book.bound;},
    get inReach(){return now.mode!=='gallery'&&goal.nearAltar(camera.position,camera.rotation.y,now.elevation,now.walls);},
    /** Whether it has a word for the hand: while beads are in it, and before the first offering, when a visitor may ask what it is for. */
    get empty(){return !any(finds.inHand());},
    get calls(){return !goal.riteActive&&this.inReach&&(any(finds.inHand())||!goal.unlocked&&!any(onAltar()));},
    /** True when it took anything. */
    offer(){
      const had={...onAltar()},used=offerAll();
      if(any(used)){
        signals.offered?.(had,used);cues.push({kind:'offer',unlocked:goal.unlocked,...goal.riteActive?{rite:true}:{}});if(night.purify(used))cues.push({kind:'purify'});
        if(asks){book.offered(onAltar(),goal.unlocked||!!enemies.finalKind);asked();}
        return true;
      }
      // Once the gate is open the altar still takes spare beads, for score alone.
      const extra=goal.offerSurplus(finds.inHand());if(!any(extra))return false;
      finds.spend(extra);cues.push({kind:'offer',unlocked:true,surplus:true});return true;
    },
    /** The altar stirs as soon as the beads in hand would bring its question. */
    step(){if(asks&&now.mode!=='gallery'&&!enemies.finalKind&&book.possible(finds.inHand(),onAltar()))cues.push({kind:'pact',act:'possible'});},
    /** The doll has fallen in the visitor's place. */
    spendDoll(){book.spend('doll');cues.push({kind:'pact',act:'spent',id:'doll'});},
    reset(){book.reset();sync();},
  };
}
export type Altar=ReturnType<typeof createAltar>;

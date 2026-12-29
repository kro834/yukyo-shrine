/** Where the work on a world stands when one of its named steps is reached, as a share of the whole, and how many smaller
 * steps follow until the next name in this list. Processor time, middle of all nine stages; single ones stray from it by up
 * to a fifth, because one is rich in rooms and the next in bare rock. */
const COURSE:Readonly<Record<string,{at:number;steps:number}>>={
  start:{at:.01,steps:200},land:{at:.045,steps:200},cells:{at:.075,steps:13500},rooms:{at:.395,steps:150},storeys:{at:.44,steps:1860},
  batch:{at:.53,steps:130},fields:{at:.565,steps:2},dynamics:{at:.57,steps:26},enemies:{at:.58,steps:25},lanterns:{at:.59,steps:22},
  doors:{at:.615,steps:440},figures:{at:.83,steps:2},air:{at:.84,steps:280},lamps:{at:.94,steps:360},rite:{at:.985,steps:9},beads:{at:.995,steps:6},
};
const PARTS=Object.keys(COURSE);
/** Does a piece of work that comes in steps all at once: for whoever cannot wait, and for tests. */
export function atOnce<T>(work:Generator<unknown,T>):T{for(;;){const step=work.next();if(step.done)return step.value;}}
/** Turns the steps of a build into a share that never goes back. */
export class BuildProgress{
  /** The named step that was reached last. */
  part='start';
  private taken=0;
  step(name:string|undefined|void){if(name&&PARTS.indexOf(name)>PARTS.indexOf(this.part)){this.part=name;this.taken=0;}else this.taken++;}
  get share(){
    const {at,steps}=COURSE[this.part],next=COURSE[PARTS[PARTS.indexOf(this.part)+1]]?.at??1,done=this.taken/steps;
    // A house richer than others takes more steps than the list says: the last tenth is never quite used up, so that the bar creeps on.
    return at+(next-at)*(done<.9?done:1-.01/(done-.8));
  }
}

/** Where the work on a world stands when one of its named steps is reached, as a share of the whole, and how many smaller
 * steps follow until the next name in this list. Processor time, middle of all nine stages; single ones stray from it by up
 * to a fifth, because one is rich in rooms and the next in bare rock. */
const COURSE:Readonly<Record<string,{at:number;steps:number}>>={
  start:{at:.01,steps:15200},
  batch:{at:.56,steps:110},fields:{at:.61,steps:1},dynamics:{at:.615,steps:3},enemies:{at:.635,steps:8},lanterns:{at:.645,steps:17},
  doors:{at:.66,steps:440},figures:{at:.835,steps:1},air:{at:.845,steps:190},lamps:{at:.95,steps:350},rite:{at:.985,steps:1},beads:{at:.995,steps:4},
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

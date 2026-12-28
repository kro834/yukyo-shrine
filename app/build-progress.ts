/** Where the work on a world stands when one of its named steps is reached, as a share of the whole, and how many smaller
 * steps follow until the next name in this list. Processor time in a browser, middle of six stages; single stages stray
 * from it by up to a quarter, because one is rich in rooms and the next in bare rock. */
const COURSE:Readonly<Record<string,{at:number;steps:number}>>={
  start:{at:.02,steps:13100},batch:{at:.67,steps:260},dynamics:{at:.73,steps:2},enemies:{at:.76,steps:14},figures:{at:.87,steps:1},lamps:{at:.96,steps:4},
};
const PARTS=Object.keys(COURSE);
/** Turns the steps of a build into a share that never goes back. */
export class BuildProgress{
  /** The named step that was reached last. */
  part='start';
  private taken=0;
  step(name:string|undefined){if(name&&PARTS.indexOf(name)>PARTS.indexOf(this.part)){this.part=name;this.taken=0;}else this.taken++;}
  get share(){
    const {at,steps}=COURSE[this.part],next=COURSE[PARTS[PARTS.indexOf(this.part)+1]]?.at??1;
    return at+(next-at)*Math.min(1,this.taken/steps);
  }
}

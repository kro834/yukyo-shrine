import {UPPER_HEIGHT} from './annex.ts';
import type {Obstacle} from './movement.ts';
import type {Moment,Place} from './run-state.ts';
import {combineObstacles} from './spatial.ts';
import {floorBand} from './vertical-layout.ts';
const NO_MACHINES:Obstacle[]=[];
/** What stands in the way, by storey and by who walks: walls, shut doors, the sealed gate, machines. */
export function createGround({obstacles,upperFixed,thirdFixed,enemyWalls,doors,enemies,goal,circus}:Place,now:Moment){
  // Whoever rides the cart is not stopped by it.
  const machinery=()=>circus?.blockers()??NO_MACHINES,boarded=()=>circus?.blockers(!circus.riding)??NO_MACHINES;
  let leaves=doors.blockers(),upperLeaves=doors.blockers(UPPER_HEIGHT),seal=goal.blockers(),machines=machinery(),cart=boarded();
  // The walls stay a list of their own: a door that opens must not make anybody index the whole house anew.
  let shut=[...leaves,...seal];
  const forVisitor=()=>combineObstacles(obstacles,shut,cart),forMasks=()=>combineObstacles(enemyWalls,shut,machines),forUpper=()=>combineObstacles(upperFixed,upperLeaves);
  let visitor=forVisitor(),masks=forMasks(),upper=forUpper();
  const here=()=>now.elevation>9.3?thirdFixed:now.elevation>4.5?upper:visitor;
  enemies.setMechanismBlockers(machines);now.walls=here();
  return {
    /** Takes in whatever has moved since the last call; true when a door has opened or shut. */
    refresh(){
      const l=doors.blockers(),u=doors.blockers(UPPER_HEIGHT),s=goal.blockers(),m=machinery(),c=boarded(),doorMoved=l!==leaves||u!==upperLeaves,changed=l!==leaves||s!==seal;
      if(changed){leaves=l;seal=s;shut=[...l,...s];}
      if(changed||c!==cart){cart=c;visitor=forVisitor();}
      if(changed||m!==machines){machines=m;masks=forMasks();enemies.setMechanismBlockers(m);}
      if(u!==upperLeaves){upperLeaves=u;upper=forUpper();}
      now.walls=here();return doorMoved;
    },
    /** The ground floor as the visitor and as the masks meet it, and the storeys above, which are the same for both. */
    get visitor(){return visitor;},get masks(){return masks;},get upper(){return upper;},third:thirdFixed,
    /** The storey the visitor belongs to, also half way up a stair. */
    get storey(){return floorBand(now.elevation);},
    /** Walls alone, for a hand that reaches for a door and for a mask that opens one. */
    fixed:(level:number)=>level>9?thirdFixed:level>4?upperFixed:obstacles,
    maskFixed:(floor:number)=>floor>9.3?thirdFixed:floor>4.5?upperFixed:enemyWalls,
  };
}
export type Ground=ReturnType<typeof createGround>;

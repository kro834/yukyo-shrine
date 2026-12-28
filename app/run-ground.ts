import {UPPER_HEIGHT} from './annex.ts';
import type {Obstacle} from './movement.ts';
import type {Moment,Place} from './run-state.ts';
import {combineObstacles} from './spatial.ts';
import {floorBand} from './vertical-layout.ts';
const NO_MACHINES:Obstacle[]=[];
/** What stands in the way, by storey and by who walks: walls, shut doors, the sealed gate, machines. */
export function createGround({obstacles,upperFixed,thirdFixed,enemyWalls,doors,enemies,goal,circus,works,movers}:Place,now:Moment){
  // Whoever rides the cart is not stopped by it.
  const machinery=()=>circus?.blockers()??NO_MACHINES,boarded=()=>circus?.blockers(!circus.riding)??NO_MACHINES;
  // One list for two sources: a new one only when either of them has changed, because everybody compares lists by identity.
  const merged=()=>{let a=NO_MACHINES,b=NO_MACHINES,both=NO_MACHINES;return (c:Obstacle[],d:Obstacle[])=>{if(c!==a||d!==b){a=c;b=d;both=!d.length?c:!c.length?d:[...c,...d];}return both;};};
  const forLegs=merged(),forChase=merged(),forSmall=merged(),gates=(who:'visitor'|'masks'|'small')=>works?.gates(who)??NO_MACHINES;
  let leaves=doors.blockers(),upperLeaves=doors.blockers(UPPER_HEIGHT),seal=goal.blockers(),machines=forChase(machinery(),gates('masks')),cart=forLegs(boarded(),gates('visitor'));
  // The walls stay a list of their own: a door that opens must not make anybody index the whole house anew.
  let shut=[...leaves,...seal];
  // The leaves of the house are one list for as long as it stands, and their boxes move by themselves: a leaf that slides for half
  // a second would otherwise put thousands of walls together anew in every step of it.
  const leaf=movers?.walls??NO_MACHINES;enemies.leaves=leaf;
  const forVisitor=()=>combineObstacles(obstacles,shut,cart,leaf),forMasks=()=>combineObstacles(enemyWalls,shut,machines,leaf),forUpper=()=>combineObstacles(upperFixed,upperLeaves);
  let visitor=forVisitor(),masks=forMasks(),upper=forUpper();
  const here=()=>now.elevation>9.3?thirdFixed:now.elevation>4.5?upper:visitor;
  const tell=()=>{const m=forSmall(machinery(),gates('small'));enemies.lowWalls=combineObstacles(enemyWalls,shut,m,leaf);enemies.setMechanismBlockers(machines,m);};
  tell();now.walls=here();
  return {
    /** Takes in whatever has moved since the last call; true when a door has opened or shut. */
    refresh(){
      const l=doors.blockers(),u=doors.blockers(UPPER_HEIGHT),s=goal.blockers(),m=forChase(machinery(),gates('masks')),c=forLegs(boarded(),gates('visitor')),doorMoved=l!==leaves||u!==upperLeaves,changed=l!==leaves||s!==seal;
      if(changed){leaves=l;seal=s;shut=[...l,...s];}
      if(changed||c!==cart){cart=c;visitor=forVisitor();}
      if(changed||m!==machines){machines=m;masks=forMasks();tell();}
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

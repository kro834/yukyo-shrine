import type {Kit} from '../build-kit.ts';
import type {Obstacle,Position} from '../movement.ts';
import type {StageId} from '../stage-profile.ts';
import type {SightDoor,SightWall} from '../sightlines.ts';
import type {Cell,Room} from '../shrine-layout.ts';

export type KindId='court'|'taiko'|'butai'|'shoro'|'sazae'|'yane'|'rinzo'|'azekura'|'suisha'|'grand'|'narabi'|'hoist';
export type Dir=0|1|2|3;                                  // 0 east, 1 south, 2 west, 3 north
export type Edge='wall'|'lattice'|'rail';                 // maxY 3.4 / .95 / .95
export type CellAt=readonly [i:number,j:number];
/** Cell of the structure and the side it opens on. */
export type Mouth=readonly [i:number,j:number,to:Dir];
/** Heights of the drawn floor over one cell. winder: comes in by `from`, leaves by `to`, hinge = the corner they share. */
export type Shape={k:'flat';h:number}|{k:'ramp';to:Dir;h0:number;h1:number}|{k:'winder';from:Dir;to:Dir;h0:number;h1:number}
  |{k:'arch';axis:0|1;length:number;crest:number}|{k:'hip';eave:number;pitch:number;half:number;cx:number;cz:number};
/** low: crouch only (value = clear height); hush: factor on the noise of steps; loud: steps count as running; wade: factor on pace;
 * lookout: seconds to stand still; reserved: nothing may be placed, wake or live here. low, wade and gate cells are always reserved. */
export type ZoneKind='low'|'hush'|'loud'|'wade'|'lookout'|'reserved';
export type Zone={kind:ZoneKind;value:number;/** counts only while `Rule.state()` is one of these; absent: always */states?:readonly number[];rects:readonly (readonly [x1:number,z1:number,x2:number,z2:number])[]};
/** A way with no return: lean against `edge` for `hold` seconds or press; the runtime moves the body, no gate opens. */
export type DropSpec={edge:readonly [x:number,z:number,out:Dir,width:number];to:readonly [x:number,z:number];hold:number;fall:number;
  stagger:number;noise:number;prompt:string;/** may a chasing mask on the heels follow */carries:boolean};
/** One footprint variant. rows: 'o' floor, '#' body, 'v' landing, ' ' nothing. */
export type Plan={rows:readonly string[];mouths:readonly Mouth[];need:number;/** stepping cells a mouth may add */stub:0|1|2|3;turns:readonly number[];
  shut:readonly (readonly [CellAt,CellAt,Edge])[];/** closing of open edges per cell, default 'wall' */outer:(i:number,j:number,to:Dir)=>Edge;
  /** by "i,j", default flat 0 */lifts:Readonly<Record<string,Shape>>;boxes:readonly Obstacle[];/** moving collision per state, local */gates:readonly (readonly Obstacle[])[];
  /** gates only for a standing visitor / only for masks */crawl?:readonly Obstacle[];/** Cloth in a mouth: stops eyes and lamps, never a body, and hangs aside while somebody is within `near` metres of it. */cloth?:readonly {mouth:number;near:number}[];zones:readonly Zone[];drop?:DropSpec;
  /** least walk round between two mouths, longest one, in cells */gain:number;within?:number;water?:boolean};
export type Tris={high:number;phone:number;/** above 4.5 m, High */crown:number};
export type Kind={id:KindId;name:(stage:StageId)=>string;plans:readonly Plan[];/** 0 switches the kind off without moving any other */max:number;
  top:number;underDeck:boolean;tris:Tris;/** 12 × 12 cells of 1 px, for the ink map */mark:(stage:StageId)=>readonly string[];
  /** yields at least every 1,500 triangles */build:(kit:Kit,p:Placed,skin:Skin)=>Generator<void>;
  movers?:(p:Placed,skin:Skin)=>readonly MoverSpec[];rule?:(p:Placed,ctx:RuleContext)=>Rule};
export type Skin={stage:StageId;fine:boolean;random:()=>number};
export type Placed={index:number;kind:KindId;plan:Plan;name:string;/** world cell of (0,0) and quarter turns, >=4 mirrored */x:number;z:number;turn:number;
  centre:Position;/** world cells, same order as local */cells:readonly {x:number;z:number;i:number;j:number;floor:boolean}[];
  mouths:readonly {cell:CellAt;lane:CellAt;stub:readonly CellAt[];to:Dir}[];/** longest way round between mouths, metres */way:number;
  sector:number;top:number;/** false: dressed as on a phone, to keep the world inside its budget */fine?:boolean;/** Height of the terrace it stands on, where the land is made of terraces. */level?:number;point:(u:number,v:number)=>Position;local:(x:number,z:number)=>Position;box:(o:Obstacle)=>Obstacle};
export type MoverSpec={part:'beam'|'lathe';key:'wood'|'red'|'gold'|'steel';size:readonly [number,number,number];group:string};
/** What a kind may do while the night runs. No kind sees enemies, scene or camera directly. */
export type RuleContext={random:()=>number;hear:(at:Position,o:{radius:number;limit:number;cause:'drum'|'leap'|'hoist'|'sluice'})=>void;
  strike:(at:Position)=>boolean;rest:(seconds:number)=>void;power:(lamp:string,candela:number,seconds:number)=>void;cue:(name:StructureCue,at:Position)=>void;
  say:(line:string,oncePerRun?:boolean)=>void;masksNear:(at:Position,metres:number)=>number;phase:()=>0|1|2};
export type StructureCue='drum-turn'|'drum-pawl'|'rope'|'log'|'leap'|'splash'|'tile'|'hollow'|'creak'|'cord'|'hoist-up'|'hoist-crash'|'kon';
export type Rule={state:()=>number;prompt?:(p:Position,floor:number)=>string;use?:(p:Position,floor:number)=>boolean;
  step?:(dt:number,p:Position,floor:number)=>Ride|null;toll?:(count:1|2|3)=>void;pose?:(group:string,out:Float32Array)=>void;reset?:()=>void;
  /** The pursuers know the house from now on; ropes are tied up by the runtime. */finale?:()=>void};
export type Ride={x:number;y:number;z:number;floor:number;done:boolean};
export type StructurePlan={stage:StageId;seed:number;placed:readonly Placed[];/** world cells to add to the layout */cells:readonly {x:number;z:number;h:number;structure:number}[];
  joined:(ax:number,az:number,bx:number,bz:number)=>boolean;reserved:(x:number,z:number)=>boolean;tris:number;
  /** Everything of the structures a body meets, but for the gates: closed edges and `Plan.boxes`, in world metres. */boxes:readonly Obstacle[];
  /** Closed edges that also stop eyes and light. */walls:readonly SightWall[];
  /** Which structure stands on a world cell, its body and its stepping cells included; -1 for none. */at:(x:number,z:number)=>number};
/** What look.ts reads of the finished layout. */
export type LayoutView={cells:readonly Cell[];grid:ReadonlyMap<string,Cell>;courts:readonly {x:number;z:number}[]};

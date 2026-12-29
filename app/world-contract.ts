/** What the parts of one world promise each other. The rules decide, the search remembers what the visitor has found out,
 * the view draws, the page shows. Types only: nothing here runs. */
import type {TakeSlots} from './relics/hand.ts';
import type {CaptureCause} from './capture-cause.ts';
import type {CrossingLanterns,Reading,Site} from './crossing-lanterns.ts';
import type {GlowDoor} from './dark-sight.ts';
import type {AltarState} from './goal-mesh.ts';
import type {HudWorld} from './hud-sample.ts';
import type {MapSource} from './ink-map.ts';
import type {ItemKind} from './item-bag.ts';
import type {NightBreath} from './lamp-fate.ts';
import type {Bead} from './magatama.ts';
import type {Obstacle,Position} from './movement.ts';
import type {NoteClue} from './note-clues.ts';
import type {NotePickup} from './note-mesh.ts';
import type {PactAsk,PactId} from './pacts.ts';
import type {PlayMode} from './play-mode.ts';
import type {OmenId} from './run-omens.ts';
import type {MoodInput} from './screen-mood.ts';
import type {WorldCue} from './world-cues.ts';

export type Beads={blue:number;red:number;gold:number};
export type Tint=readonly [number,number,number];

/** What the picture must hear in the moment it happens. Everything else it reads when it draws. */
export type Signals={
  burst?:(hits:number)=>void;
  /** 0–1: lamplight a little above a floor, for the director, who lets a mask cross it. Nobody answers where there is no picture. */
  lit?:(at:Position,floor:number)=>number;
  mode?:(mode:PlayMode)=>void;
  /** Whether a cell of the ground floor, by its middle in metres, is in the picture. Nobody answers where there is no picture. */
  seen?:(x:number,z:number)=>boolean;
  /** One lamp of the house, by its index in `House.lamps`: the share of its own power it goes to within `seconds`. */
  lamp?:(id:number,share:number,seconds:number)=>void;
  /** One crossing lantern, by the index of its site. */
  lantern?:(site:number,light:{power:number;color:Tint},seconds:number)=>void;
  /** Beads leave the hand for the altar: what lay there before, and what comes. */
  offered?:(had:Beads,used:Beads)=>void;
};

/** One step as the search sees it. The rules own one such object and fill it anew each step. */
export type SearchStep={
  /** `dt` drives hands and eyes; `liveDt` everything that stands still while time is stopped. */
  dt:number;liveDt:number;
  position:Position;yaw:number;elevation:number;
  /** What the visitor bumps into on this storey. */
  walls:Obstacle[];
  torch:boolean;running:boolean;/** 0–1: how far the visitor wants to walk. */move:number;
  /** Hunted, hit or caught right now: a flame that is being lit goes out. */
  struck:boolean;
  finale:boolean;gallery:boolean;
  night:NightBreath;
  /** How many masks may still answer a call. */
  hearers:number;
  /** First night, and no shadow has been met yet: nobody is called to a lantern. */
  untaught?:boolean;
};
/** Looking for things in the dark: crossing lanterns, lamps that go out, eyes that adapt, doors that glow, the carried map. */
export interface Search{
  readonly sites:readonly Site[];
  readonly lanterns:CrossingLanterns;
  /** 0–1: how far the eyes have got used to the dark. */
  readonly eyes:number;
  readonly glow:{readonly doors:readonly GlowDoor[];readonly data:Float32Array;readonly count:number};
  /** How bright all lamps of the house burn together, 1 at dusk. Replaces the gain of `nightLook`. */
  readonly breath:number;
  /** Lamps of the house that are out, by index. */
  readonly dead:ReadonlySet<number>;

  // One step, in this order (specification §8.2).
  /** After the rides, before the steps are heard. How well the visitor can be seen: 0, .3 or 1. */
  expose(s:SearchStep):number;
  /** After the doors have moved: glowing gaps, rooms read through them, ink, glances. */
  look(s:SearchStep,doorMoved:boolean):void;
  /** After the pickups, before the finale check: flames, the calls they send out, lamps that go out, the common breath. */
  burn(s:SearchStep):void;

  // What the rules tell it.
  /** A bead was taken for the first time. */
  took(b:Bead):void;
  /** A note is being picked up; call before it counts as collected. */
  noted(n:NotePickup):NoteClue|null;
  /** The bell has rung and calls a hunt to a spot; null when that hunt is over. */
  tolled(at:Position|null,height?:number):void;
  finale(from:Position):void;
  captured():void;
  reset(mode:PlayMode,omens:readonly OmenId[]):void;

  // What hand and page ask for.
  /** The lantern in reach, as `pickFocus` wants it. */
  lantern(s:Pick<SearchStep,'position'|'yaw'|'elevation'|'walls'|'finale'>):{id:string;again:boolean;progress:number}|null;
  /** Holds a light to it. */
  kindle():void;
  place(p:Position,elevation:number):{kana:string;colour:'blue'|'red'|'gold';floor:0|1|2};
  /** What the lantern of the visitor's own district says. */
  reading(p:Position):Reading|null;
  /** The line under the goal while beads are being looked for. */
  line(p:Position,elevation:number,elapsed:number):string;
  clue(note:string):NoteClue|null;
  /** The visitor has looked round from a high place. */
  survey(at:Position):void;
  /** The rule of a structure turns a lamp down or up; one that is off gives nobody away. */
  power(lamp:number,on:boolean):void;
  map():MapSource|null;
}

/** What the picture reads from the rules in every frame. */
export type RulesView={
  readonly elevation:number;collision():Obstacle[];
  /** Milliseconds in which time was running. */
  readonly environmentTime:number;
  readonly mode:PlayMode;
  /** How much thicker the night has made the air. */
  readonly fogScale:number;
  readonly hour:{readonly phase:0|1|2;readonly finale:boolean};
  /** Nobody hunts, not even at the call of the bell: the picture may take time for itself. */
  readonly calm:boolean;
  /** The danger as the visitor knows it. Never the true distance of a mask behind a wall: the edge of the picture would tell. */
  readonly danger:{readonly state:MoodInput['state'];readonly gaze:number;readonly distance:number|null};
  /** One reused object. */
  altar():AltarState;
  readonly omens:readonly OmenId[];
};
/** What the page knows and the picture needs. */
export type ViewNow={
  /** Where the interface keeps what is picked up; without it a thing fades where it hung. */slots?:TakeSlots;
  menu?:boolean;reducedMotion?:boolean;softFlash?:boolean;
  /** The map is in the hands: the lamp points at the paper, and less of it reaches the house. */
  map?:boolean;
  /** Seconds since the heart was last heard; null while it is silent. */
  beatAge?:number|null;
  /** 0–1: how much the torch follows the steps; and the phase of the step in radians. */
  sway?:number;stride?:number;
};

export type PressResult='mechanism'|'offer'|'gold'|'lantern'|'door'|'nothing'|'nothing-to-offer'|'gate-open'|'hold-the-ring';
export type ItemResult='thrown'|'placed'|'noBell'|'noWard'|'ramp'|'near'|'full'|'riding'|'blocked';
/** What the page may do to a run, beside everything the HUD reads. */
export type RunControls={
  /** 使う: acts on `focus()`, begins a lantern, offers everything held, takes the gold. */
  press():PressResult;
  /** 使う stays down. */
  hold(down:boolean):void;
  /** Without a kind the tool that helps now. */
  useItem(kind?:ItemKind):ItemResult;
  /** `v` in m/s, seen from the view (x right, z back); same collision, posture and breath as `move`. */
  travel(v:Position,heading:number,running:boolean,dt:number):{x:number;y:number;z:number;running:boolean};
  move(x:number,z:number,yaw:number,sprint:boolean,dt:number):{x:number;y:number;z:number;running:boolean};
  /** Radians by which a machine has turned the visitor since the last question. */
  takeTurn?():number;
  canRun():boolean;resetHands():void;/** `on`: a held key says which way it goes; without it the posture changes. */toggleCrouch(on?:boolean):boolean;
  /** True when the visitor was caught in this step. */
  step(dt:number):boolean;
  burst():number|null;stopTime():boolean;useMirror():boolean;
  /** Before `setMode`. */
  setView(o:{firstNight:boolean;textScale:number;lessMotion:boolean;softFlash:boolean}):void;
  setMode(mode:PlayMode,opts?:{omens?:readonly OmenId[]}):void;
  drainCues():WorldCue[];
  mapSource():MapSource|null;
  pact():{ask:PactAsk|null;answer(id:PactId|null):void};
  captureReport():{dropped:number;scattered:number;cause:CaptureCause;items:boolean};
  readonly riding:boolean;readonly seed:number;
};
/** The whole run as the page sees it. */
export type Run=HudWorld&RunControls;

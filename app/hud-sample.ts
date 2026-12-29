import {LIGHT_ONE} from './districts.ts';
import type {Device} from './input-device.ts';
import type {StageId} from './stage-profile.ts';
import type {PlayMode} from './play-mode.ts';
import type {Focus} from './focus.ts';
import type {Known} from './known-threat.ts';
import type {PactId} from './pacts.ts';
import type {Reading} from './crossing-lanterns.ts';
import type {Preferences} from './preferences.ts';
import type {HudState,SealState} from './hud-store.ts';
import {BLOT,BLOTS,type MotionFrame} from './hud-motion.ts';
import {hudView,SHOW,type Ages} from './hud-rules.ts';
import {BEAD_REQUIREMENTS} from './goal-rules.ts';
export type Bearing={angle:number;distance:number};               // as enemyDirection: radians from the view, right positive
export type HudWorld={
 readonly playMode:PlayMode;readonly stage:StageId;readonly finale:'hatred'|'wrath'|null;readonly completed:boolean;
 readonly crouching:boolean;readonly running:boolean;readonly lit:boolean;readonly held:boolean; // held: time stopped, or the pursuer stunned
 collection():{blue:number;red:number;gold:number;blueOffered:number;redOffered:number;unlocked:boolean;areaName:string;area:'blue'|'red';dropped:number};
 place():{kana:string;colour:'blue'|'red'|'gold';floor:0|1|2};
 objective():{step:'explore'|'collect'|'offer'|'gate';title:string;detail:string};
 focus():Focus|null;known():Known;noticeLevel():number;
 nightStatus():{phase:0|1|2;state:'calm'|'warning'|'hunt'|'lull';left:number;warningIn:number};
 abilities():{burst:{left:number;total:number;struck:boolean};stop:{active:number;left:number;total:number};mirror:{count:number;active:number};bell:number;ward:number};
 staminaStatus():{enabled:boolean;value:number;exhausted:boolean};
 marks():{torii:Bearing|null;bundle:(Bearing&{count:number})|null;stairs:(Bearing&{up:boolean})|null;station:(Bearing&{name:string})|null;toll:Bearing|null;reading:Reading|null}; // torii is null whenever §4.3 hides it
 riteStatus():{progress:number;remaining:number;breath:0|1|2|3}|null;
 pactStatus():readonly {id:PactId;spent:boolean}[];
 enemyDirections():readonly {id:number;angle:number;distance:number;stunned:boolean;level:'above'|'below'|'same';chasing:boolean;dormant:boolean}[];
};
/** Seconds of each stretch of the incense: from one bell to the next warning, the warning itself, the hunt. */
const BURN={calm:138,warning:12,hunt:35} as const,STOPPED=10,MIRRORED=12,STEP=5,SEEN=60;
const share=(v:number,total:number)=>v>0&&total>0?Math.min(1,v/total):0,ceil=(v:number)=>v>0&&Number.isFinite(v)?Math.ceil(v-1e-9):0;
type Night=ReturnType<HudWorld['nightStatus']>;
/** One stick: it burns down to the warning, stands anew for the twelve seconds of the warning, and again, in vermilion, for the hunt. */
export const incenseLeft=(n:Night)=>n.state==='warning'?share(n.left,BURN.warning):n.state==='hunt'?share(n.left,BURN.hunt):n.warningIn===Infinity?1:share(n.warningIn,BURN.calm);
/** In a nightmare the way home shows only to those who put the light out; the world keeps this rule too. */
const homeward=(w:HudWorld,torii:Bearing|null)=>w.playMode==='nightmare'&&w.lit?null:torii;
/** Five-metre steps: nobody walks by single metres, and a runner would render the number nine times a second. */
export const roundMetres=(d:number)=>Number.isFinite(d)?Math.max(STEP,Math.round(d/STEP)*STEP):null;
/** Place names of the world carry storey, room number, altitude and a warning; the screen says these in its own way or not at all. */
export function areaTitle(name:string):string{
 const parts=name.split(' · ').filter(p=>p&&!/^([二三]層|\d+F?|最危険|標高.*)$/.test(p));
 return parts.at(-1)??name;
}
function threatOf(w:HudWorld,state:Known['state'],stopped:boolean,notice:number):HudState['threat']{
 if(w.playMode==='gallery')return 'none';
 // One stunned pursuer does not make the other one harmless; stopped time does.
 return stopped?'held':state==='chase'?'chase':w.held?'held':state==='search'?'search':notice>=SHOW.notice?'gaze':'none';
}
const counted=(count:number,active=0):SealState=>({ready:count>0&&active<=0,busy:0,active:ceil(active),count,struck:false});
/** Everything the components read, taken about ten times a second. The caller steps `ages`; notices, hints, overlays and the phase are its own. */
export function sampleHud(w:HudWorld,s:{device:Device;ages:Ages;mapOpen:boolean;prefs:Preferences}):Partial<HudState>{
 const {ages}=s,c=w.collection(),at=w.place(),goal=w.objective(),known=w.known().state,notice=w.noticeLevel(),n=w.nightStatus(),a=w.abilities(),body=w.staminaStatus(),m=w.marks(),rite=w.riteStatus(),focus=w.focus(),torii=homeward(w,m.torii);
 const threat=threatOf(w,known,a.stop.active>0,notice),finale=w.finale!==null,stamina=body.enabled?body.value:1,full=s.prefs.hud==='full';
 // The gold leaves no counter behind; an open gate that neither blue nor red could have paid for says it was the gold.
 const goldGiven=c.unlocked&&c.blueOffered<BEAD_REQUIREMENTS.blue&&c.redOffered<BEAD_REQUIREMENTS.red?1:0;
 const beads:HudState['beads']={blue:{held:c.blue,offered:c.blueOffered,need:BEAD_REQUIREMENTS.blue},red:{held:c.red,offered:c.redOffered,need:BEAD_REQUIREMENTS.red},gold:{held:c.gold,offered:goldGiven,need:BEAD_REQUIREMENTS.gold},unlocked:c.unlocked};
 const seals:HudState['seals']={
  burst:{ready:a.burst.left<=0&&!a.burst.struck,busy:a.burst.struck?0:ceil(a.burst.left),active:0,count:null,struck:a.burst.struck},
  stop:{ready:a.stop.left<=0&&a.stop.active<=0,busy:ceil(a.stop.left),active:ceil(a.stop.active),count:null,struck:false},
  // The seal shows what the key would do now: chased it lays a ward, though the pursuer stands stunned or time stands still; otherwise it throws a bell.
  item:known==='chase'||finale?{...counted(a.ward),kind:'ward'}:{...counted(a.bell),kind:'bell'},
  mirror:counted(a.mirror.count,a.mirror.active),
 };
 const beadKey=[c.blue,c.red,c.gold,c.blueOffered,c.redOffered,goldGiven].join();
 // The line comes back when the visitor has to look for something new: after every offering, and while not one lantern burns.
 ages.touch('goal',goal.step+goal.title+c.blueOffered+c.redOffered+(goal.detail===LIGHT_ONE?'!':''));
 ages.touch('beads',beadKey,true);
 ages.touch('incense',beadKey,true);
 ages.touch('dock',[seals.burst.busy,seals.burst.struck,seals.stop.busy,seals.mirror.active,a.mirror.count,a.bell,a.ward].join(),true);
 // Two names in quick succession at a border read as a flicker: the second waits until it has earned its place.
 if(ages.age('place')>=SHOW.placeGap)ages.touch('place',at.kana+at.floor);
 // Nor may a name turn into the next one while it is being read.
 const place:HudState['place']={kana:at.kana,colour:at.colour,area:areaTitle(c.areaName),floor:at.floor,tone:c.area};
 const view=hudView({full,device:s.device,mode:w.playMode,threat,finale,rite:rite!==null,unlocked:c.unlocked,mapOpen:s.mapOpen,altar:m.torii?.distance??Infinity,
  ages:{goal:ages.age('goal'),beads:ages.age('beads'),place:ages.age('place'),incense:ages.age('incense'),dock:ages.age('dock')},
  night:n.state,warningIn:n.warningIn,stamina,notice,stairs:m.stairs?.distance,station:m.station?.distance});
 return {
  device:s.device,stage:w.stage,mode:w.playMode,full,beads,goal:{step:goal.step,title:goal.title,detail:goal.detail},
  place:full?place:ages.told('place',place,SHOW.place),
  focus:focus&&{kind:focus.kind,id:focus.id,verb:focus.verb,detail:focus.detail,progress:focus.progress>0?1:0},
  seals,light:w.lit,crouching:w.crouching,running:w.running,threat,
  night:{state:n.state,phase:n.phase,incense:Math.round(incenseLeft(n)*24)},
  marks:{torii:torii&&roundMetres(torii.distance),bundle:m.bundle?.count??0,stairs:m.stairs?m.stairs.up?'up':'down':null,station:m.station?.name??null,reading:m.reading&&{colour:m.reading.colour,count:m.reading.count,lean:m.reading.lean},toll:m.toll!==null},
  rite:rite&&{seconds:ceil(rite.remaining),breath:rite.breath},
  stamina:{shown:body.enabled&&stamina<SHOW.stamina||full&&body.enabled,empty:body.exhausted},
  pacts:w.pactStatus().map(p=>({id:p.id,spent:p.spent})),view,
 };
}
const bearing=(b:Bearing|null)=>b?b.angle:NaN;
const LEVEL={above:1,below:-1,same:0} as const;
/** Every frame, into the one preallocated object. */
/** Whatever the world says, a level stays a level. */
const level=(v:number)=>v>0?Math.min(1,v):0;
export function fillMotion(f:MotionFrame,w:HudWorld,view:{yaw:number;x:number;z:number}):void{
 const m=w.marks(),a=w.abilities(),known=w.known(),body=w.staminaStatus();
 f.yaw=view.yaw;f.x=view.x;f.z=view.z;f.floor=w.place().floor;
 f.torii=bearing(homeward(w,m.torii));f.bundle=bearing(m.bundle);f.stairs=bearing(m.stairs);f.station=bearing(m.station);f.toll=bearing(m.toll);
 f.notice=level(w.noticeLevel());f.search=known.state==='search'?known.distance===null?level(known.remembered):1:0;
 f.stamina=body.enabled?level(body.value):1;f.incense=incenseLeft(w.nightStatus());f.focus=w.focus()?.progress??0;
 f.burst=a.burst.struck?0:share(a.burst.left,a.burst.total);f.stop=a.stop.active>0?0:share(a.stop.left,a.stop.total);f.stopLeft=share(a.stop.active,STOPPED);f.mirrorLeft=share(a.mirror.active,MIRRORED);
 let n=0;
 if(a.mirror.active>0)for(const e of w.enemyDirections()){
  if(n>=BLOTS)break;
  const at=n++*BLOT;f.blots[at]=e.angle;f.blots[at+1]=Math.max(0,Math.min(1,1-e.distance/SEEN));f.blots[at+2]=LEVEL[e.level];f.blots[at+3]=e.dormant||e.stunned?0:1;
 }
 f.blotCount=n;
}

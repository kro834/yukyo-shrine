import {UPPER_HEIGHT,floorHeightAt,overVoid} from './annex.ts';
import type {AreaColor} from './area-rules.ts';
import {BurstRecharge} from './burst-recharge.ts';
import {enemyDirection} from './enemy-direction.ts';
import {ItemBag,THROW,ThrownBells,Wards,bellHear,throwArc,type ItemKind} from './item-bag.ts';
import type {Obstacle,Position} from './movement.ts';
import {railNear} from './open-air.ts';
import type {Ground} from './run-ground.ts';
import type {RunProgress} from './run-progress.ts';
import {riding,type Moment,type Place} from './run-state.ts';
import {combineObstacles,nearbyObstacles} from './spatial.ts';
import {STAIR_LIGHT_VOLUMES} from './stair-light.ts';
import {TimeStop} from './time-stop.ts';
import {UPSTAIRS} from './relief.ts';
import type {ItemResult} from './world-contract.ts';
import {wardBurnAudible} from './world-cues.ts';
/** Half the view, within which something counts as seen. */
const IN_VIEW=.75;
/** A bell flies no farther than this, and a rail stands on the higher of the two grounds beside it. */
const FLIGHT=THROW.speed*THROW.maxSeconds,BESIDE=.3;
/** What stands around a throw, as high as the picture shows it. Collision is flat: a rail there ends 1.1 m above zero, even
 * where its gallery lies three metres below or above. Whatever reaches from floor to ceiling stays as it is. */
export function liftedWalls(walls:readonly Obstacle[],at:Position,lift:(x:number,z:number)=>number):Obstacle[]{
  return nearbyObstacles(walls as Obstacle[],at.x-FLIGHT,at.z-FLIGHT,at.x+FLIGHT,at.z+FLIGHT).map(o=>{
    if(o.minY===undefined&&o.maxY===undefined)return o;
    const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,up=Math.max(lift(x-BESIDE,z),lift(x+BESIDE,z),lift(x,z-BESIDE),lift(x,z+BESIDE));
    return {...o,...o.minY===undefined?{}:{minY:o.minY+up},...o.maxY===undefined?{}:{maxY:o.maxY+up}};
  });
}
/** What the visitor carries and can do: flash, stopped time, mirror, 鈴 and 御札. */
export function createTools(place:Place,now:Moment,ground:Ground,run:RunProgress,areaAt:(p:Position,floor?:number)=>AreaColor){
  const {camera,enemies,goal,mirrors,cues,signals,layout}=place;
  /** What the picture adds to the flat floor: slope and structure. */
  const lift=(x:number,z:number)=>layout.ground(x,z,now.elevation);
  const flash=new BurstRecharge(),stop=new TimeStop(),bells=new ThrownBells(),wards=new Wards();let bag=new ItemBag();
  /** Hands are free: nothing works in the gallery, where nobody needs it, nor behind the gate. */
  const idle=()=>now.mode==='gallery'||goal.completed;
  const ring=(at:Position,thrown:number)=>{
    // Over the rail of the great hall it falls to the ground floor.
    const floor=thrown===UPPER_HEIGHT&&overVoid(at)?0:thrown;
    // Nobody walks in a garden: whoever hears a bell there comes to the rail from which one sees it lie.
    const rail=floor<UPSTAIRS?railNear(layout.plan,at.x,at.z):null,heard=rail?{x:rail[0]*4,z:rail[1]*4}:at;
    if(now.awake)enemies.hear(heard,floor,{...bellHear(enemies.difficulty.search,areaAt(heard,floor)==='red'),budget:now.hearers,cause:'bell'});
    const d=enemyDirection(camera.position,at,camera.rotation.y);cues.push({kind:'item',action:'ring',distance:d.distance,angle:d.angle,item:'bell'});
  };
  const throwBell=():ItemResult=>{
    if(!bells.canThrow())return 'blocked';
    if(!bag.take('bell'))return 'noBell';
    // Game space is flat; the picture lifts everything onto its ground, so the arc flies in lifted space.
    const {x,y,z}=camera.position;
    bells.throw(throwArc({x,y:y+lift(x,z),z},camera.rotation.y,camera.rotation.x,liftedWalls(now.walls,camera.position,lift),p=>floorHeightAt(p,now.elevation)+lift(p.x,p.z)),ground.storey);
    cues.push({kind:'item',action:'throw',item:'bell'});return 'thrown';
  };
  const placeWard=():ItemResult=>{
    if(bag.ward<=0)return 'noWard';
    const result=wards.place(camera.position,ground.storey,Math.abs(floorHeightAt(camera.position,now.elevation)-ground.storey)>.05);
    if(result==='placed'){bag.take('ward');cues.push({kind:'item',action:'place',item:'ward'});}
    return result;
  };
  return {
    flash,stop,bells,wards,get bag(){return bag;},
    /** Everything that recharges, and what flies. Returns the seconds in which time was running. */
    step(dt:number){
      flash.step(dt);mirrors.step(dt);
      const frozen=stop.active,live=stop.step(dt);if(frozen&&!stop.active)cues.push({kind:'time-resume'});
      now.awake=now.mode!=='gallery'&&live>1e-6;bells.step(dt,live,ring);return live;
    },
    /** Without a kind the one that helps now: a ward against somebody who runs behind, a bell against somebody who listens. */
    use(kind:ItemKind=now.hunted||enemies.finalKind?'ward':'bell'):ItemResult{return idle()?'blocked':riding(place)?'riding':kind==='bell'?throwBell():placeWard();},
    /** How many masks the flash has hit; null when there was none. */
    burst(){
      if(idle()||now.fx.burstSealed||!flash.use(now.fx.burstRecharge))return null;
      const hits=enemies.burst(camera.position,combineObstacles(now.walls,STAIR_LIGHT_VOLUMES),now.elevation,camera.rotation.y,camera.rotation.x,lift,now.fx.burstSleeps);
      run.stuns+=hits;signals.burst?.(hits);cues.push({kind:'burst',hits});return hits;
    },
    /** Not in the middle of a leap or on a turning drum: those run on the clock of the house and would hold him for the whole ten seconds. */
    stopTime(){const used=!idle()&&!place.works?.riding&&stop.use();if(used){run.freezes++;cues.push({kind:'time-stop'});}return used;},
    useMirror(){const used=!idle()&&mirrors.use();if(used)cues.push({kind:'mirror'});return used;},
    /** The wards on the floor: whom they bind, and which come back to the hand. */
    stepWards(dt:number,live:number){
      for(const {ward} of wards.step(dt,live,enemies.actors,(e,seconds)=>enemies.stunActor(e,seconds))){
        run.stuns++;const d=enemyDirection(camera.position,ward.position,camera.rotation.y);
        if(wardBurnAudible(d.distance,Math.abs(d.angle)<IN_VIEW))cues.push({kind:'item',action:'burn',distance:d.distance,angle:d.angle,item:'ward'});
      }
      if(now.fx.wardReturn>0)bag.grant('ward',wards.returned(bag.caps.ward-bag.ward));
    },
    /** A survived toll pays: the flash at once, and a ward, or a bell when there is no room for one. */
    reward():ItemKind|null{flash.remaining=0;const kind:ItemKind=bag.ward<bag.caps.ward?'ward':'bell';return bag.grant(kind)>0?kind:null;},
    adopt(){bag.caps.ward=wards.max=now.fx.wardCap;wards.returns=now.fx.wardReturn;wards.bindsPatrol=now.fx.wardBindsPatrol;},
    /** Caught: the hands are empty. What stands on the floor stays there. */
    lose(){mirrors.reset();bag.loseCarried();},
    reset(){bag=new ItemBag({bell:(now.mode==='nightmare'?0:1)+now.omen.startBell,ward:0});bells.reset();wards.reset();mirrors.reset();flash.remaining=0;stop.remaining=stop.cooldown=0;},
  };
}
export type Tools=ReturnType<typeof createTools>;

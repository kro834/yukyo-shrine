import type * as THREE from 'three';
import {CIRCUS_RUNTIME_DIMENSIONS} from './circus-runtime.ts';
import {pickFocus,type Focus,type FocusInput} from './focus.ts';
import type {Altar} from './run-altar.ts';
import type {Body} from './run-body.ts';
import type {RunDoors} from './run-doors.ts';
import type {Finds} from './run-finds.ts';
import type {Ground} from './run-ground.ts';
import {apart,riding,type Moment,type Place} from './run-state.ts';
import type {PressResult} from './world-contract.ts';
/** Seconds for which a door just passed is offered to be shut, in peace and after a hunt. Then the words belong to what lies ahead; the key still shuts it. */
const BEHIND={peace:1.6,fear:9} as const;
/** What lies under the hand: one key, one meaning at a time, and what a press does with it. */
export function createReach(place:Place,now:Moment,{ground,hands,body,finds,altar}:{ground:Ground;hands:RunDoors;body:Body;finds:Finds;altar:Altar}){
  const {camera,goal,elevator,circus,circusPlan,enemies,cues,search,works}=place,eye={position:camera.position,yaw:0,elevation:0,walls:now.walls,finale:false};
  const controls=circusPlan?[...circusPlan.stations.map(s=>s.position),...circusPlan.devices.map(d=>d.control)]:[],asked:FocusInput={mechanism:'',altar:false,gold:false,lantern:null,front:null,behind:null,sprinting:false},front={id:'',open:false};
  let rear='',passed=-Infinity,feared=-Infinity;
  /** The sentence of the lift, cart or device in reach. Most of the time there is none, and nobody has to look closer. */
  const machine=()=>works?.prompt()||(elevator?elevator.prompt(camera.position,now.elevation):circus&&controls.some(c=>apart(c,camera.position)<=CIRCUS_RUNTIME_DIMENSIONS.interactionRadius)?circus.near(camera.position,camera.rotation.y)?.label??'':'');
  const justPassed=()=>{
    const id=hands.behind?.spec.id??'',t=now.seconds;if(t<passed)passed=feared=-Infinity;if(id!==rear){rear=id;passed=t;}if(now.hunted)feared=t;
    return id&&(t-passed<BEHIND.peace||t-feared<BEHIND.fear)?id:null;
  };
  const aim=()=>{
    if(riding(place)||goal.completed)return null;
    eye.yaw=camera.rotation.y;eye.elevation=now.elevation;eye.walls=now.walls;eye.finale=!!enemies.finalKind;
    const leaf=hands.front;if(leaf){front.id=leaf.spec.id;front.open=leaf.open;}
    asked.mechanism=machine();asked.altar=altar.calls;asked.empty=asked.altar&&altar.empty;asked.gold=finds.goldInReach;asked.lantern=search.lantern(eye);asked.front=leaf?front:null;asked.behind=justPassed();asked.sprinting=hands.sprinting;
    return pickFocus(asked);
  };
  // The page asks several times for each picture; the answer only changes with a step or a turn of the head.
  let focus:Focus|null=null,stale=true,x=0,z=0,yaw=0;
  const operate=()=>{
    // It speaks for itself: no click of a machine on top.
    if(works?.prompt()){if(!works.interact())return false;body.halt();ground.refresh();return true;}
    if(elevator){if(!elevator.interact(camera.position,now.elevation))return false;body.halt();}
    else{
      const done=circus!.interact(camera.position,camera.rotation.y);if(!done.handled)return false;
      if(done.position){now.elevation=0;camera.position.copy(done.position as THREE.Vector3);body.halt();}
      ground.refresh();
    }
    cues.push({kind:'mechanism'});return true;
  };
  return {
    get focus(){
      const p=camera.position,turned=camera.rotation.y;
      if(stale||p.x!==x||p.z!==z||turned!==yaw){x=p.x;z=p.z;yaw=turned;stale=false;focus=aim();}
      return focus;
    },
    /** Something may have changed under a hand that did not move. */
    renew(){stale=true;},
    press():PressResult{
      stale=true;
      // The altar answers a press even where it has not called.
      switch(aim()?.kind??(altar.inReach?'altar':undefined)){
        case 'mechanism':return operate()?'mechanism':'nothing';
        case 'altar':return altar.offer()?'offer':goal.riteActive?'hold-the-ring':goal.unlocked?'gate-open':'nothing-to-offer';
        case 'gold':return finds.takeGold()?'gold':'nothing';
        case 'lantern':search.kindle();return 'lantern';
        // Also without a focus: a press just before a door comes into reach is kept for it.
        default:return !riding(place)&&!goal.completed&&hands.press()?'door':'nothing';
      }
    },
  };
}
export type Reach=ReturnType<typeof createReach>;

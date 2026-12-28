import {enemyDirection} from './enemy-direction.ts';
import type {ItemKind} from './item-bag.ts';
import type {Place} from './run-state.ts';
import type {Status} from './run-status.ts';
import type {Tools} from './run-tools.ts';
/** For the page of before only, which keeps answers in its state and asks for single lines of text. Goes with that page. */
export function createOldPage({camera,goal,mirrors}:Place,tools:Tools,w:Status&{runStatus():{deaths:number};itemStatus():{bell:number;ward:number;placed:number;finaleWard:boolean}}){
  let selected:ItemKind='bell';
  return {
    get phaseRevision(){return w.runStatus().deaths*2+(w.finale?1:0);},
    selectItem(kind:ItemKind){selected=kind;},cycleItem(){return selected=selected==='bell'?'ward':'bell';},
    itemStatus:()=>({...w.itemStatus(),selected}),mirrorStatus:()=>mirrors.snapshot(),
    stairHint(){const s=w.marks().stairs;return s&&s.distance<22?(s.up?'↑ ':'↓ ')+'階段 · '+Math.round(s.distance)+'m':'';},
    circusHint(){const s=w.marks().station;return s&&s.distance<36?s.name+' '+Math.round(s.distance)+'m · 〇で呼ぶ・乗る':'';},
    mechanismNear(){const f=w.focus();return f&&(f.kind==='mechanism'||f.kind==='gold'||f.kind==='lantern')?f.detail||f.verb:'';},
    get timeStopRemaining(){return tools.stop.remaining;},get timeStopCooldown(){return tools.stop.cooldown;},
    goalDirection:()=>enemyDirection(camera.position,goal.altar,camera.rotation.y),bundleDirection(){const b=w.marks().bundle;return b&&{...b};},
    collection:()=>({...w.collection()}),nightStatus:()=>({...w.nightStatus()}),staminaStatus:()=>({...w.staminaStatus()}),riteStatus(){const r=w.riteStatus();return r&&{...r};},enemyDirections:()=>w.enemyDirections().map(e=>({...e})),
  };
}

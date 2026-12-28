import {wrath as body} from './wrath.ts';
import type {Design,Frame} from '../figure.ts';
// Workbench only (removed before handing over): lets one strip show all three beats, and with id 77/78 films the windup or the recovery.
let made=0;const order=new WeakMap<object,number>(),FILM=24;
export const wrath:Design={...body,beat:e=>{const b=body.beat!(e),s=e as unknown as {inRing?:boolean;id:number};if(s.id>70)return b;if(s.inRing)return {beat:'recover',into:.7};const l=e.brain.lastSeen;if(l&&(!e.traitTime||Math.hypot(l.x-e.position.x,l.z-e.position.z)<4))return {beat:'rush',into:.8};return b;},
 pose:(f:Frame)=>{const id=(f.e as unknown as {id:number}).id;if(id>70){let k=order.get(f.rig);if(k===undefined)order.set(f.rig,k=made++);const t=(k%FILM+.5)/FILM;if(f.beat==='windup')f.into=Math.min(f.into,id===77?t*.70:.7);else if(f.beat==='recover'&&id===78)f.into=Math.min(f.into,t*.6);}body.pose(f);}};

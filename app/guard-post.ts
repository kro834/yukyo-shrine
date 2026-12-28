import type {Position} from './movement.ts';
/** Metres. min, max and ideal are path from the gold; spawn, altar and leash are the distances kept. */
export const GUARD_POST={min:12,max:24,ideal:16,spawn:30,altar:24,leash:44};
/** The home of the mask that keeps the gold: close enough to be met there, never on top of it, and
 * clear of the first steps and the altar. `field` is path metres from the gold. Gold that lies beside the altar
 * leaves no node clear of both; its keeper then stands as far from the altar as the gold allows, because a guard
 * somewhere else in the house is none. Null: not even that. */
export function guardPost(gold:Position,nodes:ReadonlyMap<string,Position>,field:(p:Position)=>number,spawn:Position,altar:Position):Position|null{
 let best:Position|null=null,error=Infinity,reach=-Infinity,spare:Position|null=null,room=GUARD_POST.altar/2;
 for(const p of nodes.values()){
  // Path is never shorter than the straight line, which spares the field most of the map.
  if(Math.hypot(p.x-gold.x,p.z-gold.z)>GUARD_POST.max+4)continue;
  const d=field(p),fromSpawn=Math.hypot(p.x-spawn.x,p.z-spawn.z),fromAltar=Math.hypot(p.x-altar.x,p.z-altar.z);
  if(!(d>=GUARD_POST.min&&d<=GUARD_POST.max)||fromSpawn<GUARD_POST.spawn)continue;
  if(fromAltar<GUARD_POST.altar){if(fromAltar>room+1e-9){spare=p;room=fromAltar;}continue;}
  const off=Math.abs(d-GUARD_POST.ideal);
  if(off<error-1e-9||off<=error+1e-9&&fromSpawn>reach+1e-9){best=p;error=off;reach=fromSpawn;}
 }
 const post=best??spare;return post&&{x:post.x,z:post.z};
}

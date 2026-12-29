/** Extra scene passes that a frame can afford one of. */
export type SlotUser='lamp-new'|'mirror'|'lamp-moving'|'water';
const ORDER:readonly SlotUser[]=['lamp-new','mirror','lamp-moving','water'];
/** After this many frames without the slot a user outranks even a lamp that waits for its first shadow. */
const PATIENCE=2;
/** Shares one extra scene pass per frame among everything that wants to draw the world a second time. A lamp that has no
 * shadow yet goes first, because it cannot be shown before; otherwise whoever has waited longest. With four users that
 * keeps every wait at four frames or less. */
export class PassSlot{
 private readonly waited=new Map<SlotUser,number>();private last=NaN;
 /** `time` names the frame: asked twice within one, the slot is already gone. */
 next(time:number,wants:readonly SlotUser[]):SlotUser|null{
  if(time===this.last)return null;this.last=time;
  let winner:SlotUser|null=null,best=-1;
  for(const user of ORDER){
   if(!wants.includes(user)){this.waited.delete(user);continue;}
   const waited=this.waited.get(user)??0,rank=user==='lamp-new'&&waited<PATIENCE?PATIENCE-.5:waited;
   if(rank>best){best=rank;winner=user;}
  }
  for(const user of ORDER)if(wants.includes(user))this.waited.set(user,user===winner?0:(this.waited.get(user)??0)+1);
  return winner;
 }
}

/** The hunts of a night, in the words of whoever lives through them: one hunt is everything between the first mask that shows itself and
 * the last that lets go, and what comes back within ten seconds still belongs to it. */
import type {EnemyRead} from '../app/enemy-manner.ts';
/** How a hunt ended, or how it began. */
export type Ending='caught'|'flash'|'ward'|'bell'|'door'|'structure'|'stop'|'dark'|'stairs'|'outrun'|'on';
export type Beginning='steps'|'door'|'fire'|'bell'|'machine'|'toll'|'called'|'sent'|'round'|'search';
export type Hunt={t:number;end:number;/** seconds with somebody behind him */run:number;/** the masks that took part, first the one that began it */ids:number[];kinds:string[];/** what had brought the first one, whether it sensed him in the light, from how far, and whether from behind his back */from:Beginning;lit:boolean;metres:number;unseen:boolean;how:Ending;/** seconds until the next mask is met; null: none came any more */rest:number|null};
/** Seconds without anybody behind him after which a hunt is over; and within which the same mask must not hunt again. */
export const ONE_HUNT=10,SAME=30;
/** Seconds after a hunt in which whoever gives up may still turn its head; seeing it walk off is no new meeting. */
const LEAVING=12;
export type Look={id:number;kind:string;read:EnemyRead;/** Within 28 m, before his eyes. */met:boolean;metres:number;lit:boolean;from:Beginning;why:Ending};
const HUNTS=new Set<EnemyRead>(['chase','startle','trace']);
export class Hunts{
 readonly all:Hunt[]=[];/** How often a mask hunted again less than SAME seconds after it had let go, and what that first hunt had ended with. */readonly again:{t:number;id:number;after:number;how:Ending}[]=[];
 readonly kinds=new Set<string>();
 private readonly let=new Map<number,{t:number;how:Ending}>();private readonly after=new Map<number,number>();private resting:Hunt|null=null;
 get now():Hunt|null{const h=this.all.at(-1);return h&&this.after.size?h:null;}
 /** `masks`: everybody awake, as they are now. */
 step(t:number,dt:number,masks:readonly Look[],caught=false){
  for(const m of masks){
   if(m.met)this.kinds.add(m.kind);
   if(HUNTS.has(m.read)){
    this.kinds.add(m.kind);
    if(!this.after.has(m.id)){const was=this.let.get(m.id);if(was&&t-was.t<SAME)this.again.push({t,id:m.id,after:t-was.t,how:was.how});this.begin(t,m);}
    this.after.set(m.id,t);continue;
   }
   if(this.after.delete(m.id))this.letGo(t,m.id,m.why);
  }
  for(const [id,last] of this.after)if(t-last>1e-9&&!masks.some(m=>m.id===id)){this.after.delete(id);this.letGo(t,id,caught?'caught':'on');}
  if(caught){for(const id of [...this.after.keys()]){this.after.delete(id);this.letGo(t,id,'caught');}const h=this.all.at(-1);if(h&&t-h.end<1){h.how='caught';this.resting=h;}}
  const h=this.all.at(-1);if(h&&this.after.size){h.run+=dt;h.end=t;}
  const r=this.resting;
  if(r&&!this.after.size&&masks.some(m=>(m.read==='suspect'&&(m.met||t-r.end>=LEAVING)||m.met&&m.read!=='stunned'&&!r.ids.includes(m.id))&&!caught)){r.rest=t-r.end;this.resting=null;}
 }
 private begin(t:number,m:Look){
  const last=this.all.at(-1);
  if(last&&last.how!=='caught'&&(this.after.size||t-last.end<ONE_HUNT)){if(!last.ids.includes(m.id)){last.ids.push(m.id);last.kinds.push(m.kind);}last.end=t;last.how='on';last.rest=null;this.resting=null;return;}
  if(this.resting){this.resting.rest=t-this.resting.end;this.resting=null;}
  this.all.push({t,end:t,run:0,ids:[m.id],kinds:[m.kind],from:m.from,lit:m.lit,metres:m.metres,unseen:!m.met,how:'on',rest:null});
 }
 private letGo(t:number,id:number,how:Ending){this.let.set(id,{t,how});const h=this.all.at(-1);if(!h||this.after.size)return;h.end=t;h.how=how;this.resting=h;}
}
/** Masks that stay on one spot without a reason that the visitor could guess. */
export type Standing={id:number;kind:string;t:number;seconds:number;x:number;z:number;floor:number;what:string};
export class Stands{
 readonly all:Standing[]=[];private readonly pins=new Map<number,{x:number;z:number;t:number;what:string[]}>();
 constructor(private readonly least=20){}
 step(t:number,masks:readonly {id:number;kind:string;x:number;z:number;floor:number;what:string}[]){
  // Whoever is away while the last pursuer walks has not stood anywhere.
  for(const id of this.pins.keys())if(!masks.some(m=>m.id===id))this.pins.delete(id);
  for(const m of masks){
   const p=this.pins.get(m.id);if(!p){this.pins.set(m.id,{x:m.x,z:m.z,t,what:[m.what]});continue;}
   if(Math.hypot(m.x-p.x,m.z-p.z)>1.5||m.what==='held'){if(t-p.t>=this.least)this.all.push({id:m.id,kind:m.kind,t:p.t,seconds:t-p.t,x:p.x,z:p.z,floor:m.floor,what:p.what.join(', ')});p.x=m.x;p.z=m.z;p.t=t;p.what=[m.what];}
   else if(p.what.at(-1)!==m.what&&p.what.length<8)p.what.push(m.what);
  }
 }
}

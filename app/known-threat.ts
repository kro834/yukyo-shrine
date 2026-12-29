/** What the visitor can honestly know about who hunts them. Everything that
 * warns — bar, heartbeat, screen edge, rumble — reads this and nothing else,
 * so none of it can point at a mask behind a wall. */
export type Foe={id:number;distance:number;clear:boolean;inView:boolean;pursuing:boolean;searching:boolean};
/** `remembered` runs 1 → 0 in the twelve seconds after a pursuit; `distance` is null when it is not known. */
export type Known={state:'none'|'search'|'chase';remembered:number;distance:number|null};
export const KNOWN={sight:28,grace:1.5,least:10,unknown:14,memory:12} as const;
type Memory={id:number;last:number|null;unseen:number;since:number;pursued:boolean;present:boolean};
export class KnownThreat{
 private memory:Memory[]=[];
 private readonly out:Known={state:'none',remembered:0,distance:null};
 private recall(id:number){
  let spare:Memory|null=null;for(const m of this.memory){if(m.id===id)return m;if(m.id===-1)spare=m;}
  if(!spare){spare={id:-1,last:null,unseen:0,since:Infinity,pursued:false,present:false};this.memory.push(spare);}
  spare.id=id;spare.last=null;spare.unseen=Infinity;spare.since=Infinity;spare.pursued=false;return spare;
 }
 /** List every waking mask that can move. One that is missing (stunned, asleep, gone) is forgotten at once.
  * The returned object is reused by the next call. */
 step(dt:number,foes:readonly Foe[]):Known{
  const time=Number.isFinite(dt)?Math.max(0,dt):0;let chase=Infinity,search=Infinity,remembered=0;
  for(const m of this.memory)m.present=false;
  for(let i=0;i<foes.length;i++){
   const f=foes[i];
   if(!f.pursuing&&!f.searching&&!this.memory.length)continue;
   const distance=Number.isFinite(f.distance)?Math.max(0,f.distance):Infinity,seen=f.inView&&f.clear&&distance<=KNOWN.sight;
   if(!f.pursuing){
    let m:Memory|null=null;for(let j=0;j<this.memory.length;j++)if(this.memory[j].id===f.id){m=this.memory[j];break;}
    if(m){m.present=true;m.since=m.pursued?0:m.since+time;m.pursued=false;m.last=null;m.unseen=Infinity;remembered=Math.max(remembered,1-m.since/KNOWN.memory);}
    if(f.searching&&seen)search=Math.min(search,distance);
    continue;
   }
   const m=this.recall(f.id);m.present=true;m.pursued=true;m.since=0;
   if(f.clear){m.unseen=0;m.last=distance;}else{m.unseen+=time;if(m.last!==null&&m.unseen<KNOWN.grace)m.last=distance;}
   chase=Math.min(chase,m.last===null?KNOWN.unknown:m.unseen<KNOWN.grace?m.last:Math.max(KNOWN.least,m.last));
  }
  for(const m of this.memory)if(!m.present)m.id=-1;
  const o=this.out,hunted=chase<Infinity;
  o.state=hunted?'chase':search<Infinity||remembered>0?'search':'none';o.remembered=hunted?0:Math.max(0,remembered);o.distance=hunted?chase:search<Infinity?search:null;
  return o;
 }
 reset(){for(const m of this.memory)m.id=-1;const o=this.out;o.state='none';o.remembered=0;o.distance=null;}
}

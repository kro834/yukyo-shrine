/** What a night gave its visitor: every find, how long he had gone without one, and which rooms he opened for nothing. An onlooker like
 * the rest of the book: it reads what the page was told and changes nothing. */
import type {Position} from '../app/movement.ts';
import type {WorldCue} from '../app/world-cues.ts';
export type FindKind='bead'|'note'|'tool'|'mirror'|'lantern'|'works';
/** `seconds`, `metres`, `vain`: since the find before it, and how many rooms were opened and left empty-handed meanwhile. */
export type Find={kind:FindKind;what:string;t:number;x:number;z:number;floor:number;room:string|null;seconds:number;metres:number;vain:number};
export type Found={list:Find[];/** rooms opened, how many of them held something, and the longest row of empty ones */rooms:number;full:number;vain:number;/** seconds between finds, from dusk until the beads were together */gaps:number[]};
type Look={t:number;p:Position;floor:number;metres:number;rooms:ReadonlySet<string>;machines:number;room:string|null;over:boolean};
/** A machine under the same hand again within so many metres is the same machine. */
const SAME=12;
const told=(c:WorldCue):{kind:FindKind;what:string}|null=>c.kind==='pickup'?{kind:'bead',what:c.color}:c.kind==='note'?{kind:'note',what:c.id}:c.kind==='mirror-pickup'?{kind:'mirror',what:''}:c.kind==='item'&&c.action==='pickup'?{kind:'tool',what:c.item??''}:c.kind==='lantern'&&c.act==='lit'?{kind:'lantern',what:`${c.kana} ${c.colour} ${c.count}`+(c.lean===null?'':' → '+c.lean)}:c.kind==='say'&&c.line.includes('見渡した')?{kind:'works',what:'lookout'}:null;
export class Finds{
 readonly list:Find[]=[];readonly gaps:number[]=[];private at=0;private from=0;private since=0;private row=0;private worst=0;private rooms=0;private full=0;private open:{key:string;found:boolean}|null=null;private machines=0;private readonly worked:Position[]=[];private closed=false;
 step(l:Look,cues:readonly WorldCue[]){
  if(this.closed)return;
  if(l.over){this.gaps.push(+(l.t-this.at).toFixed(1));this.leave();this.closed=true;return;}
  if(l.rooms.size>this.rooms){this.leave();this.rooms=l.rooms.size;this.open={key:l.room??'',found:false};}
  else if(this.open&&l.room!==this.open.key)this.leave();
  for(const c of cues){const f=told(c);if(f)this.add(f.kind,f.what,l);}
  if(l.machines>this.machines){this.machines=l.machines;if(!this.worked.some(q=>Math.hypot(q.x-l.p.x,q.z-l.p.z)<SAME)){this.worked.push({...l.p});this.add('works','',l);}}
 }
 private add(kind:FindKind,what:string,l:Look){
  if(this.open&&l.room===this.open.key&&!this.open.found){this.open.found=true;this.full++;}
  this.list.push({kind,what,t:+l.t.toFixed(1),x:+l.p.x.toFixed(1),z:+l.p.z.toFixed(1),floor:l.floor>7?2:l.floor>2.4?1:0,room:l.room,seconds:+(l.t-this.at).toFixed(1),metres:Math.round(l.metres-this.from),vain:this.since});
  this.gaps.push(+(l.t-this.at).toFixed(1));this.at=l.t;this.from=l.metres;this.since=0;
 }
 /** A room is judged when he is out of it again. */
 private leave(){if(!this.open)return;if(this.open.found)this.row=0;else{this.since++;this.worst=Math.max(this.worst,++this.row);}this.open=null;}
 result(t:number):Found{return {list:this.list,rooms:this.rooms,full:this.full,vain:this.worst,gaps:this.closed?this.gaps:[...this.gaps,+(t-this.at).toFixed(1)]};}
}

import type {Bead} from './magatama.ts';
import type {Obstacle,Position} from './movement.ts';
import type {WorldCue} from './world-cues.ts';
import {nearbyObstacles} from './spatial.ts';
import {octant,type Colour,type District,type DistrictOf} from './districts.ts';

/** The guidance of the game: one cold lantern on every crossing. Lit, it counts what is left in its own district with
 * flames and leans toward the next place worth going to; in the finale all of them lean home. */
export type Family='wood'|'stone'|'iron'|'paper';
/** `position` is the middle of the crossing: readings are taken from there and masks are called there. `corner` is where
 * the lantern stands. */
export type Site={index:number;district:District;cell:string;position:Position;corner:Position;family:Family};
export type Reading={colour:Colour;count:number;lean:number|null;upstairs:boolean};
export type SiteState='unlit'|'lighting'|'lit'|'snuffed'|'homeward';
export type LanternEvent={kind:'lit';site:Site;reading:Reading;again:boolean}|{kind:'snuffed';site:Site}|{kind:'changed';site:Site;reading:Reading}|{kind:'home';site:Site;lean:number};
export const LANTERN={size:.44,height:1.25,clearance:.48,reach:2.4,view:Math.cos(Math.PI/3),seconds:1.2,grace:.3,move:.3,leave:3.2,finaleSeconds:.3,snuffRadius:2.6,snuffSeconds:2,homeStep:.15,flameRadius:2.5} as const;
/** Colour of a flame and, paler, of the light it sheds. Without a bead colour a flame is nearly white. */
export const FLAME:Readonly<Record<Colour|'none',string>>={blue:'#6fb8ec',red:'#e2604a',gold:'#f6d9a0',none:'#dfe6e4'};
const CORNERS=[[1,-1],[-1,-1],[1,1],[-1,1]] as const,OFFSETS=[1.55,1.45,1.35,1.25];
const FAMILY:Readonly<Record<string,Family>>={stone:'stone',cave:'stone',field:'stone',factory:'iron',bath:'iron',cistern:'iron',shop:'paper',yokocho:'paper'};
const NONE:readonly LanternEvent[]=[];

/** A lantern stands where walks cross: in the first free corner of the crossing nearest to the middle of the district.
 * `inRoom` and `blocked` are in metres. Furniture in every corner moves it to the next crossing, never into a wall. */
export function lanternSites(list:readonly District[],sectors:readonly {x1:number;x2:number;z1:number;z2:number}[],nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>,inRoom:(x:number,z:number)=>boolean,blocked:readonly Obstacle[],/** The crossings that the plan has chosen come first, as long as one of their corners is free. */first?:ReadonlySet<string>):Site[]{
 const walls=blocked as Obstacle[],half=LANTERN.clearance/2,open=[...nodes].filter(([,p])=>!inRoom(p.x,p.z)).map(([cell,p])=>({cell,p,ways:graph.get(cell)?.length??0}));
 const corner=(p:Position)=>{for(const o of OFFSETS)for(const [sx,sz] of CORNERS){const x=p.x+sx*o,z=p.z+sz*o;if(!nearbyObstacles(walls,x-half,z-half,x+half,z+half).some(b=>x+half>b.minX&&x-half<b.maxX&&z+half>b.minZ&&z-half<b.maxZ))return {x,z};}return null;};
 const sites:Site[]=[];
 for(const district of list){
  // The rectangle whose middle is this district's: the two lists may come in different orders.
  const s=sectors.find(s=>(s.x1+s.x2)*2===district.centre.x&&(s.z1+s.z2)*2===district.centre.z);if(!s)continue;
  const c=district.centre,far=(n:{p:Position})=>Math.hypot(n.p.x-c.x,n.p.z-c.z);
  const own=open.filter(n=>n.p.x>=s.x1*4&&n.p.x<=s.x2*4&&n.p.z>=s.z1*4&&n.p.z<=s.z2*4).sort((a,b)=>+!!first?.has(b.cell)-+!!first?.has(a.cell)||+(b.ways>=3)-+(a.ways>=3)||far(a)-far(b)||a.p.x-b.p.x||a.p.z-b.p.z);
  for(const n of own){const at=corner(n.p);if(!at)continue;sites.push({index:district.index,district,cell:n.cell,position:{...n.p},corner:at,family:FAMILY[district.kind]??'wood'});break;}
 }
 return sites;
}
export function lanternBlocker(s:Site):Obstacle{const h=LANTERN.size/2;return {minX:s.corner.x-h,maxX:s.corner.x+h,minZ:s.corner.z-h,maxZ:s.corner.z+h,minY:0,maxY:LANTERN.height};}
/** The map and the lanterns both have to notice dropped beads even when the total is unchanged. */
export function beadStamp(beads:readonly Bead[],key:number){
 for(let i=0;i<beads.length;i++){const b=beads[i];key=(Math.imul(key,5)+(b.collected||b.offered?1:0)+(b.dropped?2:0))|0;}
 return key;
}
/** What the flames say. Beads that fell with a captured visitor have their own mark and are not counted. */
export function readLantern(s:Site,beads:readonly Bead[],at:DistrictOf):Reading{
 const colour=s.district.colour;let count=0,above=false,next:Bead|null=null,near=Infinity;
 for(const b of beads){
  if(b.color!==colour||b.collected||b.offered||b.dropped)continue;
  if(b.floor>=1){above=true;continue;}
  if(at(b.position,colour).index===s.index){count++;continue;}
  const d=Math.hypot(b.position.x-s.position.x,b.position.z-s.position.z);if(d<near||d===near&&next&&b.id<next.id){near=d;next=b;}
 }
 return {colour,count,lean:next?octant(s.position,next.position):null,upstairs:count===0&&!next&&above};
}
const same=(a:Reading,b:Reading)=>a.count===b.count&&a.lean===b.lean&&a.upstairs===b.upstairs;
const burning=(s:SiteState)=>s==='lit'||s==='homeward';

export class CrossingLanterns{
 readonly sites:readonly Site[];
 private readonly at:DistrictOf;private readonly state:SiteState[];private readonly read:(Reading|null)[];private readonly ever:Uint8Array;private readonly threat:Float64Array;
 private site:Site|null=null;private from:'unlit'|'snuffed'='unlit';private share=0;private held=0;private beadKey=-1;
 private home:{lean:(s:Site)=>number|null;queue:Site[];next:number}|null=null;
 last:{site:Site;reading:Reading}|null=null;
 constructor(sites:readonly Site[],at:DistrictOf){this.sites=sites;this.at=at;this.state=sites.map(()=>'unlit');this.read=sites.map(()=>null);this.ever=new Uint8Array(sites.length);this.threat=new Float64Array(sites.length);}
 /** In the order of `sites`. Homeward flames read as a colourless count of 0 with the way home as their lean. */
 get states():readonly SiteState[]{return this.state;}
 get readings():readonly (Reading|null)[]{return this.read;}
 get progress(){return this.share;}
 get active(){return this.site;}
 /** How many the visitor has lit so far, whether or not they still burn. */
 get lit(){let n=0;for(const e of this.ever)n+=e;return n;}
 /** The dark lantern within reach, in front of the visitor and with nothing in between. Its own body does not count as an
  * obstacle, so `clear` may be given the same walls the visitor collides with. */
 near(p:Position,yaw:number,floor:number,clear:(a:Position,b:Position)=>boolean):Site|null{return this.find(p,floor,clear,yaw);}
 /** The same without looking at it: in the finale a flame leaps over as one runs past. */
 passing(p:Position,floor:number,clear:(a:Position,b:Position)=>boolean):Site|null{return this.find(p,floor,clear,null);}
 private find(p:Position,floor:number,clear:(a:Position,b:Position)=>boolean,yaw:number|null){
  if(!(floor<1))return null;let best:Site|null=null,near:number=LANTERN.reach;
  for(let i=0;i<this.sites.length;i++){
   if(burning(this.state[i]))continue;const s=this.sites[i],dx=s.corner.x-p.x,dz=s.corner.z-p.z,d=Math.hypot(dx,dz);
   if(!(d<=near)||yaw!==null&&!((-Math.sin(yaw)*dx-Math.cos(yaw)*dz)>=LANTERN.view*d)||!this.open(p,s,clear))continue;near=d;best=s;
  }
  return best;
 }
 /** The line ends just before the lantern's own body. */
 private open(p:Position,s:Site,clear:(a:Position,b:Position)=>boolean){const dx=s.corner.x-p.x,dz=s.corner.z-p.z,d=Math.hypot(dx,dz),t=(d-LANTERN.size*.75)/d;return !(t>0)||clear(p,{x:p.x+dx*t,z:p.z+dz*t});}
 /** Holds a light to a lantern. */
 begin(s:Site){
  const i=this.sites.indexOf(s),state=this.state[i];if(i<0||this.site===s||state!=='unlit'&&state!=='snuffed')return;
  this.cancel();this.site=s;this.from=state;this.state[i]='lighting';this.share=0;this.held=0;
 }
 private cancel(){if(this.site)this.state[this.sites.indexOf(this.site)]=this.from;this.site=null;this.share=0;this.held=0;}
 /** `dt` drives the hand that lights, also while time stands still; `liveDt` everything else. `struck` is any hit, chase
  * or capture; `touching` the lantern the visitor passes (used in the finale only). */
 step(dt:number,liveDt:number,i:{position:Position;floor:number;move:number;running:boolean;struck:boolean;finale:boolean;touching:Site|null;masks:readonly {position:Position;floor:number;awake:boolean}[];beads:readonly Bead[]}):readonly LanternEvent[]{
  dt=dt>0?dt:0;liveDt=liveDt>0?liveDt:0;let events:LanternEvent[]|null=null;const say=(e:LanternEvent)=>{(events??=[]).push(e);};
  if(this.refresh(i.beads))this.sites.forEach((site,n)=>{
   if(this.state[n]!=='lit')return;const now=readLantern(site,i.beads,this.at);if(same(now,this.read[n]!))return;
   this.read[n]=now;if(this.last?.site===site)this.last={site,reading:now};say({kind:'changed',site,reading:now});
  });
  if(i.finale&&i.touching&&i.touching!==this.site)this.begin(i.touching);
  if(this.site)this.kindle(dt,i,say);
  if(this.home)this.lead(liveDt,say);
  if(liveDt)this.haunt(liveDt,i.masks,say);
  return events??NONE;
 }
 private kindle(dt:number,i:{position:Position;floor:number;move:number;running:boolean;struck:boolean;finale:boolean;touching:Site|null;beads:readonly Bead[]},say:(e:LanternEvent)=>void){
  const s=this.site!,n=this.sites.indexOf(s),away=!(i.floor<1)||Math.hypot(s.corner.x-i.position.x,s.corner.z-i.position.z)>LANTERN.leave;
  // The press itself often comes with a last step; only what follows it counts as walking away.
  const settled=this.held>=LANTERN.grace-1e-9;this.held+=dt;
  if(away||i.struck||(i.finale?i.touching!==s:settled&&(i.move>LANTERN.move||i.running))){this.cancel();return;}
  this.share=Math.min(1,this.share+dt/(i.finale?LANTERN.finaleSeconds:LANTERN.seconds));if(this.share<1-1e-9)return;
  const again=this.from==='snuffed';this.site=null;this.share=0;this.ever[n]=1;this.threat[n]=0;
  if(this.home){this.send(n,say);return;}
  const reading=readLantern(s,i.beads,this.at);this.state[n]='lit';this.read[n]=reading;this.last={site:s,reading};say({kind:'lit',site:s,reading,again});
 }
 private lead(liveDt:number,say:(e:LanternEvent)=>void){
  const home=this.home!;if(!home.queue.length)return;home.next-=liveDt;
  while(home.queue.length&&home.next<=1e-9&&liveDt>0){home.next+=LANTERN.homeStep;const n=this.sites.indexOf(home.queue.shift()!);if(this.state[n]!=='homeward')this.send(n,say);}
 }
 private send(n:number,say:(e:LanternEvent)=>void){
  const site=this.sites[n],lean=this.home!.lean(site);if(this.site===site){this.site=null;this.share=0;}
  this.state[n]='homeward';this.threat[n]=0;this.read[n]={colour:site.district.colour,count:0,lean,upstairs:false};
  // At the altar's own door there is no way left to point: its light still has to change.
  say(lean===null?{kind:'changed',site,reading:this.read[n]!}:{kind:'home',site,lean});
 }
 /** A mask that lingers beside a flame puts it out. Nothing announces it. */
 private haunt(liveDt:number,masks:readonly {position:Position;floor:number;awake:boolean}[],say:(e:LanternEvent)=>void){
  for(let n=0;n<this.sites.length;n++){
   if(this.state[n]!=='lit')continue;const site=this.sites[n],c=site.corner;let close=false;
   for(const m of masks)if(m.awake&&m.floor<1&&Math.hypot(m.position.x-c.x,m.position.z-c.z)<=LANTERN.snuffRadius){close=true;break;}
   if(!close){this.threat[n]=0;continue;}
   if((this.threat[n]+=liveDt)<LANTERN.snuffSeconds-1e-9)continue;
   this.threat[n]=0;this.state[n]='snuffed';this.read[n]=null;say({kind:'snuffed',site});
  }
 }
 /** Whether any bead was taken, dropped or put back since the last look. */
 private refresh(beads:readonly Bead[]){
  const key=beadStamp(beads,beads.length);
  if(key===this.beadKey)return false;this.beadKey=key;return true;
 }
 /** The burning lantern whose light falls on somebody. Without `clear` the caller has to look for walls in between. */
 flameNear(p:Position,floor:number,clear?:(a:Position,b:Position)=>boolean):Site|null{
  if(!(floor<1))return null;let best:Site|null=null,near:number=LANTERN.flameRadius;
  for(let n=0;n<this.sites.length;n++){if(!burning(this.state[n]))continue;const s=this.sites[n],d=Math.hypot(s.corner.x-p.x,s.corner.z-p.z);if(d<=near&&(!clear||this.open(p,s,clear))){near=d;best=s;}}
  return best;
 }
 /** Gallery: everything burns and calls nobody. */
 lightAll(beads:readonly Bead[]){this.cancel();this.home=null;this.refresh(beads);this.sites.forEach((s,n)=>{this.state[n]='lit';this.ever[n]=1;this.read[n]=readLantern(s,beads,this.at);});}
 /** The omen: every lantern lit in this run burns again, the nearest first, and shows the way on foot instead. */
 homeward(from:Position,lean:(s:Site)=>number|null){
  this.cancel();const far=(s:Site)=>Math.hypot(s.corner.x-from.x,s.corner.z-from.z);
  this.home={lean,queue:this.sites.filter((_,n)=>this.ever[n]).sort((a,b)=>far(a)-far(b)||a.index-b.index),next:0};
 }
 /** A capture ends the finale: the flames speak of beads again. */
 cancelHome(beads:readonly Bead[]){
  if(!this.home)return;this.cancel();this.home=null;this.refresh(beads);
  this.sites.forEach((s,n)=>{if(!this.ever[n])return;this.state[n]='lit';this.read[n]=readLantern(s,beads,this.at);if(this.last?.site===s)this.last={site:s,reading:this.read[n]!};});
 }
 reset(){this.site=null;this.share=0;this.held=0;this.beadKey=-1;this.home=null;this.last=null;this.state.fill('unlit');this.read.fill(null);this.ever.fill(0);this.threat.fill(0);}
}

/** The lantern as a lamp of the light field. */
export const LANTERN_LAMP={power:13,faint:6,y:1.42,/** Share of the way from its corner to the middle of the crossing. */forward:.45,/** How far its colour is pulled to white. */pale:.25,/** Brightness of the paper. One of these stands beside every start, and the goal far off has to win against it. */paper:.5} as const;
/** Where the lantern shines from. In the corner itself its light would burn out both walls, the flames in front of them
 * would vanish and little would reach the crossing. */
export const lanternLamp=(s:Site)=>({x:s.corner.x+(s.position.x-s.corner.x)*LANTERN_LAMP.forward,y:LANTERN_LAMP.y,z:s.corner.z+(s.position.z-s.corner.z)*LANTERN_LAMP.forward,floor:0});
const linear=(hex:string)=>[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const light=(hex:string):readonly [number,number,number]=>{const [r,g,b]=linear(hex).map(v=>(v+(1-v)*LANTERN_LAMP.pale)*LANTERN_LAMP.paper);return [r,g,b];};
const LIGHTS={blue:light(FLAME.blue),red:light(FLAME.red),gold:light(FLAME.gold),none:light(FLAME.none)};
/** Power in candela and linear colour of a lantern in the light field right now. */
export function lanternLight(state:SiteState,reading:Reading|null):{power:number;color:readonly [number,number,number]}{
 if(state==='homeward')return {power:LANTERN_LAMP.power,color:LIGHTS.none};
 if(state!=='lit'||!reading)return {power:0,color:LIGHTS.none};
 return reading.count>0?{power:LANTERN_LAMP.power,color:LIGHTS[reading.colour]}:{power:reading.upstairs?LANTERN_LAMP.power:LANTERN_LAMP.faint,color:LIGHTS.none};
}
/** What is told when a flame catches. */
export function lanternCue(e:Extract<LanternEvent,{kind:'lit'}>):Extract<WorldCue,{kind:'lantern'}>{
 const {colour,count,lean,upstairs}=e.reading;return {kind:'lantern',act:e.again?'again':'lit',colour,count,lean,kana:e.site.district.kana,upstairs,spent:count===0&&lean===null&&!upstairs};
}

import {DataUtils} from 'three';
import {NIGHT_BOUNDS,nightShare,type Night} from './open-air.ts';
import type {SightDoor,Sightlines} from './sightlines.ts';

/** Every lamp in the stage, resolved into a small map that any surface can read.
 *
 * Each texel describes the light arriving there as one virtual lamp: where it hangs relative to the texel, how strong it
 * is and its colour. Walls and closed doors are already taken out, so a lantern lights its own corridor at any distance
 * and nothing behind the plaster, at the cost of a texture read instead of one light per lamp. When a door slides open or
 * a lamp dies, only the lamps concerned are cast again and the difference fades in. */
export type FieldLamp={x:number;y:number;z:number;floor:number;color:readonly [number,number,number];power:number;/** Height of the ground it was hung over; without it, of the ground below it. */lift?:number};
/** A patch of light for the eye alone. Its radius in metres must fit inside the room, clear of doors and walls. */
export type LightPool=FieldLamp & {radius:number;shape?:'round'|'square'};
export type Region={layer:number;x1:number;z1:number;x2:number;z2:number};
export const LAMP_REACH=13,LAMP_SOFTNESS=.24;
/** Metres from the trodden line that a texel of `notes` can tell apart. */
export const WEAR_SPAN=2;
const SIZE=4,EYE=1.1,FLOORS=[0,4.8,9.6],CHANNELS=7,FADE=.55,FAR=60,GUTTER=1.2,POOL_REACH=10;
/** From this many metres on a change waits its turn: one of them in so many calls. */
const BEYOND=40,EVERY=4;
/** Milliseconds of work between two chances for the page to draw. */
const SLICE=4;
/** Rows of texels, and cells full of questions to the night, that are done without looking at the clock. */
const ROWS=64,ASK=8;
type Hue=readonly [number,number,number];
type Blocks=Map<number,Float32Array>;
type Lift=(x:number,z:number,floor?:number)=>number;
/** A difference on its way in. `lamp` is −1 for a door; otherwise the lamp goes `from` one power `to` another. */
type Fade={change:Blocks;/** What it covers on each storey. */boxes:readonly Region[];at:number;seconds:number;share:number;lamp:number;from:number;to:number;x:number;z:number};
/** A night that also knows where one walks on boards under the open sky: a bridge without a roof. */
export type NightField=Night&{boards?(cx:number,cz:number):boolean};
/** What the map writes there for the whole sky: a little less, so that the shader can tell wood from gravel. */
export const OPEN_BOARDS=.92;
/** Which storey a height above the local ground belongs to; the same thresholds as `lampLevelGLSL`. */
export const storeyAt=(y:number)=>y>=9.42?2:y>=4.62?1:0;
const shed=(power:number,hue:Hue):Hue=>[power*hue[0],power*hue[1],power*hue[2]];
const slow=(t:number)=>t*t*(3-2*t);
/** How far a fade has come. A long one is a flame running out of oil: it sinks, catches itself twice and is gone. */
export const fadeShare=(t:number,seconds:number,dying:boolean)=>t>=1?1:!(t>0)?0:dying&&seconds>=GUTTER?Math.min(1,Math.max(0,slow(t)+.30*Math.sin(t*Math.PI*5)*Math.sin(t*Math.PI))):t;
const overlap=(a:Region,b:Region)=>a.layer===b.layer&&a.x1<b.x2&&b.x1<a.x2&&a.z1<b.z2&&b.z1<a.z2;
const area=(r:Region)=>(r.x2-r.x1)*(r.z2-r.z1);
/** Adds a box to upload. Boxes are joined only when that sends no texel more than sending both. */
export function noteRegion(list:Region[],next:Region){
 for(let i=0;i<list.length;i++){const r=list[i];if(!overlap(r,next))continue;
  const u={layer:r.layer,x1:Math.min(r.x1,next.x1),z1:Math.min(r.z1,next.z1),x2:Math.max(r.x2,next.x2),z2:Math.max(r.z2,next.z2)};
  if(area(u)<=area(r)+area(next)){list.splice(i,1);noteRegion(list,u);return;}
 }
 list.push(next);
}
export class LampField{
 /** `layers` counts storeys; the ground's own height lies in one more layer of `light` when there is a `liftLayer`. */
 readonly width:number;readonly height:number;readonly layers:number;readonly minX:number;readonly minZ:number;readonly metres:readonly [number,number];
 /** Half floats: strength-weighted offset x, offset z, height above the ground of its storey, and the strength itself.
  * In the ground's own layer: its height, from where to where above it the moon is to be seen, and the share of the open sky.
  * A share below nothing says that this field knows no night of its own and `tint` decides. */
 readonly light:Uint16Array;
 /** Square root of the lamp colour, and how open the texel is to the sky. */
 readonly tint:Uint8Array;
 /** Two bytes per texel: distance from the line people walk in a corridor, and how brightly a lamp shade standing here glows. */
 readonly notes:Uint8Array;
 /** Texels that changed since the last upload. */
 readonly dirty:Region[]=[];readonly dirtyNotes:Region[]=[];
 readonly liftLayer:number|null;
 private readonly sight:Sightlines;private readonly lamps:readonly FieldLamp[];private readonly floors:readonly number[];private readonly texels:number;private readonly area:number;
 private readonly blocks:Blocks=new Map();private readonly doors:SightDoor[];private readonly pale:number;private readonly fades:Fade[]=[];
 /** Separate so that no pool counts towards levelAt, even while a door or a lamp is changing. */
 private pools?:Blocks;
 /** What each lamp has been cast with, its colour, and what it burns with when it is first lit: the measure for its shade. */
 private readonly power:Float64Array;private readonly hues:Hue[];private readonly full:Float64Array;
 private readonly asked=new Map<number,{power:number;seconds:number;color:Hue}>();
 /** Metres the ground lies above the datum, per texel and under each lamp. */
 private readonly ground:Float32Array|null=null;private readonly under:Float32Array;private readonly lift?:Lift;
 private readonly scratch:Float64Array;private readonly touched=new Set<number>();
 /** Blocks of finished fades, for the next ones, and the calls that a distant change still has to wait. */
 private readonly spare:Float32Array[]=[];private readonly close:number[]=[];private wait=0;
 /** `doors` are the very objects the sight grid was built with; the field opens and closes them by itself. `pale` pulls
  * every lamp's colour toward white. Where the ground rises, `lift` says by how much; lamps are given in heights above it.
  * `night` is asked where the sky is open; it needs the ground's layer. With `sliced` the map stays empty until `raise` has run. */
 constructor(sight:Sightlines,lamps:readonly FieldLamp[],doors:SightDoor[]=[],texels=8,pale=0,floors:readonly number[]=FLOORS,lift?:Lift,night?:NightField,sliced=false){
  this.pale=pale;this.sight=sight;this.lamps=lamps;this.doors=doors;this.texels=texels;this.floors=floors;this.area=sight.columns*sight.rows;this.scratch=new Float64Array(texels*texels*CHANNELS);
  const width=this.width=sight.columns*texels,height=this.height=sight.rows*texels;this.layers=sight.layers;this.minX=sight.minX*SIZE-SIZE/2;this.minZ=sight.minZ*SIZE-SIZE/2;this.metres=[sight.columns*SIZE,sight.rows*SIZE];this.liftLayer=lift?this.layers:null;
  const plane=width*height;this.light=new Uint16Array(plane*(this.layers+(lift?1:0))*4);this.tint=new Uint8Array(plane*this.layers*4);this.notes=new Uint8Array(plane*this.layers*2);
  this.lift=lift;this.under=Float32Array.from(lamps,l=>l.lift??lift?.(l.x,l.z,l.floor)??0);
  if(lift)this.ground=new Float32Array(plane);
  this.power=Float64Array.from(lamps,l=>l.power>0?l.power:0);this.full=this.power.slice();this.hues=lamps.map(({color:c})=>[c[0],c[1],c[2]]);
  this.work=this.fill(lift&&night);if(!sliced)for(const _ of this.raise());
 }
 private work:Generator<void>|null;
 /** Does what the constructor left to do, a few milliseconds at a time. */
 *raise():Generator<void>{const {work}=this;this.work=null;if(work)yield* this.slices(work);}
 private *slices(work:Generator<void>):Generator<void>{let from=performance.now();for(const _ of work)if(performance.now()-from>SLICE){yield;from=performance.now();}}
 /** Once after raise and before the first upload. Only the columns under these circles need resolving again. */
 *addPools(pools:readonly LightPool[]):Generator<void>{if(pools.length)yield* this.slices(this.paint(pools));}
 private *paint(pools:readonly LightPool[]):Generator<void>{
  const blocks=this.pools??=new Map(),{minX,minZ,columns,rows}=this.sight;
  for(const pool of pools){
   const {x,z,power}=pool,r=Math.min(POOL_REACH,pool.radius);if(!(r>0&&power>0))continue;
   const layer=this.storey(pool),under=pool.lift??this.lift?.(x,z,pool.floor)??0,colour=shed(power,pool.color);
   const x1=Math.max(minX,Math.round((x-r)/SIZE)),x2=Math.min(minX+columns-1,Math.round((x+r)/SIZE));
   const z1=Math.max(minZ,Math.round((z-r)/SIZE)),z2=Math.min(minZ+rows-1,Math.round((z+r)/SIZE));
   for(let cz=z1;cz<=z2;cz++)for(let cx=x1;cx<=x2;cx++){
    const at=layer*this.area+(cz-minZ)*columns+cx-minX;
    this.pour(pool,under,power,colour,at,layer,cx,cz,blocks,false,r,pool.shape==='square');
   }
   yield;
  }
  yield* this.columns(blocks);
 }
 private *fill(night?:NightField):Generator<void>{
  const {lamps,width,height,light,tint,notes,ground,texels,lift}=this,step=SIZE/texels,base=this.layers*height*width*4;
  // Ten megabytes that nobody has touched yet take their time: a storey's worth of rows after the other.
  for(let from=0;from<tint.length;from+=ROWS*width*4){const to=Math.min(tint.length,from+ROWS*width*4);for(let k=from;k<to;k+=4){tint[k]=255;tint[k+1]=186;tint[k+2]=122;}notes.fill(255,from/2,to/2);yield;}
  if(ground&&lift)for(let j=0;j<height;j++){
   for(let i=0;i<width;i++){const h=lift(this.minX+(i+.5)*step,this.minZ+(j+.5)*step),p=base+(j*width+i)*4;ground[j*width+i]=h;light[p]=DataUtils.toHalfFloat(h);if(!night)light[p+3]=0xbc00;}
   yield;
  }
  for(let i=0;i<lamps.length;i++){this.cast(i,this.power[i],shed(this.power[i],this.hues[i]),this.blocks);yield;}
  yield* this.columns(this.blocks);
  yield* this.sky(night?1:0);if(night)yield* this.night(night);yield* this.wear();for(let i=0;i<lamps.length;i++)if(!this.power[i]){this.shade(i);yield;}
 }
 private *columns(blocks:Blocks):Generator<void>{
  const {touched}=this;touched.clear();
  for(const at of blocks.keys()){
   const foot=this.foot(at);if(touched.has(foot))continue;
   touched.add(foot);this.column(foot);yield;
  }
  touched.clear();
 }
 /** The storey on which the air over a cell stands. */
 private foot(at:number){while(this.sight.hangs(at))at-=this.area;return at;}
 /** Works out what the shader reads in a cell and in all the air above it. A wall that runs on from one storey of the map into
  * the next is lit by the same lamps from the same places: every other answer up there is a straight edge across the wall. */
 private column(foot:number){
  const {scratch,area,floors,sight,blocks,fades}=this,total=area*this.layers;scratch.fill(0);let layer=Math.floor(foot/area),eye=EYE;
  for(let at=foot;;){
   if(eye!==EYE&&this.lamplit(at)){this.weigh(eye);eye=EYE;}
   const own=blocks.get(at);if(own)for(let o=0;o<own.length;o++)scratch[o]+=own[o];
   for(const f of fades){const change=f.change.get(at);if(change)for(let o=0;o<change.length;o++)scratch[o]+=change[o]*f.share;}
   const pool=this.pools?.get(at);if(pool)for(let o=0;o<pool.length;o++)scratch[o]+=pool[o];
   this.resolve(at,scratch,eye);at+=area;if(at>=total||!sight.hangs(at))return;
   // The same lamps, measured from the next floor.
   const rise=floors[layer+1]-floors[layer];layer++;eye-=rise;for(let o=0;o<scratch.length;o+=CHANNELS)scratch[o+3]-=scratch[o]*rise;
  }
 }
 /** Whether lamps shed light into this very storey of a cell, not only from the storey below. */
 private lamplit(at:number){if(this.blocks.has(at)||this.pools?.has(at))return true;for(const f of this.fades)if(f.change.has(at))return true;return false;}
 /** The lamps of a deck count by what they give at the chest of whoever stands on it. What comes up from the ground was counted
  * down there, at `eye`: told apart no longer, a lantern on a tower would burn forty times too bright over its own boards. */
 private weigh(eye:number){
  const {scratch}=this,S2=LAMP_SOFTNESS**2;
  for(let o=0;o<scratch.length;o+=CHANNELS){const w=scratch[o];if(w<=1e-5)continue;const flat=(scratch[o+1]/w)**2+(scratch[o+2]/w)**2+S2,h=scratch[o+3]/w,k=(flat+(h-eye)**2)/(flat+(h-EYE)**2);for(let c=0;c<CHANNELS;c++)scratch[o+c]*=k;}
 }
 private layerOf(floor:number){return Math.min(floor>9?2:floor>4?1:0,this.layers-1);}
 /** Adds what one lamp sheds through the walls and doors as they stand now: `power` for the direction, `colour` in light. */
 private cast(index:number,power:number,colour:Hue,into:Blocks){
  if(!power&&!colour[0]&&!colour[1]&&!colour[2])return;
  if(!this.stand(index))return;const {sight}=this,lamp=this.lamps[index],open=this.storey(lamp)>0;
  // Out in the open no wall stands up there that could keep a lamp out of the upper half of a hall next door: its own walls do.
  sight.each((at,l,cx,cz)=>{if(!open||!sight.hangs(at)||sight.bare(at))this.pour(lamp,this.under[index],power,colour,at,l,cx,cz,into,false);});
 }
 /** The storey a lamp is looked from. A lamp under the ceiling of a high hall shines into the air of the whole hall: counted to
  * the upper storey alone, it would light the walls down to a ruler at 4.62 m and leave the floor below it dark. */
 private storey(lamp:FieldLamp){
  const {sight}=this,cell=(Math.round((lamp.z+.01)/SIZE)-sight.minZ)*sight.columns+Math.round((lamp.x+.01)/SIZE)-sight.minX,own=this.layerOf(lamp.floor);
  // Not so on a tower in the open: there the walls at its foot would cut the light on its deck.
  if(sight.bare(own*this.area+cell))return own;let layer=own;while(layer&&sight.hangs(layer*this.area+cell))layer--;return layer;
 }
 /** Looks from a lamp. From exactly on the border of two cells the flood would only leave through one of them. */
 private stand(index:number){const {sight}=this,lamp=this.lamps[index];sight.look(lamp.x+.01,lamp.z+.01,this.storey(lamp),LAMP_REACH);return !sight.lost;}
 /** With `change` only what has changed since the last look. A pool's radius already keeps it inside its room,
  * so the circle needs no look and never changes when a door slides open. */
 private pour(lamp:FieldLamp,under:number,power:number,colour:Hue,at:number,l:number,cx:number,cz:number,into:Blocks,change:boolean,radius?:number,square=false){
  const {sight,texels,floors,ground,width}=this,step=SIZE/texels,R2=(radius??LAMP_REACH)**2;
  const flatH=lamp.y-floors[l],x0=cx*SIZE-SIZE/2+step/2-lamp.x,z0=cz*SIZE-SIZE/2+step/2-lamp.z,row=((cz-sight.minZ)*width+cx-sight.minX)*texels;let block=into.get(at);
  for(let j=0;j<texels;j++)for(let i=0;i<texels;i++){
   const dx=x0+i*step,dz=z0+j*step,flat=dx*dx+dz*dz;
   // Windows on four sides light the corners of a square roof. A larger circle would
   // also spill into the passages beside it. The fourth powers round off the corners.
   const edge=square?(dx**4+dz**4)/(R2*R2):0;
   if(square?edge>=1:flat>R2)continue;
   const seen=radius?1:(sight.seen[at]?sight.exposure(at,dx,dz,.3):0)-(change?sight.exposedBefore(at,dx,dz,.3):0);
   if(change?Math.abs(seen)<1e-6:seen<=0)continue;
   if(!block)into.set(at,block=this.spare.pop()?.fill(0)??new Float32Array(texels*texels*CHANNELS));
   // Uphill of the texel a lamp hangs higher over it than over its own feet.
   const window=1-(square?edge:(flat/R2)**2),h=ground?flatH+under-ground[row+j*width+i]:flatH,k=seen*window*window/(flat+(h-EYE)**2+LAMP_SOFTNESS**2),w=power*k,o=(j*texels+i)*CHANNELS;
   block[o]+=w;block[o+1]-=w*dx;block[o+2]-=w*dz;block[o+3]+=w*h;block[o+4]+=k*colour[0];block[o+5]+=k*colour[1];block[o+6]+=k*colour[2];
  }
 }
 /** Turns the sums of one cell into the virtual lamp the shader reads. It is exact at one height over the floor of the storey:
  * at the chest of whoever stands there. */
 private resolve(at:number,block:ArrayLike<number>,eye:number){
  const {texels,width,height,light,tint}=this,layer=Math.floor(at/this.area),cell=at-layer*this.area,ci=cell%this.sight.columns,cj=(cell-ci)/this.sight.columns,half=(v:number)=>DataUtils.toHalfFloat(Math.max(-60000,Math.min(60000,v)));
  for(let j=0;j<texels;j++)for(let i=0;i<texels;i++){
   const o=(j*texels+i)*CHANNELS,w=block[o],p=(layer*height*width+(cj*texels+j)*width+ci*texels+i)*4;if(w<=1e-5){light[p]=light[p+1]=light[p+2]=light[p+3]=0;continue;}
   const x=block[o+1]/w,z=block[o+2]/w,h=block[o+3]/w,strength=w*(x*x+z*z+(h-eye)**2+LAMP_SOFTNESS**2);
   light[p]=half(strength*x);light[p+1]=half(strength*z);light[p+2]=half(strength*h);light[p+3]=half(strength);
   const peak=Math.max(block[o+4],block[o+5],block[o+6],1e-6);for(let c=0;c<3;c++){const v=Math.max(0,block[o+4+c])/peak;tint[p+c]=Math.round(Math.sqrt(v+(1-v)*this.pale)*255);}
  }
 }
 /** Sky openness reaches one cell indoors through an opening. */
 private *sky(from:number):Generator<void>{
  const {sight,area,texels,width,height,tint}=this,{columns,rows}=sight;
  for(let layer=from;layer<this.layers;layer++)for(let cj=0;cj<rows;cj++){yield;for(let ci=0;ci<columns;ci++){
   const at=layer*area+cj*columns+ci,own=sight.isOpenAir(at);
   const east=ci+1<columns&&!own&&!sight.blockedEast(at)&&sight.isOpenAir(at+1),west=ci>0&&!own&&!sight.blockedEast(at-1)&&sight.isOpenAir(at-1),south=cj+1<rows&&!own&&!sight.blockedSouth(at)&&sight.isOpenAir(at+columns),north=cj>0&&!own&&!sight.blockedSouth(at-columns)&&sight.isOpenAir(at-columns);
   if(!own&&!east&&!west&&!south&&!north)continue;
   for(let j=0;j<texels;j++)for(let i=0;i<texels;i++){
    const u=(i+.5)/texels,v=(j+.5)/texels,open=own?1:Math.max(east?u:0,west?1-u:0,south?v:0,north?1-v:0)**2*.8;
    tint[(layer*height*width+(cj*texels+j)*width+ci*texels+i)*4+3]=Math.round(open*255);
   }
  }}
 }
 /** Moon and sky over the ground storey, for every height at once. The shader never mixes two cells here, but the coping of a
  * garden wall lies a hand beyond the border of its garden: the first row of texels in the mass of a house carries on what
  * lies before it. Nothing is ever carried under a roof. */
 private *night(night:NightField):Generator<void>{
  const {sight,texels,width,height,light,tint,ground}=this,{columns,rows}=sight,step=SIZE/texels,base=this.layers*height*width*4,here={low:0,high:0,sky:0},most=NIGHT_BOUNDS.most;
  const half=(v:number)=>DataUtils.toHalfFloat(Math.max(NIGHT_BOUNDS.least,Math.min(most,v))),asked=new Uint8Array(columns*rows);
  let done=0;for(let cj=0;cj<rows;cj++){for(let ci=0;ci<columns;ci++){
   const cx=ci+sight.minX,cz=cj+sight.minZ;asked[cj*columns+ci]=night.asked(cx,cz)?1:0;
   // Away from the gardens one answer holds for the whole cell.
   const whole=!asked[cj*columns+ci];if(whole)night.read(cx*SIZE,cz*SIZE,here);else if(++done%ASK===0)yield;
   const open=DataUtils.toHalfFloat(night.boards?.(cx,cz)?OPEN_BOARDS:1);
   for(let j=0;j<texels;j++)for(let i=0;i<texels;i++){
    const q=(cj*texels+j)*width+ci*texels+i,p=base+q*4,h=ground![q];if(!whole)night.read(this.minX+(ci*texels+i+.5)*step,this.minZ+(cj*texels+j+.5)*step,here);
    // Where the moon only shines below the boards it does not shine. Said by a border under the floor, the next texel would lift
    // both borders over the floor on its way to open ground: a pale line along the foot of a wall.
    const low=here.high<h?Math.max(here.low,h+NIGHT_BOUNDS.indoors):here.low;
    light[p+1]=half(low-h);light[p+2]=half(here.high-h);light[p+3]=here.sky===1?open:DataUtils.toHalfFloat(here.sky);
    if(here.sky)tint[q*4+3]=Math.round(nightShare(here,h+.02)*255);
   }
  }yield;}
  const copy=(ci:number,cj:number,di:number,dj:number)=>{
   const a=ci+di,b=cj+dj;if(a<0||b<0||a>=columns||b>=rows||asked[b*columns+a]||!night.solid(a+sight.minX,b+sight.minZ))return;const run=(d:number)=>d?1:texels;
   for(let n=0;n<run(dj);n++)for(let m=0;m<run(di);m++){
    const i=di<0?0:di>0?texels-1:m,j=dj<0?0:dj>0?texels-1:n,from=(cj*texels+j)*width+ci*texels+i,to=from+dj*width+di;for(let k=1;k<4;k++)light[base+to*4+k]=light[base+from*4+k];tint[to*4+3]=tint[from*4+3];
   }
  };
  // Straight neighbours last: what stands right before a wall counts for more than what stands round its corner.
  for(const straight of [false,true])for(let cj=0;cj<rows;cj++){for(let ci=0;ci<columns;ci++)if(asked[cj*columns+ci])for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)if((di||dj)&&(!di||!dj)===straight)copy(ci,cj,di,dj);yield;}
 }
 /** Where feet have polished the boards: along the middle of every corridor one cell wide, round its bends and up to its
  * doors, whether these stand open or not: feet of a hundred years did it, not of this night. Rooms and squares are crossed
  * anywhere and keep no line. */
 private *wear():Generator<void>{
  const {sight,area,texels,width,height,notes}=this,{columns,rows}=sight,leaf=new Set<string>();
  for(const {spec:d} of this.doors){const cx=d.alongX?Math.round(d.x/SIZE):Math.floor(d.x/SIZE),cz=d.alongX?Math.floor(d.z/SIZE):Math.round(d.z/SIZE);leaf.add((d.alongX?'s':'e')+((cz-sight.minZ)*columns+cx-sight.minX));}
  for(let layer=0;layer<this.layers;layer++){
   const base=layer*area,east=(c:number)=>!sight.blockedEast(base+c)&&!(!layer&&leaf.has('e'+c)),south=(c:number)=>!sight.blockedSouth(base+c)&&!(!layer&&leaf.has('s'+c)),square=new Uint8Array(area);
   for(let c=0;c<area-columns;c++)if((c+1)%columns&&east(c)&&east(c+columns)&&south(c)&&south(c+1))square[c]=square[c+1]=square[c+columns]=square[c+columns+1]=1;
   for(let cj=1;cj<rows-1;cj++)for(let ci=1;ci<columns-1;ci++){if(ci%ASK===1)yield;
    const c=cj*columns+ci;if(square[c])continue;const door=(side:string,cell:number)=>!layer&&leaf.has(side+cell);
    const ways=[east(c)||door('e',c),east(c-1)||door('e',c-1),south(c)||door('s',c),south(c-columns)||door('s',c-columns)];if(!ways.includes(true))continue;
    for(let j=0;j<texels;j++)for(let i=0;i<texels;i++){
     const x=((i+.5)/texels-.5)*SIZE,z=((j+.5)/texels-.5)*SIZE;let off=Infinity;
     if(ways[0])off=Math.min(off,Math.hypot(z,Math.min(0,x)));if(ways[1])off=Math.min(off,Math.hypot(z,Math.max(0,x)));if(ways[2])off=Math.min(off,Math.hypot(x,Math.min(0,z)));if(ways[3])off=Math.min(off,Math.hypot(x,Math.max(0,z)));
     notes[(layer*height*width+(cj*texels+j)*width+ci*texels+i)*2]=Math.round(Math.min(1,off/WEAR_SPAN)*255);
    }
   }
  }
 }
 /** Paper glows as much as its lamp burns: writes the level around a lamp, on every storey its shade reaches into. */
 private shade(index:number){
  const lamp=this.lamps[index],{texels,width,height,notes}=this,step=SIZE/texels,R=1.05,glow=(i:number)=>Math.round(255*(this.full[i]>0?Math.min(1,this.powerOf(i)/this.full[i]):0));
  // Lanterns hang in pairs, some of them in the very same spot: a dead one must not darken the paper of its neighbour.
  const near=this.close;near.length=0;for(let i=0;i<this.lamps.length;i++){const l=this.lamps[i];if(Math.hypot(l.x-lamp.x,l.z-lamp.z)<2*R)near.push(i);}
  const x1=Math.max(0,Math.floor((lamp.x-R-this.minX)/step)),x2=Math.min(width,Math.ceil((lamp.x+R-this.minX)/step)),z1=Math.max(0,Math.floor((lamp.z-R-this.minZ)/step)),z2=Math.min(height,Math.ceil((lamp.z+R-this.minZ)/step));if(x2<=x1||z2<=z1)return;
  const top=(y:number)=>Math.min(storeyAt(y),this.layers-1);
  for(let layer=top(lamp.y-.5);layer<=top(lamp.y+.5);layer++){
   for(let j=z1;j<z2;j++)for(let i=x1;i<x2;i++){
    const x=this.minX+(i+.5)*step,z=this.minZ+(j+.5)*step;if(Math.hypot(x-lamp.x,z-lamp.z)>R)continue;let best=Infinity,level=0;
    for(const n of near){const l=this.lamps[n];if(top(l.y-.5)>layer||top(l.y+.5)<layer)continue;const far=Math.hypot(x-l.x,z-l.z);if(far<best-.05){best=far;level=glow(n);}else if(far<best+.05)level=Math.max(level,glow(n));}
    notes[(layer*height*width+j*width+i)*2+1]=level;
   }
   noteRegion(this.dirtyNotes,{layer,x1,z1,x2,z2});
  }
 }
 /** Changes what a lamp gives, by its place in the list the field was built with. The walls it lights are worked out in one
  * of the next calls of `follow`; the new light then takes `seconds` to arrive. */
 setPower(lamp:number,power:number,seconds=FADE,color?:Hue){
  if(!this.lamps[lamp]||!Number.isFinite(power)||color&&!color.every(Number.isFinite))return;
  // A copy: the caller may use one array for all its flames, and the light is later taken back with the colour it was given.
  const before=this.asked.get(lamp),next={power:Math.max(0,power),seconds:seconds>0&&seconds<Infinity?seconds:0,color:color?[color[0],color[1],color[2]] as const:before?.color??this.hues[lamp]};
  if(!before&&next.power===this.power[lamp]&&next.color.every((v,k)=>v===this.hues[lamp][k]))return;
  this.asked.set(lamp,next);
 }
 /** What a lamp sheds at this moment, while it fades as well. */
 powerOf(lamp:number){if(!this.lamps[lamp])return 0;let p=this.power[lamp];for(const f of this.fades)if(f.lamp===lamp)p-=(f.to-f.from)*(1-f.share);return Math.max(0,p);}
 /** Luminance of the lamplight arriving 1.1 m above a floor. */
 levelAt(x:number,z:number,floor:number){
  const {texels,sight}=this,i=Math.floor((x-this.minX)/SIZE*texels),j=Math.floor((z-this.minZ)/SIZE*texels);if(!(i>=0&&j>=0&&i<this.width&&j<this.height))return 0;
  const at=this.layerOf(floor)*this.area+Math.floor(j/texels)*sight.columns+Math.floor(i/texels),o=((j%texels)*texels+i%texels)*CHANNELS+4;
  const read=(b:Float32Array|undefined)=>b?b[o]*.2126+b[o+1]*.7152+b[o+2]*.0722:0;let sum=read(this.blocks.get(at));for(const f of this.fades)sum+=read(f.change.get(at))*f.share;return Math.max(0,sum);
 }
 private begin(change:Blocks,x:number,z:number,seconds:number,lamp=-1,from=0,to=0){
  const boxes:Region[]=[],{columns}=this.sight,t=this.texels,total=this.area*this.layers;
  for(const [at,block] of change){
   // Most cells around a door see the same lamps as before.
   let peak=0;for(let o=0;o<block.length;o+=CHANNELS)peak=Math.max(peak,Math.abs(block[o]),Math.abs(block[o+4]),Math.abs(block[o+5]),Math.abs(block[o+6]));if(peak<1e-4&&lamp<0){change.delete(at);this.spare.push(block);continue;}
   // The air above changes with it.
   for(let up=at;up===at||up<total&&this.sight.hangs(up);up+=this.area){
    const layer=Math.floor(up/this.area),cell=up-layer*this.area,ci=cell%columns,cj=(cell-ci)/columns,b=boxes.find(o=>o.layer===layer);
    if(!b)boxes.push({layer,x1:ci*t,z1:cj*t,x2:(ci+1)*t,z2:(cj+1)*t});else{b.x1=Math.min(b.x1,ci*t);b.z1=Math.min(b.z1,cj*t);b.x2=Math.max(b.x2,(ci+1)*t);b.z2=Math.max(b.z2,(cj+1)*t);}
   }
  }
  if(change.size||lamp>=0)this.fades.push({change,boxes,at:0,seconds,share:0,lamp,from,to,x,z});
 }
 /** A door has opened or closed. Only the lamps whose light arrives at it matter, and of what they light only the cells
  * that see them otherwise than before; the difference then fades in. */
 private toggle(index:number,open:boolean){
  const door=this.doors[index],{sight,lamps,power}=this,change:Blocks=new Map(),was=door.progress;
  for(let i=0;i<lamps.length;i++){
   const l=lamps[i];if(!(power[i]>0)||Math.hypot(l.x-door.spec.x,l.z-door.spec.z)>=LAMP_REACH||this.storey(l)||!this.stand(i)||!sight.reaches(door.spec))continue;
   sight.keep();door.progress=open?1:0;this.stand(i);const colour=shed(power[i],this.hues[i]);sight.changed((at,layer,cx,cz)=>this.pour(l,this.under[i],power[i],colour,at,layer,cx,cz,change,true));door.progress=was;
  }
  door.progress=open?1:0;this.begin(change,door.spec.x,door.spec.z,FADE);
 }
 private change(lamp:number,ask:{power:number;seconds:number;color:Hue}){
  const from=this.powerOf(lamp),was=this.power[lamp],old=shed(was,this.hues[lamp]),next=shed(ask.power,ask.color),change:Blocks=new Map(),size=this.texels**2*CHANNELS;
  this.cast(lamp,ask.power-was,[next[0]-old[0],next[1]-old[1],next[2]-old[2]],change);
  // A lamp caught in the middle of an earlier fade goes on from where it stands. Side by side the two would add up: a
  // dying lamp relit at once would burn twice as bright, one put out while it rises would take light from its neighbours.
  const at=(blocks:Blocks,cell:number)=>{let b=blocks.get(cell);if(!b)blocks.set(cell,b=this.spare.pop()?.fill(0)??new Float32Array(size));return b;};
  for(let i=this.fades.length-1;i>=0;i--){
   const f=this.fades[i];if(f.lamp!==lamp)continue;this.fades.splice(i,1);
   for(const [cell,rest] of f.change){const here=at(this.blocks,cell),ahead=at(change,cell);for(let o=0;o<size;o++){here[o]+=rest[o]*f.share;ahead[o]+=rest[o]*(1-f.share);}this.spare.push(rest);}
  }
  this.power[lamp]=ask.power;this.hues[lamp]=ask.color;if(!this.full[lamp])this.full[lamp]=ask.power;this.begin(change,this.lamps[lamp].x,this.lamps[lamp].z,ask.seconds,lamp,from,ask.power);
 }
 /** Follows the doors of the world and the lamps that were asked to change, the nearest first and at most one per call.
  * What is far away takes only one call in four, so that a stroke that moves thirty gates at once never weighs on every
  * frame of that second. Returns whether any light moved. */
 follow(states:readonly {progress:number}[],viewer:{x:number;z:number},dt:number){
  let door=-1,lamp=-1,best=Infinity;for(let i=0;i<this.doors.length;i++){const d=this.doors[i],s=states[i];if(!s||s.progress>.2===d.progress>0)continue;const far=Math.hypot(d.spec.x-viewer.x,d.spec.z-viewer.z);if(far<best){best=far;door=i;}}
  if(this.asked.size)for(const i of this.asked.keys()){const far=Math.hypot(this.lamps[i].x-viewer.x,this.lamps[i].z-viewer.z);if(far<best||far===best&&lamp<0&&door<0){best=far;lamp=i;}}
  const distant=best>BEYOND;if(this.wait>0)this.wait--;
  if(!distant||!this.wait){
   if(lamp>=0){const ask=this.asked.get(lamp)!;this.asked.delete(lamp);this.change(lamp,ask);}else if(door>=0)this.toggle(door,this.doors[door].progress<=0);
   if(distant&&best<Infinity)this.wait=EVERY;
  }
  if(!this.fades.length||!(dt>0))return false;
  const {touched,blocks}=this;touched.clear();
  for(let i=this.fades.length-1;i>=0;i--){
   // Out of sight nothing needs to fade, and a dozen distant lamps must not cost a dozen uploads a frame.
   const f=this.fades[i];f.at=f.seconds>0&&Math.hypot(f.x-viewer.x,f.z-viewer.z)<FAR?Math.min(1,f.at+dt/f.seconds):1;f.share=fadeShare(f.at,f.seconds,f.lamp>=0&&f.to<f.from);
   for(const [at,change] of f.change){
    touched.add(this.foot(at));if(f.at<1)continue;const block=blocks.get(at);
    if(block){for(let o=0;o<block.length;o++)block[o]+=change[o];this.spare.push(change);}else blocks.set(at,change);
   }
   for(const b of f.boxes)noteRegion(this.dirty,b);
   if(f.lamp>=0)this.shade(f.lamp);
   if(f.at>=1)this.fades.splice(i,1);
  }
  for(const at of touched)this.column(at);
  return true;
 }
}

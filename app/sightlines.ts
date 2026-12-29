/** Which 4 m cells can be seen from a point, given the walls and doors between them.
 *
 * The world is a grid whose walls stand on cell edges, so a cell is visible exactly when a beam from the eye reaches it
 * through open edges. Beams leave the viewer's cell ring by ring; each edge keeps one angular interval (the hull of what
 * reaches it), which makes the answer conservative: it may name a cell that is just hidden, never miss a visible one.
 * Storeys are separate layers joined at stair wells. */
export type SightWall={x:number;z:number;alongX:boolean};
export type SightDoor={spec:{x:number;z:number;alongX:boolean};progress:number};
export type SightLayer={cells:readonly {x:number;z:number}[];walls:readonly SightWall[];doors?:readonly SightDoor[];/** Unlisted neighbours are solid. */enclosed:boolean};
export type SightLink={from:number;to:number;cells:readonly {x:number;z:number}[];/** The other storey only closes this one off: its slab and the edges of it show, and nothing beyond. */slab?:boolean;
 /** The other storey is nothing but the upper half of the same air. Nobody stands there and no beam is followed into it: what
  * arrives below arrives there too, see `hangs`. */loft?:boolean;/** With `loft`: the walls below end below. Up here is a roof one walks on, a deck of a tower, or nothing. */bare?:boolean};
const SIZE=4;
export class Sightlines{
 readonly minX:number;readonly minZ:number;readonly columns:number;readonly rows:number;readonly layers:number;
 /** Per layer and cell: visible itself, and visible or touching a visible cell. */
 readonly seen:Uint8Array;readonly near:Uint8Array;
 /** The viewer stands outside the mapped world: show everything. */
 lost=true;
 private readonly area:number;private readonly east:Uint16Array;private readonly south:Uint16Array;private readonly doors:SightDoor[]=[];
 /** Per cell the cell of another storey: seen through when 0 or more, −2 − index when only its slab shows. */
 private readonly links:Int32Array;private readonly sky:Uint8Array;private readonly loft:Uint8Array;
 // Interval arriving through a west/east edge (0–3) and through a north/south edge (4–7): left x, left z, right x, right z.
 private readonly beam:Float32Array;private readonly has:Uint8Array;private readonly queued:Uint8Array;private readonly queue:Int32Array;private touched:Int32Array;private touchedCount=0;
 private more:{each(visit:(x:number,z:number)=>void):void}|null=null;
 /** The look before the last, for `changed`; made when it is first kept. */
 private kept:{seen:Uint8Array;has:Uint8Array;beam:Float32Array;touched:Int32Array;count:number}|null=null;
 private x=NaN;private z=NaN;private layer=-1;private range=0;
 /** Which doors were ajar at the last look. */
 private readonly ajar:Uint8Array;private readonly terraces:readonly number[];
 /** An open-air cell is in view, so tall silhouettes can rise above the walls. */
 openAir=false;
 constructor(layers:readonly SightLayer[],links:readonly SightLink[]=[],openAir:(cell:{x:number;z:number},layer:number)=>boolean=()=>false,margin=2,/** Storeys without walls or roof: from there, and from under open sky, everything on them shows. */terraces:readonly number[]=[]){
  let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity;
  for(const l of layers)for(const c of l.cells){x1=Math.min(x1,c.x);x2=Math.max(x2,c.x);z1=Math.min(z1,c.z);z2=Math.max(z2,c.z);}
  this.minX=x1-margin;this.minZ=z1-margin;this.columns=x2-x1+1+margin*2;this.rows=z2-z1+1+margin*2;this.layers=layers.length;
  const area=this.area=this.columns*this.rows,total=area*this.layers;
  this.seen=new Uint8Array(total);this.near=new Uint8Array(total);this.east=new Uint16Array(total);this.south=new Uint16Array(total);this.links=new Int32Array(total).fill(-1);this.sky=new Uint8Array(total);this.loft=new Uint8Array(total);
  this.beam=new Float32Array(total*8);this.has=new Uint8Array(total);this.queued=new Uint8Array(total);this.queue=new Int32Array(total*4);this.touched=new Int32Array(total);
  layers.forEach((l,k)=>{
   const base=k*area,present=new Uint8Array(area);
   for(const c of l.cells){const i=this.index(c.x,c.z);present[i]=1;if(openAir(c,k))this.sky[base+i]=1;}
   if(l.enclosed){for(let i=0;i<area;i++){if((i+1)%this.columns&&present[i]!==present[i+1])this.east[base+i]=1;if(i+this.columns<area&&present[i]!==present[i+this.columns])this.south[base+i]=1;}}
   else for(let i=0;i<area;i++)if(!present[i])this.sky[base+i]=1;
   for(const w of l.walls)this.edge(k,w,1);
   for(const d of l.doors??[]){this.doors.push(d);this.edge(k,d.spec,this.doors.length+1);}
  });
  this.ajar=new Uint8Array(this.doors.length);this.terraces=terraces;
  for(const link of links)for(const c of link.cells){const i=this.index(c.x,c.z);if(i<0)continue;const from=link.from*area+i,to=link.to*area+i;if(link.loft)this.loft[to]=link.bare?2:1;else if(!link.slab)this.links[from]=to;else if(this.links[from]<0)this.links[from]=-2-to;}
 }
 private index(cx:number,cz:number){const i=cx-this.minX,j=cz-this.minZ;return i<0||j<0||i>=this.columns||j>=this.rows?-1:j*this.columns+i;}
 private edge(layer:number,w:SightWall,value:number){
  const i=w.alongX?this.index(Math.round(w.x/SIZE),Math.floor(w.z/SIZE)):this.index(Math.floor(w.x/SIZE),Math.round(w.z/SIZE));
  if(i<0)return;const table=w.alongX?this.south:this.east,at=layer*this.area+i;if(value===1||table[at]!==1)table[at]=value;
 }
 private blocked(value:number){return value===1||value>1&&this.doors[value-2].progress<=0;}
 /** Recomputes only when the viewer has moved or a door has started or finished opening. Returns whether it did. */
 look(x:number,z:number,layer=0,range=112){
  let same=x===this.x&&z===this.z&&layer===this.layer&&range===this.range;
  for(let i=0;i<this.doors.length;i++){const open=this.doors[i].progress>0?1:0;if(open!==this.ajar[i]){this.ajar[i]=open;same=false;}}
  if(same)return false;
  this.x=x;this.z=z;this.layer=layer;this.range=range;
  for(let i=0;i<this.touchedCount;i++){const at=this.touched[i];this.seen[at]=0;this.has[at]=0;}
  this.touchedCount=0;this.near.fill(0);this.openAir=false;
  const gx=x/SIZE-this.minX,gz=z/SIZE-this.minZ,cx=Math.round(gx),cz=Math.round(gz);
  this.lost=!(cx>0&&cz>0&&cx<this.columns-1&&cz<this.rows-1)||this.terraces.includes(layer);if(this.lost)return true;
  const {columns,rows,beam,has,queue,queued,area}=this,reach=(range/SIZE)**2,size=queue.length;let head=0,tail=0;
  const push=(at:number)=>{if(queued[at])return;queued[at]=1;queue[tail]=at;tail=(tail+1)%size;};
  const visit=(at:number)=>{if(!this.seen[at]){this.seen[at]=1;this.touched[this.touchedCount++]=at;if(this.sky[at])this.openAir=true;}};
  // Merge the interval a→b into one side of a cell; a is clockwise-first, so cross(a,b)>0.
  const enter=(at:number,side:0|4,ax:number,az:number,bx:number,bz:number)=>{
   const flag=side?2:1,o=at*8+side;
   if(!(has[at]&flag)){has[at]|=flag;beam[o]=ax;beam[o+1]=az;beam[o+2]=bx;beam[o+3]=bz;visit(at);push(at);return;}
   let grew=false;
   if(ax*beam[o+1]-az*beam[o]>1e-6){beam[o]=ax;beam[o+1]=az;grew=true;}
   if(beam[o+2]*bz-beam[o+3]*bx>1e-6){beam[o+2]=bx;beam[o+3]=bz;grew=true;}
   if(grew)push(at);
  };
  const out=(at:number,whole:boolean,next:number,side:0|4,ax:number,az:number,bx:number,bz:number)=>{
   if(whole){enter(next,side,ax,az,bx,bz);return;}
   for(let from=0;from<8;from+=4){
    if(!(has[at]&(from?2:1)))continue;const o=at*8+from,lx=beam[o],lz=beam[o+1],rx=beam[o+2],rz=beam[o+3];
    const inA=lx*az-lz*ax>0,nx=inA?ax:lx,nz=inA?az:lz,inB=bx*rz-bz*rx>0,mx=inB?bx:rx,mz=inB?bz:rz;
    if(nx*mz-nz*mx>1e-7)enter(next,side,nx,nz,mx,mz);
   }
  };
  const step=(at:number,whole:boolean)=>{
   const base=Math.floor(at/area)*area,cell=at-base,i=cell%columns,j=(cell-i)/columns;
   const link=this.links[at];
   if(link>=0){if(whole){if(!this.seen[link]){visit(link);step(link,true);}}else for(let side:0|4=0;;side=4){if(has[at]&(side?2:1)){const o=at*8+side;enter(link,side,beam[o],beam[o+1],beam[o+2],beam[o+3]);}if(side)break;}}
   const w=i-.5-gx,e=i+.5-gx,n=j-.5-gz,s=j+.5-gz;
   if(e>0&&i+1<columns&&w*w<=reach*4&&!this.blocked(this.east[at]))out(at,whole,at+1,0,e,n,e,s);
   if(w<0&&i>0&&!this.blocked(this.east[at-1]))out(at,whole,at-1,0,w,s,w,n);
   if(s>0&&j+1<rows&&!this.blocked(this.south[at]))out(at,whole,at+columns,4,e,s,w,s);
   if(n<0&&j>0&&!this.blocked(this.south[at-columns]))out(at,whole,at-columns,4,w,n,e,n);
  };
  const start=layer*area+cz*columns+cx,stand=(at:number)=>{visit(at);step(at,true);};stand(start);
  // On the very line between two cells the viewer stands in both; at a corner in all that are open to each other.
  const west=cx-.5===gx&&!this.blocked(this.east[start-1]),north=cz-.5===gz&&!this.blocked(this.south[start-columns]);
  if(west)stand(start-1);if(north)stand(start-columns);
  if(cx-.5===gx&&cz-.5===gz&&(west&&!this.blocked(this.south[start-columns-1])||north&&!this.blocked(this.east[start-columns-1])))stand(start-columns-1);
  while(head!==tail){
   const at=queue[head];head=(head+1)%size;queued[at]=0;
   const cell=at%area,i=cell%columns,j=(cell-i)/columns,dx=Math.max(0,Math.abs(i-gx)-.5),dz=Math.max(0,Math.abs(j-gz)-.5);
   if(dx*dx+dz*dz<=reach)step(at,false);
  }
  for(let t=0;t<this.touchedCount;t++){
   const at=this.touched[t],cell=at%area,i=cell%columns,j=(cell-i)/columns,slab=-2-this.links[at];
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const a=i+dx,b=j+dz;if(a>=0&&b>=0&&a<columns&&b<rows){this.near[at+dz*columns+dx]=1;if(slab>=0)this.near[slab+dz*columns+dx]=1;}}
  }
  if(this.more&&layer===0){this.openAir=true;this.more.each((x,z)=>{const i=this.index(x,z);if(i>=0)this.near[i]=1;});}
  return true;
 }
 /** Cells of the ground storey that a lookout shows beside what the walls let through; they come from `lookoutAt` of structures/look.ts.
  * For drawing only: `seen`, by which lamps and masks go, stays as it is. */
 alsoSee(set:{each(visit:(x:number,z:number)=>void):void}|null){if(set!==this.more){this.more=set;this.x=NaN;}}
 get above(){return this.more!==null;}
 /** Whether something standing at a world position could be in view. */
 sees(x:number,z:number,layer=0){
  if(this.lost||this.openAir&&layer>0&&this.terraces.includes(layer))return true;const i=this.index(Math.round(x/SIZE),Math.round(z/SIZE));return i<0||this.near[layer*this.area+i]===1;
 }
 get count(){return this.touchedCount;}
 /** Calls back for every visible cell with its table index, layer and grid coordinates. */
 each(visit:(at:number,layer:number,cx:number,cz:number)=>void){for(let t=0;t<this.touchedCount;t++){const at=this.touched[t],layer=Math.floor(at/this.area),cell=at-layer*this.area,i=cell%this.columns;visit(at,layer,i+this.minX,(cell-i)/this.columns+this.minZ);}}
 /** Whether a cell is the upper half of the air that stands on the storey below, and takes its light from there. */
 hangs(at:number){return this.loft[at]>0;}
 /** Whether such an upper half stands in the open, over the walls of the storey below instead of between them. */
 bare(at:number){return this.loft[at]===2;}
 /** How much of a point inside a visible cell the viewer reaches, 0–1, with `soft` metres of penumbra. `dx`,`dz` lead from
  * the viewer to the point in metres. */
 exposure(at:number,dx:number,dz:number,soft:number){return this.through(this.has,this.beam,at,dx,dz,soft);}
 private through(has:Uint8Array,beam:Float32Array,at:number,dx:number,dz:number,soft:number){
  if(!has[at])return 1;let sum=0;
  for(let side=0;side<8;side+=4){
   if(!(has[at]&(side?2:1)))continue;const o=at*8+side,lx=beam[o],lz=beam[o+1],rx=beam[o+2],rz=beam[o+3];
   // Distance from the point to each edge of the beam, positive inside.
   const a=(lx*dz-lz*dx)/Math.hypot(lx,lz),b=(dx*rz-dz*rx)/Math.hypot(rx,rz);
   sum+=Math.max(0,Math.min(1,.5+a/(2*soft)))*Math.max(0,Math.min(1,.5+b/(2*soft)));
  }
  return Math.min(1,sum);
 }
 /** Remembers this look, to compare the next one with it: what a door does to the light of a lamp. */
 keep(){
  const {beam,touched,has}=this,k=this.kept??={seen:new Uint8Array(has.length),has:new Uint8Array(has.length),beam:new Float32Array(beam.length),touched:new Int32Array(has.length),count:0};
  for(let t=0;t<k.count;t++)k.seen[k.touched[t]]=0;k.count=this.touchedCount;
  for(let t=0;t<k.count;t++){const at=k.touched[t]=touched[t],o=at*8;k.seen[at]=1;k.has[at]=has[at];for(let n=0;n<8;n++)k.beam[o+n]=beam[o+n];}
 }
 /** Calls back for every cell that is seen now and was not when the look was kept, or the other way round, or by another beam. */
 changed(visit:(at:number,layer:number,cx:number,cz:number)=>void){
  const k=this.kept;if(!k)return;const {seen,has,beam,touched,columns,area}=this;
  const tell=(at:number)=>{const layer=Math.floor(at/area),cell=at-layer*area,i=cell%columns;visit(at,layer,i+this.minX,(cell-i)/columns+this.minZ);};
  for(let t=0;t<this.touchedCount;t++){
   const at=touched[t];let same=k.seen[at]===1&&k.has[at]===has[at];for(let n=0;same&&n<8;n++)if(has[at]&(n<4?1:2)&&Math.abs(k.beam[at*8+n]-beam[at*8+n])>1e-5)same=false;if(!same)tell(at);
  }
  for(let t=0;t<k.count;t++)if(!seen[k.touched[t]])tell(k.touched[t]);
 }
 /** `exposure` as it was when the look was kept. */
 exposedBefore(at:number,dx:number,dz:number,soft:number){const k=this.kept;return k?.seen[at]?this.through(k.has,k.beam,at,dx,dz,soft):0;}
 /** Whether the view arrives at a wall or a door of the ground storey, from either side. */
 reaches(w:SightWall){
  const i=w.alongX?this.index(Math.round(w.x/SIZE),Math.floor(w.z/SIZE)):this.index(Math.floor(w.x/SIZE),Math.round(w.z/SIZE)),next=i+(w.alongX?this.columns:1);return i>=0&&(this.seen[i]===1||next<this.area&&this.seen[next]===1);
 }
 /** Whether a cell lies under open sky. */
 isOpenAir(at:number){return this.sky[at]===1;}
 blockedEast(at:number){return this.blocked(this.east[at]);}
 blockedSouth(at:number){return this.blocked(this.south[at]);}
 /** A wall stands there, or a door, open or shut. */
 walledEast(at:number){return this.east[at]>0;}
 walledSouth(at:number){return this.south[at]>0;}
}

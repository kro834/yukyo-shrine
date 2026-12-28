import type {Position} from './movement.ts';
const CELL=4;
/** Walking distances over the 4 m navigation graph in whole numbers. The public graph is keyed by text, which made one
 * flood of the map cost a few milliseconds; this keeps the same graph as flat neighbour lists. */
export class NavField{
 readonly keys:readonly string[];
 private readonly ids=new Map<string,number>();
 /** Neighbours of node i are next[first[i]] … next[first[i+1]-1], in the order of the graph. */
 private readonly first:Int32Array;private readonly next:Int32Array;private readonly queue:Int32Array;
 private readonly minX:number;private readonly minZ:number;private readonly columns:number;private readonly rows:number;private readonly cells:Int32Array;
 constructor(nodes:ReadonlyMap<string,Position>,graph:ReadonlyMap<string,readonly string[]>){
  const keys=[...nodes.keys()];this.keys=keys;keys.forEach((k,i)=>this.ids.set(k,i));
  const next:number[]=[];this.first=new Int32Array(keys.length+1);this.queue=new Int32Array(keys.length);
  keys.forEach((k,i)=>{for(const to of graph.get(k)??[]){const id=this.ids.get(to);if(id!==undefined)next.push(id);}this.first[i+1]=next.length;});
  this.next=Int32Array.from(next);
  let x1=0,x2=-1,z1=0,z2=-1;const cells=[...nodes.values()].map(p=>[Math.round(p.x/CELL),Math.round(p.z/CELL)]);
  if(cells.length){x1=z1=Infinity;x2=z2=-Infinity;for(const [x,z] of cells){x1=Math.min(x1,x);x2=Math.max(x2,x);z1=Math.min(z1,z);z2=Math.max(z2,z);}}
  this.minX=x1;this.minZ=z1;this.columns=x2-x1+1;this.rows=z2-z1+1;this.cells=new Int32Array(this.columns*this.rows).fill(-1);
  cells.forEach(([x,z],i)=>{this.cells[(z-z1)*this.columns+x-x1]=i;});
 }
 indexOf(key:string):number{return this.ids.get(key)??-1;}
 /** Path metres from a node to every node, −1 where no way leads. Pass `out` to reuse a field. */
 distances(startKey:string,out?:Int32Array):Int32Array{
  const {first,next,queue}=this,field=out&&out.length===queue.length?out:new Int32Array(queue.length),start=this.indexOf(startKey);
  field.fill(-1);if(start<0)return field;
  field[start]=0;queue[0]=start;
  for(let head=0,tail=1;head<tail;head++){const at=queue[head],metres=field[at]+CELL;for(let i=first[at];i<first[at+1];i++){const to=next[i];if(field[to]<0){field[to]=metres;queue[tail++]=to;}}}
  return field;
 }
 /** Reads a field at a world position; Infinity off the graph or out of reach. */
 at(field:Int32Array,p:Position):number{
  const x=Math.round(p.x/CELL)-this.minX,z=Math.round(p.z/CELL)-this.minZ;if(!(x>=0&&z>=0&&x<this.columns&&z<this.rows))return Infinity;
  const id=this.cells[z*this.columns+x],metres=id<0?-1:field[id];return metres<0?Infinity:metres;
 }
}

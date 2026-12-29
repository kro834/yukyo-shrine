import type {Obstacle} from './movement.ts';
type Index={length:number;bins:(Obstacle[]|undefined)[]};
// One bin per four-metre cell cuts down the boxes tested on each step. The same 128 bins still
// cover the whole playable range (−284 to +202) with the origin shifted north. Keep far rays unchanged.
const SIZE=128,ORIGIN=72,METRES=4,MAX_RAY=2048,NONE:Obstacle[]=[];
const cache=new WeakMap<Obstacle[],Index>(),groups=new WeakMap<Obstacle[],Obstacle[][]>();
/** Everything beyond the grid shares its border bins, so no obstacle is ever lost; NaN lands in the first. */
const bin=(v:number)=>{const i=Math.floor(v/METRES)+ORIGIN;return i>0?i>SIZE-1?SIZE-1:i:0;};
/** Below this many boxes a plain loop beats the index, and lists of moving parts stay free to change in place. */
const SMALL=64;
/** Keep static broad-phase bins reusable when a small set of machines moves. */
export function combineObstacles(...parts:Obstacle[][]){const result=parts.flat();groups.set(result,parts);return result;}
/** What `Math.hypot` says of two numbers, to the last digit: it scales by the larger one just as the built-in does, or a night would run
 * otherwise from the first step on. The built-in makes a list of its arguments at every call, a quarter of all that a step left behind. */
export function hypot2(x:number,z:number){
  x=Math.abs(x);z=Math.abs(z);const most=x>z?x:z;if(!(most>0)||most===Infinity)return x===Infinity||z===Infinity?Infinity:x+z;
  x/=most;z/=most;return Math.sqrt(x*x+z*z)*most;
}
/** Puts another last part into a combined list and leaves the list the same. Machines move in every step, and the house in front of
 * them is thousands of boxes. */
export function replaceLast(list:Obstacle[],part:Obstacle[]){
  const parts=groups.get(list)!,last=parts.length-1;list.length-=parts[last].length;for(let i=0;i<part.length;i++)list.push(part[i]);parts[last]=part;
}
/** The same walls without a few of them. What was left out of a long part is remembered with it, so that its index is made once. */
export function withoutBoxes(items:Obstacle[],boxes:readonly Obstacle[]):Obstacle[]{
  const parts=groups.get(items);if(parts)return combineObstacles(...parts.map(p=>withoutBoxes(p,boxes)));
  if(items.length<SMALL)return items.filter(o=>!boxes.includes(o));
  const held=lighter.get(items);if(held&&held.length===items.length)return held.rest;
  const rest=items.some(o=>boxes.includes(o))?items.filter(o=>!boxes.includes(o)):items;lighter.set(items,{length:items.length,rest});return rest;
}
const lighter=new WeakMap<Obstacle[],{length:number;rest:Obstacle[]}>();
function indexOf(items:Obstacle[]):Index{
  const held=cache.get(items);if(held&&held.length===items.length)return held;
  const bins:(Obstacle[]|undefined)[]=Array.from({length:SIZE*SIZE});
  for(const o of items){const x2=bin(o.maxX),z2=bin(o.maxZ);for(let x=bin(o.minX);x<=x2;x++)for(let z=bin(o.minZ);z<=z2;z++)(bins[x*SIZE+z]??=[]).push(o);}
  const entry={length:items.length,bins};cache.set(items,entry);return entry;
}
/** Conservative broad phase. Callers retain exact narrow-phase collision tests and never change the answer. */
export function nearbyObstacles(items:Obstacle[],minX:number,minZ:number,maxX:number,maxZ:number):Obstacle[]{
  const parts=groups.get(items);
  if(parts){
    let only=NONE,several:Set<Obstacle>|undefined;
    for(const part of parts){const near=nearbyObstacles(part,minX,minZ,maxX,maxZ);if(!near.length)continue;if(!only.length)only=near;else{several??=new Set(only);for(const o of near)several.add(o);}}
    return several?[...several]:only;
  }
  if(items.length<SMALL)return items;
  const {bins}=indexOf(items),x1=bin(minX),x2=bin(maxX),z1=bin(minZ),z2=bin(maxZ);
  if(x1===x2&&z1===z2)return bins[x1*SIZE+z1]??NONE;
  const found=new Set<Obstacle>();
  for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++){const held=bins[x*SIZE+z];if(held)for(const o of held)found.add(o);}
  return [...found];
}

// One line at a time, kept out of the argument lists: these queries run thousands of times a second and must not allocate.
// In an array of doubles, because a module's own variable takes a new object for every fraction that is put into it.
const MISS=2,L=new Float64Array(6);
let tall=false,skip:Obstacle|undefined;
/** Where along the line, 0–1, a box is entered; MISS when it is not. Touching an edge counts. */
function enters(o:Obstacle){
  let lo=0,hi=1;const ax=L[0],az=L[2],dx=L[3],dz=L[5];
  if(dx<1e-9&&dx>-1e-9){if(ax<o.minX||ax>o.maxX)return MISS;}
  else{let a=(o.minX-ax)/dx,b=(o.maxX-ax)/dx;if(a>b){const t=a;a=b;b=t;}if(a>lo)lo=a;if(b<hi)hi=b;if(lo>hi)return MISS;}
  if(dz<1e-9&&dz>-1e-9){if(az<o.minZ||az>o.maxZ)return MISS;}
  else{let a=(o.minZ-az)/dz,b=(o.maxZ-az)/dz;if(a>b){const t=a;a=b;b=t;}if(a>lo)lo=a;if(b<hi)hi=b;if(lo>hi)return MISS;}
  if(tall){
    const low=o.minY??-100,high=o.maxY??100,ay=L[1],dy=L[4];
    if(dy<1e-9&&dy>-1e-9){if(ay<low||ay>high)return MISS;}
    else{let a=(low-ay)/dy,b=(high-ay)/dy;if(a>b){const t=a;a=b;b=t;}if(a>lo)lo=a;if(b<hi)hi=b;if(lo>hi)return MISS;}
  }
  return lo;
}
function firstOf(list:readonly Obstacle[],any:boolean,best:number){
  for(let i=0;i<list.length;i++){const o=list[i];if(o===skip)continue;const t=enters(o);if(t<best){if(any)return t;best=t;}}
  return best;
}
/** The earliest box on the current line below `best`, or with `any` whichever is met first. */
function first(items:Obstacle[],any:boolean,best:number):number{
  const parts=groups.get(items);
  if(parts){for(let i=0;i<parts.length;i++){const t=first(parts[i],any,best);if(t<best){if(any)return t;best=t;}}return best;}
  if(items.length<SMALL)return firstOf(items,any,best);
  const {bins}=indexOf(items),ax=L[0],az=L[2],dx=L[3],dz=L[5],bx=ax+dx,bz=az+dz,from=bin(ax),to=bin(bx),way=to<from?-1:1,steep=dz<0?-1:1;
  for(let x=from;;x+=way){
    // Only the stretch of the line inside this column of bins, with a millimetre of slack so that a shared border counts on
    // both sides. A line that hardly moves sideways would divide by almost nothing: it takes the whole length.
    let t1=0,t2=1;
    if(from!==to&&(dx>.001||dx<-.001)){const west=((way>0?x:x+1)-ORIGIN)*METRES,east=((way>0?x+1:x)-ORIGIN)*METRES;if(x!==from)t1=Math.max(0,(west-ax)/dx-1e-6);if(x!==to)t2=Math.min(1,(east-ax)/dx+1e-6);}
    if(t1>best)break;
    const z1=bin(az+dz*t1-steep*.001),z2=bin(t2===1?bz:az+dz*t2+steep*.001);
    for(let z=z1,left=(z2-z1)*steep;left>=0;left--,z+=steep){const list=bins[x*SIZE+z];if(!list)continue;const t=firstOf(list,any,best);if(t<best){if(any)return t;best=t;}}
    if(x===to)break;
  }
  return best;
}
/** Does the ground segment a→b touch any footprint, whatever its height? A line without a proper beginning or end touches none. */
export function segmentHits(items:Obstacle[],x1:number,z1:number,x2:number,z2:number,ignore?:Obstacle):boolean{
  const dx=x2-x1,dz=z2-z1;L[0]=x1;L[2]=z1;L[3]=dx;L[5]=dz;tall=false;skip=ignore;return Number.isFinite(dx+dz)&&first(items,true,MISS)<MISS;
}
/** The same line with heights: something may be seen above a counter or below a lintel. */
export function rayHits(items:Obstacle[],x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,ignore?:Obstacle):boolean{
  const dx=x2-x1,dy=y2-y1,dz=z2-z1;L[0]=x1;L[1]=y1;L[2]=z1;L[3]=dx;L[4]=dy;L[5]=dz;tall=true;skip=ignore;return Number.isFinite(dx+dy+dz)&&first(items,true,MISS)<MISS;
}
/** Is a disc's bounding square inside any footprint? A square that only touches a box is outside. */
export function pointHits(items:Obstacle[],x:number,z:number,margin:number):boolean{
  const parts=groups.get(items);
  if(parts){for(let i=0;i<parts.length;i++)if(pointHits(parts[i],x,z,margin))return true;return false;}
  if(items.length<SMALL)return covers(items,x,z,margin);
  const {bins}=indexOf(items),x2=bin(x+margin),z2=bin(z+margin);
  for(let bx=bin(x-margin);bx<=x2;bx++)for(let bz=bin(z-margin);bz<=z2;bz++){const list=bins[bx*SIZE+bz];if(list&&covers(list,x,z,margin))return true;}
  return false;
}
function covers(list:readonly Obstacle[],x:number,z:number,margin:number){
  for(let i=0;i<list.length;i++){const o=list[i];if(x>o.minX-margin&&x<o.maxX+margin&&z>o.minZ-margin&&z<o.maxZ+margin)return true;}
  return false;
}
/** Metres to the first box in a direction of any length, at most `max`; 0 from inside one. */
export function rayDistance(items:Obstacle[],x:number,y:number,z:number,rx:number,ry:number,rz:number,max:number):number{
  const length=Math.hypot(rx,ry,rz),reach=Math.min(max,MAX_RAY)/length;if(!(max>0))return 0;if(!(length>0))return max;
  const dx=rx*reach,dy=ry*reach,dz=rz*reach;L[0]=x;L[1]=y;L[2]=z;L[3]=dx;L[4]=dy;L[5]=dz;tall=true;skip=undefined;if(!Number.isFinite(x+y+z+dx+dy+dz))return max;const t=first(items,false,1);return t<1?t*reach*length:max;
}

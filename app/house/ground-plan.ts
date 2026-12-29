import * as THREE from 'three';
import {DIR,UNDER_CANVAS,band,type Dir,type Garden,type Motif} from '../corridor-plans.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {DOCK,SERVICE} from './yards.ts';
/** What lies under every cell without a floor, and under every plank: which garden, how high, water or ground. */
export type Layout=Kit['layout'];
/** Metres from the ground of a garden down to its water. The surface is level in the whole garden. */
export const WATER=-.15;
export const WET:ReadonlySet<Motif>=new Set(['moat','pond','torii']);
/** The motifs of this unit; the others belong to the great courts. */
export const QUIET:ReadonlySet<Motif>=new Set(['moat','pond','moss','stone','basin','tsubo','light',DOCK,SERVICE]);
export type Plot={x:number;z:number;garden:Garden;/** A cell with planks over it: the water runs on below. */bridge:boolean;wet:boolean;/** Drawn here, not by the great courts. */mine:boolean;
  /** Height of the ground, metres above the storey. */level:number;/** Nothing but the night above it. */sky:boolean;/** Below an upper deck. */deck:boolean;/** The garden whose ceiling runs over it. */over:Garden};
/** What a plot meets on one side. `same` runs on, `step` is another garden, `house` a wall or rail that brings its own foot, `mass` a wall of the outer world, `grove` trees, `landing` floor that nobody closes below, `structure` somebody else's building. */
export type Side='same'|'step'|'house'|'mass'|'grove'|'landing'|'structure';
export type Survey={plots:ReadonlyMap<string,Plot>;of:ReadonlyMap<number,readonly Plot[]>;at(x:number,z:number):Plot|undefined;side(p:Plot,d:Dir):Side};
const known=new WeakMap<object,Survey>();
export function survey(layout:Layout):Survey{
  const old=known.get(layout.plan);if(old)return old;
  const {plan,relief}=layout,plots=new Map<string,Plot>(),of=new Map<number,Plot[]>(),taken=(x:number,z:number)=>(layout.structures?.at(x,z)??-1)>=0,at=(x:number,z:number)=>plots.get(x+','+z);
  const deck=(x:number,z:number)=>underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2),ground=(g:Garden)=>relief.gardens[g.id].ground;
  // Under the big top there is neither water nor a lid: big-top.ts lays its own ground.
  const lay=(garden:Garden)=>{for(const [x,z] of garden.cells)if(!taken(x,z)&&!plan.grid.has(x+','+z))plots.set(x+','+z,{x,z,garden,bridge:false,wet:WET.has(garden.motif),mine:QUIET.has(garden.motif),level:ground(garden),sky:garden.sky,deck:deck(x,z),over:garden});};
  for(const garden of plan.gardens)if(!UNDER_CANVAS.has(garden.motif)&&!('towers' in garden))lay(garden);
  for(const c of plan.cells)if(c.section==='bridge'&&!taken(c.x,c.z)){
    const around=DIR.flatMap(([dx,dz])=>{const p=at(c.x+dx,c.z+dz);return p&&!p.bridge?[p.garden]:[];});if(!around.length)continue;
    // Stilts reach down to the lower of two waters; the higher one is held back by a weir along the bridge.
    const wet=around.filter(g=>WET.has(g.motif)),lowest=(wet.length?wet:around).reduce((a,b)=>ground(b)<ground(a)?b:a),over=around.reduce((a,b)=>ground(b)>ground(a)?b:a);
    plots.set(c.x+','+c.z,{x:c.x,z:c.z,garden:lowest,bridge:true,wet:wet.length>0,mine:true,level:ground(lowest),sky:around.some(g=>g.sky),deck:deck(c.x,c.z),over});
  }
  // The yards of the towers come last: no bridge takes its water from one.
  for(const garden of plan.gardens)if('towers' in garden)lay(garden);
  for(const p of plots.values()){const list=of.get(p.garden.id);if(list)list.push(p);else of.set(p.garden.id,[p]);}
  const side=(p:Plot,d:Dir):Side=>{
    const x=p.x+DIR[d][0],z=p.z+DIR[d][1],n=at(x,z);if(n)return n.wet===p.wet&&Math.abs(n.level-p.level)<.01?'same':'step';
    if(taken(x,z))return p.bridge?'landing':'structure';if(p.bridge)return 'landing';if(layout.grid.has(x+','+z))return 'house';return band(x)&&band(z)?'grove':'mass';
  };
  const made={plots,of,at,side};known.set(layout.plan,made);return made;
}
/** A stream of its own for every garden and purpose: what one garden holds never moves a stone in another. */
export const dealt=(kit:Kit,purpose:number,id=0)=>seededRandom(kit.seed^purpose^Math.imul(id+1,0x9e3779b1));
/** 0…1 for a place, the same from whichever side one asks. */
export const chance=(x:number,z:number,n=0)=>{const v=Math.sin(x*12.9898+z*78.233+n*37.719)*43758.5453;return v-Math.floor(v);};

export type Rect={x1:number;x2:number;z1:number;z2:number};
/** Joins squares of `size` metres into rectangles that stay inside one tile of 6 m, half a tile of the culling: whatever
 * hides the tile hides them, and none sticks out of it. */
export function joined(squares:Iterable<readonly [i:number,j:number]>,size:1|2):Rect[]{
  const n=6/size,tiles=new Map<string,Uint8Array>(),out:Rect[]=[];
  for(const [i,j] of squares){const a=Math.floor(i/n),b=Math.floor(j/n),k=a+','+b;let t=tiles.get(k);if(!t)tiles.set(k,t=new Uint8Array(n*n));t[(j-b*n)*n+i-a*n]=1;}
  for(const [k,t] of tiles){
    const [a,b]=k.split(',').map(Number);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      if(!t[j*n+i])continue;let w=1,h=1;while(i+w<n&&t[j*n+i+w])w++;
      while(j+h<n){let full=true;for(let q=0;q<w;q++)if(!t[(j+h)*n+i+q])full=false;if(!full)break;h++;}
      for(let r=0;r<h;r++)t.fill(0,(j+r)*n+i,(j+r)*n+i+w);
      out.push({x1:(a*n+i)*size,x2:(a*n+i+w)*size,z1:(b*n+j)*size,z2:(b*n+j+h)*size});
    }
  }
  return out;
}
/** The four squares of 2 m, or sixteen of 1 m, of a cell. */
export function* squaresOf(p:{x:number;z:number},size:1|2):Generator<readonly [number,number]>{const n=4/size;for(let j=0;j<n;j++)for(let i=0;i<n;i++)yield [(p.x*4-2)/size+i,(p.z*4-2)/size+j];}
/** Collects level or bent surfaces and hands them to the kit as one geometry. */
export class Sheet{
  private p:number[]=[];private n:number[]=[];private i:number[]=[];
  point(x:number,y:number,z:number,nx=0,ny=1,nz=0){this.p.push(x,y,z);this.n.push(nx,ny,nz);return this.p.length/3-1;}
  /** Four corners against the clock as one looks at the face. */
  face(a:number,b:number,c:number,d:number){this.i.push(a,b,c,a,c,d);}
  /** A level rectangle that looks up, or down. */
  level({x1,x2,z1,z2}:Rect,y:number,up=true){
    const s=up?1:-1,a=this.point(x1,y,z2,0,s),b=this.point(x2,y,z2,0,s),c=this.point(x2,y,z1,0,s),d=this.point(x1,y,z1,0,s);if(up)this.face(a,b,c,d);else this.face(a,d,c,b);
  }
  /** An upright rectangle from (x1,z1) to (x2,z2), which lies to the right of it as one looks at the face. */
  upright(x1:number,z1:number,x2:number,z2:number,low:number,high:number){
    const l=Math.hypot(x2-x1,z2-z1),nx=-(z2-z1)/l,nz=(x2-x1)/l;this.face(this.point(x1,low,z1,nx,0,nz),this.point(x2,low,z2,nx,0,nz),this.point(x2,high,z2,nx,0,nz),this.point(x1,high,z1,nx,0,nz));
  }
  /** `metre`: how often the picture repeats in a metre, for materials that the kit does not know in this stage. */
  into(kit:Kit,key:MaterialKey,metre?:number){
    if(!this.i.length)return;const g=new THREE.BufferGeometry(),uv=new Float32Array(this.p.length/3*2),s=metre??1;
    for(let k=0;k<uv.length/2;k++){const x=this.p[k*3],y=this.p[k*3+1],z=this.p[k*3+2],up=Math.abs(this.n[k*3+1]),side=Math.abs(this.n[k*3])>Math.abs(this.n[k*3+2]);uv[k*2]=(up<.7&&side?z:x)*s;uv[k*2+1]=(up<.7?y:z)*s;}
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(this.i);
    if(metre!==undefined)g.userData.surfaceUV='authored';kit.add(g,key);this.p=[];this.n=[];this.i=[];
  }
}

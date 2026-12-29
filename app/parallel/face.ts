import * as THREE from 'three';
import {NY,PY} from '../static-batch.ts';
import {DIR,type Dir} from '../corridor-plans.ts';
import {parallelHeight} from '../parallel-world.ts';
import {edgeFrame} from '../house/frame.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {hollow,runsOn,type Bay} from './bays.ts';

/** Where the plane of a bare wall and that of an inner lining stand, in metres from the middle of the cell. */
export const PLANE={wall:1.86,lining:1.37} as const;
/** The outer skin of the house, and the greatest depth of a recess: two of them that meet round a corner stay apart. */
const SKIN=2.14,DEEPEST=.9,/** Fits between the two skins of an ordinary wall. */SLIM=.24;
/** Metres of a wall tile. Whole ones fill a cell. */
export const TILE=.25;
/** Height at which the vault of a bath or a platform springs from its walls, and how high it rises. */
export const SPRING=2.86,CROWN=1.18;
/** A straight piece of these two places lies under a barrel; where ways meet, the ceiling is flat and higher. */
export const vaulted=(c:Cell,bay:Bay)=>bay.run>=0&&!bay.room&&c.section!=='hall'&&(bay.area==='pool'||bay.area==='station');
type Side='in'|'left'|'right'|'up'|'down';
/** An opening in a face: `w` wide round `t`, from `y0` to `y1`, `d` deep. Without a `back` one looks through to what the
 * caller puts there. */
export type Opening={t?:number;w:number;y0:number;y1:number;d:number;back:MaterialKey|null;reveal?:MaterialKey};
/** One side of a cell as its builder sees it, who stands in the middle and looks out: `t` to the right, `y` up, and `r` out
 * of the plane towards him, so that whatever lies behind the plane has a negative `r`. Nothing below a man's height may come
 * further forward than four centimetres, and hardly anything needs to: the relief of these walls lies behind their plane. */
export type Face=ReturnType<typeof faceOf>;
export function faceOf(kit:Kit,c:Cell,dir:Dir,bay:Bay,lining=false){
  const {layout,seed}=kit,f=edgeFrame(kit,c.x,c.z,dir),[dx,dz]=DIR[dir],edge=bay.edges[dir],U=lining?PLANE.lining:PLANE.wall,h=parallelHeight(c.kind),outer=!lining&&edge==='wall';
  const deep=bay.ends[dir]?0:lining?PLANE.wall-PLANE.lining:edge!=='wall'?0:hollow(layout,c.x+dx,c.z+dz)?DEEPEST:SLIM-.02,fine=!kit.mobile,{IN,OUT,LEFT,RIGHT}=f;
  const proud=lining?.006:.04,shell=vaulted(c,bay)?lining?SPRING+.99:SPRING+.12:h,/** What hangs lower than a head keeps out of the way. */held=(r:number,bottom:number)=>bottom<2.8?Math.min(r,proud):r;
  let tiles:{p:number[];n:number[];uv:number[];i:number[]}|null=null;
  const face={
    kit,c,dir,bay,f,U,h,deep,fine,seed,lining,IN,OUT,LEFT,RIGHT,SIDES:LEFT|RIGHT,
    /** Whether this wall bears the special bay of the cell. */
    main:bay.front===dir,/** How far a small thing may stand out of the plane below a man's height. */proud,top:shell,
    /** A box whose front lies `r` before the plane and that reaches `d` back from there. Only the front is drawn unless told. */
    box(t:number,y:number,r:number,w:number,height:number,d:number,key:MaterialKey,faces=IN){f.box(t,y,U-held(r,y-height/2)+d/2,w,height,d,key,faces);},
    /** A flat strip on the plane, or on the back of a recess. */
    strip(t:number,y:number,r:number,w:number,height:number,key:MaterialKey){f.box(t,y,U-held(r,y-height/2)+.002,w,height,.004,key,IN);},
    /** A member with everything one may see of it: front, both ends, top and underside. */
    solid(t:number,y:number,r:number,w:number,height:number,d:number,key:MaterialKey){f.box(t,y,U-held(r,y-height/2)+d/2,w,height,d,key,IN|LEFT|RIGHT|PY|NY);},
    /** Anything round, modelled as one looks at it: x to the right, y up, z towards the room, its middle at 0. */
    put(g:THREE.BufferGeometry,t:number,y:number,r:number,key:MaterialKey){f.put(g.translate(t,y,-(U-r)),key);},
    /** A pipe that runs up (`along` false) or along the wall. */
    pipe(t:number,y:number,r:number,radius:number,length:number,along:boolean,key:MaterialKey){
      const g=new THREE.CylinderGeometry(radius,radius,length,fine?8:5,1,true);if(along)g.rotateZ(Math.PI/2);face.put(g,t,y,r,key);},
    disc(t:number,y:number,r:number,radius:number,key:MaterialKey,n=fine?20:12){face.put(new THREE.CircleGeometry(radius,n),t,y,r,key);},
    ring(t:number,y:number,r:number,radius:number,thick:number,key:MaterialKey){face.put(new THREE.TorusGeometry(radius,thick,fine?5:4,fine?16:9),t,y,r,key);},
    /** Small upright tiles, a quarter of a metre each. The photograph has them standing on their corners: it is turned back. */
    tiles(a0:number,a1:number,b0:number,b1:number,at:number,side:Side='in',size=TILE){
      tiles??={p:[],n:[],uv:[],i:[]};const o=tiles,k=o.p.length/3;
      const corner=(a:number,b:number):[number,number,number]=>side==='in'?[a,b,-(U-at)]:side==='left'||side==='right'?[at,b,-(U-a)]:[a,at,-(U-b)];
      const normal=side==='in'?[0,0,1]:side==='left'?[-1,0,0]:side==='right'?[1,0,0]:side==='up'?[0,1,0]:[0,-1,0];
      for(const [a,b] of [[a0,b0],[a1,b0],[a1,b1],[a0,b1]] as const){o.p.push(...corner(a,b));o.n.push(...normal);const u=a/size/6,v=b/size/6;o.uv.push(u+v,u-v);}
      // Turned so that every face looks to its own side, whichever way its two axes run.
      const p=(i:number)=>new THREE.Vector3(...o.p.slice((k+i)*3,(k+i)*3+3) as [number,number,number]),way=p(1).sub(p(0)).cross(p(2).sub(p(0))).dot(new THREE.Vector3(...normal as [number,number,number]));
      o.i.push(...(way>0?[k,k+1,k+2,k,k+2,k+3]:[k,k+2,k+1,k,k+3,k+2]));
    },
    /** The bare wall with one opening, or with none: front, reveals, back, and the outer skin, which bulges where the recess is
     * deeper than the wall is thick. `tiled` clads front and reveals with small tiles. */
    wall(key:MaterialKey,o?:Opening,tiled=false,top=shell){
      const t=o?.t??0,d=o?Math.min(o.d,deep):0,clad=(a0:number,a1:number,b0:number,b1:number)=>{if(a1-a0<.01||b1-b0<.01)return;if(tiled)face.tiles(a0,a1,b0,b1,0);else f.box((a0+a1)/2,(b0+b1)/2,U+.01,a1-a0,b1-b0,.02,key,IN);};
      if(!o||d<.03){clad(-2,2,0,top);}
      else{
        const l=t-o.w/2,r=t+o.w/2,m=(o.y0+o.y1)/2,rise=o.y1-o.y0,reveal=o.reveal??key;
        clad(-2,l,0,top);clad(r,2,0,top);clad(l,r,o.y1,top);clad(l,r,0,o.y0);
        if(tiled&&!o.reveal){face.tiles(-d,0,o.y0,o.y1,l,'right');face.tiles(-d,0,o.y0,o.y1,r,'left');face.tiles(l,r,-d,0,o.y1,'down');if(o.y0>.01)face.tiles(l,r,-d,0,o.y0,'up');}
        else{f.box(l-.01,m,U+d/2,.02,rise,d,reveal,RIGHT);f.box(r+.01,m,U+d/2,.02,rise,d,reveal,LEFT);f.box(t,o.y1+.01,U+d/2,o.w,.02,d,reveal,NY);f.box(t,o.y0-.01,U+d/2,o.w,.02,d,reveal,PY);}
        if(o.back){if(tiled&&o.back==='parallelTiles')face.tiles(l,r,o.y0,o.y1,-d);else f.box(t,m,U+d+.01,o.w,rise,.02,o.back,IN);}
        if(outer&&d>SLIM)f.box(t,(o.y0+o.y1)/2,(SKIN+U+d+.04)/2,o.w+.12,rise+.12,U+d+.04-SKIN,'concreteWall',OUT|LEFT|RIGHT|PY|NY);
      }
      if(!outer)return;const skin=(a0:number,a1:number,b0:number,b1:number)=>{if(b1-b0>.01)f.box((a0+a1)/2,(b0+b1)/2,SKIN-.01,a1-a0,b1-b0,.02,'concreteWall',OUT);};
      // Whole behind a slim recess. A deep one goes through it: left whole it would throw its shadow on the back of the recess.
      if(!o||d<=SLIM){skin(-2,2,0,h);return;}
      const l=t-o.w/2,r=t+o.w/2;skin(-2,l,0,h);skin(r,2,0,h);skin(l,r,o.y1,h);skin(l,r,0,o.y0);
    },
    /** The outer side alone. */
    skin(){f.box(0,h/2,SKIN-.01,4,h,.02,'concreteWall',OUT);},
    /** What ends the wall where nothing goes on in its plane: a post with a front and two sides. No dado and no rail stops in the air. */
    stops(key:MaterialKey,w=.14,r=.02,top=shell){
      r=Math.min(r,proud);for(const s of [-1,1] as const){
        if(runsOn(layout,c.x,c.z,dir,s))continue;const back=lining?PLANE.wall-U:SKIN-U;
        f.box(s*(2-w/2),top/2,U-r+(back+r)/2,w,top,back+r,key,IN|LEFT|RIGHT|(outer?OUT:0));
      }
    },
    /** The lamp of this stretch, if it is this bay's to hang: `r` in front of the wall, where one sees something burn. */
    glow(t:number,y:number,r:number,color:string,power=6){if(bay.lit&&face.main)f.fixture(t,y,U-r,color,.05,power);},
    /** What closes a house off against the sky: a kerb round its roof, seen from the open walks. */
    coping(){if(outer)f.box(0,h+.09,SKIN+.02,4.2,.34,.32,'concrete',OUT|PY|(fine?NY:0));},
    done(){if(!tiles)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(tiles.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(tiles.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(tiles.uv,2));g.setIndex(tiles.i);g.userData.surfaceUV='authored';f.put(g,'parallelTiles');tiles=null;},
  };
  return face;
}
/** Seven strokes of a figure, from the top clockwise and the middle one last, as a number plate or a lift would show it. */
const STROKES=[0b0111111,0b0000110,0b1011011,0b1001111,0b1100110,0b1101101,0b1111101,0b0000111,0b1111111,0b1101111];
/** Writes figures out of plain strips: no picture is loaded for a room number. */
export function figures(f:Pick<Face,'strip'>,t:number,y:number,r:number,size:number,text:string,key:MaterialKey){
  const w=size*.5,s=size*.13,step=w+size*.28;
  [...text].forEach((ch,i)=>{
    const at=t+(i-(text.length-1)/2)*step;if(ch===':'){for(const v of [-.2,.2])f.strip(at,y+size*v,r,s,s,key);return;}
    const on=STROKES[Number(ch)];if(on===undefined)return;
    for(let k=0;k<7;k++){if(!(on>>k&1))continue;if(k===0||k===3||k===6)f.strip(at,y+(k===0?.5:k===3?-.5:0)*size,r,w,s,key);else f.strip(at+(k===1||k===2?.5:-.5)*w,y+(k===1||k===5?.25:-.25)*size,r,s,size*.5,key);}
  });
}

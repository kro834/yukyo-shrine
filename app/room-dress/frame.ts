import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import {craft,type Craft} from '../rooms/craft.ts';
import {matOf} from '../room-mats.ts';
import {seededRandom} from '../seeded-random.ts';

/** Where the things of a room may stand, for the places whose rooms used to hold one piece of furniture and a bare floor.
 *
 * Beads, papers and tools lie on the crossings: the middles of the cells. Whatever stands here keeps off them, off the straight ways
 * between them and off the doors: along the walls no deeper than a long step, and on the floor only where four cells meet. So
 * the same seed goes on hiding the same things, and every way through the room stays as broad as it was. */
/** How far from the line of a wall a thing may reach: 85 centimetres more, and a body could not stand on the crossing. */
export const DEEP=1.15;
/** Half of what may stand where four cells meet: from there it is ninety centimetres to every line between two crossings. */
export const ISLE=1.08;
/** Between two things that stop a body. */
const WAY=1.2;
type Box3={x1:number;x2:number;z1:number;z2:number;lo:number;hi:number};
/** A piece of wall without a door, in metres along it from the middle of the room, by the quarter turns that lead to it. */
type Stretch={turn:number;a:number;b:number;/** Whether a door follows at that end. */doorA:boolean;doorB:boolean;off:number};
/** Where on its wall a thing wants to be: the one that is looked at, beside a door, in a corner, anywhere. */
export type Want='hero'|'door'|'corner'|'any';
export type Place={/** Metres from the middle of the room. */x:number;z:number;turn:number};

export function dressing(kit:Kit,room:Room,{rim=.2,limit}:{rim?:number;limit:number}){
  const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,hw=(room.x2-room.x1+1)*2,hd=(room.z2-room.z1+1)*2,floor=matOf(room)*(kit.gothic?1:0),fine=!kit.mobile,random=seededRandom(kit.seed^0x51c7d3^Math.imul(room.x1*97+room.z1+4001,0x9e3779b1));
  const walls=new Set(kit.layout.walls.filter(w=>!w.open&&w.h>=2).map(w=>w.x+','+w.z)),shut=(x:number,z:number,dx:number,dz:number)=>walls.has((x*4+dx*2)+','+(z*4+dz*2));
  // Walls and the frames of doors lie on the edge of the room: their own thickness is already in `rim`.
  const stretches:Stretch[]=[],taken:Box3[]=kit.obstacles.filter(o=>Math.abs((o.minX+o.maxX)/2-cx)<hw-.3&&Math.abs((o.minZ+o.maxZ)/2-cz)<hd-.3).map(o=>({x1:o.minX-cx,x2:o.maxX-cx,z1:o.minZ-cz,z2:o.maxZ-cz,lo:0,hi:Math.max(2.4,o.maxY??3)}));
  // By quarter turns: the wall towards +z, −x, −z, +x. Its own x runs from left to right for whoever stands with the back to the room's middle.
  for(let turn=0;turn<4;turn++){
    const alongX=!(turn&1),n=alongX?room.x2-room.x1+1:room.z2-room.z1+1,sense=turn===0||turn===1?1:-1,closed=(i:number)=>{const k=sense>0?i:n-1-i;return turn===0?shut(room.x1+k,room.z2,0,1):turn===2?shut(room.x1+k,room.z1,0,-1):turn===1?shut(room.x1,room.z1+k,-1,0):shut(room.x2,room.z1+k,1,0);};
    let from=-1;for(let i=0;i<=n;i++){const on=i<n&&closed(i);if(on&&from<0)from=i;if(!on&&from>=0){stretches.push({turn,a:from*4-n*2+(from?.14:rim),b:i*4-n*2-(i<n?.14:rim),doorA:from>0,doorB:i<n,off:(alongX?hd:hw)-rim});from=-1;}}
  }
  const made:Craft[]=[],keep=(c:Craft)=>{made.push(c);return c;},spend=()=>made.reduce((n,c)=>n+c.triangles,0),between=(a:number,b:number)=>a+(b-a)*random();
  const world=(s:Stretch,x:number,z:number):[number,number]=>s.turn===0?[x,s.off+z]:s.turn===1?[-s.off-z,x]:s.turn===2?[-x,-s.off-z]:[s.off+z,-x];
  const footprint=(s:Stretch,x:number,w:number,d:number,lo:number,hi:number):Box3=>{const [ax,az]=world(s,x-w/2,-d),[bx,bz]=world(s,x+w/2,0);return {x1:Math.min(ax,bx),x2:Math.max(ax,bx),z1:Math.min(az,bz),z2:Math.max(az,bz),lo,hi};};
  const clear=(b:Box3,gap:number)=>!taken.some(o=>o.x1<b.x2+gap&&o.x2>b.x1-gap&&o.z1<b.z2+gap&&o.z2>b.z1-gap&&o.lo<b.hi&&o.hi>b.lo);
  const middle=keep(craft(kit,cx,cz,0,floor)),used=[0,0,0,0];
  const api={kit,room,random,fine,hw,hd,rim,/** Height of the ceiling; beams and pipes hang below it. */top:room.h,middle,between,spend,
    chance:(share:number)=>random()<share,pick:<T>(list:readonly T[]):T=>list[Math.min(list.length-1,Math.floor(random()*list.length))],
    /** Whether there is something left to spend. */more:()=>spend()<limit,
    /** Sets a thing against a wall: its middle is the origin, the room lies towards −z, the wall at +d/2. Null: no wall has room for it. */
    wall(w:number,d:number,h:number,make:(c:Craft)=>void,{want='any',lo=0,solid=lo<.1,gap=.06}:{want?:Want;lo?:number;solid?:boolean;gap?:number}={}):Place|null{
      // Drawn whether or not there is room, so that one crowded wall does not shuffle all that follows.
      const luck=random(),turn0=Math.floor(random()*4);let best:Stretch|undefined,at=0,most=-Infinity;
      if(spend()>limit||d+rim>DEEP)return null;
      for(const s of stretches){
        const n=Math.floor((s.b-s.a-w)/.2+1e-6);if(n<0)continue;
        for(let i=0;i<=n;i++){
          const x=s.a+w/2+(s.b-s.a-w)*(n?i/n:.5);if(!clear(footprint(s,x,w,d,lo,lo+h),gap))continue;
          const left=x-w/2-s.a,right=s.b-x-w/2,door=Math.min(s.doorA?left:9,s.doorB?right:9),corner=Math.min(s.doorA?9:left,s.doorB?9:right),even=-used[s.turn]*.9+((s.turn+turn0)%4)*.3;
          const worth=want==='hero'?-Math.abs(left-right)*.5-used[s.turn]*3+((s.turn+turn0)%4)*.2:want==='door'?even-door*1.3:want==='corner'?even-corner*1.3:even+Math.sin(x*7.3+luck*40+s.turn*2.1)*1.1;
          if(worth>most){most=worth;best=s;at=x;}
        }
      }
      if(!best)return null;
      const s=best,b=footprint(s,at,w,d,lo,lo+h);taken.push(b);used[s.turn]+=w*(lo?.4:1);const [ox,oz]=world(s,0,0),c=keep(craft(kit,cx+ox,cz+oz,s.turn,floor));
      c.pose({x:at,z:-d/2},()=>make(c));if(solid)kit.block(cx+(b.x1+b.x2)/2,cz+(b.z1+b.z2)/2,b.x2-b.x1,b.z2-b.z1,lo+h);
      const [x,z]=world(s,at,-d);return {x,z,turn:s.turn};
    },
    /** Sets something low where four cells meet: it divides the large floor and closes nothing. */
    isle(w:number,d:number,h:number,make:(c:Craft)=>void,turned=random()<.5):Place|null{
      const flip=random()<.5?1:-1;if(spend()>limit)return null;
      if(w>ISLE*2||d>ISLE*2)return null;const x0=hw-4,z0=hd-4,at:[number,number][]=[[x0*flip,-z0*flip],[-x0*flip,z0*flip]];
      // Rooms four cells wide have more places where four cells meet; the very middle belongs to whatever is found there.
      if(hw>7)at.push([0,z0*flip],[0,-z0*flip]);if(hd>7)at.push([x0*flip,0],[-x0*flip,0]);
      // Across from them stands the furniture of the room: beside that there is space for something small.
      if(w<1.05&&d<1.05)at.push([x0*flip,z0*flip],[-x0*flip,-z0*flip]);
      for(const [x,z] of at){
        const a=turned?d:w,b=turned?w:d,box:Box3={x1:x-a/2,x2:x+a/2,z1:z-b/2,z2:z+b/2,lo:0,hi:h};if(!x&&Math.abs(z)<1||!clear(box,WAY-.02))continue;
        taken.push(box);const c=keep(craft(kit,cx+x,cz+z,turned?1:0,floor));make(c);kit.block(cx+x,cz+z,a,b,h);return {x,z,turn:turned?1:0};
      }
      return null;
    },
    /** Fills what is left of the walls from a list, each thing where most room is, until the room has cost what it may. */
    fill(list:readonly (readonly [w:number,d:number,h:number,make:(c:Craft)=>void,lo?:number])[],times=7){
      if(!list.length)return;const first=Math.floor(random()*list.length);for(let i=0;i<(fine?times:2);i++){const [w,d,h,make,lo=0]=list[(first+i)%list.length];api.wall(w,d,h,make,{lo,want:i%2?'door':'any',gap:.1});}
    },
    /** What belongs over or under a thing that stands in the open, where nobody walks. */
    over:(at:Place)=>keep(craft(kit,cx+at.x,cz+at.z,at.turn,floor)),
    /** Points from the nearest door to a thing, for what lies along the way there; they wander a little. */
    path(to:Place|null,parts=6):[number,number][]{
      const list=doorsOf(),[tx,tz]=to?[to.x,to.z]:[0,0],from=list.length?list.reduce((a,b)=>{const v=(p:[number,number])=>Math.abs(Math.hypot(p[0]-tx,p[1]-tz)-7);return v(b)<v(a)?b:a;}):[0,hd-1] as [number,number],bow=between(-1.1,1.1),l=Math.hypot(tx-from[0],tz-from[1])||1;
      const keepIn=(v:number,h:number)=>Math.max(.75-h,Math.min(h-.75,v)),far=Math.max(.3,1-.55/l);
      return Array.from({length:parts+1},(_,i)=>{const t=i/parts*far,k=Math.sin(Math.PI*i/parts)*bow;return [keepIn(from[0]+(tx-from[0])*t-(tz-from[1])/l*k,hw),keepIn(from[1]+(tz-from[1])*t+(tx-from[0])/l*k,hd)];});
    },
    done(){for(const c of made)c.done();},
  };
  const doorsOf=()=>kit.layout.doors.filter(o=>!o.floor&&Math.abs(o.x-cx)<=hw+.1&&Math.abs(o.z-cz)<=hd+.1&&(Math.abs(Math.abs(o.x-cx)-hw)<.2||Math.abs(Math.abs(o.z-cz)-hd)<.2)).map(o=>[(o.x-cx)*(Math.abs(Math.abs(o.x-cx)-hw)<.2?.86:1),(o.z-cz)*(Math.abs(Math.abs(o.z-cz)-hd)<.2?.86:1)] as [number,number]);
  return api;
}
export type Dressing=ReturnType<typeof dressing>;

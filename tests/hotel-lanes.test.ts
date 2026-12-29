import test from 'node:test';
import assert from 'node:assert/strict';
import type * as THREE from 'three';
import {DIR,key,type Dir} from '../app/corridor-plans.ts';
import {raiseHotelCell} from '../app/hotel/cells.ts';
import {raiseHotelSides} from '../app/hotel/lanes.ts';
import {SPECIALS,hotelPlan,sideKey,type Side} from '../app/hotel/plan.ts';
import {layoutOf,raised,type Piece} from './house-bench.ts';
import type {Kit} from '../app/build-kit.ts';
import {buildFront,facadeSkin,type End} from '../app/house/facades.ts';
import {edgeFrame} from '../app/house/frame.ts';
import {hotelRoomHeight} from '../app/hotel-layout.ts';
import {GUEST_BAYS} from '../app/hotel/guest-bays.ts';
import {HOUSE_BAYS} from '../app/hotel/house-bays.ts';
import {bayPen,type Mode} from '../app/hotel/pen.ts';
// What makes a hotel out of a thousand equal cells is the row of its bays, and what makes it playable is that none of them
// comes a hand's breadth nearer than the plain wall did.
const STAGE='ultrareal',planOf=(seed:number)=>hotelPlan({layout:layoutOf(STAGE,seed),seed});
const face=(s:Side|undefined)=>s?s.role+' '+s.bay:'open';

test('no four cells in a row look alike, and no two neighbours have the same special bay',()=>{
  for(let seed=1;seed<=12;seed++){
    const {grid,cells}=layoutOf(STAGE,seed),{sides}=planOf(seed),look=(x:number,z:number)=>[0,1,2,3].map(d=>face(sides.get(sideKey(x,z,d)))).join('|');
    for(const c of cells)for(const [dx,dz] of [[1,0],[0,1]]){
      const row=[0,1,2,3].map(i=>grid.get(key(c.x+dx*i,c.z+dz*i)));if(!row.every(r=>r?.section&&!['room','structure'].includes(r.section)&&r.kind===c.kind))continue;
      const looks=row.map(r=>look(r!.x,r!.z));/* The ends of long views are dressed by ends.ts, each in its own way. */if(looks[0]==='open|open|open|open'||looks[0].includes('end'))continue;assert.ok(new Set(looks).size>1,`seed ${seed}: four times ${looks[0]} from ${c.x},${c.z}`);
    }
    for(const s of sides.values()){
      if(s.role!=='special')continue;const [dx,dz]=DIR[s.dir],across=sides.get(sideKey(s.cx,s.cz,s.dir^1));
      for(const e of [-1,1]){const n=sides.get(sideKey(s.cx-dz*3*e,s.cz+dx*3*e,s.dir)),between=[1,2].every(i=>sides.has(sideKey(s.cx-dz*i*e,s.cz+dx*i*e,s.dir)));if(n?.role==='special'&&between&&n.area===s.area)assert.notEqual(n.bay,s.bay,`seed ${seed}: ${s.bay} twice at ${s.cx},${s.cz}`);}
      if(across?.role==='special')assert.notEqual(across.bay,s.bay);
    }
  }
});

test('every wing has its own special bays, and all of them are built somewhere',()=>{
  const seen=new Map<string,Set<string>>();for(let seed=1;seed<=12;seed++)for(const s of planOf(seed).sides.values())if(s.bay){let bays=seen.get(s.area);if(!bays)seen.set(s.area,bays=new Set());bays.add(s.bay);}
  for(const [area,list] of Object.entries(SPECIALS))assert.deepEqual([...seen.get(area)??[]].sort(),list.map(b=>b.name).sort(),area);
  for(const area of ['guest','executive'] as const)assert.ok(SPECIALS[area].length>=4);for(const list of Object.values(SPECIALS))assert.ok(list.length>=2);
});

test('a wall only goes back where nothing stands behind it',()=>{
  for(let seed=1;seed<=12;seed++){
    const {grid,plan,structures}=layoutOf(STAGE,seed),gardens=new Set(plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z)))),taken=new Map<string,Side>();
    for(const s of planOf(seed).sides.values()){
      if(s.mode!=='deep')continue;const [dx,dz]=DIR[s.dir],k=key(s.cx+dx,s.cz+dz);
      assert.ok(!grid.has(k)&&!gardens.has(k)&&(structures?.at(s.cx+dx,s.cz+dz)??-1)<0,`seed ${seed}: ${s.bay} at ${s.cx},${s.cz} breaks into something`);taken.set(k+s.dir,s);
    }
  }
});

type Built=ReturnType<typeof raised>;
const sidesOnly=(seed:number,mobile=false,watch?:(kit:Built['kit'])=>void)=>{const from:number[]=[],owners:{x:number;z:number}[]=[];let count=0;
  const r=raised(STAGE,seed,function*(kit){watch?.(kit);const {geometry,box}=kit.batch;kit.batch.geometry=(m,g)=>{count++;geometry(m,g);};kit.batch.box=(...a)=>{count++;box(...a);};for(const c of kit.layout.cells){from.push(count);owners.push(c);kit.stand(c.x,c.z);raiseHotelSides(kit,c.x,c.z);yield;}},{mobile});return {...r,from:[...from,count],owners};};
const near=(p:Piece,x:number,z:number,axis:0|1)=>{const i=axis?2:0,m=(axis?z:x)*4;return p.min[i]-m>0?p.min[i]-m:p.max[i]-m<0?m-p.max[i]:0;};

test('nothing below 2.80 m comes into the way, and every door is free',()=>{
  for(const seed of [1,2,17]){
    const {pieces,from,owners}=sidesOnly(seed),{sides}=planOf(seed);assert.equal(from.at(-1),pieces.length);
    owners.forEach((c,i)=>{
      const own=([0,1,2,3] as Dir[]).map(d=>sides.get(sideKey(c.x,c.z,d))),lined=own.some(s=>s?.lined),reach=lined?1.36:1.80;
      for(const p of pieces.slice(from[i],from[i+1])){
        if(p.min[1]>=2.80)continue;const u=Math.max(near(p,c.x,c.z,0),near(p,c.x,c.z,1));assert.ok(u>=reach-1e-4,`seed ${seed}: ${p.material} at ${c.x},${c.z} stands ${u.toFixed(3)} m from the middle, ${p.min[1].toFixed(2)} m up`);
        for(const s of own){if(s?.role!=='door'||p.min[1]>=2.27)continue;const [dx]=DIR[s.dir],a=dx?2:0,m=(dx?c.z:c.x)*4,at=near(p,c.x,c.z,dx?0:1);if(at>1.7&&(dx?Math.sign(p.min[0]-c.x*4)===DIR[s.dir][0]:Math.sign(p.min[2]-c.z*4)===DIR[s.dir][1]))assert.ok(p.min[a]>=m+.674||p.max[a]<=m-.674,`seed ${seed}: ${p.material} in the door of ${c.x},${c.z}`);}
      }
    });
  }
});

test('the same night builds the same hotel',()=>{
  const say=(r:Built)=>JSON.stringify([r.pieces,r.lamps]);assert.equal(say(sidesOnly(5)),say(sidesOnly(5)));assert.notEqual(say(sidesOnly(5)),say(sidesOnly(6)));
});

test('every vertex is a number, every tinted sheet has its colour, and no bay is too dear',()=>{
  for(const mobile of [false,true]){
    const TINTED=new Set(['hotelPaper','hotelRug','hotelPrint']),check=(m:string,g:THREE.BufferGeometry)=>{for(const name of ['position','normal','uv',...(TINTED.has(m)?['color']:[])]){const a=g.getAttribute(name);assert.ok(a,m+' has no '+name);const v=a.array;for(let i=0;i<v.length;i++)assert.ok(Number.isFinite(v[i]),`${m}: ${name} ${v[i]}`);}};
    const r=sidesOnly(2,mobile,kit=>{const {geometry}=kit.batch;kit.batch.geometry=(m,g)=>{check(m,g);geometry(m,g);};}),{sides}=planOf(2),dear=new Map<string,number>();
    r.owners.forEach((c,i)=>{const own=([0,1,2,3] as const).map(d=>sides.get(sideKey(c.x,c.z,d))).filter(s=>s);if(own.length!==1)return;const n=r.pieces.slice(r.from[i],r.from[i+1]).reduce((t,p)=>t+p.triangles,0),k=own[0]!.area+' '+face(own[0]);dear.set(k,Math.max(dear.get(k)??0,n));});
    for(const [bay,n] of dear)assert.ok(n<=(mobile?1100:2400),`${bay} takes ${n} triangles${mobile?' on a phone':''}`);if(process.env.TELL)console.log(mobile?'phone':'desktop',Object.fromEntries([...dear].sort((a,b)=>b[1]-a[1])));
  }
});

test('floors and ceilings leave the head free and close every cell',()=>{
  const {pieces}=raised(STAGE,2,function*(kit){for(const c of kit.layout.cells){if(c.h>=8)continue;kit.stand(c.x,c.z);raiseHotelCell(kit,c);yield;}});
  for(const p of pieces)assert.ok(p.max[1]<=.03||p.min[1]>=2.55,`${p.material} hangs at ${p.min[1]}`);
});

type Face={axis:number;sign:number;plane:number;lo:[number,number];hi:[number,number];material:string;id:number};
/** A kit without a house: it only writes down the drawn faces of the boxes. */
function drawn(mobile:boolean,draw:(kit:Kit)=>void){
  const faces:Face[]=[],none=()=>{};let id=0,floor=0;
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,material:string,mask=63)=>{const c=[x,y+floor,z],s=[w,h,d];id++;for(let k=0;k<6;k++)if(mask>>k&1){const axis=k>>1,sign=k&1?-1:1,[a,b]=[0,1,2].filter(v=>v!==axis);faces.push({axis,sign,plane:c[axis]+sign*s[axis]/2,lo:[c[a]-s[a]/2,c[b]-s[b]/2],hi:[c[a]+s[a]/2,c[b]+s[b]/2],material,id});}};
  draw({mobile,floor:0,box,add:none,batch:{geometry:none},cylinder:none,fixture:none,boards:none,stand:none,level:(y:number)=>{floor=y;}} as unknown as Kit);return faces;
}
/** Where two materials lie in one plane and look the same way: there the picture flickers with every step. */
function fights(faces:readonly Face[]){
  const list=[...faces].sort((a,b)=>a.plane-b.plane),out:string[]=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length&&list[j].plane-list[i].plane<.0012;j++){const a=list[i],b=list[j];if(a.id===b.id||a.axis!==b.axis||a.sign!==b.sign||a.material===b.material)continue;const [w,h]=[0,1].map(k=>Math.min(a.hi[k],b.hi[k])-Math.max(a.lo[k],b.lo[k]));if(w>.003&&h>.003&&w*h>.004)out.push(`${a.material} and ${b.material}, ${(w*h).toFixed(3)} m² at ${a.plane.toFixed(3)}`);}
  return out;
}
const KIND={lobby:'hall',guest:'passage',executive:'yokocho',restaurant:'shop',spa:'bath',service:'factory',kitchen:'cistern',archive:'cave',atrium:'field'} as const;
/** Every special bay in every depth it can have, seen from the cell 0,0 towards −z. */
function* everyBay(){for(const [area,list] of Object.entries(SPECIALS) as [keyof typeof KIND,typeof SPECIALS['guest']][])for(const {name,wide} of list)for(const mode of (wide?['deep','lined']:['thin','deep','lined']) as Mode[])for(const mobile of [false,true])for(const h of [1,8,3000000006])yield {name:`${area} ${name} ${mode}${mobile?' on a phone':''}`,mode,faces:drawn(mobile,kit=>(GUEST_BAYS[name]??HOUSE_BAYS[name])(bayPen(kit,0,0,3,{mode,area,h:hotelRoomHeight(KIND[area]),lined:mode==='lined'}),h,h!==1))};}

test('no two materials of a bay fight for one plane, neither in a recess nor on the front over the moat',()=>{
  for(const {name,faces} of everyBay())assert.deepEqual(fights(faces),[],name);
  const end:End={turn:'out',same:false,under:false,rail:false};
  for(const mobile of [false,true])for(const bay of ['h','n'])assert.deepEqual(fights(drawn(mobile,kit=>{for(const dir of [0,1,2,3] as Dir[])buildFront(kit,{f:edgeFrame(kit,0,0,dir),level:0,drop:.9,low:0,top:3.1,lid:null,ends:[end,end],skin:facadeSkin(STAGE,'passage'),roof:null,tight:false,hood:false,lit:null,bay,house:true});}).filter(f=>f.axis!==1)),[],'corner of the front, bay '+bay);
});

test('a recess that goes on behind its cell has a floor',()=>{
  const over=(f:Face,t:number,d:number)=>f.lo[0]<=t&&f.hi[0]>=t&&f.lo[1]<=-d&&f.hi[1]>=-d;
  for(const {name,mode,faces} of everyBay())if(mode==='deep')for(let t=-1.45;t<1.5;t+=.1){
    const d=2.25;if(!faces.some(f=>f.axis===1&&f.sign<0&&f.plane>1.8&&over(f,t,d)))continue;
    const closed=faces.some(f=>f.axis===2&&f.sign>0&&f.plane>-d&&f.lo[0]<=t&&f.hi[0]>=t&&f.lo[1]<=.05&&f.hi[1]>=.12);
    assert.ok(closed||faces.some(f=>f.axis===1&&f.sign>0&&f.plane>-.001&&f.plane<1&&over(f,t,d)),`${name}: one looks into nothing at ${t.toFixed(2)}`);
  }
});

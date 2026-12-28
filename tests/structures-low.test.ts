import assert from 'node:assert/strict';
import test from 'node:test';
import {createBuildKit} from '../app/build-kit.ts';
import {movePlayer,RADIUS,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {lowAt} from '../app/structures/crouch.ts';
import azekura,{CLEAR,CREAK,DEN,Den,RIM_LOW} from '../app/structures/kinds/azekura.ts';
import narabi,{BOOK,LATER,NEST,signOf} from '../app/structures/kinds/narabi.ts';
import {stand} from '../app/structures/plan.ts';
import {StructureRuntime} from '../app/structures/runtime.ts';
import {assemble} from '../app/structures/shell.ts';
import type {Kind,Placed,RuleContext} from '../app/structures/types.ts';

const STAGES:readonly StageId[]=['shrine','error','outer','abyss','orchestra','circus','mountain','parallel','ultrareal'];
/** Away from every deck and every flight of stairs. */
const AT={x:-30,z:0};
const lay=(kind:Kind,plan:number,stage:StageId='shrine',turn=0)=>stand(kind,kind.plans[plan],{stage,...AT,turn});
/** What the two kinds need of the night, and a record of what they asked for. */
function night(masks:Position[]=[]){
  const said:string[]=[],cues:string[]=[],lamps=new Map<string,number>(),heard:Position[]=[];
  const ctx:RuleContext={random:()=>.5,hear:at=>{heard.push(at);},strike:()=>false,rest(){},power:(lamp,cd)=>{lamps.set(lamp,cd);},cue:name=>{cues.push(name);},say:line=>{if(!said.includes(line))said.push(line);},
    masksNear:(at,metres)=>masks.filter(m=>Math.hypot(m.x-at.x,m.z-at.z)<metres).length,phase:()=>0};
  return {ctx,said,cues,lamps,heard};
}
/** Builds the drawn body alone: no world, no light, only the batch and what it was given. */
function raise(kind:Kind,p:Placed,stage:StageId,mobile:boolean){
  const kit=createBuildKit({stage,seed:1,layout:{} as never,mobile,obstacles:[],site:{} as never}),names:string[]=[];Object.assign(kit,{lampName:(name:string)=>names.push(name)});
  const buffers=(kit.batch as unknown as {buffers:Map<string,Map<unknown,{indices:number}>>}).buffers,count=()=>{let n=0;for(const m of buffers.values())for(const b of m.values())n+=b.indices/3;return n;};
  const steps:number[]=[];let last=0;const tick=()=>{const n=count();steps.push(n-last);last=n;};
  for(const pause of kind.build(kit,p,{stage,fine:!mobile,random:seededRandom(77)})){void pause;tick();}
  tick();return {kit,steps,names,tris:last,lamps:kit.lamps(),parts:kit.batch.build()};
}
type Tri=readonly [number,number,number][];
function triangles(parts:ReturnType<typeof raise>['parts']):{material:string;at:Tri}[]{
  return parts.flatMap(({material,geometry})=>{const p=geometry.getAttribute('position'),index=geometry.index!;return Array.from({length:index.count/3},(_,i)=>({material,at:[0,1,2].map(k=>{const v=index.getX(i*3+k);return [p.getX(v),p.getY(v),p.getZ(v)] as [number,number,number];})}));});
}
/** Walks to a point in steps of a thirtieth of a second, and says how far it came. */
function walk(from:Position,to:Position,walls:Obstacle[],speed:number,seconds=30):Position{
  let at=from;for(let t=0;t<seconds;t+=1/30){const dx=to.x-at.x,dz=to.z-at.z,l=Math.hypot(dx,dz);if(l<.05)break;at=movePlayer(at,dx/l,dz/l,0,false,Math.min(1/30,l/speed)*speed/3.4,walls);}
  return at;
}
const near=(a:Position,b:Position,metres=.1)=>Math.hypot(a.x-b.x,a.z-b.z)<metres;

test('every pair of mouths is joined for a crouched body, in every turn',()=>{
  for(const [kind,count] of [[azekura,1],[narabi,3]] as const)for(let n=0;n<count;n++)for(const turn of kind.plans[n].turns){
    const p=lay(kind,n,'shrine',turn),plan=assemble([p],{stage:'shrine',seed:1}),walls=[...plan.boxes];
    for(const a of p.mouths)for(const b of p.mouths){
      if(a===b)continue;const point=(c:readonly [number,number])=>({x:c[0]*4,z:c[1]*4});
      // Along the cell lines, as everybody walks: in to the middle of the row, then out.
      const from=point(a.cell),to=point(b.cell),corner=kind===azekura?p.centre:{x:a.to&1?from.x:to.x,z:a.to&1?to.z:from.z};
      let at=point(a.lane);for(const goal of [from,corner,to,point(b.lane)]){at=walk(at,goal,walls,1.7);assert.ok(near(at,goal),`${kind.id} ${n} turn ${turn}: ${a.cell} to ${b.cell} stuck at ${at.x-p.centre.x},${at.z-p.centre.z}`);}
    }
  }
});

test('under the store: rows of two metres, wide enough to steer by',()=>{
  const p=lay(azekura,0),walls=[...assemble([p],{stage:'shrine',seed:1}).boxes];
  for(const lane of [-4,-2,0,2,4])for(let s=-5.2;s<=5.2;s+=.1)for(const off of [-.4,0,.4]){
    const a=p.point(s,lane+off),b=p.point(lane+off,s);assert.ok(!pointHits(walls,a.x,a.z,RADIUS)&&!pointHits(walls,b.x,b.z,RADIUS),`${s} ${lane}`);
  }
  // From the eyes of a crouched visitor whoever walks outside is cut off below the hip.
  const eye=1.02;assert.ok(eye<CLEAR&&RIM_LOW<eye&&eye+(RIM_LOW-eye)*(8/5.6)<.9);
});

test('a standing visitor stops outside the mouths, a crouched one does not',()=>{
  const p=lay(azekura,0),plan=assemble([p],{stage:'shrine',seed:1}),run=new StructureRuntime(plan,night().ctx,[azekura]);
  for(const m of p.mouths){
    const lane={x:m.lane[0]*4,z:m.lane[1]*4},cell={x:m.cell[0]*4,z:m.cell[1]*4};
    const tall=p.local(walk(lane,cell,[...plan.boxes,...run.gates('visitor')],3.4,5).x,walk(lane,cell,[...plan.boxes,...run.gates('visitor')],3.4,5).z);
    assert.ok(Math.max(Math.abs(tall.x),Math.abs(tall.z))>6);assert.ok(near(walk(lane,cell,[...plan.boxes,...run.gates('visitor-low')],1.7),cell));
  }
  assert.equal(run.gates('masks').length,4);
});

test('ten seconds, one creak, and nothing falls shut on a back',()=>{
  const masks:Position[]=[],{ctx,cues,heard}=night(masks),p=lay(azekura,0),plan=assemble([p],{stage:'shrine',seed:1}),run=new StructureRuntime(plan,ctx,[azekura]),out={x:p.centre.x,z:p.centre.z-9},spend=(at:Position,s:number)=>{for(let t=0;t<s-1e-6;t+=.05)run.step(.05,at,0);};
  spend(p.centre,CREAK-1);assert.equal(run.state(0),0);
  // Out for a breath and in again is not a fresh start.
  spend(out,3);spend(p.centre,3.5);assert.equal(run.state(0),0);spend(p.centre,1);assert.equal(run.state(0),1);assert.deepEqual(cues,['creak']);assert.equal(heard.length,1);assert.equal(run.gates('masks').length,0);
  for(const [u,v] of [[0,0],[5.9,0],[0,-6.3]] as const){masks[0]=p.point(u,v);spend(out,CREAK+5);assert.equal(run.state(0),1,'a mask stands in it');}
  masks[0]=p.point(0,14);spend(out,.2);assert.equal(run.state(0),0);assert.equal(cues.length,1);
  run.finale();assert.equal(run.state(0),1);run.reset();assert.equal(run.state(0),0);
});

test('no body is ever inside a gate that has just closed',()=>{
  const r=seededRandom(3);
  for(let round=0;round<60;round++){
    const mask={x:0,z:0},masks=[mask],{ctx}=night(masks),p=lay(azekura,0),run=new StructureRuntime(assemble([p],{stage:'shrine',seed:1}),ctx,[azekura]),visitor={...p.centre};let shut=run.gates('masks').length>0;
    let u=0,v=0;for(let t=0;t<60;t+=.1){
      if(t>11)Object.assign(visitor,p.point(0,20));
      u+=(r()-.5)*1.2;v+=(r()-.5)*.6;Object.assign(mask,p.point(t<12?0:u,t<12?12:v));run.step(.1,visitor,0);
      const now=run.gates('masks').length>0;if(now&&!shut)assert.ok(!pointHits(run.gates('masks'),mask.x,mask.z,RADIUS));shut=now;
    }
  }
});

test('while the gates are shut a pursuer has a place to run to, from every point under the floor',()=>{
  const p=lay(azekura,0),plan=assemble([p],{stage:'shrine',seed:1}),{ctx}=night(),run=new StructureRuntime(plan,ctx,[azekura]),lanes=p.mouths.map(m=>({x:m.lane[0]*4,z:m.lane[1]*4}));
  for(let u=-5.5;u<=5.5;u+=.5)for(let v=-5.5;v<=5.5;v+=.5){const to=run.standIn(p.point(u,v));assert.ok(to&&lanes.some(l=>near(l,to)),`${u} ${v}`);}
  assert.equal(run.standIn(lanes[0]),null);for(let t=0;t<11;t+=.1)run.step(.1,p.centre,0);assert.equal(run.standIn(p.centre),null);
});

test('from outside one sees boards; bent before a mouth one sees one row',()=>{
  const p=lay(azekura,0),den=new Den(p,()=>false),outside=p.point(9,0),sill=p.point(6+DEN.sill,0);
  assert.ok(den.hides(1,outside,p.centre));assert.ok(!den.hides(1,outside,p.point(8,3)));assert.ok(!den.hides(1,p.point(3,0),p.centre));
  den.step(.1,p.point(-6.5,0),0);den.step(.1,p.point(-5.8,0),0);
  // He went in heading east, so the east mouth comes first.
  const first=den.search(1,outside,p.point(-5.8,0),.1)!;assert.ok(near(first.goal!,sill));
  const there=den.search(1,sill,p.centre,.1)!;assert.equal(there.goal,null);assert.ok(den.bent(1,sill));assert.ok(Math.abs(Math.sin(there.face)+1)<1e-6,'it looks in');
  assert.ok(!den.hides(1,sill,p.point(0,0)));assert.ok(den.hides(1,sill,p.point(0,2)));assert.ok(den.hides(1,sill,p.point(-3,0)));
  for(let t=0;t<DEN.bend;t+=.1)den.search(1,sill,p.centre,.1);assert.ok(!den.bent(1,sill)&&den.hides(1,sill,p.centre));
});

test('a search takes each mouth once, two masks never the same one, and it ends',()=>{
  const p=lay(azekura,0),den=new Den(p,()=>false),at=[p.point(9,3),p.point(9,-3)],seen:string[][]=[[],[]];
  den.step(.1,p.point(-6.5,0),0);den.step(.1,p.centre,0);const done=[false,false];let t=0;
  for(;t<200&&!(done[0]&&done[1]);t+=.1)for(const id of [0,1]){
    if(done[id])continue;const e=den.search(id,at[id],p.centre,.1)!;if(e.done){done[id]=true;continue;}
    if(e.goal){const dx=e.goal.x-at[id].x,dz=e.goal.z-at[id].z,l=Math.hypot(dx,dz),s=Math.min(1,.36/l),k=e.goal.x+','+e.goal.z;if(!seen[id].includes(k))seen[id].push(k);at[id]={x:at[id].x+dx*s,z:at[id].z+dz*s};}
  }
  assert.ok(done[0]&&done[1]&&t<90);assert.ok(seen[0][0]!==seen[1][0]);for(const list of seen)assert.equal(new Set(list).size,list.length);
  assert.equal(den.search(0,p.point(20,0),p.point(20,0),.1),null,'nothing to do with it');
});

test('once they may come in, a mask reaches every point under the floor, whatever the posts',()=>{
  const p=lay(azekura,0),walls=[...assemble([p],{stage:'shrine',seed:1}).boxes],den=new Den(p,()=>true),r=seededRandom(11);
  for(let n=0;n<160;n++){
    let goal:Position;do goal=p.point((r()-.5)*10.9,(r()-.5)*10.9);while(pointHits(walls,goal.x,goal.z,RADIUS));
    const [u,v]=[[9,0],[-9,0],[0,9],[0,-9]][n%4];let at=p.point(u,v),t=0;
    for(;t<20&&Math.hypot(at.x-goal.x,at.z-goal.z)>.75;t+=1/30){const next=den.path(at,goal);assert.ok(next);const dx=next.x-at.x,dz=next.z-at.z,l=Math.hypot(dx,dz)||1;at=movePlayer(at,dx/l,dz/l,0,false,Math.min(1/30,l/1.9)*1.9/3.4,walls);}
    const a=p.local(at.x,at.z),g=p.local(goal.x,goal.z);assert.ok(t<20,`from ${u},${v} to ${g.x.toFixed(2)},${g.z.toFixed(2)} stuck at ${a.x.toFixed(2)},${a.z.toFixed(2)}`);
    // And out again, by itself.
    for(t=0;t<20&&!near(at,p.point(12,0),.2);t+=1/30){const next=den.path(at,p.point(12,0))??p.point(12,0),dx=next.x-at.x,dz=next.z-at.z,l=Math.hypot(dx,dz)||1;at=movePlayer(at,dx/l,dz/l,0,false,Math.min(1/30,l/1.9)*1.9/3.4,walls);}
    assert.ok(t<20);
  }
});

test('nobody crawls round and round for ever',()=>{
  const p=lay(azekura,0),walls=[...assemble([p],{stage:'shrine',seed:1}).boxes],r=seededRandom(5),lanes=[-4,-2,0,2,4],pick=()=>lanes[Math.floor(r()*5)];
  for(let n=0;n<80;n++){
    const {ctx}=night([]),run=new StructureRuntime(assemble([p],{stage:'shrine',seed:1}),ctx,[azekura]),den=new Den(p,()=>run.state(0)===1),route:[number,number][]=[];let [x,z]=[-4,0];
    for(let i=0;i<2+n%6;i++){if(r()<.5)x=pick();else z=pick();route.push([x,z]);}route.push([-4,z],[-4,0]);
    let him=p.point(-6.8,0),it=p.point(-9,-7),k=0,t=0,caught=false;him=walk(him,p.point(-4,0),walls,1.7);
    for(;t<30&&!caught;t+=1/30){
      const to=p.point(...route[k%route.length]);if(near(him,to,.12))k++;const dx=to.x-him.x,dz=to.z-him.z,l=Math.hypot(dx,dz)||1;him=movePlayer(him,dx/l,dz/l,0,false,1.7/3.4/30,walls);
      run.step(1/30,him,0);den.step(1/30,him,0);
      const felt=den.finds(it,him),job=felt?null:den.search(7,it,p.centre,1/30),aim=felt?him:job?.goal??null;if(!aim)continue;
      const next=den.path(it,aim)??aim,gx=next.x-it.x,gz=next.z-it.z,m=Math.hypot(gx,gz)||1,own=p.local(it.x,it.z),speed=Math.abs(own.x)<6&&Math.abs(own.z)<6?1.9:3.6;
      it=movePlayer(it,gx/m,gz/m,0,false,Math.min(1/30,m/speed)*speed/3.4,Math.abs(own.x)<7&&Math.abs(own.z)<7?walls:[]);caught=near(it,him,.8);
    }
    assert.ok(caught,`round ${n}: ${JSON.stringify(route)}`);
  }
});

test('the bodies keep their budget, their pauses and the longest beam',()=>{
  const plans=(kind:Kind,stage:StageId)=>kind===azekura?[0]:stage==='mountain'?[1,2]:stage==='shrine'||stage==='outer'?[0]:[];
  for(const kind of [azekura,narabi])for(const stage of STAGES)for(const n of plans(kind,stage))for(const mobile of [false,true]){
    const p=lay(kind,n,stage),{tris,steps,parts,lamps,kit}=raise(kind,p,stage,mobile),label=`${kind.id} ${n} ${stage} ${mobile?'phone':'High'}`,base=stage==='mountain'?12:0;
    assert.ok(tris<=(mobile?kind.tris.phone:kind.tris.high),label+' '+tris);assert.ok(tris>(mobile?900:2000),label+' is hardly there');assert.ok(Math.max(...steps)<=1500,label+' '+steps);
    let crown=0,top=0;for(const {at} of triangles(parts)){const ys=at.map(v=>v[1]-base);if(Math.max(...ys)>4.5+1e-3)crown++;top=Math.max(top,...ys);
      for(let i=0;i<3;i++){const a=at[i],b=at[(i+1)%3],c=at[(i+2)%3];void c;assert.ok(Math.abs(a[0]-b[0])<=7.91&&Math.abs(a[2]-b[2])<=7.91,label);}
      for(const v of at){const l=p.local(v[0],v[2]),w=p.plan.rows[0].length*2,d=p.plan.rows.length*2;assert.ok(Math.abs(l.x)<w+1.7&&Math.abs(l.z)<d+(kind===azekura?1.7:.1),label+' leaves its ground');}}
    if(!mobile)assert.ok(crown<=kind.tris.crown,label+' crown '+crown);assert.ok(top<=kind.top+.05,label+' '+top);assert.ok(lamps.length<=5&&lamps.length>=1);assert.ok(kit.batch.regions.every(r=>!r.wide));
  }
});

test('marks and words',()=>{
  for(const kind of [azekura,narabi])for(const stage of STAGES){const mark=kind.mark(stage);assert.equal(mark.length,12);for(const row of mark)assert.match(row,/^[.#]{12}$/);assert.ok(mark.join('').includes('#'));}
  assert.equal(azekura.name('shrine'),'校倉');assert.equal(narabi.name('outer'),'入子の家');assert.equal(narabi.name('mountain'),'同じ小屋');assert.equal(BOOK,'一名、通過。異状なし');assert.equal(LATER,'二名、通過。異状なし');
});

test('the same hut stands behind the hut, to the vertex, and the last is again the first',()=>{
  assert.deepEqual([0,1,2,3,4].map(k=>signOf(k,5)),[0,1,2,3,0]);assert.deepEqual([0,1,2].map(k=>signOf(k,3)),[0,1,0]);
  for(const n of [1,2])for(const mobile of [false,true]){
    const p=lay(narabi,n,'mountain'),count=(p.plan.rows[0].length+1)/2,huts=Array.from({length:count},()=>[] as string[]),signs=huts.map(()=>[] as string[]);
    for(const {material,at} of triangles(raise(narabi,p,'mountain',mobile).parts)){
      const middle=at.reduce((s,v)=>s+v[0],0)/3-p.centre.x,k=Math.round((middle+(count-1)*4)/8),from=(k*2-(count-1))*4;if(Math.abs(middle-from)>2.06||material==='rope'||material==='planks'&&at.every(v=>Math.abs(v[1]-12.008)<.002))continue;
      const text=material+at.map(v=>[v[0]-p.centre.x-from,v[1],v[2]-p.centre.z].map(c=>(Math.round(c*1000)/1000+0).toFixed(3)).join()).join(' ');
      (material==='black'&&at.every(v=>v[1]>14.2)?signs:huts)[k].push(text);
    }
    huts.forEach(h=>h.sort());signs.forEach(s=>s.sort());for(let k=1;k<count;k++){assert.deepEqual(huts[k],huts[0]);assert.equal(signs[k].join()===signs[0].join(),k===count-1);}
    assert.ok(huts[0].length>200);
  }
});

test('from the first door one looks through all seven, standing and bent',()=>{
  const p=lay(narabi,0),{parts}=raise(narabi,p,'shrine',false),all=triangles(parts),last=NEST[6];
  const blocked=(a:readonly number[],b:readonly number[])=>all.some(({at,material})=>{
    // The usual test of a segment against a triangle; paper strips may hang in the way.
    if(material==='paper')return false;const d=b.map((v,i)=>v-a[i]),[p0,p1,p2]=at,e=p1.map((v,i)=>v-p0[i]),f=p2.map((v,i)=>v-p0[i]),cross=(u:readonly number[],v:readonly number[])=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],dot=(u:readonly number[],v:readonly number[])=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
    const h=cross(d,f),q=dot(e,h);if(Math.abs(q)<1e-9)return false;const s=a.map((v,i)=>v-p0[i]),u=dot(s,h)/q;if(u<0||u>1)return false;const w=cross(s,e),v=dot(d,w)/q;if(v<0||u+v>1)return false;const t=dot(f,w)/q;return t>1e-4&&t<.9995;
  });
  for(const eye of [1.02,1.68]){const from=p.point(-12.6,0),to=p.point(last.x+.165,0);assert.ok([.1,.13,.16,.19,.21].some(y=>!blocked([from.x,eye,from.z],[to.x,y,to.z])),`the last light from ${eye}`);}
  // Each house smaller than the one before; where the lintel is lower than a standing eye the zone bends him first.
  const low=lowAt({placed:[p]});for(let k=1;k<7;k++)assert.ok(NEST[k].h<NEST[k-1].h&&NEST[k].c<NEST[k-1].c&&NEST[k].door<NEST[k-1].door);
  for(const o of NEST.slice(0,5)){const at=p.point(o.x-1.7*o.s,0),clear=low(at.x,at.z);assert.ok(o.door>=.65);assert.ok(2.1*o.h>1.72?clear===0:Math.abs(clear-2.1*o.h)<1e-9);}
});

test('what the bells change in the houses, and that dusk undoes it',()=>{
  const p=lay(narabi,0),{ctx,lamps}=night(),rule=narabi.rule!(p,ctx),pose=(g:string)=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;rule.pose!(g,m);return m;},lit=(k:number)=>pose('shade'+k)[13]<-1;
  const names=raise(narabi,p,'shrine',true).names;assert.equal(names.length,5);
  const row=()=>[0,1,2,3,4,5,6].map(k=>lit(k)?1:0).join('');
  rule.reset!();assert.equal(row(),'1111101');assert.deepEqual(names.map(n=>lamps.get(n)),[7,5,4,3,2]);
  rule.toll!(1);assert.equal(row(),'1111110');rule.toll!(2);assert.equal(row(),'0000100');assert.deepEqual(names.map(n=>lamps.get(n)),[0,0,0,0,2]);assert.equal(pose('seat')[0],1);
  rule.toll!(3);assert.equal(row(),'0000000');assert.equal(pose('seat')[0],-1);rule.reset!();assert.equal(row(),'1111101');assert.equal(pose('seat')[0],1);assert.equal(lamps.get(names[0]),7);
  const groups=new Set(narabi.movers!(p,{} as never).map(m=>m.group));assert.ok(groups.has('seat')&&groups.has('shade6')&&groups.size===14);
});

test('what they change in the huts: a blanket, a line in a book, a stove',()=>{
  const p=lay(narabi,2,'mountain'),{ctx,said,lamps}=night(),rule=narabi.rule!(p,ctx),pose=(g:string)=>{const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;rule.pose!(g,m);return m;};
  rule.step!(.1,p.point(-8,-.4),0);assert.equal(said.length,0);for(const x of [-8,0,8])rule.step!(.1,p.point(x-.6,.4),0);assert.deepEqual(said,[BOOK]);
  rule.toll!(1);assert.ok(pose('blanket1')[0]>3);assert.equal(pose('blanket0')[0],1);assert.equal(pose('blanket2')[0],1);
  rule.toll!(2);rule.step!(.1,p.point(-.6,.4),0);assert.deepEqual(said,[BOOK,LATER]);assert.equal(pose('stove2')[12],0);
  rule.toll!(3);assert.ok(pose('stove2')[12]<-.2);assert.equal(pose('stove0')[12],0);assert.ok(lamps.get('narabi-3')!<5);rule.reset!();assert.equal(pose('stove2')[12],0);assert.equal(lamps.get('narabi-3'),5);
});

test('nobody is stopped by the furniture on his way through',()=>{
  for(const n of [0,1,2]){const p=lay(narabi,n),walls=[...assemble([p],{stage:'shrine',seed:1}).boxes],w=p.plan.rows[0].length*2-2;for(const off of [-.4,0,.4]){const a=p.point(-w,n?off:off*.5),b=p.point(n?w:4,n?off:off*.5);assert.ok(!segmentHits(walls.map(o=>({...o,minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS})),a.x,a.z,b.x,b.z),`${n} ${off}`);}}
});

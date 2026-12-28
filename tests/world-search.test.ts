import test from 'node:test';
import assert from 'node:assert/strict';
import {stairRails} from '../app/annex.ts';
import {LANTERN} from '../app/crossing-lanterns.ts';
import {LAMP_LIT} from '../app/exposure.ts';
import {FINALE,homeLean,homePrice,homeTree} from '../app/finale-room.ts';
import {lightBlocked} from '../app/flash-visibility.ts';
import {GUARD_POST} from '../app/guard-post.ts';
import {HALF,SPAN,cellIndex,type Ink} from '../app/ink-map.ts';
import {KEEP_STEPS,LAMP_FATE} from '../app/lamp-fate.ts';
import {RADIUS,type Position} from '../app/movement.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {pointHits,segmentHits} from '../app/spatial.ts';
import {stageLook} from '../app/stage-look.ts';
import type {StageId} from '../app/stage-profile.ts';
import type {SearchStep} from '../app/world-contract.ts';
import {fogReach} from '../app/world-sight.ts';
import {listen,raisedPlace,visitor,type RaisedPlace} from './raised-place.ts';

const away=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z),cellOf=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4);
const toward=(from:Position,to:Position)=>Math.atan2(from.x-to.x,from.z-to.z);
/** Steps of 4 m from any of the given cells, along ways a mask or a visitor can walk. */
function stepsFrom(graph:ReadonlyMap<string,readonly string[]>,starts:Iterable<string>){
  const far=new Map([...starts].filter(k=>graph.has(k)).map(k=>[k,0])),queue=[...far.keys()];
  for(let i=0;i<queue.length;i++)for(const to of graph.get(queue[i])!)if(!far.has(to)){far.set(to,far.get(queue[i])!+1);queue.push(to);}
  return far;
}
/** One step as the rules take it; returns how well the visitor could be seen. */
function live(place:RaisedPlace,v:SearchStep,seconds=v.dt){let seen=0;for(let t=0;t<seconds-1e-9;t+=v.dt){seen=place.search.expose(v);place.search.look(v,false);place.search.burn(v);}return seen;}
/** Goes to a lantern, holds a light to it and waits for the flame. */
function light(place:RaisedPlace,v:SearchStep,site:RaisedPlace['search']['sites'][number]){
  Object.assign(v.position,site.position);v.yaw=toward(site.position,site.corner);
  const offered=place.search.lantern(v);if(offered?.id!==site.district.kana)return false;
  place.search.kindle();live(place,v,LANTERN.seconds+v.dt);return place.search.lanterns.states[place.search.sites.indexOf(site)]==='lit';
}
const inked=(ink:Ink)=>ink.level.reduce((n,l)=>n+(l?1:0),0);
/** Everything a finished night could leave behind for the next one. */
const traces=({search}:RaisedPlace)=>JSON.stringify([[...search.dead],search.lanterns.states,search.lanterns.readings,search.sites.map(s=>search.reading(s.position)),search.lanterns.lit,search.eyes,search.glow.count,search.breath,[0,1,2].map(f=>[search.map()!.marks(f as 0|1|2),inked(search.map()!.inks[f as 0|1|2]),[...search.map()!.inks[f as 0|1|2].glows]])]);

for(const stage of ['shrine','circus','parallel'] as StageId[])test('looking for things in the dark: '+stage,async t=>{
  const place=raisedPlace(stage,17),{search,enemies,layout,doors,cues}=place,told=listen(place.signals),{sites}=search,walls=place.obstacles;
  /** A new night in which the masks sleep out of earshot until a test wakes them. */
  const start={...place.pursuer.position},night=()=>{for(const e of enemies.actors)Object.assign(e,{dormant:true,position:{x:900,z:900}});search.reset('normal',[]);cues.drain();told.lamps.clear();return visitor(place,SPAWN);};
  const grown=walls.map(o=>({minX:o.minX-RADIUS,maxX:o.maxX+RADIUS,minZ:o.minZ-RADIUS,maxZ:o.maxZ+RADIUS})),fresh=(night(),traces(place));

  await t.test('twenty-five lanterns can be reached and lit, and bar nobody\'s way',()=>{
    const v=night(),reach=stepsFrom(enemies.graph,[cellOf(SPAWN)]);
    assert.equal(sites.length,25);assert.equal(new Set(sites.map(s=>s.district.kana)).size,25);
    for(const [i,s] of sites.entries()){
      const name=stage+' '+s.district.kana;
      assert.ok(reach.has(s.cell),name+' lies on the way');assert.equal(pointHits(grown,s.position.x,s.position.z,0),false,name+' leaves room to stand');
      for(const [key,p] of enemies.nodes)if(away(p,s.corner)<9)for(const to of enemies.graph.get(key)!)assert.equal(segmentHits(grown,p.x,p.z,enemies.nodes.get(to)!.x,enemies.nodes.get(to)!.z),false,name+' stands in the way at '+key);
      for(const list of [walls,place.enemyWalls])assert.ok(list.some(o=>s.corner.x>o.minX&&s.corner.x<o.maxX&&s.corner.z>o.minZ&&s.corner.z<o.maxZ),name+' has a body');
      assert.ok(light(place,v,s),name+' can be lit');assert.ok(told.flames.get(i)!>0);
      const said=cues.drain().filter(c=>c.kind==='lantern');assert.equal(said.length,1);assert.equal(said[0].kana,s.district.kana);
      assert.ok(search.map()!.marks(0).some(m=>m.kind==='lantern'&&m.kana===s.district.kana&&m.count===said[0].count));
      assert.equal(search.lantern(v),null,'a burning lantern asks for nothing');
    }
    assert.equal(search.lanterns.lit,25);
  });
  await t.test('a flame needs a quiet moment',()=>{
    const v=night(),s=sites[12];Object.assign(v.position,s.position);v.yaw=toward(s.position,s.corner);
    assert.deepEqual({...search.lantern(v)!},{id:s.district.kana,again:false,progress:0});search.kindle();live(place,v,.5);
    assert.ok(search.lantern(v)!.progress>.3);v.move=1;live(place,v);assert.equal(search.lantern(v)!.progress,0,'walking away');
    v.move=0;search.kindle();live(place,v,.5);v.struck=true;live(place,v);assert.equal(search.lantern(v),null,'a hunted hand reaches for doors');
    v.struck=false;live(place,v);v.yaw+=Math.PI;assert.equal(search.lantern(v),null,'behind one\'s back');assert.equal(search.lanterns.lit,0);
  });
  await t.test('masks answer flames within the budget, and only once time runs',()=>{
    const v=night(),near=[...enemies.nodes.values()].filter(p=>away(p,sites[12].position)>24&&away(p,sites[12].position)<60);
    const awake=enemies.actors.filter(e=>e.homeFloor<1&&e.kind!=='errorWeep').slice(0,5);assert.ok(awake.length>3);
    awake.forEach((e,i)=>{e.dormant=false;e.position={...near[Math.floor(i*near.length/awake.length)]};e.floor=0;e.investigate=null;e.searchTime=0;});
    const called=()=>awake.filter(e=>e.investigate).length;
    v.liveDt=0;assert.ok(light(place,v,sites[12]));assert.equal(called(),0);v.liveDt=v.dt;live(place,v);assert.equal(called(),1);
    for(const s of [...sites].sort((a,b)=>away(a.position,sites[12].position)-away(b.position,sites[12].position)).slice(1,4))assert.ok(light(place,v,s));
    // The nearest one may be walking already and only changes its mind.
    assert.ok(called()>=1&&called()<=2,'masks on their way: '+called());v.hearers=0;
    for(const e of awake){e.investigate=null;e.searchTime=0;}assert.ok(light(place,v,sites[0]));assert.equal(called(),0);
  });
  await t.test('a mask that lingers beside a flame puts it out, and nothing says so before it is seen',()=>{
    const v=night(),own=place.beads.find(b=>b.color==='blue'&&b.floor<1)!,i=sites.findIndex(s=>s.district.kana===search.place(own.position,0).kana),s=sites[i];
    assert.ok(light(place,v,s));const said=search.reading(s.position)!,line=()=>search.line(s.position,0,60),words=line();assert.ok(said.count>0);Object.assign(v.position,{x:900,z:900});cues.drain();
    const mask=enemies.actors.find(e=>e.homeFloor<1)!;mask.dormant=false;mask.floor=0;mask.position={...s.position};
    live(place,v,LANTERN.snuffSeconds-.2);assert.equal(search.lanterns.states[i],'lit');live(place,v,.4);
    assert.equal(search.lanterns.states[i],'snuffed');assert.equal(told.flames.get(i),0);assert.equal(search.reading(s.position),said);assert.equal(line(),words);assert.deepEqual(cues.drain(),[]);
    const mark=()=>search.map()!.marks(0).find(m=>m.kind==='lantern'&&m.kana===s.district.kana);
    assert.notEqual((mark() as {count:number|null}).count,null,'the sheet does not know yet');mask.dormant=true;
    own.collected=true;live(place,v);assert.equal(search.reading(s.position)!.count,said.count-1,'whoever takes a bead knows of one less');own.collected=false;live(place,v);
    Object.assign(v.position,s.position);v.yaw=toward(s.position,s.corner);live(place,v,.3);assert.equal((mark() as {count:number|null}).count,null,'now it was seen');
    assert.equal(search.reading(s.position),null);assert.notEqual(line(),words);
    assert.equal(search.lantern(v)!.again,true);assert.ok(light(place,v,s));assert.equal((cues.drain().find(c=>c.kind==='lantern') as {act:string}).act,'again');
  });
  await t.test('whoever stands beside a burning lamp is half seen, even where the lamp sits inside the footprint of its wall',()=>{
    const v=night();let asked=0;
    for(const [i,l] of place.house.lamps.entries()){
      if(l.floor>=1||search.dead.has(i))continue;
      const round=Array.from({length:12},(_,k)=>({x:l.position.x+Math.cos(k*Math.PI/6)*1.8,z:l.position.z+Math.sin(k*Math.PI/6)*1.8})).filter(p=>!pointHits(grown,p.x,p.z,0));if(!round.length)continue;
      asked++;assert.ok(round.some(p=>{Object.assign(v.position,p);return search.expose(v)>0;}),stage+' lamp '+i+' lights nobody');
    }
    assert.ok(asked>place.house.lamps.length*.3,'lamps asked: '+asked);
  });
  await t.test('the flame of the altar shows whoever stands before it, from every side',()=>{
    const v=night(),{altar}=place.goal,round=Array.from({length:24},(_,k)=>({x:altar.x+Math.cos(k*Math.PI/12)*2.2,z:altar.z+Math.sin(k*Math.PI/12)*2.2})).filter(p=>!pointHits(grown,p.x,p.z,0));assert.ok(round.length>8);
    for(const p of round){Object.assign(v.position,p);assert.equal(search.expose(v),LAMP_LIT.share);}
    v.elevation=4.8;assert.equal(search.expose(v),0,'not through the ceiling');
  });
  await t.test('eyes stand still with the time',()=>{
    const v=night();Object.assign(v.position,{x:900,z:900});v.liveDt=0;live(place,v,3);assert.equal(search.eyes,0);
    v.liveDt=v.dt;live(place,v,3);assert.equal(search.eyes,1);v.liveDt=0;v.torch=true;live(place,v,1);assert.equal(search.eyes,1);v.liveDt=v.dt;live(place,v,1);assert.equal(search.eyes,0);
  });
  await t.test('eyes used to the dark find a blue room through its paper',()=>{
    const v=night(),rooms=layout.rooms.length;let read=0;
    for(const d of search.glow.doors)for(const side of [-1,1]){
      if(read===3)break;
      const room=d.sides![side<0?1:0],bead=place.beads.find(b=>b.color==='blue'&&b.floor===0&&room>=0&&room<rooms&&holds(layout.rooms[room],b.position));
      const p={x:d.x+(d.alongX?0:side*3),z:d.z+(d.alongX?side*3:0)};
      if(!bead||d.floor||pointHits(grown,p.x,p.z,0)||segmentHits(walls,p.x,p.z,d.x+(d.alongX?0:side*.35),d.z+(d.alongX?side*.35:0)))continue;
      search.reset('normal',[]);Object.assign(v.position,p);v.yaw=toward(p,d);v.torch=true;live(place,v,3);
      const ink=()=>search.map()!.inks[0];assert.equal(search.eyes,0);assert.equal(search.glow.count,0);assert.equal(ink().glows.size,0,'the torch drowns it');
      v.torch=false;if(live(place,v,3))continue;// A lamp beside the door keeps the eyes awake.
      const gap=()=>Array.from({length:search.glow.count},(_,k)=>[...search.glow.data.slice(k*3,k*3+3)]).find(g=>g[0]===d.index);
      assert.ok(gap(),'the gap glows');assert.equal(gap()![1],0);assert.ok(gap()![2]>.9);assert.equal(ink().glows.get(room),'blue');
      bead.collected=true;live(place,v,1);assert.equal(gap(),undefined,'taken: dark again');assert.equal(ink().glows.has(room),false);bead.collected=false;read++;break;
    }
    assert.ok(read>=2,'rooms read: '+read);
  });
  await t.test('the ink grows with every way and shows nothing that was not in view',()=>{
    const v=night(),ink=search.map()!.inks[0],plain=[...layout.obstacles,...stairRails],far=stepsFrom(enemies.graph,[cellOf(SPAWN)]);let last=0;
    for(const d of doors.states)d.progress=0;
    // The longest way out from the start, walked backwards from its end.
    const way=[[...far].reduce((a,b)=>b[1]>a[1]?b:a)[0]];while(far.get(way[0])!>0)way.unshift(enemies.graph.get(way[0])!.find(k=>far.get(k)===far.get(way[0])!-1)!);
    for(const [n,key] of way.entries()){
      const at=enemies.nodes.get(key)!,x=at.x/4,z=at.z/4,own=ink.plan.room[cellIndex(x,z)];v.torch=n%2===0;Object.assign(v.position,at);ink.takeDirty();live(place,v);
      for(const i of ink.takeDirty()){
        const cx=i%SPAN-HALF,cz=(i/SPAN|0)-HALF;if(own&&ink.plan.room[i]===own)continue;
        assert.ok((cx===x||cz===z)&&Math.abs(cx-x)+Math.abs(cz-z)<=(v.torch?6:3),stage+' '+key+' shows '+cx+','+cz);
        assert.equal(segmentHits(plain,at.x,at.z,cx*4,cz*4),false,stage+' '+key+' looks through a wall');
        assert.ok(!layout.doors.some(d=>between(at,{x:cx*4,z:cz*4},d)),stage+' '+key+' looks through paper');
      }
      const now=inked(ink);assert.ok(now>=last);last=now;assert.equal(search.map()!.player().x,at.x);
    }
    assert.ok(way.length>30&&last>way.length*1.5,'cells with ink: '+last);assert.equal(inked(search.map()!.inks[1])+inked(search.map()!.inks[2]),0);
    // A door that swings open shows what lies behind without a further step.
    const door=layout.doors.findIndex(d=>{const a={x:d.x+(d.alongX?0:-2),z:d.z+(d.alongX?-2:0)},b=cellOf({x:d.x+(d.alongX?0:2),z:d.z+(d.alongX?2:0)}).split(',').map(Number);return enemies.nodes.has(cellOf(a))&&!ink.plan.room[cellIndex(a.x/4,a.z/4)]&&!ink.level[cellIndex(b[0],b[1])];}),d=layout.doors[door];
    Object.assign(v.position,{x:d.x+(d.alongX?0:-2),z:d.z+(d.alongX?-2:0)});live(place,v);const behind=cellIndex((d.x+(d.alongX?0:2))/4,(d.z+(d.alongX?2:0))/4);
    assert.equal(ink.level[behind],0);const leaf=doors.states.find(s=>s.spec===d||s.spec.id===d.id)!;leaf.progress=1;live(place,v);assert.equal(ink.level[behind],1);leaf.progress=0;
  });
  await t.test('after every toll a burning lamp is still within reach of everybody',()=>{
    const v=night(),{lamps}=place.house,served=(ids:Iterable<number>)=>stepsFrom(enemies.graph,[...ids].filter(i=>lamps[i].floor<1).flatMap(i=>{const p=lamps[i].position,own=cellOf(p);if(enemies.nodes.has(own))return [own];return [...enemies.nodes].filter(([,n])=>Math.max(Math.abs(Math.round(p.x/4)-n.x/4),Math.abs(Math.round(p.z/4)-n.z/4))<=1).sort((a,b)=>away(a[1],p)-away(b[1],p)).slice(0,1).map(([k])=>k);}));
    const all=served(lamps.keys()),share=()=>search.dead.size/lamps.length;assert.ok(Math.abs(share()-LAMP_FATE[stage].dead)<.002);
    let low=1;for(let n=0;n<8;n++){search.tolled(SPAWN);for(const s of sites){Object.assign(v.position,s.position);live(place,v,.5);low=Math.min(low,search.breath);}}
    assert.ok(Math.abs(share()-LAMP_FATE[stage].cap)<.002,'share out: '+share());assert.ok(low<.7&&low>=.3&&search.breath<=1.05);
    const left=served([...lamps.keys()].filter(i=>!search.dead.has(i)));
    for(const [key,steps] of all)if(steps<=KEEP_STEPS)assert.ok((left.get(key)??Infinity)<=KEEP_STEPS,stage+' leaves nobody at '+key+' in the dark');
    for(const i of search.dead)if(told.lamps.has(i))assert.equal(told.lamps.get(i),0);assert.ok(told.lamps.size>=Math.round(lamps.length*(LAMP_FATE[stage].cap-LAMP_FATE[stage].dead))-1);
    for(const p of [SPAWN,place.goal.altar,...sites.map(s=>s.position)])for(const i of search.dead)assert.ok(away(lamps[i].position,p)>=10);
    assert.ok(cues.drain().filter(c=>c.kind==='lamp').length>=1,'some of them gutter in view');
  });
  await t.test('no lamp vanishes quietly while somebody can see it, however far off',()=>{
    const v=night(),{lamps}=place.house,reach=fogReach(stage,stageLook(stage).density,'light'),dies=place.signals.lamp!;let far=0;
    place.signals.lamp=(id,share,seconds)=>{
      dies(id,share,seconds);const l=lamps[id].position,d=away(l,v.position);if(seconds>1||lamps[id].floor>=1||d>=reach)return;
      const eye={x:v.position.x,y:1.5,z:v.position.z},k=1-.4/Math.hypot(d,l.y-1.5);assert.ok(lightBlocked(eye,{x:eye.x+(l.x-eye.x)*k,y:1.5+(l.y-1.5)*k,z:eye.z+(l.z-eye.z)*k},walls),stage+' lamp '+id+' goes out in view, '+Math.round(d)+' m off');
      if(d>reach/2)far++;
    };
    try{for(let n=0;n<4;n++){search.tolled(SPAWN);for(const s of sites){Object.assign(v.position,s.position);live(place,v,.35);}}}finally{place.signals.lamp=dies;}
    assert.ok(far>0);
  });
  await t.test('a capture ends the way home, a new night forgets everything',()=>{
    const v=night();for(const s of sites.slice(5,10))assert.ok(light(place,v,s));
    const note=place.notes[0],clue=search.noted(note);assert.ok(clue);assert.equal(search.clue(note.id),clue);assert.ok(search.map()!.marks(0).some(m=>m.kind==='clue'&&m.kana===clue.kana));
    const spoken=JSON.stringify(search.lanterns.readings);cues.drain();
    search.tolled(sites[3].position);assert.ok(search.map()!.marks(0).some(m=>m.kind==='toll'));search.finale(v.position);assert.ok(!search.map()!.marks(0).some(m=>m.kind==='toll'));
    assert.deepEqual(cues.drain(),[{kind:'homeward',count:5}]);v.finale=true;live(place,v,2);assert.equal(search.lanterns.states.filter(s=>s==='homeward').length,5);
    // Following the flames leads to the altar.
    const {layout}=place,altar=place.goal.altar,least=stepsFrom(enemies.graph,[cellOf(altar)]),way=homeTree(enemies.graph,cellOf(altar),FINALE.turn,homePrice(layout.rooms,layout.structures.placed));
    for(const s of sites.slice(5,10)){
      assert.equal(search.reading(s.position)!.lean,homeLean(way,s.cell),stage+' '+s.district.kana+' leans home');
      let at=s.cell,cells=0;for(let next=way.get(at);next;next=way.get(at)){assert.ok(enemies.graph.get(at)!.includes(next));at=next;cells++;}
      const end=enemies.nodes.get(at)!;assert.ok(Math.hypot(end.x-altar.x,end.z-altar.z)<8&&cells<=least.get(s.cell)!*1.5+12,stage+' '+s.district.kana+': '+cells+' cells for '+least.get(s.cell));
    }
    const sheet=inked(search.map()!.inks[0]);search.captured();v.finale=false;assert.equal(JSON.stringify(search.lanterns.readings),spoken);assert.equal(search.lanterns.states.filter(s=>s==='lit').length,5);assert.equal(search.eyes,0);assert.equal(inked(search.map()!.inks[0]),sheet,'what was seen stays known');
    for(const [i,m] of sites.entries())if(i>=5&&i<10){const mark=search.map()!.marks(0).find(x=>x.kind==='lantern'&&x.kana===m.district.kana) as {count:number};assert.equal(mark.count,search.lanterns.readings[i]!.count);}
    search.took(place.beads[0]);live(place,v,3);told.lamps.clear();night();assert.equal(traces(place),fresh);assert.equal(search.clue(note.id),null);
    assert.ok([...told.flames.values()].every(p=>p===0));
    search.reset('normal',['newmoon']);assert.ok(search.dead.size>Math.round(place.house.lamps.length*(LAMP_FATE[stage].dead+.07)));
    // The new moon takes its share at once, not on top of all that the bells take.
    for(let n=0;n<6;n++){search.tolled(SPAWN);for(const s of sites){Object.assign(v.position,s.position);live(place,v,.5);}}
    assert.ok(search.dead.size/place.house.lamps.length<LAMP_FATE[stage].cap+.002,'out under a new moon: '+search.dead.size);
    search.reset('gallery',[]);assert.equal(search.dead.size,0);assert.ok(search.lanterns.states.every(s=>s==='lit'));const whole=search.map()!.inks[0];assert.equal(inked(whole),whole.plan.cell.reduce((n,c)=>n+(c?1:0),0));
    search.reset('nightmare',[]);live(place,v);assert.equal(search.map()!.legible,false);v.torch=true;live(place,v);assert.equal(search.map()!.legible,true);
  });
  await t.test('slow and fast pictures give the same night, and broken clocks no worse one',()=>{
    const s=sites[12],times=[20,60,144].map(rate=>{
      const v=night();v.dt=v.liveDt=1/rate;Object.assign(v.position,s.position);v.yaw=toward(s.position,s.corner);assert.ok(search.lantern(v));search.kindle();
      let lit=0;while(search.lanterns.states[12]!=='lit'&&lit<3){live(place,v);lit+=v.dt;}
      Object.assign(v.position,{x:900,z:900});let used=0;while(search.eyes<1&&used<3){live(place,v);used+=v.dt;}
      search.tolled(null);search.tolled(SPAWN);for(let k=0;k<rate;k++)live(place,v);return [lit,used,search.breath,search.dead.size];
    });
    for(const [lit,used,breath] of times){assert.ok(Math.abs(lit-LANTERN.seconds)<=.051,'lit after '+lit);assert.ok(Math.abs(used-1.5)<=.06,'eyes after '+used);assert.ok(Math.abs(breath-times[1][2])<.05,'breath '+breath);}
    assert.ok(Math.max(...times.map(r=>r[3]))-Math.min(...times.map(r=>r[3]))<=2,'lamps out: '+times.map(r=>r[3]));
    const v=night();
    for(const dt of [NaN,-1,0,1e9,Infinity])for(const at of [NaN,-1e6,s.position.x]){
      v.dt=v.liveDt=dt;v.position.x=at;v.yaw=at;search.tolled(SPAWN);search.lantern(v);search.kindle();search.expose(v);search.look(v,false);search.burn(v);
      assert.ok(search.eyes>=0&&search.eyes<=1&&search.breath>=.3&&search.breath<=1.05,'dt '+dt+' at '+at);assert.equal(typeof search.line(v.position,0,60),'string');
    }
  });
  await t.test('the strongest walker keeps the gold',()=>{
    const gold=place.beads.find(b=>b.color==='gold')!,{home}=place.pursuer,field=stepsFrom(enemies.graph,[cellOf(gold.position)]);
    assert.ok(away(home,SPAWN)>=GUARD_POST.spawn);assert.ok(field.get(cellOf(home))!*4>=GUARD_POST.min&&field.get(cellOf(home))!*4<=GUARD_POST.max);assert.deepEqual(start,home);
  });
  if(stage==='shrine')await t.test('the same seed raises the same night',()=>{
    const again=raisedPlace(stage,17);again.search.reset('normal',[]);search.reset('normal',[]);
    assert.deepEqual(again.search.sites,search.sites);assert.deepEqual(again.beads.map(b=>b.home),place.beads.map(b=>b.home));assert.equal(traces(again),fresh);
    for(const p of [place,again]){p.search.tolled(SPAWN);live(p,visitor(p,SPAWN),10);}assert.equal(traces(again),traces(place));
  });
});
function holds(r:{x1:number;x2:number;z1:number;z2:number},p:Position){return p.x>=r.x1*4-2&&p.x<=r.x2*4+2&&p.z>=r.z1*4-2&&p.z<=r.z2*4+2;}
/** Whether a door lies between two points on one axis. */
function between(a:Position,b:Position,d:{x:number;z:number;alongX:boolean}){return d.alongX?a.x===b.x&&Math.abs(d.x-a.x)<2&&(d.z-a.z)*(d.z-b.z)<0:a.z===b.z&&Math.abs(d.z-a.z)<2&&(d.x-a.x)*(d.x-b.x)<0;}

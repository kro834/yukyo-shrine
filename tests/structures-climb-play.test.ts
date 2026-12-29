import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGroundRender} from '../app/ground-render.ts';
import {RADIUS,SPRINT_SPEED,WALK_SPEED,type Position} from '../app/movement.ts';
import {pointHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {DIR} from '../app/structures/plan.ts';
import type {Placed} from '../app/structures/types.ts';
import type {WorldCue} from '../app/world-cues.ts';
import {raisedRun} from './raised-run.ts';

// Bell tower, double spiral, stage, great roof, drum bridge and hoist in the running game: a visitor goes through them by the
// real rules, with the eyes of the real picture, and is hunted, caught and left without time on them.
const EYE=1.68,CLIMB=['shoro','sazae','butai','yane','taiko'],apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Metres of height a second that eyes may go on a stair: what the pace allows, and the bend at its foot. */
const FASTEST=4.4;

function night(stage:StageId,seed:number){
  const {w,camera,place,enemies}=raisedRun(stage,seed),{layout}=place,plan=layout.structures;
  const ground=createGroundRender(new THREE.Scene(),camera,new THREE.SpotLight(),layout,layout.grid);
  /** Height of the eyes over the world, as the next picture would have it. */
  const eyes=()=>{const p=camera.position;return p.y+ground.eye(p.x,p.z,w.soundState().elevation);};
  const where=(p:Placed)=>`${stage} ${seed} ${p.kind} at ${JSON.stringify(p.local(camera.position.x,camera.position.z))}`;
  const stand=(p:Position)=>{camera.position.set(p.x,EYE,p.z);camera.rotation.set(0,0,0);};
  const steps=(n:number,dt=.05)=>{const cues:WorldCue[]=[];for(let i=0;i<n;i++){w.step(dt);w.takeTurn!();cues.push(...w.drainCues());}return cues;};
  const free=(p:Placed)=>assert.ok(!pointHits(w.obstacles,camera.position.x,camera.position.z,RADIUS-.03),where(p)+': inside a wall');
  /** One step of the legs towards a point, in world directions. */
  const tread=(to:Position,run:boolean,dt:number)=>{
    const p=camera.position,dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)||1,v=run?SPRINT_SPEED:WALK_SPEED;camera.rotation.y=0;
    const at=w.travel({x:dx/d*v,z:dz/d*v},0,run,dt);p.set(at.x,at.y,at.z);w.step(dt);w.takeTurn!();
  };
  /** Middles of the cells from one mouth to the other, both lanes included. */
  const way=(p:Placed,a:number,b:number|string)=>{
    const own=new Set(p.cells.filter(c=>c.floor).map(c=>c.x+','+c.z)),from=p.mouths[a].lane.join(),to=typeof b==='string'?b:p.mouths[b].lane.join();for(const m of p.mouths)for(const c of [m.lane,...m.stub])own.add(c.join());
    const before=new Map([[from,'']]);for(const [k] of before){const [x,z]=k.split(',').map(Number);for(const [dx,dz] of DIR){const n=(x+dx)+','+(z+dz);if(own.has(n)&&!before.has(n)&&layout.joined(x,z,x+dx,z+dz))before.set(n,k);}}
    const out:Position[]=[];if(!before.has(to))return out;for(let k=to;k;k=before.get(k)!){const [x,z]=k.split(',').map(Number);out.unshift({x:x*4,z:z*4});}return out;
  };
  const begin=(mode:'gallery'|'normal')=>{w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});w.setMode(mode);};
  const find=(kind:string)=>plan.placed.find(p=>p.kind===kind);
  return {w,camera,place,enemies,plan,layout,eyes,where,stand,steps,free,tread,way,begin,find};
}
type Night=ReturnType<typeof night>;
const made=new Map<string,Night>(),opened=(stage:StageId,seed:number)=>{const k=stage+seed,n=made.get(k)??night(stage,seed);made.set(k,n);return n;};
const PLACES=[['shrine',1],['circus',7],['outer',5],['mountain',5]] as const;

for(const [stage,seed] of PLACES)test(`${stage} ${seed}: over every stair in both directions, at every clock, and the eyes never jump`,t=>{
  const n=opened(stage,seed),{w,camera}=n;n.begin('gallery');const told:string[]=[];
  for(const p of n.plan.placed)if(CLIMB.includes(p.kind)||p.plan.drop){
    let most=0,turn=0;const {drop}=p.plan,brim=drop?p.point(drop.edge[0]-DIR[drop.edge[2]][0]*2,drop.edge[1]-DIR[drop.edge[2]][1]*2):null;
    for(const [back,fps] of [[false,20],[true,20],[false,60],[true,144]] as const){
      // Off the stage only a leap leads to the other mouth, and the bell hangs beside the way: there one goes up to the gap and back.
      const run=fps!==20||!!(turn++&1),dt=1/fps,way=brim?n.way(p,0,Math.round(brim.x/4)+','+Math.round(brim.z/4)):n.way(p,+back,+!back);if(brim&&back)way.reverse();assert.ok(way.length>2,`${n.where(p)}: no way through`);n.stand(way[0]);n.steps(1);
      let last=n.eyes(),i=1,time=0;
      while(i<way.length){
        if(apart(camera.position,way[i])<.45){i++;continue;}
        n.tread(way[i],run,dt);time+=dt;assert.ok(time<60,`${n.where(p)}: does not get on`);n.free(p);
        const y=n.eyes(),speed=Math.abs(y-last)/dt;last=y;most=Math.max(most,speed);assert.ok(speed<FASTEST,`${n.where(p)}: ${speed.toFixed(1)} m/s at ${fps} pictures a second`);
      }
    }
    told.push(`${p.kind} ${most.toFixed(2)} m/s`);
  }
  assert.ok(told.length);assert.equal(w.riding,false);t.diagnostic(told.join(' · '));
});

/** To the gap in the rail, and the hand on it. */
function brink(n:Night,p:Placed){const [x,z,d]=p.plan.drop!.edge;n.stand(p.point(x-DIR[d][0]*1.2,z-DIR[d][1]*1.2));n.steps(1);const f=n.w.focus();return f?.kind==='mechanism'?f.detail:'';}
/** Down through the air, picture by picture. Returns the height fallen. */
function fall(n:Night,p:Placed,dt=1/60){
  const high=n.eyes();let last=high,low=high,seconds=0;
  do{n.w.step(dt);n.w.takeTurn!();seconds+=dt;const y=n.eyes();assert.ok(Math.abs(y-last)<14*dt+.02,`${n.where(p)}: ${(y-last).toFixed(2)} m in one picture of the leap`);last=y;low=Math.min(low,y);assert.ok(seconds<6,'a leap without an end');}while(n.w.riding);
  n.free(p);return high-low;
}
test('off the stage: in the gallery, with time standing still, and out of a hand that is already reaching',()=>{
  for(const [stage,seed] of [['shrine',1],['circus',7],['mountain',5]] as const){
    const n=opened(stage,seed),p=n.plan.placed.find(p=>p.plan.drop?.carries)!,{w,enemies}=n,prompt=p.plan.drop!.prompt;
    n.begin('gallery');assert.equal(brink(n,p),prompt);assert.equal(w.press(),'mechanism');assert.ok(fall(n,p)>1.5,n.where(p)+': down');
    // The knees are the visitor's own: they give way and straighten although no time passes.
    n.begin('normal');n.enemies.actors.forEach(e=>{e.position={...e.home};});assert.equal(brink(n,p),prompt);assert.equal(w.press(),'mechanism');fall(n,p);assert.ok(w.stopTime());
    const still=n.eyes();n.steps(40);assert.ok(w.timeStopped,'time still stands');assert.ok(n.eyes()>=still-.01);const upright=n.eyes();n.steps(4);assert.ok(Math.abs(n.eyes()-upright)<1e-6,n.where(p)+': the stagger ends');
    const from={x:n.camera.position.x,z:n.camera.position.z};n.tread({x:from.x+3,z:from.z},false,.05);
    // In the air nobody takes hold; on the ground everybody does again.
    n.begin('normal');const update=enemies.update;assert.equal(brink(n,p),prompt);assert.equal(w.press(),'mechanism');w.step(.05);assert.ok(w.riding);
    try{enemies.update=()=>true;for(let i=0;i<200&&w.riding;i++){const caught=w.step(.01);if(w.riding)assert.equal(caught,false,'caught in the air');}assert.equal(w.step(.01),true);}finally{enemies.update=update;}
    n.steps(20);assert.equal(w.riding,false);
  }
});
test('the mask on the heels leaps after the visitor and stands on its feet afterwards',()=>{
  const n=opened('shrine',1),p=n.plan.placed.find(p=>p.plan.drop?.carries)!,{w,enemies}=n;n.begin('normal');assert.ok(brink(n,p));
  const e=enemies.actors.find(e=>!e.dormant&&e.homeFloor===0)!,[x,z,d]=p.plan.drop!.edge,at=p.point(x-DIR[d][0]*2.2,z-DIR[d][1]*2.2),update=enemies.update;
  e.position={...at};e.floor=e.destinationFloor=0;e.brain.mode='chase';assert.equal(w.press(),'mechanism');let flew=false;
  try{enemies.update=function(this:typeof enemies,...a:Parameters<typeof update>){e.brain.mode='chase';update.apply(this,a);e.brain.mode='chase';return false;};
    for(let i=0;i<20*8;i++){w.step(.05);w.takeTurn!();flew||=enemies.flights.has(e.id);}
  }finally{enemies.update=update;}
  assert.ok(flew,'it leaps');assert.ok(!enemies.flights.has(e.id));assert.ok(!pointHits(n.place.obstacles,e.position.x,e.position.z,.2),'and lands free: '+JSON.stringify(p.local(e.position.x,e.position.z)));
});
test('the bell tolls once a night for whoever strikes it, sounds in the gallery too, and is tied up for the finale',()=>{
  // A house of its own: what the gallery lays on the altar stays there, and the next night in it is the last one.
  const n=night('shrine',5),p=n.find('shoro')!,{w}=n,spots=p.cells.filter(c=>c.floor);
  const strike=()=>{for(const c of spots)for(const [dx,dz] of [[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2]]){n.stand({x:c.x*4+dx,z:c.z*4+dz});if(pointHits(w.obstacles,n.camera.position.x,n.camera.position.z,RADIUS))continue;n.steps(1);const f=w.focus();if(f?.kind==='mechanism'&&f.detail.includes('撞'))return true;}return false;};
  for(let round=0;round<2;round++){n.begin('normal');n.steps(1);assert.ok(strike(),`night ${round}: nothing to strike`);assert.equal(w.press(),'mechanism');const cues=n.steps(60);assert.ok(cues.some(c=>c.kind==='bell'),`night ${round}: no bell: `+cues.map(c=>c.kind));assert.ok(!strike(),'a second blow');}
  n.begin('gallery');assert.ok(strike(),'gallery');assert.equal(w.press(),'mechanism');n.steps(20);assert.equal(w.riding,false);
  n.begin('normal');n.steps(2);assert.ok(n.enemies.finalKind);assert.ok(!strike(),'tied up in the finale');
});
test('the hoist takes the visitor up to the gallery and never into a wall',()=>{
  for(const [stage,seed] of [['outer',5],['circus',7]] as const){
    const n=opened(stage,seed),p=n.find('hoist')!,{w}=n;n.begin('gallery');assert.ok(p,stage);
    n.stand(p.point(0,0));n.steps(1);const f=w.focus();assert.equal(f?.kind,'mechanism',n.where(p));assert.equal(w.press(),'mechanism');
    let last=n.eyes(),seconds=0;do{w.step(1/60);w.takeTurn!();seconds+=1/60;const y=n.eyes();assert.ok(Math.abs(y-last)<.25,`${n.where(p)}: ${y-last}`);last=y;assert.ok(seconds<20);}while(w.riding||seconds<.5);
    assert.ok(w.soundState().elevation>4,n.where(p)+': up');n.free(p);
    const from={x:n.camera.position.x,z:n.camera.position.z};let far=0;for(const [dx,dz] of DIR){n.camera.position.x=from.x;n.camera.position.z=from.z;for(let i=0;i<60;i++)n.tread({x:from.x+dx*9,z:from.z+dz*9},false,.05);far=Math.max(far,apart(n.camera.position,from));}
    assert.ok(far>3,n.where(p)+': no way off the plate');
  }
});

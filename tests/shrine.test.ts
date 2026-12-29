import test from 'node:test';
import assert from 'node:assert/strict';
import {createLayout,SPAWN} from '../app/shrine-layout.ts';
import {movePlayer,BOUNDS,RADIUS,stick} from '../app/movement.ts';
import {GamepadSession,defaultMapping,mappedInput,type Pad} from '../app/gamepad-input.ts';
import {sanitizePreferences,DEFAULTS} from '../app/preferences.ts';
import {touchLayout} from '../app/touch-layout.ts';
import {TouchRouter} from '../app/touch-router.ts';
import {handsRig} from './hands-rig.ts';
import {padPresses} from './pad-presses.ts';
const pad=(axes=[0,0,0,0],pressed:number[]=[],index=0):Pad=>({id:'DualSense',index,mapping:'standard',connected:true,axes,buttons:Array.from({length:18},(_,i)=>({pressed:pressed.includes(i)}))});
test('all rooms and corridors form one connected walkable complex',()=>{
 const l=createLayout(),start=Math.round(SPAWN.x/4)+','+Math.round(SPAWN.z/4);
 const seen=new Set([start]),queue=[start];
 for(let i=0;i<queue.length;i++){const c=l.grid.get(queue[i])!;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(c.x+dx)+','+(c.z+dz);if(l.grid.has(k)&&!seen.has(k)){seen.add(k);queue.push(k);}}}
 assert.equal(seen.size,l.cells.length);assert.ok(l.cells.length>900);
 for(const key of ['0,-10','8,2','-8,-7','-9,-22','11,-18','0,-23'])assert.ok(seen.has(key),key);
});
test('closed envelope matches every exposed tile edge',()=>{
 const l=createLayout();let boundary=0;
 for(const c of l.cells)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!l.grid.has((c.x+dx)+','+(c.z+dz)))boundary++;
 assert.equal(l.walls.filter(w=>!w.twoSided).length,boundary);assert.equal(l.obstacles.length,l.walls.length+l.narrows.length*2);assert.ok(l.narrows.length>10);
 for(const c of l.cells){assert.ok(c.x*4-2>BOUNDS.minX&&c.x*4+2<BOUNDS.maxX);assert.ok(c.z*4-2>BOUNDS.minZ&&c.z*4+2<BOUNDS.maxZ);}
});
test('sprint cannot cross any outer wall at its center',()=>{
 const l=createLayout();
 for(const w of l.walls){
   let p={x:w.x+w.insideX*.85,z:w.z+w.insideZ*.85};
   for(let i=0;i<60;i++)p=movePlayer(p,-w.insideX,-w.insideZ,0,true,.05,l.obstacles);
   const innerDistance=(p.x-w.x)*w.insideX+(p.z-w.z)*w.insideZ;
   assert.ok(innerDistance>=RADIUS+.17,'escaped wall '+JSON.stringify(w));
 }
});
test('diagonal sprint never tunnels through corners during a long traversal',()=>{
 const l=createLayout();let p={...SPAWN};let seed=72;
 for(let i=0;i<20000;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const a=seed/4294967296*Math.PI*2;
   p=movePlayer(p,Math.cos(a),Math.sin(a),i*.005,true,.05,l.obstacles);
   assert.ok(l.grid.has(Math.floor((p.x+2)/4)+','+Math.floor((p.z+2)/4)));
 }
});
test('normal sprint speed, analog movement and yaw orientation',()=>{
 const walk=movePlayer({x:0,z:0},0,-1,0,false,.05,[]);
 const sprint=movePlayer({x:0,z:0},0,-1,0,true,.05,[]);
 const analog=movePlayer({x:0,z:0},0,-.5,0,false,.05,[]);
 assert.ok(Math.abs(sprint.z)>Math.abs(walk.z)*2);assert.equal(analog.z,walk.z/2);
 const turned=movePlayer({x:0,z:0},0,-1,Math.PI/2,false,.05,[]);assert.ok(turned.x<0);assert.ok(Math.abs(turned.z)<1e-12);
});
test('DualSense uses independent left/right sticks, L1 sprint and drift filtering',()=>{
 const held=pad([.6,-.8,.5,-.3],[4]),p=mappedInput(held,defaultMapping(held));assert.ok(p.move.x>0&&p.move.z<0&&p.look.x>0&&p.look.z<0);assert.equal(p.sprint,true);
 assert.deepEqual(stick(.02,-.04),{x:0,z:0});
});
test('R1 switches exactly once per press, not each frame while held',()=>{
 const pressed=padPresses(),none=[0,0,0,0];assert.deepEqual(pressed(pad()),[]);assert.deepEqual(pressed(pad(none,[5])),['light']);
 for(let i=0;i<600;i++)assert.deepEqual(pressed(pad(none,[5])),[]);
 assert.deepEqual(pressed(pad()),[]);assert.deepEqual(pressed(pad(none,[5])),['light']);
});
test('R1 is independent of L1 sprint and Options menu',()=>{
 const pressed=padPresses();assert.deepEqual(pressed(pad([0,-1,0,0],[4,5])),['sprint','light']);pressed(pad());assert.deepEqual(pressed(pad([0,0,0,0],[9])),['menu']);
});
const glass=touchLayout(390,844,{top:47,right:0,bottom:34,left:0}),fingers=()=>new TouchRouter(glass,{enabled:{use:true,burst:true,light:true},petals:{},instantKit:false});
test('three fingers can move, look and press without stealing each other',()=>{
 const t=fingers(),key=glass.slots.light;t.down(11,84,682,0);t.down(22,300,300,0);t.down(33,key.x,key.y,0);
 t.move(11,104,642,.05);t.move(22,330,280,.05);t.step(.09,.09,false);const look=t.look(1);
 assert.ok(t.stick.x>0&&t.stick.z<0);assert.ok(look.x>0&&look.y<0);assert.ok(t.take().some(e=>e.type==='press'&&e.slot==='light'));
 t.up(22,.2);t.up(33,.2);assert.ok(t.stick.z<0);t.up(11,.3);assert.equal(t.stick.z,0);assert.equal(t.touching,false);
});
test('a cancelled touch leaves neither movement nor a held key behind',()=>{
 const t=fingers();t.down(1,84,682,0);t.move(1,84,482,.05);t.step(.2,.1,false);assert.ok(Math.hypot(t.stick.x,t.stick.z)<=1.00001&&t.stick.z<0);t.clear();assert.deepEqual([t.stick.x,t.stick.z,t.stick.run,t.touching],[0,0,false,false]);
});
test('mouse events a system makes up while a stick is held neither turn the view nor bring the glass keys back',()=>{
 const r=handsRig(),pushed=[pad([0,-1,0,0])];r.frame(pushed);r.frame(pushed);for(let i=0;i<540;i++){r.fire('mousemove',{movementX:8,movementY:0,buttons:0});r.frame(pushed);assert.equal(r.hands.devices.current,'pad');}
 assert.equal(r.at.yaw,0);assert.ok(r.at.z<0);r.hands.dispose();
});
test('a second pad that is used takes over; without any the hands are empty',()=>{
 const s=new GamepadSession();s.poll([pad()]);assert.equal(s.poll([pad(),pad([1,0,0,0],[],2)]).pad?.index,2);assert.equal(s.poll([]).pad,null);
});
test('stored preference corruption is bounded without losing safe defaults',()=>{
 assert.deepEqual(sanitizePreferences(null),DEFAULTS);
 const p=sanitizePreferences({fov:900,brightness:-50,quality:'invalid',stickSensitivity:NaN,touchSensitivity:.1,invertY:'yes'});
 assert.equal(p.fov,95);assert.equal(p.brightness,.7);assert.equal(p.quality,'high');assert.equal(p.stickSensitivity,1);assert.equal(p.touchSensitivity,.25);assert.equal(p.invertY,false);
});

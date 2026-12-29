import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils} from 'three';
import {LampField,LAMP_SOFTNESS,type LightPool} from '../app/lamp-field.ts';
import {Sightlines} from '../app/sightlines.ts';

const pool:LightPool={x:4,y:3,z:0,floor:0,color:[1,.25,.0625],power:2,radius:1.8};
const cell=(x:number,z=0)=>({x,z});
const half=(f:LampField,p:number)=>DataUtils.fromHalfFloat(f.light[p]);
/** The high-resolution texel centred on (x + .25, .25). */
const pixel=(f:LampField,x:number,layer=0)=>4*((layer*f.height-2*f.minZ)*f.width+2*(x-f.minX));

void test('overlapping pools taper to zero across cell borders in both resolutions, without lighting the game',()=>{
 for(const texels of [4,8])for(const radius of [3.4,18]){
  const sight=new Sightlines([{cells:[cell(-3,-3),cell(3,3)],walls:[],enclosed:false}]);
  const f=new LampField(sight,[],[],texels,0,undefined,undefined,undefined,true);
  for(const _ of f.raise());
  const tint=f.tint.slice(),notes=f.notes.slice(),p={...pool,x:2,z:-2,radius};
  for(const _ of f.addPools([p,p,{...p,radius:-3},{...p,power:0}]));
  for(let j=0;j<f.height;j++)for(let i=0;i<f.width;i++){
   const x=f.minX+(i+.5)*4/texels,z=f.minZ+(j+.5)*4/texels,k=(j*f.width+i)*4;
   const r=Math.hypot(x-p.x,z-p.z)/Math.min(radius,10),strength=half(f,k+3);
   if(r>=1)assert.equal(strength,0);
   else assert.ok(Math.abs(strength-2*p.power*(1-r**4)**2)<.004);
   if(r<.3)assert.deepEqual(f.tint.subarray(k,k+3),Uint8Array.of(255,128,64));
   assert.equal(f.tint[k+3],tint[k+3]);assert.equal(f.levelAt(x,z,0),0);
  }
  assert.deepEqual(f.notes,notes);assert.equal(f.dirty.length,0);assert.equal(f.dirtyNotes.length,0);
  f.setPower(0,8);assert.equal(f.follow([],pool,.1),false);assert.equal(f.powerOf(0),0);
 }
});

void test('the four high windows reach the diagonal of the roof without lighting a neighbouring passage',()=>{
 for(const texels of [4,8]){
  const sight=new Sightlines([{cells:[cell(-3,-3),cell(3,3)],walls:[],enclosed:false}]);
  const f=new LampField(sight,[],[],texels),p={...pool,x:0,y:7.4,z:0,power:15,radius:6,shape:'square' as const};
  for(const _ of f.addPools([p]));
  let corners=0;
  for(let j=0;j<f.height;j++)for(let i=0;i<f.width;i++){
   const x=Math.abs(f.minX+(i+.5)*4/texels),z=Math.abs(f.minZ+(j+.5)*4/texels);
   const strength=half(f,(j*f.width+i)*4+3);
   if(Math.max(x,z)>=6)assert.equal(strength,0);
   if(x>4&&z>4&&x<4.6&&z<4.6&&Math.hypot(x,z)>6){
    assert.ok(strength>1);assert.equal(f.levelAt(x,z,0),0);corners++;
   }
  }
  assert.ok(corners>=4);
 }
});

void test('the pool survives a door moving and a lamp dying and relighting, with identical gameplay and upload regions',()=>{
 const build=()=>{
  const doors=[{spec:{x:6,z:0,alongX:false},progress:0}],cells=[cell(0),cell(1),cell(2),cell(3)];
  const sight=new Sightlines([{cells,walls:[],doors,enclosed:true}]);
  return new LampField(sight,[{...pool,x:8,power:7,color:[1,1,1]}],doors);
 };
 const f=build(),plain=build(),p=pixel(f,4);for(const _ of f.addPools([pool]));
 // At eye height the virtual lamp gives exactly the sum of the contributions, to half-float precision.
 const eye=()=>{
  const s=half(f,p+3),x=half(f,p)/s,z=half(f,p+1)/s,y=half(f,p+2)/s-1.1;
  return s/(x*x+y*y+z*z+LAMP_SOFTNESS**2);
 };
 const alone=eye();assert.ok(alone>0);assert.equal(f.levelAt(4,0,0),0);
 const step=(progress:number,dt:number,power?:number)=>{
  if(power!==undefined){f.setPower(0,power);plain.setPower(0,power);}
  assert.equal(f.follow([{progress}],pool,dt),plain.follow([{progress}],pool,dt));
  assert.equal(f.powerOf(0),plain.powerOf(0));assert.deepEqual(f.notes,plain.notes);
  assert.deepEqual(f.dirty,plain.dirty);assert.deepEqual(f.dirtyNotes,plain.dirtyNotes);
  for(let x=0;x<=12;x+=.5)assert.equal(f.levelAt(x,0,0),plain.levelAt(x,0,0));
  assert.ok(Math.abs(eye()-alone-plain.levelAt(4,0,0))<.004);
 };
 step(1,.2);step(1,.6);assert.ok(f.levelAt(4,0,0)>0);
 step(1,.2,0);step(1,.6);assert.equal(f.powerOf(0),0);
 step(1,.2,7);step(0,.2);step(0,.6);assert.equal(f.powerOf(0),7);assert.ok(f.levelAt(4,0,0)<1e-6);
});

void test('a tall room shares its pool with the air above, a deck keeps its own, and both account for rising ground',()=>{
 const hall=cell(0),layer={cells:[hall,cell(1)],walls:[],enclosed:true};
 const sight=new Sightlines([layer,layer],[{from:0,to:1,cells:[hall],loft:true}]);
 const f=new LampField(sight,[],[],8,0,undefined,x=>x/2),ground=f.light.slice(8*f.width*f.height);
 const deck={...pool,y:7,floor:4.8};for(const _ of f.addPools([deck,{...deck,x:0,lift:1}]));
 const height=(x:number,layer:number)=>{const p=pixel(f,x,layer);return half(f,p+2)/half(f,p+3)+4.8*layer;};
 for(const layer of [0,1])assert.ok(Math.abs(height(0,layer)-(7+1-.125))<.01);
 assert.equal(half(f,pixel(f,4)+3),0);assert.ok(Math.abs(height(4,1)-(7-.125))<.01);
 assert.deepEqual(f.light.slice(8*f.width*f.height),ground);
});

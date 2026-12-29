import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGroundRender} from '../app/ground-render.ts';
import {key} from '../app/corridor-plans.ts';
import {createSectorLayout} from '../app/sector-layout.ts';

const layout=createSectorLayout(2,'shrine'),{relief,land,ground,raised,grid}=layout,climb=relief.climbs.find(c=>Math.abs(c.to-c.from)>.3)!;
const near=(a:number,b:number,d=1e-9)=>assert.ok(Math.abs(a-b)<=d,a+' is not '+b);

test('the shrine stands on terraces and the first building on none',()=>{
  assert.equal(relief.flat,false);assert.ok(relief.climbs.length>40);assert.equal(land(0,0),0);
  const heights=layout.walked.map(c=>land(c.x*4,c.z*4));assert.ok(Math.max(...heights)-Math.min(...heights)>3);
  for(const [x,z] of layout.plan.lanterns)assert.equal(relief.slope(x*4,z*4),0,'lanterns stand on level ground');
  assert.equal(land(climb.x*4,climb.z*4,4.8),0,'an upper deck hangs over level ground');
});

test('one picture puts everything onto its ground and back to the last bit',()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),beam=new THREE.SpotLight(),x=climb.x*4+.7,z=climb.z*4+.3,here=ground(x,z);assert.ok(here);
  const make=<T extends THREE.Object3D>(o:T,y=0,px=x,pz=z)=>{o.position.set(px,y,pz);scene.add(o);return o;};
  camera.position.set(x,1.68,z);scene.add(beam,beam.target);beam.position.set(x+.2,1.4,z);beam.target.position.set(x+9,1.4,z);
  const mask=make(new THREE.Group()),lamp=make(new THREE.PointLight(),2.6),own=make(new THREE.PointLight(),2.6),deck=make(new THREE.Group(),4.8),placed=make(new THREE.Group()),fixed=make(new THREE.Mesh()),many=make(new THREE.InstancedMesh(new THREE.BufferGeometry(),new THREE.Material(),1)),hidden=make(new THREE.Group()),sky=make(new THREE.HemisphereLight(),1);
  own.userData.lift=.25;placed.userData.mountainTerrain=true;fixed.matrixAutoUpdate=false;hidden.visible=false;
  const before=[camera,...scene.children].map(o=>o.position.y),view=createGroundRender(scene,camera,beam,layout,grid);
  for(let i=0;i<3;i++){
    view.raise();if(i===1)view.raise();
    near(mask.position.y,here);near(lamp.position.y,2.6+land(x,z));near(own.position.y,2.85);assert.equal(mask.matrixWorld.elements[13],mask.position.y);
    for(const o of [deck,placed,fixed,many,hidden])assert.equal(o.position.y,before[1+scene.children.indexOf(o)],o.type);assert.equal(sky.position.y,1);
    const eye=camera.position.y-1.68;near(beam.position.y-1.4,eye);near(beam.target.position.y-1.4,eye);assert.ok(Math.abs(eye-here)<.35);near(view.eye(x,z,1.68),eye);
    view.lower();assert.deepEqual([camera,...scene.children].map(o=>o.position.y),before);
  }
});

test('the eye glides over the ends of a slope and never sinks under the floor',()=>{
  const view=createGroundRender(new THREE.Scene(),new THREE.PerspectiveCamera(),new THREE.SpotLight(),layout,grid),{alongX}=climb;let last=NaN,bend=NaN,jerk=0;
  const floor=(s:number)=>{const cx=climb.x+(alongX?Math.round(s/4):0),cz=climb.z+(alongX?0:Math.round(s/4));return grid.has(key(cx,cz));};
  for(let s=-7;s<=7;s+=.05){if(!floor(s)){last=bend=NaN;continue;}const x=climb.x*4+(alongX?s:0),z=climb.z*4+(alongX?0:s),y=view.eye(x,z);assert.ok(Math.abs(y-ground(x,z))<.4,'at '+s);const d=y-last;if(!Number.isNaN(bend))jerk=Math.max(jerk,Math.abs(d-bend));if(!Number.isNaN(last))bend=d;last=y;}
  assert.ok(jerk<.012,'the slope changes by '+jerk+' in five centimetres');
});

test('a crest hides a body behind it, a level corridor hides nobody',()=>{
  const {hill}=layout;assert.ok(hill);
  let open=0;
  for(const c of layout.walked){
    const row=[0,1,2,3,4,5,6].map(i=>grid.get(key(c.x+i,c.z)));if(row.some(r=>!r||r.section==='structure'))continue;
    const h=row.map(r=>land(r!.x*4,r!.z*4)),top=Math.max(...h.slice(1,-1)),a=c.x*4,b=a+24,z=c.z*4,hidden=hill(a,z,1.68,b,z,1.5);assert.equal(hill(b,z,1.5,a,z,1.68),hidden,'both ways alike');
    if(top>Math.max(h[0],h[6])+1.9)assert.ok(hidden);
    if(h.every(v=>v===h[0])){open++;assert.equal(hidden,false);}
  }
  assert.ok(open>50);
});

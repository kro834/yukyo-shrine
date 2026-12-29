import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {DIR} from '../app/corridor-plans.ts';
import {GUEST_BAYS} from '../app/hotel/guest-bays.ts';
import {bayPen} from '../app/hotel/pen.ts';
import {raised} from './house-bench.ts';

void test('an upholstered bay has one continuous weave, raised faces and no hidden backs on either quality',()=>{
  for(const mobile of [true,false]){
    let seen=0;
    const {lamps}=raised('ultrareal',1,function*(kit){
      const geometry=kit.batch.geometry.bind(kit.batch);
      for(const dir of [0,1,2,3] as const){
        const [dx,dz]=DIR[dir],front=new Vector3(-dx,0,-dz),pen=bayPen(kit,0,0,dir,{area:'executive',mode:'lined',lined:true,h:3.10});
        kit.batch.geometry=(key,g)=>{
          if(key==='parallelVelvet'&&g.userData.surfaceUV==='authored'){
            const {position:p,normal,uv}=g.attributes,index=g.index!,pads=mobile?12:20;
            assert.ok(index.count/3<=pads*10);
            assert.equal(new Set(index.array).size,p.count);
            let near=Infinity,far=-Infinity;
            for(let i=0;i<p.count;i++){
              const v=new Vector3().fromBufferAttribute(p,i),d=-front.dot(v)-pen.front;
              near=Math.min(near,d);far=Math.max(far,d);
              assert.ok(Math.abs(.6*uv.getX(i)-(v.z*dx-v.x*dz))<1e-6);
              assert.ok(Math.abs(.6*uv.getY(i)-v.y)<1e-6);
              const n=new Vector3().fromBufferAttribute(normal,i);
              assert.ok(Math.abs(n.length()-1)<1e-6&&n.dot(front)>0);
            }
            assert.ok(near>0&&far<.13&&far-near>.05);
            for(let k=0;k<index.count;k+=3){
              const [a,b,c]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,index.getX(k+j)));
              assert.ok(b.sub(a).cross(c.sub(a)).dot(front)>0);
            }
            seen++;
          }
          geometry(key,g);
        };
        GUEST_BAYS.upholstery(pen,4,true);yield;
      }
    },{mobile});
    assert.equal(seen,4);assert.equal(lamps.length,4);
  }
});

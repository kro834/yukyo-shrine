import test from 'node:test';import assert from 'node:assert/strict';
import {effectiveFov,horizontalFov} from '../app/lens.ts';
const near=(a:number,b:number,e=.06)=>assert.ok(Math.abs(a-b)<=e,`${a} ≉ ${b}`);
test('the table of screens at the default setting',()=>{
 for(const [w,h,v,wide] of [[390,844,90.5,50],[390,664,76.9,50],[844,390,61.2,104],[844,340,54.6,104]] as const){const f=effectiveFov(70,w/h,true);near(f,v);near(horizontalFov(f,w/h),wide);}
 for(const [w,h,phone] of [[1920,1080,false],[2560,1080,false],[1024,768,true],[768,1024,true]] as const)assert.equal(effectiveFov(70,w/h,phone),70);
 near(effectiveFov(55,390/844,true),82.3);near(effectiveFov(55,844/390,true),53.5);
});
test('the slider never works backwards and nothing leaves the livable range',()=>{
 for(const [aspect,phone] of [[390/844,true],[844/390,true],[16/9,false],[.3,false],[3,true]] as const){let last=0;for(let s=55;s<=95;s++){const f=effectiveFov(s,aspect,phone);assert.ok(f>=last-1e-9,s+' at '+aspect);assert.ok(f>=50&&f<=95);last=f;}}
});
test('a screen without a size returns the setting',()=>{for(const a of [NaN,0,-1,Infinity])assert.equal(effectiveFov(70,a,true),70);});

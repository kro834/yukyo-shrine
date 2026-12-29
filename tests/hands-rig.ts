import type {Pad} from '../app/gamepad-input.ts';
import {DEFAULT_BINDINGS} from '../app/bindings.ts';
import {simulationSteps} from '../app/performance-budget.ts';
import {createHands,type PlayBody} from '../app/play-hands.ts';
import {DEFAULTS} from '../app/preferences.ts';
/** The hands of the page over a window that only passes events on, and a body that goes where it is sent. */
export function handsRig({coarse=false,playing=()=>true}:{coarse?:boolean;playing?:()=>boolean}={}){
 (globalThis as {matchMedia?:unknown}).matchMedia=(q:string)=>({matches:q.includes('coarse')===coarse});
 const win=Object.assign(new EventTarget(),{setTimeout,clearTimeout}) as unknown as Window;
 const doc=Object.assign(new EventTarget(),{defaultView:win,pointerLockElement:null as unknown,fullscreenElement:null,hidden:false,exitPointerLock(){doc.pointerLockElement=null;doc.dispatchEvent(new Event('pointerlockchange'));}});
 const root={ownerDocument:doc,dataset:{} as Record<string,string>,requestPointerLock(){doc.pointerLockElement=root;return Promise.resolve();}};
 const left:string[]=[],hands=createHands(root as unknown as HTMLElement,{playing,prefs:()=>DEFAULTS,leave:why=>{left.push(why);}},DEFAULT_BINDINGS);
 const at={x:0,y:0,z:0,yaw:0},body:PlayBody&{held:boolean}={crouching:false,riding:false,held:false,canRun:()=>true,toggleCrouch(on=!body.crouching){return (body as {crouching:boolean}).crouching=on;},hold(down){body.held=down;},resetHands(){},step:()=>false,
  travel(v,a,running,dt){return {x:at.x+(Math.cos(a)*v.x+Math.sin(a)*v.z)*dt,y:0,z:at.z+(-Math.sin(a)*v.x+Math.cos(a)*v.z)*dt,running};},move:()=>({x:0,y:0,z:0,running:false}),camera:{position:{set(x,y,z){at.x=x;at.y=y;at.z=z;}},rotation:{get y(){return at.yaw;},set(_pitch,yaw){at.yaw=yaw;}}}};
 return {hands,body,at,doc,root,left,
  fire:(type:string,o:object)=>win.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{ctrlKey:false,altKey:false,metaKey:false,buttons:0,...o})),
  /** One frame of 1/60 s; answers what was pressed in it. */
  frame(pads:readonly Pad[]=[]){hands.read(pads);hands.body(body,null,1/60,simulationSteps(1/60),false,()=>0);const light=hands.act.pressed('light');hands.done();return light;}};
}
export const dualsense=(on:number[]=[],axes=[0,0,0,0],index=0):Pad=>({id:'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)',index,connected:true,mapping:'standard',axes,buttons:Array.from({length:18},(_,i)=>({pressed:on.includes(i),value:Number(on.includes(i))}))});
export const wait=(ms=5)=>new Promise(resolve=>setTimeout(resolve,ms));

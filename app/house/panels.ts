import {NY,PY} from '../static-batch.ts';
import {key as cellKey,type Dir} from '../corridor-plans.ts';
import type {Wall} from '../shrine-layout.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {EdgeFrame} from './frame.ts';

/** One face of a wall as its carpenter sees it: `t` along it, `y` up, `rise` out of its plane towards whoever looks at it.
 * Every member is fixed to the wall, so its rear face is never drawn. */
export type Plate=ReturnType<typeof plate>;
/** The face at `u` of an edge frame: the side towards the cell, or with `outside` the one towards the garden. */
export function plate(f:EdgeFrame,u:number,outside=false){
  const way=outside?1:-1,FRONT=outside?f.OUT:f.IN;
  return {kit:f.kit,f,u,way,FRONT,SIDES:f.LEFT|f.RIGHT,
    /** A member whose front lies `rise` before the plane. Only its front is drawn unless `more` names further faces. */
    bar(t:number,y:number,rise:number,w:number,h:number,key:MaterialKey,more=0){f.box(t,y,u+way*rise/2,w,h,Math.max(.004,rise),key,FRONT|more);},
    /** Upright boards, one quad each. */
    boards(t:number,rise:number,w:number,bottom:number,top:number,pitch:number,variation:number,key:MaterialKey='wood'){f.boards(t,u+way*rise,w,bottom,top,pitch,variation,key,outside);},
    /** A point of the face, in metres of the world. */
    point:(t:number,rise:number)=>f.point(t,u+way*rise)};
}

/** Lit paper bay: three panels, their frames, and thin laths that are only silhouettes before the light. */
export type Lit={sill:number;height:number;/** Frame of the panels. */frame:MaterialKey};
export const LIT:Lit={sill:.75,height:1.9,frame:'dark'};
const PANEL=1.02,STEP=1.14;
export function litPanels(p:Plate,{sill,height,frame}:Lit=LIT){
  const {mobile}=p.kit,middle=sill+height/2,laths=mobile?[.25,.5,.75]:[.2,.4,.6,.8];
  for(const t of [-STEP,0,STEP]){
    p.bar(t,middle,.008,PANEL,height,'washiLit');
    for(const s of mobile?[0]:[-1,1])p.bar(t+s*PANEL/6,middle,.018,.018,height,frame);
  }
  for(const share of laths)p.bar(0,sill+height*share,.022,STEP*2+PANEL,.018,frame);
  for(const t of [-1.5,-.5,.5,1.5])p.bar(t*STEP,middle,.05,STEP-PANEL,height,frame,p.SIDES);
  p.bar(0,sill-.045,.075,STEP*3+.12,.09,frame,PY);p.bar(0,sill+height+.045,.07,STEP*3+.12,.09,frame,NY);
}
/** 欄間: a strip of lit paper under the head of the wall, cut into squares. */
export function litTransom(p:Plate,bottom:number,top:number,width:number,frame:MaterialKey='dark'){
  const middle=(bottom+top)/2,n=p.kit.mobile?5:9;
  p.bar(0,middle,.008,width,top-bottom,'washiLit');for(let i=1;i<n;i++)p.bar(-width/2+i*width/n,middle,.026,.028,top-bottom,frame,p.SIDES);
  p.bar(0,top+.035,.06,width+.12,.07,frame,NY);
}

const lit=new WeakMap<object,Set<Wall>>();
/** Whether this bay of a room wall is lit paper: the rooms are the lanterns of the garden. It is, where it stands behind a
 * gallery whose far side is an open rail, or where it borders on a garden itself. A field has no room behind its wall. */
export function litWall(layout:Kit['layout'],w:Wall):boolean{
  let set=lit.get(layout.walls);
  if(!set){
    set=new Set();const {grid,edges}=layout.plan,rails=new Set<string>();for(const e of edges)if(e.bay==='rail')rails.add(cellKey(e.x,e.z)+'|'+e.dir);
    const room=(x:number,z:number)=>{const c=grid.get(cellKey(x,z));return c?.section==='room'&&c.kind!=='field';};
    for(const v of layout.walls){
      if(v.open||v.h<2)continue;const cx=(v.x+v.insideX*2)/4,cz=(v.z+v.insideZ*2)/4;if(!room(Math.round(cx),Math.round(cz)))continue;
      if(!v.twoSided){if(v.garden!==undefined&&(layout.structures?.at(Math.round(cx-v.insideX),Math.round(cz-v.insideZ))??-1)<0)set.add(v);continue;}
      const gx=Math.round(cx-v.insideX),gz=Math.round(cz-v.insideZ);if(grid.get(cellKey(gx,gz))?.section!=='room'&&rails.has(cellKey(gx,gz)+'|'+dirOf(-v.insideX,-v.insideZ)))set.add(v);
    }
    lit.set(layout.walls,set);
  }
  return set.has(w);
}
export const dirOf=(dx:number,dz:number):Dir=>dx>0?0:dx<0?1:dz>0?2:3;
/** The cell a bay of wall belongs to: the one it is looked at from. */
export const insideOf=(w:Pick<Wall,'x'|'z'|'insideX'|'insideZ'>):[cx:number,cz:number]=>[Math.round((w.x+w.insideX*2)/4),Math.round((w.z+w.insideZ*2)/4)];
/** The front of room C, which the first picture of a night looks at over the water. */
export const firstFront=(layout:Kit['layout'],w:Wall)=>w.alongX&&w.z===-14&&Math.abs(w.x)<7&&layout.plan.buildings[12]?.form==='haiden';
/** Lit paper of the first front hangs lower than elsewhere, and a lit transom runs over it. */
export const FIRST:Lit={...LIT,sill:.45};

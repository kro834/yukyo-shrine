import * as THREE from 'three';
import {CELL,type Cell} from '../shrine-layout.ts';
import {STAIRS} from '../annex.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {fieldGround} from '../field-ground.ts';
import {gothicArch} from '../gothic-architecture.ts';
import {buildHotelCell} from '../hotel-scenery.ts';
import {buildMountainCell} from '../mountain-scenery.ts';
import {buildParallelCell,parallelHeight,parallelOpen} from '../parallel-world.ts';
import {buildCircusCell} from '../circus-scenery.ts';
import type {Kit} from '../build-kit.ts';

const narrowSets=new WeakMap<object,Set<string>>(),fieldSets=new WeakMap<object,(x:number,z:number)=>boolean>();
const narrowCells=({layout}:Kit)=>{let set=narrowSets.get(layout);if(!set)narrowSets.set(layout,set=new Set(layout.narrows.map(n=>Math.round(n.x/4)+','+Math.round(n.z/4))));return set;};
/** Open ground that no deck covers. */
export const fieldCells=({layout}:Kit)=>{let has=fieldSets.get(layout);if(!has){const set=new Set(layout.cells.filter(c=>c.kind==='field'&&!underUpperDeck(c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2)).map(c=>c.x+','+c.z));fieldSets.set(layout,has=(x,z)=>set.has(x+','+z));}return has;};

/** Floor, ceiling, beams and lamp of one ground cell. */
export function buildCell(kit:Kit,c:Cell){
  const {stage,seed,layout,hotel,mountain,parallel,circus,gothic,add,box,cylinder,rock,fixture,circusFixture,lantern,site}=kit;
  const {cave,landforms,civic:civicSites}=site,narrow=narrowCells(kit),isFieldCell=fieldCells(kit);
  if(hotel){buildHotelCell(c,layout.grid,add,(x,y,z,color)=>fixture(x,y,z,color,0,.08,4),0,false,c.h>=8);return;}
  if(mountain){buildMountainCell(c,layout.grid,add,(x,y,z,color)=>fixture(x,y,z,color,0,.12,6));return;}
  if(parallel){buildParallelCell(c,layout.grid,add,(x,y,z,color)=>fixture(x,y,z,color,0,.05,6));
    // Where a lower room opens into this one, the step between the two ceilings would show the void above it.
    const h=parallelHeight(c.kind);if(!parallelOpen(c.kind))for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz)),low=n&&!parallelOpen(n.kind)?parallelHeight(n.kind):h;if(low<h)box(c.x*4+dx*2.08,(h+low)/2+.08,c.z*4+dz*2.08,dx?.16:4.2,h-low+.16,dx?4.2:.16,'parallelPaint');}
    return;}
  if(circus){buildCircusCell(c,add,circusFixture);return;}
  const x=c.x*CELL,z=c.z*CELL,kind=c.kind;
  if(gothic){
    box(x,-.14,z,4,.28,4,kind==='shop'||kind==='yokocho'?'planks':'concrete');
    box(x,c.h+.09,z,4,.18,4,'stone');
    // A hall that opens into a lower passage would show the void above that passage.
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&n.h<c.h-.05)box(x+dx*2.1,(n.h+c.h)/2+.05,z+dz*2.1,dx?.2:4.2,c.h-n.h+.1,dx?4.2:.2,'concrete');}
    const underDeck=underUpperDeck(x-2,x+2,z-2,z+2),nearStair=STAIRS.some(s=>x+2>s.minX-.6&&x-2<s.maxX+.6&&z+2>s.minZ-1.5&&z-2<s.maxZ+1.5);
    if(!underDeck&&!nearStair&&(c.x+c.z)%4===0)gothicArch(x,z,layout.grid.has(c.x+','+(c.z+1)),4,c.h,add);
    if(!nearStair&&(c.x+c.z)%9===0){
      const y=Math.min(c.h-.6,3.65);cylinder(x,y,z,.11,.25,'light');cylinder(x,y+.16,z,.18,.06,'dark');cylinder(x,y-.17,z,.16,.08,'gold');
      box(x,(y+.19+c.h)/2,z,.018,c.h-y-.19,.018,'dark');fixture(x,y-.18,z,undefined,0,.10);
    }
    return;
  }
  if(kind==='yokocho'){
    if(stage==='abyss')box(x,c.h+.1,z,4,.2,4,'rock');
    box(x,-.14,z,4,.28,4,'pavement');
    if((c.x+c.z)%3===0)lantern(x+.85,3.1,z);
    if(c.z%4===0){box(x,4.2,z,4,.018,.018,'black');box(x,4.05,z+.2,4,.018,.018,'black');}
    return;
  }
  if(kind==='cave'){
    box(x,-.17,z,4,.34,4,'rock');add(cave.roof(c),'rock');
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(n&&n.kind!=='cave'){const portal=cave.portal(c,n,dx,dz);if(portal)add(portal,'rock');}}
    if((c.x-c.z)%8===0){
      lantern(x,2.6,z);
      const bottom=2.94,top=cave.heightAt(x,z)+.02;
      if(top>bottom){const chain=new THREE.CylinderGeometry(.008,.008,top-bottom,5);chain.translate(x,(top+bottom)/2,z);add(chain,'steel');}
    }
    return;
  }
  if(kind==='field'){
    if(stage==='abyss')box(x,c.h+.1,z,4,.2,4,'rock');
    const landscape=landforms?.regionAt(x,z)?.identity,urban=landscape==='underpass'||landscape==='greenway'||landscape==='floodgate';
    add(fieldGround(x,z,seed,isFieldCell),urban?'concrete':landscape==='riverside'?'pavement':'earth');
    if((c.x+c.z)%9===0&&!civicSites.some(s=>Math.abs(s.x-x)<=6&&Math.abs(s.z-z)<=6)){
      cylinder(x+1.5,.8,z+1.5,.07,1.6,urban?'steel':'wood');
      if(urban){box(x+1.5,1.65,z+1.5,.18,.24,.18,'dark');box(x+1.5,1.66,z+1.5,.19,.14,.19,'glass');fixture(x+1.5,1.72,z+1.5,'#b4c7c2');}
      else lantern(x+1.5,1.8,z+1.5);
    }
    return;
  }
  if(kind==='shop'){
    box(x,-.14,z,4,.28,4,'planks');box(x,c.h+.1,z,4,.2,4,'dark');box(x,c.h-.12,z,4,.18,.15,'wood');
    if((c.x+c.z)%4===0){lantern(x,3.4,z);box(x,4,z,.03,1,.03,'dark');}
    return;
  }
  if(kind==='factory'||kind==='bath'||kind==='cistern'){
    const factory=kind==='factory',bath=kind==='bath';
    box(x,-.14,z,4,.28,4,bath?'tile':'concrete');box(x,c.h+.12,z,4,.24,4,'concrete');
    box(x,c.h-.15,z,4,.3,.24,factory?'steel':'concrete');
    if((c.x+c.z)%4===0){
      box(x,c.h-.36,z,1.7,.13,.32,'steel');box(x,c.h-.44,z,1.45,.04,.17,factory?'light':'coolLight');
      fixture(x,c.h-.5,z);
    }
    if(factory||!bath){
      const ew=layout.grid.has((c.x+1)+','+c.z)||layout.grid.has((c.x-1)+','+c.z);
      const pipe=new THREE.CylinderGeometry(.09,.09,4,8);pipe.rotateZ(ew?Math.PI/2:0);if(!ew)pipe.rotateX(Math.PI/2);
      pipe.translate(x,c.h-.6,z+.7);add(pipe,factory?'rust':'steel');
    }
    return;
  }
  box(x,-.14,z,4,.28,4,kind==='stone'?'stone':'planks');
  box(x,c.h+.12,z,4,.24,4,'dark');
  if(kind!=='stone'){if((c.x+c.z)%2===0){box(x,Math.max(2.9,c.h-.32),z,.12,.14,4,'dark');box(x,c.h-.22,z+1.15,4,.11,.1,'wood');box(x,c.h-.22,z-1.15,4,.11,.1,'wood');}}
  box(x,c.h-.12,z,4,.22,.18,'red');
  for(const [dx,dz] of [[1,0],[0,1]]){
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));
    if(n&&n.kind!=='field'&&n.kind!=='yokocho'&&n.h!==c.h){const bottom=Math.min(n.h,c.h),height=Math.abs(c.h-n.h);box(x+dx*2,bottom+height/2,z+dz*2,dx?.28:4,height,dz?.28:4,'dark');}
  }
  if(kind==='passage'&&!narrow.has(c.x+','+c.z)&&(c.x+c.z)%3===0){lantern(x,c.h-.68,z);box(x,c.h-.12,z,.025,.65,.025,'gold');}
  // Halls and stone floors are wide: one lantern to about eight cells, low enough to light the floor, keeps them readable.
  if((kind==='hall'||kind==='stone')&&c.x%2===0&&c.z%2===0&&(c.x+c.z)%4===0&&!STAIRS.some(s=>x>s.minX-2&&x<s.maxX+2&&z>s.minZ-2&&z<s.maxZ+2)){
    const y=Math.min(3.4,c.h-.68);lantern(x,y,z);box(x,(y+.28+c.h)/2,z,.025,c.h-y-.28,.025,'gold');
  }
}

/** Sills and lintels where one wing meets another; no signs and nothing to walk around. */
export function buildThresholds(kit:Kit){
  const {layout,box}=kit;
  for(const c of layout.cells)for(const [dx,dz] of [[1,0],[0,1]]){
    const n=layout.grid.get((c.x+dx)+','+(c.z+dz));
    if(!n||n.kind===c.kind||c.kind==='field'||n.kind==='field'||!['factory','bath','cistern','shop','cave'].includes(n.kind)&&!['factory','bath','cistern','shop','cave'].includes(c.kind))continue;
    const x=c.x*4+dx*2,z=c.z*4+dz*2,metal=['factory','cistern'].includes(n.kind)||['factory','cistern'].includes(c.kind);
    box(x,.012,z,dx?.18:3.65,.018,dz?.18:3.65,metal?'steel':'gold');
    box(x,Math.min(c.h,n.h)-.25,z,dx?.28:4,.32,dz?.28:4,metal?'rust':'red');
    for(const side of [-1,1])box(x+(dz?side*1.88:0),1.6,z+(dx?side*1.88:0),.12,3.2,.12,metal?'steel':'wood');
  }
}

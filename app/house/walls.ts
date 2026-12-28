import type {Wall} from '../shrine-layout.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {STAIRS} from '../annex.ts';
import {underUpperDeck,UNDER_DECK} from '../ground-clearance.ts';
import {buildYokochoFront} from '../yokocho-front.ts';
import {outdoorTimberBay} from '../outdoor-timber.ts';
import {buildGothicWall} from '../gothic-architecture.ts';
import {buildHotelWall} from '../hotel-scenery.ts';
import {buildMountainWall} from '../mountain-scenery.ts';
import {buildParallelWall} from '../parallel-world.ts';
import {buildCircusWall} from '../circus-scenery.ts';
import type {createWallPostCollector} from '../wall-posts.ts';
import type {Kit} from '../build-kit.ts';

/** The cell a bay of wall belongs to: the one it is looked at from. */
export const insideOf=(w:Pick<Wall,'x'|'z'|'insideX'|'insideZ'>):[cx:number,cz:number]=>[Math.round((w.x+w.insideX*2)/4),Math.round((w.z+w.insideZ*2)/4)];
/** One bay of wall with everything fixed to it. */
export function buildWall(kit:Kit,w:Wall,posts:ReturnType<typeof createWallPostCollector>){
  const {seed,layout,mobile,hotel,mountain,parallel,circus,gothic,add,box,boards,rock,fixture,site}=kit;
  const {cave,landforms}=site;
  if(hotel){const kind=w.kind??'hall';buildHotelWall(w,kind,add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5));if(w.twoSided)buildHotelWall({...w,insideX:-w.insideX,insideZ:-w.insideZ},kind,add,(x,y,z,color)=>fixture(x,y,z,color,0,0,6.5));return;}
  if(parallel){const cell=layout.grid.get(Math.round((w.x+w.insideX*2)/4)+','+Math.round((w.z+w.insideZ*2)/4));const kind=cell?.kind??'hall';buildParallelWall(w,kind,add);if(w.twoSided)buildParallelWall({...w,insideX:-w.insideX,insideZ:-w.insideZ},kind,add);return;}
  if(mountain){buildMountainWall(w,w.kind??'hall',add);return;}
  if(circus){buildCircusWall(w,add,mobile);return;}
  const kind=w.kind??'hall';
  if(gothic){
    box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,'concrete');
    const top=underUpperDeck(w.x-2,w.x+2,w.z-2,w.z+2)?Math.min(w.h,UNDER_DECK):w.h;
    buildGothicWall({...w,h:top},add,box);
    if(w.twoSided)buildGothicWall({...w,h:top,insideX:-w.insideX,insideZ:-w.insideZ},add,box);
    return;
  }
  if(kind==='yokocho'){
    const adjacent=layout.narrows.some(n=>Math.abs(n.x-(w.x+w.insideX*2))<.1&&Math.abs(n.z-(w.z+w.insideZ*2))<.1);
    const v=(Math.imul(Math.round(w.x),73856093)^Math.imul(Math.round(w.z),19349663)^seed)>>>0;
    box(w.x,adjacent?2.85:4.6,w.z,w.alongX?4:.3,adjacent?5.7:2.2,w.alongX?.3:4,v%3===0?'plaster':'wood');
    // The upper floor ends in a dark ledge against the sky; bare plaster up there gets the posts of its frame.
    box(w.x,5.76,w.z,w.alongX?4:.62,.12,w.alongX?.62:4,'dark');
    if(v%3===0&&!adjacent)for(const t of [-1.25,1.25])box(w.x+w.insideX*.17+(w.alongX?t:0),4.75,w.z+w.insideZ*.17+(w.alongX?0:t),w.alongX?.13:.06,1.9,w.alongX?.06:.13,'dark');
    if(!adjacent)buildYokochoFront(box,w.x+w.insideX*.18,w.z+w.insideZ*.18,w.alongX,w.insideX,w.insideZ,v);
    const x=w.x+w.insideX*.18,z=w.z+w.insideZ*.18;
    box(x,4.15,z,w.alongX?1.65:.06,1.15,w.alongX?.06:1.65,'paper');
    for(const t of [-.82,0,.82])box(x+(w.alongX?t:0),4.15,z+(w.alongX?0:t),.07,1.25,.07,'dark');
    box(x,4.76,z,w.alongX?1.86:.16,.1,w.alongX?.16:1.86,'dark');
    if(v%7===0){box(x,3.72,z,w.alongX?.66:.18,.32,w.alongX?.18:.66,'steel');}
    return;
  }
  if(kind==='cave'){
    add(cave.wall(w),'rock');return;
  }
  if(kind==='field'){
    if(w.h<2){
      const identity=landforms?.regionAt(w.x,w.z)?.identity,metal=identity==='underpass'||identity==='floodgate'||identity==='riverside';
      if(metal||!landforms)box(w.x,.16,w.z,w.alongX?4:.36,.32,w.alongX?.36:4,metal?'concrete':'earth');
      if(w.h>1){
        if(!metal){
          const bay=outdoorTimberBay(seed+w.x*.73+w.z*1.13),yaw=w.alongX?0:Math.PI/2;
          add(bay.wood.rotateY(yaw).translate(w.x,0,w.z),'outdoorTimber');
          add(bay.metal.rotateY(yaw).translate(w.x,0,w.z),'steel');
        }else{
          for(const t of [-1.85,1.85])box(w.x+(w.alongX?t:0),.64,w.z+(w.alongX?0:t),.065,1.25,.065,'steel');
          for(const y of [.55,1.05])box(w.x,y,w.z,w.alongX?4:.08,.085,w.alongX?.08:4,'steel');
        }
      }
    }
    else {rock(w.x-w.insideX*2.2,w.h/2,w.z-w.insideZ*2.2,w.alongX?4.6:4.5,w.h+1.5,w.alongX?4.5:4.6);}
    return;
  }
  if(kind==='shop'){
    box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,'wood');
    const x=w.x+w.insideX*.19,z=w.z+w.insideZ*.19;
    box(x,1.8,z,w.alongX?3.6:.07,2.4,w.alongX?.07:3.6,'paper');
    for(const y of [.6,1.8,3])box(x,y,z,w.alongX?4:.15,.1,w.alongX?.15:4,'dark');
    for(const side of [-1,1])box(x+(w.alongX?side*1.8:0),2,z+(w.alongX?0:side*1.8),.12,4,.12,'dark');return;
  }
  if(kind==='factory'||kind==='bath'||kind==='cistern'){
    const bath=kind==='bath',factory=kind==='factory',x=w.x+w.insideX*.19,z=w.z+w.insideZ*.19;
    box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,bath?'tile':'concrete');
    box(x,.55,z,w.alongX?4:.05,1.1,w.alongX?.05:4,bath?'tile':factory?'rust':'steel');
    for(const side of [-1,1])box(x+(w.alongX?side*1.9:0),w.h/2,z+(w.alongX?0:side*1.9),.16,w.h,.16,factory?'steel':'concrete');
    if(factory){
      box(x,2.4,z,w.alongX?2.7:.08,1.2,w.alongX?.08:2.7,'steel');
      for(let j=-3;j<=3;j++)box(x+(w.alongX?j*.35:0),2.4,z+(w.alongX?0:j*.35),w.alongX?.12:.1,1.1,w.alongX?.1:.12,'black');
    }
    return;
  }
  box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,'dark',ALL&~NY);
  // Joinery is fixed to that wall: its rear faces and the butted ends of full-width members are never visible.
  const back=w.insideX>0?NX:w.insideX<0?PX:w.insideZ>0?NZ:PZ,ends=w.alongX?PX|NX:PZ|NZ,level=PY|NY,mounted=ALL&~back,rail=mounted&~ends,stile=mounted&~level;
  const x=w.x+w.insideX*.18,z=w.z+w.insideZ*.18;
  const variation=Math.abs(Math.round(w.x)*13+Math.round(w.z)*7+seed)%7,screen=variation===2||variation===3||variation===4;
  const luminous=screen&&!w.twoSided&&Math.abs(Math.round(w.x+w.z)+seed)%9===0;
  if(!screen&&variation>=2)boards(x+w.insideX*.0275,z+w.insideZ*.0275,w.insideX,w.insideZ,3.7,.775,2.925,.23,variation);
  else box(x,1.85,z,w.alongX?3.7:.055,2.15,w.alongX?.055:3.7,luminous?'washiLit':screen?'paper':'plaster',mounted&~ends&~level);
  boards(x+w.insideX*.08,z+w.insideZ*.08,w.insideX,w.insideZ,4,0,.78,.32,variation);
  if(screen){
    for(let j=-4;j<=4;j++)box(x+(w.alongX?j*.41:0),1.85,z+(w.alongX?0:j*.41),w.alongX?.036:.12,2.2,w.alongX?.12:.036,'dark',stile);
    for(let j=0;j<6;j++)box(x,.8+j*.42,z,w.alongX?4:.12,.035,w.alongX?.12:4,'dark',rail);
  }else for(const offset of [-1.8,1.8])box(x+(w.alongX?offset:0),1.9,z+(w.alongX?0:offset),.075,2.3,.075,'dark',stile);
  posts.add(w,layout.relief.flat?undefined:layout.relief.plane(...insideOf(w)));
  box(x,w.h-.22,z,w.alongX?4:.32,.3,w.alongX?.32:4,'dark',rail);
  box(x,.8,z,w.alongX?4:.18,.07,w.alongX?.18:4,'dark',rail);
  if(w.twoSided){const bx=w.x-w.insideX*.19,bz=w.z-w.insideZ*.19;box(bx,1.7,bz,w.alongX?3.7:.06,2.8,w.alongX?.06:3.7,screen?'paper':'plaster');boards(bx-w.insideX*.075,bz-w.insideZ*.075,-w.insideX,-w.insideZ,4,0,.8,.32,variation+7);}
  // Small andon fixtures tuck into the existing wall face, away from doorways.
  if(!w.twoSided&&variation===1&&Math.abs(Math.round((w.x+w.z)/2))%5===0){
    // The former frame sat behind the .26 m facing, leaving a floating bright
    // rectangle. Mount the housing outside it, still inside player clearance.
    const px=w.x+w.insideX*.36,pz=w.z+w.insideZ*.36;
    const fx=px+w.insideX*.073,fz=pz+w.insideZ*.073;
    box(px,.16,pz,w.alongX?.46:.13,.15,w.alongX?.13:.46,'dark');
    box(px,.65,pz,w.alongX?.36:.12,.72,w.alongX?.12:.36,'light');
    for(const side of [-1,1])box(fx+(w.alongX?side*.19:0),.65,fz+(w.alongX?0:side*.19),.026,.82,.026,'dark');
    for(const y of [.45,.82])box(fx,y,fz,w.alongX?.36:.018,.018,w.alongX?.018:.36,'wood');
    for(const y of [.25,1.05])box(px,y,pz,w.alongX?.44:.16,.055,w.alongX?.16:.44,'dark');
    fixture(px+w.insideX*.18,.8,pz+w.insideZ*.18,'#ffd2a0',kit.floor,0,2.2);
  }
}

/** The timber posts shared by neighbouring bays. */
export function buildPosts(kit:Kit,posts:ReturnType<typeof createWallPostCollector>){
  const {box}=kit;
  // A post is as tall over its own foot as it is, whichever terraces it joins: it is judged by that, not by where it stands.
  for(const p of posts.values()){kit.level(p.from);box(p.x,(p.to-p.from)/2,p.z,.30,p.to-p.from,.30,'wood',ALL&~PY&~NY);}
  kit.level(0);
}

/** Sliding frames end at 3.41 m. Seal the remaining transom to the room ceiling;
 * a taller room must not expose the sky above its closed doorway. */
export function buildTransoms(kit:Kit){
  const {layout,hotel,mountain,parallel,circus,gothic,box}=kit;
  if(!circus)for(const d of layout.doors){
    // Some stages raise the cells of a room but not its own height: the beam must meet the lower of the two real ceilings.
    const side=(s:number)=>{const c=layout.grid.get(Math.round((d.x+(d.alongX?0:s*2))/4)+','+Math.round((d.z+(d.alongX?s*2:0))/4));return !c||c.kind==='field'&&!gothic&&kit.stage!=='abyss'?0:c.h;},drawn=hotel||parallel||mountain?0:Math.min(side(1),side(-1));
    const top=Math.max(drawn,...layout.rooms.filter(r=>(d.rooms??[d.room]).includes(r.id)).map(r=>r.h));
    const frameTop=hotel?3.1:parallel||mountain?2.93:3.40;if(top>frameTop+.01){kit.level(layout.land(d.x,d.z));box(d.x,(top+frameTop)/2,d.z,d.alongX?4:.30,top-frameTop,d.alongX?.30:4,parallel?'parallelPaint':gothic?'concrete':'dark');}
  }
  kit.level(0);
}

/** Counters, drums and basins that stand against the walls of their wing. */
export function buildWallFittings(kit:Kit){
  const {layout,hotel,mountain,parallel,circus,box,cylinder,block}=kit;
  for(const w of circus||parallel||mountain||hotel?[]:layout.walls){if(w.twoSided||Math.abs(Math.round((w.x+w.z)/2))%7!==0)continue;const x=w.x+w.insideX*.35,z=w.z+w.insideZ*.35,kind=w.kind;
    kit.stand(...insideOf(w));
    if(kind==='shop'){
      box(x,.52,z,w.alongX?2.8:.55,1.04,w.alongX?.55:2.8,'wood');block(x,z,w.alongX?2.8:.55,w.alongX?.55:2.8,1.04);
      for(let j=-2;j<=2;j++){const px=x+(w.alongX?j*.47:0),pz=z+(w.alongX?0:j*.47);cylinder(px,1.28,pz,.14,.42,'glass');cylinder(px,1.5,pz,.15,.035,'gold');box(px,1.1,pz,.2,.07,.2,(['candyRed','candyYellow','candyBlue','candyPink'] as const)[(j+2)%4]);}
    }else if(kind==='factory'||kind==='cistern'){
      cylinder(x,1.1,z,.28,2.2,'rust');cylinder(x,2.25,z,.31,.1,'steel');box(x,1.1,z,w.alongX?.8:.45,.12,w.alongX?.45:.8,'steel');block(x,z,.65,.65,2.3);
    }else if(kind==='bath'){
      box(x,.45,z,w.alongX?1.6:.5,.9,w.alongX?.5:1.6,'tile');box(x,.91,z,w.alongX?1.4:.42,.015,w.alongX?.42:1.4,'water');block(x,z,w.alongX?1.6:.5,w.alongX?.5:1.6,.93);
    }
  }
  kit.level(0);
}

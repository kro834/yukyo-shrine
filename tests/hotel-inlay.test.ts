import assert from 'node:assert/strict';
import test from 'node:test';
import {DIR} from '../app/corridor-plans.ts';
import {raiseHotelSides} from '../app/hotel/lanes.ts';
import {bayPen,PAPER} from '../app/hotel/pen.ts';
import {hotelPlan} from '../app/hotel/plan.ts';
import {hotelLeafBounds} from '../app/shrine-gameplay.ts';
import {layoutOf,raised} from './house-bench.ts';

void test('oak panels and brass meet both door casings without crossing the opening on either quality',()=>{
  const seed=1,layout=layoutOf('ultrareal',seed),{sides}=hotelPlan({layout,seed});
  for(const mobile of [false,true]){
    const modes=new Set<string>();
    for(const s of sides.values()){
      const real=s.role==='door';if(s.area!=='executive'||!real&&s.bay!=='suite')continue;
      const {cx,cz,dir}=s,[dx,dz]=DIR[dir],where=`${cx},${cz} facing ${dir}, ${s.mode}, mobile=${mobile}`;
      const door=layout.doors.find(d=>!d.floor&&d.x===cx*4+dx*2&&d.z===cz*4+dz*2);
      assert.equal(!!door,real,where);modes.add(s.mode);
      const {pieces,kit}=raised('ultrareal',seed,function*(kit){kit.stand(cx,cz);raiseHotelSides(kit,cx,cz);yield;},{mobile});
      const along=dx?2:0,across=dx?0:2,mid=(dx?cz:cx)*4,sign=dx||dz;
      const pen=bayPen(kit,cx,cz,dir,s),front=pen.at(0,0,0)[across],jamb=real?.82:1.14;
      // Read the pieces along this wall, from the face of the posts into the oak.
      const check=(material:string,y0:number,y1:number,limit:number)=>{
        const strips=pieces.filter(p=>p.material===material&&Math.abs(p.min[1]-y0)<.0001&&Math.abs(p.min[across]-front)<.15&&p.max[across]-p.min[across]<.1);
        assert.equal(strips.length,2,where+' '+material);
        strips.sort((a,b)=>a.min[along]-b.min[along]).forEach((p,i)=>{
          assert.ok(Math.abs(p.max[1]-y1)<.0001,where);
          assert.ok(Math.abs(p.min[along]-mid-(i?jamb:-2))<.0001&&Math.abs(p.max[along]-mid-(i?2:-jamb))<.0001,where);
          for(const edge of [p.min,p.max]){
            const depth=sign*(edge[across]-front);
            const low=material==='hotelPaper'?.05*pen.press:0;
            assert.ok(depth>low&&depth<limit*pen.press-.001,where+' '+material+' at depth '+depth);
          }
          if(door)for(const angle of [0,.5,1]){
            const leaf=hotelLeafBounds(door,angle);
            assert.ok(p.max[along]<(dx?leaf.minZ:leaf.minX)||p.min[along]>(dx?leaf.maxZ:leaf.maxX),where);
          }
        });
      };
      check('hotelPaper',.34,1.02,PAPER);check('hotelBrass',1.055,1.085,.05);
      if(!mobile)check('hotelBrass',.345,.357,.05);
    }
    assert.deepEqual([...modes].sort(),['deep','flat','lined','thin']);
  }
});

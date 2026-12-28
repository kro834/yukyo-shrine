import {BufferGeometry,CylinderGeometry,Float32BufferAttribute} from 'three';
import type {Kit} from '../../build-kit.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {bench,type P3} from '../joinery.ts';
import {box,flat,plan,ramp} from '../plan.ts';
import type {Placed,Plan,Skin} from '../types.ts';
import {Below,MOONLIT,SIDES,SUNK,WATER,bellRule,createPond,face,stick,under,type CourtView,type Flame,type Hours,type Paint,type Rgb} from '../water.ts';
import type {Court,CourtSite} from './court.ts';

/** The first court is four cells deep or five, as the plan of the house has it; everything is measured from its south
 * edge, because that is where the night begins. */
export const depth=(p:{plan:Plan})=>p.plan.rows.length;
/** South edge, north edge and middle of the platform in local metres. */
export const pondOf=(rows:number)=>({south:rows*2,north:-rows*2,mid:rows*2-10});
/** The way on the axis: in at the south, a square of 4.4 m on the way, out at the north. It lies under water, so it dips
 * by the hand that the pond stands below the boards. */
export function causeway(rows:number):Plan{
  const {south,north,mid}=pondOf(rows),lifts:Record<string,ReturnType<typeof flat>>={'2,0':ramp(3,SUNK,0)};
  for(let j=1;j<rows-1;j++)lifts['2,'+j]=flat(SUNK);lifts['2,'+(rows-1)]=ramp(3,0,SUNK);
  const banks=[1.5,-1.5].flatMap(x=>[box(x,(south+mid+2)/2,1,south-mid-2,.3),box(x,(north+mid-2)/2,1,mid-2-north,.3)]);
  return plan({rows:Array.from({length:rows},()=>'##o##'),mouths:[[2,0,3],[2,rows-1,1]],need:2,stub:0,turns:[0],outer:()=>'rail',lifts,boxes:banks});
}
/** The sunk slabs as the water draws them. */
export const wayOf=(rows:number)=>{const {south,north,mid}=pondOf(rows);return [[-.86,mid+2.2,.86,south-.45],[-2.2,mid-2.2,2.2,mid+2.2],[-.86,north+.45,.86,mid-2.2]] as const;};

/** Stone lip round the pond, the step into it at both ends, and the stakes with their rope: whatever of the way is not
 * under water. The rope is what stops a body; it must not look like a wall. */
export function* bank(kit:Kit,p:Placed,skin:Skin,trade:{stake:'wood'|'steel';line:'rope'|'steel';paper:boolean}){
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),{south,north,mid}=pondOf(depth(p)),{random}=skin,{stake,line}=trade;
  for(const z of [south-.16,north+.16])for(const x of [-8,-4,4,8])b.box(x,-.16,z,4,.32,.32,'stone',PY|(z>mid?NZ:PZ));
  for(const x of [-9.84,9.84])for(let z=north+2;z<south;z+=4)b.box(x,-.16,z,.32,.32,z===north+2||z===south-2?3.36:4,'stone',PY|(x<0?PX:NX));
  for(const [z,s] of [[south,-1],[north,1]] as const){b.box(0,-.17,z+s*.22,4,.26,.44,'stone',PY|(s<0?NZ:PZ));}
  b.done();yield;
  // Stakes lean a little, no two alike; the rope sags between them.
  const run=(x:number,z0:number,z1:number)=>{
    const n=Math.max(1,Math.round(Math.abs(z1-z0)/2)),heads:P3[]=[];
    for(let i=0;i<=n;i++){const z=z0+(z1-z0)*i/n,h=.40+.07*random(),dx=.05*(random()-.5),dz=.05*(random()-.5);heads.push([x+dx,h-.07,z+dz]);
      if(stake==='wood')b.geometry(stakeShape(h,skin.fine?5:4,dx,dz).translate(x,0,z),'wood');else{b.box(x,h/2-.2,z,.05,h+.4,.05,'steel');if(skin.fine)b.box(x,h,z,.09,.04,.09,'steel');}}
    for(let i=0;i<n;i++){const a=heads[i],c=heads[i+1],m=skin.fine?4:2,at=(t:number):P3=>[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-.17*4*t*(1-t),a[2]+(c[2]-a[2])*t];
      b.geometry(strand(Array.from({length:m+1},(_,k)=>at(k/m)),.019),line);
      if(trade.paper&&skin.fine&&i%2===0)shide(b,at(.5));}
  };
  for(const x of [-1.12,1.12]){run(x,south-.5,mid+2.3);run(x,mid-2.3,north+.5);}
  for(const s of [-1,1]){run(s*1.96,mid+2.05,mid-2.05);}
  b.done();
}
/** A cylinder whose underside is in the water. */
const footless=(g:CylinderGeometry,sides:number)=>{g.setIndex(Array.from(g.index!.array).slice(0,-sides*3));g.clearGroups();return g;};
/** Rope: three sides are enough for something two fingers thick. */
function strand(line:readonly P3[],r:number){
  const p:number[]=[],n:number[]=[],uv:number[]=[],index:number[]=[];let run=0;
  line.forEach((q,i)=>{const a=line[Math.max(0,i-1)],c=line[Math.min(line.length-1,i+1)],l=Math.hypot(c[0]-a[0],c[1]-a[1],c[2]-a[2]),t=[(c[0]-a[0])/l,(c[1]-a[1])/l,(c[2]-a[2])/l],flat=Math.hypot(t[0],t[2]),side=[-t[2]/flat,0,t[0]/flat],up=[side[1]*t[2]-side[2]*t[1],side[2]*t[0]-side[0]*t[2],side[0]*t[1]-side[1]*t[0]];
    if(i)run+=Math.hypot(q[0]-line[i-1][0],q[1]-line[i-1][1],q[2]-line[i-1][2]);
    for(let k=0;k<4;k++){const w=k*Math.PI*2/3+Math.PI/2,x=Math.cos(w),y=Math.sin(w),d=[0,1,2].map(j=>side[j]*x+up[j]*y);p.push(q[0]+d[0]*r,q[1]+d[1]*r,q[2]+d[2]*r);n.push(...d);uv.push(k*.04,run);if(i&&k<3){const o=i*4+k;index.push(o-4,o,o-3,o,o+1,o-3);}}});
  const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setAttribute('normal',new Float32BufferAttribute(n,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(index);return g;
}
const stakeShape=(h:number,sides:number,dx:number,dz:number)=>{const g=footless(new CylinderGeometry(.042,.052,h+.4,sides,1),sides).translate(0,h/2-.2,0),q=g.getAttribute('position');for(let i=0;i<q.count;i++){const t=(q.getY(i)+.2)/h;q.setX(i,q.getX(i)+dx*t);q.setZ(i,q.getZ(i)+dz*t);}g.computeVertexNormals();return g;};
/** Folded paper on the straw rope: four slips, each hung to the side of the last. */
function shide(b:ReturnType<typeof bench>,at:P3){
  for(const s of [1,-1]){let y=at[1]-.02,z=at[2]-.025*s;for(let i=0;i<3;i++){const w=.055,h=.075,a:P3=[at[0],y,z],c:P3=[at[0],y,z+w*s],d:P3=[at[0],y-h,z+w*s+.02*s],e:P3=[at[0],y-h,z+.02*s];
    if(s>0)b.quad('paper',a,c,d,e);else b.quad('paper',e,d,c,a);y-=h*.86;z+=.024*s;}}
}

// ---- 無い塔 ---------------------------------------------------------------------------------------------------------------
const RED:Rgb=[.33,.075,.040],PALE:Rgb=[.52,.47,.38],BOARD:Rgb=[.24,.135,.075],BARK:Rgb=[.075,.062,.052],OCHRE:Rgb=[.55,.33,.09],GREEN:Rgb=[.075,.12,.085],DOOR:Rgb=[.20,.060,.036],IRON:Rgb=[.16,.13,.075],FLAME:Rgb=[1.75,.76,.23];
type Storey={floor:number;/** half widths */body:number;eave:number;/** heights */head:number;low:number;top:number;/** first bell after which it is lit */bell:number};
/** After the pagoda of 室生寺, the smallest in the open air: 16 m over a body of 2.5 m. Beyond its finial it goes on,
 * dark, for three storeys more. */
export const STOREYS:readonly Storey[]=Array.from({length:8},(_,k)=>{
  if(k<5){const floor=k?3.9+2.45*(k-1):0,low=k?floor+1.65:3.05;return {floor,body:1.225-.12*k,eave:2.45-.165*k,head:low-.62,low,top:low+(k<4?.8:1.5),bell:0};}
  const n=k-5,floor=16.2+2.25*n;return {floor,body:.62-.07*n,eave:1.6-.16*n,head:floor+1.0,low:floor+1.45,top:floor+(n<2?2.25:2.45),bell:n+1};
});
const windows=(s:Storey):Flame[]=>SIDES.flatMap(f=>[-1,1].map(q=>{const [x,,z]=f(q*s.body*.66,s.body+.16,0);return [x,s.floor+(s.head-s.floor)*.55,z,[.42*s.body,.170*s.body,.050*s.body]] as const;}));
/** Curved eave: height at `u` −1…1 along it and `v` 0 at the eave, 1 at the ridge. */
const eaveLine=(s:Storey)=>(u:number,v:number)=>s.low+(s.top-s.low)*(v-.42*v*(1-v))+s.eave*.095*Math.pow(Math.abs(u),3.2)*(1-v)*(1-v);

function storey(b:Below,s:Storey,k:number,fine:boolean){
  // Thin members keep their sides only in the storey that hangs just under the visitor's feet.
  const dark=k>=5,rich=fine&&!dark,near=rich&&!k,burn:Hours=[s.bell,3],{body:w,floor:y0,head,low,eave:e}=s,line=eaveLine(s),paint=(rgb:Rgb,open=.25,more:Partial<Paint>={})=>b.use({rgb:dark?[rgb[0]*.45,rgb[1]*.45,rgb[2]*.45]:rgb,open,burn,...more});
  b.light(windows(s));const inner=(s.top-s.low)/(e/1.02)*(e-w)*.55,ceiling=low+inner;
  for(const f of SIDES){
    const third=w/3,sill=y0+(head-y0)*.26,lintel=y0+(head-y0)*.86;
    // ---- wall: three bays, windows left and right, a door between ----
    paint(PALE);if(dark&&!fine)face(b,f,-w,w,y0,head,w-.08);else for(const q of [-1,1]){face(b,f,q>0?third:-w,q>0?w:-third,y0,sill,w-.05);face(b,f,q>0?third:-w,q>0?w:-third,lintel,head,w-.05);}
    for(const q of [-1,1]){
      const u0=q>0?third:-w,u1=q>0?w:-third;paint(PALE,0,{glow:FLAME,lamp:.55});face(b,f,u0,u1,sill,lintel,w-.075);
      paint(GREEN,.2);const bars=rich?k?4:5:dark?fine?2:0:k<2?3:fine?2:0;for(let i=1;i<=bars;i++){const u=u0+(u1-u0)*(i/(bars+1)),t=rich?.016:.02;stick(b,f,u-t,u+t,sill,lintel,w-.075,w-.02,near?'fs':'f');}
      if(rich&&k<2){const m=(sill+lintel)/2;stick(b,f,u0,u1,m-.012,m+.012,w-.03,w-.012,'f');}
    }
    if(k===7){
      // The last door stands open after the third bell. Nobody is in it.
      paint(DOOR,.2,{show:[0,2]});face(b,f,-third,third,y0,lintel,w-.04);paint(PALE,0,{glow:[2.1,1.05,.42],lamp:.8,show:[3,3]});face(b,f,-third,third,y0,lintel,w-.30);
      paint(DOOR,.2,{show:[3,3]});for(const q of [-1,1])b.use({rgb:DOOR,open:.2,both:true,show:[3,3]}).quad(f(q*third,w,y0),f(q*third*1.5,w+third*.9,y0),f(q*third*1.5,w+third*.9,lintel),f(q*third,w,lintel));
    }else{
      paint(DOOR);face(b,f,-third,-.012,y0,lintel,w-.03);face(b,f,.012,third,y0,lintel,w-.03);
      if(!dark){paint(DOOR,0,{glow:[1.1,.45,.13]});face(b,f,-.012,.012,y0,lintel,w-.05);}
      if(near){paint(IRON);for(const q of [-1,1])for(const t of [.2,.8]){const h=y0+(lintel-y0)*t;stick(b,f,q>0?.02:-third*.8,q>0?third*.8:-.02,h-.022,h+.022,w-.03,w-.016,'f');}}
    }
    paint(PALE);face(b,f,-third,third,lintel,head,w-.05);face(b,f,-w,w,head,ceiling,w-.06);
    // ---- posts, sill, head beam, brackets ----
    paint(RED,.4);const r=.075-.007*Math.min(k,5);
    for(const u of [-w,-third,third,w])stick(b,f,u-r,u+r,y0,head,w-.06,w+r,Math.abs(u)===w||!near?'f':'fs');
    stick(b,f,-w-r,w+r,head-.10,head+.03,w-.05,w+r+.02,'fu');if(!dark)stick(b,f,-w,w,lintel-.03,lintel+.04,w-.05,w+.03,rich?'fu':'f');
    if(!dark)for(const u of [-w,-third,third,w]){
      const c=Math.abs(u)===w,t=.085-.006*k;stick(b,f,u-t,u+t,head+.03,head+.16,w-.05,w+t+.05,rich?k<2?'fus':'fu':'f');
      if(!rich)continue;
      if(k<4)stick(b,f,u-t*2.6,u+t*2.6,head+.16,head+.25,w-.02,w+.10,'fu');
      // 尾垂木: the lever that carries the eave, its nose cut square and painted.
      const o=w+(e-w)*.46;b.quad(f(u-.035,o,head+.22),f(u-.035,w,head+.36),f(u+.035,w,head+.36),f(u+.035,o,head+.22));
      if(k<2)for(const q of [-1,1])b.quad(...(q>0?[f(u+.035,o,head+.22),f(u+.035,w,head+.36),f(u+.035,w,head+.46),f(u+.035,o,head+.32)]:[f(u-.035,w,head+.36),f(u-.035,o,head+.22),f(u-.035,o,head+.32),f(u-.035,w,head+.46)]) as [P3,P3,P3,P3]);
      paint(OCHRE,.5);face(b,f,u-.035,u+.035,head+.22,head+.32,o);paint(RED,.4);if(c)continue;
    }
    // ---- eave: boards, rafters with painted ends, the thick cut edge of the bark ----
    const parts=rich?k?6:8:dark||k>1?2:4,at=(i:number)=>-1+2*i/parts;
    for(let i=0;i<parts;i++){const a=at(i),c=at(i+1);
      paint(BOARD,.1);b.quad(f(c*e*.97,e*.97,line(c,0)),f(a*e*.97,e*.97,line(a,0)),f(a*w,w,ceiling),f(c*w,w,ceiling));
      paint(BARK,1);b.quad(f(a*e,e,line(a,0)-.02),f(c*e,e,line(c,0)-.02),f(c*e,e,line(c,0)+.17),f(a*e,e,line(a,0)+.17));
      if(rich&&k<3){paint(RED,.6);b.quad(f(a*e*.985,e*.985,line(a,0)-.075),f(c*e*.985,e*.985,line(c,0)-.075),f(c*e*.985,e*.985,line(c,0)-.02),f(a*e*.985,e*.985,line(a,0)-.02));}}
    if(rich){
      const n=Math.round(2*e/(k?.31:.27));
      for(let i=0;i<=n;i++){
        const u=(-1+2*i/n)*(e-.09),t=.024,from=Math.max(w,Math.abs(u)),share=(e-from)/(e-w),lo=line(u/e,0)-.07,hi=lo+(ceiling-.05-lo)*share;if(e-from<.22)continue;
        paint(RED,.1);b.quad(f(u+t,e*.95,lo),f(u-t,e*.95,lo),f(u-t,from,hi),f(u+t,from,hi));
        if(near){b.quad(f(u-t,from,hi),f(u-t,e*.95,lo),f(u-t,e*.95,lo+.055),f(u-t,from,hi+.055));b.quad(f(u+t,e*.95,lo),f(u+t,from,hi),f(u+t,from,hi+.055),f(u+t,e*.95,lo+.055));}
        paint(OCHRE,.7);face(b,f,u-t,u+t,lo,lo+.055,e*.95);
      }
    }
    // The eye stands below the slopes: the lowest shows from across the pond, the others only close holes for a mirror.
    if(fine?!dark:!k){
      const rows=near?3:1,across=near?8:k?2:4,in_=k===4||k===7?0:STOREYS[k+1].body+.1,half=(v:number)=>e+(in_-e)*v;paint(BARK,1);
      for(let i=0;i<rows;i++)for(let j=0;j<across;j++){const v0=i/rows,v1=(i+1)/rows,a=-1+2*j/across,c=a+2/across,q=(u:number,v:number)=>f(u*half(v),half(v),line(u,v)+.17*(1-v));b.quad(q(a,v0),q(c,v0),q(c,v1),q(a,v1));}
    }
    // ---- balcony ----
    if(k&&!dark){
      const o=w+.30,h=y0+.36;paint(RED,.7);stick(b,f,-o,o,y0-.10,y0-.02,w,o,'fu');stick(b,f,-o-.1,o+.1,h-.02,h+.025,o-.045,o,rich?'fu':'f');if(!rich)continue;
      stick(b,f,-o,o,y0+.13,y0+.16,o-.035,o-.005,'fu');for(const u of [-o+.02,-third,third,o-.02])stick(b,f,u-.022,u+.022,y0-.02,h,o-.045,o,'f');
    }
  }
}
/** 相輪 of iron: a stem, nine rings that shrink, water flame and jewel. */
function finial(b:Below,y:number,fine:boolean){
  b.light([]).use({rgb:IRON,open:1});
  for(const f of SIDES){stick(b,f,-.24,.24,y-.10,y+.10,0,.24,'fu');stick(b,f,-.028,.028,y+.10,y+1.62,0,.028,'f');
    for(let i=0;i<(fine?9:5);i++){const h=y+.30+i*(fine?.105:.19),r=.185-.0085*i*(fine?1:1.8);stick(b,f,-r,r,h,h+.030,r*.55,r,fine?'fu':'f');}
    for(const [h,r] of [[1.30,.10],[1.42,.13],[1.52,.07]] as const)stick(b,f,-r,r,y+h,y+h+.07,0,r,fine?'fu':'f');}
}
/** What one sees standing on the slabs, straight down through the ground floor: a lit room without a floor. */
function room(b:Below){
  const s=STOREYS[0],w=s.body-.10,h=s.head-.04;b.light([[0,1.62,0,[.62,.27,.085]]]);
  for(const f of SIDES){b.use({rgb:PALE});b.quad(f(w,w,0),f(-w,w,0),f(-w,w,h),f(w,w,h));b.use({rgb:RED});stick(b,f,-w,w,h-.09,h,w-.30,w-.21,'fu');b.quad(f(w,w-.02,.62),f(-w,w-.02,.62),f(-w,w-.02,.72),f(w,w-.02,.72));}
  b.use({rgb:BOARD});for(let i=0;i<3;i++)for(let j=0;j<3;j++){const a=-w+2*w*i/3+.025,c=-w+2*w*j/3+.025,d=2*w/3-.05;under(b,SIDES[0],a,a+d,c,c+d,h);}
  b.use({rgb:RED});under(b,SIDES[0],-w,w,-w,w,h+.03);
  b.use({rgb:PALE,glow:[2.3,1.12,.40],lamp:1});for(const f of SIDES)stick(b,f,-.13,.13,1.45,1.80,0,.13,'f');under(b,SIDES[0],-.13,.13,-.13,.13,1.45);
}
/** The galleries round the pond, upside down as well, or the tower would hang in a hole. Dark, one paper wall in six lit. */
export function reflectedGallery(b:Below,rows:number,random:()=>number,fine=true){
  const {south}=pondOf(rows),wood:Rgb=[.10,.070,.052],lip=-WATER;b.light([]);
  SIDES.forEach((f,i)=>{
    const deep=i&1?10:south,long=i&1?south:10;
    for(let u=-long;u<long-.1;u+=4){
      b.use({rgb:wood,open:.5});face(b,f,u,u+4,lip,lip+1.1,-deep);stick(b,f,u-.09,u+.09,lip+1.1,lip+3.3,-deep-.18,-deep,'f');stick(b,f,u,u+4,lip+3.05,lip+3.35,-deep-.18,-deep,'f');
      b.use({rgb:[.055,.058,.066],open:1});face(b,f,u,u+4,lip+2.98,lip+3.16,-deep+.9);b.quad(f(u,-deep+.9,lip+3.16),f(u+4,-deep+.9,lip+3.16),f(u+4,-deep-2,lip+4.5),f(u,-deep-2,lip+4.5));
      b.use({rgb:wood,open:0});under(b,f,u,u+4,-deep-.1,-deep+.9,lip+3.0);
      const lit=random()<.17;b.use(lit?{rgb:wood,glow:[.155,.068,.022]}:{rgb:[.07,.052,.040],open:0});face(b,f,u,u+4,lip+.2,lip+3.3,-deep-3.8);
      if(lit&&fine){b.use({rgb:[.03,.02,.015]});for(let k=1;k<6;k++)stick(b,f,u+k*.667-.025,u+k*.667+.025,lip+.2,lip+2.6,-deep-3.8,-deep-3.75,'f');}
    }
  });
}
/** All of it, a storey at a time. */
export function* hangTower(rows:number,skin:Pick<Skin,'fine'|'random'>):Generator<void,Below>{
  const b=new Below(true,MOONLIT,skin.random),{mid}=pondOf(rows),own=b.quad.bind(b);
  reflectedGallery(b,rows,skin.random,skin.fine);yield;
  // The tower is drawn about its own middle and set down under the platform.
  b.quad=(a,c,d,e)=>own([a[0],a[1],a[2]+mid],[c[0],c[1],c[2]+mid],[d[0],d[1],d[2]+mid],[e[0],e[1],e[2]+mid]);
  for(let k=0;k<STOREYS.length;k++){storey(b,STOREYS[k],k,skin.fine);yield;}
  finial(b,STOREYS[4].top,skin.fine);room(b);return b;
}
/** Seventeen stones on which nothing stands. Their heads are dry; the posts that belong on them go down from here. */
function* stones(kit:Kit,p:Placed,skin:Skin){
  yield* bank(kit,p,skin,{stake:'wood',line:'rope',paper:true});
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),{mid,south}=pondOf(depth(p)),w=STOREYS[0].body,at=[-w,-w/3,w/3,w];
  for(const [x,z] of [...at.flatMap(x=>at.map(z=>[x,z] as const)),[0,0] as const]){
    const r=x||z?.15:.20,h=.045+.02*skin.random(),n=skin.fine?8:5,g=footless(new CylinderGeometry(r*.86,r*1.15,h+.16,n,1),n).rotateY(skin.random()*3).translate(x,WATER+h/2-.08,mid+z);b.geometry(g,'stone');}
  // One lamp at the head of the way, on a post like the stakes.
  const lx=-1.62,lz=south-.30;b.box(lx,.70,lz,.09,1.72,.09,'wood');b.beam([lx-.10,1.60,lz],[lx+.44,1.60,lz],.06,.07,'wood');b.box(lx+.30,1.52,lz,.02,.12,.02,'steel');b.box(lx+.30,1.44,lz,.27,.04,.27,'wood');b.box(lx+.30,1.24,lz,.22,.36,.22,'light',ALL&~(PY|NY));b.box(lx+.30,1.04,lz,.25,.035,.25,'wood');b.fixture(lx+.30,1.25,lz,'#ffb066',3);b.done();
}
const tower:Court={
  name:'無い塔',plan:causeway(4),plans:[causeway(5),causeway(4)],top:3,tris:{high:8000,phone:3200,crown:0},
  mark:['............','.##########.','....####....','...######...','.....##.....','...######...','....####....','.....##.....','....####....','.....##.....','.....##.....','......#.....'],
  build:stones,rule:bellRule,
  *view(o:CourtSite):Generator<void,CourtView>{
    const rows=depth(o.placed),{south,north}=pondOf(rows),b=yield* hangTower(rows,o);
    return createPond({...o,look:'mirror',below:b.build(),half:10,south,north,way:wayOf(rows),tint:[.0015,.0024,.0037],deep:[0,0,0],thick:0,shine:[.058,.082,.125],moon:1});
  },
};
export default tower;

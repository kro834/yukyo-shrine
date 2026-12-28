// 木組: the shared joinery of every structure. Beams, bracket sets, curved roofs, lattices, finials.
// Pure geometry against the build kit; nothing here keeps state between two calls of a builder.
import * as THREE from 'three';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {pieceHash,plankCrop} from '../timber-crop.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

export type P3=readonly [number,number,number];
export type Grain=readonly [P3,P3];
/** Longest side of a member. Two tiles and more would count as landscape, and landscape is never hidden. */
export const LONGEST=7.9;
const REACH=8,TILE=4,OVER_WALLS=4.5;

/** How a loose quad takes its material: one photographed plank, a lacquered length, or whatever the kit does with it. */
type Coat='plank'|'lacquer'|'kit';
/** Loose quads of one material, handed to the batch in pieces small enough for sight to hide them singly. */
class Pile{
  private p:number[]=[];private n:number[]=[];private t:number[]=[];private i:number[]=[];
  private x1=Infinity;private x2=-Infinity;private z1=Infinity;private z2=-Infinity;
  readonly kit:Kit;readonly key:MaterialKey;readonly coat:Coat;
  constructor(kit:Kit,key:MaterialKey,coat:Coat){this.kit=kit;this.key=key;this.coat=coat;}
  /** `flip`: the bench is a mirror image, so the same corners run the other way round. */
  quad(a:P3,b:P3,c:P3,d:P3,g:Grain,flip:boolean){
    const x1=Math.min(a[0],b[0],c[0],d[0]),x2=Math.max(a[0],b[0],c[0],d[0]),z1=Math.min(a[2],b[2],c[2],d[2]),z2=Math.max(a[2],b[2],c[2],d[2]);
    if(Math.max(x2,this.x2)-Math.min(x1,this.x1)>REACH||Math.max(z2,this.z2)-Math.min(z1,this.z1)>REACH)this.flush();
    this.x1=Math.min(this.x1,x1);this.x2=Math.max(this.x2,x2);this.z1=Math.min(this.z1,z1);this.z2=Math.max(this.z2,z2);
    // The diagonals, not two sides: a quad that ends in a point still has a normal.
    const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2],s=flip?-1:1;
    let nx=(uy*vz-uz*vy)*s,ny=(uz*vx-ux*vz)*s,nz=(ux*vy-uy*vx)*s;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    let gx=g[1][0]-g[0][0],gy=g[1][1]-g[0][1],gz=g[1][2]-g[0][2];const gl=Math.hypot(gx,gy,gz)||1;gx/=gl;gy/=gl;gz/=gl;
    const seed=pieceHash(g[0][0],g[0][1],g[0][2]),[low,high]=plankCrop(seed*7.31%1),reach=Math.min(.86,Math.max(.12,gl*.3)),start=.05+seed*(.90-reach);
    for(const q of [a,b,c,d]){
      this.p.push(q[0],q[1],q[2]);this.n.push(nx,ny,nz);
      const along=(q[0]-g[0][0])*gx+(q[1]-g[0][1])*gy+(q[2]-g[0][2])*gz,ex=q[0]-a[0],ey=q[1]-a[1],ez=q[2]-a[2],e=ex*gx+ey*gy+ez*gz,side=Math.hypot(ex-gx*e,ey-gy*e,ez-gz*e);
      // One board of the photograph per member, never across its dark end seams.
      if(this.coat==='plank')this.t.push(start+reach*Math.max(0,Math.min(1,along/gl)),low+Math.min(high-low,side/1.5));
      else if(this.coat==='lacquer')this.t.push(.40+seed*.1+side*.3,along/2.5);
      else this.t.push(side/2.2,along/2.2);
    }
    const o=this.p.length/3-4;if(flip)this.i.push(o,o+2,o+1,o,o+3,o+2);else this.i.push(o,o+1,o+2,o,o+2,o+3);
  }
  flush(){
    if(this.i.length){const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.t,2));g.setIndex(this.i);
      if(this.coat!=='kit')g.userData.surfaceUV='authored';this.kit.add(g,this.key);}
    this.p=[];this.n=[];this.t=[];this.i=[];this.x1=this.z1=Infinity;this.x2=this.z2=-Infinity;
  }
}

export type RoofSpec={/** half width and height of the eave */e:number;ye:number;/** the same of its inner end, 0 for a pyramid */i:number;yi:number;/** half width of the wall below */wall:number;
  lift:number;sag:number;courses:number;across:number;/** distance of the rafters; from 1.5 on there are none, and the eave is one plain board */pitch:number;skin:MaterialKey;timber:MaterialKey;edge:MaterialKey;rafter?:readonly [w:number,h:number];
  /** overlapping courses; false saves two fifths of the skin where nobody comes near */laps?:boolean;/** boards from the wall inwards, or the sky shows through over the brackets */ceiling?:boolean;
  /** height of the boarded underside at the wall, where it lies flatter than the skin (野屋根); by default it follows the skin */under?:number};

/** A carpenter's table: local metres round the centre of the footprint. `turn` as everywhere in the plans: from 4 on
 * mirrored x → −x first, then so many quarter turns (x,z) → (−z,x). */
export function bench(kit:Kit,x:number,z:number,turn=0){
  const t=((turn%4)+4)%4,c=[1,0,-1,0][t],s=[0,1,0,-1][t],flip=turn>=4,m=flip?-1:1,fine=!kit.mobile;
  const at=(p:P3):P3=>[x+c*m*p[0]-s*p[2],p[1],z+s*m*p[0]+c*p[2]];
  const ring=[PX,PZ,NX,NZ],faces=(f:number)=>{let out=f&(PY|NY);ring.forEach((b,i)=>{if(f&b)out|=ring[((flip&&!(i&1)?i+2:i)+t)%4];});return out;};
  const coat=(key:MaterialKey):Coat=>key==='wood'&&!kit.hotel&&!kit.parallel||key==='dark'&&!kit.hotel&&!kit.parallel&&!kit.mountain?'plank':key==='red'&&!kit.hotel&&!kit.parallel&&!kit.mountain?'lacquer':'kit';
  const piles=new Map<string,Pile>();
  const pile=(key:MaterialKey,a:P3,b:P3,d:P3,e:P3)=>{
    const id=key+Math.floor((a[0]+d[0])/2/TILE)+','+Math.floor((a[2]+d[2])/2/TILE)+(Math.max(a[1],b[1],d[1],e[1])>OVER_WALLS?'t':'');
    let q=piles.get(id);if(!q)piles.set(id,q=new Pile(kit,key,coat(key)));return q;
  };
  /** Corners anticlockwise as seen from the visible side; `grain` runs along the fibre, by default from a to b. */
  const quad=(key:MaterialKey,a:P3,b:P3,d:P3,e:P3,grain?:Grain)=>{
    const wide=Math.max(Math.hypot(b[0]-a[0],b[2]-a[2]),Math.hypot(d[0]-e[0],d[2]-e[2])),deep=Math.max(Math.hypot(e[0]-a[0],e[2]-a[2]),Math.hypot(d[0]-b[0],d[2]-b[2])),mid=(p:P3,q:P3):P3=>[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];
    if(wide>LONGEST&&wide>=deep){const p=mid(a,b),q=mid(e,d);quad(key,a,p,q,e,grain);quad(key,p,b,d,q,grain);return;}
    if(deep>LONGEST){const p=mid(b,d),q=mid(a,e);quad(key,a,b,p,q,grain);quad(key,q,p,d,e,grain);return;}
    const A=at(a),B=at(b),D=at(d),E=at(e);pile(key,A,B,D,E).quad(A,B,D,E,grain?[at(grain[0]),at(grain[1])]:[A,B],flip);
  };
  /** Upright box about its centre, y in the world. Faces are named in local directions. */
  const box=(px:number,y:number,pz:number,w:number,h:number,d:number,key:MaterialKey,f=ALL)=>{const p=at([px,y,pz]);kit.box(p[0],y,p[2],t&1?d:w,h,t&1?w:d,key,faces(f));};
  /** A straight member from p to q (centre lines), w wide and h high; its ends are cut plumb, as a rafter's are.
   * `top`, `under`: false for the face that lies against something. */
  const beam=(p:P3,q:P3,w:number,h:number,key:MaterialKey,ends=true,top=true,under=true)=>{
    const dx=q[0]-p[0],dz=q[2]-p[2],l=Math.hypot(dx,dz);
    if(l<.01){box(p[0],(p[1]+q[1])/2,p[2],w,Math.abs(q[1]-p[1]),h,key,ALL&~(ends?0:PY|NY));return;}
    if(l>LONGEST){const mid:P3=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];beam(p,mid,w,h,key,ends,top,under);beam(mid,q,w,h,key,ends,top,under);return;}
    // A level member along an axis goes in as a box: only boxes have a worn arris.
    const alongX=Math.abs(dz)<1e-4,skip=(top?0:PY)|(under?0:NY);
    if(q[1]===p[1]&&alongX){box((p[0]+q[0])/2,p[1],p[2],l,h,w,key,ALL&~skip&~(ends?0:PX|NX));return;}
    if(q[1]===p[1]&&Math.abs(dx)<1e-4){box(p[0],p[1],(p[2]+q[2])/2,w,h,l,key,ALL&~skip&~(ends?0:PZ|NZ));return;}
    const ox=-dz/l*w/2,oz=dx/l*w/2,v=(e:P3,a:number,b:number):P3=>[e[0]+ox*a,e[1]+h/2*b,e[2]+oz*a],g:Grain=[p,q];
    quad(key,v(p,1,-1),v(q,1,-1),v(q,1,1),v(p,1,1),g);quad(key,v(q,-1,-1),v(p,-1,-1),v(p,-1,1),v(q,-1,1),g);
    if(under)quad(key,v(p,-1,-1),v(q,-1,-1),v(q,1,-1),v(p,1,-1),g);if(top)quad(key,v(p,1,1),v(q,1,1),v(q,-1,1),v(p,-1,1),g);
    if(ends){if(top)quad(key,v(p,-1,-1),v(p,1,-1),v(p,1,1),v(p,-1,1));quad(key,v(q,1,-1),v(q,-1,-1),v(q,-1,1),v(q,1,1));}
  };
  /** Any other geometry, given in local metres. It is used up. */
  const geometry=(g:THREE.BufferGeometry,key:MaterialKey)=>{
    if(flip){g.scale(-1,1,1);if(!g.index)g.setIndex(Array.from({length:g.getAttribute('position').count},(_,k)=>k));const i=g.index!;for(let k=0;k<i.count;k+=3){const a=i.getX(k);i.setX(k,i.getX(k+1));i.setX(k+1,a);}}
    g.rotateY(-t*Math.PI/2);g.translate(x,0,z);kit.add(g,key);
  };
  const turned=(points:readonly (readonly [r:number,y:number])[],sides:number)=>new THREE.LatheGeometry(points.map(([r,h])=>new THREE.Vector2(r,h)),sides);
  /** Round or n-sided post with 粽 (the narrowing at head and foot) and its stone. */
  const post=(px:number,pz:number,y0:number,y1:number,r:number,key:MaterialKey,stone=true,sides=10)=>{
    const h=y1-y0,e=Math.min(.22,h*.12);if(!stone){geometry(new THREE.CylinderGeometry(r,r,h,sides,1,true).translate(px,y0+h/2,pz),key);return;}
    geometry(turned([[r*.88,y0],[r,y0+e],[r,y1-e],[r*.82,y1]],sides).translate(px,0,pz),key);
    geometry(new THREE.CylinderGeometry(r*1.35,r*1.7,.12,8,1,true).translate(px,y0+.02,pz),'stone');
  };
  /** Square post that leans (四方転び): its ends are cut level. */
  const leg=(p:P3,q:P3,w:number,key:MaterialKey)=>{
    const a=w/2,ring=(e:P3):P3[]=>[[e[0]-a,e[1],e[2]+a],[e[0]+a,e[1],e[2]+a],[e[0]+a,e[1],e[2]-a],[e[0]-a,e[1],e[2]-a]],lo=ring(p),hi=ring(q);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(key,lo[i],lo[j],hi[j],hi[i],[p,q]);}
  };
  /** Bearing block (斗): straight above, drawn in below. `simple` leaves out the straight part. */
  const block=(px:number,y:number,pz:number,w:number,h:number,key:MaterialKey,simple=false)=>{
    const a=w/2,b=w*.34,level=(v:number,yy:number):P3[]=>[[px-v,yy,pz+v],[px+v,yy,pz+v],[px+v,yy,pz-v],[px-v,yy,pz-v]],lo=level(b,y),hi=level(a,y+h),mid=simple?hi:level(a,y+h*.42);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(key,lo[i],lo[j],mid[j],mid[i]);if(!simple)quad(key,mid[i],mid[j],hi[j],hi[i]);}
  };
  /** Boat-shaped bracket arm (肘木): the underside rises to both ends, three quads instead of a carved curve. */
  const arm=(px:number,y:number,pz:number,dx:number,dz:number,len:number,w:number,h:number,key:MaterialKey)=>{
    const n=len/2,k=len*.28,a=w/2,mid=y+h*.55,o=y+h,e=(u:number,yy:number,v:number):P3=>[px+dx*u-dz*v,yy,pz+dz*u+dx*v],g:Grain=[e(-n,y,0),e(n,y,0)];
    for(const side of [a,-a]){const f=(u:number,yy:number)=>e(u*Math.sign(side),yy,side);
      quad(key,f(-k,y),f(k,y),f(k,o),f(-k,o),g);quad(key,f(k,y),f(n,mid),f(n,o),f(k,o),g);quad(key,f(-n,mid),f(-k,y),f(-k,o),f(-n,o),g);}
    quad(key,e(-k,y,-a),e(k,y,-a),e(k,y,a),e(-k,y,a),g);quad(key,e(k,y,-a),e(n,mid,-a),e(n,mid,a),e(k,y,a),g);quad(key,e(-n,mid,-a),e(-k,y,-a),e(-k,y,a),e(-n,mid,a),g);
    quad(key,e(n,mid,a),e(n,mid,-a),e(n,o,-a),e(n,o,a));quad(key,e(-n,mid,-a),e(-n,mid,a),e(-n,o,a),e(-n,o,-a));
  };
  /** 平三斗 and, with steps, 出組: `nx,nz` point out of the wall. Returns the height on top. A phone gets the outline only. */
  const bracket=(px:number,y:number,pz:number,nx:number,nz:number,size:number,steps:number,key:MaterialKey)=>{
    const top=y+size*(.55+.7*(steps+1));if(!fine){block(px,y,pz,size*1.5,top-y,key,true);return top;}
    block(px,y,pz,size*.95,size*.55,key,steps===0);let h=y+size*.55;
    for(let i=0;i<=steps;i++){const o=i*size*.75,ax=px+nx*o,az=pz+nz*o,len=size*2.6;
      arm(ax,h,az,-nz,nx,len,size*.3,size*.4,key);if(i<steps)arm(px+nx*(o+size*.3),h,pz+nz*(o+size*.3),nx,nz,size*2,size*.3,size*.4,key);
      h+=size*.4;for(const u of [-1,0,1])block(ax-nz*u*len*.4,h,az+nx*u*len*.4,size*.5,size*.3,key,true);h+=size*.3;}
    return top;
  };
  /** Square roof with a concave slope (反り) and corners that rise (隅反り). Everything a visitor sees from below is there:
   * doubled eave boards, boarded underside, rafters, hip rafters. A phone gets four by two and no rafters. */
  const roof=(o:RoofSpec)=>{
    const courses=fine?o.courses:Math.min(2,o.courses),across=fine?o.across:Math.min(4,o.across),laps=fine&&o.laps!==false,near=fine&&o.pitch<1.5;
    const rise=o.yi-o.ye,half=(v:number)=>o.e+(o.i-o.e)*v,vw=(o.e-o.wall)/(o.e-o.i);
    // v runs from the eave to the ridge, u from −1 to 1 along the eave.
    const y=(u:number,v:number)=>o.ye+rise*(v-o.sag*4*v*(1-v)*(1-v*.35))+o.lift*Math.pow(Math.abs(u),3.2)*(1-v)*(1-v);
    const below=(u:number,v:number)=>{if(o.under===undefined)return y(u,v);const w=v/vw;return o.ye+(o.under-o.ye)*w+o.lift*Math.pow(Math.abs(u),3.2)*(1-w)*(1-w);};
    for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]] as const){
      const f=(u:number,out:number,yy:number):P3=>[a*u+b*out,yy,-b*u+a*out];
      for(let r=0;r<courses;r++){const v0=r/courses,v1=(r+1)/courses,h0=half(v0),h1=half(v1),lap=laps?.035:0;
        for(let k=0;k<across;k++){const u0=-1+2*k/across,u1=-1+2*(k+1)/across,p=f(u0*h0,h0,y(u0,v0)+lap),q=f(u1*h0,h0,y(u1,v0)+lap),n=f(u1*h1,h1,y(u1,v1)),d=f(u0*h1,h1,y(u0,v1));
          quad(o.skin,p,q,n,d,[p,d]);if(r&&laps)quad(o.skin,f(u0*h0,h0,y(u0,v0)),f(u1*h0,h0,y(u1,v0)),q,p);}}
      for(let k=0;k<across;k++){const u0=-1+2*k/across,u1=-1+2*(k+1)/across;
        // 茅負 and 裏甲: two boards that follow the lifted eave. Where there are no rafters nobody is near enough to see two.
        for(const [out,top,bot] of near?[[o.e,.035,-.07],[o.e-.10,-.07,-.17]]:[[o.e,.035,-.15]]){quad(o.edge,f(u0*out,out,y(u0,0)+bot),f(u1*out,out,y(u1,0)+bot),f(u1*out,out,y(u1,0)+top),f(u0*out,out,y(u0,0)+top));
          if(near)quad(o.edge,f(u1*out,out,y(u1,0)+bot),f(u0*out,out,y(u0,0)+bot),f(u0*(out-.12),out-.12,y(u0,0)+bot),f(u1*(out-.12),out-.12,y(u1,0)+bot));}
        // 化粧裏板, the boarded underside between eave and wall.
        const n=o.e-(near?.12:0);quad(o.timber,f(u1*n,n,y(u1,0)-.10),f(u0*n,n,y(u0,0)-.10),f(u0*o.wall,o.wall,below(u0*.4,vw)-.12),f(u1*o.wall,o.wall,below(u1*.4,vw)-.12));}
      if(o.ceiling!==false){const n=Math.max(0,o.wall-.62),h=below(0,vw)-.13;quad(o.timber,f(o.wall,o.wall,h),f(-o.wall,o.wall,h),f(-n,n,h),f(n,n,h));}
      // 垂木 parallel to the slope; those of the corner bay die against the hip rafter.
      const n=Math.max(2,Math.round(2*o.e/o.pitch)),[rw,rh]=o.rafter??[.07,.09];
      if(near)for(let k=0;k<=n;k++){const u=(-1+2*k/n)*(o.e-.16),inner=Math.max(o.wall,Math.abs(u));if(o.e-inner<.3)continue;const vi=(o.e-inner)/(o.e-o.i),un=u/o.e;
        beam(f(u,inner,below(un*.4*(vi/vw)+un*(1-vi/vw),vi)-.12-rh/2),f(u,o.e-.14,y(un,0)-.10-rh/2),rw,rh,o.timber,true,false);}
      // 隅木 below, 隅棟 above.
      beam(f(o.wall,o.wall,below(.4,vw)-.26),f(o.e-.05,o.e-.05,y(1,0)-.20),.14,.2,o.timber);
      for(let r=0;r<courses;r++){const v0=r/courses,v1=(r+1)/courses;beam(f(half(v0)-.02,half(v0)-.02,y(1,v0)+.09),f(half(v1)-.02,half(v1)-.02,y(1,v1)+.09),.17,.20,o.edge,r===0,true,r===0);}
    }
  };
  /** Upright bars (連子, 格子) between two sloping lines, set on edge so that each catches light on two faces.
   * `out`: backed by paper, only the outer faces exist. */
  const lattice=(p:P3,q:P3,h:number,pitch:number,bar:number,key:MaterialKey,out=false)=>{
    const l=Math.hypot(q[0]-p[0],q[2]-p[2]),n=Math.max(1,Math.round(l/pitch)),dx=(q[0]-p[0])/l,dz=(q[2]-p[2])/l,b=bar/2,side=Math.sign(-dz*p[0]+dx*p[2])||1;
    for(let i=1;i<n;i++){const f=i/n,cx=p[0]+(q[0]-p[0])*f,cz=p[2]+(q[2]-p[2])*f,y0=p[1]+(q[1]-p[1])*f,y1=y0+h;
      const corners=[[cx-dx*b,cz-dz*b],[cx+dz*b,cz-dx*b],[cx+dx*b,cz+dz*b],[cx-dz*b,cz+dx*b]];
      for(let k=0;k<4;k++){const a=corners[k],e=corners[(k+1)%4];if(out&&((a[0]+e[0]-2*cx)*-dz+(a[1]+e[1]-2*cz)*dx)*side<0)continue;quad(key,[e[0],y0,e[1]],[a[0],y0,a[1]],[a[0],y1,a[1]],[e[0],y1,e[1]],[[a[0],y0,a[1]],[a[0],y1,a[1]]]);}}
  };
  /** Upright panel between two sloping lines, seen from both sides; h0 and h1 its heights at p and q. */
  const panel=(p:P3,q:P3,h0:number,h1:number,thick:number,key:MaterialKey,rim=true)=>{
    const l=Math.hypot(q[0]-p[0],q[2]-p[2]),ox=-(q[2]-p[2])/l*thick/2,oz=(q[0]-p[0])/l*thick/2,e=(a:P3,side:number,h:number):P3=>[a[0]+ox*side,a[1]+h,a[2]+oz*side],up:Grain=[p,[p[0],p[1]+Math.max(1,h0),p[2]]];
    quad(key,e(p,1,0),e(q,1,0),e(q,1,h1),e(p,1,h0),up);quad(key,e(q,-1,0),e(p,-1,0),e(p,-1,h0),e(q,-1,h1),up);
    if(rim){quad(key,e(p,1,h0),e(q,1,h1),e(q,-1,h1),e(p,-1,h0));quad(key,e(p,-1,0),e(q,-1,0),e(q,1,0),e(p,1,0));}
  };
  /** A turned piece about an upright axis; radii and heights over `y`, from the foot up. */
  const lathe=(points:readonly (readonly [number,number])[],y:number,key:MaterialKey,sides=12,px=0,pz=0)=>geometry(turned(points,sides).translate(px,y,pz),key);
  /** 露盤, 伏鉢 and 宝珠. */
  const hoju=(y:number,k=1)=>{box(0,y+.15*k,0,.8*k,.3*k,.8*k,'dark');lathe([[.36,.3],[.34,.46],[.2,.58],[.12,.62],[.1,.8],[.26,.86],[.33,1.02],[.3,1.2],[.16,1.4],[.04,1.6],[0,1.7]].map(([r,h])=>[r*k,h*k] as const),y,'gold',fine?12:7);};
  /** 相輪: nine rings, flame and jewel as one turned piece. */
  const sorin=(y:number,k=1)=>{box(0,y+.16*k,0,.95*k,.32*k,.95*k,'dark');const p:[number,number][]=[[.42,.32],[.40,.5],[.26,.64],[.44,.72],[.08,.78],[.07,1.0]];
    for(let i=0;i<9;i++){const h=1.05+i*.36,r=.47-i*.022;p.push([.07,h],[r-.05,h+.03],[r,h+.09],[r-.05,h+.15],[.07,h+.18]);}
    p.push([.06,4.45],[.2,4.75],[.27,5.05],[.12,5.45],[.06,5.5],[.17,5.66],[.17,5.82],[.05,6.05],[0,6.2]);lathe(p.map(([r,h])=>[r*k,h*k] as const),y,'gold',fine?9:6);};
  /** 風鐸 under a corner. */
  const futaku=(px:number,y:number,pz:number)=>{geometry(new THREE.CylinderGeometry(.055,.10,.22,6,1,true).translate(px,y-.2,pz),'gold');beam([px-.008,y-.02,pz],[px+.008,y-.02,pz],.012,.16,'dark',false,false);};
  /** A lamp of the baked field. The field has three layers by world height, so the storey follows from y. `name`: for a
   * lamp that a rule turns up or down later. */
  const fixture=(px:number,y:number,pz:number,color:string,power=7,name?:string)=>{
    const p=at([px,y,pz]);kit.fixture(p[0],y,p[2],color,y>9.42?9.6:y>4.62?4.8:0,0,power);
    if(name)(kit as Kit&{lampName?:(name:string)=>void}).lampName?.(name);
  };
  const lantern=(px:number,y:number,pz:number,large=false)=>{const p=at([px,y,pz]),f=kit.floor;kit.floor=y>4.62?4.8:0;kit.lantern(p[0],y,p[2],large);kit.floor=f;};
  /** Hands over everything still on the table. Call it before every yield and at the end. */
  const done=()=>{for(const p of piles.values())p.flush();piles.clear();};
  return {at,quad,box,beam,post,leg,block,arm,bracket,roof,lattice,panel,lathe,hoju,sorin,futaku,fixture,lantern,geometry,done};
}
export type Bench=ReturnType<typeof bench>;

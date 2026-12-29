import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {bench} from '../structures/joinery.ts';
import {ALL,MID,NX,NY,NZ,PX,PY,PZ,SIDES,TOP,VOID,facing,table,type Bench,type Kit,type Look,type MaterialKey,type P3} from './stair-hall-look.ts';

/** The one large thing in the void of every place. It is written round (0, 0) and hangs over the middle; nothing of it moves, and
 * nothing of it comes lower than the tallest mask is high. */
const {x:X,z:Z}=MID,TAU=Math.PI*2;
/** A maker that has much to turn lets go of its slice in between. */
type Maker=(kit:Kit,b:Bench,L:Look,fine:boolean)=>Iterable<void>|void;
const cord=(b:Bench,p:P3,q:P3,w:number,key:MaterialKey)=>b.beam(p,q,w,w,key,false);
const ringOf=(b:Bench,r:number,y:number,w:number,h:number,key:MaterialKey,n:number,x=X,z=Z,sag=0)=>{for(let i=0;i<n;i++){const p=(k:number):P3=>[x+Math.cos(k/n*TAU)*r,y+Math.sin(k/n*TAU*3)*sag,z+Math.sin(k/n*TAU)*r];b.beam(p(i),p(i+1),w,h,key,false);}};
/** One round skin with soft light on it, from its uppermost row down; `p` is asked by the turn 0..1 and the row 0..1. */
function skin(b:Bench,key:MaterialKey,n:number,m:number,p:(turn:number,row:number)=>P3,inside=false){
  const g=new THREE.PlaneGeometry(1,1,n,m),at=g.attributes.position,w=n+1;for(let k=0;k<=m;k++)for(let i=0;i<=n;i++)at.setXYZ(k*w+i,...p((inside?i:n-i)%n/n,k/m));g.computeVertexNormals();
  // Both ends of a row are the same place: without a common normal a seam runs down the cloth.
  const v=g.attributes.normal,q=new THREE.Vector3(),e=new THREE.Vector3();for(let k=0;k<=m;k++){q.fromBufferAttribute(v,k*w).add(e.fromBufferAttribute(v,k*w+n)).normalize();v.setXYZ(k*w,q.x,q.y,q.z);v.setXYZ(k*w+n,q.x,q.y,q.z);}b.geometry(g,key);
}
/** A ball of coloured gores. The light goes round it; only the colours have edges. */
export function ball(b:Bench,keys:readonly MaterialKey[],x:number,y:number,z:number,r:number,gores:number,m:number,flat=1){
  const o=new THREE.Vector3();for(let i=0;i<gores;i++){const g=new THREE.PlaneGeometry(1,1,2,m),p=g.attributes.position,n=g.attributes.normal;
    for(let k=0;k<=m;k++)for(let j=0;j<3;j++){const a=-(i+j/2)/gores*TAU,t=k/m*Math.PI,q=k*3+j;o.set(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a));n.setXYZ(q,o.x,o.y,o.z);p.setXYZ(q,x+o.x*r,y+(o.y>.6?.6+(o.y-.6)*flat:o.y)*r,z+o.z*r);}
    b.geometry(g,keys[i%keys.length]);}
}
/** A folded paper streamer: three leaves, each stepping aside from the one above. */
function streamer(b:Bench,x:number,y:number,z:number,turn:number,size:number){const dx=Math.cos(turn),dz=Math.sin(turn);for(let i=0;i<4;i++){const o=(i%2?.5:-.1)*size,w=size*.62,h=size*.78,p=(u:number,v:number):P3=>[x+dx*(o+u*w),y-i*h*.86+v*h,z+dz*(o+u*w)];for(const n of [[-dz,0,dx],[dz,0,-dx]] as const)facing(b,'paper',[p(-.5,-1),p(.5,-1),p(.5,0),p(-.5,0)],n);}}

/** 祭殿: a paper lantern of four metres that nobody has lit, under a ring of straw rope. */
const lantern:Maker=function*(kit,b,L,fine){
  const mid=6.05,h=2.35,r=2.05,sides=fine?28:14,rows=fine?14:7,at=(k:number):[number,number]=>{const t=-1+2*k/rows;return [r*Math.sqrt(1-.72*t*t),t*h];};
  b.lathe(Array.from({length:rows+1},(_,k)=>at(k)),mid,'linen',sides,X,Z);
  for(let k=1;k<rows;k++){const [q,y]=at(k);b.lathe([[q+.004,y-.022],[q+.034,y],[q+.004,y+.022]],mid,'dark',sides,X,Z);}
  // A broad band of vermilion and the black hoops at both ends make it one shape from as far as one sees.
  for(const [a,c,key] of [[-.17,.17,'vermilion']] as const)b.lathe([[r+.012,a*h],[r+.02,0],[r+.012,c*h]],mid,key,sides,X,Z);
  for(const s of [-1,1]){const e=at(s<0?0:rows);b.lathe(s<0?[[.55,-.36],[e[0]+.10,-.30],[e[0]+.12,0]]:[[e[0]+.12,0],[e[0]+.10,.30],[.55,.36]],mid+e[1],'black',sides,X,Z);b.lathe([[e[0]+.135,-.05],[e[0]+.15,0],[e[0]+.135,.05]],mid+e[1]+s*.15,'gold',sides,X,Z);}
  b.box(X,mid-h-.34,Z,1.1,.04,1.1,'black',NY);b.box(X,(mid+h+.3+10.5)/2,Z,.16,10.5-mid-h-.3,.16,'rope',SIDES);
  if(fine)for(let i=0;i<9;i++){const a=i/9*TAU;b.box(X+Math.cos(a)*.42,mid-h-.72,Z+Math.sin(a)*.42,.035,.72,.035,'rope',ALL&~PY);}
  b.done();yield;rope(b,fine,4.1,8.75);
};
/** 注連縄: two strands laid round each other, thicker than an arm. A phone gets one that is only round. */
function strands(b:Bench,fine:boolean,r:number,y:number,thick:number,turns:number,x=X,z=Z){
  if(!fine){b.geometry(new THREE.TorusGeometry(r,thick*1.6,5,28).rotateX(Math.PI/2).translate(x,y,z),'rope');return;}
  for(const o of [0,Math.PI]){const path=new THREE.CatmullRomCurve3(Array.from({length:turns*4},(_,i)=>{const a=i/(turns*4)*TAU,t=a*turns+o;return new THREE.Vector3(x+Math.cos(a)*(r+Math.cos(t)*thick*.75),y+Math.sin(t)*thick*.75,z+Math.sin(a)*(r+Math.cos(t)*thick*.75));}),true);b.geometry(new THREE.TubeGeometry(path,turns*4,thick,5,true),'rope');}
}
function rope(b:Bench,fine:boolean,r:number,y:number){
  strands(b,fine,r,y,.17,24);
  for(let i=0;i<8;i++){const a=(i+.5)/8*TAU,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;cord(b,[x,y+.1,z],[X+Math.cos(a)*1.2,10.6,Z+Math.sin(a)*1.2],.05,'rope');streamer(b,x,y-.12,z,a+Math.PI/2,.42);
    const c=i/8*TAU;b.lathe([[.13,-.95],[.10,-.35],[.05,-.12]],y,'rope',6,X+Math.cos(c)*r,Z+Math.sin(c)*r);}
}
/** 外縁: the station clock. All four faces have stopped at the same minute. */
const clock:Maker=function*(kit,b,L,fine){
  const y=6.1,a=1.55,n=fine?32:16;b.box(X,y,Z,a*2,a*2,a*2,'civicPaint',SIDES|NY);b.box(X,y+a+.10,Z,a*2+.5,.20,a*2+.5,'steel',ALL);b.box(X,y-a-.08,Z,a*2+.3,.16,a*2+.3,'steel',ALL);
  for(let i=0;i<4;i++){const c=Math.cos(i*Math.PI/2),s=Math.sin(i*Math.PI/2),q=(u:number,v:number,o:number):P3=>[X+c*(a+o)+s*u,y+v,Z+s*(a+o)-c*u];
    const disc=(r0:number,o:number,key:MaterialKey)=>{const g=new THREE.CircleGeometry(r0,n),uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*r0,uv.getY(k)*r0);b.geometry(g.rotateY(Math.atan2(c,s)).translate(X+c*(a+o),y,Z+s*(a+o)),key);};
    disc(1.42,.03,'steel');disc(1.30,.045,'washiLit');
    for(let k=0;k<12;k++){const t=k/12*TAU,l=k%3===0?.30:.18,w=k%3===0?.055:.03,u=Math.sin(t),v=Math.cos(t),p=(m:number,e:number):P3=>q(u*m-v*e,v*m+u*e,.06);facing(b,'black',[p(1.22,-w),p(1.22,w),p(1.22-l,w),p(1.22-l,-w)],[c,0,s]);}
    // 4:44. A hand has its short tail on the other side of the pin.
    for(const [t,l,w,o] of [[(4+44/60)/12*TAU,.72,.075,.07],[44/60*TAU,1.10,.05,.08]] as const){const u=Math.sin(t),v=Math.cos(t),p=(m:number,e:number):P3=>q(u*m-v*e,v*m+u*e,o);facing(b,'black',[p(-.22,-w),p(-.22,w),p(l,w*.5),p(l,-w*.5)],[c,0,s]);}
    b.beam(q(-a+.02,-a,.02),q(-a+.02,a,.02),.12,.12,'steel');b.done();yield;
  }
  for(const [dx,dz] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(X+dx*.9,(y+a+10.5)/2,Z+dz*.9,.09,10.5-y-a,.09,'steel',SIDES);for(let i=0;i<4;i++){const h=y+a+.5+i*.75;for(const s of [-1,1]){b.beam([X-.9,h,Z+s*.9],[X+.9,h+.7,Z+s*.9],.04,.06,'steel',false);b.beam([X+s*.9,h+.7,Z-.9],[X+s*.9,h,Z+.9],.04,.06,'steel',false);}}
  // Signal arms under it: every one of them says stop.
  for(const s of [-1,1]){b.box(X+s*3.4,7.4,Z,.10,6.4,.10,'steel',SIDES);b.box(X+s*3.4,10.5,Z,.4,.2,.4,'steel',ALL);b.box(X+s*3.4,5.0,Z,.95,1.7,.12,'black',ALL);for(const [o,key] of [[.52,'candyRed'],[0,'dark'],[-.52,'dark']] as const)for(const f of [-1,1])b.box(X+s*3.4,5+o,Z+f*.075,.36,.36,.05,key,ALL);}
};
/** 深淵: a tooth of rock as long as the hall is high, a rope ladder that ends too far up, and gifts bound to it. */
const tooth:Maker=(kit,b,L,fine)=>{
  const random=seededRandom(kit.seed^0x2ba0f7),cols=fine?14:8,rows=fine?11:6,low=3.25,high=13.5,jag=Array.from({length:(rows+1)*cols},()=>random()-.5);
  const p=(i:number,k:number):P3=>{const t=k/rows,a=i/cols*TAU,r=k?(.35+2.75*t**1.35)*(1+jag[k*cols+i%cols]*.42):.03,lean=(1-t)**2*.7;return [X+Math.cos(a)*r+lean,low+(high-low)*t+(k&&k<rows?jag[(k*cols+i*3)%jag.length]*.5:0),Z+Math.sin(a)*r*.86-lean*.5];};
  for(let k=0;k<rows;k++)for(let i=0;i<cols;i++){const a=(i+.5)/cols*TAU;facing(b,'rock',[p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1)],[Math.cos(a),-.25,Math.sin(a)]);}
  // Rings of straw rope mark it as something that is somebody.
  for(const [y,r] of [[6.35,1.45],[8.4,2.15]] as const){strands(b,fine,r,y,.12,fine?16:8,X+.12,Z-.05);for(let i=0;i<7;i++){const a=(i+.3)/7*TAU;streamer(b,X+.12+Math.cos(a)*(r+.1),y-.1,Z-.05+Math.sin(a)*(r+.1),a+Math.PI/2,.34);}}
  for(const s of [-1,1])cord(b,[X-1.9+s*.24,4.55,Z+1.6],[X-2.2+s*.24,12.8,Z+1.7],.05,'rope');for(let i=0;i<(fine?22:11);i++){const y=4.6+i*(fine?.36:.72),q=(y-4.55)/8.25;b.box(X-1.9-.3*q,y,Z+1.6+.1*q,.52,.05,.05,'wood',ALL);}
  if(fine)for(let i=0;i<9;i++){const a=i/9*TAU+.4,r=1.0+(i%3)*.30,y=4.9-(i%3)*.05,x=X+.4+Math.cos(a)*r*.8,z=Z-.2+Math.sin(a)*r*.8;cord(b,[x,y,z],[x,y+1.3+(i%2)*.4,z],.014,'rope');if(i%3===0)b.lathe([[.02,-.3],[.12,-.2],[.13,-.06],[.03,0]],y,'gold',8,x,z);else if(i%3===1)b.box(x,y-.14,z,.18,.28,.03,'wood',ALL);else b.lathe([[.02,-.24],[.09,-.18],[.03,-.06],[.05,0]],y,'pottery',7,x,z);}
  // What drips from it has made a pool on the boards.
  const n=fine?28:14,edge=(k:number,r:number):P3=>{const a=k/n*TAU;return [X+Math.cos(a)*r*(1+.10*Math.sin(a*3+1)),.031,Z+Math.sin(a)*r*(1+.12*Math.sin(a*2))];};for(let i=0;i<n;i++)facing(b,'water',[edge(i,2.5),edge(i+1,2.5),[X,.031,Z],[X,.031,Z]],[0,1,0]);
};
/** サーカス: the flying act. An empty hoop, two bars, and under them a net with a hole that somebody has gone through. */
const trapeze:Maker=(kit,b,L,fine)=>{
  const nx=fine?16:8,nz=fine?9:5,x0=VOID.minX+1.2,x1=VOID.maxX-1.2,z0=VOID.minZ+1.1,z1=VOID.maxZ-1.1,p=(i:number,k:number):P3=>{const u=i/nx*2-1,v=k/nz*2-1;return [x0+(x1-x0)*i/nx,4.85-1.35*(1-u*u)*(1-v*v),z0+(z1-z0)*k/nz];};
  const hole=(i:number,k:number)=>Math.hypot(p(i,k)[0]-X-1.6,p(i,k)[2]-Z-.4)<(fine?1.5:2);
  for(let i=0;i<=nx;i++)for(let k=0;k<=nz;k++){if(hole(i,k))continue;if(i<nx&&!hole(i+1,k))cord(b,p(i,k),p(i+1,k),.05,'rope');if(k<nz&&!hole(i,k+1))cord(b,p(i,k),p(i,k+1),.05,'rope');
    // Torn ends hang down round the hole.
    for(const [di,dk] of [[1,0],[-1,0],[0,1],[0,-1]] as const){const a=i+di,c=k+dk;if(a>=0&&a<=nx&&c>=0&&c<=nz&&hole(a,c)){const q=p(i,k),e=p(a,c);cord(b,q,[q[0]+(e[0]-q[0])*.3,q[1]-.62,q[2]+(e[2]-q[2])*.3],.05,'rope');}}}
  for(const i of [0,nx/2,nx])for(const k of [0,nz]){const q=p(i,k),s=k?1:-1;cord(b,q,[q[0],5.2,q[2]+s*1.05],.06,'rope');}
  for(const [x,y] of [[X-5.2,7.0],[X+5.2,7.6]] as const){for(const s of [-.42,.42])cord(b,[x,y,Z+s],[x+(x<X?.5:-.5),13,Z+s],.03,'rope');b.box(x,y,Z,.05,.05,1.05,'circusBrass',ALL);}
  const h=7.35,r=1.45,n=fine?28:14;for(let i=0;i<n;i++){const q=(k:number,o=0):P3=>{const a=k/n*TAU;return [X+1.6,h+Math.sin(a)*(r+o),Z+.4+Math.cos(a)*(r+o)];};const a=q(i),c=q(i+1),d=q(i+1,.17),e=q(i,.17),t=.09,off=(v:P3,s:number):P3=>[v[0]+s*t,v[1],v[2]];const key:MaterialKey=(i>>1)%2?'circusRed':'circusIvoryPaint';
    facing(b,key,[off(a,1),off(c,1),off(d,1),off(e,1)],[1,0,0]);facing(b,key,[off(a,-1),off(c,-1),off(d,-1),off(e,-1)],[-1,0,0]);const m=(i+.5)/n*TAU;facing(b,'circusBrass',[off(e,1),off(d,1),off(d,-1),off(e,-1)],[0,Math.sin(m),Math.cos(m)]);facing(b,'circusBrass',[off(a,1),off(c,1),off(c,-1),off(a,-1)],[0,-Math.sin(m),-Math.cos(m)]);}
  for(const s of [-.7,.7])cord(b,[X+1.6,h+Math.sqrt(r*r-s*s)+.15,Z+.4+s],[X+.6,13.6,Z+.2+s*.3],.03,'rope');
};
/** オーケストラ: the chandelier, half let down and wrapped up, with the winch that holds it. */
const shrouded:Maker=function*(kit,b,L,fine){
  const n=fine?72:27,m=fine?14:7,rows:readonly (readonly [r:number,y:number,fold:number])[]=[[.16,8.55,.2],[.30,8.2,.3],[.52,7.72,.24],[.62,7.6,.2],[1.35,7.1,.16],[2.25,6.45,.12],[2.45,5.9,.13],[2.34,5.15,.18],[2.5,4.5,.24]];
  // A sheet that is only bound at the top falls in nine deep folds, and each of them breaks once more on its way down.
  const cloth=(turn:number,row:number):P3=>{const t=row*(rows.length-1),k=Math.min(rows.length-2,Math.floor(t)),o=t-k,mix=(q:0|1|2)=>rows[k][q]+(rows[k+1][q]-rows[k][q])*o,a=turn*TAU,r=mix(0)*(1+mix(2)*(.62*Math.cos(a*9+row*1.3)+.28*Math.cos(a*5-row*2)+.16*Math.cos(a*18)));return [X+Math.cos(a)*r,mix(1)+(row>.99?.17*Math.sin(a*5):0),Z+Math.sin(a)*r];};
  skin(b,'linen',n,m,cloth);skin(b,'linen',n,m>>1,(t,row)=>{const p=cloth(t,.5+row/2);return [p[0]+(X-p[0])*.02,p[1],p[2]+(Z-p[2])*.02];},true);
  b.done();yield;
  // Two turns of rope hold the cloth together; under its hem the gilded arms and dead candles come out.
  for(const y of [7.72,7.60])b.lathe([[.62,-.05],[.68,0],[.62,.05]],y,'rope',fine?16:8,X,Z);
  for(let i=0;i<8;i++){const a=i/8*TAU,q=(r:number,y:number):P3=>[X+Math.cos(a)*r,y,Z+Math.sin(a)*r];b.beam(q(.1,4.75),q(1.0,4.12),.07,.09,'gold',false);b.beam(q(1.0,4.12),q(1.75,4.30),.07,.08,'gold',false);b.lathe([[.03,0],[.15,.06],[.16,.10]],4.30,'gold',8,...[q(1.75,0)[0],q(1.75,0)[2]] as const);b.lathe([[.05,.10],[.045,.34]],4.30,'linen',6,...[q(1.75,0)[0],q(1.75,0)[2]] as const);}
  b.lathe([[.0,-.52],[.13,-.38],[.05,-.2],[.30,0],[.42,.2],[.12,.5],[.10,1.2]],3.98,'gold',fine?14:8,X,Z);
  cord(b,[X,8.5,Z],[X,12.6,Z],.09,'gold');b.beam([X,12.5,Z],[VOID.minX+.5,9.2,VOID.maxZ-.5],.04,.04,'steel',false);b.beam([VOID.minX+.5,9.2,VOID.maxZ-.5],[VOID.minX-.02,1.15,VOID.maxZ-1.4],.04,.04,'steel',false);
  // The winch stands at the foot of the corner column.
  const wx=VOID.minX,wz=VOID.maxZ-1.4;kit.block(wx,wz,.9,1.1,1.5);for(const s of [-1,1])b.box(wx,.62,wz+s*.46,.7,1.24,.10,'dark',ALL&~NY);b.geometry(drum(.30,.80,fine).rotateX(Math.PI/2).translate(wx,.86,wz),'steel');b.box(wx+.5,.86,wz+.62,.62,.07,.06,'gold',ALL);b.box(wx+.78,.86,wz+.76,.06,.06,.28,'wood',ALL);
};
/** パラレル: an advertising balloon that got in through the skylight and has been pressed against it ever since. */
const balloon:Maker=(kit,b,L,fine)=>{
  const r=2.35,y=EAVES-r*.84;ball(b,['candyRed','civicEnamel'],X,y,Z,r,fine?16:10,fine?14:8,.6);
  b.lathe([[.30,-.34],[.12,-.12],[.20,.05]],y-r,'candyRed',10,X,Z);const top=y-r-.4;
  // The banner still offers something. The sun has taken the words and left the colours.
  b.box(X,top,Z,2.5,.07,.07,'steel',ALL);for(const s of [-1,1])cord(b,[X+s*1.2,top,Z],[X,top+.35,Z],.02,'steel');
  const rows=fine?6:3,len=2.15,key:readonly MaterialKey[]=['candyYellow','candyRed','candyYellow'];for(const t of [-1,0,1])for(let i=0;i<rows;i++){const q=(u:number,k:number):P3=>[X+(t+u)*.8,top-k/rows*len,Z+Math.sin(k*1.1+.4)*.07];for(const s of [-1,1])facing(b,key[t+1],[q(-.5,i+1),q(.5,i+1),q(.5,i),q(-.5,i)],[0,0,s]);}
  // Long sale banners hang on both sides from the skylight, like the sides of a stage.
  for(const [x,color] of [[VOID.minX+3.2,'candyBlue'],[VOID.maxX-3.2,'candyRed']] as const){b.box(x,10.6,Z,.08,.08,3.1,'steel',ALL);const q=(u:number,k:number):P3=>[x+Math.sin(k*.9+u)*.06,10.55-k/6*6.6,Z+u*1.45];
    for(let i=0;i<6;i++)for(const s of [-1,1]){facing(b,color,[q(-1,i+1),q(1,i+1),q(1,i),q(-1,i)],[s,0,0]);}for(const s of [-1,1])for(const o of [2.2,4.1,6.0]){const c=(a:number,rr:number):P3=>[x+s*.09,10.4-o+Math.sin(a)*rr,Z+Math.cos(a)*rr];for(let i=0;i<12;i++)facing(b,'parallelPaint',[c(i/12*TAU,.72),c((i+1)/12*TAU,.72),c((i+1)/12*TAU,.46),c(i/12*TAU,.46)],[s,0,0]);}}
};
const EAVES=11;
/** ホテル: the chandelier of the lobby in four crowns. Two of its lamps have been forgotten and burn. */
const crystal:Maker=(kit,b,L,fine)=>{
  const crowns=[[2.6,5.15,24],[2.0,6.05,18],[1.35,6.85,12],[.7,7.5,8]] as const;
  for(const [r,y,n] of crowns){const m=fine?n:n/2;ringOf(b,r,y,.09,.16,'hotelBrass',m);for(let i=0;i<m;i++){const a=i/m*TAU,x=X+Math.cos(a)*r,z=Z+Math.sin(a)*r;
    b.lathe([[.012,-.62],[.055,-.52],[.03,-.38],[.045,-.24],[.02,-.08]],y,'hotelPorcelain',4,x,z);if(i%2===0){b.lathe([[.05,.06],[.07,.12],[.03,.16]],y,'hotelBrass',6,x,z);b.lathe([[.03,.16],[.05,.24],[.012,.36]],y,r>2.5&&(i===4||i===6)||r===1.35&&i===2?'hotelBulb':'hotelPorcelain',6,x,z);}
    if(fine&&i%2){const k=crowns.findIndex(c=>c[0]===r),up=crowns[k+1];if(up)cord(b,[x,y,z],[X+Math.cos(a)*up[0],up[1],Z+Math.sin(a)*up[0]],.025,'hotelPorcelain');}}
    for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;b.beam([X,y+.35,Z],[X+Math.cos(a)*r,y,Z+Math.sin(a)*r],.05,.07,'hotelBrass',false);}}
  b.lathe([[0,-.7],[.20,-.45],[.10,-.2],[.32,.1],[.14,.5],[.10,3.2],[.22,3.4],[.05,3.7]],4.75,'hotelBrass',fine?16:8,X,Z);cord(b,[X,8.4,Z],[X,11,Z],.07,'hotelBrass');
  kit.fixture(X+1.4,5.5,Z+1.4,'#e2b889',4.8,0,6);
};
/** 霧嶺: the winding wheel of the pit, with the cage it has not brought up. */
const wheel:Maker=function*(kit,_,L,fine){
  // It shows its face to the long galleries; written round the axle, a quarter turn from the rest of the hall.
  const b=bench(kit,MID.x,MID.z,1),X=0,Z=0;
  const y=8.15,r=2.3,n=fine?36:18,q=(a:number,m:number,o:number):P3=>[X+o,y+Math.sin(a)*m,Z+Math.cos(a)*m];
  for(let i=0;i<n;i++){const a=i/n*TAU,c=(i+1)/n*TAU,m=(a+c)/2,out:P3=[0,Math.sin(m),Math.cos(m)],back:P3=[0,-out[1],-out[2]];for(const s of [-1,1]){facing(b,'rust',[q(a,r-.26,s*.17),q(c,r-.26,s*.17),q(c,r+.10,s*.17),q(a,r+.10,s*.17)],[s,0,0]);facing(b,'rust',[q(a,r+.10,s*.17),q(c,r+.10,s*.17),q(c,r+.10,s*.07),q(a,r+.10,s*.07)],out);}
    facing(b,'steel',[q(a,r-.03,-.07),q(c,r-.03,-.07),q(c,r-.03,.07),q(a,r-.03,.07)],out);facing(b,'rust',[q(a,r-.26,-.17),q(c,r-.26,-.17),q(c,r-.26,.17),q(a,r-.26,.17)],back);}
  b.done();yield;
  for(let i=0;i<8;i++){const a=i/8*TAU+.2;for(const s of [-1,1])b.beam(q(a,.2,s*.13),q(a,r-.2,s*.10),.07,.12,'rust',false);}
  b.geometry(drum(.32,.62,fine).rotateZ(Math.PI/2).translate(X,y,Z),'steel');b.geometry(drum(.10,2.2,fine).rotateZ(Math.PI/2).translate(X,y,Z),'steel');
  b.done();yield;
  // Its bearings stand on two girders, and these on four legs that spread to the columns of the void.
  for(const s of [-1,1]){b.box(X+s*.95,y-.42,Z,.3,.5,24,'steel',ALL);b.box(X+s*.95,y-.08,Z,.34,.32,.6,'steel',ALL);for(const e of [-1,1])b.beam([X+s*.95,y-.5,Z+e*6.6],[X+s*3.9,.35+U_EDGE,Z+e*11.85],.26,.28,'wood');}
  const cz=Z+r+.02;b.box(X,(y+6.0)/2,cz,.05,y-6.0,.05,'steel',SIDES);b.beam([X,y+r-.4,Z-r*.55],[X,TOP+.6,Z-11.6],.05,.05,'steel',false);
  b.done();yield;
  // The cage: four posts, a roof, a floor of planks, a gate that hangs by one hinge.
  const cy=4.65;b.box(X,cy+1.28,cz,1.7,.09,1.5,'roofMetal',ALL);b.box(X,cy-1.15,cz,1.7,.10,1.5,'wood',ALL);for(const s of [-1,1])for(const e of [-1,1])b.box(X+s*.8,cy+.06,cz+e*.7,.08,2.36,.08,'steel',SIDES);
  for(const h of fine?[-.8,-.45,-.1,.25]:[-.6,0])for(const s of [-1,1])b.box(X+s*.8,cy+h,cz,.035,.05,1.4,'rust',ALL);for(const s of [-1,1])b.beam([X+s*.8,cy+1.32,cz],[X,cy+1.9,cz],.06,.06,'steel',false);
  b.beam([X+.72,cy+.5,cz+.76],[X-.2,cy-.95,cz+1.05],.05,.10,'rust');b.beam([X+.72,cy-.1,cz+.76],[X-.1,cy-1.4,cz+1.0],.05,.10,'rust');
  b.done();
};
const U_EDGE=4.55;
const drum=(r:number,l:number,fine:boolean)=>new THREE.CylinderGeometry(r,r,l,fine?16:8);
/** エラー: the hall over the hall is the thing that hangs here. Between both only a cord, with a lantern at either end. */
const twins:Maker=(kit,b,L,fine)=>{
  const r=1.0,h=1.25,n=fine?20:10,body=(y:number,s:1|-1)=>{b.lathe(Array.from({length:9},(_,k)=>{const t=-1+k/4;return [r*Math.sqrt(1-.7*t*t),t*h] as const;}),y,'linen',n,X,Z);for(let k=1;k<8;k++){const t=-1+k/4,q=r*Math.sqrt(1-.7*t*t);b.lathe([[q+.003,t*h-.018],[q+.026,t*h],[q+.003,t*h+.018]],y,'dark',n,X,Z);}
    for(const e of [-1,1])b.lathe([[.34,-.13],[.66,-.13],[.66,.13],[.34,.13]],y+e*(h+.08),'black',n,X,Z);b.lathe([[.02,-.5],[.13,-.42],[.05,0]],y-s*(h+.25)+(s<0?.5:0),'rope',7,X,Z);};
  body(5.3,1);body(9.3,-1);b.box(X,7.3,Z,.06,1.3,.06,'rope',SIDES);
  // Each believes that the other one is hanging.
  b.lathe([[.0,-.12],[.16,0],[0,.12]],7.3,'gold',8,X,Z);
  for(const s of [-1,1])streamer(b,X+s*.9,7.4,Z,0,.3);
};
const THINGS:Record<Kit['stage'],Maker>={shrine:lantern,outer:clock,abyss:tooth,circus:trapeze,orchestra:shrouded,parallel:balloon,ultrareal:crystal,mountain:wheel,error:twins};
export function* buildHanging(kit:Kit,L:Look){const b=table(kit),slices=THINGS[kit.stage](kit,b,L,!kit.mobile);if(slices)yield* slices;b.done();yield;}

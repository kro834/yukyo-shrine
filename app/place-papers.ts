/** Paper, gold ink, gold leaf, brush and seal: everything that is made by hand once per page. */
type C=CanvasRenderingContext2D;
export const dice=(seed:number)=>{let s=seed>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,s|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};};
const canvas=(w:number,h=w)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;};
type Tile='konshi'|'gold'|'dust'|'pigment';
const TILES:{[K in Tile]?:HTMLCanvasElement}={},MADE:Readonly<Record<Tile,()=>HTMLCanvasElement>>={konshi:()=>konshi(),gold:()=>goldInk(),dust:()=>dust(),pigment:()=>pigment()};
export const tile=(k:Tile)=>TILES[k]??=MADE[k]();
/** Seamless value noise, 0-1. */
function cloth(n:number,cell:number,r:()=>number){const g=Math.max(1,Math.round(n/cell)),grid=Float32Array.from({length:g*g},r),o=new Float32Array(n*n),e=(t:number)=>t*t*(3-2*t);
 for(let y=0;y<n;y++){const v=y/n*g,j=v|0,fy=e(v-j),j1=(j+1)%g;for(let x=0;x<n;x++){const u=x/n*g,i=u|0,fx=e(u-i),i1=(i+1)%g;o[y*n+x]=(grid[j*g+i]*(1-fx)+grid[j*g+i1]*fx)*(1-fy)+(grid[j1*g+i]*(1-fx)+grid[j1*g+i1]*fx)*fy;}}return o;}
/** Fibres that run over the edge of the tile and come back on the other side. */
function fibres(x:C,n:number,count:number,r:()=>number,ink:(v:number)=>string,long:number){for(let i=0;i<count;i++){const px=r()*n,py=r()*n,l=long*(.3+r()),a=r()*6.283,b=(r()-.5)*l*.5;x.strokeStyle=ink(r());x.lineWidth=.4+r()*.6;for(const ox of [-n,0,n])for(const oy of [-n,0,n]){if(px+ox<-60||px+ox>n+60||py+oy<-60||py+oy>n+60)continue;x.beginPath();x.moveTo(px+ox,py+oy);x.quadraticCurveTo(px+ox+Math.cos(a)*l*.5-Math.sin(a)*b,py+oy+Math.sin(a)*l*.5+Math.cos(a)*b,px+ox+Math.cos(a)*l,py+oy+Math.sin(a)*l);x.stroke();}}}
/** 紺紙 512: indigo-dyed paper, laid lines every 4 px, uneven dye of +-9 %. */
function konshi(n=512,seed=9){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,170,r),b=cloth(n,26,r),k=cloth(n,5,r);
 for(let i=0,p=0;i<n*n;i++,p+=4){const v=.86+.18*a[i]+.09*b[i]+.07*k[i]+(r()-.5)*.08-((i/n|0)%4===0?.04:0);d[p]=12*v;d[p+1]=20*v;d[p+2]=36*v;d[p+3]=255;}x.putImageData(im,0,0);
 fibres(x,n,n*n/1100,r,v=>v<.6?`rgba(132,150,190,${.03+v*.07})`:`rgba(0,0,8,${.10+(v-.6)*.3})`,34);return c;}
/** 生成り 256: unbleached mulberry paper #DDD3BE, fibres kept, no stain and no darker corner. */
function washi(n=256,seed=2){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,85,r),b=cloth(n,20,r),k=cloth(n,4,r);
 for(let i=0,p=0;i<n*n;i++,p+=4){const v=.955+.045*a[i]+.035*b[i]+.03*k[i]+(r()-.5)*.02;d[p]=221*v;d[p+1]=211*v;d[p+2]=190*v;d[p+3]=255;}x.putImageData(im,0,0);
 fibres(x,n,n*n/520,r,v=>v<.55?`rgba(255,251,238,${.12+v*.3})`:`rgba(112,88,54,${.05+(v-.55)*.2})`,30);return c;}
/** 金泥 256: the ink of every gold line. Pooled and thin places, no hue shift. */
function goldInk(n=256,seed=4){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,64,r),b=cloth(n,3,r);for(let i=0,p=0;i<n*n;i++,p+=4){const v=.80+.26*a[i]+.08*b[i];d[p]=Math.min(255,224*v);d[p+1]=188*v;d[p+2]=114*v;d[p+3]=255*(.86+.14*b[i]);}x.putImageData(im,0,0);return c;}
/** 砂子 512: gold blown through a tube, in clouds; the squares are leaf cut with a bamboo knife. */
function dust(n=512,seed=12){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,a=cloth(n,110,r);for(let i=0;i<9000;i++){const X=r()*n,Y=r()*n,thick=a[(Y|0)*n+(X|0)];if(r()>thick*thick*2.1)continue;const s=r()<.93?.5+r()*1.0:1.8+r()*2.6;x.fillStyle=`rgba(${222+r()*24|0},${180+r()*24|0},${104+r()*20|0},${(.30+r()*.6).toFixed(2)})`;if(s<1.6)x.fillRect(X,Y,s,s);else{x.save();x.translate(X,Y);x.rotate(r()*3.1);x.fillRect(-s/2,-s/2,s,s*(.7+r()*.3));x.restore();}}return c;}
/** 岩絵具 384: ground mineral is never even. Laid over a finished picture it lets the paper show through the colour, a little more here, a little less there. */
function pigment(n=384,seed=5){const r=dice(seed),c=canvas(n),x=c.getContext('2d')!,im=x.createImageData(n,n),d=im.data,a=cloth(n,96,r),b=cloth(n,13,r),k=cloth(n,2.2,r);for(let i=0,p=0;i<n*n;i++,p+=4){const v=a[i]*.30+b[i]*.24+k[i]*.40-.47+(r()-.5)*.14,light=v>0;d[p]=light?255:3;d[p+1]=light?226:5;d[p+2]=light?178:14;d[p+3]=255*Math.min(.30,Math.abs(v)*(light?.24:.74));}x.putImageData(im,0,0);return c;}
/** 金箔: three leaves at most, joints 16 % lighter, tone .96-1.04, worn only outside the middle half. One per screen: the action. */
function leaf(w:number,h:number,seed=3){const r=dice(seed),c=canvas(w,h),x=c.getContext('2d')!,wide=w>h,n=3,L=wide?w:h;x.fillStyle='#C79F57';x.fillRect(0,0,w,h);let at=0;
 for(let i=0;i<n;i++){const end=i===n-1?L:L*((i+1)/n+(r()-.5)*.10),q=.97+r()*.06;x.fillStyle=`rgb(${Math.round(203*q)},${Math.round(163*q)},${Math.round(90*q)})`;if(wide)x.fillRect(at,0,end-at,h);else x.fillRect(0,at,w,end-at);if(i){x.fillStyle='rgba(255,232,170,.30)';if(wide)x.fillRect(at-1,0,3,h);else x.fillRect(0,at-1,w,3);}at=end;}
 const im=x.getImageData(0,0,c.width,c.height),d=im.data,m=256,a=cloth(m,46,r),b=cloth(m,4,r),W=c.width,H=c.height;for(let y=0;y<H;y++)for(let X=0;X<W;X++){const p=(y*W+X)*4,i=(y%m)*m+X%m,v=.965+.055*a[i]+.03*b[i];const e=Math.min(X,W-X,y,H-y)/Math.min(W,H),gap=e<.07&&b[i]*.6+a[i]*.55<.27;d[p]*=v;d[p+1]*=v;d[p+2]*=v;if(gap){d[p]*=.74;d[p+1]*=.71;d[p+2]*=.62;}}x.putImageData(im,0,0);return c;}
/** x, y, half width in a 100-unit box. */
type Stroke=readonly (readonly [number,number,number])[];
/** One stroke of a flat brush held at 45 degrees. Dry only in the last fifth. */
function stroke(x:C,pts:Stroke,k:number,r:()=>number,dry=.6){
 const at=(t:number)=>{const n=pts.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i,p=(j:number)=>pts[Math.min(n,Math.max(0,j))],a=p(i-1),b=p(i),c=p(i+1),e=p(i+2);return [0,1,2].map(q=>{const v=.5*((2*b[q])+(c[q]-a[q])*f+(2*a[q]-5*b[q]+4*c[q]-e[q])*f*f+(3*b[q]-a[q]-3*c[q]+e[q])*f*f*f);return q===2?Math.max(.35,v):v;});};
 let len=0,last=at(0);for(let i=1;i<=24;i++){const q=at(i/24);len+=Math.hypot(q[0]-last[0],q[1]-last[1]);last=q;}const steps=Math.max(12,Math.ceil(len*k/Math.max(1,k*.22)));
 for(let i=0;i<=steps;i++){const [a,b,w]=at(i/steps);x.beginPath();x.ellipse((a+(r()-.5)*.22)*k,(b+(r()-.5)*.22)*k,w*k,w*k*.56,-.75,0,7);x.fill();}
 if(dry>0){x.save();x.globalCompositeOperation='destination-out';x.lineCap='round';const n=7;for(let j=0;j<n;j++){if(r()>dry)continue;const o=(j+.5)/n*2-1,from=.80+r()*.12;x.lineWidth=k*(.35+r()*.55);x.beginPath();for(let i=0;i<=8;i++){const t=from+(1-from)*i/8,q=at(t),s=at(Math.min(1,t+.02)),z=at(t-.02),dx=s[0]-z[0],dy=s[1]-z[1],l=Math.hypot(dx,dy)||1;const X=(q[0]-dy/l*q[2]*o*.8)*k,Y=(q[1]+dx/l*q[2]*o*.8)*k;if(i)x.lineTo(X,Y);else x.moveTo(X,Y);}x.stroke();}x.restore();}
}
/** 幽 nine strokes, 境 fourteen strokes, in writing order. */
const YU:readonly Stroke[]=[
 [[49.6,7,5.2],[50.6,16,4.6],[50.2,48,4.3],[50,79,4.6]],
 [[37.5,12.5,4.4],[33,20,3.6],[25,31.5,2.7],[27.2,34.4,2.7],[37,32.6,2.2]],[[43.5,27.5,4.6],[36,40,3.9],[22.6,57,2.9],[25,60.4,3.0],[41,55.6,2.3]],[[36.2,47.5,2.3],[40.4,55,3.6],[44,64.2,4.4]],
 [[70.5,12,4.4],[66,19.6,3.6],[58,31,2.7],[60.2,34,2.7],[70,32,2.2]],[[77.6,27,4.6],[70,39.6,3.9],[56.4,56.4,2.9],[58.8,60,3.0],[75.4,55,2.3]],[[70.2,47,2.3],[74.6,54.6,3.6],[78.4,63.6,4.4]],
 [[12.4,34,5.4],[13.6,44,4.5],[13.8,72,4.4],[14.8,82.6,4.4],[22,84.4,3.1],[52,82.8,2.9],[84,81.4,3.3]],[[87.6,30,5.6],[88.4,40,4.7],[88,72,4.6],[87.4,92,5.2]]];
const KYO:readonly Stroke[]=[
 [[4.4,38.6,3.4],[18,36.8,2.6],[34.6,34.4,3.6]],[[20,13.6,5.0],[20.8,24,4.4],[20.6,50,4.2],[20.6,73,4.2]],[[2.6,79.4,4.4],[16,74.8,3.4],[36.4,65.6,1.7]],
 [[66.4,2.6,2.8],[69.6,7,3.8],[71,12.4,4.4]],[[46.4,17.8,3.4],[66,16.2,2.6],[91.6,14.6,3.7]],[[55.4,21.2,2.6],[58.4,26,3.4],[60.2,31.6,3.8]],[[80.8,19.4,4.1],[77.6,25.4,3.2],[72.6,33.2,1.6]],[[38.6,37.8,3.8],[66,35.8,2.8],[98.6,33.8,4.2]],
 [[51,43.6,4.5],[52,54,3.8],[52.4,70.4,4.0]],[[52.6,44.8,2.8],[70,43.4,2.6],[84.4,42.4,3.8],[87,46,4.4],[86,58,3.9],[85.4,71,4.0]],[[55,56.8,2.2],[70,56,2.1],[83,55.2,2.2]],[[55,68.8,2.6],[70,68,2.4],[83,67.2,2.6]],
 [[61.8,70.4,4.4],[59.6,80,3.8],[52,89.4,3.0],[40.4,97.6,1.2]],[[74.6,69.6,4.6],[74.4,82,4.0],[75.6,91,4.0],[82,94.8,3.6],[92,94.2,3.6],[96.4,90.4,3.2],[97,81.6,1.1]]];
const write=(set:readonly Stroke[],size:number,ink:string|CanvasPattern,seed:number,dry:number)=>{const c=canvas(size*1.04,size*1.04),x=c.getContext('2d')!,r=dice(seed);x.translate(size*.02,size*.02);for(const s of set){const one=canvas(c.width,c.height),y=one.getContext('2d')!;y.translate(size*.02,size*.02);y.fillStyle=ink;stroke(y,s,size/100,r,dry);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(one,0,0);x.restore();}return c;};
/** 幽 over 境 in gold ink; the width is 1.04 of `size`, the height 2.14. */
export function brushName(size:number){const gap=size*1.10,c=canvas(size*1.04,size*1.04+gap),x=c.getContext('2d')!,g=x.createPattern(tile('gold'),'repeat')!;[YU,KYO].forEach((s,i)=>x.drawImage(write(s,size,g,31+i,.55),0,i*gap));return c;}
/** 印. solid: ground inked (白文); else lines inked (朱文). One to four characters, right column first. */
export function seal(text:string,size:number,o:{solid?:boolean;round?:boolean;color?:string;seed?:number;font?:string}={}){
 const n=Math.round(size),c=canvas(n),x=c.getContext('2d')!,r=dice(o.seed??6),color=o.color??'#C23A26',font=o.font??"'Yukyo Mincho',serif",T=[...text],m=n*.04,edge=(i:number)=>{x.beginPath();if(o.round)x.arc(n/2,n/2,n/2-i,0,7);else{const j=()=>(r()-.5)*n*.012,q=n*.055;x.moveTo(i+q,i+j());x.lineTo(n-i-q,i+j());x.quadraticCurveTo(n-i,i,n-i+j(),i+q);x.lineTo(n-i+j(),n-i-q);x.quadraticCurveTo(n-i,n-i,n-i-q,n-i+j());x.lineTo(i+q,n-i+j());x.quadraticCurveTo(i,n-i,i+j(),n-i-q);x.lineTo(i+j(),i+q);x.quadraticCurveTo(i,i,i+q,i+j());}x.closePath();};
 const words=()=>{x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';const col=T.length>2?2:1,fs=T.length===1?n*(o.round?.60:.70):n*.40;x.font=`600 ${fs}px ${font}`;x.lineWidth=fs*.045;T.forEach((g,i)=>{const cx=n/2+(col===2?(i<2?1:-1)*n*.20:0),cy=T.length===1?n*.515:n*(i%2?.715:.305);x.save();x.translate(cx,cy);if(T.length===2)x.scale(1.45,1);x.fillText(g,0,0);x.strokeText(g,0,0);x.restore();});};
 x.fillStyle=x.strokeStyle=color;if(o.solid){edge(m);x.fill();x.globalCompositeOperation='destination-out';words();}else{x.lineWidth=n*.045;edge(m+n*.022);x.stroke();words();}
 x.globalCompositeOperation='source-over';const im=x.getImageData(0,0,n,n),d=im.data,t=256,a=cloth(t,Math.max(3,t*.02),r),b=cloth(t,40,r);for(let y=0;y<n;y++)for(let X=0;X<n;X++){const p=(y*n+X)*4,i=((y*t/n)|0)*t+((X*t/n)|0),q=a[i]*.62+b[i]*.45;d[p+3]*=q<.22?.12:q<.29?.65:.96;}x.putImageData(im,0,0);return c;}
let laid=false;
/** The papers of the style sheet, once per page and off the first frame. A `--tex-` name that is already set belongs to somebody else and stays. */
export function layPapers(root:HTMLElement=document.documentElement){
 if(laid)return;laid=true;
 const jobs:readonly (readonly [string,()=>HTMLCanvasElement])[]=[['konshi',()=>tile('konshi')],['leaf',()=>leaf(768,116)],['leaf-tall',()=>leaf(116,520,7)],['washi',()=>washi()]];
 for(const [name,make] of jobs)if(!root.style.getPropertyValue('--tex-'+name))make().toBlob(b=>{if(b)root.style.setProperty('--tex-'+name,`url(${URL.createObjectURL(b)})`);});
}

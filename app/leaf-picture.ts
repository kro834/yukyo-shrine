import {atOnce} from './build-progress.ts';
import {seededRandom} from './seeded-random.ts';

/** The leaves of the gardens, worked out instead of painted on a canvas: the same picture on every device, and in tests
 * that have no document. Four quarters, counted from below left as texture coordinates count: a tier of cedar boughs, a
 * spray of bamboo, a fern, a tuft of grass. Bytes are sRGB colour and alpha, the lowest row first. */
export const LEAF_QUARTERS={cedar:[0,0],bamboo:[.5,0],fern:[0,.5],grass:[.5,.5]} as const;
export type LeafKind=keyof typeof LEAF_QUARTERS;
export type LeafLevel={data:Uint8Array;width:number;height:number};
/** Where the alpha test cuts. */
export const LEAF_CUT=.5;
type P=readonly [x:number,y:number];
type Rgb=readonly [number,number,number];
/** Width along a blade, 0…1 of its widest place. */
type Shape=(t:number)=>number;
const LANCE:Shape=t=>Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(t,.62))),.8),TAPER:Shape=t=>1-.86*t,NEEDLE:Shape=t=>Math.sqrt(Math.max(0,1-t))*(.55+.9*t*(1-t));

/** One quarter while it is painted, in its own coordinates 0…1 with y up. What comes later lies in front. */
class Quarter{
  readonly rgb:Float32Array;readonly alpha:Float32Array;
  constructor(readonly side:number){this.rgb=new Float32Array(side*side*3);this.alpha=new Float32Array(side*side);}
  /** A blade along a curve from `a` over `b` to `c`; `half` is half its greatest width. */
  blade(a:P,b:P,c:P,half:number,shape:Shape,[r,g,e]:Rgb,vein=0){
    const {side,rgb,alpha}=this,steps=Math.max(2,Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])*side/12)),reach=half*side+.5,r2=reach*reach;let x=a[0]*side,y=a[1]*side;
    for(let k=0;k<steps;k++){
      const w=(k+1)/steps,u=1-w,ex=(u*u*a[0]+2*u*w*b[0]+w*w*c[0])*side,ey=(u*u*a[1]+2*u*w*b[1]+w*w*c[1])*side,dx=ex-x,dy=ey-y,l2=dx*dx+dy*dy||1;
      const x1=Math.max(0,Math.floor(Math.min(x,ex)-reach)),x2=Math.min(side-1,Math.ceil(Math.max(x,ex)+reach)),y1=Math.max(0,Math.floor(Math.min(y,ey)-reach)),y2=Math.min(side-1,Math.ceil(Math.max(y,ey)+reach));
      for(let j=y1;j<=y2;j++)for(let i=x1;i<=x2;i++){
        const px=i+.5-x,py=j+.5-y,q=(px*dx+py*dy)/l2,s=q<0?0:q>1?1:q,ox=px-dx*s,oy=py-dy*s,o2=ox*ox+oy*oy;if(o2>r2)continue;
        const t=(k+s)/steps,wide=half*side*shape(t),off=Math.sqrt(o2),cover=Math.min(1,wide-off+.5);if(cover<=0)continue;
        // Lighter toward the tip and at the rims, darker along the rib and where it leaves the twig.
        const tone=(.72+.4*t)*(1-vein*Math.max(0,1-off/Math.max(.6,wide*.3)))*(1+.16*Math.min(1,off/Math.max(1,wide))),n=j*side+i,under=alpha[n]*(1-cover),full=cover+under;
        rgb[n*3]=(rgb[n*3]*under+r*tone*cover)/full;rgb[n*3+1]=(rgb[n*3+1]*under+g*tone*cover)/full;rgb[n*3+2]=(rgb[n*3+2]*under+e*tone*cover)/full;alpha[n]=full;
      }
      x=ex;y=ey;
    }
  }
}
type Random=()=>number;
const vary=([r,g,b]:Rgb,random:Random,by=.34):Rgb=>{const k=1-by/2+by*random(),warm=(random()-.5)*.14;return [r*k*(1+warm),g*k,b*k*(1-warm)];};

/** Boughs that leave the trunk in the middle, sink under their own weight and carry hanging tufts of needles. */
function* cedar(q:Quarter,random:Random){
  const bark:Rgb=[44,34,26],needle:Rgb=[40,52,34];
  const boughs:{a:P;b:P;c:P;depth:number}[]=[];
  for(let k=0;k<22;k++){
    const depth=random(),hand=k%2?1:-1,root=.36+.58*(k/21)+.03*random(),span=(.47-.27*(k/21))*(.74+.26*random()),sink=.10+.17*random()+.10*(1-k/21);
    boughs.push({a:[.5,root],b:[.5+hand*span*.55,root+.045-.04*random()],c:[.5+hand*span,Math.max(.12,root-sink)],depth});
  }
  // The dark inside of the tier first, or one would look straight through it.
  for(let k=0;k<110;k++){const y=.26+.66*random(),w=(.36-.31*(y-.26)/.66)*(2*random()-1);q.blade([.5+w*.6,y],[.5+w*.95,y-.02],[.5+w*1.2,y-.10-.06*random()],.018,NEEDLE,vary([26,34,22],random));}
  yield;boughs.sort((a,b)=>a.depth-b.depth);let grown=0;
  for(const {a,b,c,depth} of boughs){
    if(++grown%4===0)yield;
    q.blade(a,b,c,.007,TAPER,bark);const shade=.62+.55*depth;
    for(let k=2;k<=26;k++){
      const t=k/26,u=1-t,x=u*u*a[0]+2*u*t*b[0]+t*t*c[0],y=u*u*a[1]+2*u*t*b[1]+t*t*c[1],out=Math.sign(c[0]-a[0]);
      for(let n=0;n<4;n++){
        const long=(.048+.062*random())*(1-.35*t),lean=out*(.15+.75*random())-.12,tip:P=[x+lean*long,y-long*(.55+.6*random())];
        q.blade([x,y],[x+lean*long*.7,y-long*.28],tip,.0074,NEEDLE,vary([needle[0]*shade,needle[1]*shade,needle[2]*shade],random));
      }
    }
  }
  q.blade([.5,.0],[.5,.5],[.5,.97],.012,TAPER,bark);
}
/** Twigs that fan out of one culm, with lances hanging from every joint. */
function* bamboo(q:Quarter,random:Random){
  const twig:Rgb=[86,88,48],leaf:Rgb=[58,74,42];
  const twigs:{a:P;b:P;c:P}[]=[];
  for(let k=0;k<13;k++){const hand=k%2?1:-1,root=.02+.52*(k/12),reach=(.24+.22*random())*(k>9?.8:1),rise=.24+.22*random();twigs.push({a:[.5,root],b:[.5+hand*reach*.45,root+rise],c:[.5+hand*reach,Math.min(.90,root+rise*(.55+.5*random()))]});}
  q.blade([.5,0],[.49,.45],[.53,.93],.007,TAPER,twig);
  for(const {a,b,c} of twigs){
    yield;q.blade(a,b,c,.0036,TAPER,twig);
    for(let k=3;k<=9;k++){
      const t=k/9,u=1-t,x=u*u*a[0]+2*u*t*b[0]+t*t*c[0],y=u*u*a[1]+2*u*t*b[1]+t*t*c[1];
      for(let n=0;n<4;n++){
        const long=.10+.085*random(),way=-Math.PI/2+(random()-.5)*1.7+Math.sign(c[0]-a[0])*.35,tip:P=[Math.max(.03,Math.min(.97,x+Math.cos(way)*long)),Math.max(.03,y+Math.sin(way)*long)];
        q.blade([x,y],[x+Math.cos(way)*long*.5,y+Math.sin(way)*long*.35],tip,.0076,LANCE,vary(leaf,random,.6),.3);
      }
    }
  }
}
/** Fronds that rise from one root, bend over, and carry leaflets that shrink toward the tip. */
function* fern(q:Quarter,random:Random){
  const rib:Rgb=[60,58,34],leaf:Rgb=[48,64,36],fronds=13;
  for(let k=0;k<fronds;k++){
    const share=((k*5)%fronds)/(fronds-1)*2-1,span=share*(.40+.05*random()),top=.84-.52*share*share+.08*random(),a:P=[.5+share*.02,0],b:P=[.5+span*.42,top*1.18],c:P=[.5+span,Math.max(.07,top*(1-.62*Math.abs(share)))],shade=.62+.6*(k/fronds);
    if(k%3===2)yield;q.blade(a,b,c,.0045,TAPER,rib);
    for(let n=3;n<=30;n++){
      const t=n/30,u=1-t,x=u*u*a[0]+2*u*t*b[0]+t*t*c[0],y=u*u*a[1]+2*u*t*b[1]+t*t*c[1],tx=2*u*(b[0]-a[0])+2*t*(c[0]-b[0]),ty=2*u*(b[1]-a[1])+2*t*(c[1]-b[1]),l=Math.hypot(tx,ty)||1,long=.088*Math.pow(Math.sin(Math.PI*Math.pow(t,.8)*.93+.10),.9)*(.85+.3*random());
      for(const hand of [1,-1]){const nx=-ty/l*hand*.93+tx/l*.36,ny=tx/l*hand*.93+ty/l*.36;q.blade([x,y],[x+nx*long*.55,y+ny*long*.55],[x+nx*long,y+ny*long-long*.16],.0078,LANCE,vary([leaf[0]*shade,leaf[1]*shade,leaf[2]*shade],random),.18);}
    }
  }
}
/** Blades from one foot, some of them broken over, a few dry. */
function* grass(q:Quarter,random:Random){
  for(let k=0;k<112;k++){
    if(k%30===29)yield;
    const foot=.5+(random()-.5)*.44,lean=(foot-.5)*.7+(random()-.5)*.42,tall=(.42+.52*random())*(1-.55*Math.abs(foot-.5)),fold=random()<.22,dry=random()<.18,shade=.55+.6*k/112;
    const base:Rgb=dry?[92,80,52]:[54,64,36];
    q.blade([foot,0],[foot+lean*.25,tall*(fold?1.15:.75)],[Math.max(.05,Math.min(.95,foot+lean)),tall*(fold?.55:1)],.0066,TAPER,vary([base[0]*shade,base[1]*shade,base[2]*shade],random),.2);
  }
}
const PAINTERS:Record<LeafKind,(q:Quarter,random:Random)=>Generator<void>>={cedar,bamboo,fern,grass};

/** Halves one quarter. Colour is weighed by alpha, so the empty ground between leaves never darkens their rims. */
function halve(from:Quarter):Quarter{
  const side=from.side/2,to=new Quarter(side);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const n=j*side+i;let a=0,r=0,g=0,b=0;
    for(let k=0;k<4;k++){const m=(j*2+(k>>1))*from.side+i*2+(k&1),w=from.alpha[m];a+=w;r+=from.rgb[m*3]*w;g+=from.rgb[m*3+1]*w;b+=from.rgb[m*3+2]*w;}
    to.alpha[n]=a/4;if(a>0){to.rgb[n*3]=r/a;to.rgb[n*3+1]=g/a;to.rgb[n*3+2]=b/a;}
  }
  return to;
}
/** Share of a quarter that passes the alpha test. */
const coverage=(alpha:ArrayLike<number>,gain=1)=>{let n=0;for(let i=0;i<alpha.length;i++)if(alpha[i]*gain>=LEAF_CUT)n++;return n/alpha.length;};
/** What alpha must be multiplied with so that as much passes the test as in the full picture. */
function gainFor(alpha:Float32Array,wanted:number){
  const sorted=Float32Array.from(alpha).sort(),at=Math.min(sorted.length-1,Math.max(0,sorted.length-Math.max(1,Math.round(wanted*sorted.length))));return Math.min(8,LEAF_CUT/Math.max(sorted[at],.02));
}
/** Leaf colour spreads into the empty texels beside it: they are cut away, but the filter still mixes them in. */
function bleed(q:Quarter){
  const {rgb,alpha}=q,mean=[0,0,0];let sum=1e-6;for(let n=0;n<alpha.length;n++){sum+=alpha[n];for(let c=0;c<3;c++)mean[c]+=rgb[n*3+c]*alpha[n];}
  for(let n=0;n<alpha.length;n++)if(!alpha[n])for(let c=0;c<3;c++)rgb[n*3+c]=mean[c]/sum;
}
/** The whole picture with every smaller one. `size` is a power of two. Painted once per size: every world shows the same. */
export const leafPicture=(size=512):LeafLevel[]=>atOnce(raiseLeaves(size));
/** The same a few milliseconds at a time, for a page that goes on drawing: afterwards `leafPicture` has nothing left to do. */
export function* raiseLeaves(size=512):Generator<void,LeafLevel[]>{let p=painted.get(size);if(!p)painted.set(size,p=yield* paint(size));return p;}
const painted=new Map<number,LeafLevel[]>();
function* paint(size:number):Generator<void,LeafLevel[]>{
  const kinds=Object.keys(LEAF_QUARTERS) as LeafKind[],random=seededRandom(0x1eaf5);
  let quarters:Quarter[]=[];for(const kind of kinds){const q=new Quarter(size/2);yield* PAINTERS[kind](q,random);yield;quarters.push(q);}const full=quarters.map(q=>coverage(q.alpha)),levels:LeafLevel[]=[];
  for(let side=size;side>=2;side/=2){
    const data=new Uint8Array(side*side*4);
    for(let k=0;k<quarters.length;k++){
      yield;const q=quarters[k];
      const [u,v]=LEAF_QUARTERS[kinds[k]],h=side/2,ox=u*side,oy=v*side,gain=side===size?1:gainFor(q.alpha,full[k]);bleed(q);
      for(let j=0;j<h;j++)for(let i=0;i<h;i++){const n=j*h+i,o=((oy+j)*side+ox+i)*4;for(let c=0;c<3;c++)data[o+c]=Math.min(255,Math.round(q.rgb[n*3+c]));data[o+3]=Math.min(255,Math.round(q.alpha[n]*gain*255));}
    }
    levels.push({data,width:side,height:side});yield;if(side>2)quarters=quarters.map(halve);
  }
  // The last texel stands for a leaf too far away to be drawn: what counts is only that the chain is complete.
  const last=levels[levels.length-1].data,one=new Uint8Array(4);for(let c=0;c<4;c++)one[c]=Math.round((last[c]+last[4+c]+last[8+c]+last[12+c])/4);levels.push({data:one,width:1,height:1});
  return levels;
}

import * as THREE from 'three';
import {assetPath} from '../asset-path.ts';
import type {ItemPickup} from '../item-bag.ts';
import type {Bead} from '../magatama.ts';
import type {MirrorPickup} from '../mirror-inventory.ts';
import type {Position} from '../movement.ts';
import type {NotePickup} from '../note-mesh.ts';
import type {StageId} from '../stage-profile.ts';
import {surfaceTag} from '../surface-tag.ts';
import {RELIC_TINT,relicMaterial,relicPixel,relicShared,type RelicShared} from './finish.ts';
import {RELICS,offeredBead,ward,type Detail,type RelicName,type Tie} from './geometry.ts';
import {HANG_HEIGHT,PICTURE,followBearing,noteRelic,relicDetail,relicScale,relicSwing,type RelicKind,type Swing} from './motion.ts';
export type {RelicName} from './geometry.ts';
export type {RelicKind} from './motion.ts';

/** What a bead, a supply, a mirror and a note have in common. `dropped`: it lies on the cloth, and somebody else puts it there. */
export type Pickup={position:Position;floor:number;collected:boolean;dropped?:boolean};
export type RelicEye={camera:THREE.PerspectiveCamera;sees:(x:number,z:number,floor:number)=>boolean;
 /** 0–1: how far the eyes have got used to the dark. */eyes:number;/** Candela of the beam now, 0 = off. */torch:number;lessMotion:boolean;/** Rows of pixels that are really drawn. */height:number};
export type Taken={relic:RelicName;kind:RelicKind;/** World. */from:THREE.Vector3;/** Height of its picture in the world when it was touched. */size:number;/** Its place in its row, from 0. */index:number;/** How it was turned. */turned:THREE.Quaternion};
type Own={burn?:number;call?:number;held?:number;rest?:readonly [number,number,number,number];gain?:number};
export type Relics={
 readonly shared:RelicShared;readonly phone:boolean;
 /** Settles when the painted sheet has arrived, or has failed to. */readonly arrived:Promise<unknown>;
 /** One hanging thing is one mesh, a child of the scene. Reads `at` in every step, so a dropped bead moves by itself. */
 hang(scene:THREE.Scene,name:string,relic:RelicName,kind:RelicKind,at:Pickup):THREE.Mesh;
 /** The same thing without its line: thrown, laid, on the cloth. Its owner moves it, `step` chooses its detail. */
 loose(relic:RelicName,material?:THREE.Material,tie?:Exclude<Tie,'line'>):THREE.Mesh;
 /** A material of its own for a thing that burns, calls or is held. Freed with the rest. */
 material(own?:Own):THREE.MeshStandardMaterial;
 /** For `createGoalMeshes`. */offered(color:'blue'|'red'|'gold'):{geometry:THREE.BufferGeometry;material:THREE.MeshStandardMaterial};
 /** Makes what this night shows, a small piece per step. */prepare(names:readonly RelicName[]):Generator<string|undefined,void>;
 step(seconds:number,eye:RelicEye):void;
 /** Draws one frame with every shape of this night before the camera, so that no first sight has to load one. */
 rehearse(scene:THREE.Scene,camera:THREE.Camera,draw:()=>void):void;
 /** The eye of the last step. */readonly eye:RelicEye|null;
 /** What was picked up since the last step, nearest first. Array and entries are reused. */readonly taken:readonly Taken[];
 dispose():void;
};

// ---- Shapes: made once per page and kept from night to night ------------------------------------------------------------
/** One set of vertices in three lengths, the height of the knot, and how long the line above it is. */
type Shape={ties:Readonly<Record<Tie,THREE.BufferGeometry>>;knot:number;line:number};
type Colour='blue'|'red'|'gold';
const shapes=new Map<string,Shape>(),altar=new Map<Colour,ReturnType<typeof offeredBead>>(),COLOURS:readonly string[]=['blue','red','gold'];
/** Only the beads have a middle shape. */
const detailOf=(name:RelicName,d:Detail):Detail=>d==='mid'&&!COLOURS.includes(name)?'far':d;
/** The first part of a shape as a thing of its own; both lie in the same buffers. */
function cut(whole:THREE.BufferGeometry,count:number){
 const index=whole.index!;if(count===index.count)return whole;
 const g=new THREE.BufferGeometry(),box=new THREE.Box3(),v=new THREE.Vector3(),p=whole.getAttribute('position');
 for(const [name,data] of Object.entries(whole.attributes))g.setAttribute(name,data);
 g.setIndex(index);g.setDrawRange(0,count);for(let i=0;i<count;i++)box.expandByPoint(v.fromBufferAttribute(p,index.getX(i)));
 g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new THREE.Sphere());g.name=whole.name;return g;
}
function* shaping(name:RelicName,detail:Detail):Generator<undefined,Shape>{
 const d=detailOf(name,detail),key=name+'/'+d,known=shapes.get(key);if(known)return known;
 const {geometry:line,bare,tied}=yield* RELICS[name](d).forge();
 // A sheet that hangs has a belly; on the floor it lies almost flat, which is another shape.
 const none=name==='ward'?(yield* ward(d,'none').forge()).geometry:cut(line,bare);yield;
 const shape:Shape={ties:{line,loop:cut(line,tied),none},knot:line.userData.knot as number,line:line.userData.line as number};
 shapes.set(key,shape);return shape;
}
/** The shape at once: from the store, or worked out on the spot. */
export function relicShape(name:RelicName,detail:Detail):Shape{const work=shaping(name,detail);for(;;){const step=work.next();if(step.done)return step.value;}}
/** Every shape a page can need, a small piece per step: for idle time while the visitor still reads the title. */
export function* forgeRelics(names:readonly RelicName[],details:readonly Detail[]):Generator<undefined,void>{for(const d of details)for(const name of names)yield* shaping(name,d);}
export const RELIC_NAMES=Object.keys(RELICS) as readonly RelicName[];
/** The names one night needs, each once: always the three beads, a bell and a ward to use, and the cloth of a capture. */
export function relicNames(beads:readonly Bead[],items:readonly ItemPickup[],mirrors:readonly MirrorPickup[],notes:readonly NotePickup[]):RelicName[]{
 return [...new Set<RelicName>(['blue','red','gold',...beads.map(b=>b.color),'bell','ward',...items.map(i=>i.kind),...(mirrors.length?['mirror' as const]:[]),...notes.map(n=>noteRelic(n.id)),'bundle'])];
}

// ---- One night ----------------------------------------------------------------------------------------------------------
const LEVELS:readonly Detail[]=['near','mid','far'];
/** How close the visitor must be for a thing that is gone to have been taken by hand. */
const TAKEN_WITHIN=2.5;
/** From this distance on nobody can tell a flat thing's near shape from its far one. */
const LOOSE_NEAR=6.5,LOOSE_FAR=7.5;
type Find=Taken&{away:number};
type Hung={readonly mesh:THREE.Mesh;readonly relic:RelicName;readonly kind:RelicKind;readonly at:Pickup;phase:number;base:number;bearing:number;detail:0|1|2;gone:boolean;/** Whether it was ever in sight. */seen:boolean;readonly find:Find;/** Near, middle, far; each looked up once. */readonly shapes:(Shape|undefined)[]};
type Loose={readonly mesh:THREE.Mesh;readonly relic:RelicName;readonly tie:Tie;near:boolean};
export function createRelics({stage,phone,lit,offline=false}:{stage:StageId;phone:boolean;lit:(m:THREE.MeshStandardMaterial)=>void;/** Fetches no picture: for tests without a page. */offline?:boolean}):Relics{
 const shared=relicShared(),materials:THREE.Material[]=[],hung:Hung[]=[],loose:Loose[]=[],finds:Find[]=[],swing:Swing={yaw:0,sway:0},offers=new Map<Colour,THREE.MeshStandardMaterial>();
 shared.relicTint.value.fromArray(RELIC_TINT[stage]);
 // White until the sheet is here: paper stays blank and castings plain, but nothing is black.
 const blank=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);blank.needsUpdate=true;shared.relicPaint.value=blank;
 let sheet:THREE.Texture=blank,disposed=false,last=NaN,eye:RelicEye|null=null;const tonight=new Set<RelicName>();
 const arrived=offline?Promise.resolve():new Promise<void>(settle=>{new THREE.TextureLoader().load(assetPath(`/relics/atlas-${phone?512:1024}.webp`),t=>{
  if(disposed)t.dispose();else{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;sheet=t;shared.relicPaint.value=t;blank.dispose();}
  settle();
 },undefined,()=>settle());});
 const material=(own:Own={})=>{const m=relicMaterial(shared,{...own,phone,lit});surfaceTag(m,0);materials.push(m);return m;},hanging=material();
 const put=(mesh:THREE.Mesh,name:string)=>{mesh.name=name;mesh.castShadow=mesh.receiveShadow=false;return mesh;};
 /** How one thing hangs before this eye, or that it was taken since the last look. */
 const show=(h:Hung,seconds:number,dt:number,e:RelicEye)=>{
  const {at,mesh}=h,{x,z}=at.position,p=e.camera.position,dx=p.x-x,dz=p.z-z,flat=Math.hypot(dx,dz);
  if(at.collected){if(!h.gone){h.gone=true;if(flat<TAKEN_WITHIN)found(h,flat);}mesh.visible=false;return;}
  h.gone=false;if(!e.sees(x,z,at.floor)){mesh.visible=false;return;}
  const distance=Math.hypot(flat,p.y-at.floor-HANG_HEIGHT),detail=relicDetail(h.kind,distance,phone,h.detail),shape=h.shapes[detail]??(h.shapes[detail]=relicShape(h.relic,LEVELS[detail])),toward=Math.atan2(dx,dz);h.detail=detail;
  // Out of sight it turned on by itself: whoever comes round the corner sees its broad side.
  h.bearing=h.seen&&mesh.visible?followBearing(h.bearing,toward,dt):toward;h.seen=mesh.visible=true;
  if(at.dropped){mesh.geometry=shape.ties.none;return;}
  mesh.geometry=shape.ties.line;const size=relicScale(h.kind,distance),top=shape.knot*size+shape.line;
  relicSwing(h.kind,seconds,h.phase,distance,h.bearing,h.base,e.lessMotion,swing);
  // It sways about the upper end of its line, whose length is the same at every size.
  mesh.scale.setScalar(size);mesh.rotation.set(0,swing.yaw,swing.sway,'ZYX');mesh.position.set(x+Math.sin(swing.sway)*top,at.floor+HANG_HEIGHT+top*(1-Math.cos(swing.sway)),z);
 };
 const found=(h:Hung,distance:number)=>{
  const {find,mesh}=h;find.from.copy(mesh.position);find.size=mesh.scale.y*PICTURE[h.kind][0];find.turned.copy(mesh.quaternion);find.away=distance;find.index=-1;
  for(const o of hung)if(o.kind===h.kind&&o.at.collected)find.index++;
  finds.push(find);for(let i=finds.length-1;i>0&&finds[i-1].away>distance;i--){finds[i]=finds[i-1];finds[i-1]=find;}
 };
 return {
  shared,phone,arrived,taken:finds,material,get eye(){return eye;},
  hang(scene,name,relic,kind,at){
   const shape=relicShape(relic,'far'),mesh=put(new THREE.Mesh(shape.ties.line,hanging),name),{x,z}=at.position,turn=x*.37+z*.61;
   mesh.position.set(x,at.floor+HANG_HEIGHT,z);mesh.visible=!at.collected;scene.add(mesh);
   hung.push({mesh,relic,kind,at,phase:turn-Math.floor(turn),base:x+z*.7,bearing:0,detail:2,gone:at.collected,seen:false,find:{relic,kind,from:new THREE.Vector3(),size:0,index:0,turned:new THREE.Quaternion(),away:0},shapes:[undefined,undefined,shape]});return mesh;
  },
  loose(relic,own=hanging,tie='none'){const mesh=put(new THREE.Mesh(relicShape(relic,phone?'far':'near').ties[tie],own),relic);loose.push({mesh,relic,tie,near:!phone});return mesh;},
  offered(color){
   let shape=altar.get(color),m=offers.get(color);if(!shape)altar.set(color,shape=offeredBead(color,'mid'));
   // Here the thing is meant to be looked at, so it takes more of the night's light than one that has to be found.
   if(!m)offers.set(color,m=material({rest:shape.rest,gain:.85}));return {geometry:shape.geometry,material:m};
  },
  *prepare(names){
   for(const name of names){tonight.add(name);yield* forgeRelics([name],phone?['far','mid']:['far','near']);yield;}
   for(const color of ['blue','red','gold'] as const){if(!altar.has(color))altar.set(color,offeredBead(color,'mid'));yield;}
  },
  step(seconds,e){
   const dt=seconds>last?Math.min(.1,seconds-last):0;last=seconds;eye=e;finds.length=0;
   shared.relicTime.value=seconds;shared.relicEyes.value=e.eyes;shared.relicTorch.value=e.torch;shared.relicPixel.value=relicPixel(e.camera.fov,e.height>0?e.height:720);
   for(const h of hung)show(h,seconds,dt,e);
   if(phone)return;
   for(const l of loose){if(!l.mesh.visible)continue;const near=l.mesh.position.distanceTo(e.camera.position)<(l.near?LOOSE_FAR:LOOSE_NEAR);if(near!==l.near){l.near=near;l.mesh.geometry=relicShape(l.relic,near?'near':'far').ties[l.tie];}}
  },
  rehearse(scene,camera,draw){
   const group=new THREE.Group();group.position.copy(camera.position);group.quaternion.copy(camera.quaternion);
   for(const name of tonight)for(const d of phone?['far','mid'] as const:['far','near'] as const)for(const tie of ['line','none'] as const){const m=new THREE.Mesh(relicShape(name,d).ties[tie],hanging);m.position.z=-3;m.scale.setScalar(.2);m.frustumCulled=false;group.add(m);}
   scene.add(group);try{draw();}finally{group.removeFromParent();}
  },
  dispose(){
   disposed=true;for(const {mesh} of [...hung,...loose])mesh.removeFromParent();hung.length=loose.length=finds.length=0;
   for(const m of materials)m.dispose();sheet.dispose();blank.dispose();
   // The shapes stay for the next night, but not in the memory of this one's graphics card, nor may they hold on to its renderer.
   for(const {ties} of shapes.values())for(const g of Object.values(ties))g.dispose();for(const {geometry} of altar.values())geometry.dispose();
  },
 };
}

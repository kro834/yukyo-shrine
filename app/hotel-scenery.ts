import * as THREE from 'three';
import {chamferedBox} from './chamfered-box.ts';
import {HOTEL_LIFT} from './hotel-layout.ts';
import type {HotelElevator} from './hotel-elevator.ts';
import {surfaceUV} from './surface-uv.ts';
import {agedFinish} from './surface-finish.ts';
import type {MaterialKey} from './world-materials.ts';
import {dressHotel} from './hotel/papers.ts';
export {hotelLamp,hotelSofa,type HotelAdd,type HotelBed,type HotelFixture} from './hotel/furniture.ts';
export {buildHotelRoom} from './hotel/rooms.ts';

export const HOTEL_MATERIALS={hotelBulb:{color:'#c4b89d',emissive:'#e2b889',emissiveIntensity:1.5,roughness:1},hotelLampShade:{color:'#d2b99a',emissive:'#bf8851',emissiveIntensity:1.1,roughness:1,side:THREE.DoubleSide},hotelLinen:{color:'#d1cfc3',roughness:.96,side:THREE.DoubleSide},hotelOak:{color:'#51463b',roughness:.55},hotelLeather:{color:'#282a28',roughness:.54},hotelBrass:{color:'#95876b',roughness:.48,metalness:.8},hotelShade:{color:'#b7ada0',roughness:1},hotelPorcelain:{color:'#c5c4bc',roughness:.22},hotelGlass:{color:'#121920',roughness:.30,metalness:.12},
  // Dyed by their vertices: one paper for every wing, one weave for every runner, one sheet for all that is printed.
  hotelPaper:{color:'#ffffff',roughness:.93,vertexColors:true},hotelRug:{color:'#ffffff',roughness:1,vertexColors:true},hotelPrint:{color:'#ffffff',roughness:.72,vertexColors:true}} as const;
type Mat=MaterialKey;
export function hotelTextureUV(g:THREE.BufferGeometry,m:string){if(!m.startsWith('hotel')||g.userData.surfaceUV==='authored')return;surfaceUV(g,m==='hotelLinen'?3.5:m==='hotelOak'?.35:1);g.userData.surfaceUV='authored';}
export function createHotelElevatorMeshes(scene:THREE.Scene,mats:Record<Mat,THREE.MeshStandardMaterial>,runtime:HotelElevator){
 dressHotel(mats);const root=new THREE.Group(),cab=new THREE.Group(),panels:THREE.Mesh[][]=[],cabinDoors:THREE.Mesh[]=[];
 root.name='hotel-elevator';cab.name='hotel-elevator-cabin';root.position.set(HOTEL_LIFT.x,0,HOTEL_LIFT.z);root.add(cab);scene.add(root);
 const diffuser=new THREE.MeshStandardMaterial({color:'#b6b7a7',emissive:'#d3c4a5',emissiveIntensity:.65,roughness:1}),indicator=new THREE.MeshStandardMaterial({color:'#51382b',emissive:'#ac613a',emissiveIntensity:.75,roughness:1}),doorMetal=new THREE.MeshStandardMaterial({color:'#69685f',metalness:.72,roughness:.60});agedFinish(doorMetal,'lacquer');
 const put=(parent:THREE.Object3D,x:number,y:number,z:number,w:number,h:number,d:number,m:Mat|THREE.MeshStandardMaterial)=>{const g=chamferedBox(w,h,d,.006);surfaceUV(g,.5);const o=new THREE.Mesh(g,typeof m==='string'?mats[m]:m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
 // A continuous opaque shaft surrounds the moving car. The only openings are
 // the three sealed landing portals, never a view into stacked room geometry.
 for(const side of [-1,1])put(root,side*1.56,6.45,0,.12,13.1,3.2,'black');
 put(root,0,6.45,-1.56,3.2,13.1,.12,'black');put(root,0,13,0,3.2,.14,3.2,'black');
 put(cab,0,-.065,0,2.7,.13,2.7,'parallelTiles');put(cab,0,2.65,0,2.7,.12,2.7,'hotelOak');
 put(cab,0,1.3,-1.35,2.8,2.6,.12,'hotelOak');
 put(cab,0,1.62,-1.277,1.98,1.48,.025,'hotelGlass');put(cab,0,1.06,-1.23,2.45,.048,.05,'hotelBrass');
 for(const side of [-1,1]){
  put(cab,side*1.35,1.3,0,.12,2.6,2.8,'hotelOak');put(cab,side*1.23,1.06,0,.055,.055,2.5,'hotelBrass');
  put(cab,side*1.277,.14,0,.035,.23,2.6,'hotelBrass');
  for(const z of [-.85,0,.85])put(cab,side*1.279,1.58,z,.022,1.86,.022,'hotelBrass');
  const leaf=put(cab,side*.65,1.28,1.30,1.30,2.56,.07,doorMetal);leaf.name='hotel-cabin-door';if(side<0)put(leaf,.65,0,.045,.025,2.55,.025,'black').name='hotel-cabin-door';cabinDoors.push(leaf);
 }
 put(cab,0,.003,1.42,2.7,.05,.31,'hotelBrass');put(cab,0,2.53,1.28,2.65,.08,.13,'hotelOak');
 put(cab,1.267,1.42,.74,.035,.72,.23,'hotelBrass');
 for(const y of [1.19,1.38,1.57])put(cab,1.241,y,.74,.018,.052,.052,indicator);
 put(cab,0,2.52,1.266,.50,.10,.024,'black');
 const floorIndicators=[0,1,2].map(i=>put(cab,(i-1)*.13,2.52,1.245,.055,.05,.012,'hotelShade'));
 put(cab,0,2.57,0,.88,.025,.64,diffuser);
 const light=new THREE.PointLight('#d5b995',3.1,4.2,2);light.name='hotel-cabin-light';light.position.set(HOTEL_LIFT.x,2.36,HOTEL_LIFT.z);scene.add(light);
 // Low emergency strips remain readable through a slow voltage sag.
 put(cab,0,.15,-1.27,.38,.025,.02,indicator);
 for(const floor of HOTEL_LIFT.floors){const level:THREE.Mesh[]=[];
  for(const side of [-1,1]){put(root,side*1.46,floor+1.4,1.53,.20,2.8,.15,'hotelOak');const leaf=put(root,side*.675,floor+1.28,1.49,1.35,2.56,.09,doorMetal);leaf.name='hotel-landing-door';if(side<0)put(leaf,.675,0,.055,.025,2.55,.025,'black').name='hotel-landing-door';level.push(leaf);}
  put(root,0,floor+3.65,1.53,3.12,2.2,.14,'black');put(root,0,floor+2.70,1.58,3.12,.26,.17,'hotelOak');
  put(root,0,floor+.01,1.59,3.1,.05,.30,'hotelBrass');
  put(root,1.65,floor+1.22,1.61,.12,.23,.065,'hotelBrass');put(root,1.65,floor+1.25,1.65,.037,.037,.01,indicator);panels.push(level);
 }
 return {update(viewer:{x:number;z:number},horror=true){
  const state=runtime.presentation(horror);root.visible=Math.hypot(viewer.x-HOTEL_LIFT.x,viewer.z-HOTEL_LIFT.z)<100;cab.position.y=runtime.y;
  panels.forEach((pair,i)=>pair.forEach((p,j)=>p.position.x=(j?1:-1)*(.675+state.landingDoors[i]*1.32)));
  cabinDoors.forEach((p,j)=>p.position.x=(j?1:-1)*(.65+state.cabinDoors*1.31));
  light.position.y=runtime.y+2.36;light.intensity=root.visible?3.1*state.light:0;diffuser.emissiveIntensity=.65*state.light;
  floorIndicators.forEach((p,i)=>p.material=i===runtime.floor?indicator:mats.hotelShade);
 },dispose(){root.removeFromParent();light.removeFromParent();root.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});diffuser.dispose();indicator.dispose();doorMetal.dispose();}};
}

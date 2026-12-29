import * as THREE from 'three';

// Navigation uses local storey height; this shared terrain datum places every
// rendered floor, actor and fixture on the same five mountain terraces.
export function mountainHeight(z:number){
 let y=0;
 for(const midpoint of [-114,-38,38,114]){
  const t=Math.max(0,Math.min(1,(z-midpoint+10)/20));
  y+=6*t*t*(3-2*t);
 }
 return y;
}
export function mountainGrade(z:number){
 let d=0;for(const midpoint of [-114,-38,38,114]){const t=(z-midpoint+10)/20;if(t>0&&t<1)d+=1.8*t*(1-t);}return d;
}
export function mountainGeometry(g:THREE.BufferGeometry){
 if(g.userData.mountainTerrain)return g;
 const p=g.getAttribute('position');for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+mountainHeight(p.getZ(i)));
 p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.mountainTerrain=true;return g;
}

/** A render transaction keeps local physics coordinates stable between frames.
 * Static terrain is baked once; movable roots and lights receive their own datum.
 * Restoring in finally prevents cumulative elevation or changing input behaviour.
 */

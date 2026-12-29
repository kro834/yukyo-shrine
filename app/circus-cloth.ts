import * as THREE from 'three';

/** Metre-sized hanging cloth. Broad folds are geometry, the small pleats between them belong to the surface
 * (circus-fabric.ts): a bay of wall costs a quarter of what it did when every pleat had its own vertices. Tension
 * flattens the folds under the rope; the free hem swings out. Everything stays inside the wall's own thickness. */
export function hangingCanvas(width:number,height:number,phase=0,amplitude=.062,lightweight=false){
 const columns=Math.ceil(width*(lightweight?3:5.5)),levels=lightweight?[0,.5,1]:[0,.3,.72,1],rows=levels.length-1;
 // The coarse cloth has three vertices a metre: a quicker wave would only make it jagged.
 const second=lightweight?4.3:11.3;
 const positions:number[]=[],uv:number[]=[],indices:number[]=[];
 for(const v of levels)for(let column=0;column<=columns;column++){
  const u=column/columns,x=(u-.5)*width;
  const free=1-v,tension=.26+.74*Math.sin(free*Math.PI/2);
  // Two waves that never meet twice in the same way: no bay looks stamped.
  const fold=Math.sin(x*6.9+phase+.5*free)+.42*Math.sin(x*second+phase*2.3-.7*free);
  const sag=.022*Math.sin(u*Math.PI*4)**2*free*free;
  positions.push(x,Math.max(0,v*height-sag),amplitude*fold*tension/1.42);
  // Physical coordinates avoid a coarse, stretched weave on tall screens.
  uv.push(x,height*v);
 }
 for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
  const a=row*(columns+1)+column,b=a+columns+1;
  indices.push(a,a+1,b,b,a+1,b+1);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 geometry.userData.surfaceUV='authored';return geometry;
}

import * as THREE from 'three';

/** Keep curved surfaces continuous and timber grain aligned before batching. */
export function surfaceUV(g:THREE.BufferGeometry,scale:number,grain?:'timber'|'timber-photo'|'floor'){
 const uv=g.getAttribute('uv');if(!uv)return;
 if(g instanceof THREE.CylinderGeometry){
  const {height,radialSegments,heightSegments,thetaLength}=g.parameters;
  const radiusTop=g instanceof THREE.ConeGeometry?0:g.parameters.radiusTop,radiusBottom=g instanceof THREE.ConeGeometry?g.parameters.radius:g.parameters.radiusBottom;
  const sideVertices=(radialSegments+1)*(heightSegments+1),radius=(radiusTop+radiusBottom)/2;
  for(let i=0;i<uv.count;i++){
   if(grain==='timber-photo')uv.setXY(i,.035+uv.getY(i)*.93,.76+uv.getX(i)*.09);
   // A turned pillar is one board: stay inside a single cedar plank and mirror
   // around the circumference, so no plank seams or wrap line appear.
   else if(grain==='timber'&&i<sideVertices)uv.setXY(i,.212+.076*(1-Math.abs(2*uv.getX(i)-1)),uv.getY(i)*height*scale);
   else if(i<sideVertices)uv.setXY(i,uv.getX(i)*thetaLength*radius*scale,uv.getY(i)*height*scale);
   else uv.setXY(i,(uv.getX(i)-.5)*2*Math.max(radiusTop,radiusBottom)*scale,(uv.getY(i)-.5)*2*Math.max(radiusTop,radiusBottom)*scale);
  }
  return;
 }
 if(g instanceof THREE.LatheGeometry){
  // Going round, every vertex of a turned piece would choose a side of the box projection for itself, and between two
  // choices the picture is pulled into streaks. It is wound about the axis instead: whole turns where the picture fits,
  // else to the far side and back, so that no line shows where it closes.
  const {points,phiLength}=g.parameters,run=[0];for(let j=1;j<points.length;j++)run.push(run[j-1]+points[j].distanceTo(points[j-1]));
  const length=run[run.length-1]||1,around=phiLength*run.reduce((sum,r,j)=>sum+(j?(r-run[j-1])*(points[j].x+points[j-1].x)/2:0),0)/length*scale,turns=Math.round(around);
  for(let i=0;i<uv.count;i++){
   const j=i%points.length,u=uv.getX(i),fold=1-Math.abs(2*u-1);
   if(grain==='timber-photo')uv.setXY(i,.035+run[j]/length*.93,.76+fold*.045);
   else if(grain==='timber')uv.setXY(i,.212+.076*fold,run[j]*scale);
   else uv.setXY(i,phiLength<6.28?u*around:turns&&Math.abs(turns/around-1)<.34?u*turns:fold*around/2,run[j]*scale);
  }
  return;
 }
 if(g instanceof THREE.TubeGeometry){
  const {path,radius}=g.parameters,length=path.getLength();
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*length*scale,uv.getY(i)*2*Math.PI*radius*scale);
  return;
 }
 const p=g.getAttribute('position'),n=g.getAttribute('normal');if(!p||!n)return;
 g.computeBoundingBox();const bounds=g.boundingBox!,size=bounds.getSize(new THREE.Vector3()).toArray(),center=bounds.getCenter(new THREE.Vector3()).toArray();
 const axes=[0,1,2].sort((a,b)=>size[b]-size[a]);
 // A broad wall panel has upright boards; a beam's fibres follow its length.
 const along=(grain==='timber'||grain==='timber-photo')&&size[axes[0]]>=2.5*size[axes[1]]?axes[0]:1;
 for(let i=0;i<p.count;i++){
  const normal=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))],point=[p.getX(i),p.getY(i),p.getZ(i)];
  const face=normal[1]>Math.max(normal[0],normal[2])?1:normal[0]>normal[2]?0:2;
  if(grain==='timber'||grain==='timber-photo'){
   const cross=[0,1,2].find(axis=>axis!==face&&axis!==along)??0;
   const lengthAxis=face===along?[0,1,2].find(axis=>axis!==face&&axis!==cross)!:along;
   // A beam is one continuous board: exclude the photograph's dark end seams.
   if(grain==='timber-photo')uv.setXY(i,.5+(point[lengthAxis]-center[lengthAxis])*.93/Math.max(size[lengthAxis],.001),.805+(point[cross]-center[cross])*Math.min(1/1.5,.09/Math.max(size[cross],.001)));
   else uv.setXY(i,.45+(point[cross]-center[cross])*.30,point[lengthAxis]/2.5);
  }else if(grain==='floor'&&face===1)uv.setXY(i,point[2]*scale,point[0]*scale);
  else uv.setXY(i,point[face===0?2:0]*scale,point[face===1?2:1]*scale);
 }
}

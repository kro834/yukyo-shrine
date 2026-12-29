import type {StaticBatch} from './static-batch.ts';
import {pieceHash,plankCrop} from './timber-crop.ts';

/** How far the sheet lies below the boards: too little to be seen as depth, enough never to show through them. */
const SHEET=.004;
/** World-aligned 250 mm floorboards in staggered 2 m lengths, one quad a board. A tile cut is not a joint: the outline of
 * the complete board travels with the clipped piece, so grain and arris continue across scene cells. The corners of one
 * board touch the middle of its neighbours, where rounding leaves holes of a pixel; a whole sheet just below fills them. */
export function floorBoards(batch:StaticBatch,material:string,x:number,z:number,width:number,depth:number,y:number){
 const pitch=.25,length=2,minX=x-width/2,maxX=x+width/2,minZ=z-depth/2,maxZ=z+depth/2;
 for(let row=Math.floor(minX/pitch+1e-6);row<Math.ceil(maxX/pitch-1e-6);row++){
  const left=row*pitch,a=Math.max(minX,left),b=Math.min(maxX,left+pitch);if(b-a<1e-6)continue;
  const phase=((row%3)+3)%3*length/3;
  for(let joint=Math.floor((minZ-phase)/length+1e-6);joint<Math.ceil((maxZ-phase)/length-1e-6);joint++){
   const start=joint*length+phase,c=Math.max(minZ,start),d=Math.min(maxZ,start+length);if(d-c<1e-6)continue;
   const hash=pieceHash(row,joint,3.7),flip=((row+joint)%2+2)%2===0,[low,high]=plankCrop(pieceHash(joint,row,9.1)),crop=.015+.24*hash;
   batch.board(material,1,1,y,[a,c],[b,d],[left,start,left+pitch,start+length],(px,pz)=>{const u=(pz-start)/length;return [crop+.70*(flip?1-u:u),low+(high-low)*(px-left)/pitch];});
  }
 }
 const [low,high]=plankCrop(.5);
 batch.board(material,1,1,y-SHEET,[minX,minZ],[maxX,maxZ],[minX-1,minZ-1,maxX+1,maxZ+1],(px,pz)=>[.1+.7*(pz-minZ)/depth,low+(high-low)*(px-minX)/width]);
}

/** Upright boards on a wall face. `x`,`z` is a point on the visible plane, `nx`,`nz` its outward normal. */
export function wallBoards(batch:StaticBatch,material:string,x:number,z:number,nx:number,nz:number,width:number,bottom:number,top:number,pitch:number,variation:number){
 const axis=nx?0:2,sign=(nx||nz)>0?1:-1,plane=nx?x:z,middle=nx?z:x,count=Math.max(1,Math.round(width/pitch)),step=width/count,height=top-bottom;
 for(let i=0;i<count;i++){
  const left=middle-width/2+i*step,right=left+step,hash=pieceHash(i+variation*13.7,plane,middle),[low,high]=plankCrop(pieceHash(i*3.1+variation,middle,plane)),reach=Math.min(.86,Math.max(.3,height*.3)),start=.05+hash*(.90-reach),flip=hash*7%1>.5;
  const uv=(along:number,y:number):[number,number]=>{const t=(y-bottom)/height;return [start+reach*(flip?1-t:t),low+(high-low)*(along-left)/step];};
  // board() takes the two in-plane axes in ascending order: (y, z) for an X face and (x, y) for a Z face.
  if(axis===0)batch.board(material,0,sign,plane,[bottom,left],[top,right],[bottom,left,top,right],(y,along)=>uv(along,y));
  else batch.board(material,2,sign,plane,[left,bottom],[right,top],[left,bottom,right,top],(along,y)=>uv(along,y));
 }
}

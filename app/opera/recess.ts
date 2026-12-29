import {ALL,NY,PY} from '../static-batch.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Joiner} from './joiner.ts';

/** A room of its own behind the wall, up to a metre deep. */
export type Recess={/** half its width */half:number;low:number;high:number;/** metres behind the face of the wall */deep:number;/** Its walls. */lining:MaterialKey;/** Where the shaft over it ends, if it goes on upwards behind the wall. */shaft?:number};
/** Thickness of a wall and the middle of it, measured like everything else from its face. */
export const THICK=.30;
/** The wall of a bay with the opening cut out of it, and the room behind. */
export function cut(j:Joiner,h:number,{half,low,high,deep,lining,shaft}:Recess){
  const m=-THICK/2,side=2-half,{box,quad}=j,key:MaterialKey='concrete';
  // Four pieces about the opening; where two of them meet there is no face.
  for(const s of [-1,1])box(s*(half+side/2),h/2,m,side,h,THICK,key,ALL&~NY);
  if(low>.01)box(0,low/2,m,half*2,low,THICK,key,j.f.IN|PY);
  if(high<h-.01)box(0,(high+h)/2,m,half*2,h-high,THICK,key,j.f.IN|NY|PY);
  const back=-deep,rim=-THICK,top=shaft??high;
  quad(lining,[-half,low,back],[half,low,back],[half,top,back],[-half,top,back]);
  quad(lining,[-half,low,rim],[-half,low,back],[-half,top,back],[-half,top,rim]);quad(lining,[half,low,back],[half,low,rim],[half,top,rim],[half,top,back]);
  quad(lining,[-half,low,rim],[half,low,rim],[half,low,back],[-half,low,back]);
  quad(shaft?'black':lining,[-half,top,back],[half,top,back],[half,top,rim],[-half,top,rim]);
  // Who stands close and looks up sees the inner side of the wall.
  if(shaft)quad(lining,[half,high,rim],[-half,high,rim],[-half,shaft,rim],[half,shaft,rim]);
}

import {noise,smooth} from '../sculpt.ts';
import {line,mound} from '../relief.ts';
import type {Person} from './_hatred-faces.ts';

/** Six people whom somebody wanted gone, from the floor up. None of them is a type: each has a jaw, a nose and a tiredness of
 * its own, and none looks angry at being here, except the one who always frowned. Centimetres; the column lies behind them. */
const pair=(x:number,y:number,cx:number,cy:number,rx:number,ry:number,turn=0)=>mound(x,y,cx,cy,rx,ry,turn)+mound(x,y,-cx,cy,rx,ry,-turn);
const both=(x:number,y:number,points:readonly (readonly [number,number])[],wide:number)=>line(Math.abs(x),y,points,wide,true);

export const PEOPLE:readonly Person[]=[
 // The small one. A quarter of the paper is gone and hair has grown through; the eye that is left is round with surprise.
 {x:-.07,y:.56,roll:-.21,w:7.2,h:10.2,seed:1,tone:.93,nu:20,dense:.7,outline:[[-1,.30],[-.86,.52],[-.62,.76],[-.3,.94],[0,1],[.4,1],[.75,.88],[1,.55]],
  eyes:[{x:2.9,y:1.5,w:.6,h:.02},{x:-2.75,y:1.35,w:3.0,h:2.7,arch:.56}],mouth:{x:.15,y:-4.7,w:2.5,h:2.1,full:.55,cry:[2.0,.20,0]},nose:{base:-1.9,high:1.15,wide:.80,bend:.1},
  brow:.18,cheek:.42,gaunt:-.35,fold:0,chin:.45,socket:.85,lid:.85,
  gone:(x,y)=>smooth(-.25,.25,Math.min(x*.92-.55+.9*(noise(y*.9,2.2)-.5)+.5*(noise(y*2.7,5.1)-.5),y-1.0+1.3*(noise(x*.8,7.7)-.5)+.5*(noise(x*2.3,3.9)-.5)+.12*x))},
 // A woman who was praying: lids lowered, lips parted in the middle of a word.
 {x:.08,y:.94,roll:.157,w:8.4,h:11.6,seed:2,tone:1,outline:[[-1,.27],[-.88,.44],[-.66,.68],[-.35,.89],[0,1],[.35,.99],[.7,.86],[1,.52]],
  eyes:[{x:3.15,y:1.95,w:3.7,h:.85,cant:-.12,arch:.18},{x:-3.2,y:2.05,w:3.8,h:.95,cant:-.16,arch:.18}],mouth:{x:-.1,y:-5.1,w:3.6,h:1.5,full:.95,cry:[2.0,.25,-.3]},nose:{base:-2.35,high:1.75,wide:.84},
  brow:.38,cheek:.62,gaunt:.30,fold:.10,chin:.62,socket:1.2,lid:1.22},
 // An old man. One lid has come down for good, the mouth has gone with it.
 {x:-.05,y:1.24,roll:-.105,w:8.0,h:11.2,seed:3,tone:.95,outline:[[-1,.40],[-.86,.60],[-.62,.77],[-.35,.86],[-.05,.98],[.3,.96],[.7,.86],[1,.58]],
  eyes:[{x:3.2,y:1.75,w:3.4,h:.10,cant:-.42,arch:.2},{x:-3.1,y:2.1,w:3.5,h:1.75,cant:-.10,arch:.62}],mouth:{x:.3,y:-5.0,w:5.2,h:.95,tilt:-.14,smile:-.22,full:.38,cry:[2.4,.30,1.0]},nose:{base:-2.5,high:2.05,wide:1.12,hook:.42,bend:.18},
  brow:.80,cheek:.80,gaunt:1.05,fold:.52,chin:.85,socket:1.55,lid:.95,
  own:(x,y)=>-.32*both(x,y,[[2.3,-2.0],[4.0,-3.6],[4.4,-6.2]],.55)-.30*both(x,y,[[1.6,.75],[3.1,.05],[4.8,.45]],.5)-.22*(line(x,y,[[-4.6,6.2],[-1.5,5.8],[1.4,6.1],[4.8,5.7]],.45,true)+line(x,y,[[-4.2,7.6],[-1,7.2],[2,7.5],[4.4,7.1]],.45,true))-.20*both(x,y,[[4.9,2.4],[6.2,3.0]],.4)-.35*mound(x,y,2.2,-9.2,1.2,1.4)},
 // A man of fifty, tired. He hangs at the height of your eyes.
 {x:.05,y:1.62,roll:.07,w:8.6,h:11.4,seed:4,tone:1.02,nu:28,dense:1.15,outline:[[-1,.40],[-.88,.58],[-.68,.75],[-.38,.89],[-.05,1],[.35,.98],[.72,.86],[1,.60]],
  eyes:[{x:3.2,y:2.05,w:3.3,h:.72,cant:-.22,arch:.42},{x:-3.25,y:2.2,w:3.4,h:.88,cant:-.18,arch:.45}],mouth:{x:-.15,y:-5.15,w:4.7,h:.42,tilt:.02,smile:-.20,full:.58,cry:[2.4,.42,.15]},nose:{base:-2.45,high:2.0,wide:1.02,hook:.16,bend:-.12},
  brow:.62,cheek:.55,gaunt:.62,fold:.40,chin:.80,socket:1.35,lid:1.12,
  own:(x,y)=>.20*pair(x,y,3.3,.35,1.7,.6)-.24*both(x,y,[[1.7,.85],[3.2,-.15],[4.9,.3]],.42)-.16*(line(x,y,[[-3.9,6.4],[-.6,6.0],[3.6,6.5]],.4,true)+line(x,y,[[-2.9,7.7],[.3,7.4],[3.2,7.7]],.4,true))-.18*(line(x,y,[[-.55,3.7],[-.7,5.1]],.35)+line(x,y,[[.6,3.6],[.75,4.7]],.35))-.12*mound(x,y,0,-8.6,.5,1.2)},
 // A young woman who goes on being polite.
 {x:-.08,y:1.90,roll:.244,w:7.6,h:10.8,seed:5,tone:1.03,outline:[[-1,.24],[-.88,.42],[-.68,.66],[-.38,.88],[-.02,1],[.35,1],[.72,.87],[1,.52]],
  eyes:[{x:2.95,y:1.75,w:3.5,h:.50,cant:-.30,arch:1.5},{x:-2.95,y:1.75,w:3.6,h:.52,cant:-.30,arch:1.5}],mouth:{x:0,y:-4.75,w:4.2,h:.40,smile:.42,full:.72,cry:[1.6,.22,0]},nose:{base:-2.1,high:1.45,wide:.78},
  brow:.22,cheek:.80,gaunt:-.10,fold:.16,chin:.55,socket:.85,lid:1.15,own:(x,y)=>.28*pair(x,y,3.6,-1.6,2.0,1.6)-.14*both(x,y,[[2.3,-4.0],[2.75,-4.75],[2.6,-5.5]],.4)},
 // The one with the knotted brows.
 {x:.05,y:2.26,roll:-.157,w:8.3,h:11.2,seed:6,tone:.97,nu:22,outline:[[-1,.44],[-.88,.64],[-.68,.80],[-.38,.90],[-.05,1],[.35,.97],[.7,.84],[1,.56]],
  eyes:[{x:3.0,y:1.85,w:3.5,h:1.15,cant:.42,arch:.40},{x:-3.05,y:1.8,w:3.6,h:1.25,cant:.40,arch:.40}],mouth:{x:.1,y:-5.0,w:4.8,h:.50,tilt:.05,smile:-.40,full:.42,cry:[2.8,.26,-.4]},nose:{base:-2.35,high:1.95,wide:1.15,hook:.30},
  brow:.45,cheek:.72,gaunt:.45,fold:.48,chin:.95,socket:1.35,lid:.85,
  own:(x,y)=>1.0*(line(x,y,[[1.0,3.0],[2.4,4.2],[5.2,5.5]],1.05,true)+line(x,y,[[-1.0,3.0],[-2.4,4.1],[-5.3,5.3]],1.05,true))+.45*pair(x,y,.95,3.9,.75,1.5,.2)-.55*(line(x,y,[[0,2.9],[.1,5.2]],.42)+.7*both(x,y,[[1.5,4.2],[1.7,5.9]],.38))-.24*line(x,y,[[-3.6,7.2],[-.2,6.5],[3.7,7.1]],.45,true)-.25*pair(x,y,2.6,-7.0,1.1,1.6)},
];

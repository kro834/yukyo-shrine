import type {ActionId} from './bindings.ts';
import type {SlotId,TouchLayout} from './touch-layout.ts';
import type {TouchEvent} from './touch-router.ts';
/** Where the events of the glass become the actions every device shares. */
export type TouchSink={
 /** ActionState.touch */
 action(a:ActionId,down:boolean):void;
 /** TurnBack.yank: 1 turns left. */
 yank(sign:-1|1):void;
 /** The thumb began to run: a crouching visitor stands up. */
 run():void;
 /** HapticPlayer.touch */
 feel(id:'press'|'petal'|'run'):void;
};
/** A tap this close to the middle of the picture is meant for the thing that is seen there. */
export const TAP_REACH=120;
const ACTION:Readonly<Record<SlotId,ActionId|null>>={use:'use',kit:'item',burst:'burst',light:'light',crouch:'crouch',stop:'timeStop',menu:'menu',run:null};
export function spendTouches(events:readonly TouchEvent[],layout:TouchLayout,to:TouchSink){
 const once=(a:ActionId)=>{to.action(a,true);to.action(a,false);};
 for(const e of events)switch(e.type){
  case 'press':case 'release':{
   const a=e.slot==='crouch'&&e.turn?'turn':ACTION[e.slot];
   if(a)to.action(a,e.type==='press');
   if(e.type==='press')to.feel('press');
   break;
  }
  case 'petal':once(e.id);to.feel('petal');break;
  case 'wheel':if(e.open)to.feel('petal');break;
  case 'strip':once('map');break;
  case 'tap':if(Math.hypot(e.x-layout.w/2,e.y-layout.h/2)<=TAP_REACH)once('use');break;
  case 'yank':to.yank(e.turn);break;
  case 'run':to.run();to.feel('run');break;
 }
}
/** Act on every touch, including a second finger; suppress its compatibility click. */
export class TouchActionGate {
  private last=new Map<string,number>();
  down(key:string,pointerType:string,time:number){if(pointerType!=='touch'&&pointerType!=='pen')return false;this.last.set(key,time);return true;}
  end(key:string,pointerType:string,time:number){if(pointerType==='touch'||pointerType==='pen')this.last.set(key,time);}
  click(key:string,detail:number,time:number){return detail===0||time-(this.last.get(key)??-Infinity)>700;}
}

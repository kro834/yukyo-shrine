import {ActionState} from '../app/action-state.ts';
import {DEFAULT_BINDINGS,type ActionId} from '../app/bindings.ts';
import {normalizePad,type Pad} from '../app/gamepad-input.ts';
/** What the buttons of a pad begin, one frame after the other, read the way the page reads them. */
export function padPresses(){
 const act=new ActionState(DEFAULT_BINDINGS),actions=Object.keys(DEFAULT_BINDINGS.pad) as ActionId[];
 return (pad:Pad):readonly ActionId[]=>{act.endFrame();act.pad(normalizePad(pad));return actions.filter(a=>act.pressed(a));};
}

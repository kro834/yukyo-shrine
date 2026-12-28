/** A tall screen crops the sides of the view and a wide one stretches them; keep the horizontal angle livable.
 * The visitor's setting shifts both limits, so the slider still acts everywhere. */
const DEG=180/Math.PI;
export const horizontalFov=(vertical:number,aspect:number)=>2*Math.atan(Math.tan(vertical/DEG/2)*aspect)*DEG;
const verticalFor=(horizontal:number,aspect:number)=>2*Math.atan(Math.tan(horizontal/DEG/2)/aspect)*DEG;
export function effectiveFov(setting:number,aspect:number,phone:boolean):number{
 if(!(aspect>0)||!Number.isFinite(aspect)||!Number.isFinite(setting))return setting;
 const h=horizontalFov(setting,aspect),low=50+(setting-70)*.4,high=104+(setting-70)*.6;
 if(h<low)return Math.max(setting,Math.min(95,verticalFor(low,aspect)));
 if(phone&&h>high)return Math.min(setting,Math.max(50,verticalFor(high,aspect)));
 return setting;
}

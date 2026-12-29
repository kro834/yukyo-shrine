/** Every play control sits on one ring around the resting look thumb. The spot where that thumb lands and the corner
 * under its base stay empty, so resting or swiping never presses anything. CSS pixels, measured from the safe corner.
 * This is the only source of places: the buttons are drawn and the fingers are judged by the same circles. */
export type SlotId='use'|'kit'|'burst'|'light'|'crouch'|'stop'|'run'|'menu';export type PetalId='bell'|'ward'|'mirror';
export type Insets={top:number;right:number;bottom:number;left:number};export type Circle={x:number;y:number;r:number};
export type TouchLayout={w:number;h:number;scale:number;landscape:boolean;top:number;rest:{x:number;y:number};stick:{x:number;y:number;x0:number;x1:number;y0:number;y1:number};slots:Record<SlotId,Circle>;petals:Record<PetalId,Circle>;strip:{x:number;y:number;w:number;h:number}};
export const RING=98,PETAL_REACH=86,SLOP=8;
/** Under the strip and the row of beads nothing of the ring may start. */
export const HUD_BAND=60;
/** Degrees anticlockwise from the screen's right, as a right thumb sees them. */
export const RING_ANGLE={use:64,kit:112,burst:158,light:204,crouch:246} as const,PETAL_ANGLE={bell:90,ward:130,mirror:170} as const;
export const RADIUS={use:38,kit:28,burst:34,light:28,crouch:27,stop:26,run:26,menu:22,petal:26} as const;
export const PLAY_SLOTS=['use','kit','burst','light','crouch','stop','run','menu'] as const satisfies readonly SlotId[];
export const PETALS=['bell','ward','mirror'] as const satisfies readonly PetalId[];
/** The smallest radius a fingertip can be asked to hit. */
const LEAST=22,TABLET=700;
const LOOK_REST={portrait:92,landscape:108},WALK_REST={portrait:84,landscape:100},REST_Y=128,STOP={portrait:{a:128,d:165},landscape:{a:141,d:170}};
const cos=(d:number)=>Math.cos(d*Math.PI/180),sin=(d:number)=>Math.sin(d*Math.PI/180),sound=(v:number,otherwise=0)=>Number.isFinite(v)?Math.max(0,v):otherwise;
/** Where a tap opens the map. Follows the three places of the strip in hud.css; a tall phone gives way to the menu button beside it. */
function stripBox(w:number,h:number,top:number){
 const tall=w/h<3/4,flat=!tall&&h<480,u=tall||flat?1:Math.max(1,Math.min(w/1280,h/720,2.25)),width=tall?Math.min(264,w-124):flat?260:360*u;
 return {x:(w-width)/2,y:flat?8:top+(tall?12:12*u),w:width,h:tall||flat?44:52*u};
}
export function touchLayout(w:number,h:number,safe:Insets,o:{mirror?:boolean;scale?:number}={}):TouchLayout{
 w=Math.max(1,sound(w,390));h=Math.max(1,sound(h,844));
 const s={top:sound(safe.top),right:sound(safe.right),bottom:sound(safe.bottom),left:sound(safe.left)},wish=o.scale&&Number.isFinite(o.scale)?Math.max(.8,Math.min(1.3,o.scale)):1;
 const landscape=w>h,axis=landscape?'landscape':'portrait',edge=landscape?12:0,top=Math.max(s.top,8),bottom=Math.max(s.bottom,12),far=STOP[axis];
 const look=Math.max(o.mirror?s.left:s.right,edge),walk=Math.max(o.mirror?s.right:s.left,edge),restX=LOOK_REST[axis],kitY=REST_Y+RING*sin(RING_ANGLE.kit);
 // The chosen size gives way before the ring takes more than 60 % of the width, touches the rows under the strip, or an open kit leaves the glass.
 const reach=restX-RING*cos(RING_ANGLE.burst)+RADIUS.burst,rise=Math.max(REST_Y+RING*sin(RING_ANGLE.use)+RADIUS.use,REST_Y+far.d*sin(far.a)+RADIUS.stop)+5,wheel=kitY+PETAL_REACH*sin(PETAL_ANGLE.bell)+RADIUS.petal+4;
 const scale=Math.max(.72,Math.min(wish,.6*(w-look-walk)/reach,(h-top-bottom-HUD_BAND)/rise,(h-top-bottom)/wheel)),lift=Math.min(w,h)>=TABLET?.16*h:0;
 // Where the ring cannot grow any further, the buttons themselves still grow a little.
 const grow=scale*Math.max(1,Math.min(1.12,wish/scale));
 const place=(dx:number,dy:number,r:number):Circle=>({x:w-look-dx*scale,y:h-bottom-lift-dy*scale,r:Math.max(LEAST,r)});
 const at=(a:number,d:number,r:number)=>place(restX-d*cos(a),REST_Y+d*sin(a),r);
 const slots={stop:at(far.a,far.d,RADIUS.stop*scale),run:{x:walk+(WALK_REST[axis]+66)*scale,y:h-bottom-lift-(REST_Y+96)*scale,r:Math.max(LEAST,RADIUS.run*scale)},menu:{x:w-Math.max(s.right,edge)-34,y:top+26,r:RADIUS.menu}} as Record<SlotId,Circle>;
 for(const id of ['use','kit','burst','light','crouch'] as const)slots[id]=at(RING_ANGLE[id],RING,RADIUS[id]*grow);
 // On narrow phones the optional 走る would slide under 時止め; it steps aside towards the hand that uses it.
 for(const c of [slots.stop,slots.burst]){const need=c.r+slots.run.r+5,dy=Math.abs(c.y-slots.run.y);if(dy<need)slots.run.x=Math.min(slots.run.x,c.x-Math.sqrt(need*need-dy*dy));}
 const petals={} as Record<PetalId,Circle>;
 for(const id of PETALS)petals[id]={x:slots.kit.x+PETAL_REACH*scale*cos(PETAL_ANGLE[id]),y:slots.kit.y-PETAL_REACH*scale*sin(PETAL_ANGLE[id]),r:Math.max(LEAST,RADIUS.petal*scale)};
 const rest=place(restX,REST_Y,0),l:TouchLayout={w,h,scale,landscape,top,rest:{x:rest.x,y:rest.y},slots,petals,strip:stripBox(w,h,top),
  stick:{x:walk+WALK_REST[axis]*scale,y:h-bottom-lift-REST_Y*scale,x0:0,x1:Math.min(slots.burst.x-slots.burst.r-SLOP,w*(landscape?.42:.5)),y0:h*(landscape?.24:.44),y1:h-Math.max(s.bottom-8,6)}};
 if(!o.mirror)return l;
 // The strip and the menu are not held by a thumb and stay where every phone has them.
 for(const id of PLAY_SLOTS)if(id!=='menu')slots[id]={...slots[id],x:w-slots[id].x};
 for(const id of PETALS)petals[id].x=w-petals[id].x;
 l.rest.x=w-l.rest.x;l.stick={...l.stick,x:w-l.stick.x,x0:w-l.stick.x1,x1:w};
 return l;
}
/** The nearest rim wins, so generous slop never lets one button shadow another. */
export function hitCircle<K extends string>(circles:Partial<Record<K,Circle>>,ids:readonly K[],x:number,y:number,slop=SLOP):K|null{
 let best:K|null=null,near=slop;
 for(const id of ids){const c=circles[id];if(!c)continue;const d=Math.hypot(x-c.x,y-c.y)-c.r;if(d<=near){near=d;best=id;}}
 return best;
}
export const inStrip=(l:TouchLayout,x:number,y:number)=>x>=l.strip.x&&x<=l.strip.x+l.strip.w&&y>=l.strip.y&&y<=l.strip.y+l.strip.h;

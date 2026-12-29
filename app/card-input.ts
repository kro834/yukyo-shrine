/** Choosing at the altar. A pact cannot be taken back, so no single slip of a thumb may bind one: hold, or press twice.
 * Pure, one update per frame; pad, keys, mouse and finger arrive as the same few facts. */
export const CARD={rest:.25} as const;
export class CardInput{
 index=0;progress=0;
 /** The card that one more press binds. */
 primed:number|null=null;
 private rested=0;private free=false;private open=false;private pressing=false;private answered=false;private readonly count:number;private readonly hold:number;
 /** `count` includes the decline strip, which is the last index. */
 constructor(count:number,hold:number){this.count=Math.max(1,Math.floor(count));this.hold=Math.max(.05,hold);}
 /** False while the press that offered the beads is still down, and for a quarter second after it. */
 get ready(){return this.open;}
 private go(to:number){const next=Math.max(0,Math.min(this.count-1,to)),moved=next!==this.index;if(moved){this.index=next;this.progress=0;this.pressing=false;this.primed=null;}return moved;}
 /** `down`, `up`: edges of a confirm in this frame. `pick`: the card under the pointer or finger. `holding`: any confirm or use input is down. */
 update(i:{move:-1|0|1;down:boolean;up:boolean;pick:number|null;back:boolean;holding:boolean},dt:number):{moved:boolean;confirmed:number|null}{
  // A hidden tab hands over seconds at once; they are not a hold. A slow phone draws five pictures a second, and those count in full.
  const step=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;let moved=false;
  if(this.answered)return {moved,confirmed:null};
  if(!this.open){/* The frame that sees the release may be long, and the press filled it. */this.rested=i.holding||!this.free?0:this.rested+step;this.free=!i.holding;this.open=this.rested>=CARD.rest-1e-9;}
  if(i.back)moved=this.go(this.count-1);
  else if(i.pick!==null)moved=this.go(i.pick);
  else if(i.move)moved=this.go(this.index+i.move);
  if(!this.open)return {moved,confirmed:null};
  const bind=()=>{this.answered=true;this.progress=1;return {moved,confirmed:this.index};};
  if(i.down){if(this.primed===this.index)return bind();this.pressing=true;this.progress=0;}
  if(this.pressing){
   if(i.up||!i.holding){this.pressing=false;this.progress=0;this.primed=this.index;}
   else{this.progress=Math.min(1,this.progress+(i.down?0:step/this.hold));if(this.progress>=1-1e-9)return bind();}
  }
  return {moved,confirmed:null};
 }
}

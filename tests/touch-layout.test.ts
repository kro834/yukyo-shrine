import {readFileSync} from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
import {touchLayout,hitCircle,inStrip,RING,HUD_BAND,PETALS,type Insets,type SlotId} from '../app/touch-layout.ts';
const Z={top:0,right:0,bottom:0,left:0};
const DEVICES:[string,number,number,Insets][]=[
 ['iPhone 14 PWA portrait',390,844,{top:47,right:0,bottom:34,left:0}],['iPhone 14 Safari portrait',390,664,Z],['iPhone 14 landscape',844,390,{top:0,right:47,bottom:21,left:47}],['iPhone 14 Safari landscape bar',844,340,{top:0,right:47,bottom:21,left:47}],
 ['iPhone 16 Pro PWA',402,874,{top:62,right:0,bottom:34,left:0}],['iPhone 16 Pro landscape',874,402,{top:0,right:62,bottom:21,left:62}],['iPhone SE portrait',375,667,Z],['iPhone SE Safari',375,553,Z],['iPhone SE landscape',667,375,Z],['iPhone SE Safari landscape',667,325,Z],
 ['Android 360x640',360,640,Z],['Android 360x800',360,800,{top:28,right:0,bottom:0,left:0}],['Android 412x915',412,915,{top:36,right:0,bottom:0,left:0}],['Android 915x412',915,412,{top:0,right:0,bottom:0,left:36}],['Android 800x360',800,360,Z],['small 320x568',320,568,Z],['small 568x320',568,320,Z],['iPad 820x1180',820,1180,{top:24,right:0,bottom:20,left:0}],['iPad 1180x820',1180,820,{top:24,right:0,bottom:20,left:0}]];
const RINGED:SlotId[]=['use','kit','burst','light','crouch'],HELD:SlotId[]=[...RINGED,'stop','run'],ALL:SlotId[]=[...HELD,'menu'];
const near=(a:number,b:number)=>Math.abs(a-b)<=1;
const each=(f:(tag:string,l:ReturnType<typeof touchLayout>,safe:Insets,mirror:boolean)=>void)=>{for(const [name,w,h,safe] of DEVICES)for(const mirror of [false,true])for(const scale of [.8,1,1.3]){const l=touchLayout(w,h,safe,{mirror,scale});f(`${name}${mirror?' mirrored':''} ×${scale}→${l.scale.toFixed(2)} `,l,safe,mirror);}};
test('the two reference phones have their controls exactly where the design drew them',()=>{
 const p=touchLayout(390,844,{top:47,right:0,bottom:34,left:0}),l=touchLayout(844,390,{top:0,right:47,bottom:21,left:47});
 const want=(t:typeof p,o:Record<string,number[]>)=>{for(const [id,[x,y]] of Object.entries(o)){const c=id==='rest'?t.rest:id==='stick'?t.stick:t.slots[id as SlotId]??t.petals[id as 'bell'];assert.ok(near(c.x,x)&&near(c.y,y),`${id} ${c.x},${c.y}`);}};
 want(p,{rest:[298,682],use:[341,594],kit:[261,591],burst:[207,645],light:[208,722],crouch:[258,772],stop:[196,552],bell:[261,505],ward:[206,525],mirror:[176,576],run:[150,586],menu:[356,73],stick:[84,682]});
 want(l,{rest:[689,241],use:[732,153],kit:[652,150],burst:[598,204],light:[599,281],crouch:[649,331],stop:[557,134],bell:[652,64],ward:[597,84],mirror:[567,135],run:[213,145],menu:[763,34],stick:[147,241]});
 assert.ok(near(p.stick.x1,165)&&near(p.stick.y0,371)&&near(p.stick.y1,818)&&near(l.stick.x1,354)&&near(l.stick.y0,94)&&near(l.stick.y1,377));
 assert.deepEqual([p.slots.use.r,p.slots.kit.r,p.slots.burst.r,p.slots.crouch.r,p.slots.stop.r].map(r=>Math.round(r*2)),[76,56,68,54,52]);
 assert.deepEqual(p.strip,{x:63,y:59,w:264,h:44});assert.deepEqual(l.strip,{x:292,y:8,w:260,h:44});
});
test('on nineteen screens, for both hands and three sizes, no control touches another and all can be hit',()=>each((tag,l,safe)=>{
 for(const id of ALL){const c=l.slots[id];assert.ok(c.r*2>=44,tag+id);assert.ok(c.x-c.r>=safe.left&&c.x+c.r<=l.w-safe.right&&c.y-c.r>=safe.top&&c.y+c.r<=l.h-safe.bottom,`${tag}${id} leaves the safe area ${c.x.toFixed(0)},${c.y.toFixed(0)}`);}
 for(let i=0;i<ALL.length;i++)for(let j=i+1;j<ALL.length;j++){const a=l.slots[ALL[i]],b=l.slots[ALL[j]],gap=Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r;assert.ok(gap>=5-1e-6,`${tag}${ALL[i]}–${ALL[j]} ${gap.toFixed(1)}`);}
 for(const id of PETALS){const c=l.petals[id];assert.ok(c.r*2>=44&&c.x-c.r>=0&&c.x+c.r<=l.w&&c.y-c.r>=0,tag+id);}
 for(let i=1;i<PETALS.length;i++){const a=l.petals[PETALS[i]],b=l.petals[PETALS[i-1]];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)-a.r-b.r>=0,tag+'petals');}
}));
test('the thumb lands on nothing, the strip and the rows under it stay clear, and there is room to walk',()=>each((tag,l,safe,mirror)=>{
 for(const id of [...RINGED,'stop'] as SlotId[]){const c=l.slots[id],d=Math.hypot(c.x-l.rest.x,c.y-l.rest.y);assert.ok(d-c.r>=40,`${tag}${id} is ${(d-c.r).toFixed(1)} from the landing spot`);assert.ok(c.y-c.r>=l.top+HUD_BAND-1,tag+id+' reaches into the rows');}
 for(const id of RINGED)assert.ok(Math.abs(Math.hypot(l.slots[id].x-l.rest.x,l.slots[id].y-l.rest.y)-RING*l.scale)<.01,tag+id+' is off the ring');
 const m=l.slots.menu,s=l.strip;assert.ok(m.x-m.r>s.x+s.w,`${tag}menu meets the strip`);
 for(const id of HELD){const c=l.slots[id];assert.ok(c.y-c.r>s.y+s.h||c.x-c.r>s.x+s.w||c.x+c.r<s.x,tag+id+' meets the strip');}
 assert.ok(l.stick.x1-l.stick.x0>=.34*l.w,tag+'stick zone');assert.ok(l.stick.x>l.stick.x0&&l.stick.x<l.stick.x1&&l.stick.y>l.stick.y0&&l.stick.y<l.stick.y1,tag+'stick rest');
 assert.equal(l.slots.use.x>l.w/2,!mirror,tag+'hand');assert.equal(m.x>l.w/2,true,'the menu stays where it is');
}));
test('tablets are held at the sides: the ring moves up',()=>{const l=touchLayout(1180,820,Z),p=touchLayout(1180,690,Z);assert.ok(Math.abs(l.h-l.rest.y-(p.h-p.rest.y)-.16*820)<.01);});
test('on a large screen the name of the place stands clear of the pause',()=>{
 const css=readFileSync(new URL('../app/touch.css',import.meta.url),'utf8'),room=/height>=480px[^{]*\{[^{]*\.place\{right:calc\(max\(var\(--safe-r\),(\d+)px\) \+ (\d+)px\)/.exec(css);assert.ok(room);
 for(const [w,h,right] of [[1180,820,0],[1280,720,0],[1024,768,0],[1000,1100,0],[1180,820,40]]){const m=touchLayout(w,h,{...Z,right}).slots.menu;assert.ok(Math.max(right,Number(room[1]))+Number(room[2])>=w-(m.x-m.r),`${w}x${h}`);}
});
test('the nearest rim wins, and nonsense gives a usable layout',()=>{
 const l=touchLayout(390,844,Z),c=l.slots.kit;assert.equal(hitCircle(l.slots,['kit','use'],c.x,c.y-c.r-7),'kit');assert.equal(hitCircle(l.slots,['kit'],c.x,c.y-c.r-9),null);
 assert.ok(inStrip(l,195,40)&&!inStrip(l,195,90));
 for(const bad of [touchLayout(NaN,NaN,{top:NaN,right:NaN,bottom:NaN,left:NaN},{scale:NaN}),touchLayout(0,0,Z),touchLayout(390,844,Z,{scale:99})])for(const c of Object.values(bad.slots))assert.ok(Number.isFinite(c.x+c.y+c.r)&&c.r>=22);
});

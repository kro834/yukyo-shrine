import * as THREE from 'three';
/** One quad, one brush stroke: the ward's circle and the pale ring of a landed bell. Neither is a light. */
/** `arm` 0-1 draws the stroke clockwise from twelve o'clock; `rest` 0-1 lets the ink settle; `burn` 0-1 eats it away from the start. */
export type RingState={arm:{value:number};rest:{value:number};burn:{value:number};radius:{value:number};bell:{value:number}};
export const RING_QUAD=2.86,/** Height over the floor. */RING_OVER=.02,/** Seconds in which the sound of a bell runs out over the floor. */BELL_RING=.9;
export function ringMaterial(bell=false){
 const u={arm:{value:bell?1:0},rest:{value:0},burn:{value:0},radius:{value:bell?0:1.30},bell:{value:bell?1:0}};
 const m=new THREE.ShaderMaterial({name:'ward-ring',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,uniforms:{...u,fogDensity:{value:0},fogColor:{value:new THREE.Color()}},fog:true,
 vertexShader:`varying vec2 q;varying float far_;uniform float bell;void main(){q=(uv-.5)*(bell>.5?5.4:${RING_QUAD});vec4 p=modelViewMatrix*vec4(position*(bell>.5?${(5.4/RING_QUAD).toFixed(4)}:1.0),1.0);far_=-p.z;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec2 q;varying float far_;uniform float arm,rest,burn,radius,bell,fogDensity;
float h(vec2 a){a=fract(a*vec2(.1031,.1030));a+=dot(a,a.yx+33.33);return fract((a.x+a.y)*a.x);}
float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(q);
 if(bell>.5){float w=.012+.010*radius,d=abs(r-radius),k=smoothstep(w,.0,d)*.34*(1.0-smoothstep(.9,2.6,radius));if(k<.004)discard;gl_FragColor=vec4(vec3(.62,.58,.48),k);}
 else{
  // Angle runs clockwise from the far side. The brush starts wet (34 mm) and ends dry (10 mm), overlapping its own start by 4 degrees.
  float a=fract(atan(q.x,q.y)/6.2831853+1.0),wide=mix(.017,.005,smoothstep(.04,.96,a))*(.80+.40*n(vec2(a*34.0,1.0))),off=.010*sin(a*17.0)+.012*(a-.5),d=abs(r-1.30-off),aa=fwidth(r);
  float ink=smoothstep(wide+aa,wide-aa*.5,d),dry=smoothstep(.34,.60,n(vec2(a*300.0,(r-1.3)*360.0))+.95*(1.0-a));
  ink*=mix(1.0,dry,smoothstep(.30,.85,a));ink*=1.0-smoothstep(arm-.004,arm,a);
  float blob=smoothstep(.030,.012,length(q-vec2(.004,1.30)))*step(.001,arm);ink=max(ink,blob);
  float cut=burn*1.06,edge=smoothstep(cut,cut+.02,a+.02*n(vec2(a*90.0,3.0)));ink*=mix(1.0,edge,step(.0001,burn));
  float ember=step(.0001,burn)*smoothstep(cut+.030,cut+.004,a)*edge;
  // Vermilion ink: a seal on the floor, one of the few honest uses of the colour.
  float k=ink*mix(.80,.56,rest);if(k<.01)discard;gl_FragColor=vec4(mix(vec3(.300,.036,.020),vec3(1.9,.52,.09),ember),max(k,ember*ink));}
 // Ink on the floor sinks into the fog together with the floor.
 gl_FragColor.a*=exp(-fogDensity*fogDensity*far_*far_);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`});
 m.userData.state=u;return {material:m,state:u as RingState};
}
export const ringGeometry=()=>new THREE.PlaneGeometry(RING_QUAD,RING_QUAD).rotateX(-Math.PI/2);
/** Seconds since placing -> stroke. Closes in the frame in which `armed` turns true (WARD.arm = .6). */
export const ringArm=(arming:number,arm=.6)=>Math.min(1,Math.max(0,1-arming/arm));
/** 0 while there is no time of arming yet (NaN). */
export const ringRest=(sinceArmed:number)=>sinceArmed>0?Math.min(1,sinceArmed/1.2):0;
/** Bell: radius 0 -> 2.6 m in .9 s, fast first. */
export const bellRadius=(t:number)=>2.6*(1-(1-Math.min(1,t/BELL_RING))**2.2);

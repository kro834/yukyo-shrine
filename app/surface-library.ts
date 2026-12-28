import * as THREE from 'three';
import type {Preferences} from './preferences.ts';

type DetailMaps={full?:THREE.Texture;normal?:THREE.Texture;roughness?:THREE.Texture};
type Surface={full:THREE.Texture;small:THREE.Texture;relief?:THREE.Texture;normal?:THREE.Texture;roughness?:THREE.Texture;metalness?:THREE.Texture;ultra:DetailMaps;bump:number;normalStrength:number;preserveFinish:boolean;photographic:boolean;repeat:[number,number]};
export type SurfaceOptions={bump?:number;tint?:string;normal?:string;roughness?:string;metalness?:string;normalStrength?:number;preserveFinish?:boolean;lowSize?:128|256;repeat?:[number,number];ultra?:{full:string;normal:string;roughness:string}};
/** One texel that stands in until a photograph arrives. A material is complete from the start this way, so its shader is
 * built while the game loads and never again in the middle of a chase. */
const standIn=(r:number,g:number,b:number,color=false)=>{const t=new THREE.DataTexture(new Uint8Array([r,g,b,255]),1,1);t.name='stand-in';t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return t;};
/** Owns asynchronous texture loads; late High downloads cannot override a newer Low selection. */
export class SurfaceLibrary {
  private quality:Preferences['quality']='low';
  private disposed=false;
  private textures=new Set<THREE.Texture>();
  private surfaces=new Map<THREE.MeshStandardMaterial,Surface>();
  private details:(()=>void)[]=[];
  private ultraDetails:(()=>void)[]=[];
  private variants=new Map<THREE.MeshStandardMaterial,boolean>();
  private baseFinishes=new Set<THREE.MeshStandardMaterial>();
  private programs:Map<THREE.MeshStandardMaterial,{compile:THREE.MeshStandardMaterial['onBeforeCompile'];key:()=>string}>;
  private anisotropy:number;
  private loader:THREE.TextureLoader;
  private readonly plain={map:standIn(255,255,255,true),bumpMap:standIn(128,128,128),normalMap:standIn(128,128,255),roughnessMap:standIn(255,255,255),metalnessMap:standIn(255,255,255)};
  private lightingFinish?: (material:THREE.MeshStandardMaterial)=>void;
  constructor(materials:THREE.Material[],anisotropy:number,loader=new THREE.TextureLoader()){
    this.anisotropy=anisotropy;this.loader=loader;
    this.programs=new Map(materials.filter((m):m is THREE.MeshStandardMaterial=>m instanceof THREE.MeshStandardMaterial).map(m=>[m,{compile:m.onBeforeCompile,key:m.customProgramCacheKey.bind(m)}]));
  }
  private own(texture:THREE.Texture,color=false){
    if(this.disposed){texture.dispose();return false;}
    texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;this.textures.add(texture);return true;
  }
  private waiting=0;private settled:(()=>void)[]=[];
  /** Settles when no picture is on its way. */
  get arrived(){return this.waiting?new Promise<void>(resolve=>this.settled.push(resolve)):Promise.resolve();}
  private load(url:string,use:(texture:THREE.Texture<HTMLImageElement>)=>void){
    this.waiting++;const end=()=>{if(--this.waiting===0)for(const f of this.settled.splice(0))f();};
    this.loader.load(url,texture=>{try{use(texture);}finally{end();}},undefined,end);
  }
  /** What a material will need once everything has arrived. */
  private expected=new Map<THREE.MeshStandardMaterial,SurfaceOptions>();
  add(url:string,targets:THREE.MeshStandardMaterial[],options:SurfaceOptions={}){
    for(const material of targets)this.expected.set(material,options);this.apply(targets);
    this.load(url,full=>{
      if(!this.own(full,true))return;
      const canvas=document.createElement('canvas'),size=options.lowSize??(options.normal?256:128);canvas.width=canvas.height=size;canvas.getContext('2d')?.drawImage(full.image,0,0,size,size);
      const small=new THREE.CanvasTexture(canvas);this.own(small,true);
      const photographic=!!options.normal,surface:Surface={full,small,ultra:{},bump:options.bump??0,normalStrength:options.normalStrength??1,preserveFinish:options.preserveFinish??false,photographic,repeat:options.repeat??[1,1]};
      if(!photographic&&surface.bump){surface.relief=full.clone();this.own(surface.relief);surface.relief.needsUpdate=true;}
      for(const material of targets){this.surfaces.set(material,surface);if(options.tint)material.color.set(options.tint);}
      if(photographic){let requested=false;const loadDetails=()=>{
        if(requested||this.disposed)return;requested=true;
        for(const [map,path] of [['normal',options.normal],['roughness',options.roughness],['metalness',options.metalness]] as const)if(path)this.load(path,texture=>{
          if(!this.own(texture))return;surface[map]=texture;this.apply(targets);
        });
      };this.details.push(loadDetails);if(this.quality==='high'||this.quality==='ultra')loadDetails();}
      if(options.ultra){let requested=false;const loadUltra=()=>{
        if(requested||this.disposed)return;requested=true;
        for(const map of ['full','normal','roughness'] as const)this.load(options.ultra![map],texture=>{
          if(!this.own(texture,map==='full'))return;surface.ultra[map]=texture;this.apply(targets);
        });
      };this.ultraDetails.push(loadUltra);if(this.quality==='ultra')loadUltra();}
      this.apply(targets);
    });
  }
  setQuality(quality:Preferences['quality']){this.quality=quality;if(quality==='high'||quality==='ultra')for(const load of this.details)load();if(quality==='ultra')for(const load of this.ultraDetails)load();this.apply();}
  setLightingFinish(finish:(material:THREE.MeshStandardMaterial)=>void){this.lightingFinish=finish;this.apply();}
  preserveBaseFinish(...materials:THREE.MeshStandardMaterial[]){for(const m of materials)this.baseFinishes.add(m);this.apply(materials);}
  /** A picture that arrives concerns its own materials only; a hundred of them must not each touch every material. */
  private apply(only:Iterable<THREE.MeshStandardMaterial>=this.programs.keys()){
    const ultra=this.quality==='ultra',high=this.quality==='high'||ultra,low=this.quality==='low',plain=this.plain;
    for(const m of only){
      const program=this.programs.get(m);if(!program)continue;
      const surface=this.surfaces.get(m),options=this.expected.get(m),photographic=!!options?.normal,procedural=this.baseFinishes.has(m)||high&&(!photographic||!!options?.preserveFinish);
      let changed=this.variants.get(m)!==procedural;
      if(changed){m.onBeforeCompile=procedural?program.compile:()=>{};m.customProgramCacheKey=()=>procedural?program.key():'surface-albedo-v20';this.variants.set(m,procedural);}
      if(options){
        const detail:DetailMaps&{full?:THREE.Texture}=surface?ultra?{...surface,...surface.ultra}:surface:{};
        const next={map:(low?surface?.small:detail.full)??plain.map,bumpMap:high&&!photographic&&options.bump?surface?.relief??plain.bumpMap:null,normalMap:high&&photographic?detail.normal??plain.normalMap:null,roughnessMap:high&&options.roughness?detail.roughness??plain.roughnessMap:null,metalnessMap:high&&options.metalness?surface?.metalness??plain.metalnessMap:null};
        // Swapping one picture for another is free; only gaining or losing a map means a new shader.
        for(const key of ['map','bumpMap','normalMap','roughnessMap','metalnessMap'] as const)if(m[key]!==next[key]){if(!m[key]!==!next[key])changed=true;m[key]=next[key];}
        m.bumpScale=options.bump??0;m.normalScale.setScalar(options.normalStrength??1);
      }
      if(surface){
        for(const t of [surface.full,surface.small,surface.relief,surface.normal,surface.roughness,surface.metalness,...Object.values(surface.ultra)])if(t)t.repeat.set(...surface.repeat);
        for(const t of [surface.full,surface.relief,surface.normal,surface.roughness,surface.metalness,...Object.values(surface.ultra)])if(t){const anisotropy=Math.min(ultra?16:high?8:4,this.anisotropy);if(t.anisotropy!==anisotropy){t.anisotropy=anisotropy;t.needsUpdate=true;}}
        const smallAnisotropy=Math.min(2,this.anisotropy);if(surface.small.anisotropy!==smallAnisotropy){surface.small.anisotropy=smallAnisotropy;surface.small.needsUpdate=true;}
      }
      this.lightingFinish?.(m);
      if(changed)m.needsUpdate=true;
    }
  }
  dispose(){this.disposed=true;for(const t of [...this.textures,...Object.values(this.plain)])t.dispose();this.textures.clear();this.details=[];this.ultraDetails=[];}
}


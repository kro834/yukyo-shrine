import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as THREE from 'three';
import {lampFieldFinish,lampFieldUniforms} from '../app/lamp-field-finish.ts';

test('a bump map on a face seen exactly edge-on leaves the normal as it was instead of dividing nothing by nothing',()=>{
 const material=new THREE.MeshStandardMaterial();lampFieldFinish(material,lampFieldUniforms());
 const s={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(s as never,{} as never);
 assert.ok(!s.fragmentShader.includes('#include <bumpmap_pars_fragment>')&&!s.fragmentShader.includes('return normalize( abs( fDet )'));
 assert.match(s.fragmentShader,/dot\( bent, bent \) > 0\.0 \? normalize\( bent \) : surf_norm/);
});
/** What stands before the first comma of every `pow(` in a text. */
function* bases(text:string){
 for(const m of text.matchAll(/(?<![\w.])pow\(/g)){let depth=0,i=m.index+m[0].length;const from=i;for(;i<text.length&&!(depth===0&&text[i]===',');i++)depth+=text[i]==='('?1:text[i]===')'?-1:0;yield text.slice(from,i).trim();}
}
test('no shader squares a signed number with pow: the language leaves the result open, and half of a flame would be missing on some phones',()=>{
 const root=new URL('../app/',import.meta.url),never=/^(?:max|abs|clamp|length|fract)\(|^1\.0-(?:clamp|smoothstep|saturate)\(/;
 // Bases that cannot fall below zero although their first word does not say so.
 const known=new Set(['min(1.0,length(geometryPosition)/${ALIKE})','1.0-up','r2+h*h+.01','up','1.0-cosine','1.0-steep','d','glint','shyLight']);
 for(const file of readdirSync(root,{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts')))for(const base of bases(readFileSync(new URL(file,root),'utf8')))assert.ok(never.test(base)||known.has(base),file+': pow('+base+', …)');
});

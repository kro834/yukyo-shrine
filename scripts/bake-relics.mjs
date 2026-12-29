/** Bakes the three pictures of the relics: the sheet their surfaces are painted on (1024 and 512) and their portraits for the
 * interface. Same sources, same pictures. Run it after every change of the files named below; a test compares their hash.
 *
 *   node scripts/bake-relics.mjs [--font=<Noto Serif JP>] [--out=public]
 */
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {build} from 'vite';

const root=path.join(import.meta.dirname,'..'),given=name=>process.argv.find(a=>a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const newestFont=()=>path.join(root,'public/fonts',readdirSync(path.join(root,'public/fonts')).filter(f=>/^yukyo-mincho-v\d+\.woff2$/.test(f)).sort((a,b)=>parseInt(a.slice(14))-parseInt(b.slice(14))).at(-1));
const font=given('font')??newestFont(),out=path.resolve(given('out')??path.join(root,'public'));
const SOURCES=['scripts/relic-paint.ts','app/relics/geometry.ts','app/relics/finish.ts'];
const hash=createHash('sha256');for(const f of SOURCES)hash.update(readFileSync(path.join(root,f)));
/** The game has no browser among its dependencies; the one of the machine is good enough. */
const playwright=()=>{
 const require=createRequire(import.meta.url);
 for(const place of [process.env.PLAYWRIGHT,'playwright',path.join(path.dirname(process.execPath),'../lib/node_modules/playwright')])if(place)try{return require(place);}catch{/* try the next */}
 throw new Error('No playwright found. Set PLAYWRIGHT to its folder.');
};
const work=mkdtempSync(path.join(tmpdir(),'relics-'));
let browser;
try{
 await build({root,configFile:false,publicDir:false,logLevel:'warn',define:{'process.env.NODE_ENV':'"production"'},build:{outDir:work,emptyOutDir:false,minify:false,target:'esnext',lib:{entry:path.join(root,'scripts/relic-paint.ts'),formats:['es'],fileName:()=>'paint.js'}}});
 browser=await playwright().chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const page=await browser.newPage(),serve={'/':['text/html','<!doctype html><meta charset=utf-8>'],'/paint.js':['text/javascript',readFileSync(path.join(work,'paint.js'))],'/font':['font/woff2',readFileSync(font)]};
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,600));});
 await page.route('http://relics.invalid/**',route=>{const [contentType,body]=serve[new URL(route.request().url()).pathname]??[];return body?route.fulfill({contentType,body}):route.fulfill({status:404,body:''});});
 await page.goto('http://relics.invalid/');
 const pictures=await page.evaluate(async()=>(await import('/paint.js')).bakeRelics('/font'));
 for(const [name,data] of Object.entries(pictures)){const file=path.join(out,name),bytes=Buffer.from(data.split(',')[1],'base64');if(!existsSync(path.dirname(file)))mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file,bytes);console.log(name,bytes.length,'bytes');}
 writeFileSync(path.join(out,'relics/relics.hash.json'),JSON.stringify({sources:SOURCES,sha256:hash.digest('hex')},null,1)+'\n');
}finally{await browser?.close();rmSync(work,{recursive:true,force:true});}

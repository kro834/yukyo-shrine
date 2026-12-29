import {execFileSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,renameSync} from 'node:fs';
import {join} from 'node:path';

// Use the production bundler without a repository prefix. Keep the measuring build out of the Pages upload path.
execFileSync(process.execPath,['--import','./scripts/graceful-exit.mjs','node_modules/vinext/dist/cli.js','build'],{
 stdio:'inherit',env:{...process.env,NEXT_PUBLIC_BASE_PATH:'',VITE_YUKYO_CHECK:'1'},
});
mkdirSync('work',{recursive:true});
const dir=mkdtempSync('work/YUKYO-');
renameSync('dist/client',join(dir,'client'));
for(const file of ['serve.py','Start.command','README.txt'])copyFileSync('scripts/devices/'+file,join(dir,file));
for(const file of ['check.html','join.mjs'])copyFileSync('scripts/devices/'+file,join(dir,'client',file));
console.log('実機確認版を作りました。 '+dir);
if(!process.argv.includes('--pack'))execFileSync('python3',[join(dir,'serve.py'),...process.argv.slice(2)],{stdio:'inherit'});

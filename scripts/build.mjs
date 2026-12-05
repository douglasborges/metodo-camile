import {cp, mkdir, rm, readFile, writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const runtime = ['imbituba-app.js','imbituba-state.js','imbituba-cycle.js',
 'imbituba-info-catalog.js','imbituba-laws.js','veon-combo-catalog.js','dcon-programacao-20261103.js'];
for (const file of runtime) execFileSync(process.execPath,['--check','src/'+file]);
for (const file of ['drive-sync.js','drive-sync-ui.js']) execFileSync(process.execPath,['--check',file]);
await rm('dist',{recursive:true,force:true});
await mkdir('dist/src',{recursive:true});
await mkdir('dist/assets',{recursive:true});
for (const file of ['index.html','imbituba.css','drive-sync.css','drive-sync.js',
 'drive-sync-ui.js','sw.js','manifest.webmanifest','version.json']) await cp(file,'dist/'+file);
for (const file of ['camile-sunflower.svg','camile-brand.svg']) await cp('assets/'+file,'dist/assets/'+file);
for (const file of runtime) await cp('src/'+file,'dist/src/'+file);
await writeFile('dist/.nojekyll','');
const shell = await readFile('dist/index.html','utf8');
if (/IMA-SC|CGU|FURB|Metas IMA|30h/.test(shell)) throw Error('O shell contém referência ao planejamento anterior.');
console.log('Build Câmara de Imbituba: cinco disciplinas, ciclo de 60min, leis e revisões.');

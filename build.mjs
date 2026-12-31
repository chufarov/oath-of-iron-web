import {build} from 'esbuild';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const r=await build({entryPoints:['src/main.mjs'],bundle:true,format:'iife',write:false,minify:true,legalComments:'inline',target:['es2022']});
await mkdir('dist',{recursive:true});
await writeFile('dist/oath-of-iron.html',(await readFile('shell.html','utf8')).replace('/*BUNDLE*/',()=>r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')));

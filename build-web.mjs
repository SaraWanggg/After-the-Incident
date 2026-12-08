import {mkdir,rm,copyFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/data',{recursive:true});
for(const file of ['index.html','styles.css','entity-categories.js','data.js','views.js','new-case.js','app.js','data/cases.json']) await copyFile(file,`dist/${file}`);
console.log('Built public assets only; credentials and server files are excluded.');

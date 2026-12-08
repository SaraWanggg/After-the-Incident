import http from 'node:http';
import {readFile} from 'node:fs/promises';
import handler from './api/cases.mjs';
const allowed=new Set(['index.html','styles.css','data.js','views.js','app.js','new-case.js','entity-categories.js','data/cases.json']);
http.createServer(async(req,res)=>{
 res.status=n=>{res.statusCode=n;return res;};
 res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/api/cases')return handler(req,res);
 const file=path==='/'?'index.html':path.slice(1);
 if(!allowed.has(file)){res.statusCode=404;return res.end('Not found');}
 try {res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/html');res.end(await readFile(new URL(file,import.meta.url)));}
 catch {res.statusCode=404;res.end('Not found');}
}).listen(8000,'127.0.0.1',()=>console.log('Local site: http://127.0.0.1:8000'));

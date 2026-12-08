import {readFile} from 'node:fs/promises';
import {createGoogleReader,createCaseService} from '../server/sheets.mjs';
const snapshot=JSON.parse(await readFile(new URL('../data/cases.json',import.meta.url),'utf8'));
const service=createCaseService({readSheets:createGoogleReader(),readSnapshot:async()=>snapshot});
export default async function handler(req,res) {
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET') {res.setHeader('Allow','GET');return res.status(405).json({error:'method_not_allowed'});}
 try {return res.status(200).json(await service());}
 catch {return res.status(503).json({error:'case_sync_unavailable'});}
}

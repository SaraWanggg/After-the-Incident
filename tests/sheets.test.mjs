import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createVerify} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {FIELDS,TAGS,SCOPE,TTL,assertion,parseTabs,mergeCases,createCaseService,createGoogleReader} from '../server/sheets.mjs';
const headers=Object.keys(FIELDS);
const row=(id,title='New case')=>headers.map(h=>({'Case ID':id,'Case Title':title,'Primary Source':'https://example.com/source','Original Problem':'Original description','Year':'2026'}[h]||''));
const ranges=()=>[{values:[headers,row('PAI-061')]},{values:[headers,row('DAI-025')]}];
const codingRange=()=>({values:[
 ['Case ID','Case Title','Year','Geography','Industry / Sector','Organization Type','AI Application','Criticism Channel','Criticized Theme','Change Status','Response Type','AI Deployers','Affected Parties'],
 [' pai-061 ','Old title','2020','Italy','Employment','Private Company','Screening & Assessment','Lawsuit','Other Discrimination','Changed','System Withdrawal','Technology Companies','Workers & Professionals; Workers & Professionals'],
 ['PAI-062','Earnest','2025','United States','Finance','Private Company','Screening & Assessment','Regulatory Investigation','Racial Bias','Changed','Policy Change','Other Businesses','Applicants & Beneficiaries'],
]});
test('Case Tags joins by ID and populates filters and comparison fields for PAI-061 and PAI-062',()=>{
 const r=ranges();
 r[0].values.push(row('PAI-062','Earnest entry'),row('PAI-063').map((value,i)=>headers[i]==='Country / Region'?'Italy':value));
 const cases=mergeCases([],parseTabs([...r,codingRange()]));
 const [deliveroo,earnest,uncoded]=cases;
 assert.equal(deliveroo.title,'New case');
 assert.equal(deliveroo.problem,'Original description');
 assert.deepEqual(deliveroo.tags.Geography,['Italy']);
 assert.deepEqual(deliveroo.entityCategories.affected,['Workers & Professionals']);
 assert.deepEqual(deliveroo.entityCategories.deployers,['Technology Companies']);
 assert.deepEqual(earnest.tags.Geography,['United States']);
 assert.deepEqual(earnest.tags['Response Type'],['Policy Change']);
 assert.deepEqual(earnest.entityCategories.deployers,['Other Businesses']);
 assert.deepEqual(earnest.entityCategories.affected,['Applicants & Beneficiaries']);
 assert.deepEqual(uncoded.tags.Geography,['Italy']);
});
test('both tabs, exact narratives/links, case IDs, no invented tags',()=>{
 const cases=parseTabs(ranges()); assert.equal(cases.length,2);assert.equal(cases[1].status,'No Meaningful Change');
 assert.equal(cases[0].problem,'Original description');assert.equal(cases[0].primary,'https://example.com/source');
 const merged=mergeCases([],cases);assert.deepEqual(merged[0].tags['Criticized Theme'],[]);
 assert.deepEqual(merged[0].tags.Year,['2026']);
});
test('normalized duplicates and malformed rows reject atomic refresh',()=>{
 const r=ranges();r[1].values.push(row(' pai-061 '));assert.throws(()=>parseTabs(r),/duplicate/);
 assert.throws(()=>parseTabs([{values:[['bad']]},ranges()[1]]),/headers/);
 assert.throws(()=>parseTabs([{values:[headers,row('')]},ranges()[1]]),/invalid_case/);
});
test('Sheets wins collisions; changed identities lose old labels; GitHub-only cases remain',()=>{
 const sheet=parseTabs(ranges());
 const old={...sheet[0],title:'Old case',problem:'Different',tags:{'Industry / Sector':['Finance']},entities:{deployers:['Old']}};
 const result=mergeCases([old,{id:'PAI-999',title:'Published'}],sheet);
 assert.equal(result.length,3);assert.equal(result.find(c=>c.id==='PAI-061').title,'New case');
 assert.deepEqual(result.find(c=>c.id==='PAI-061').tags['Industry / Sector'],[]);
 assert.equal(result.find(c=>c.id==='PAI-061').entities,undefined);
 const same=mergeCases([{...sheet[0],tags:{'Industry / Sector':['Finance']}}],sheet);
 assert.deepEqual(same[0].tags['Industry / Sector'],['Finance']);
});
test('five-minute cache coalesces calls, refreshes changes, retains last success on failure',async()=>{
 let now=1000,calls=0,fail=false;
 const service=createCaseService({now:()=>now,readSnapshot:async()=>[],readSheets:async()=>{calls++;if(fail)throw Error('private detail');return parseTabs(ranges()).map(c=>({...c,title:String(calls)}));}});
 const [a,b]=await Promise.all([service(),service()]);assert.equal(calls,1);assert.deepEqual(a,b);
 now+=TTL-1;await service();assert.equal(calls,1);
 now+=1;assert.equal((await service()).cases[0].title,'2');
 fail=true;now+=TTL;const stale=await service();assert.equal(stale.stale,true);assert.equal(stale.cases[0].title,'2');
});
test('cold failures contain no secrets',async()=>{
 const service=createCaseService({readSnapshot:async()=>[],readSheets:async()=>{throw Error('PRIVATE KEY');}});
 await assert.rejects(service(),{message:'case_sync_unavailable'});
});
test('signed JWT uses read-only scope and valid RSA signature; Sheets only uses GET',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const key=privateKey.export({type:'pkcs8',format:'pem'});
 const jwt=assertion('test@example.iam.gserviceaccount.com',key,1000000);
 const [header,payload,signature]=jwt.split('.');const claims=JSON.parse(Buffer.from(payload,'base64url'));
 assert.equal(claims.scope,SCOPE);assert.equal(claims.exp-claims.iat,3600);
 assert.ok(createVerify('RSA-SHA256').update(header+'.'+payload).verify(publicKey,signature,'base64url'));
 let requests=[];
 const read=createGoogleReader({GOOGLE_SERVICE_ACCOUNT_EMAIL:'test@example.com',GOOGLE_PRIVATE_KEY:key},async(url,options)=>{
  requests.push({url:String(url),options});return {ok:true,json:async()=>String(url).includes('/token')?{access_token:'secret-token',expires_in:3600}:{valueRanges:[...ranges(),codingRange()]}};
 });
 await read();await read();assert.equal(requests.length,3);
 assert.equal(requests[1].options.method,undefined);assert.equal(new URL(requests[1].url).searchParams.getAll('ranges')[2],"'Case Tags'!A:M");
});
test('browser shared state updates Explore/Compare and protects Sheets tags and duplicate IDs',async()=>{
 const context=vm.createContext({console,localStorage:{getItem:()=>null,setItem:()=>{}},document:{querySelector:()=>null},URL,TextEncoder,TextDecoder,AbortSignal,setTimeout,clearTimeout});
 for(const f of ['entity-categories.js','data.js','views.js','new-case.js'])vm.runInContext(await readFile(new URL('../'+f,import.meta.url),'utf8'),context);
 context.rows=mergeCases([],parseTabs(ranges()));
 vm.runInContext('sheetRows=rows;localRows=[{...rows[0],title:"local duplicate"}];applySharedRows([]);',context);
 assert.equal(vm.runInContext('data.length',context),2);
 assert.equal(vm.runInContext('byId["PAI-061"].title',context),'New case');
 assert.equal(vm.runInContext('byId["PAI-061"].tags["Criticized Theme"].length',context),0);
 assert.ok(vm.runInContext('explore().includes("PAI-061")',context));
 vm.runInContext('selected=new Set(["PAI-061","DAI-025"])',context);
 assert.ok(vm.runInContext('compare().includes("PAI-061")',context));
 context.rows[0].title='Updated case';vm.runInContext('sheetRows=rows;applySharedRows(sharedRows)',context);
 assert.equal(vm.runInContext('byId["PAI-061"].title',context),'Updated case');
 assert.equal(vm.runInContext('nextCaseId([...sharedRows,{id:"PAI-062"}],"Changed")',context),'PAI-063');
});
test('API rejects writes and redacts missing credential failures',async()=>{
 const {default:handler}=await import('../api/cases.mjs');
 const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(value){this.body=value;}});
 const post=response();await handler({method:'POST'},post);assert.equal(post.code,405);assert.equal(post.headers.Allow,'GET');
 const get=response();await handler({method:'GET'},get);assert.equal(get.code,503);assert.deepEqual(get.body,{error:'case_sync_unavailable'});
});

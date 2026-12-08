import { createSign } from 'node:crypto';
export const SHEET_ID = '1lpue5em9y9fUGMzESc-wPwEUM7iKkqyiYGKxdvIH6FU';
export const TABS = ['Critique → Change', 'Critique → No Meaningful Change'];
export const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
export const TTL = 300_000;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const FIELDS = {
 'Case ID':'id','Case Title':'title','Pathway':'pathway','Domain':'domain',
 'Country / Region':'location','Organization(s)':'org','Year':'year','Original Problem':'problem',
 'AI System / Technology':'tech','Population Affected / Beneficiaries':'population',
 'Trigger / Intervention':'trigger','Initiating Actor(s)':'actors','Organizational Response':'response',
 'What Changed':'changed','Change Process Notes':'process','Positive Outcome':'outcome',
 'Outcome Type':'outcomeType','Level of Change':'levelOfChange','Scale':'scale','Evidence Type':'evidenceType',
 'Independent vs. Self-Reported':'evidenceIndependence','Evidence-Supported Claim':'evidenceClaim',
 'Primary Source':'primary','Additional / Follow-up Sources':'additional','Limitations':'limitations'
};
export const TAGS = ['Year','Geography','Country','Region','Industry / Sector','Organization Type','AI Application','Criticism Channel','Criticized Theme','Change Status','Response Type'];
export const canonicalId = value => String(value ?? '').trim().toUpperCase();
export function parseTabs(valueRanges) {
 if (!Array.isArray(valueRanges) || valueRanges.length !== 2) throw Error('incomplete_sheet_response');
 const cases = new Map();
 for (const [i, range] of valueRanges.entries()) {
  const [header, ...rows] = range.values || [];
  if (!header || !['Case ID','Case Title','Primary Source'].every(key => header.includes(key))) throw Error('invalid_sheet_headers');
  for (const row of rows) {
   if (!row.some(v => String(v ?? '').trim())) continue;
   const c = Object.fromEntries(Object.entries(FIELDS).map(([name,key]) => [key,String(row[header.indexOf(name)] ?? '')]));
   c.id = canonicalId(c.id);
   if (!c.id && !c.title.trim()) continue;
   if (!/^(PAI|DAI)-\d+$/.test(c.id) || !c.title.trim()) throw Error('invalid_case_row');
   // Reject the whole refresh on collisions: never silently hide one research case.
   if (cases.has(c.id)) throw Error('duplicate_sheet_id');
   c.status = i === 0 ? 'Changed' : 'No Meaningful Change';
   c.pathway ||= TABS[i];
   c.source = 'google-sheets';
   cases.set(c.id,c);
  }
 }
 if (!cases.size) throw Error('empty_sheet_dataset');
 return [...cases.values()];
}
export function mergeCases(snapshot, sheetCases) {
 const all = new Map(snapshot.map(c => [canonicalId(c.id), {...c,id:canonicalId(c.id)}]));
 for (const c of sheetCases) {
  const old = all.get(c.id);
  // Preserve reviewed annotations only if their underlying evidence is unchanged.
  const same = old && ['org','domain','tech','problem','population','trigger','actors','response','primary','year','location'].every(k => String(old[k] ?? '') === c[k]);
  const tags = Object.fromEntries(TAGS.map(k => [k, same && Array.isArray(old.tags?.[k]) ? old.tags[k] : []]));
  tags.Year = /^\d{4}$/.test(c.year.trim()) ? [c.year.trim()] : [];
  tags['Change Status'] = [c.status];
  all.set(c.id,{...c,tags,...(same ? {entities:old.entities,entityCategories:old.entityCategories,cardSummary:old.cardSummary} : {})});
 }
 return [...all.values()];
}
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
export function assertion(email, privateKey, now = Date.now()) {
 const iat = Math.floor(now/1000);
 const payload = b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:email,scope:SCOPE,aud:TOKEN_URL,iat,exp:iat+3600});
 const signature = createSign('RSA-SHA256').update(payload).sign(privateKey.replace(/\\n/g,'\n'),'base64url');
 return payload+'.'+signature;
}
export function createGoogleReader(env=process.env, fetcher=fetch) {
 let token, expires=0;
 return async () => {
  const email=env.GOOGLE_SERVICE_ACCOUNT_EMAIL, key=env.GOOGLE_PRIVATE_KEY;
  if (!email || !key) throw Error('sheets_not_configured');
  if (!token || Date.now() >= expires) {
   const response=await fetcher(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:assertion(email,key)}),signal:AbortSignal.timeout(10000)});
   if (!response.ok) throw Error('google_auth_failed');
   const result=await response.json();
   if (!result.access_token) throw Error('google_auth_failed');
   token=result.access_token;expires=Date.now()+(Number(result.expires_in)||3600)*1000-60000;
  }
  const url=new URL(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.GOOGLE_SHEET_ID || SHEET_ID)}/values:batchGet`);
  TABS.forEach(tab=>url.searchParams.append('ranges',`'${tab}'!A:Y`));
  url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
  const response=await fetcher(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
  if (!response.ok) { if(response.status===401) expires=0; throw Error('sheets_read_failed'); }
  return parseTabs((await response.json()).valueRanges);
 };
}
// Cache one atomic, successful dataset per warm function instance. Failed refreshes
// retain it; clients also retain their previous dataset across cold-start errors.
export function createCaseService({readSheets,readSnapshot,now=Date.now}) {
 let cached, expires=0, pending;
 return async () => {
  if (cached && now()<expires) return {...cached,stale:false};
  if (pending) return pending;
  pending=(async()=>{
   try {
    const [sheetCases,snapshot]=await Promise.all([readSheets(),readSnapshot()]);
    cached={cases:mergeCases(snapshot,sheetCases),sheetCases,updatedAt:new Date(now()).toISOString()};
    expires=now()+TTL;
    return {...cached,stale:false};
   } catch {
    if (cached) return {...cached,stale:true};
    throw Error('case_sync_unavailable');
   } finally { pending=undefined; }
  })();
  return pending;
 };
}

// Drafting is intentionally evidence-based and local. Publishing is a separate,
// explicit, authenticated GitHub operation after the researcher reviews the draft.
const SHARED_REPO = 'SaraWanggg/After-the-Incident';
const SHARED_BRANCH = 'main';
const SHARED_PATH = 'data/cases.json';
const SHARED_API = `https://api.github.com/repos/${SHARED_REPO}/contents/${SHARED_PATH}`;
const SHARED_RAW = `https://raw.githubusercontent.com/${SHARED_REPO}/${SHARED_BRANCH}/${SHARED_PATH}`;
let sheetRows = [], sharedRows = [], localRows = [], sharedNotice='', caseDraft = {}, draftTags = {}, draftEntities = {deployers:[],affected:[]}, draftCategoryState=null, draftEntitySignature='', sourceText='', sourceTitle='', draftNeighbors=[], publishing=false;
const DRAFT_FIELDS = [
    ['title','Case title','input'],['org','Organization(s)','input'],['year','Year of criticism','input'],['location','Country / region','input'],
    ['domain','Sector / domain description','input'],['tech','AI system / technology','textarea'],['problem','What was criticized?','textarea'],
    ['population','People affected','textarea'],['trigger','What prompted the criticism?','textarea'],['actors','Who raised concerns?','textarea'],
    ['response','Organizational response','textarea'],['changed','What changed?','textarea'],['process','Timeline / process','textarea'],['outcome','Documented outcome','textarea'],['additional','Additional source links or references','textarea'],['limitations','Limitations / uncertainty','textarea']
];
const EDITABLE_TAGS = KEYS.filter(k=>!['Change Status','Year'].includes(k));

function publicSourceUrl(value) {
    let url;
    try { url = new URL(String(value).trim()); } catch { throw Error('Enter a valid public HTTPS article URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password || /^(localhost|\d+(?:\.\d+){3}|\[.*\])$/i.test(url.hostname) || !url.hostname.includes('.') || /\.(local|internal|localhost)$/i.test(url.hostname)) throw Error('Use a public HTTPS article URL, without credentials.');
    if([...url.searchParams.keys()].some(key=>/^(access[_-]?token|token|api[_-]?key|password|secret|signature|sig|auth|x-amz-signature)$/i.test(key)))throw Error('Remove access tokens or signed-link credentials; use a public article URL.');
    url.hash = '';
    return url.href;
}
function boundedText(value, max=30000) { return String(value || '').replace(/\s+/g,' ').trim().slice(0,max); }
function urlKey(value) { try { const u=new URL(value);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,''); } catch {return String(value||'').trim();} }
function extractArticle(html, contentType='text/html') {
    if (contentType.includes('text/plain')) return {title:'',text:boundedText(html)};
    // Parse a detached document; never insert the article's HTML into the application.
    const doc = new DOMParser().parseFromString(html,'text/html');
    const title = boundedText(doc.querySelector('meta[property="og:title"]')?.content || doc.querySelector('h1')?.textContent || doc.title,250);
    doc.querySelectorAll('script,style,nav,footer,header,aside,noscript,iframe,form,svg,button').forEach(el=>el.remove());
    const main = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    return {title,text:boundedText(main?.textContent)};
}
async function readPublicSource(url, fetcher=fetch) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try {
        const response=await fetcher(publicSourceUrl(url),{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
        if(!response.ok)throw Error('Source returned an error.');
        const type=response.headers.get('content-type')||'';
        if(!/text\/(html|plain)|application\/xhtml\+xml/i.test(type))throw Error('This source is not a readable webpage.');
        const length=Number(response.headers.get('content-length'));if(length>2000000)throw Error('This source is too large to read here.');
        const reader=response.body?.getReader();if(!reader)throw Error('This source could not be read.');
        const decoder=new TextDecoder();let text='',bytes=0;
        while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>2000000){await reader.cancel();throw Error('This source is too large to read here.');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();
        const article=extractArticle(text,type);if(article.text.length<80)throw Error('The webpage did not contain enough readable text.');return article;
    }finally{clearTimeout(timer);}
}
function snippets(text, pattern, max=220) {
    const pieces=boundedText(text).match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)||[];
    const sentence=pieces.map(x=>x.trim()).find(x=>x.length>=25&&pattern.test(x));
    if(!sentence)return '';
    return sentence.length>max?sentence.slice(0,max-1).replace(/\s+\S*$/,'')+'…':sentence;
}
const STOP_WORDS=new Set('the a an and to of in for on that this with as by at is was were be been are or from it its has have had not but they their can could would will said says after before about into than more case system ai'.split(' '));
function wordSet(s) {return new Set(String(s||'').toLowerCase().match(/[a-z][a-z-]{2,}/g)?.filter(w=>!STOP_WORDS.has(w))||[]);}
function similarCases(draft, corpus=data) {
    const query=wordSet([draft.title,draft.domain,draft.tech,draft.problem,draft.trigger].join(' '));
    if(!query.size)return [];
    return corpus.map(c=>{const w=wordSet([c.title,c.domain,c.tech,c.problem,c.trigger].join(' '));const overlap=[...query].filter(x=>w.has(x)).length;return {id:c.id,title:c.title,score:overlap/Math.sqrt(query.size*Math.max(1,w.size)),overlap,c};}).filter(x=>x.overlap>=3&&x.score>=0.13).sort((a,b)=>b.score-a.score).slice(0,5);
}
function suggestedTags(draft, corpus=data) {
    const d=derive({...draft,id:'',status:draft.status||'',year:draft.year||''});
    const neighbors=similarCases(draft,corpus);
    const tags=Object.fromEntries(EDITABLE_TAGS.map(k=>[k,(d[k]||[]).filter(Boolean)]));
    // Similar precedent supplies a fallback only when at least two strong neighbors agree.
    for(const key of ['Industry / Sector','AI Application']){
        if(tags[key].length)continue;
        const votes=new Map();neighbors.forEach(n=>vals(n.c,key).forEach(v=>votes.set(v,(votes.get(v)||0)+1)));
        const best=[...votes].sort((a,b)=>b[1]-a[1])[0];if(best&&best[1]>=2)tags[key]=[best[0]];
    }
    if(!draft.location)tags.Geography=[];
    if(!draft.org)tags['Organization Type']=[];
    if(!draft.trigger)tags['Criticism Channel']=[];
    if(!draft.status)tags['Response Type']=[];
    return {tags,neighbors:neighbors.map(({id,title,score})=>({id,title,score}))};
}
function mentionLabels(text,key) {
    const haystack=String(text||'').toLowerCase();
    return originalEntityIndex(key).filter(label=>label.length>=4&&haystack.includes(label.toLowerCase())).slice(0,6);
}
function draftFromSource(url,text,title='') {
    const body=boundedText(text);if(body.length<80)throw Error('Paste a source excerpt of at least 80 characters to draft a new case.');
    return {primary:publicSourceUrl(url),title:boundedText(title,250),org:mentionLabels(body,'AI Deployers').join('; '),year:'',location:'',domain:'',tech:snippets(body,/algorithm|automated|AI system|artificial intelligence|model|facial recognition|chatbot/i),
        problem:snippets(body,/bias|discriminat|unfair|fairness|alleg|critic|concern|exclud|privacy|harm/i),population:snippets(body,/affected|disproportionately|excluded|people|applicants|patients|workers/i),
        trigger:snippets(body,/lawsuit|complaint|protest|audit|report|investigat|critic|researchers/i),actors:snippets(body,/researchers|advocates|civil society|rights group|regulator|plaintiffs/i),
        response:snippets(body,/respond|announc|suspend|withdraw|stop|removed|updated|revis|denied|refused|settled|said it would/i),changed:'',process:'',outcome:'',additional:'',limitations:'',status:''};
}
function draftOption(key,value) {return `<option value="${esc(key)}" ${value===key?'selected':''}>${esc(key)}</option>`;}
function fieldControl([key,label,type]) {
    const required=['title','problem','response'].includes(key)?'required':'';
    return `<label class="draft-field"><span>${esc(label)}${required?' *':''}</span>${type==='textarea'?`<textarea rows="3" data-draft="${key}" ${required}>${esc(caseDraft[key]||'')}</textarea>`:`<input type="text" data-draft="${key}" value="${esc(caseDraft[key]||'')}" ${required}>`}</label>`;
}
function draftTagControl(key) {
    const options=key==='Industry / Sector'?SECTOR_LABELS:key==='AI Application'?APP_LABELS:[...new Set(data.flatMap(c=>vals(c,key)))].sort();
    const choices=[...new Set([...options,...(draftTags[key]||[])])];
    return `<fieldset class="draft-tag-group"><legend>${esc(key)}</legend><div class="draft-tag-options">${choices.map(value=>`<label><input type="checkbox" data-draft-tag="${esc(key)}" value="${esc(value)}" ${(draftTags[key]||[]).includes(value)?'checked':''}> ${esc(value)}</label>`).join('')||'<span class="muted">No suggested values</span>'}</div></fieldset>`;
}
function entitySignature(entities){return JSON.stringify(['deployers','affected'].map(k=>entityList(entities[k]).map(labelKey).sort()));}
function refreshDraftEntityCategories(){draftCategoryState=mapEntityCategories(caseDraft,draftEntities);draftEntitySignature=entitySignature(draftEntities);}
function draftEntityCategoryControls(){
    const current=draftCategoryState||mapEntityCategories(caseDraft,draftEntities);
    return `<h3>Broad entity categories</h3><p class="small muted">Select every category supported by the source. If you edit the original names, refresh the category suggestions. Review notes identify ambiguous or unassigned labels and can be corrected after verification.</p><button data-action="suggest-entity-categories">Refresh entity categories</button><div class="draft-tags">${ENTITY_KEYS.map(key=>{
       const field=ENTITY_FIELD[key];
       return `<fieldset class="draft-tag-group"><legend>${esc(key)}</legend><div class="draft-tag-options">${ENTITY_GROUPS[key].map(category=>`<label><input type="checkbox" data-draft-category="${field}" value="${esc(category)}" ${current[field].includes(category)?'checked':''}> ${esc(category)}</label>`).join('')}</div><label class="draft-field">Manual review notes<textarea rows="3" data-draft-review="${field}">${esc(current.review[field].join('\n'))}</textarea></label></fieldset>`;
    }).join('')}</div>`;
}
function newCasePage() {
    const status=caseDraft.status||'';
    const isDraft=Boolean(caseDraft.primary);
    const duplicate=isDraft?sharedRows.filter(c=>urlKey(c.primary)===urlKey(caseDraft.primary)):[];
    return `<div class="pagehead"><div><h1>Add new case</h1><p class="sub">Draft a case from a source, review the coding, then publish it to the shared database.</p></div><button data-action="refresh-shared">Refresh shared database</button></div>
    <p class="small muted" id="shared-notice">${esc(sharedNotice||'Published records are stored in the GitHub database. Local imports are separate.')}</p>
    <section class="panel draft-panel"><h2>1. Source</h2><div class="draft-field"><label for="source-url">Article or report URL</label><input type="url" id="source-url" placeholder="https://…" value="${esc(caseDraft.primary||'')}"></div><div class="actions"><button data-action="read-source">Read website</button><button data-action="draft-source" class="primary">Draft from source text</button></div><p class="small muted">Some publishers block website reading. Paste the relevant article text below if that happens. Only short excerpts are used in the draft; review and rewrite them before publishing.</p><label class="draft-field">Source title (optional)<input type="text" id="source-title" value="${esc(sourceTitle)}"></label><label class="draft-field">Source text<textarea id="source-text" rows="8" placeholder="Paste the relevant report text…">${esc(sourceText)}</textarea></label><p id="source-feedback" role="status" class="small"></p></section>
    ${isDraft?`<section class="panel draft-panel"><h2>2. Review case and tags</h2><p class="notice">This is a provisional draft based on source excerpts, coding rules, and similar cases. It does not establish facts or independently verify outcomes. Fill any missing fields and confirm the change status.</p>${duplicate.length?`<p class="notice">This source already appears in ${duplicate.map(c=>esc(c.id)).join(', ')}. Check whether this is a distinct case.</p>`:''}<div class="draft-grid">${DRAFT_FIELDS.map(fieldControl).join('')}</div><label class="draft-field">Change status *<select data-draft="status" required><option value="">Choose after reviewing the response</option>${['Changed','No Meaningful Change'].map(v=>draftOption(v,status)).join('')}</select></label><button data-action="suggest-draft-tags">Refresh suggested tags from edited fields</button><div class="draft-tags">${EDITABLE_TAGS.map(draftTagControl).join('')}</div><label class="draft-field">AI deployers (semicolon-separated)<input data-draft-entity="deployers" value="${esc(draftEntities.deployers.join('; '))}"></label><label class="draft-field">Affected parties (semicolon-separated)<input data-draft-entity="affected" value="${esc(draftEntities.affected.join('; '))}"></label><p class="small muted">Entity suggestions are original names mentioned in the source, not proof of responsibility. Verify roles before submission.</p>${draftEntityCategoryControls()}<h3>Similar cases used for context</h3><ul>${draftNeighbors.map(n=>`<li><a href="#/cases/${esc(n.id)}">${esc(n.id)} · ${esc(n.title)}</a></li>`).join('')||'<li>No close precedent found; use your own judgment.</li>'}</ul></section>
    <section class="panel draft-panel"><h2>3. Publish to the shared database</h2><p>Publish appends a new case to <a href="https://github.com/${SHARED_REPO}/blob/main/data/cases.json" target="_blank" rel="noopener noreferrer">data/cases.json</a> on GitHub. It does not replace existing cases. A new case ID is assigned from the latest file.</p><label class="draft-field">GitHub fine-grained access token<input type="password" id="github-token" autocomplete="off" spellcheck="false" placeholder="Enter only your own repository-scoped token"></label><p class="small muted">Use a token with access to this repository and Contents: read/write. The token goes directly to GitHub and is not included in the case, saved in browser storage, or sent to the article website. <a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">Manage tokens on GitHub</a>.</p><label class="draft-confirm"><input type="checkbox" id="draft-confirm"> I reviewed the source, case details, labels, and duplicate check. Publish this record to the public shared database.</label><div class="actions"><button class="primary" data-action="publish-case" ${publishing?'disabled':''}>Publish case to GitHub</button><button data-action="clear-draft">Clear draft</button></div><p role="status" id="publish-feedback" class="small"></p></section>`:''}`;
}
function captureDraft() {
    const url=$('#source-url'),body=$('#source-text'),title=$('#source-title');if(body)sourceText=body.value.slice(0,30000);if(title)sourceTitle=title.value.slice(0,250);
    document.querySelectorAll('[data-draft]').forEach(el=>caseDraft[el.dataset.draft]=el.value.trim());
    if(caseDraft.primary&&url)caseDraft.primary=url.value.trim();
    document.querySelectorAll('[data-draft-entity]').forEach(el=>draftEntities[el.dataset.draftEntity]=entityList(el.value.split(';')));
    if(document.querySelector('[data-draft-category]')){
        draftCategoryState={deployers:[],affected:[],review:{deployers:[],affected:[]}};
        for(const el of document.querySelectorAll('[data-draft-category]:checked'))draftCategoryState[el.dataset.draftCategory].push(el.value);
        for(const el of document.querySelectorAll('[data-draft-review]'))draftCategoryState.review[el.dataset.draftReview]=entityList(el.value.split('\n'));
    }
    for(const key of EDITABLE_TAGS)if(document.querySelector('[data-draft-tag]'))draftTags[key]=[...document.querySelectorAll('[data-draft-tag]')].filter(el=>el.dataset.draftTag===key&&el.checked).map(el=>el.value);
}
function feedback(id,message,error=false){const el=$(id);if(el){el.textContent=message;el.className='small '+(error?'draft-error':'muted');}}
function buildApprovedCase(draft,tags,entities,categories) {
    const source=publicSourceUrl(draft.primary);
    for(const key of ['title','problem','response'])if(!String(draft[key]||'').trim())throw Error('Fill in the case title, criticism, and organizational response before publishing.');
    if(!['Changed','No Meaningful Change'].includes(draft.status))throw Error('Review and choose a change status before publishing.');
    const year=String(draft.year||'').trim();if(year&&!/^(19|20)\d{2}$/.test(year))throw Error('Use a four-digit criticism year, or leave it blank if unknown.');
    const record=Object.fromEntries(DRAFT_FIELDS.map(([k])=>[k,String(draft[k]||'').trim()]));
    record.location=canonicalLocationText(record.location);
    record.status=draft.status;record.pathway=draft.status==='Changed'?'Critique → Change':'Critique → No Meaningful Change';record.primary=source;
    record.tags=Object.fromEntries(EDITABLE_TAGS.map(k=>[k,entityList(tags[k])]));
    record.tags.Year=year?[year]:[];record.tags['Change Status']=[draft.status];
    record.tags['Industry / Sector']=record.tags['Industry / Sector'].map(canonicalSector).filter(Boolean);
    record.tags['AI Application']=record.tags['AI Application'].map(v=>canonicalApplication(v,record)).filter(Boolean);
    record.tags.Geography=[...new Set(record.tags.Geography.map(canonicalCountryLabel))];
    record.tags['Criticized Theme']=[...new Set(record.tags['Criticized Theme'].map(canonicalThemeLabel))];
    record.entities={deployers:entityList(entities.deployers),affected:entityList(entities.affected),coding:'Provisional; researcher reviewed source and suggested labels'};
    record.entityCategories=normalizeEntityCategories({...record,entityCategories:categories},record.entities);
    return record;
}
function utf8ToBase64(text){const bytes=new TextEncoder().encode(text);let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
function base64ToUtf8(text){return new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g,'')),x=>x.charCodeAt(0)));}
function validateSharedRows(rows){if(!Array.isArray(rows)||rows.some(c=>!c||typeof c.id!=='string'||typeof c.title!=='string')||new Set(rows.map(c=>c.id)).size!==rows.length)throw Error('The shared file has invalid or duplicate case IDs. No changes were made.');return rows;}
function nextCaseId(rows,status){const prefix=status==='Changed'?'PAI-':'DAI-';const used=new Set(rows.map(c=>c.id));let n=Math.max(0,...rows.filter(c=>new RegExp('^'+prefix+'\\d+$').test(c.id)).map(c=>Number(c.id.slice(prefix.length))))+1;let id;do{id=prefix+String(n++).padStart(3,'0');}while(used.has(id));return id;}
async function readSheetDatabase(fetcher=fetch) {
    const response=await fetcher('/api/cases',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw Error('Sheets sync is unavailable. Keeping the last loaded cases.');
    const payload=await response.json();
    validateSharedRows(payload.cases);
    sheetRows=payload.cases.filter(c=>c.source==='google-sheets');
    sharedNotice=payload.stale?'Sheets refresh failed; showing the last successful sync.':`Google Sheets synced: ${sheetRows.length} cases.`;
    return payload;
}
async function readSharedDatabase(fetcher=fetch) {
    let rows=sharedRows;
    try {
        const response=await fetcher(SHARED_RAW+`?refresh=${Date.now()}`,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
        if(response.ok)rows=validateSharedRows(await response.json());
    } catch { /* Keep the current GitHub snapshot. */ }
    try { const payload=await readSheetDatabase(fetcher); if(!rows.length)rows=payload.cases; }
    catch { sharedNotice='Sheets sync unavailable; showing the last loaded cases or deployed snapshot.'; }
    return rows;
}
function applySharedRows(rows){
    const merged=new Map(validateSharedRows(rows).filter(c=>c.source!=='google-sheets').map(c=>[c.id.trim().toUpperCase(),{...c,id:c.id.trim().toUpperCase()}]));
    sheetRows.forEach(c=>merged.set(c.id,c));
    sharedRows=[...merged.values()];
    originalById=Object.fromEntries(sharedRows.map(c=>[c.id,c]));
    const ids=new Set(sharedRows.map(c=>c.id));
    localRows=localRows.filter(c=>!ids.has(String(c.id).trim().toUpperCase()));
    install([...sharedRows,...localRows]);
}
async function appendSharedCase(record,token,fetcher=fetch) {
    if(!token)throw Error('Enter your GitHub repository access token.');
    const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    const get=await fetcher(`${SHARED_API}?ref=${SHARED_BRANCH}`,{headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!get.ok)throw Error(get.status===401||get.status===403?'GitHub rejected authorization. Check the token and repository permissions.':`Unable to read the shared JSON (GitHub ${get.status}).`);
    const current=await get.json();if(current.type!=='file'||current.encoding!=='base64'||!current.sha||!current.content)throw Error('GitHub did not return an editable case file. No changes were made.');
    const rows=validateSharedRows(JSON.parse(base64ToUtf8(current.content)));
    if(rows.some(c=>String(c.title).trim().toLowerCase()===record.title.toLowerCase()&&urlKey(c.primary)===urlKey(record.primary)))throw Error('A case with the same title and source already exists. No duplicate was added.');
    const live=await readSheetDatabase(fetcher);
    if(live.stale)throw Error('Refresh Google Sheets successfully before assigning a new case ID.');
    const reserved=[...rows,...live.cases];
    if(live.cases.some(c=>String(c.title).trim().toLowerCase()===record.title.toLowerCase()&&urlKey(c.primary)===urlKey(record.primary)))throw Error('This case already exists in Google Sheets.');
    const stored={...record,id:nextCaseId(reserved,record.status)};const updated=[...rows,stored];
    const put=await fetcher(SHARED_API,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify({message:`Add research case ${stored.id}`,branch:SHARED_BRANCH,sha:current.sha,content:utf8ToBase64(JSON.stringify(updated,null,2)+'\n')})});
    if(!put.ok)throw Error(put.status===409||put.status===422?'The file changed or could not be updated. Refresh and review the latest database before retrying; no overwrite was attempted.':put.status===401||put.status===403?'GitHub rejected write access. Check Contents: read/write and repository access.':`GitHub did not confirm the save (${put.status}). Refresh before retrying.`);
    const result=await put.json();if(!result.commit?.sha)throw Error('GitHub did not confirm a commit. Refresh the database before retrying.');return {record:stored,rows:updated,sha:result.commit.sha};
}
function prepareDraft(url){caseDraft=draftFromSource(url,sourceText,sourceTitle);const suggestion=suggestedTags(caseDraft);draftTags=suggestion.tags;draftNeighbors=suggestion.neighbors;draftEntities={deployers:mentionLabels(sourceText,'AI Deployers'),affected:mentionLabels(sourceText,'Affected Parties')};refreshDraftEntityCategories();render();}
async function handleNewCaseAction(action){
    if(!['read-source','draft-source','suggest-draft-tags','suggest-entity-categories','publish-case','clear-draft','refresh-shared'].includes(action))return false;
    const url=$('#source-url')?.value||caseDraft.primary||'';
    if(action==='read-source'){
        captureDraft();feedback('#source-feedback','Reading the public source…');
        try{const article=await readPublicSource(url);sourceText=article.text;sourceTitle=article.title;prepareDraft(url);feedback('#source-feedback','Source loaded. A provisional draft is ready for review.');}catch{feedback('#source-feedback','This website could not be read here. Paste the relevant article text and title, then draft from that text.',true);}return true;
    }
    if(action==='draft-source'){
        captureDraft();try{prepareDraft(url);feedback('#source-feedback','Draft prepared. Review and complete the case below.');}catch(err){feedback('#source-feedback',err.message,true);}return true;
    }
    if(action==='suggest-draft-tags'){captureDraft();const result=suggestedTags(caseDraft);draftTags=result.tags;draftNeighbors=result.neighbors;render();return true;}
    if(action==='suggest-entity-categories'){captureDraft();refreshDraftEntityCategories();render();return true;}
    if(action==='clear-draft'){caseDraft={};draftTags={};draftEntities={deployers:[],affected:[]};draftCategoryState=null;draftEntitySignature='';sourceTitle='';sourceText='';draftNeighbors=[];render();return true;}
    if(action==='refresh-shared'){captureDraft();try{applySharedRows(await readSharedDatabase());render();}catch(err){feedback('#shared-notice',err.message,true);}return true;}
    if(action==='publish-case'){
        if(publishing)return true;
        captureDraft();const tokenField=$('#github-token'),confirm=$('#draft-confirm');
        if(draftEntitySignature!==entitySignature(draftEntities)){feedback('#publish-feedback','Refresh entity categories after editing original names, then review before publishing.',true);return true;}
        if(!confirm?.checked){feedback('#publish-feedback','Check the review confirmation before publishing.',true);return true;}
        if(location.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(location.hostname)){feedback('#publish-feedback','Open the site over HTTPS or run the local web server to publish securely.',true);return true;}
        let token=tokenField?.value.trim()||'';if(tokenField)tokenField.value='';
        publishing=true;const button=$('[data-action="publish-case"]');if(button)button.disabled=true;feedback('#publish-feedback','Saving to the shared JSON on GitHub…');
        try{const record=buildApprovedCase(caseDraft,draftTags,draftEntities,draftCategoryState);const result=await appendSharedCase(record,token);applySharedRows(result.rows);sharedNotice=`Published ${result.record.id}. GitHub commit ${result.sha.slice(0,7)}.`;caseDraft={};draftTags={};draftEntities={deployers:[],affected:[]};draftCategoryState=null;draftEntitySignature='';sourceText='';sourceTitle='';draftNeighbors=[];filters={};query='';selectionView=false;page=1;nav('/cases/'+result.record.id);}
        catch(err){feedback('#publish-feedback',err.message,true);}finally{token='';publishing=false;if(button)button.disabled=false;}return true;
    }
    return true;
}

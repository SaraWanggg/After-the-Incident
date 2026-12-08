// Navigation, event handling, import/export, and initialization.
function render() { let route = location.hash.slice(1) || '/'; $('#app').innerHTML = route === '/explore' ? explore() : route === '/compare' ? compare() : route === '/about' ? about() : route === '/entities' ? entitiesPage() : route === '/add' ? newCasePage() : route.startsWith('/cases/') ? (sharedNotice.startsWith('Published ') ? '<p class="notice">'+esc(sharedNotice)+'</p>' : '')+detail(byId[decodeURIComponent(route.split('/')[2])]) : home(); document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + route)); updateBar(); }
function refreshResults() { let el = $('#results'); if (el)
    el.innerHTML = resultContent(); updateBar(); }
function exportCsv() { const cs = [...selected].map(id => byId[id]).filter(Boolean), lines = [['Case ID', 'Case title', ...KEYS, ...ENTITY_KEYS, 'AI Deployer Categories', 'Affected Party Categories', 'Entity Review Notes', 'Organizational response', 'Primary source', 'Additional sources'], ...cs.map(c => [c.id, c.title, ...KEYS.map(k => k === 'Geography' ? geoDisplay(c) : show(c, k)), ...ENTITY_KEYS.map(k => entityRawText(c,k)), ...ENTITY_KEYS.map(k => entityText(c,k)), ENTITY_KEYS.flatMap(k=>entityReviewNotes(c,k)).join('; '), c.response, c.primary, c.additional])]; const csv = lines.map(a => a.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = url; a.download = 'after-the-incident-comparison.csv'; a.click(); URL.revokeObjectURL(url); }
function parseCsv(s) { let rows = [], r = [], v = '', q = false; for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
        if (q && s[i + 1] === '"') {
            v += '"';
            i++;
        }
        else
            q = !q;
    }
    else if (!q && (c === ',' || c === '\n')) {
        r.push(v);
        v = '';
        if (c === '\n') {
            rows.push(r);
            r = [];
        }
    }
    else if (c !== '\r' || q)
        v += c;
} if (v || r.length) {
    r.push(v);
    rows.push(r);
} return rows; }
function csvRecords(s) {
    let [h, ...rs] = parseCsv(s.replace(/^\uFEFF/, ''));
    const names = ['Case ID', 'Case Title', 'Pathway', 'Domain', 'Country / Region', 'Organization(s)', 'Year', 'Original Problem', 'AI System / Technology', 'Population Affected / Beneficiaries', 'Trigger / Intervention', 'Initiating Actor(s)', 'Organizational Response', 'What Changed', 'Change Process Notes', 'Positive Outcome', 'Primary Source', 'Additional / Follow-up Sources', 'Limitations'], fields = ['id', 'title', 'pathway', 'domain', 'location', 'org', 'year', 'problem', 'tech', 'population', 'trigger', 'actors', 'response', 'changed', 'process', 'outcome', 'primary', 'additional', 'limitations'];
    return rs.filter(r => r.some(Boolean)).map(r => {
        let c = Object.fromEntries(names.map((n, i) => [fields[i], r[h.indexOf(n)] || '']));
        c.status = /no meaningful change/i.test(c.pathway) ? 'No Meaningful Change' : /critique.*change/i.test(c.pathway) ? 'Changed' : '';
        const optional = (name) => h.findIndex(x => String(x).trim().toLowerCase() === name.toLowerCase());
        const deployers = optional('AI Deployers'), affected = optional('Affected Parties');
        if (deployers >= 0 || affected >= 0)
            c.entities = { deployers: deployers >= 0 ? (r[deployers] || '').split(';') : [], affected: affected >= 0 ? (r[affected] || '').split(';') : [], coding: 'Imported entity labels' };
        return c;
    });
}
document.addEventListener('click', e => { let b = e.target.closest('[data-action]'); if (!b)
    return; let a = b.dataset.action, id = b.dataset.id; if (a === 'view-mode') {
    viewMode = b.dataset.mode;
    page = 1;
    render();
}
else if (a === 'sort') {
    sortMode = b.dataset.sort;
    page = 1;
    render();
}
else if (a === 'browse-entity') {
    const k = b.dataset.entityKey;
    const label = entityIndex(k).find(item => item.label.toLocaleLowerCase() === b.dataset.entity.toLocaleLowerCase())?.label || b.dataset.entity;
    filters = { [k]: new Set([label]) };
    query = '';
    minYear = '';
    maxYear = '';
    selectionView = false;
    page = 1;
    if (location.hash === '#/explore')
        render();
    else
        nav('/explore');
}
else if (a === 'clear-selection') {
    selected.clear();
    persist();
    render();
}
else if (a === 'compare') {
    selectionView = false;
    nav('/compare');
}
else if (a === 'view-selection') {
    selectionView = location.hash === '#/explore' ? !selectionView : true;
    query = '';
    filters = {};
    minYear = '';
    maxYear = '';
    page = 1;
    if (location.hash !== '#/explore')
        nav('/explore');
    else
        render();
}
else if (a === 'clear-filters') {
    filters = {};
    minYear = '';
    maxYear = '';
    query = '';
    selectionView = false;
    page = 1;
    render();
}
else if (a === 'prev' || a === 'next') {
    page += a === 'prev' ? -1 : 1;
    refreshResults();
}
else if (a === 'toggle')
    toggle(id, !selected.has(id));
else if (a === 'add')
    toggle(id, true);
else if (a === 'remove')
    toggle(id, false);
else if (a === 'find') {
    searched = true;
    candidateLimit = 12;
    render();
}
else if (a === 'clear-compare-filters') {
    compareFilters = {};
    criteria = {};
    geographyMode = 'scope';
    candidateLimit = 12;
    searched = false;
    render();
}
else if (a === 'more-candidates') {
    candidateLimit += 12;
    render();
}
else if (a === 'export')
    exportCsv();
else if (a === 'reset-data') {
    localStorage.removeItem('pai-data');
    location.reload();
} else { handleNewCaseAction(a); } });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'query') {
    query = t.value;
    page = 1;
    refreshResults();
}
else if (t.id === 'minyear' || t.id === 'maxyear') {
    if (t.id === 'minyear')
        minYear = t.value;
    else
        maxYear = t.value;
    page = 1;
    refreshResults();
} });
document.addEventListener('change', async (e) => { const t = e.target; if (t.id === 'sortmode') {
    sortMode = t.value;
    page = 1;
    refreshResults();
}
else if (t.dataset.compareFilter) {
    const k = t.dataset.compareFilter;
    if (t.value)
        compareFilters[k] = t.value;
    else
        delete compareFilters[k];
    searched = true;
    candidateLimit = 12;
    render();
}
else if (t.dataset.case) {
    toggle(t.dataset.case, t.checked);
}
else if (t.dataset.filter) {
    let k = t.dataset.filter;
    filters[k] ??= new Set();
    if (t.checked)
        filters[k].add(t.value);
    else
        filters[k].delete(t.value);
    page = 1;
    refreshResults();
}
else if (t.id === 'selectall') {
    for (const c of visible())
        t.checked ? selected.add(c.id) : selected.delete(c.id);
    persist();
    render();
}
else if (t.dataset.criterion) {
    if (t.checked)
        criteria[t.dataset.criterion] = true;
    else
        delete criteria[t.dataset.criterion];
    searched = true;
    candidateLimit = 12;
    render();
}
else if (t.id === 'geographymode') {
    geographyMode = t.value;
    delete compareFilters.Geography;
    searched = true;
    candidateLimit = 12;
    render();
}
else if (t.id === 'tolerance') {
    yearTolerance = Number(t.value);
    searched = true;
    candidateLimit = 12;
    render();
}
else if (t.id === 'anchor') {
    anchor = t.value;
    searched = true;
    candidateLimit = 12;
    render();
}
else if (t.id === 'importfile' && t.files[0]) {
    try {
        let f = t.files[0], s = await f.text(), rows = f.name.endsWith('.json') ? JSON.parse(s) : csvRecords(s);
        if (!Array.isArray(rows))
            throw Error('The JSON file must contain an array of case records.');
        const sharedIds=new Set(sharedRows.map(c=>c.id));
        let valid = rows.filter(c => c.id && c.title && ['Changed', 'No Meaningful Change'].includes(c.status) && !sharedIds.has(c.id)), all = new Map(localRows.map(c => [c.id, c]));
        valid.forEach(c => { const old = all.get(c.id); if (!c.entities && old && old.org === c.org && old.population === c.population) c.entities = old.entities; all.set(c.id, c); });
        localRows=[...all.values()];applySharedRows(sharedRows);
        localStorage.setItem('pai-data', JSON.stringify(localRows));
        $('#importreport').textContent = valid.length + ' records imported locally; ' + (rows.length - valid.length) + ' skipped because a required field is missing or the ID already belongs to the shared database. Local imports are not published.';
        updateBar();
    }
    catch (err) {
        $('#importreport').textContent = 'Import failed: ' + err.message;
    }
} });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
async function initialize() {
    try {
        // Standalone build embeds the same JSON; the source edition loads data/cases.json.
        const embedded = document.getElementById('case-snapshot');
        let rows = embedded ? JSON.parse(embedded.textContent) : await fetch('data/cases.json',{cache:'no-store'}).then(r => { if (!r.ok)
            throw Error('Unable to read cases.json'); return r.json(); });
        const stored = localStorage.getItem('pai-data');
        try{localRows=stored?JSON.parse(stored):[];if(!Array.isArray(localRows))localRows=[];}catch{localRows=[];}
        applySharedRows(rows);
        render();
        if(!embedded && /^https?:$/.test(location.protocol)) {
            await refreshLiveCases();
            setInterval(refreshLiveCases,30000);
            document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLiveCases();});
        }
    }
    catch (err) {
        $('#app').innerHTML = '<div class="empty">Unable to load database. ' + esc(err.message) + '<p class="small">For the split source version, serve this folder from a local or hosted web server; alternatively open the standalone HTML.</p></div>';
    }
}
let refreshingCases=false, lastGithubRead=0;
async function refreshLiveCases() {
    if(refreshingCases || document.hidden || publishing)return;
    refreshingCases=true;
    try {
        if(Date.now()-lastGithubRead>=300000){applySharedRows(await readSharedDatabase());lastGithubRead=Date.now();}
        else {await readSheetDatabase();applySharedRows(sharedRows);}
        // Preserve unsaved drafts, typing focus, and scroll while background sync runs.
        if(location.hash!=='#/add' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))render();
    } catch {sharedNotice='Sheets sync unavailable; showing the last loaded cases.';}
    finally {refreshingCases=false;}
}
initialize();

// Case data, research coding, and local state.
const KEYS = ['Year', 'Geography', 'Industry / Sector', 'Organization Type', 'AI Application', 'Criticism Channel', 'Criticized Theme', 'Change Status', 'Response Type'];
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
const pick = (s, rules) => rules.filter(([p]) => p.test(s || '')).map(([, v]) => v);
const rules = (pairs) => pairs.map(([p, v]) => [new RegExp(p, 'i'), v]);
const countryRules = rules([['United States|\\bUSA\\b', 'United States'], ['United Kingdom|\\bUK\\b', 'United Kingdom'], ['South Korea', 'South Korea'], ['Netherlands', 'Netherlands'], ['France', 'France'], ['Denmark', 'Denmark'], ['Sweden', 'Sweden'], ['Italy', 'Italy'], ['Argentina', 'Argentina'], ['Spain', 'Spain'], ['Australia', 'Australia'], ['India', 'India'], ['China', 'Mainland China'], ['Hong Kong', 'Hong Kong'], ['Canada', 'Canada'], ['Brazil', 'Brazil'], ['Serbia', 'Serbia'], ['Hungary', 'Hungary'], ['Global', 'Global']]);
const regions = { 'United States': 'North America', Canada: 'North America', 'United Kingdom': 'Europe', Netherlands: 'Europe', France: 'Europe', Denmark: 'Europe', Sweden: 'Europe', Italy: 'Europe', Spain: 'Europe', Serbia: 'Europe', Hungary: 'Europe', 'South Korea': 'East Asia', 'Mainland China': 'East Asia', 'Hong Kong': 'East Asia', India: 'South Asia', Australia: 'Oceania', Argentina: 'Latin America', Brazil: 'Latin America' };
const sector = rules([['welfare|social security|social insurance|aged care', 'Public Welfare'], ['polic|law enforcement|criminal justice|criminal sentencing|airport security', 'Law Enforcement'], ['healthcare|health allocation|insurance coverage', 'Healthcare'], ['employment|recruit|hiring|gig work|HR', 'Employment'], ['social media|social platform|feed ranking|professional networking', 'Social Media'], ['housing|tenant', 'Housing'], ['finance|credit', 'Finance'], ['education|grading', 'Education'], ['retail', 'Retail'], ['immigration', 'Immigration'], ['news', 'Media'], ['travel', 'Travel'], ['law /', 'Law / Governance'], ['advertising', 'Advertising'], ['training data|image classification', 'Technology'], ['generative AI|conversational AI|machine translation|predictive text|biometrics|search|photo storage|collaboration', 'Technology'], ['content moderation', 'Social Media']]);
const tech = rules([['facial recognition|face recognition|facial comparison|face comparison|facial-recognition|facial verification|facial gender classification', 'Facial Recognition'], ['risk.scor|risk.profil|risk.classif|risk model|risk prediction|risk assessment|risk selection|recidivism', 'Risk Scoring'], ['recommendation|feed.ranking', 'Recommendation'], ['content moderation|nudity', 'Content Moderation'], ['generative|language model|GPT|text.to.image|GAN-based|deepfake|ChatGPT', 'Generative AI'], ['chatbot|voice assistant|conversational', 'Conversational AI'], ['ad.delivery|ad.target', 'Ad Delivery Algorithms'], ['image classif|photo tagging', 'Image Classification'], ['data.matching|eligibility data|eligibility rules', 'Automated Decision Rules'], ['predictive policing|crime forecasting', 'Predictive Policing'], ['acoustic', 'Acoustic Detection'], ['machine translation', 'Machine Translation'], ['screening/scoring|applicant.screening|recruiting', 'Applicant Screening'], ['statistical standardization|statistical value', 'Statistical Model'], ['search ranking|query.suggestion', 'Search / Ranking'], ['dataset', 'Training Dataset']]);
const appRules = rules([['fraud|benefit controls', 'Fraud Detection'], ['hiring|recruit|applicant|resume|job screening|video.interview', 'Hiring'], ['eligib|aged care funding', 'Eligibility Assessment'], ['ad.delivery|ad.target|housing ads|job.ads', 'Ad Delivery'], ['image generation|text.to.image|deepfake|nudify|generative.*image', 'Content Generation'], ['facial recognition|facial comparison|facial verification|face recognition|facial-recognition|face comparison', 'Identity / Biometric Matching'], ['translation', 'Translation'], ['recommendation|feed.ranking', 'Content Recommendation'], ['content moderation|automated.*removal|nudity', 'Content Moderation'], ['recidivism|sentencing', 'Risk Assessment'], ['child.welfare|child protection', 'Child Welfare Screening'], ['predictive policing|crime forecasting', 'Predictive Policing'], ['chatbot|voice assistant|conversational', 'Conversational Assistance'], ['grading|examination grades', 'Grading'], ['credit limit', 'Credit Decisions'], ['gunshot|acoustic', 'Gunshot Detection'], ['tenant screening', 'Tenant Screening']]);
const crit = rules([['users?|customers?|claimants?|affected shoppers|affected families|patients|passenger|students|job seekers|applicants|parents|survivors|creators', 'User'], ['journalists?|reporters?|media|ProPublica|New York Times|ABC News|BBC|Lighthouse Reports|404 Media|Seattle Times', 'Journalist'], ['academic|researcher|professor|prof\\b|research team|audit paper|coauthors', 'Academic'], ['Amnesty|ACLU|Global Witness|civil.rights|civil.society|advoca|NGO|rights groups|Liberties|Mozilla Foundation|EPIC', 'NGO'], ['regulator|FTC|EEOC|CNIL|Garante|DOJ|Data Protection Authority|Ofcom|Department of Justice', 'Regulator']]);
const channel = rules([['journalis|news|media|reporting|exposé|coverage', 'News Media'], ['research paper|audit paper|benchmark audit|academic study|Science audit|JAMA.*study', 'Research Paper'], ['lawsuit|litigation|legal action|class.action|judicial review|tribunal claim|filed suit', 'Lawsuit'], ['public campaign|public backlash|public outcry|protest|petition|coalition|public criticism|viral tweet|publicly exposed', 'Public Campaign'], ['regulat.*investigat|FTC investigation|FTC complaint|IMY investigation|privacy regulator|regulatory scrutiny', 'Regulatory Investigation']]);
const theme = rules([['gender|women|sexist|sexual minorities|sex discrimination|sex stereot', 'Gender Bias'], ['racial|race discrim|racist|skin tone|Black and Hispanic|people of color|ethnic|nationality|migrant backgrounds', 'Racial Bias'], ['privacy|personal.data|biometric.*consent|data processing|unauthorized|surveillance', 'Privacy'], ['exclusion|ineligible|denial|denied|unequal access|disadvantag|downgrad|wrongful|access to', 'Exclusion'], ['safety|harass|sexual assault|abusive|non.consensual|deepfake|offensive|misinformation|security', 'Safety'], ['discriminat|bias|disparit', 'Other Discrimination']]);
const resp = rules([['updated.*model|model.*updated|revised.*model|new model|algorithm.*updated|updated the algorithm|redesign|revising the feature|rolled back', 'Model Update'], ['training data|delete.*data|dataset.*remov|associated images|data deletion', 'Data Modification'], ['blocked|restrict|disabled|paused|moratorium|prevented|guardrails|removed.*feature', 'Feature Restriction'], ['human override|supervisory review|human review|independent.*corroboration', 'Human Review'], ['policy|policies|terms|consent.*obligation|law amendment|ordinance|signed into law', 'Policy Change'], ['discontinued|withdraw|withdrew|taken offline|took.*offline|abandon|suspended|shutdown|ended.*deployment|stopped.*selection', 'System Withdrawal'], ['continued use|continued deployment|refused|did not modify|no substantive change|no verified remediation|no county comment|kept the law|maintained controls', 'No Action']]);
const orgType = rules([['government|police|department|city council|city hall|ministry|home office|congress|national assembly|tax administration|\bCNAF\b|Försäkringskassan|\bDUO\b|\bTSA\b|Ofqual|court', 'Government'], ['Microsoft|Google|Twitter|Meta|Apple|Amazon|OpenAI|Air Canada|Zoom|LinkedIn|Scatter Lab|SafeRent|Rite Aid|Everalbum|HireVue|iTutorGroup|Clearview|YouTube|Uber|Workday|UnitedHealth|Goldman Sachs|Optum|Toutiao|Weibo|IBM|DeepNude|SoundThinking', 'Private Company'], ['MIT CSAIL|ImageNet team', 'Nonprofit']]);
// Broad, purpose-based categories. Old technical and narrow application labels
// are accepted on import but are never shown as separate filter options.
const LAW_SECTOR = 'Law & Governance';
const MEDIA_SECTOR = 'Media & Advertising';
const APPLICATION = {
    safety: 'Public Safety & Justice',
    biometric: 'Identity & Biometrics',
    decision: 'Screening & Assessment',
    creation: 'Content Generation',
    discovery: 'Content Discovery',
    moderation: 'Content Moderation',
    data: 'Data & Training'
};
const SECTOR_LABELS = [LAW_SECTOR, MEDIA_SECTOR, 'Public Welfare', 'Healthcare', 'Employment', 'Housing', 'Finance', 'Education', 'Retail', 'Immigration', 'Travel', 'Technology'];
const APP_LABELS = Object.values(APPLICATION);
const sectorAliases = {
    'law enforcement': LAW_SECTOR, 'law / governance': LAW_SECTOR, 'law, governance & public safety': LAW_SECTOR,
    'social media': MEDIA_SECTOR, 'media': MEDIA_SECTOR, 'advertising': MEDIA_SECTOR, 'media, social platforms & advertising': MEDIA_SECTOR
};
const publicSafetyContext = c => /polic(?:e|ing)|law enforcement|criminal justice|criminal sentencing|airport security|recidivism|gunshot|place.based patrol|VioGén/i.test(`${c.domain || ''} ${c.tech || ''}`);
function inferSector(c) {
    const domain = String(c.domain || '');
    if (publicSafetyContext(c) || /^law\b/i.test(domain)) return LAW_SECTOR;
    if (/education|grading|student.finance/i.test(domain)) return 'Education';
    if (/facial analysis|biometric surveillance \/ privacy/i.test(domain)) return 'Technology';
    const legacy = pick(domain, sector)[0];
    return legacy ? sectorAliases[legacy.toLowerCase()] || legacy : '';
}
function inferApplication(c) {
    const text = `${c.tech || ''} ${c.domain || ''}`;
    if (publicSafetyContext(c)) return APPLICATION.safety;
    if (/content moderation|ad review|removal systems|platform content systems|automated.*nudity/i.test(text)) return APPLICATION.moderation;
    if (/training.data|training.data permissions|dataset|data governance/.test(text.toLowerCase())) return APPLICATION.data;
    if (/facial recognition|face recognition|facial comparison|face comparison|facial.recognition|facial verification|biometric|facial gender classification|facial analysis/i.test(text)) return APPLICATION.biometric;
    if (/fraud|benefit controls|recruit|hiring|applicant|tenant|eligib|welfare|grading|credit limit|risk.scor|risk assessment|risk prediction|risk.profil|risk.classif|care allocation|healthcare|visa|immigration|automated routing|value.added/i.test(text)) return APPLICATION.decision;
    if (/recommendation|feed.ranking|ad.delivery|ad.target|search|query.suggestion|image cropping|photo tagging|image classification/i.test(text)) return APPLICATION.discovery;
    if (/generative|language model|GPT|chatbot|voice assistant|conversational|translation|deepfake|nudify|undressing|text.to.image|image generation|predictive text|summarization/i.test(text)) return APPLICATION.creation;
    return '';
}
function canonicalSector(value) {
    const key = String(value || '').trim().toLowerCase();
    return SECTOR_LABELS.find(label => label.toLowerCase() === key) || (Object.hasOwn(sectorAliases, key) ? sectorAliases[key] : '');
}
function canonicalApplication(value, c) {
    const key = String(value || '').trim().toLowerCase();
    const canonical = APP_LABELS.find(label => label.toLowerCase() === key);
    if (canonical) return canonical;
    const formerLabels = {"content creation & language assistance":"Content Generation","content discovery & presentation":"Content Discovery","content moderation & safety":"Content Moderation","data collection & model training":"Data & Training","eligibility, screening & assessment":"Screening & Assessment","identity & biometric analysis":"Identity & Biometrics","public safety & justice":"Public Safety & Justice"};
    if (Object.hasOwn(formerLabels, key)) return formerLabels[key];
    if (['predictive policing','gunshot detection','acoustic detection'].includes(key)) return APPLICATION.safety;
    if (['risk assessment','risk scoring'].includes(key)) return publicSafetyContext(c) ? APPLICATION.safety : APPLICATION.decision;
    if (['identity / biometric matching','facial recognition','facial analysis'].includes(key)) return publicSafetyContext(c) ? APPLICATION.safety : APPLICATION.biometric;
    if (['hiring','fraud detection','child welfare screening','eligibility assessment','tenant screening','credit decisions','grading','applicant screening','automated decision rules','statistical model'].includes(key)) return APPLICATION.decision;
    if (['content generation','conversational assistance','conversational ai','generative ai','translation','machine translation'].includes(key)) return APPLICATION.creation;
    if (['image cropping','ad delivery','ad delivery algorithms','content recommendation','recommendation','search / ranking','image classification'].includes(key)) return APPLICATION.discovery;
    if (key === 'content moderation') return APPLICATION.moderation;
    if (key === 'training dataset') return APPLICATION.data;
    return '';
}
function taxonomyValues(c, key, fallback) {
    const reviewed = originalById[c.id];
    // Use the reviewed snapshot if the original case is unchanged, including
    // when the browser still has cached legacy tags from an earlier version.
    const normalize = key === 'AI Application' ? value => canonicalApplication(value, c) : canonicalSector;
    if (reviewed && reviewed.domain === c.domain && reviewed.tech === c.tech && reviewed.problem === c.problem && Array.isArray(reviewed.tags?.[key])) return [...new Set(reviewed.tags[key].map(normalize).filter(Boolean))];
    const previous = Array.isArray(c.tags?.[key]) ? c.tags[key] : [];
    const normalized = [...new Set(previous.map(normalize).filter(Boolean))];
    return normalized.length ? normalized : fallback;
}
function derive(c) {
    const loc = pick(c.location, countryRules), region = [...new Set(loc.map(x => regions[x]).filter(Boolean))];
    const year = String(c.year ?? '').match(/(?:19|20)\d{2}/g);
    const triggerYears = String(c.trigger ?? '').match(/(?:19|20)\d{2}/g);
    const yr = c.id === 'PAI-004' ? '2018' : triggerYears?.[0] || year?.[0];
    const t = pick(c.problem + ' ' + c.domain, theme);
    if (t.length > 1 && t.includes('Other Discrimination'))
        t.splice(t.indexOf('Other Discrimination'), 1);
    const owner = c.org?.split(';')[0] || '';
    const mapped = { 'Year': yr ? [yr] : [], 'Geography': loc, 'Country': loc, 'Region': region, 'Industry / Sector': [inferSector(c)].filter(Boolean), 'Organization Type': pick(owner, orgType).slice(0, 1), 'AI Technology': pick(c.tech + ' ' + c.domain, tech).slice(0, 1), 'AI Application': [inferApplication(c)].filter(Boolean), 'Critic Type': pick(c.actors, crit), 'Criticism Channel': c.id === 'PAI-001' ? ['Public Criticism'] : pick(c.trigger, channel), 'Criticized Theme': t, 'Change Status': [c.status], 'Response Type': pick(c.response + (c.status === 'Changed' ? ' ' + c.changed + ' ' + c.process : ''), resp) };
    const grounded = { 'PAI-058': { 'AI Technology': ['Risk Scoring'], 'Criticized Theme': ['Gender Bias', 'Other Discrimination'], 'Criticism Channel': ['Lawsuit'], 'Response Type': ['Model Update', 'Data Modification', 'Policy Change'] }, 'DAI-017': { 'AI Technology': ['Risk Scoring'], 'Criticized Theme': ['Other Discrimination'], 'Response Type': ['No Action'] }, 'PAI-060': { 'Response Type': ['System Withdrawal', 'Human Review'] } };
    return { ...mapped, ...grounded[c.id], ...(REVIEWED_THEMES[c.id] ? { 'Criticized Theme': REVIEWED_THEMES[c.id] } : {}) };
}
// Reviewed against the original case narratives; tags describe the criticism, not proven causation.
const REVIEWED_THEMES = {
    'PAI-005': ['Information Quality'],
    'PAI-017': ['Racial Bias', 'Exclusion'],
    'PAI-026': ['Privacy'],
    'PAI-030': ['Transparency & Accountability'],
    'PAI-036': ['Privacy'],
    'PAI-037': ['Accuracy & Reliability', 'Information Quality'],
    'PAI-039': ['Accuracy & Reliability'],
    'PAI-047': ['Safety'],
    'PAI-048': ['Gender Bias'],
    'PAI-056': ['Exclusion', 'Accuracy & Reliability'],
    'PAI-060': ['Accuracy & Reliability', 'Transparency & Accountability'],
    'DAI-005': ['Racial Bias'],
    'DAI-008': ['User Autonomy'],
    'DAI-009': ['Other Discrimination'],
    'DAI-013': ['Transparency & Accountability'],
    'DAI-014': ['Accuracy & Reliability', 'Transparency & Accountability'],
    'DAI-019': ['Racial Bias', 'Exclusion', 'Transparency & Accountability'],
    'DAI-024': ['Exclusion']
};
const ENTITY_KEYS = ['AI Deployers', 'Affected Parties'];
const ENTITY_FIELD = { 'AI Deployers': 'deployers', 'Affected Parties': 'affected' };
let geographyMode = 'scope', sortMode = 'newest', viewMode = 'table', originalById = {};
let data = [], byId = {}, selected = new Set(JSON.parse(localStorage.getItem('pai-selection') || '[]')), filters = {}, minYear = '', maxYear = '', query = '', page = 1, criteria = {}, yearTolerance = 0, anchor = '', searched = false, selectionView = false, compareFilters = {}, candidateLimit = 12;
const PAGE = 16, vals = (c, k) => ENTITY_KEYS.includes(k) ? c.entityCategories?.[ENTITY_FIELD[k]] || [] : c.tags[k] || [], show = (c, k) => vals(c, k).join('; ') || 'Not coded';
function canonicalLocationText(value) {return typeof value === 'string' ? value.replace(/\b(?:Mainland\s+)?China\b/gi, 'Mainland China') : value;}
function canonicalCountryLabel(value) {return /^(?:mainland\s+)?china$/i.test(String(value).trim()) ? 'Mainland China' : value;}
function canonicalThemeLabel(value) {return String(value).trim().toLowerCase() === 'discrimination' ? 'Other Discrimination' : value;}
function install(rows) {
    data = rows.filter(c => c.id && c.title && ['Changed', 'No Meaningful Change'].includes(c.status)).map(raw => {
        const c = { ...raw };
        // Sheets records carry only explicit or safely retained annotations.
        // Do not apply text inference or ID-specific overrides to new/reassigned IDs.
        if (c.source === 'google-sheets') {
            const tags = {...c.tags};
            for (const k of KEYS) if (!Array.isArray(tags[k])) tags[k]=[];
            tags['Change Status']=[c.status];
            tags.Geography = [...new Set((tags.Geography || []).map(canonicalCountryLabel))];
            tags.Region = tags.Geography.includes('Global') ? [] :
                [...new Set([...tags.Geography.map(place=>regions[place]), ...(tags.Region || [])].filter(region=>region && region!=='Global'))];
            const entities=normalizeEntities(c);
            return {...c,tags,entities,entityCategories:normalizeEntityCategories(c,entities)};
        }
        if (typeof c.location === 'string') c.location = canonicalLocationText(c.location);
        if (c.id === 'PAI-001')
            c.title = c.title.replace(/Twitter\s*\/\s*X\b/gi, 'Twitter');
        const derived = derive(c), old = c.tags || {}, tags = { ...derived, ...old };
        // Keep prior annotations for compatibility; only the consolidated keys are displayed.
        for (const k of KEYS) {
            tags[k] = k === 'Change Status' ? [c.status] : k === 'Criticized Theme' && REVIEWED_THEMES[c.id] && (!old[k]?.length || old[k].every(v => v === 'Not coded')) ? derived[k] : Array.isArray(old[k]) ? old[k] : derived[k];
        }
        for (const key of ['Industry / Sector', 'AI Application']) tags[key] = taxonomyValues(c, key, derived[key]);
        if (!Array.isArray(old.Geography))
            tags.Geography = Array.isArray(old.Country) ? old.Country : derived.Geography;
        tags.Geography = [...new Set((tags.Geography || []).filter(v => v && v !== 'Not coded').map(canonicalCountryLabel))];
        tags.Country = [...new Set((tags.Country || []).map(canonicalCountryLabel))];
        tags['Criticized Theme'] = [...new Set((tags['Criticized Theme'] || []).map(canonicalThemeLabel))];
        // Worldwide scope is not a geographic region. Never infer a region from headquarters.
        tags.Region = [...new Set([...tags.Geography.map(v => regions[v]), ...(Array.isArray(old.Region) ? old.Region : [])].filter(v => v && v !== 'Global' && v !== 'Not coded'))];
        if (tags.Geography.length === 1 && tags.Geography[0] === 'Global')
            tags.Region = [];
        if (c.id === 'PAI-001') {
            tags.Geography = ['Global'];
            tags.Region = [];
            if (!tags['AI Application']?.length)
                tags['AI Application'] = derived['AI Application'];
            if (!tags['Criticism Channel']?.length)
                tags['Criticism Channel'] = derived['Criticism Channel'];
        }
        const entities = normalizeEntities(c);
        return { ...c, tags, entities, entityCategories: normalizeEntityCategories(c,entities) };
    });
    byId = Object.fromEntries(data.map(c => [c.id, c]));
    selected = new Set([...selected].filter(id => byId[id]));
    persist();
}
// Entity roles are kept separate from the legacy Organization(s) field.
function entityList(value) {
    if (!Array.isArray(value)) return [];
    const labels = new Map();
    for (const item of value) {
        if (typeof item !== 'string') continue;
        const label = item.trim();
        const key = label.toLocaleLowerCase();
        if (label && key !== 'not coded' && !labels.has(key)) labels.set(key, label);
    }
    return [...labels.values()];
}
function normalizeEntities(c) {
    const base = originalById[c.id];
    const fallback = base && base.org === c.org && base.population === c.population ? base.entities : null;
    const proposed = c.entities || fallback || {};
    return { deployers: entityList(proposed.deployers), affected: entityList(proposed.affected), coding: proposed.coding || 'Entity coding not supplied' };
}
function entityIndex(key) {
    return ENTITY_GROUPS[key].map(label=>({label,ids:[...new Set(data.filter(c=>vals(c,key).includes(label)).map(c=>c.id))]}));
}
function entityRawValues(c,key){return c.entities?.[ENTITY_FIELD[key]]||[];}
function entityRawText(c,key){return entityRawValues(c,key).join('; ')||'Not recorded';}
function entityReviewNotes(c,key){return c.entityCategories?.review?.[ENTITY_FIELD[key]]||[];}
function originalEntityIndex(key){
    const map=new Map();
    data.forEach(c=>entityRawValues(c,key).forEach(label=>{const normalized=labelKey(label);if(!map.has(normalized))map.set(normalized,label);}));
    return [...map.values()].sort((a,b)=>a.localeCompare(b));
}
function entityText(c, key) { return vals(c, key).join('; ') || 'Not coded'; }
function regionValues(c) { return c.tags.Region || []; }
function geoDisplay(c) { return show(c, 'Geography') + ' (' + (regionValues(c).length ? 'region: ' + regionValues(c).join('; ') : 'no specific region coded') + ')'; }
function persist() { localStorage.setItem('pai-selection', JSON.stringify([...selected])); }

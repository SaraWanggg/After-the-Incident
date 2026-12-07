// The broad research categories are separate from the original entity labels.
// A label can contribute to several categories; unidentified or ambiguous labels
// are flagged instead of being guessed from an organization's name or a topic.
const ENTITY_GROUPS = {
    'AI Deployers': [
        'Technology Companies', 'Government Agencies', 'Law Enforcement & Justice',
        'Healthcare & Insurance', 'Educational Institutions', 'Other Businesses'
    ],
    'Affected Parties': [
        'Racial & Ethnic Groups', 'Gender & Sexual Identity', 'Age Groups',
        'Vulnerable Groups', 'Applicants & Beneficiaries', 'Consumers & Users',
        'Workers & Professionals', 'General Public'
    ]
};

// Group the reviewed source labels by category to make the codebook easy to edit.
const DEPLOYER_LABELS = {
    'Technology Companies': ['Amazon','Amazon Web Services','Apple','Clearview AI','Everalbum','Google','HireVue','IBM','Joy Timeline HK','LinkedIn','Megvii','Meta','Microsoft','OpenAI','SafeRent Solutions','Scatter Lab','Toutiao','Twitter','Uber Eats','Weibo','X','xAI','YouTube','Zoom'],
    'Government Agencies': ['Allegheny County Department of Human Services','Australian Department of Health and Aged Care','Broward County','Buenos Aires city government','CNAF','City of Chicago','DUO','Dutch government','Dutch Ministry of Social Affairs and Employment','Dutch municipal authorities','Dutch Tax and Customs Administration','Government of China','Hungarian government','Michigan Unemployment Insurance Agency','Ofqual','Oregon Department of Human Services','Serbian Ministry of Labour','Spanish Ministry of the Interior','Swedish Social Insurance Agency','São Paulo City Hall','Telangana State Government','Transportation Security Administration','UK Department for Education','UK Department for Work and Pensions','UK Home Office','Udbetaling Danmark'],
    'Law Enforcement & Justice': ['Chicago Police Department','Detroit Police Department','Hungarian police','Los Angeles Police Department','Metropolitan Police Service','New York City Police Department','UK police forces','Wisconsin courts','Xinjiang public security authorities'],
    'Healthcare & Insurance': ['Optum','UnitedHealthcare'],
    'Educational Institutions': ['Houston Independent School District','iTutorGroup'],
    'Other Businesses': ['Air Canada','Goldman Sachs','Rite Aid']
};

const AFFECTED_LABELS = {
    'Racial & Ethnic Groups': ['Black people','Ethnic minorities','Hispanic or Latino people','People of color','People with darker skin','Turkic Muslims','Uyghurs'],
    'Gender & Sexual Identity': ['Girls','LGBTQ+ people','Non-binary people','People affected by gender stereotyping','Single mothers','Widows','Women'],
    'Age Groups': ['Children','Girls','Older people'],
    'Vulnerable Groups': ['Defendants','Low-income people','Lower-caste people','Marginalized communities','Migrants','People living alone','People with disabilities','Survivors of intimate-partner violence','Survivors of non-consensual intimate imagery','Survivors of sexual assault or abuse'],
    'Applicants & Beneficiaries': ['Benefit applicants','Benefit recipients','Credit applicants','Housing seekers','Housing voucher recipients','Job applicants','Medicare Advantage beneficiaries','Patients','Students','Visa applicants'],
    'Consumers & Users': ['Downstream model users','Meeting participants','News readers','Platform users','Shoppers','Travelers'],
    'Workers & Professionals': ['Couriers','News publishers','Police officers','Professionals','Teachers'],
    'General Public': ['Illinois residents','People depicted in images','People subject to biometric surveillance','People subject to police identification','People subject to police searches','People whose data are processed','Protesters','Residents']
};

// The records sometimes use a broad label for a much narrower population.
// These exceptions are documented from the original population/problem text.
const CASE_AFFECTED_OVERRIDES = {
    'PAI-019': {'Families':['Vulnerable Groups']},
    'PAI-024': {'People depicted in images':['Gender & Sexual Identity','Age Groups','Vulnerable Groups']},
    'PAI-036': {'Organizations':['Consumers & Users']}, // organizational customers of Zoom
    'PAI-043': {'People depicted in images':['Gender & Sexual Identity','Vulnerable Groups']},
    'PAI-049': {'People depicted in images':['Gender & Sexual Identity','Vulnerable Groups']},
    'PAI-050': {'People depicted in images':['Gender & Sexual Identity','Age Groups','Vulnerable Groups']},
    'PAI-051': {'People depicted in images':['Gender & Sexual Identity','Vulnerable Groups']}, // source describes overwhelmingly women targeted by explicit fakes
    'PAI-052': {'People depicted in images':['Gender & Sexual Identity','Age Groups','Vulnerable Groups']},
    'PAI-053': {'People depicted in images':['Gender & Sexual Identity','Age Groups','Vulnerable Groups']},
    'PAI-059': {'Parents':['Applicants & Beneficiaries']}, // recipients of childcare benefits
    'DAI-007': {'Families':['Vulnerable Groups']}, // families subject to child-welfare decisions
    'DAI-012': {'Families':['Vulnerable Groups']},
    'DAI-013': {'Eric Loomis':['Vulnerable Groups']}, // defendant in the case
    'DAI-017': {'Families':['Vulnerable Groups']} // multigenerational households targeted by welfare models
};

// These labels are intentionally left unassigned unless a researcher supplies a category.
const AMBIGUOUS_DEPLOYERS = {
    'Nudify website operators':'The operators are not individually identified; their organization type is not established.',
    'DeepNude developer':'The developer is not identified as a company or other institution.',
    'Employers using Workday recruiting tools':'The employers and their sectors are not identified; Workday is the named vendor, not necessarily the deployer.'
};
const AMBIGUOUS_AFFECTED = {
    'People targeted by abusive output':'The particular affected groups are not identified in this label.'
};

function labelKey(value){return String(value||'').trim().toLowerCase();}
function categoryMap(groups){
    const map=new Map();
    for(const [category,labels] of Object.entries(groups))for(const label of labels){const key=labelKey(label);if(!map.has(key))map.set(key,[]);map.get(key).push(category);}
    return map;
}
const DEPLOYER_MAP=categoryMap(DEPLOYER_LABELS), AFFECTED_MAP=categoryMap(AFFECTED_LABELS);
function cleanCategories(values,key){
    const supplied=new Set(Array.isArray(values)?values.map(labelKey):[]);
    return ENTITY_GROUPS[key].filter(category=>supplied.has(labelKey(category)));
}
function mapEntityCategories(c,entities){
    const result={deployers:[],affected:[],review:{deployers:[],affected:[]}};
    for(const [key,field,map,ambiguous] of [['AI Deployers','deployers',DEPLOYER_MAP,AMBIGUOUS_DEPLOYERS],['Affected Parties','affected',AFFECTED_MAP,AMBIGUOUS_AFFECTED]]){
        const labels=entityList(entities?.[field]);
        const assigned=new Set();
        if(!labels.length)result.review[field].push(field==='deployers'?'No specific AI deployer established in the existing record.':'No affected-party labels supplied.');
        for(const label of labels){
            const override=field==='affected'?CASE_AFFECTED_OVERRIDES[c.id]?.[label]:undefined;
            const values=override||map.get(labelKey(label));
            if(values?.length)values.forEach(v=>assigned.add(v));
            else result.review[field].push(`${label}: ${ambiguous[label]||'No reviewed category mapping; manual review needed.'}`);
        }
        // A county is named in the COMPAS case, but its exact justice authority is not.
        if(c.id==='DAI-005'&&field==='deployers'&&labels.includes('Broward County'))result.review[field].push('Broward County: government body identified; specific deploying justice authority is not established.');
        if(c.id==='DAI-004'&&field==='affected'&&labels.includes('Lower-caste people'))result.review[field].push('Lower-caste people: coded as a socially vulnerable group; review whether another identity category is warranted.');
        result[field]=ENTITY_GROUPS[key].filter(v=>assigned.has(v));
    }
    return result;
}
function normalizeEntityCategories(c,entities){
    const proposed=c.entityCategories;
    if(!proposed)return mapEntityCategories(c,entities);
    // Stored reviewer selections are authoritative, including intentional empty arrays.
    const fallback=mapEntityCategories(c,entities);
    return {deployers:Array.isArray(proposed.deployers)?cleanCategories(proposed.deployers,'AI Deployers'):fallback.deployers,
        affected:Array.isArray(proposed.affected)?cleanCategories(proposed.affected,'Affected Parties'):fallback.affected,
        review:{deployers:Array.isArray(proposed.review?.deployers)?entityList(proposed.review.deployers):fallback.review.deployers,
            affected:Array.isArray(proposed.review?.affected)?entityList(proposed.review.affected):fallback.review.affected}};
}

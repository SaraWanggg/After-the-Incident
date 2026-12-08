# After the Incident — website source

AI Database Tracking How Organizations Respond to AI Fairness Criticism

## Google Sheets synchronization

The hosted version now supports server-side read-only Sheets sync. Follow [GOOGLE_SHEETS_SETUP.md](GOOGLE_SHEETS_SETUP.md) for credentials, deployment, verification, and cache limitations. The existing local drafting/GitHub publishing flow remains; publishing now checks Sheets IDs first. The older architecture notes below describe the original snapshot edition.

## Open or run the website

`index.html` is the website entry point. Keep this folder intact and serve it through a web server. For example, from the folder run `python3 -m http.server 8000` and open `http://localhost:8000`. Opening `index.html` through `file://` may prevent the browser from loading the separate JSON file. The optional offline HTML can be generated locally with `node build.mjs`; it is not needed in the repository.

## Files

- `index.html` — page shell and navigation.
- `styles.css` — layout, typography, cards, tables and responsive styles.
- `data.js` — case normalization, research tags, entity coding and shared state.
- `entity-categories.js` — broad entity categories, reviewed mappings and manual-review rules.
- `views.js` — browse, detail, entity index, and comparison views.
- `new-case.js` — source reading, case drafts, tag suggestions, review, and authenticated shared-database publishing.
- `app.js` — navigation, event handlers, import/export and initialization.
- `data/cases.json` — the 84 original case records, with added entity annotations under `entities` and human-edited browse summaries under `cardSummary` where provided. Summaries are shown only when they still match the original problem text; case detail pages retain the original record.
- `build.mjs` — generates a standalone HTML file from these sources using Node.js, with no external packages or dependencies. Run `node build.mjs` from this folder after changes.

## Research taxonomy

The two reviewed fields are stored as explicit `tags` in each case. **Industry / Sector** uses 12 broad contexts. Law & Governance combines the earlier Law Enforcement and Law / Governance labels; Media & Advertising combines the earlier Media, Social Media and Advertising labels. Education includes student-finance and educational assessment cases.

**AI Application** describes the purpose of the system, rather than its architecture. It uses seven categories:

- Public Safety & Justice — criminal risk assessment, predictive policing, gunshot detection and police or airport-security surveillance.
- Identity & Biometrics — identity verification, face analysis and matching outside the public-safety context.
- Screening & Assessment — hiring, housing, credit, welfare fraud/eligibility, healthcare risk decisions, immigration and education assessment.
- Content Generation — generated text or images, chatbots, translation, autocomplete and summarization.
- Content Discovery — search, ranking, recommendations, ad delivery and image presentation.
- Content Moderation — content removal, safety enforcement and review of prohibited ads or apps.
- Data & Training — dataset development, collection and training-data governance.

All 84 existing cases have one reviewed value for each of these fields. This is provisional research coding, not independent verification of the underlying claims. The original fields and narratives retain the detailed technology and use case. The AI Technology field is not an Explore or comparison criterion. Existing cached cases with unchanged narratives receive the reviewed labels; old label aliases in imports are mapped to the new categories by purpose and context. Unknown values remain Not coded if the case text does not support a category.

## Entity annotation and date guidance

The `entities` object preserves the original deployer and affected-party labels. A separate `entityCategories` object stores the broad categories and any manual-review notes. A case may belong to multiple categories; each filter and index count includes a case at most once per category. Counts across categories can overlap. Empty category arrays mean not coded; ambiguous or missing assignments are flagged for review. These are provisional annotations, not findings of legal responsibility or proven harm. Do not equate every named organization with a deployer.

Affected Parties: Racial & Ethnic Groups; Gender & Sexual Identity; Age Groups; Vulnerable Groups; Applicants & Beneficiaries; Consumers & Users; Workers & Professionals; General Public.

AI Deployers: Technology Companies; Government Agencies; Law Enforcement & Justice; Healthcare & Insurance; Educational Institutions; Other Businesses.

Example:

```json
"entities": {
  "deployers": ["Twitter"],
  "affected": ["People depicted in images"],
  "coding": "Provisional; derived from existing case record"
}
```

Year sorting uses the provisional criticism year rather than an independently verified incident date; missing dates and missing entity categories sort last. Entity sorting uses the first broad category alphabetically for multi-category records. Historical names remain in case details, and searches can still find original labels. CSV comparison exports include both original labels and broad categories, plus review notes.

JSON imports may include `entities` and `entityCategories`; CSV imports can optionally include `AI Deployers` and `Affected Parties` columns with semicolon-separated original labels. When categories are absent, the reviewed mapping suggests them; unfamiliar labels are flagged, not guessed. New-case drafts allow editors to refresh suggested categories after editing original names, select multiple categories and edit review notes. Bulk imports are stored locally in the browser, not written to the source JSON file; shared IDs are authoritative and cannot be overwritten by a local import.

## Add a case to the shared database

Open **Add new case**, enter the public HTTPS article URL, and select **Read website** to draft automatically. Many publishers block cross-origin requests or redirect their URLs; if the page cannot be read, paste its relevant text and title manually and select **Draft from source text**. The tool extracts short relevant excerpts, uses the existing coding rules, and suggests sector/application labels from related cases where there is sufficient agreement. It shows the similar cases it used. It does not use a generative AI service, verify source claims, or invent a change status. Review all excerpts, write accurate summaries, complete missing fields and explicitly select the change status.

To publish, use an editor's own GitHub fine-grained personal access token limited to `SaraWanggg/After-the-Incident` with repository **Contents: read and write** access. Editors must have authorization to write to the repository, and should use the shortest practical token expiration. Do not put a token in code, share it with others, or enter it on an untrusted website. The app sends it directly to GitHub in the authorization header, never to the source website, and does not persist it in local storage or the database. The publish form requires HTTPS or a local development server.

After you confirm the review, publishing retrieves the latest `data/cases.json` and its file SHA, checks for duplicates, assigns the next `PAI-` or `DAI-` ID, appends the new record, and commits the revised JSON file to `main`. If another editor has changed the file in the meantime, the operation fails without overwriting their changes; refresh and review before retrying. The submitting browser displays the new case immediately after GitHub confirms the commit. Hosted visitors load the latest shared JSON from GitHub, with the deployed copy as a fallback if GitHub cannot be reached. **Refresh shared database** explicitly reloads the shared JSON. The standalone offline edition uses its embedded snapshot and is not automatically rebuilt by a later append.

The workflow is intended for trusted research collaborators. Do not publish confidential or sensitive material from non-public sources. GitHub's API and the repository's permissions control who can publish. The code uses the [GitHub repository contents API](https://docs.github.com/en/rest/repos/contents?apiVersion=2022-11-28); no backend or shared credential is required.

## Source reconciliation

The live Sheet check for this integration found 84 unique IDs. The previous note about conflicting identities for DAI-021 and DAI-024 is historical: the current Sheet contains Workday and UnitedHealthcare respectively. Sheets is authoritative for matching IDs; reviewed annotations are retained only when their supporting evidence fields are unchanged. No source Sheet cells were modified.

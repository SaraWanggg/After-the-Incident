# After the Incident — website source

AI Database Tracking How Organizations Respond to AI Fairness Criticism

## Open or run the website

The standalone HTML edition is ready to open directly in a browser and works offline. To edit or host the multi-file version, keep this folder intact and serve it through a web server. For example, from the folder run `python3 -m http.server 8000` and open `http://localhost:8000`. Opening the split `index.html` through `file://` may prevent the browser from loading the separate JSON file.

## Files

- `index.html` — page shell and navigation.
- `styles.css` — layout, typography, cards, tables and responsive styles.
- `data.js` — case normalization, research tags, entity coding and shared state.
- `views.js` — browse, detail, entity index, and comparison views.
- `new-case.js` — source reading, case drafts, tag suggestions, review, and authenticated shared-database publishing.
- `app.js` — navigation, event handlers, import/export and initialization.
- `data/cases.json` — the 84 original case records, with added entity annotations under `entities` and human-edited browse summaries under `cardSummary` where provided. Summaries are shown only when they still match the original problem text; case detail pages retain the original record.
- `build.mjs` — generates a standalone HTML file from these sources using Node.js, with no external packages or dependencies. Run `node build.mjs` from this folder after changes.

## Research taxonomy

The two reviewed fields are stored as explicit `tags` in each case. **Industry / Sector** uses 12 broad contexts. Law, Governance & Public Safety combines the earlier Law Enforcement and Law / Governance labels; Media, Social Platforms & Advertising combines the earlier Media, Social Media and Advertising labels. Education includes student-finance and educational assessment cases.

**AI Application** describes the purpose of the system, rather than its architecture. It uses seven categories:

- Public safety & justice — criminal risk assessment, predictive policing, gunshot detection and police or airport-security surveillance.
- Identity & biometric analysis — identity verification, face analysis and matching outside the public-safety context.
- Eligibility, screening & assessment — hiring, housing, credit, welfare fraud/eligibility, healthcare risk decisions, immigration and education assessment.
- Content creation & language assistance — generated text or images, chatbots, translation, autocomplete and summarization.
- Content discovery & presentation — search, ranking, recommendations, ad delivery and image presentation.
- Content moderation & safety — content removal, safety enforcement and review of prohibited ads or apps.
- Data collection & model training — dataset development, collection and training-data governance.

All 84 existing cases have one reviewed value for each of these fields. This is provisional research coding, not independent verification of the underlying claims. The original fields and narratives retain the detailed technology and use case. The AI Technology field is not an Explore or comparison criterion. Existing cached cases with unchanged narratives receive the reviewed labels; old label aliases in imports are mapped to the new categories by purpose and context. Unknown values remain Not coded if the case text does not support a category.

## Entity annotation and date guidance

The `entities` object holds a `deployers` array and an `affected` array. Use stable, consistently spelled labels. A case can list multiple entities; the index counts a case once per label. Empty arrays mean not coded (including where no specific deployer is established). These are provisional annotations, not findings of legal responsibility or proven harm. Do not equate every named organization with a deployer. The original organization and population fields remain untouched.

Example:

```json
"entities": {
  "deployers": ["Twitter"],
  "affected": ["People depicted in images"],
  "coding": "Provisional; derived from existing case record"
}
```

Year sorting uses the provisional criticism year rather than an independently verified incident date; missing dates and missing entity labels sort last. Entity sorting uses the first label alphabetically for multi-entity records. Historical Twitter and X names are kept separate; Meta/Facebook labels are consolidated as Meta for entity filtering, without changing original titles.

JSON imports may include the same `entities` object; master-workbook CSV imports can optionally include `AI Deployers` and `Affected Parties` columns with semicolon-separated labels. Newly imported records without entity labels remain uncoded until reviewed. Bulk imports are stored locally in the browser, not written to the source JSON file; shared IDs are authoritative and cannot be overwritten by a local import.

## Add a case to the shared database

Open **Add new case**, enter the public HTTPS article URL, and select **Read website** to draft automatically. Many publishers block cross-origin requests or redirect their URLs; if the page cannot be read, paste its relevant text and title manually and select **Draft from source text**. The tool extracts short relevant excerpts, uses the existing coding rules, and suggests sector/application labels from related cases where there is sufficient agreement. It shows the similar cases it used. It does not use a generative AI service, verify source claims, or invent a change status. Review all excerpts, write accurate summaries, complete missing fields and explicitly select the change status.

To publish, use an editor's own GitHub fine-grained personal access token limited to `SaraWanggg/After-the-Incident` with repository **Contents: read and write** access. Editors must have authorization to write to the repository, and should use the shortest practical token expiration. Do not put a token in code, share it with others, or enter it on an untrusted website. The app sends it directly to GitHub in the authorization header, never to the source website, and does not persist it in local storage or the database. The publish form requires HTTPS or a local development server.

After you confirm the review, publishing retrieves the latest `data/cases.json` and its file SHA, checks for duplicates, assigns the next `PAI-` or `DAI-` ID, appends the new record, and commits the revised JSON file to `main`. If another editor has changed the file in the meantime, the operation fails without overwriting their changes; refresh and review before retrying. The submitting browser displays the new case immediately after GitHub confirms the commit. Hosted visitors load the latest shared JSON from GitHub, with the deployed copy as a fallback if GitHub cannot be reached. **Refresh shared database** explicitly reloads the shared JSON. The standalone offline edition uses its embedded snapshot and is not automatically rebuilt by a later append.

The workflow is intended for trusted research collaborators. Do not publish confidential or sensitive material from non-public sources. GitHub's API and the repository's permissions control who can publish. The code uses the [GitHub repository contents API](https://docs.github.com/en/rest/repos/contents?apiVersion=2022-11-28); no backend or shared credential is required.

## Source reconciliation

The supplied workbook and the previous website each contain the same 84 IDs. Two IDs identify different cases: DAI-021 (Workday on the website / Uganda NIRA in the workbook) and DAI-024 (UnitedHealthcare on the website / Iranian police in the workbook). This source package preserves the website versions and does not silently replace them. Reconcile those IDs before importing the workbook wholesale. The workbook itself has not been modified.

# After the Incident — website source

AI Database Tracking How Organizations Respond to AI Fairness Criticism

## Open or run the website

The standalone HTML edition is ready to open directly in a browser and works offline. To edit or host the multi-file version, keep this folder intact and serve it through a web server. For example, from the folder run `python3 -m http.server 8000` and open `http://localhost:8000`. Opening the split `index.html` through `file://` may prevent the browser from loading the separate JSON file.

## Files

- `index.html` — page shell and navigation.
- `styles.css` — layout, typography, cards, tables and responsive styles.
- `data.js` — case normalization, research tags, entity coding and shared state.
- `views.js` — browse, detail, entity index, and comparison views.
- `app.js` — navigation, event handlers, import/export and initialization.
- `data/cases.json` — the 84 original case records, with added entity annotations under `entities` and human-edited browse summaries under `cardSummary` where provided. Summaries are shown only when they still match the original problem text; case detail pages retain the original record.
- `build.mjs` — generates a standalone HTML file from these sources using Node.js, with no external packages or dependencies. Run `node build.mjs` from this folder after changes.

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

JSON imports may include the same `entities` object; master-workbook CSV imports can optionally include `AI Deployers` and `Affected Parties` columns with semicolon-separated labels. Newly imported records without entity labels remain uncoded until reviewed. Imported data is stored locally in the browser, not written to the source JSON file. To update the shared source, edit `data/cases.json` or replace it with a reviewed JSON export and rebuild.

## Source reconciliation

The supplied workbook and the previous website each contain the same 84 IDs. Two IDs identify different cases: DAI-021 (Workday on the website / Uganda NIRA in the workbook) and DAI-024 (UnitedHealthcare on the website / Iranian police in the workbook). This source package preserves the website versions and does not silently replace them. Reconcile those IDs before importing the workbook wholesale. The workbook itself has not been modified.

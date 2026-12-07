// Build the single-file offline edition from the editable source files.
// Usage: node build.mjs [output-file]
import {readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname, resolve} from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const get = name => readFile(resolve(root, name), 'utf8');
const [shell, css, entityCategories, data, views, newCase, app, rawRecords] = await Promise.all([
  get('index.html'), get('styles.css'), get('entity-categories.js'), get('data.js'), get('views.js'),
  get('new-case.js'), get('app.js'), get('data/cases.json'),
]);
const records = JSON.parse(rawRecords);
const embedded = JSON.stringify(records).replaceAll('<', '\\u003c');
const scripts = [entityCategories, data, views, newCase, app].join('\n').replace(/<\/script/gi, '<\\/script');
const standalone = shell
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${css}\n</style>`)
  .replace(/<script defer src="entity-categories\.js"><\/script>\s*<script defer src="data\.js"><\/script>\s*<script defer src="views\.js"><\/script>\s*<script defer src="new-case\.js"><\/script>\s*<script defer src="app\.js"><\/script>/,
    () => `<script type="application/json" id="case-snapshot">${embedded}</script>\n<script>\n${scripts}\n</script>`);
const out = process.argv[2] ? resolve(process.argv[2]) : resolve(root, 'After_the_Incident.html');
await writeFile(out, standalone);
console.log(`Built ${records.length} cases: ${out}`);

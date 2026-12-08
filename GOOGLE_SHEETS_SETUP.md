# Google Sheets connection — setup and deployment

The service-account connection was verified directly against Google Sheets: 84 records were read successfully (60 Changed, 24 No Meaningful Change). The Google Cloud project `after-the-incident` and service account `after-the-incident-reader@after-the-incident.iam.gserviceaccount.com` already exist. The exposed original key was revoked and a replacement was verified. No private key is included in this repository.

Sara: complete step 2 below in the existing Vercel project, then redeploy. A GitHub deployment alone does not configure the required environment variables. Until they are configured, browsing falls back to the existing snapshot and publishing new cases is blocked because cross-source ID checks cannot complete.

## 1. Google setup (already completed; reference for future rotation)

1. Open https://console.cloud.google.com/ and select or create the project for this site.
2. Enable **Google Sheets API** at https://console.cloud.google.com/apis/library/sheets.googleapis.com.
3. Open **IAM & Admin → Service Accounts**, create `after-the-incident-reader`. It needs no project-wide IAM role and no domain-wide delegation.
4. Open that service account → **Keys → Add key → Create new key → JSON**. Save the downloaded file privately; never commit it or paste its private key into chat.
5. In the source spreadsheet, choose **Share**, enter the JSON file's `client_email`, and grant **Viewer** only. Leave general sharing unchanged.

Spreadsheet: https://docs.google.com/spreadsheets/d/1lpue5em9y9fUGMzESc-wPwEUM7iKkqyiYGKxdvIH6FU/edit

## 2. Configure the existing Vercel project

Sign into Sara’s Vercel account/team that owns `after-the-incident`. The local Vercel account does not have this project. Sara must set the variables below in the existing project.

In **Project → Settings → Environment Variables**, add these for the desired Preview and Production environments:

| Variable | Value |
| --- | --- |
| `GOOGLE_SHEET_ID` | `1lpue5em9y9fUGMzESc-wPwEUM7iKkqyiYGKxdvIH6FU` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | JSON file's `client_email` |
| `GOOGLE_PRIVATE_KEY` | JSON file's `private_key`; real newlines or literal `\n` are supported |

Use sensitive environment variables. Do not use browser-exposed prefixes such as `VITE_` or `NEXT_PUBLIC_`. The downloaded JSON file is not needed in the repository or public output.

Merge the changed source into https://github.com/SaraWanggg/After-the-Incident and deploy through its existing Vercel connection. Framework preset: **Other**; root directory: repository root. The included `vercel.json` selects `node build-web.mjs` and `dist`. Do not use the offline `build.mjs` as the hosted build. Redeploy after configuring environment variables.

## 3. Local verification

Requires Node.js 22 or newer. No third-party packages are needed.

```sh
node --test tests/*.test.mjs
node build-web.mjs
```

For live local testing, copy `.env.example` to `.env.local`, fill it privately, then run:

```sh
node --env-file=.env.local dev.mjs
```

Open http://127.0.0.1:8000. Without credentials the website still shows its existing snapshot and `/api/cases` returns a generic 503. The local server only serves allowlisted public assets.

## 4. Production acceptance

1. Open `/api/cases` on the deployment: require HTTP 200, `stale: false`, 84 unique case IDs (or the current sheet count plus GitHub-only cases), and a recent `updatedAt`.
2. In Explore Cases, search for a known Sheets ID and compare its original description and source link with the sheet. Select two records and confirm Compare Cases displays them.
3. After a researcher makes a normal case addition or correction, verify it appears without deployment in about five minutes. No test rows were written to the source sheets during this implementation.
4. API failure responses must contain no account emails, tokens, private keys, or Google error bodies. Investigate enablement, Viewer sharing, environment variables, and tab/header spelling if the endpoint returns 503.

## Behavior and limits

- Only the two named case tabs, columns A:Y, are read; row count is not fixed. Other research tabs and private notes outside those columns are not sent to visitors. The public case fields are intentionally visible on the website. `Web Tag` is a taxonomy/codebook, not a per-case tag lookup.
- The server uses the Sheets read-only OAuth scope. The only Google POST is the OAuth token exchange; it never writes to Sheets.
- Successful data is cached for 300 seconds per warm function instance. Visible pages check every 30 seconds; updates normally appear within about 5–5.5 minutes. No traffic means no scheduled background polling. Separate cold instances may each fetch once.
- A failed refresh retains the last successful dataset in a warm server and the currently loaded browser. After a cold start with no successful cache, the API returns 503 and a new browser uses the existing deployed/GitHub snapshot. This is not a durable cross-instance last-success cache; that would require a configured persistent store.
- Sheets wins for matching normalized IDs. GitHub-only records remain visible. Duplicate IDs within/between source tabs or malformed nonempty case rows reject the whole refresh and preserve the previous dataset; correct the source conflict to resume sync.
- Descriptions and source strings are preserved. Existing reviewed tags/entities are reused only when the supporting fields are unchanged. Other tags remain empty/Not coded; no inference or ID-specific legacy override is applied to Sheets records.
- Add New Case retains its local drafting and explicit GitHub publishing flow, and never writes Sheets. Before publishing, it requires a successful non-stale Sheets read and reserves IDs across both databases. A simultaneous manual Sheet addition can still race the GitHub publisher because Sheets is read-only and has no shared ID allocator; coordinate IDs among editors. On later collisions Sheets wins.
- Background refresh avoids rerendering Add New Case and focused inputs. Both Explore and Compare use the same refreshed dataset.
- Offline HTML remains a snapshot and does not poll the API. Static-only hosting also cannot provide this API.

References: [Google service-account OAuth](https://developers.google.com/identity/protocols/oauth2/service-account), [Vercel Node.js functions](https://vercel.com/docs/functions/runtimes/node-js).

# Mindscrap

**A private, single-user, [mymind](https://mymind.com)-inspired personal knowledge library that runs entirely on Cloudflare's free tier.**

Save links, notes, code, images (many per post), PDFs and plain text from your phone or computer.
An AI model gives every item a title, a summary, tags and a place in a topic tree. You browse it as a
visual masonry grid, search it, filter it, and install it on your iPhone like a native app (PWA).

It is built for **one person** (you). There are no accounts, no sign-up and no server to maintain.
It is free and open source: fork it, change it, make it yours.

---

## Table of contents

1. [Features](#features)
2. [How it works](#how-it-works)
3. [What you need](#what-you-need)
4. [Setup, step by step](#setup-step-by-step)
5. [Install it on your phone](#install-it-on-your-phone)
6. [Save from the iOS Share Sheet (Shortcut)](#save-from-the-ios-share-sheet-shortcut)
7. [Using the app](#using-the-app)
8. [Configuration reference](#configuration-reference)
9. [Choosing and configuring the AI](#choosing-and-configuring-the-ai)
10. [Maintenance](#maintenance)
11. [Hosting, costs and free-tier limits](#hosting-costs-and-free-tier-limits)
12. [Security model](#security-model)
13. [Troubleshooting](#troubleshooting)
14. [Customising and extending](#customising-and-extending)
15. [API reference](#api-reference)
16. [Data model](#data-model)
17. [Project layout](#project-layout)
18. [Contributing](#contributing)
19. [License](#license)

---

## Features

**Saving**
- Paste one link, several links (one item each), a note, code or text.
- Upload images (several images become **one post**, up to 30), PDFs and text files.
- iOS Shortcut that adds a "Save to Mindscrap" action to the Share Sheet.
- YouTube links use oEmbed; other pages use Open Graph tags and readable text.

**AI organisation** (always written in English, translated if needed)
- Title, 1-2 sentence summary, tags, media format (video, article, tutorial, repository, ...) and 1-3 topic paths.
- Images are described by a vision model (up to 4 images per post are sent).
- PDFs are read **on your device** with pdf.js (text + first-page thumbnail), then analysed.
- A hierarchical **topic tree** that the AI reuses and keeps tidy (merges duplicates, groups related roots).
- Failed analyses are retried automatically by a cron job (every 10 minutes, up to 6 attempts).

**Browsing**
- Warm editorial masonry grid, light and dark themes, roomy (2 columns) or compact (3 columns) cards.
- Instant client-side filtering with infinite scroll; server fills in the rest.
- Filters: sort, content type, platform, topics (Any/All), media format, status (favorites, archived, uncategorised), date range.
- Full-text search over title, summary, tags, original text, URL and topic names.
- Edit titles, summaries, topics and tags; edit the original text of notes/code (re-analyses automatically).
- Save/share images and PDFs through the native share sheet.

**Operations**
- Installable PWA (no service worker; online only, last 40 items cached for instant paint).
- Error log and "Test AI" button inside Settings; editable model names without redeploying.
- One-command deploy, one-command backup.

---

## How it works

```
  Browser / PWA  ──┐
                   ├──►  Cloudflare Access (login)  ──►  Worker  ──┬──►  D1  (items, topics, settings, logs)
  iOS Shortcut  ───┘      (One-time PIN / service token)    │       ├──►  R2  (images, PDFs; private)
                                                             │       └──►  AI provider (OpenAI-compatible)
                                                   Static assets (the built React app)
                                                   Cron every 10 min: retry failed AI, tidy topics
```

- **One Cloudflare Worker** serves both the API (`/api/*`) and the static React build.
- **D1** (SQLite) stores metadata. **R2** stores uploaded files and is only reachable through the authenticated Worker.
- **Cloudflare Access (Zero Trust)** protects the whole site. The Worker *also* verifies the Access JWT on every request.
- **AI** is any OpenAI-compatible HTTP endpoint you choose; the API key is a Worker secret.

---

## What you need

- A **Cloudflare account** (free). Workers, D1 and the Zero Trust free plan are used. R2 and Zero Trust may ask for a payment method on file even though this project stays inside the free allowances.
- **Node.js 18+** and **npm** on your computer.
- **An AI provider** with an OpenAI-compatible API and an API key (see [Choosing and configuring the AI](#choosing-and-configuring-the-ai)).
- Optional: an iPhone for the PWA and the Share Sheet Shortcut.

---

## Setup, step by step

### 1. Get the code

```bash
git clone https://github.com/Amr3006/mindscrap.git
cd mindscrap
npm install
```

### 2. Log in to Cloudflare

```bash
npx wrangler login
```

### 3. Create the database and the file bucket

```bash
npx wrangler d1 create mindscrap
npx wrangler r2 bucket create mindscrap-files
```

`d1 create` prints a `database_id`. Keep it for the next step.

### 4. Create your local config

`wrangler.toml` holds your personal IDs, so it is **git-ignored**. Create it from the template:

```bash
cp wrangler.toml.example wrangler.toml
```

Open `wrangler.toml` and set at least `database_id`. You will fill in the Access values in step 7.
If you rename the Worker (`name = "..."`), your URL changes too (`<name>.<your-subdomain>.workers.dev`).

### 5. Create the tables

```bash
npx wrangler d1 execute mindscrap --remote --file=schema.sql
npx wrangler d1 execute mindscrap --remote --file=migrate.sql
npx wrangler d1 execute mindscrap --remote --file=migrate2.sql
npx wrangler d1 execute mindscrap --remote --file=migrate3.sql
npx wrangler d1 execute mindscrap --remote --file=migrate4.sql
npx wrangler d1 execute mindscrap --remote --file=migrate5.sql
```

Run them in this order. If a migration fails with `duplicate column name` or `table already exists`,
that part is already applied (for example because `schema.sql` already contains it): skip it and continue.
Verify with:

```bash
npx wrangler d1 execute mindscrap --remote --command "SELECT name FROM sqlite_master WHERE type='table'"
```

### 6. Deploy once to get your URL

```bash
npm run deploy
```

Wrangler prints your address, `https://<name>.<your-subdomain>.workers.dev`. Until Access is configured
(next step) every request is rejected with `401`. That is expected and safe.

### 7. Protect it with Cloudflare Access

In the Cloudflare dashboard open **Zero Trust** (menu names move around occasionally):

1. Pick a team name when asked. Your **team domain** is `<team>.cloudflareaccess.com`.
2. **Access > Applications > Add an application > Self-hosted.**
   - Application domain: your `<name>.<your-subdomain>.workers.dev` host.
   - Login method: **One-time PIN** (email code) is the simplest.
3. Add a policy, action **Allow**, rule **Emails** = your email address.
4. Open the application and copy its **Application Audience (AUD) tag**.
5. Put the values in `wrangler.toml`:

```toml
TEAM_DOMAIN = "<team>.cloudflareaccess.com"
POLICY_AUD  = "<the AUD tag>"
OWNER_EMAIL = "<your email address>"        # comma separated for several people
```

The Worker only accepts a valid Access JWT whose audience matches `POLICY_AUD` and whose email is in `OWNER_EMAIL`.

### 8. Store the AI key as a secret

```bash
npx wrangler secret put API_KEY
```

Paste the key when prompted. It is stored by Cloudflare, **never in a file or in git**.
(The name is deliberately generic: it works with any OpenAI-compatible provider.)

### 9. Deploy again and open the app

```bash
npm run deploy
```

Open your workers.dev URL, log in with the email code, then **Settings > Test AI**. You should see a green check.
Save your first link with the **+** button.

> Local development (`npm run dev`) shows the UI only: Cloudflare Access cannot issue a JWT locally,
> so the API rejects requests. The simplest workflow is to deploy (about 20 seconds) and test on the real URL.

---

## Install it on your phone

**iPhone / iPad:** open your URL in **Safari** > Share > **Add to Home Screen**.
**Android:** Chrome > menu > **Install app**.

To change the app icon, see [Maintenance](#maintenance). iOS only reads the icon when the app is added,
so remove the Home Screen icon and add it again after switching.

---

## Save from the iOS Share Sheet (Shortcut)

iOS web apps cannot appear in the Share Sheet, so a Shortcut posts to the Worker instead. Because a Shortcut
cannot do the email login, it uses an Access **service token**.

**A. Create a service token**
1. Zero Trust > **Access > Service Auth > Create Service Token.** Copy the **Client ID** and **Client Secret** (shown once).
2. Put the Client ID in `wrangler.toml` as `SERVICE_CN`, then redeploy.
3. Open your Access application and add a second policy with action **Service Auth** that includes that token.

**B. Build the Shortcut** (name it "Save to Mindscrap", enable "Show in Share Sheet", accept text, URLs, images, PDFs)
1. *(Optional, for many images in one post)* **Format Date** `yyyyMMddHHmmss` into a variable called `group`, before the loop.
2. **Repeat with each** item in Shortcut Input:
   - **Get Type** of the item.
   - **If** type is Text/URL: **Get Contents of URL** `https://<name>.<your-subdomain>.workers.dev/api/import`, method **POST**, Request Body **Form**, field `text` = the item.
   - **Otherwise** (image/PDF): same URL (add `?group=<group>` for images that belong together), method **POST**, Request Body **Form**, field `file` = the item.
   - Headers on both: `CF-Access-Client-Id` = your Client ID and `CF-Access-Client-Secret` = your Client Secret.
3. The response JSON contains `ok`; show it or ignore it.

Tips: add **Convert Image to JPEG** before uploading photos (HEIC may not display or analyse). A Form field carries one value, so lists cannot be sent in one field; the loop above handles that.
Keep the Client Secret private: anyone holding it can write to your library.

`/api/import` also accepts JSON, plain text and a raw file body (`Content-Type: image/*` or `application/pdf`, filename in the `X-Filename` header).

---

## Using the app

- **Top bar:** reload, settings, search. Scrolling away leaves a sticky bar with topic chips, a search shortcut and **Filters**.
- **Topics:** tap a chip to filter; subtopics expand inline; select several (Any/All in the Filters sheet).
- **Filters sheet:** sort, content type, platform, topics, media format, status, date. Between groups all must match (AND); inside a group any option matches (OR).
- **Open an item:** edit the title and summary, change topics (`Broad > Narrow`, separate several with `;`), edit tags (pencil), edit the original text of notes/code, favourite, archive, **Re-analyze**, delete, save/share the file.
- **Pull down** at the top to refresh. Overlays close with the X, a swipe down, a tap outside, or the iOS back gesture.
- **Settings:** theme, card size, text size, font, summary length, AI model names, Test AI, Tidy topics, error log, sign out.

---

## Configuration reference

**`wrangler.toml` variables**

| Variable | Meaning |
|---|---|
| `TEAM_DOMAIN` | Your Zero Trust team domain, `<team>.cloudflareaccess.com`. |
| `POLICY_AUD` | Audience tag of your Access application. |
| `OWNER_EMAIL` | Allowed email(s), comma separated. |
| `SERVICE_CN` | Client ID of the Access service token used by the Shortcut (optional). |
| `AI_MODEL` | Default text model name. Can be overridden in Settings. |
| `AI_VISION_MODEL` | Optional model that can read images. Blank means "same as the text model". |
| `AI_BASE_URL` | OpenAI-compatible base URL, for example `https://your-provider.example/v1`. |
| `AI_USER_AGENT` | User-Agent sent to the AI provider (see the AI section). |

**Worker secret:** `API_KEY` (set with `wrangler secret put`).

**Bindings:** `DB` (D1 `mindscrap`), `FILES` (R2 `mindscrap-files`), `ASSETS` (static build).

**Cron:** `*/10 * * * *` retries failed analyses and runs a scheduled topic tidy when many new topics appeared.

**Per-device preferences** (theme, card size, text size, font, summary mode, sort) live in `localStorage` keys starting with `ms_`.

---

## Choosing and configuring the AI

Mindscrap talks to any **OpenAI-compatible** endpoint:

1. It first calls `POST {AI_BASE_URL}/chat/completions`.
2. If the provider answers `400` and says the model needs `/v1/responses`, it switches to the **Responses API** and remembers that per model (stored in the `settings` table).

Set `AI_BASE_URL`, `AI_MODEL` and the secret key, then use **Settings > Test AI**. Models can also be changed in Settings without redeploying.
For images you need a **vision-capable** model: set it as the vision model, or use one model that handles both.

Notes:
- The default `User-Agent` in `worker/ai/provider.ts` is whatever the author's gateway required. Change `AI_USER_AGENT` (and the fallback string in that file) to suit your provider, and follow your provider's terms of service.
- To use a completely different API, replace the single function `chat()` in `worker/ai/provider.ts`.
- Analysis output is requested as JSON; prompts live in `worker/ai/analyse.ts` and `worker/services/tidy.ts`.

---

## Maintenance

**Backup the database**

```bash
npx wrangler d1 export mindscrap --remote --output=backup.sql
```

Backups are git-ignored (`backup-*.sql`). Never commit them: they contain your data.

**Reset the library** (empties items, topics, links and logs; asks you to type `RESET`; makes a backup first)

```bash
./scripts/reset-db.sh
```

Uploaded files stay in R2 and become unreachable; delete them in the dashboard if you like.

**Switch the app icon** (light/dark variants live in `public/`)

```bash
./scripts/switch-icon.sh dark    # or: light | toggle   (add --deploy to deploy immediately)
```

**See errors:** Settings > Log. Failed analyses show as "will retry…" on the card and are retried by the cron job; **Re-analyze** forces it.

**Rotate the AI key:** `npx wrangler secret put API_KEY` again.

**Update the app:** pull the new code, `npm install`, run any new `migrate*.sql` once, then `npm run deploy`.

---

## Hosting, costs and free-tier limits

Everything runs on Cloudflare. For one person this stays inside the free allowances, but limits change, so check Cloudflare's current pricing pages.

- **Workers (free plan):** a small CPU time budget per request (about 10 ms). That is why PDFs are parsed in the browser, not on the server.
- **D1:** generous free storage and daily reads/writes; a query can bind at most 100 variables (very large multi-topic selections could hit this).
- **R2:** free monthly storage allowance; may require a payment method on file. Files are private and served only through the authenticated Worker.
- **Zero Trust:** free plan covers small teams (a team of one is fine).
- **AI provider:** this is the part that can cost money or be rate-limited, depending on the provider you pick. Prefer a provider with a free tier or cheap small models.

You can also host the frontend elsewhere, but the Worker serves both on purpose to keep one URL, one login and no CORS.

---

## Security model

- The whole site sits behind **Cloudflare Access**. The Worker additionally validates the `Cf-Access-Jwt-Assertion` RS256 JWT (signature from your team's certs endpoint, audience, issuer, expiry) and requires your email, or the service token's `common_name`, on every request including `/api/file/*`.
- **R2 is private.** Files have no public URL.
- **Secrets:** the AI key is a Worker secret. `wrangler.toml` (your IDs and email) is git-ignored; only `wrangler.toml.example` is committed.
- It is designed for **one owner**. It is not multi-tenant: everyone allowed by the Access policy sees the same library.
- The Shortcut's service token grants write access; treat its secret like a password.
- If you fork this: never commit `wrangler.toml`, `.dev.vars`, backups or tokens. If a secret ever leaks, rotate it immediately (a git history rewrite is not enough).

Found a vulnerability? Please open a private security advisory on GitHub rather than a public issue.

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `401 unauthorized` / "Could not load" | Access not set up, wrong `POLICY_AUD`/`TEAM_DOMAIN`, or your email is not in `OWNER_EMAIL`. Fix `wrangler.toml` and redeploy. |
| Items stay "analysing…" or "will retry…" | See Settings > Log. Usually a bad/expired AI key (`401` from the provider), a wrong model name, or a rate limit. Fix, then **Re-analyze**. |
| `API_KEY secret is not set` | Run `npx wrangler secret put API_KEY` and redeploy. |
| Error mentions image/vision | Set a vision-capable model in Settings. |
| `400 ... /v1/responses` | Handled automatically; if it persists check the model name. |
| A website stays titled by its URL | Some sites block scraping. Add the title yourself or retry later. |
| HEIC photos do not show | Convert to JPEG in the Shortcut. |
| PDF has no text/thumbnail | Open the app once; PDFs are processed on your device. Scanned PDFs use the thumbnail with the vision model. |
| `duplicate column name` during migrations | That migration is already applied; continue with the next. |
| New icon does not appear on iPhone | Remove the Home Screen icon and add it again. |
| Local `npm run dev` cannot load data | Expected (no Access JWT locally). Deploy to test. |

---

## Customising and extending

- **Add a platform** (new site): add one row to `PLATFORMS` in `worker/services/platforms.ts`.
- **Change the AI prompts or taxonomy rules:** `worker/ai/analyse.ts`, `worker/services/tidy.ts`.
- **Add an API endpoint:** add an `if` to the right group in `worker/routes/*` or create a new group and chain it in `worker/routes/router.ts`.
- **Change the look:** CSS is split in ordered layers in `src/styles/NN-*.css` (later layers intentionally override earlier ones). Check changes on a real phone: iOS safe areas, sticky bars and overscroll behave differently from desktop browsers.
- **Ideas not built yet:** topic rename/merge UI, offline mode / service worker, export, per-topic views, collections page, multi-user support.

---

## API reference

All endpoints require a valid Access JWT.

| Method and path | Purpose |
|---|---|
| `GET /api/items` | List. Params: `q`, `kinds`, `platforms`, `formats`, `topics` (ids), `tmode=or\|and`, `status=fav,archived,uncat`, `tag`, `from`, `to` (ms), `sort=new\|old\|az\|za`, `before` (cursor, sort=new), `offset`, `limit` (max 60). |
| `POST /api/items`, `POST /api/import` | Create. Multipart (`url`, `text`, `file` x N, `thumb`), urlencoded, JSON, plain text or a raw file body. `?group=ID` or `X-Group` appends to the same post. |
| `GET /api/items/:id` | One item. |
| `PATCH /api/items/:id` | Update `title`, `summary`, `tags`, `category`, `fav`, `archived`, `content` (re-analyses), `topics[]`. |
| `DELETE /api/items/:id` | Delete item and its files. |
| `POST /api/items/:id/retry` | Re-run the AI analysis. |
| `POST /api/items/:id/pdf` | Attach client-extracted PDF text and thumbnail. |
| `GET /api/file/<key>` | Download a stored file. |
| `GET /api/topics` | Topic tree with subtree counts. |
| `POST /api/topics/tidy` | Run the AI topic curator. |
| `GET /api/facets` | Platforms and media formats with counts. |
| `GET/PUT /api/settings` | Read/update AI model names. |
| `POST /api/ai-test` | Check the AI connection. |
| `GET/DELETE /api/logs` | Read/clear the error log. |

---

## Data model

- `items`: `id, kind (link|note|code|image|pdf|file), title, url, content, summary, tags, category (media format), image, file, files (JSON list for multi-image posts), fav, archived, platform, status (pending|done|failed), attempts, created, grp, grp_at`.
- `topics(id, name, parent_id, description, created)` and `item_topics(item_id, topic_id)`: a tree; items can belong to several branches.
- `settings(k, v)` and `logs(id, ts, level, msg)`.

Dimensions are deliberately separate: **platform** (YouTube) is not **media format** (video), which is not **topic** (VTubers, Gaming > Minecraft), which is not **content type** (link, note...), **tags** or **status flags**.

---

## Project layout

```
worker/
  index.ts            fetch handler + cron
  lib/                http helpers, Access JWT check, D1 helpers
  ai/                 provider.ts (chat), analyse.ts (prompt + parsing)
  services/           scrape, pdf, platforms, topics, tidy, enrich, create
  routes/             router.ts, items.ts, topics.ts, settings.ts
src/
  App.tsx             root component
  hooks/              usePrefs, useLibrary, useChrome
  lib/                api, storage, nav, format, filters, pdf, files
  components/         Card, FilterSheet, ItemSheet, SettingsSheet, AddItem, ...
  styles/             ordered CSS layers
public/               manifest, icons, hero images
scripts/              reset-db.sh, switch-icon.sh
schema.sql, migrate*.sql   D1 schema and migrations
wrangler.toml.example      config template (copy to wrangler.toml)
```

---

## Contributing

Issues and pull requests are welcome. Please:

- keep it a single-user, free-tier-friendly design;
- put new code in the matching module;
- never include real IDs, emails, tokens, backups or screenshots containing private data;
- test on a real phone for UI changes.

---

## License

MIT. See [LICENSE](LICENSE). Use it, fork it, learn from it.

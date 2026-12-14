# Mindscrap


**A private, mymind-inspired knowledge library: save links, notes, code, images and PDFs, and let AI title, summarise, tag and file them.**
**It runs entirely on Cloudflare's free tier.**

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![React](https://img.shields.io/badge/React-18-087ea4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8?style=for-the-badge)](#)
[![Cost](https://img.shields.io/badge/Cost-free_tier-brightgreen?style=for-the-badge)](#)
[![License: MIT](https://img.shields.io/github/license/Amr3006/mindscrap?style=for-the-badge)](LICENSE)


![Hero](./images/hero-showcase.png) 
![light gallery](./images/light-gallery-showcase.png) 
![dark gallery](./images/dark-gallery-showcase.png)


## Table of contents

1. [Features](#features)
2. [How it works](#how-it-works)
3. [What you need](#what-you-need)
4. [Setup, step by step](#setup-step-by-step)
5. [Install it on your phone](#install-it-on-your-phone)
6. [Save from the iOS Share Sheet (Shortcut)](#save-from-the-ios-share-sheet-shortcut)
7. [Configuration reference](#configuration-reference)
8. [Choosing and configuring the AI](#choosing-and-configuring-the-ai)
9. [Customising and extending](#customising-and-extending)
10. [API reference](#api-reference)
11. [Data model](#data-model)
12. [Project layout](#project-layout)
13. [License](#license)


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

**Customization**
- Highly customizable appearance with multiple themes, light and dark modes, and adjustable accent colors.
- Personalize the browsing experience with different card layouts, grid densities, text sizes, and fonts.
- Fine-tune summaries, sorting, and other display preferences to make the library feel your own.
- Changes are saved per device and remembered across sessions.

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


## What you need

- A **Cloudflare account** (free). Workers, D1 and the Zero Trust free plan are used. R2 and Zero Trust may ask for a payment method on file even though this project stays inside the free allowances.
- **Node.js 18+** and **npm** on your computer.
- **An AI provider** with an OpenAI-compatible API and an API key (see [Choosing and configuring the AI](#choosing-and-configuring-the-ai)).
- Optional: an iPhone for the PWA and the Share Sheet Shortcut.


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
```

`schema.sql` is the complete, current schema and is safe to run more than once. Verify with:

```bash
npx wrangler d1 execute mindscrap --remote --command "SELECT name FROM sqlite_master WHERE type='table'"
```

**Upgrading an older install?** Fresh installs do not need `migrations/`. If your database was created before a change, apply the files from `migrations/` that it lacks, in order. A `duplicate column name` or `already exists` error means that part is already applied; continue with the next file.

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


## Customising and extending

- **Add a platform** (new site): add one row to `PLATFORMS` in `worker/services/platforms.ts`.
- **Change the AI prompts or taxonomy rules:** `worker/ai/analyse.ts`, `worker/services/tidy.ts`.
- **Add an API endpoint:** add an `if` to the right group in `worker/routes/*` or create a new group and chain it in `worker/routes/router.ts`.
- **Change the look:** CSS is split in ordered layers in `src/styles/NN-*.css` (later layers intentionally override earlier ones). Check changes on a real phone: iOS safe areas, sticky bars and overscroll behave differently from desktop browsers.
- **Ideas not built yet:** topic rename/merge UI, offline mode / service worker, export, per-topic views, collections page, multi-user support.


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


## Data model

- `items`: `id, kind (link|note|code|image|pdf|file), title, url, content, summary, tags, category (media format), image, file, files (JSON list for multi-image posts), fav, archived, platform, status (pending|done|failed), attempts, created, grp, grp_at`.
- `topics(id, name, parent_id, description, created)` and `item_topics(item_id, topic_id)`: a tree; items can belong to several branches.
- `settings(k, v)` and `logs(id, ts, level, msg)`.

Dimensions are deliberately separate: **platform** (YouTube) is not **media format** (video), which is not **topic** (Youtuber, Gaming > Minecraft), which is not **content type** (link, note...), **tags** or **status flags**.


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
schema.sql                 complete D1 schema (fresh installs)
migrations/                incremental SQL for upgrading older databases
wrangler.toml.example      config template (copy to wrangler.toml)
```


## License

MIT. See [LICENSE](LICENSE). Use it, fork it, learn from it.


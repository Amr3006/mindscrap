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
4. [Quick start](#quick-start)
5. [Cloudflare side](#cloudflare-side)
6. [License](#license)

## Features

**Saving**
- Paste one link, several links (one item each), a note, code or text.
- Upload images (several images become **one post**, up to 30), PDFs and text files.
- iOS Shortcut that adds a "Save to Mindscrap" action to the Share Sheet.
- YouTube links use oEmbed; other pages use Open Graph tags and readable text.

**AI organisation** (written in the language you pick in Settings, English by default)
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
- **An AI provider** with an OpenAI-compatible API and an API key (the setup script asks for the base URL, model and key).
- Optional: an iPhone for the PWA and the Share Sheet Shortcut.

## Quick start

```bash
git clone https://github.com/Amr3006/mindscrap.git
cd mindscrap
bash scripts/setup.sh
```

The first run is a guided setup. It installs the dependencies, signs you in to Cloudflare, creates the D1 database and the R2 bucket,
writes your local `wrangler.toml` (git-ignored), creates the tables, deploys once to get your URL, asks for the values you copy from the
Cloudflare dashboard (next section), stores your AI key as a Worker secret and deploys again.
It only counts as set up after **every** step has finished. If something fails, fix it and run the same command again: finished steps are skipped.

After that, the same command opens a menu: status, redeploy, change the AI key, change the AI provider or models, change the Access login
values, Shortcut service token, back up the database, apply a migration, reset the database, switch the app icon, live logs and update from GitHub.

Why a script and not Docker? Mindscrap is deployed to Cloudflare from your computer and does not run anywhere else (local development cannot pass
Cloudflare Access), so there is nothing to containerise. A script keeps the Cloudflare sign-in in your normal browser and needs only Node.js.

## Cloudflare side

What you do in the Cloudflare dashboard. The setup script prints these steps at the right moment and asks for the three values at the end.

1. **Your URL.** After the first deploy the script shows `https://<name>.<your-subdomain>.workers.dev`. Until Access is configured every request answers `401`; that is expected and safe.
2. **Zero Trust.** Open <https://one.dash.cloudflare.com>, choose **Zero Trust** and pick a team name when asked. Your **team domain** is `<team>.cloudflareaccess.com`.
3. **Access application.** *Access > Applications > Add an application > Self-hosted.* Application domain: your `workers.dev` host. Login method: **One-time PIN** (an email code).
4. **Policy.** Action **Allow**, rule **Emails** = your email address (several allowed).
5. **AUD tag.** Open the application and copy its **Application Audience (AUD) Tag**.
6. **Give the script** the team domain, the AUD tag and your email. It writes them into your local `wrangler.toml` and redeploys. The Worker only accepts a valid Access login whose audience matches the tag and whose email is in your list.
7. **Optional, iOS Shortcut.** *Access > Service Auth > Create Service Token*, copy the Client ID and Client Secret (shown once), add a second policy on the application with action **Service Auth** that includes the token, then use the menu entry *Shortcut service token* and paste the Client ID.

Good to know:
- Workers, D1 and the Zero Trust free plan are used. R2 and Zero Trust may ask for a payment method even though the project stays inside the free allowances.
- Your AI key is only ever stored as the Worker secret `API_KEY` (`npx wrangler secret put API_KEY`, or the menu). It is never in a file or in git.
- `401 unauthorized`: check the team domain, the AUD tag and that your email is in the list. `no such table`: run the menu entry *Apply a database migration* or the setup again.

## License

MIT. See [LICENSE](LICENSE). Use it, fork it, learn from it.

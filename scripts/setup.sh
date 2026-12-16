#!/usr/bin/env bash
# Mindscrap setup and helper menu.
#   First run : guided setup. If a step fails, fix it and run the script again: it resumes where it stopped.
#               Setup only counts as done after EVERY step has finished.
#   Afterwards: a menu (AI key and provider, Access values, Shortcut token, backup, migrations, update, ...).
# Run from anywhere:   bash scripts/setup.sh        (force the menu: bash scripts/setup.sh --menu)
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

STATE=.mindscrap-setup
if [ -t 1 ]; then B=$'\033[1m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; N=$'\033[0m'; else B=; G=; Y=; R=; N=; fi
say()   { printf '%s\n' "$*"; }
title() { printf '\n%s== %s ==%s\n' "$B" "$*" "$N"; }
ok()    { printf '%s✓%s %s\n' "$G" "$N" "$*"; }
warn()  { printf '%s!%s %s\n' "$Y" "$N" "$*"; }
die()   { printf '%s✗ %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
trap 'printf "\nStopped. Run bash scripts/setup.sh again any time.\n"; exit 130' INT

# ---- state (which steps are done) ----
has()      { grep -qx "$1=1" "$STATE" 2>/dev/null; }
mark()     { has "$1" || echo "$1=1" >> "$STATE"; }
setstate() { { grep -v "^$1=" "$STATE" 2>/dev/null || true; echo "$1=$2"; } > "$STATE.tmp"; mv "$STATE.tmp" "$STATE"; }
getstate() { grep "^$1=" "$STATE" 2>/dev/null | head -1 | cut -d= -f2-; }

# ---- wrangler.toml values ----
getvar() { sed -nE "s/^$1[[:space:]]*=[[:space:]]*\"([^\"]*)\".*/\1/p" wrangler.toml 2>/dev/null | head -1; }
cur()    { local v; v=$(getvar "$1"); case "$v" in *"<"*|*"..."*) v="";; esac; printf '%s' "$v"; }
bad()    { case "$1" in *\"*|*\\*|*\#*|*\&*|*\$*|*\`*) return 0;; esac; return 1; }
setvar() { # KEY VALUE  (the line must exist in wrangler.toml)
  local k="$1" v="$2"
  if bad "$v"; then warn "The value for $k contains a character that is not allowed (\" \\ # & \$ \`)."; return 1; fi
  if ! grep -qE "^$k[[:space:]]*=" wrangler.toml; then
    warn "wrangler.toml has no $k line. Add it under [vars] by hand:  $k = \"$v\""; return 0
  fi
  sed -E -i.bak "s#^($k[[:space:]]*=[[:space:]]*)\"[^\"]*\"#\\1\"$v\"#" wrangler.toml && rm -f wrangler.toml.bak
}

# ---- prompts ----
ask() { # prompt [default] -> $REPLY
  local p="$1" d="${2:-}" r=""
  if [ -n "$d" ]; then read -r -p "$p [$d]: " r || r=""; REPLY="${r:-$d}"; else read -r -p "$p: " r || r=""; REPLY="$r"; fi
}
no()  { local r=""; read -r -p "$1 [y/N] " r || r=n; [[ "$r" =~ ^[Yy] ]]; }
yes() { local r=""; read -r -p "$1 [Y/n] " r || r=y; [[ -z "$r" || "$r" =~ ^[Yy] ]]; }
pause() { read -r -p "$1" _ || true; }
ask_var() { # KEY prompt [optional]
  ask "$2" "$(cur "$1")"
  if [ -z "$REPLY" ] && [ "${3:-}" != optional ]; then warn "$1 is required."; return 1; fi
  setvar "$1" "$REPLY"
}

deploy() {
  npm run deploy 2>&1 | tee .deploy.log
  local rc=${PIPESTATUS[0]} u
  u=$(grep -Eo 'https://[A-Za-z0-9.-]+\.workers\.dev' .deploy.log | tail -1); rm -f .deploy.log
  [ -n "$u" ] && setstate url "$u"
  return "$rc"
}
set_secret() {
  if npx wrangler secret list 2>/dev/null | grep -q 'API_KEY'; then
    no "An API_KEY secret is already stored. Replace it?" || { ok "Keeping the stored key"; return 0; }
  fi
  say "Paste your AI provider key when asked. Cloudflare stores it as a secret; it is never written to a file."
  npx wrangler secret put API_KEY
}
access_values() {
  local td aud em re
  ask "Team domain (<team>.cloudflareaccess.com)" "$(cur TEAM_DOMAIN)"; td=$REPLY
  [[ "$td" =~ ^[a-z0-9-]+\.cloudflareaccess\.com$ ]] || { warn "That does not look like <team>.cloudflareaccess.com"; return 1; }
  ask "Application Audience (AUD) tag" "$(cur POLICY_AUD)"; aud=$REPLY
  [[ "$aud" =~ ^[0-9a-f]{32,}$ ]] || { warn "The AUD tag is a long string of lowercase hex characters."; return 1; }
  ask "Your email address (several: separate with commas)" "$(cur OWNER_EMAIL)"; em=$REPLY
  re='^[^@ ,]+@[^@ ,]+(,[^@ ,]+@[^@ ,]+)*$'
  [[ "$em" =~ $re ]] || { warn "That is not a valid email list."; return 1; }
  setvar TEAM_DOMAIN "$td" && setvar POLICY_AUD "$aud" && setvar OWNER_EMAIL "$em"
}
provider_values() {
  say "Mindscrap works with any OpenAI-compatible provider."
  ask_var AI_BASE_URL "Base URL (for example https://your-provider.example/v1)" || return 1
  ask_var AI_MODEL "Text model name" || return 1
  ask_var AI_VISION_MODEL "Vision model for images (blank = same as the text model)" optional || return 1
  if no "Change the User-Agent sent to the provider? (only if your provider requires one)"; then
    ask_var AI_USER_AGENT "User-Agent" optional || return 1
  fi
}

# ---- first-time steps ----
step_deps() {
  title "Checking tools"
  command -v node >/dev/null || { warn "Node.js 18+ is required: https://nodejs.org"; return 1; }
  local m; m=$(node -p 'process.versions.node.split(".")[0]')
  [ "$m" -ge 18 ] 2>/dev/null || { warn "Node 18 or newer is required (found $m)."; return 1; }
  command -v npm >/dev/null || { warn "npm is required."; return 1; }
  [ -d node_modules ] || npm install || return 1
  ok "Node $m and npm are ready"
}
step_login() {
  title "Sign in to Cloudflare"
  if npx wrangler whoami 2>&1 | grep -qi "not authenticated"; then
    say "A browser window opens so you can approve Wrangler."
    npx wrangler login || return 1
  fi
  if npx wrangler whoami 2>&1 | grep -qi "not authenticated"; then warn "Still not signed in."; return 1; fi
  ok "Signed in"
}
step_config() {
  title "Project config"
  if [ ! -f wrangler.toml ]; then
    [ -f wrangler.toml.example ] || { warn "wrangler.toml.example is missing."; return 1; }
    cp wrangler.toml.example wrangler.toml; ok "Created wrangler.toml from the template (it is git-ignored)"
  fi
  if [ -f .gitignore ] && ! grep -qx '.mindscrap-setup' .gitignore; then echo '.mindscrap-setup' >> .gitignore; fi
  local d; d=$(cur name); ask "Worker name (part of your URL: <name>.<your-subdomain>.workers.dev)" "${d:-mindscrap}"
  [[ "$REPLY" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { warn "Use lowercase letters, digits and dashes."; return 1; }
  setvar name "$REPLY" && ok "Worker name: $REPLY"
}
step_d1() {
  title "Database (D1)"
  local name id out; name=$(cur database_name); name=${name:-mindscrap}; id=$(getvar database_id)
  if [[ "$id" =~ ^[0-9a-f]{8}- ]]; then ok "wrangler.toml already has a database id"; return 0; fi
  out=$(npx wrangler d1 create "$name" </dev/null 2>&1); printf '%s\n' "$out" | tail -n 6
  id=$(printf '%s' "$out" | grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)
  if [ -z "$id" ]; then
    out=$(npx wrangler d1 info "$name" </dev/null 2>&1)
    id=$(printf '%s' "$out" | grep -Eo '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)
  fi
  [ -n "$id" ] || { warn "Could not read the database id. Create it by hand (npx wrangler d1 create $name) and paste the id into wrangler.toml."; return 1; }
  setvar database_id "$id" && ok "Database ready"
}
step_r2() {
  title "File storage (R2)"
  local b out; b=$(cur bucket_name); b=${b:-mindscrap-files}
  out=$(npx wrangler r2 bucket create "$b" </dev/null 2>&1); rc=$?
  printf '%s\n' "$out" | tail -n 4
  if [ "$rc" -ne 0 ] && ! printf '%s' "$out" | grep -qi "already exists"; then
    warn "R2 may need to be enabled first: Cloudflare dashboard > R2 (it asks for a payment method, the free allowance is enough). Then run this script again."
    return 1
  fi
  ok "Bucket $b ready"
}
step_schema() {
  title "Database tables"
  local name; name=$(cur database_name); name=${name:-mindscrap}
  npx wrangler d1 execute "$name" --remote --file=schema.sql || return 1
  ok "Tables created (schema.sql is safe to run more than once)"
}
step_deploy1() {
  title "First deploy (to get your URL)"
  deploy || return 1
  ok "Deployed: $(getstate url)  (it answers 401 until Access is set up; that is expected)"
}
step_access() {
  title "Cloudflare Access (the login in front of your app)"
  cat <<TXT
Do this in the Cloudflare dashboard (https://one.dash.cloudflare.com):
  1. Zero Trust: pick a team name if asked. Your team domain is <team>.cloudflareaccess.com
  2. Access > Applications > Add an application > Self-hosted
       Application domain: $(getstate url | sed 's#https://##')
       Login method: One-time PIN
  3. Add a policy: action Allow, rule Emails = your email address
  4. Open the application and copy its "Application Audience (AUD) Tag"
The README section "Cloudflare side" has the same steps.
TXT
  pause "Press Enter when you have the team domain, the AUD tag and your email ready... "
  access_values
}
step_ai() {
  title "AI provider and key"
  provider_values || return 1
  set_secret || return 1
}
step_deploy2() {
  title "Final deploy"
  deploy || return 1
  ok "Deployed with your settings"
}

run_step() { # name function
  if has "$1"; then ok "$1 (already done)"; return 0; fi
  "$2" || die "Step '$1' did not finish. Fix the message above, then run: bash scripts/setup.sh   (it resumes here)"
  mark "$1"
}
guided() {
  title "Mindscrap first-time setup"
  say "This runs once. If a step fails, fix it and run the script again; finished steps are skipped."
  touch "$STATE"
  run_step deps step_deps
  run_step login step_login
  run_step config step_config
  run_step d1 step_d1
  run_step r2 step_r2
  run_step schema step_schema
  run_step deploy1 step_deploy1
  run_step access step_access
  run_step ai step_ai
  run_step deploy2 step_deploy2
  mark setup_done
  title "Setup finished"
  ok "Open $(getstate url), sign in with the email code, then Settings > Test AI."
  say "Run  bash scripts/setup.sh  again any time for the helper menu (secrets, provider, backups, updates...)."
}

# ---- menu actions ----
status() {
  title "Status"
  say "Worker:    $(cur name)   $(getstate url)"
  say "Database:  $(cur database_name)"
  local k v
  for k in TEAM_DOMAIN POLICY_AUD OWNER_EMAIL SERVICE_CN AI_BASE_URL AI_MODEL; do
    v=$(cur "$k"); if [ -n "$v" ]; then ok "$k is set"; else warn "$k is not set"; fi
  done
  if npx wrangler secret list 2>/dev/null | grep -q 'API_KEY'; then ok "API_KEY secret is stored"; else warn "API_KEY secret is missing"; fi
}
act_provider() { provider_values && yes "Redeploy now so it takes effect?" && deploy; }
act_access()   { access_values && yes "Redeploy now so it takes effect?" && deploy; }
act_shortcut() {
  cat <<'TXT'
The iOS Shortcut cannot do the email login, so it uses an Access service token:
  1. Zero Trust > Access > Service Auth > Create Service Token. Copy the Client ID and Client Secret (shown once).
  2. Open your Access application and add a second policy: action "Service Auth", include that token.
  3. Paste the Client ID below. In the Shortcut send the headers
       CF-Access-Client-Id      = the Client ID
       CF-Access-Client-Secret  = the Client Secret   (keep it private)
TXT
  ask_var SERVICE_CN "Service token Client ID" && yes "Redeploy now so it takes effect?" && deploy
}
act_backup() {
  local n f; n=$(cur database_name); f="backup-$(date +%Y%m%d-%H%M).sql"
  npx wrangler d1 export "${n:-mindscrap}" --remote --output="$f" && ok "Saved $f (keep it private)"
}
act_migrate() {
  local files f i=1 pick; files=(migrations/*.sql)
  [ -e "${files[0]}" ] || { warn "No files in migrations/."; return 0; }
  for f in "${files[@]}"; do printf '  %d) %s\n' "$i" "$f"; i=$((i+1)); done
  say "A 'duplicate column' or 'already exists' error means that part is already applied."
  ask "Which one to apply (number, blank to cancel)"; pick=$REPLY
  [[ "$pick" =~ ^[0-9]+$ ]] && [ "$pick" -ge 1 ] && [ "$pick" -le "${#files[@]}" ] || return 0
  local n; n=$(cur database_name)
  npx wrangler d1 execute "${n:-mindscrap}" --remote --file="${files[$((pick-1))]}"
}
act_reset() {
  [ -f scripts/reset-db.sh ] || { warn "scripts/reset-db.sh is missing."; return 0; }
  ask "This erases all items and topics. Type ERASE to continue"
  [ "$REPLY" = ERASE ] && bash scripts/reset-db.sh || say "Cancelled."
}
act_icon()   { [ -f scripts/switch-icon.sh ] && bash scripts/switch-icon.sh || warn "scripts/switch-icon.sh is missing."; }
act_update() { git pull --ff-only && npm install && yes "Redeploy now?" && deploy; }
act_again()  { no "Run the first-time setup again from the start?" && { rm -f "$STATE"; guided; }; }

menu() {
  local c
  while true; do
    title "Mindscrap  $(getstate url)"
    cat <<'M'
   1) Status
   2) Redeploy
   3) Change the AI key
   4) Change the AI provider / models
   5) Change the Access login values
   6) Shortcut service token
   7) Back up the database
   8) Apply a database migration
   9) Reset the database (erases items)
  10) Switch the app icon
  11) Live Worker logs (Ctrl+C to stop)
  12) Update from GitHub
  13) Run the first-time setup again
   0) Quit
M
    read -r -p "Choose: " c || exit 0
    case "$c" in
      1) status ;;
      2) deploy ;;
      3) set_secret ;;
      4) act_provider ;;
      5) act_access ;;
      6) act_shortcut ;;
      7) act_backup ;;
      8) act_migrate ;;
      9) act_reset ;;
      10) act_icon ;;
      11) npx wrangler tail ;;
      12) act_update ;;
      13) act_again ;;
      0|q|Q) exit 0 ;;
      *) warn "Pick a number from the list." ;;
    esac
  done
}

case "${1:-}" in
  --menu) menu ;;
  *) if has setup_done; then menu; else guided; fi ;;
esac

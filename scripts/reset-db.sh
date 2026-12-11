#!/usr/bin/env bash
# Empties Mindscrap (items, topics, links, logs). Keeps your settings. IRREVERSIBLE - makes a backup first.
read -p "Type RESET to delete ALL saved items: " a; [ "$a" = RESET ] || { echo cancelled; exit 1; }
npx wrangler d1 export mindscrap --remote --output="backup-$(date +%Y%m%d-%H%M).sql"
npx wrangler d1 execute mindscrap --remote --command "DELETE FROM item_topics; DELETE FROM topics; DELETE FROM items; DELETE FROM logs; DELETE FROM settings WHERE k IN ('tidy_due','new_topics');"
echo "Done. Uploaded files stay in R2 (dashboard > R2 > mindscrap-files) - they are unreachable now; delete them there if you like."

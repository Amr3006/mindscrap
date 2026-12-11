#!/usr/bin/env bash
# Switch the Mindscrap web-app icon.   ./switch-icon.sh dark | light | toggle   [--deploy]
set -e; cd "$(dirname "$0")/.."
P=public; STATE=.icon-mode
[ -f $P/icon-dark-192.png ] && [ -f $P/icon-dark-512.png ] && [ -f $P/apple-touch-icon-dark.png ] || { echo "Dark icon files are missing in public/"; exit 1; }
for f in icon-192 icon-512 apple-touch-icon; do [ -f $P/$f-light.png ] || cp $P/$f.png $P/$f-light.png; done   # keep the originals once
cur=$(cat $STATE 2>/dev/null || echo light); want=${1:-toggle}
if [ "$want" = toggle ]; then [ "$cur" = dark ] && want=light || want=dark; fi
case $want in
  dark)  cp $P/icon-dark-192.png $P/icon-192.png; cp $P/icon-dark-512.png $P/icon-512.png; cp $P/apple-touch-icon-dark.png $P/apple-touch-icon.png; bg="#1d1916";;
  light) cp $P/icon-192-light.png $P/icon-192.png; cp $P/icon-512-light.png $P/icon-512.png; cp $P/apple-touch-icon-light.png $P/apple-touch-icon.png; bg="#f7f3ec";;
  *) echo "usage: ./switch-icon.sh dark|light|toggle [--deploy]"; exit 1;;
esac
python3 - "$P/manifest.webmanifest" "$bg" <<'PY'
import json,sys
p,bg=sys.argv[1:3];m=json.load(open(p));m['background_color']=bg;m['theme_color']=bg;json.dump(m,open(p,'w'),indent=1)
PY
echo "$want" > $STATE
echo "Icon set to: $want"
if [ "$2" = "--deploy" ] || [ "$1" = "--deploy" ]; then npm run deploy; else echo "Now run: npm run deploy"; fi
echo "On the iPhone: delete the Mindscrap icon from the Home Screen, open the site in Safari, Share > Add to Home Screen (iOS only reads the icon when it is added)."

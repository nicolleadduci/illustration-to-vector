#!/bin/bash
# Trace every <name>_paper/_ink/_accent.png set in a plates folder, one Illustrator call per illustration.
# usage: bash trace.sh platesDir outSvgDir [paperRGB e.g. 253,248,243]
set -e
DIR="$(cd "$1" && pwd)/"; OUT="$(mkdir -p "$2" && cd "$2" && pwd)/"; PAPER="${3:-253,248,243}"; HERE="$(cd "$(dirname "$0")" && pwd)"
ls /Applications | grep -qi "Adobe Illustrator" || { echo "Adobe Illustrator is not installed - tracing needs it."; exit 1; }
for f in "$DIR"*_paper.png; do
  key="$(basename "$f" _paper.png)"; js="$(mktemp -t trace).jsx"
  { echo "var DIR=\"$DIR\"; var KEY=\"$key\"; var OUT=\"$OUT\"; var PAPER=[$PAPER];"; cat "$HERE/trace-one.jsx"; } > "$js"
  osascript -e "set js to read (POSIX file \"$js\") as «class utf8»" -e 'with timeout of 1800 seconds' -e 'tell application id "com.adobe.illustrator" to do javascript js' -e 'end timeout'
done

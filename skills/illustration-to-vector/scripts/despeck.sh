#!/bin/bash
# usage: bash despeck.sh in.svg out.svg [maxFrac 0.05] [edgeFrac 0.16]
set -e; HERE="$(cd "$(dirname "$0")" && pwd)"; IN="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; OUTF="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"
js="$(mktemp -t despeck).jsx"; { echo "var SVG=\"$IN\"; var OUTSVG=\"$OUTF\"; var MAXFRAC=${3:-0.05}; var EDGEFRAC=${4:-0.16};"; cat "$HERE/despeck.jsx"; } > "$js"
osascript -e "set js to read (POSIX file \"$js\") as «class utf8»" -e 'with timeout of 900 seconds' -e 'tell application id "com.adobe.illustrator" to do javascript js' -e 'end timeout'

#!/bin/sh
# Makes the WAV clips from backend/make_lines.py small enough to ship. Usage: pack-lines.sh <raw> <lines>
set -eu
find "$1" -name '*.wav' | while read -r clip; do
  small="$2/$(basename "$(dirname "$clip")")/$(basename "$clip" .wav).m4a"
  [ -e "$small" ] && continue
  mkdir -p "$(dirname "$small")"
  if command -v ffmpeg >/dev/null; then ffmpeg -nostdin -loglevel error -i "$clip" -c:a aac -b:a 32k -movflags +faststart "$small"
  else afconvert -f m4af -d aac -b 32000 "$clip" "$small"; fi
done

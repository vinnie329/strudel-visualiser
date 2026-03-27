#!/usr/bin/env bash
#
# extract-stems.sh — Download a song from YouTube, separate stems with Demucs,
# and chop them into loop-ready MP3s for the stem library.
#
# Usage:
#   ./extract-stems.sh <youtube-url> <song-id> [loop-duration-seconds]
#
# Example:
#   ./extract-stems.sh "https://youtu.be/NUnXxh5U25Y" waves 10
#
# Prerequisites:
#   pip install yt-dlp demucs
#   apt install ffmpeg   (or brew install ffmpeg on macOS)

set -euo pipefail

URL="${1:?Usage: $0 <youtube-url> <song-id> [loop-seconds]}"
SONG_ID="${2:?Usage: $0 <youtube-url> <song-id> [loop-seconds]}"
LOOP_SEC="${3:-10}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TMP_DIR="$SCRIPT_DIR/tmp/demucs-$SONG_ID"
OUT_DIR="$SCRIPT_DIR/public/stems/$SONG_ID"

mkdir -p "$TMP_DIR" "$OUT_DIR"

echo "==> Downloading audio from YouTube..."
yt-dlp -x --audio-format wav --audio-quality 0 \
  -o "$TMP_DIR/source.%(ext)s" "$URL"

SOURCE="$TMP_DIR/source.wav"
if [ ! -f "$SOURCE" ]; then
  echo "ERROR: Download failed — $SOURCE not found"
  exit 1
fi

echo "==> Running Demucs stem separation (htdemucs model)..."
python3 -m demucs --two-stems=vocals -n htdemucs \
  --out "$TMP_DIR/separated" "$SOURCE"

# Demucs outputs: vocals.wav, no_vocals.wav (with --two-stems)
# For full 4-stem: drums.wav, bass.wav, other.wav, vocals.wav
# Re-run without --two-stems for full separation:
echo "==> Running full 4-stem separation..."
python3 -m demucs -n htdemucs \
  --out "$TMP_DIR/separated" "$SOURCE"

STEM_DIR="$TMP_DIR/separated/htdemucs/source"

echo "==> Chopping stems into ${LOOP_SEC}s loops..."

# Get total duration
DURATION=$(ffprobe -v error -show_entries format=duration \
  -of default=noprint_wrappers=1:nokey=1 "$SOURCE")
DURATION_INT=${DURATION%.*}

# Number of loops to extract (up to 4)
NUM_LOOPS=$(( DURATION_INT / LOOP_SEC ))
if [ "$NUM_LOOPS" -gt 4 ]; then
  NUM_LOOPS=4
fi

for STEM in drums bass other vocals; do
  STEM_FILE="$STEM_DIR/$STEM.wav"
  if [ ! -f "$STEM_FILE" ]; then
    echo "  WARN: $STEM.wav not found, skipping"
    continue
  fi

  for i in $(seq 1 "$NUM_LOOPS"); do
    START=$(( (i - 1) * LOOP_SEC ))
    OUT_FILE="$OUT_DIR/${STEM}${i}.mp3"
    echo "  $STEM loop $i: ${START}s-$((START + LOOP_SEC))s -> $OUT_FILE"
    ffmpeg -y -i "$STEM_FILE" -ss "$START" -t "$LOOP_SEC" \
      -codec:a libmp3lame -q:a 2 "$OUT_FILE" 2>/dev/null
  done
done

echo ""
echo "==> Done! Stems are in: $OUT_DIR"
ls -lh "$OUT_DIR"
echo ""
echo "You can now start the dev server with: npm run dev"

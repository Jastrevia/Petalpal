#!/usr/bin/env bash
# Cuts 霞鹜文楷 (LXGW WenKai, SIL OFL 1.1, https://github.com/lxgw/LxgwWenKai) down to the
# characters the Mailbox's team letters use, for the letters' Chinese text (ExpandedLetter.tsx).
# Run it again whenever mailLetters.ts changes; test/letterFont.test.mjs fails until you do.
#   Needs fonttools (uv tool install fonttools) and the full font, given as the first argument:
#   scripts/subset-letter-font.sh /path/to/LXGWWenKai-Regular.ttf
set -euo pipefail
cd "$(dirname "$0")/.."
full="${1:?path to LXGWWenKai-Regular.ttf}"
chars=assets/fonts/LetterKai-ZH.chars.txt
# Every character of the letters' source, plus printable ASCII, digits and common punctuation.
python3 - "$chars" <<'PY'
import sys, string
text = open('src/components/mailbox/mailLetters.ts', encoding='utf-8').read()
keep = sorted(set(ch for ch in text if ord(ch) > 127) | set(string.printable.strip()) | set('，。、；：？！「」『』（）《》—…·“”‘’ '))
open(sys.argv[1], 'w', encoding='utf-8').write(''.join(keep) + '\n')
PY
out=assets/fonts/LetterKai-ZH.ttf
pyftsubset "$full" --text-file="$chars" --output-file="$out" \
  --layout-features='*' --no-hinting --desubroutinize --name-IDs='0,13,14' --name-languages='*'
# The OFL keeps the Reserved Font Names (LXGW, 霞鹜, ...) for the original only, so the cut font gets a
# name of its own; copyright (0) and licence (13, 14) stay as they were.
python_with_fonttools="$(dirname "$(readlink -f "$(command -v pyftsubset)")")/python3"
"$python_with_fonttools" - "$out" <<'PY'
import sys
from fontTools.ttLib import TTFont
f = TTFont(sys.argv[1])
for nid, value in {1: 'PetalPal Letter Kai', 2: 'Regular', 3: 'PetalPalLetterKai-Regular', 4: 'PetalPal Letter Kai', 5: 'Version 1.0', 6: 'PetalPalLetterKai-Regular'}.items():
    f['name'].setName(value, nid, 3, 1, 0x409)
for nid in (1, 3, 4, 6, 16, 17):
    assert all(w not in str(r) for r in f['name'].names if r.nameID == nid for w in ('LXGW', '霞鹜', '霞鶩', '落霞孤')), nid
f.save(sys.argv[1])
PY
ls -l assets/fonts/LetterKai-ZH.ttf

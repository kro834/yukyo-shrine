"""Subset the official Noto JP sources for the game's current Japanese copy.
Requires fonttools[woff] 4.64.0 or later and brotli 1.2.0. Source TTFs live in
work/font-sources; see public/fonts/SOURCES.md for upstream URLs and licenses.
"""
from pathlib import Path
import hashlib
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
# Raise it with every rebuild, here, in app/globals.css and in app/layout.tsx, so that no browser goes on with the file it has kept.
VERSION = 'v67'
sys.path.insert(0, str(ROOT / 'work/font-tools'))
from fontTools.ttLib import TTFont
from fontTools.subset import Options, Subsetter
from fontTools.varLib.instancer import instantiateVariableFont

text = ''.join(p.read_text(encoding='utf-8-sig') for p in (ROOT / 'app').rglob('*') if p.suffix in ('.ts', '.tsx', '.css'))
# What a hand has written, notes and prologues, is only ever set in Mincho.
printed = re.sub(r"body:'[^']*'|prologue:\[[^\]]*\]", '', text)
# Signs that are painted or composed, so that no string of the copy need contain them.
SIGNS = ('極優良可還済契囚人授代殿縁淵幕楽霧隙宿面鐘水廻舟昇台塔橋蔵楼堂押登渡鳴閂形閃札止灯屈立背走使幽境之印日和倒傾働写割墨尽差換放滲炎絵膝裂西辻鈍力'
         '屋敷入子遠見座車小懸舞太鼓栄螺輪校倉床下無始庭家')
# All of ASCII and all everyday kana, whatever the copy uses today; of everything else only what it does use.
always = set(range(0x20, 0x7f)) | set(range(0x3041, 0x3094)) | set(range(0x30a1, 0x30f7)) | set(map(ord, '　、。々〇〈〉《》「」『』【】〜・ーヽヾ')) | set(map(ord, SIGNS))
wanted = lambda copy: {c for c in map(ord, copy) if c > 0x20 and c != 0x7f} | always
report = []
for source, family, output, weight, characters in [
    ('NotoSansJP', 'Yukyo UI', f'yukyo-ui-{VERSION}.woff2', (400, 700), wanted(printed)),
    ('NotoSerifJP', 'Yukyo Mincho', f'yukyo-mincho-{VERSION}.woff2', 600, wanted(text)),
]:
    path = ROOT / 'work/font-sources' / (source + '.ttf')
    font = TTFont(path)
    covered = set(font.getBestCmap()) & characters
    missing = ''.join(chr(c) for c in sorted(characters - covered) if chr(c).isprintable())
    if missing:
        print('warning:', source, 'has no', missing, file=sys.stderr)
    options = Options()
    # vert and its kin: headings, notes and the veil are set in columns. Ligatures and the forms of other languages are never asked for.
    options.layout_features = ['kern', 'tnum', 'vert', 'vrt2', 'vkrn', 'vpal']
    options.name_IDs = ['*']
    subset = Subsetter(options=options)
    subset.populate(unicodes=covered)
    subset.subset(font)
    instantiateVariableFont(font, {'wght': weight}, inplace=True)
    names = {1: family, 2: 'Regular', 3: family + f'-GameSubset-{VERSION}', 4: family, 6: family.replace(' ', '') + '-Regular', 16: family, 17: 'Regular', 25: family.replace(' ', '')}
    for record in font['name'].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    font.flavor = 'woff2'
    target = ROOT / 'public/fonts' / output
    font.save(target)
    # Re-open the actual distributable and verify every selected supported glyph.
    built = TTFont(target)
    assert covered <= set(built.getBestCmap()), 'subset lost a supported game character'
    report.append({'source': source, 'source_sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'file': output, 'bytes': target.stat().st_size, 'glyph_characters': len(covered)})
(ROOT / 'public/fonts/font-build.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps(report))

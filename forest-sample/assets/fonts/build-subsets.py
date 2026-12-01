#!/usr/bin/env python3
"""Build OFL-licensed Chinese UI subsets from installed Noto CJK collections.

Run from any cwd with Python 3 + fonttools + brotli:
    python forest-sample/assets/fonts/build-subsets.py
Only this directory is written. No network or original game asset mutation.
"""
from pathlib import Path
import hashlib
import json
from fontTools import subset
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
INPUTS = ['index.html', 'main.js', 'simulation.js', 'style.css', 'guardian-render.js', 'relic-render.js', 'weapon-data.js', 'equipment-store.js', 'gear-data.js', 'level-data.js', 'progress-store.js', 'ravine-render.js']
SOURCES = [
    ('serif', '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc', 'Noto Serif CJK SC'),
    ('sans', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 'Noto Sans CJK SC'),
]
text = '\n'.join((ROOT / name).read_text(encoding='utf-8') for name in INPUTS)
text += '\n' + (HERE / 'extra-copy.txt').read_text(encoding='utf-8')
# ASCII covers clocks, numeric gains and percentages. Keep actual Chinese and
# punctuation in every UI source; JS/CSS syntax is not treated as UI copy.
chars = {chr(n) for n in range(0x20, 0x7f)}
chars.update(c for c in text if '\u3400' <= c <= '\u9fff' or '\u3000' <= c <= '\u303f' or '\uff00' <= c <= '\uffef')
chars.update('·…—–“”‘’「」『』〈〉《》、，。；：！？（）【】〔〕％＋－×÷°•›')
(HERE / 'characters.txt').write_text(''.join(sorted(chars)) + '\n', encoding='utf-8')

rows = []
for kind, location, expected_family in SOURCES:
    source = Path(location)
    font = TTFont(source, fontNumber=2, recalcTimestamp=False)
    names = font['name']
    family = names.getDebugName(1)
    assert family == expected_family, family
    copyright_notice = names.getDebugName(0)
    license_notice = names.getDebugName(13)
    assert 'SIL Open Font License' in license_notice
    cmap = font.getBestCmap()
    missing = sorted(c for c in chars if ord(c) not in cmap)
    required_chinese = {c for c in chars if '\u3400' <= c <= '\u9fff'}
    missing_chinese = sorted(c for c in required_chinese if ord(c) not in cmap)
    assert not missing_chinese, missing_chinese
    original_version = names.getDebugName(5)
    options = subset.Options()
    options.flavor = 'woff2'
    options.hinting = False
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.notdef_glyph = True
    options.notdef_outline = True
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=[ord(c) for c in chars if ord(c) in cmap])
    worker.subset(font)
    # Explicitly name this modified subset separately from the upstream family.
    derived_family = 'Forest UI ' + kind.title()
    replacements = {
        1: derived_family, 2: 'Regular',
        3: derived_family.replace(' ', '') + '-Regular-UI-Subset',
        4: derived_family + ' Regular',
        6: derived_family.replace(' ', '') + '-Regular',
        16: derived_family, 17: 'Regular',
    }
    for entry in font['name'].names:
        if entry.nameID in replacements:
            entry.string = replacements[entry.nameID].encode(entry.getEncoding())
    font.flavor = 'woff2'
    output = HERE / ('ui-' + kind + '.woff2')
    font.save(output)
    produced = TTFont(output)
    produced_cmap = produced.getBestCmap()
    assert all(ord(c) in produced_cmap for c in required_chinese)
    rows.append({
        'file': output.name, 'bytes': output.stat().st_size,
        'SHA256': hashlib.sha256(output.read_bytes()).hexdigest(),
        'derivedFamily': derived_family, 'upstreamFamily': family,
        'upstreamCollectionIndex': 2, 'upstreamVersion': original_version,
        'upstreamCopyright': copyright_notice, 'upstreamLicenseNameRecord13': license_notice,
        'upstreamLicenseURL': names.getDebugName(14),
        'sourcePath': str(source), 'sourceSHA256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'glyphs': len(produced.getGlyphOrder()),
        'chineseCharacters': len(required_chinese), 'missingChinese': missing_chinese,
        'missingRequestedNonChinese': missing,
    })

report = {
    'upstream': 'https://github.com/notofonts/noto-cjk',
    'license': 'SIL Open Font License 1.1',
    'licenseEvidence': 'Upstream font name records 0, 13, 14; /usr/share/doc/fonts-noto-cjk/copyright SIL-1.1 stanza.',
    'modified': 'Subset to current UI glyphs, remove hinting, convert to WOFF2, rename derived family; retain original copyright/license records.',
    'inputs': INPUTS + ['assets/fonts/extra-copy.txt'],
    'requestedCharacters': len(chars),
    'totalFontBytes': sum(r['bytes'] for r in rows), 'fonts': rows,
}
(HERE / 'SOURCES.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'totalBytes': report['totalFontBytes'], 'fonts': [{k: r[k] for k in ['file', 'bytes', 'upstreamFamily', 'derivedFamily', 'chineseCharacters', 'missingChinese']} for r in rows]}, ensure_ascii=False))

"""Rebuild the OFL preview fonts from pinned Google Fonts source files."""

import hashlib
import io
import json
import os
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
SOURCES = json.loads((ROOT / 'tools/font-sources.json').read_text())
CHARACTERS = ('U+0020-024F,U+0300-036F,U+2000-206F,U+2070-209F,U+20A0-20CF,'
              'U+2100-214F,U+2190-21FF,U+2212,U+25A0-25FF,U+FFFD')


def retrieve(directory, filename):
    relative = f'ofl/{directory}/{filename}'
    url = f'https://raw.githubusercontent.com/google/fonts/{SOURCES["revision"]}/{quote(relative)}'
    cached = Path(os.environ.get('COLD_OPEN_FONT_CACHE', '/opt/fonts-cache')) / relative
    if cached.is_file():
        return cached.read_bytes(), url
    with urlopen(url, timeout=25) as response:
        return response.read(), url


def record(path, data, source):
    path.write_bytes(data)
    return {'file': str(path.relative_to(ROOT)), 'source': source,
            'sha256': hashlib.sha256(data).hexdigest(), 'license': 'OFL-1.1'}


manifest = []
for family in SOURCES['families']:
    directory = ROOT / 'fonts' / family['id']
    directory.mkdir(parents=True, exist_ok=True)
    raw, source_url = retrieve(family['directory'], family['regular'])
    license_text, license_url = retrieve(family['directory'], 'OFL.txt')
    license_text = b'\n'.join(line.rstrip() for line in license_text.splitlines()) + b'\n'
    manifest.append(record(directory / 'OFL.txt', license_text, license_url))
    if family['subset']:
        font = TTFont(io.BytesIO(raw), recalcTimestamp=False)
        if 'fvar' in font:
            axes = {axis.axisTag: axis.defaultValue for axis in font['fvar'].axes}
            weight = family.get('weight', 400)
            weight_changed = 'wght' in axes and axes['wght'] != weight
            if 'wght' in axes:
                axes['wght'] = weight
            font = instantiateVariableFont(font, axes, inplace=True, updateFontNames=weight_changed)
        if name := family.get('rename'):
            table = font['name']
            replaced = {1, 2, 3, 4, 6, 16, 17, 18, 21, 22, 25}
            table.names = [record for record in table.names if record.nameID not in replaced]
            postscript = name.replace(' ', '') + '-Regular'
            for name_id, value in {1: name, 2: 'Regular', 3: postscript, 4: name, 6: postscript}.items():
                table.setName(value, name_id, 3, 1, 0x409)
        static = io.BytesIO()
        font.save(static)
        raw = static.getvalue()
        options = subset.Options()
        options.recalc_timestamp = False
        sub = subset.Subsetter(options=options)
        sub.populate(unicodes=subset.parse_unicodes(CHARACTERS))
        sub.subset(font)
        font.flavor = 'woff2'
        output = io.BytesIO()
        font.save(output)
        manifest.append(record(directory / 'regular.woff2', output.getvalue(), source_url))
    manifest.append(record(directory / 'regular.ttf', raw, source_url))

(ROOT / 'fonts/MANIFEST.json').write_text(json.dumps(manifest, indent=2) + '\n')

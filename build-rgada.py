"""Rebuild the public RGADA geographic lookup from the pinned index. Requires PyMuPDF."""
import json
from pathlib import Path
import sys
import revizii as rg


def build(pdf):
    records = rg.extract(rg.read_source(pdf))
    assert len({r.number for r in records}) == len(records) == 6195
    # Public location and reference fields. Never include the proprietor column.
    districts = sorted({r.district for r in records})
    stans = sorted({r.stan for r in records})
    cases = {}
    entries = []
    for r in records:
        ref = f'{r.inventory}/{r.case}'
        cases[ref] = [r.guide(), rg.CARDS.get((r.inventory, r.case)), rg.OTHER_DISTRICT.get((r.inventory, r.case))]
        place = '' if r.place.startswith('см. кн.') else r.place
        entries.append([r.number, r.page, place, districts.index(r.district), stans.index(r.stan),
                        r.census.split()[0], ref, r.leaves])
    assert len(districts) == 12 and len(cases) == 70
    data = dict(comparison=rg.CARDS[(2, 609)], pdf=rg.INDEX, sha256=rg.DIGEST, fund=rg.FUND, districts=districts, stans=stans,
                cases=cases, entries=entries)
    return (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode()


if __name__ == '__main__':
    dest = Path(__file__).parent / 'archive-clues/references/rgada.json'
    blob = build(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    if '--write' in sys.argv[2:]:
        dest.write_bytes(blob)
    else:
        assert dest.read_bytes() == blob, 'Проверьте версию указателя и сборки.'
    print('OK', len(blob), 'bytes, 6195 entries')

"""python -B -X utf8 test-kostroma.py Kostromskaya_gubernia.xls"""
import contextlib
import io
from pathlib import Path
import sys
import tempfile

import kostroma as k

src = sys.argv[1]
rows = list(k.records(Path(src)))
assert len(rows) == 3573 and len({row[4] for _, row in rows}) == 25
assert sum(row[4] == '56-25' for _, row in rows) == 280
hits, uncertain = k.search(rows, ' БУШНЕВО ', 1858)
assert len(hits) == 2 and not uncertain
assert 'Богородицкая' in hits[0] and 'строка 2455' in hits[0]
assert 'Софийская' in hits[1] and 'строка 2915' in hits[1]
assert k.search(rows, 'Бушнево', 1858, 25, '48') == (hits[:1], [])
assert k.search(rows, 'Бушнево', 1858, 25, '8') == ([], [])
assert 'Агутино' in k.search(rows, opis=25, case='8')[0][0]
assert len(k.search(rows, opis=25, case='130')[0]) == 2
assert 'Примечание архива' in k.search(rows, opis=25, case='142')[0][0]
for year in (1854, 1862, 1887, 1890):
    assert k.search(rows, 'Куниково', year, 1, '58')[0]
assert k.search(rows, 'Куниково', 1870, 1, '58') == ([], [])
assert k.search(rows, opis=1, case='126А')[0]
assert k.search(rows, opis=4, case='109')[0] == k.search(rows, opis=4, case='110')[0] != []
assert len(k.search(rows)[1]) == 12
for line, fragment in [(229, '10.01.94'), (338, '1896-1893'), (2636, '1979-1894'),
                       (2687, 'год не указан'), (2823, '1986-1892')]:
    hits, unknown = k.search([row for row in rows if row[0] == line], year=1858)
    assert not hits and len(unknown) == 1 and fragment in unknown[0]
assert k.norm('Ёлка') == k.norm('елка')
with tempfile.TemporaryDirectory() as folder:
    out = Path(folder) / 'list.md'
    args = [src, '--place', 'Бушнево', '--year', '1858', '--md', str(out)]
    with contextlib.redirect_stdout(io.StringIO()) as buf:
        assert k.main([src, '--place', 'Бушнево', '--year', '1076', '--md', str(out)]) == 1
        assert not out.exists() and not buf.getvalue()
    assert k.main(args) == 0
    data = out.read_text('utf-8')
    assert 'Богородицкая' in data and 'Софийская' in data and k.SOURCE in data
    for bad in (args, [str(out), '--place', 'Бушнево'], [src, '--case', '8']):
        with contextlib.redirect_stderr(io.StringIO()):
            try:
                k.main(bad)
            except SystemExit as exc:
                assert exc.code == 2
            else:
                raise AssertionError('Ожидался отказ')
        assert out.read_text('utf-8') == data
print('OK · 3573 строки · 25 описей · две церкви · 12 неоднозначных дат · Markdown')

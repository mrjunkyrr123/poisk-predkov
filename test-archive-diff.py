"""Run with python -B -X utf8 test-archive-diff.py. All personal names are fictional."""
from collections import Counter
from pathlib import Path
import subprocess
import sys
import tempfile
from archive_diff import compare, parse, UNKNOWN


def export(*rows):
    totals = Counter('Без явной роли' if r[0] == UNKNOWN else r[0] for r in rows)
    refs = {r[2].split(' · ')[0] for r in rows}
    return '\n\n'.join(['# Разбор архивной выдачи',
        f'Фрагментов · {len(rows)}   /   Ориентиров · {len(refs)}',
        ' · '.join(f'{key} — {n}' for key, n in totals.items()), 'Учебный пример.',
        *(f'## {role}\n\n    {name}\n    {ref}\n\n{link}' for role, name, ref, link in rows),
        '## Задание для ИИ', 'SECRET']) + '\n'


base = 'Учебный архив, ф. 1, оп. 2, д. 3, '
ref = base + 'л. 4 об. — 5'
a = ('Отец', 'Иван Примеров', ref+' · М1', '')
b = ('Отец', a[1], ref+' · Ж1', '')
c = ('Крёстный отец', *a[1:])
d = (UNKNOWN, a[1], base+'л. 4', '')
e = (UNKNOWN, a[1], base+'л. 4 об.', '')
pair = export(a,b)
assert len(parse(pair)) == 2
assert 'В обеих — 2' in compare(pair, export(b,a))
assert 'Ориентиров — 1' in compare(pair,pair)
assert 'Ориентиров — 2' in compare(export(d),export(e))
assert 'В обеих — 2' in compare(pair,pair.replace('ф. 1, оп. 2, д. 3','фонд №1, опись №2, дело №3'))
out = compare(pair,export(c,d,b))
assert 'Только во второй — 2 · Только в первой — 1 · В обеих — 1' in out
assert out.count('Разные роли') == 2 and 'SECRET' not in out
assert out.index('Найдите роль') < out.index('· Ж1')
assert 'В обеих — 0' in compare(pair,pair.replace('Иван ', 'Иоанн '))
assert 'В обеих — 0' in compare(pair,pair.replace('д. 3','д. 4'))
link = '[Скан в Яндексе](https://yandex.ru/archive/catalog/00000000-0000-0000-0000-000000000000/6)'
scan = export(('Священник','Илья',base+'скан 6',link))
assert 'расходятся' in compare(scan,scan.replace('00000000-', '11111111-'))
assert 'yandex.ru' not in compare(scan,scan.replace('00000000-', '11111111-'))
assert 'Ссылка только' in compare(scan,scan.replace(link,''))
assert 'Ориентиров — 2' in compare(scan,scan.replace('скан 6','стр. 6'))
for bad in (scan.replace('/6)', '/7)'), scan.replace('yandex.ru','bad.invalid'),
            scan.replace('скан 6','л. 6'), pair.replace(' · М1',' · Ж1'), pair.replace('## Отец','## Мать'),
            pair.replace('## Задание для ИИ',''), pair.replace('Фрагментов · 2','Фрагментов · 1'),
            export((*a[:3], '[Открыть](file:///tmp/bad)')), pair.replace('Иван','\u202eИван')):
    try:
        compare(bad,pair)
    except ValueError:
        continue
    raise AssertionError('Malformed export accepted')
with tempfile.TemporaryDirectory() as tmp:
    path = Path(tmp)
    tool = Path(__file__).with_name('archive_diff.py').resolve()
    for dest, text in [('first.md',pair), ('second.md',export(c,d,b))]:
        (path/dest).write_text(text, encoding='utf-8-sig')
    def run():
        return subprocess.run([sys.executable,'-B',tool,'first.md','second.md','-o','report.md'],
                              cwd=tmp, capture_output=True, timeout=10)
    assert run().returncode == 0
    assert (path/'report.md').read_text('utf8') == out
    assert run().returncode != 0 and (path/'report.md').read_text('utf8') == out
print('PASS comparison, roles, citations, record numbers, links, input checks and output protection')

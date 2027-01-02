"""Run with the two forum attachments, in either order."""
from pathlib import Path
import sys
import tempfile
from bor import read_book,compare,report,key

assert key('ШЕРГИН') == 'шергин' and key('Ёлкин') == key('елкин')
with tempfile.TemporaryDirectory() as folder:
    wrong=Path(folder)/'wrong.xls'
    wrong.write_bytes(b'wrong')
    try:
        read_book(wrong)
    except ValueError:
        pass
    else:
        raise AssertionError('Unknown file accepted')
    assert report([], 'Шергин') == ''
if len(sys.argv)!=3:
    raise SystemExit('Для проверки указателей укажите два файла XLS из инструкции.')
books=[read_book(Path(name)) for name in sys.argv[1:]]
new,old=sorted(books)
assert new[0].startswith('Новый') and old[0].startswith('Старый')
assert len(new[2])==1174 and len(old[2])==291
assert compare(old[2],'Шергин') == ([],[])
people,pairs=compare(new[2],'шергин')
assert len(people)==19 and len(pairs)==10
assert all(p['surname']=='Шергин' for p in people)
assert [(a['row'],b['row'],a['age']) for a,b in pairs if a['family']==60 and b['family']==62]==[(181,545,52),(182,547,17),(183,550,1)]
assert {(a['row'],b['row']) for a,b in pairs if a['age']==5}=={(186,560),(186,568),(188,560),(188,568)}
assert not compare(new[2],'Шерг')[0]
assert compare(new[2],'Шергина')[0]
assert compare(old[2],'Бушков')[0]
assert all(a['age'] is not None and b['age']==a['age'] for a,b in pairs)
assert 'pp3745323' in report(books,'Шергин') and 'pp3076030' not in report(books,'Шергин')
print('PASS 4 sheets, 19 exact hits, 10 age pairs, both ambiguous children retained')

"""Offline checks for the same public example in the terminal, MCP and Markdown."""
import csv
from datetime import date, timedelta
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parent
SCRIPTS = ROOT / 'archive-clues' / 'scripts'
REF = SCRIPTS.parent / 'references'
URL = 'https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#'
DAY = '1916-02-19'


def execute(script, *args, lines=''):
    p = subprocess.run([sys.executable, '-I', '-S', '-B', '-X', 'utf8', str(SCRIPTS / script), *args],
                       input=lines, encoding='utf-8', capture_output=True, timeout=15, check=True)
    return p.stdout


class Clues(unittest.TestCase):
    def test_same_day_disambiguation(self):
        mod = runpy.run_path(str(SCRIPTS / 'find.py'))
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        rows = list(mod['rows']('sergi.tsv'))
        groups = {}
        for row in rows:
            groups.setdefault((row['child'], row['birth']), []).append(row)
        collisions = [g for g in groups.values() if len(g) > 1]
        self.assertEqual((len(rows), len(collisions), sum(map(len, collisions))), (354, 34, 70))
        for group in collisions:
            hint = mod['next_clue']([(row, []) for row in group])
            self.assertTrue(hint)
            for row in group:
                self.assertIn(row['number'], hint)
        args = dict(child='Анна', father='Иван', day='1916-06-09', event='birth', style='old')
        report = lookup('sergi_baptisms', args.copy())
        self.assertEqual(report['total'], 2)
        for part in ('имя матери', 'Ж91 — Евдокия', 'Ж92 — Параскева'):
            self.assertIn(part, report['next_check'])
        for mother in ['Евдокия', 'Параскева']:
            result = lookup('sergi_baptisms', dict(args, mother=mother))
            self.assertEqual(result['total'], 1)
            self.assertNotIn('next_check', result)
        sample = [dict(row) for row in rows if row['number'] in ('Ж91', 'Ж92')]
        sample[0]['mother'] = ''
        self.assertNotIn('имя матери', mod['next_clue']([(row, []) for row in sample]))
        sample[0]['father'] = 'Григорий'
        self.assertIn('имя отца', mod['next_clue']([(row, []) for row in sample]))
        sample[0]['number'] = 'М31'
        self.assertNotIn('имя отца', mod['next_clue']([(row, []) for row in sample]))


class Search(unittest.TestCase):
    def test_surname_suggestions(self):
        mod = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        def lookup(surname, **args):
            return mod['lookup']('sergi_baptisms', dict(surname=surname, **args))
        by_name, dropped = {}, {}
        with (REF / 'sergi.tsv').open(encoding='utf8') as f:
            for row in csv.DictReader(f, delimiter='\t'):
                name = row['father_surname']
                if name:
                    by_name.setdefault(name, []).append((row['number'], row['url']))
        for name, entries in by_name.items():
            strict = lookup(name)
            self.assertEqual(strict['total'], len(entries))
            self.assertNotIn('surname_suggestions', strict)
            if len(name) > 5:
                for i in range(1, len(name)):
                    dropped.setdefault(name[:i]+name[i+1:], set()).add(name)
        self.assertEqual((len(by_name), len(dropped)), (57, 328))
        self.assertEqual({q:v for q,v in dropped.items() if len(v)>1}, {'Порнов':{'Порунов','Портнов'}})
        for q, expected in dropped.items():
            with self.subTest(q=q):
                r = lookup(q)
                self.assertEqual((r['total'], r['items']), (0, []))
                self.assertEqual([s['surname'] for s in r['surname_suggestions']], sorted(expected))
                for s in r['surname_suggestions']:
                    self.assertEqual([(i['number'],i['scan']) for i in s['candidates']], by_name[s['surname']])
                    for item in s['candidates']:
                        self.assertEqual(item['father_surname'], s['surname'])
                        self.assertIn('#zapis-', item['card'])
        def ids(q, **args):
            result = lookup(q, **args)
            return [item['number'] for s in result.get('surname_suggestions', []) for item in s['candidates']]
        for q in ('Быков','Быкова','БЫКОВЪ','Быччков'):
            self.assertEqual(ids(q, father='Дмитрий'), ['М85','Ж119'])
        self.assertEqual(ids('Быков', day='1916-08-09', event='birth', style='new'), ['Ж119'])
        self.assertEqual(ids('Быков', day='1916-07-03', event='birth', style='old'), [])
        self.assertEqual(ids('Быков', scan='1344086'), ['М85'])
        self.assertEqual(ids('Быков', number='Ж119', child='Мария', mother='Агриппина'), ['Ж119'])
        self.assertEqual(ids('Порнов', father='Гавриил'), ['М133'])
        for q in ('Бычков', 'Бычковъ', 'Быковский', 'Быков!', 'Ычков', 'Быко', 'Бычкев'):
            self.assertEqual(ids(q, father='Дмитрий'), [])
        self.assertEqual(ids('Быков', offset=12), [])
        self.assertEqual(ids('Быков', mother='Зоя'), [])
        self.assertEqual(lookup('Бычковъ', father='Дмитрий')['total'], 2)

    def test_surname_suggestion_reports(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / 'check.md'
            execute('find.py', 'sergi', '--surname', 'Быков', '--father', 'Дмитрий', '--save', str(out))
            md = out.read_text('utf8')
            for expected in ('запрос «Быков»', 'Проверить «Бычков»', '#zapis-m85', '#zapis-zh119',
                             '1344086/', '1343951/', 'Агриппина', 'Елисавета', 'не связывайте'):
                self.assertIn(expected, md)
            self.assertNotIn('Совпадений', md)
            self.assertNotIn('#zapis-m46', md)
            src = Path(folder) / 'cases.csv'
            src.write_text('Ресурс,Ребёнок,Отец,Мать,Дата,Событие,Стиль,Номер,Фамилия отца\n'
                           ',,,,,,,,Порнов\n,,Дмитрий,,,,,,Быков\n', encoding='utf8')
            batch = execute('find.py', 'list', str(src))
            self.assertIn('Запрос 1 · Похожие', batch)
            self.assertIn('Запрос 2 · Похожие', batch)
            for name in ('Портнов', 'Порунов', 'Бычков'):
                self.assertEqual(batch.count('Проверить «'+name+'»'), 1)
            self.assertNotIn('| Запрос |', batch)
            self.assertEqual(execute('find.py', 'sergi', '--surname', 'Быков', '--mother', 'Зоя'), '')

    def test_scan_and_register(self):
        mod = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        def lookup(**args):
            return mod['lookup']('sergi_baptisms', args)
        def keys(**args):
            return [x['number'] for x in lookup(**args)['items']]
        # Check each grouping against the source table independently of the search code.
        with (REF / 'sergi.tsv').open(encoding='utf8') as f:
            rows = list(csv.DictReader(f, delimiter='\t'))
        by_scan, by_number = {}, {}
        for row in rows:
            n, url = row['number'], row['url']
            by_scan.setdefault(url, []).append(n)
            by_number.setdefault(n[1:], []).append(n)
            self.assertEqual(keys(scan=url, number=n.lower()[0]+' № '+n[1:]), [n])
        self.assertEqual((len(rows),len(by_scan),len(by_number)), (354,76,182))
        self.assertEqual(sum(len(ns)==2 for ns in by_number.values()),172)
        shared = []
        for url, ns in by_scan.items():
            self.assertEqual(keys(scan=url), ns)
            self.assertEqual(keys(scan=url.rstrip('/')), ns)
            self.assertEqual(keys(scan=url.split('/')[-2]), ns)
            for k in {n[1:] for n in ns}:
                found = [n for n in ns if n[1:]==k]
                self.assertEqual(keys(scan=url,number='№ '+k),found)
                if len(found)>1:
                    shared.append(int(k))
        self.assertEqual(sorted(shared),[1,2,4])
        for number,ns in by_number.items():
            self.assertEqual(keys(number='№\u202f'+number), ns)
        q = dict(scan='1343983',number='№ 1',day='1916-01-01',style='old')
        self.assertEqual(keys(**q), ['Ж1','М1'])
        self.assertEqual(keys(**q,event='birth'), ['М1'])
        self.assertEqual(keys(**q,event='baptism'), ['Ж1'])
        self.assertEqual(keys(scan='1343983',number='№ M 1'), ['М1'])
        self.assertEqual(keys(scan='1343983',number='№ Ж1'), ['Ж1'])
        self.assertEqual(keys(scan='1343983',number='М16'), [])
        self.assertEqual(keys(scan='1343983',number='1',father='Василий',mother='Мария'), [])
        self.assertIn('мужском и женском', lookup(**q)['scope'])
        for scan in ('file:///1343983','1343983/', 'https://example.com/show/images/1343983/',
                     '1343983?token=x','../1343983','https://metriki.gaso-ural.ru/show/images/1343983/#part',
                     '1343983\n1344079','http://metriki.gaso-ural.ru/show/images/1343983/',1343983):
            with self.assertRaises(ValueError):
                lookup(scan=scan)
        for n in ('№ 0','№ № 1','МЖ1','1 Ж','1–2','M -1','№ Ж № 1','М1.0','1\n6','№1 лист 3'):
            with self.assertRaises(ValueError):
                lookup(number=n)
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/'two rows.md'
            args=('sergi','--scan','1343983','--number','№ 1')
            self.assertEqual(execute('find.py',*args,'--child','Алексей','--save',str(out)),'')
            self.assertFalse(out.exists())
            execute('find.py',*args,'--save',str(out))
            text=out.read_text('utf8')
            self.assertEqual(text.count('## '),2)
            self.assertIn('Ж1 · Мария',text)
            self.assertIn('М1 · Павел',text)
            tbl=Path(td)/'scan.csv'
            head='Ресурс;Ребёнок;Отец;Мать;Дата;Событие;Стиль;Номер;'
            for extra in ('','Фамилия отца;'):
                val=';' if extra else ''
                tbl.write_text(head+extra+'Скан\n;;;;;;;№ 1;'+val+'1343983\n;;;;;;;М1;'+val+'1343983\n',encoding='utf8')
                report=execute('find.py','list',str(tbl))
                self.assertEqual(report.count('#### ['),2)
                self.assertEqual(report.count('### [Л.'),1)
                self.assertIn('| 1 | 2 |',report)
                self.assertIn('| 2 | 1 |',report)

    def test_terminal(self):
        query = ('sergi', '--child', 'Алексей', '--date', DAY, '--event', 'birth', '--style', 'new')
        both = execute('find.py', *query)
        self.assertEqual(both.count('## М'), 2)
        self.assertIn(URL + 'zapis-m15', both)
        self.assertIn(URL + 'zapis-m16', both)
        one = execute('find.py', *query, '--father', 'Николай', '--mother', 'Анна')
        self.assertNotIn('zapis-m15', one)
        self.assertIn('zapis-m16', one)
        self.assertIn('https://metriki.gaso-ural.ru/show/images/1344079/', one)
        self.assertEqual(execute('find.py', *query, '--mother', 'Несовпадение'), '')

    def test_chat(self):
        def call(name, **args):
            return 'tools/call', {'name': name, 'arguments': args}

        q = dict(child='Алексей', day=DAY, style='new', event='birth')
        requests = [
            ('initialize', {'protocolVersion': '2025-11-25', 'capabilities': {},
                            'clientInfo': {'name': 'offline-check', 'version': '1'}}),
            ('tools/list', {}),
            call('sergi_baptisms', **q),
            call('sergi_baptisms', **q, father='Николай', mother='Анна'),
            call('sergi_baptisms', child='Николай', father='Пётр', mother='Мария', surname='Богаткин'),
            call('archive_sources', region='Тверская область'),
            call('archive_places', query='Дальняя Липовица', year=1760),
            call('photo_marks', mark='Орлов', second='Боруцкий'),
        ]
        lines = [json.dumps(dict(jsonrpc='2.0', id=i, method=method, params=params))
                 for i, (method, params) in enumerate(requests)]
        lines.insert(1, '{"jsonrpc":"2.0","method":"notifications/initialized"}')
        out = execute('archives_mcp.py', lines='\n'.join(lines) + '\n')
        replies = [json.loads(line) for line in out.splitlines()]
        self.assertEqual([r['id'] for r in replies], list(range(len(requests))))
        results = [r['result'] for r in replies]
        self.assertEqual({t['name'] for t in results[1]['tools']}, {'sergi_baptisms', 'archive_sources', 'archive_places', 'cheboksary_memory', 'archive_books', 'photo_marks', 'archive_revisions'})
        for result in results[2:]:
            self.assertEqual(json.loads(result['content'][0]['text']), result['structuredContent'])
        both, one, surname, region, sources, photos = [r['structuredContent']['items'] for r in results[2:]]
        self.assertEqual([row['number'] for row in both], ['М15', 'М16'])
        self.assertEqual(one, [both[1]])
        self.assertEqual([(r['number'], r['father_surname']) for r in surname], [('М160', 'Богаткин')])
        self.assertEqual([x['id'] for x in photos], [21994])
        self.assertTrue(region)
        self.assertEqual([x['url'].split('/')[-1] for x in sources], ['419379599', '419381048'])
        self.assertTrue(all(x['guide'] == URL + 'tambov' for x in sources))

    def test_photo_marks(self):
        mod = runpy.run_path(str(SCRIPTS / 'photos.py'))
        search = mod['search']
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']

        def ids(expected, **query):
            rows = search(**query)
            self.assertEqual({r['id'] for r in rows}, set(expected))
            self.assertEqual(len(expected), len(rows))
            part = lookup('photo_marks', query)
            self.assertEqual(part['total'], len(expected))
            all_rows = list(part['items'])
            while 'next_offset' in part:
                self.assertEqual(len(all_rows), part['next_offset'])
                part = lookup('photo_marks', dict(query, offset=len(all_rows)))
                self.assertTrue(part['items'])
                all_rows.extend(part['items'])
            self.assertEqual(rows, all_rows)
            for row in rows:
                self.assertEqual(row['url'], 'https://www.hisdoc.ru/photos/%s/' % row['id'])
                self.assertEqual(sum(m['matched'] for m in row['marks']), int('mark' in query)+int('second' in query))
            return rows

        data = json.loads((REF / 'photos.json').read_text('utf8'))
        self.assertEqual((len(data), len({r[0] for r in data})), (54,54))
        self.assertEqual(len({city for r in data for city in r[1].split(' или ')}), 15)
        self.assertTrue(all(any(mark[3]=='Ателье' for mark in r[4]) for r in data))
        # Reference numbers checked independently of the bundled rows.
        for mark, expected in {
            'Орловъ': [21994,23188], 'фотограф Д. І. Орловъ': [23188], 'от М. Орлова': [21994],
            'Капустинъ': [21994], 'Феде Капустину': [21994], 'Ф. Капустин': [21994],
            'от Капустина': [], 'фотограф Капустин': [], 'М. Капустин': [],
            'Боруцкаго': [21994], 'С. Кринскаго': [24626], 'Тачалова': [21894],
            'Фишер': [24769,19334,22038,22814], 'Дьяговченко': [24769,22485,22038,23633,22814],
            'фотография И. Дьяговченко': [22485,23633], 'Рембрандта': [22490,20181,21360,19427,19513,23258],
            'Шерер, Набгольц и Ко': [20307], 'К.К.Булла': [24544], 'Левицкий': [23349],
            'Вейденбаум': [21016], 'Г.Ф. Локке': [25110], 'Лазовскаго': [22389], 'Марковъ': [22352],
            'М. Дмитриева': [24679], 'G. Mahn': [25170], 'М. Овчинников': [19043],
            'Лит. И. Покорнаго': [23188,21994,22389,22181,18713,20181,23468,20544,24408,25201,24539,16111,24862,24994,22406,21360,21583],
            'Скамони': [24544,23349,24992,24424,23850,20419,23455,23061,24505,22178,19334,
                        21326,19898,26306,22038,15647,19668,21845,23633,22814,19965,19600],
            'Литография Скамони': [], 'Боруц': [], 'от Д. И. Орлова': [], 'фотограф Покорный': []
        }.items():
            ids(expected, mark=mark)
        for a,b,expected in [
            ('Феде Капустину','от М. Орлова',[21994]), ('Капустину','Д. И. Орлов',[]),
            ('И. Боруцкий','от М. Орлова',[21994]), ('Орлов','Литография И. Покорного',[21994,23188]),
            ('быв. И. Дьяговченко','К. А. Фишер',[24769,22038,22814]), ('К. Эргот','Дьяговченко',[22485]),
            ('Скамони','Левицкий',[23349]), ('Дьяговченко','фотограф Фишер',[24769,22038,22814]),
            ('Д. И. Орлов', 'Боруцкий',[]), ('Шерер','Набгольц',[]), ('Дьяговченко','И. Дьяговченко',[]),
            ('фотограф Дьяговченко','К. А. Фишер',[]), ('Тачалов','Кринский',[])]:
            ids(expected,mark=a,second=b)
            ids(expected,mark=b,second=a)
        ids([23188],mark='Орлов',second='Покорного',street='дом Губченко')
        ids([21994],mark='Орлов',second='Покорного',street='Миллионной')
        ids([24626,21894,23188],street='Трехсвятская')
        ids([22352],street='Крещатик, 6')
        ids([],street='Крещатик, 2')
        # A printer's address is not a studio location. One mount lists two branches.
        ids([20181,23468,25201,24994,22406,21583],mark='Покорный',street='Москва')
        cities = {c for row in data for c in row[1].split(' или ')}
        for city in sorted(cities):
            ids([r[0] for r in data if city in r[1].split(' или ')], street=city)
        ids([21994,22181,18713],street='г. Шуя, Миллионная')
        ids([21994],mark='Орловъ',second='Покорного',street='Миллионная ул., Шуя')
        ids([23188],street='Тверь, дом Губченко')
        ids([22352],street='Киев, Крещатик, 6')
        ids([24544],street='Санкт-Петербург, Невский, 48')
        ids([19427,19513],street='Москва, тел. 39-39')
        ids([],street='Тверь, тел. 39-39')
        ids([],mark='Боруцкий',street='Москва')
        ids([],street='Москва, Воскресенская')
        ids([],street='Казань, Сретенка')
        ids([],street='Казань, Москва')
        ids([],street='Одесса, Троицкая 27')
        rows = ids([20181],street='Казань, Воскресенская')
        self.assertEqual(rows[0]['matched_addresses'], ['Казань · Воскресенская улица, дом Эккерман'])
        ids([],mark='Лазовский',street='Одесса')
        ids([],mark='Рембрандт',street='Сретенка Эккерман')
        ids([],mark='Малкус',street='Троицкой 27')
        ids([19427,19513],street='телефонъ № 39–39')
        ids([19427,19513],mark='Rembrandt',second='Поповъ',street='39-39')
        ids([19427],mark='И. И. Попов',street='Земельнаго Банка, тел. 39-39')
        ids([19513],street='Контакузиных тел. 3939')
        ids([23258],street='Сухаревского')
        ids([21360],mark='Rembrandt',street='Дерибасовская 21')
        ids([],mark='Попов',street='Сухаревского тел. 39-39')
        ids([],mark='Рембрандт',street='тел. 39')
        ids([22490],street='Telefon № 660')
        ids([24544],street='Тел. 1700')
        ids([26306],street='221-20')
        ids([22490],mark='Рембрандта',street='Маршалковская 151')
        rows=ids([20181],mark='Рембрандт',street='Воскресенская Эккерман')
        self.assertEqual(rows[0]['matched_addresses'], ['Казань · Воскресенская улица, дом Эккерман'])
        self.assertIn('Совпал адрес · Казань', mod['report'](rows))
        rows=ids([18713,22181],mark='Г. Куракин',second='А. Шмыров',street='Плешкова')
        self.assertTrue(all(row['studio']=='Г. Куракин и А. Шмыров' for row in rows))
        ids([19898,26306],mark='Крупович',second='Высоцкого')
        ids([23633],mark='фотограф Дьяговченко',street='Кузнецкий Мост 11')
        ids([24992,24424],mark='И. Данилов',street='Кабанова')
        ids([],mark='И. Д. Данилов',street='Кабанова')
        ids([24544],street='Невскій, 48')
        ids([],mark='Боруцкий', street='Невскій')
        for q in ({}, {'second':'Орлов'}, {'mark':'М.'}, {'street':'ул. 48'}, {'street':'...'},
                  {'mark':'Орлов','second':'Орловъ'}, {'mark':'x'*101}, {'mark':'Орлов','file':'W'},
                  {'mark':True}, {'street':'Губченко','offset':True}):
            with self.assertRaises(ValueError):
                lookup('photo_marks', q)
        args = ['--mark','от М. Орлова','--second','Боруцкий']
        result = execute('photos.py', *args)
        self.assertIn('Дарственная надпись',result)
        self.assertIn('Шуя · И. Боруцкий',result)
        self.assertIn('21994/',result)
        self.assertIn('?from=ghstudio&via=imprint#sverka',result)
        self.assertNotIn('23188',result)
        self.assertEqual(lookup('photo_marks', {'mark':'Секретное'}), {'total':0,'items':[]})
        with tempfile.TemporaryDirectory() as d:
            target=Path(d)/'пример.md'
            self.assertEqual(execute('photos.py','--mark','Секретное','--save',str(target)), '')
            self.assertFalse(target.exists())
            self.assertEqual(execute('photos.py', *args, '--save',str(target)), '')
            self.assertEqual(target.read_text('utf8'), result)
            with self.assertRaises(subprocess.CalledProcessError):
                execute('photos.py', '--mark','Орлов','--save',str(target))
            self.assertEqual(target.read_text('utf8'), result)

    def test_books(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']

        def books(query, year, event='any'):
            return lookup('archive_books', dict(query=query, year=year, event=event))

        house, churches, pdf = json.loads((REF / 'books.json').read_bytes())
        self.assertEqual([sum(len(r) for _, _, r in group) for group in (house, churches)], [199, 381])
        for place, slug, rows in house:
            for start, end, fund, district, page, kind, note in rows:
                for year in {start, end}:
                    result = books(place + ', Искитимский район', year, 'house')
                    self.assertTrue(any(x['reference'] == f'Фонд {fund} · {district}' and
                                        x['url'] == pdf + str(page) and x['note'] == note and
                                        x['guide'].endswith('?from=github#' + slug)
                                        for x in result['items']), (place, year, fund))
        for place, slug, rows in churches:
            for kind, dates, years, signature, unit, leaf, note, detailed in rows:
                event = {'m': 'birth', 'birth': 'birth', 'b': 'marriage'}.get(kind, 'house')
                for year in {years[0], years[-1]}:
                    f, o, d = signature.split('.')
                    for query in (place + ', Вытегорский уезд', signature, f'ГАВО ф. {f} / оп. {o} / д. {d}'):
                        args = dict(query=query, year=year, event=event)
                        page = lookup('archive_books', args)
                        items = list(page['items'])
                        while 'next_offset' in page:
                            self.assertEqual(page['next_offset'], len(items))
                            page = lookup('archive_books', dict(args, offset=len(items)))
                            items.extend(page['items'])
                        self.assertEqual(len(items), page['total'])
                        self.assertTrue(any(x['place'] == place and x['url'].endswith('/' + unit) and
                                            leaf in x['location'] and x['note'] == note and
                                            x['dates'] == dates and x['guide'].endswith('?from=github#' + slug)
                                            for x in items), (place, year, signature))
        self.assertEqual(books('Евсино', 1949)['total'], 3)
        station = books('Новосибирская область, станция Евсино', 1949, 'house')
        self.assertEqual([r['reference'] for r in station['items']], ['Фонд 90 · Евсинский'])
        self.assertEqual(books('деревня Евсино', 1949)['total'], 2)
        self.assertEqual(books('Евсино', 1949, 'birth')['items'], [])
        self.assertEqual(books('Пионер', 1941)['items'], [])
        self.assertIn('не подтверждён', books('Рябчинка', 1989)['items'][0]['note'])
        self.assertIn('1985', books('Койниха', 1989)['items'][0]['note'])
        self.assertEqual(books('Евсино, Омская область', 1949)['items'], [])
        self.assertEqual(books('Андомская, Тверская область', 1812)['items'], [])
        self.assertEqual(books('Андомская', 1812, 'birth')['total'], 2)
        self.assertEqual(books('ГАВО, ф. 1057, оп. 1, д. 17', 1812), books('1057.1.17', 1812))
        self.assertEqual(books('ГАТО 1057.1.17', 1812)['items'], [])
        code = 'ГАВО ф. 1057 / оп. 5 / д. 50'
        original = books('1057.5.50', 1848, 'birth')
        for q in (code, 'Государственный архив Вологодской области, ф.1057/оп.5/д.50',
                  'ГАВО (Вологодская область) 1057/5/50'):
            self.assertEqual(books(q, 1848, 'birth'), original)
        for q in ('ГАВО (Владимирская область) 1057/5/50', 'ГАСО 1057/5/50', 'ГАВО ф. 1057/оп. /д. 50'):
            self.assertEqual(books(q, 1848, 'birth')['items'], [])
        self.assertIn('Вологодской области', original['scope'])
        guide = execute('books.py', code, '--year', '1848', '--event', 'birth')
        for part in ('711756', '330–361 об.', '1835–1838', 'Вологодской области'):
            self.assertIn(part, guide)
        self.assertNotIn('Только рождения', str(books('Ундозёрская', 1838, 'death')))
        self.assertIn('330–361 об.', str(books('Ундозёрская', 1848, 'birth')))
        for args in [dict(query='Евсино'), dict(query='Андомская', year=True),
                     dict(query='Евсино', year=1949, event='guess'), dict(year=1812, query=' ')]:
            with self.assertRaises(ValueError):
                lookup('archive_books', args)
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / 'план.md'
            self.assertEqual(execute('books.py', 'Пионер', '--year', '1941', '--save', str(out)), '')
            self.assertFalse(out.exists())
            execute('books.py', 'ст. Евсино', '--year', '1949', '--save', str(out))
            plan = out.read_text('utf8')
            self.assertIn(URL + 'sverka', plan)
            self.assertIn('Фонд 90', plan)
            self.assertNotIn('Фонд 107', plan)
            with self.assertRaises(subprocess.CalledProcessError):
                execute('books.py', 'Евсино', '--year', '1949', '--save', str(out))
            self.assertEqual(out.read_text('utf8'), plan)

    def test_tver(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        def places(query, **fields):
            return lookup('archive_places', dict(query=query, **fields))
        with (REF / 'places.tsv').open(encoding='utf-8') as src:
            records = [r for r in csv.DictReader(src, delimiter='\t') if r['region']=='tver']
        self.assertEqual(len(records), 68)
        for row in records:
            number = row['reference'].split()[-1]
            hit = places(row['reference'])
            self.assertEqual(hit, places('160-15-3-'+number))
            self.assertEqual(hit['total'], 1)
            item = hit['items'][0]
            self.assertEqual(item['url'], 'https://archives.tverreg.ru/infres/-/archive/gato/160/15-3/'+number)
            self.assertEqual(item['guide'], URL+'prihod')
            self.assertEqual(item['parish_named'], number in ('3992','3993'))
        for term in ('160-15-3848','160-15-3-38480','ГАТО 160 15-3 3848 Тамбовская область',
                     'Тверская область 1049-5-11','Покровка Омская область','Сутоки Псковская область'):
            self.assertEqual(places(term), {'items': [], 'total': 0})
        for v in 'Искулиха Выставка Исачиха Глыбиха Дерново Высокуши Селищи Дубиха Курочкино Сутоки Покровка Шулгино Павлово'.split():
            for y in range(1900,1918):
                out=places('д. '+v+', Новоторжский уезд',year=y)['items']
                self.assertTrue(out)
                self.assertTrue(all(i['directory'].endswith('/436/') and v in i['coverage'] for i in out))
                if y==1910:
                    self.assertEqual([int(i['url'].split('/')[-1]) for i in out],list(range(3848,3853)))
                named=y<=1906 or y in (1912,1913)
                self.assertTrue(all(i['parish_named']==named for i in out))
                if named:
                    self.assertEqual(len(out),1)
                    self.assertTrue(out[0]['url'].endswith('/3992' if y<=1906 else '/3993'))
        self.assertEqual(places('с. Парфёново Тверская область',year=1893)['total'],1)
        self.assertEqual(places('Покровка Тверская область',year=1893)['total'],0)
        self.assertEqual(places('Новоторжский уезд',year=1914)['total'],5)
        self.assertEqual(places('Новоторжский уезд')['total'],68)
        self.assertEqual(places('Покровка Тверской обл.', year=1910)['total'],5)
        self.assertEqual(places('Тверская область, Новоторжский уезд, д. Шулгино', year=1915)['total'],3)
        self.assertEqual(places('Покровка Тверская область')['total'],2)
        text=execute('find.py','places','Покровка, Тверская область','--year','1910')
        self.assertEqual(text.count('https://archives.tverreg.ru/'),5)
        self.assertIn('уточните',text.lower())
        self.assertIn('lb0000935/436/',text)
        self.assertIn(URL+'sverka',text)

    def test_places(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        def places(query, **fields):
            return lookup('archive_places', dict(query=query, **fields))
        with (REF / 'places.tsv').open(encoding='utf-8') as src:
            records = list(csv.DictReader(src, delimiter='\t'))
        self.assertEqual(len(records), 351)
        records = [r for r in records if r['region'] != 'tver']
        self.assertEqual(len(records), 283)
        self.assertEqual(len({r['url'] for r in records}), 41)
        for row in records:
            args = dict(year=int(row['year'])) if row['year'] else {}
            for title in [row['place'], *filter(None, row['aliases'].split('|'))]:
                hits = places(title, **args)['items']
                self.assertIn(row['url'], [r['url'] for r in hits], title)
        for region, count in [('Тамбовская губерния', 20), ('Липецкая область', 21)]:
            first = places(region)
            last = places(region, offset=first['next_offset'])
            self.assertEqual(first['total'], count)
            self.assertEqual(len({r['url'] for r in first['items'] + last['items']}), count)
        for n in range(1, 21):
            hit = places(f'1049-5-{n}')
            self.assertEqual(hit, places(f'ф. 1049 оп. 5 д. {n}'))
            self.assertEqual(hit['total'], 1)
            item = hit['items'][0]
            self.assertEqual(item['reference'], f'ГАТО, ф. 1049, оп. 5, д. {n}')
            self.assertEqual(len(item['places']), sum(r['url'] == item['url'] for r in records))
        self.assertEqual(places('с. Чащино, Тамбовская губерния', year=1760), places('Здерево', year=1760))
        self.assertEqual(places('Чащино', year=1760)['total'], 1)
        self.assertEqual(places('Климентьево')['items'][0]['guide'], URL + 'po-selu')
        self.assertIn('/3/HTML/448/', execute('find.py', 'sources', 'Климентьево'))
        self.assertIn('/3/HTML/405/', execute('find.py', 'places', 'Становлянский район'))
        for term in ('Климентьево, Тульская область', '1049-5-110', 'Липовица', '6-11-403'):
            self.assertEqual(places(term), {'items': [], 'total': 0})
        for year in (True, '1760', 20, 1.5):
            with self.assertRaises(ValueError):
                places('Дальняя Липовица', year=year)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'План.md'
            execute('find.py', 'places', 'Дальняя Липовица', '--year', '1900', '--save', str(out))
            self.assertFalse(out.exists())
            execute('find.py', 'places', 'Дальняя Липовица', '--year', '1760', '--save', str(out))
            text = out.read_text('utf-8')
            self.assertIn('419379599', text)
            self.assertIn('419381048', text)
            self.assertIn(URL + 'sverka', text)
            with self.assertRaises(subprocess.CalledProcessError):
                execute('find.py', 'places', 'Балыклей', '--save', str(out))
            self.assertEqual(out.read_text('utf-8'), text)

    def test_additions(self):
        mod=runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        reviewed = {r['number'] for r in mod['book'] if mod['find']['review_note'](r)}
        self.assertEqual(reviewed,set('М6 Ж55 Ж64 М46 М60 М121 Ж145 Ж168 М161 М31 М120 М123 Ж95'.split()))
        for child in ('Пелагия','Клавдия'):
            hits=mod['lookup']('sergi_baptisms',dict(child=child,surname='Гаврилова'))
            self.assertEqual(hits['total'],1)
            item=hits['items'][0]
            self.assertEqual((item['number'],item['child']),('Ж168','Клавдия'))
            self.assertIn('Пелагия',item['review_note'])
            self.assertIn('31%',item['review_note'])
        for n in ('М6','Ж64'):
            self.assertIn('Имя матери',mod['lookup']('sergi_baptisms',dict(number=n))['items'][0]['review_note'])

    def test_disputed_father(self):
        mod=runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        fn=mod['lookup']
        for name in ('Иосиф','Осип','Иван','Иоанн'):
            item=fn('sergi_baptisms',dict(number='М31',father=name))['items'][0]
            self.assertTrue(item['father_disputed'])
            self.assertEqual(item['father_readings'],['Иосиф','Иоанн'])
            self.assertIn('спорное',item['review_note'])
            self.assertEqual(item['father'],'Иосиф')
        for father in ('Александр','Петр'):
            self.assertEqual(fn('sergi_baptisms',dict(number='М31',father=father))['total'],0)
        gap=fn('sergi_baptisms',dict(child='Александр',father='Иван',surname='Версия',include_unread=True))
        self.assertIn('М31',[x['number'] for x in gap['unread_surnames'] if x.get('father_disputed')])
        self.assertIn('3 и 4 октября',fn('sergi_baptisms',dict(number='М123'))['items'][0]['review_note'])
        self.assertIn('В обеих графах 29 сентября',fn('sergi_baptisms',dict(number='М120'))['items'][0]['review_note'])

    def test_september_correction(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        for event, previous in [('birth', 'М116'), ('baptism', 'Ж142')]:
            for style, old, revised in [('old', '1916-09-20', '1916-09-29'), ('new', '1916-10-03', '1916-10-12')]:
                def query(day):
                    return lookup('sergi_baptisms', dict(day=day, event=event, style=style))['items']
                self.assertEqual([x['number'] for x in query(old)], [previous])
                row, = query(revised)
                self.assertEqual((row['number'], row['child'], row['father'], row['mother']),
                                 ('М120', 'Иоанн', 'Василий', 'Анна'))
                self.assertEqual(row['scan'], 'https://metriki.gaso-ural.ru/show/images/1343925/')
                self.assertEqual(row['birth'], row['baptism'])

    def test_surnames(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        with (REF / 'sergi.tsv').open(encoding='utf-8') as src:
            rows = list(csv.DictReader(src, delimiter='\t'))
        names = {r['father_surname'] for r in rows if r['father_surname']}
        self.assertEqual(len(names), 57)
        self.assertEqual(sum(bool(r['father_surname']) for r in rows), 136)
        for name in names:
            numbers = [r['number'] for r in rows if r['father_surname'] == name]
            for ending in (('', 'а', 'ы', 'ых') if name.endswith(('ов', 'ев', 'ин')) else ('',)):
                ans = lookup('sergi_baptisms', dict(surname=(name + ending).upper()))
                self.assertEqual([x['number'] for x in ans['items']], numbers)
                self.assertEqual(ans['total'], len(numbers))
                self.assertNotIn('unread_surnames', ans)
        self.assertEqual(lookup('sergi_baptisms', dict(surname='ФЁДОРОВА'))['items'][0]['number'], 'Ж21')
        q = dict(child='Зоя', father='Андрей', mother='Анастасия', surname='Округина')
        answer = lookup('sergi_baptisms', q)
        self.assertEqual(answer['total'], 1)
        self.assertEqual([x['number'] for x in answer['items']], ['Ж179'])
        self.assertEqual([x['number'] for x in answer['unread_surnames']], ['Ж75'])
        self.assertIsNone(answer['unread_surnames'][0]['father_surname'])
        self.assertNotIn('unread_surnames', lookup('sergi_baptisms', dict(q, offset=1)))
        self.assertEqual(lookup('sergi_baptisms', dict(q, number='Ж75')), {'total': 0, 'items': []})

    def test_parents_without_child(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        with (REF / 'sergi.tsv').open(encoding='utf-8') as src:
            rows = list(csv.DictReader(src, delimiter='\t'))
        keys = {(r['father'], r['mother'], r['father_surname']) for r in rows
                if r['father'] and r['mother'] and r['father_surname']}
        self.assertEqual(len(keys), 133)
        with_gaps = 0
        for father, mother, surname in sorted(keys):
            family = [r for r in rows if r['father'] == father and r['mother'] == mother]
            matches = [r['number'] for r in family if r['father_surname'] == surname]
            gaps = [r['number'] for r in family if not r['father_surname']]
            with_gaps += bool(gaps)
            result = lookup('sergi_baptisms', dict(father=father, mother=mother, surname=surname))
            self.assertEqual(result['total'], len(matches))
            self.assertEqual([x['number'] for x in result['items']], matches)
            self.assertEqual([x['number'] for x in result.get('unread_surnames', [])], gaps)
        self.assertEqual(with_gaps, 73)
        q = dict(father='Иван', mother='Мария', surname='Округин')
        first = lookup('sergi_baptisms', q)
        self.assertEqual(first['total'], 2)
        self.assertEqual(first['items'][0]['number'], 'Ж86')
        self.assertEqual([r['number'] for r in first['unread_surnames']], ['М40', 'М54', 'М114'])
        second = lookup('sergi_baptisms', dict(q, offset=1))
        self.assertEqual(second['items'][0]['number'], 'М94')
        self.assertNotIn('unread_surnames', second)
        self.assertNotIn('unread_surnames', lookup('sergi_baptisms', dict(father='Иван', surname='Округин')))
        self.assertEqual(lookup('sergi_baptisms', dict(q, surname='Неттакого')), {'total': 0, 'items': []})
        args = ('sergi', '--father', 'Иван', '--mother', 'Мария', '--surname', 'Округин')
        with tempfile.TemporaryDirectory() as folder:
            md = Path(folder) / 'Семьи.md'
            self.assertEqual(execute('find.py', *args, '--save', str(md)), '')
            header = (REF / 'primer.csv').read_text('utf-8-sig').splitlines()[0] + ';Фамилия отца\n'
            table = Path(folder) / 'list.csv'
            table.write_text(header + ';;Иван;Мария;;;;;Округин\n;;Иван;Мария;;;;;Неттакого\n', 'utf-8')
            batch = execute('find.py', 'list', str(table))
            self.assertIn('| 1 | 2 |', batch)
            self.assertNotIn('\n| 2 |', batch)
            for report in (md.read_text('utf-8'), batch):
                main, extra = report.split('Дополнитель', 1)
                for number in ('Ж86', 'М94'):
                    self.assertEqual(main.count(number), 1)
                    self.assertNotIn(number, extra)
                for number in ('М40', 'М54', 'М114'):
                    self.assertNotIn(number, main)
                    self.assertEqual(extra.count(number), 1)

    def test_surname_reports(self):
        args = ('sergi', '--child', 'Николай', '--father', 'Пётр', '--mother', 'Мария')
        both = execute('find.py', *args)
        self.assertIn('## М157', both)
        self.assertIn('## М160', both)
        with tempfile.TemporaryDirectory() as folder:
            md = Path(folder) / 'Николай.md'
            save = (*args, '--save', str(md), '--surname')
            self.assertEqual(execute('find.py', *save, 'Анисим'), '')
            self.assertFalse(md.exists())
            self.assertEqual(execute('find.py', *save, 'Анисимов'), '')
            sample = md.read_text('utf-8')
            self.assertIn(URL + 'zapis-m157', sample)
            self.assertNotIn('М160', sample)
            self.assertIn('1343956/', sample)
            with self.assertRaises(subprocess.CalledProcessError):
                execute('find.py', *save, 'Богаткин')
            self.assertEqual(sample, md.read_text('utf-8'))
            header = (REF / 'primer.csv').read_text('utf-8-sig').splitlines()[0] + ';Фамилия отца\n'
            for ext, sep in [('csv', ';'), ('tsv', '\t')]:
                table = Path(folder) / ('list.' + ext)
                table.write_text((header + ';Зоя;Андрей;Анастасия;;;;;Округина\n').replace(';', sep), 'utf-8')
                out = execute('find.py', 'list', str(table))
                self.assertIn(URL + 'zapis-zh179', out)
                self.assertIn('Ж75', out)
                self.assertIn('1344133/', out)
            for bad in ['Архив;;;;;;;;Округин', ';Зоя;;;;;;']:
                table.write_text((header + bad).replace(';', '\t'), 'utf-8')
                with self.assertRaises(subprocess.CalledProcessError):
                    execute('find.py', 'list', str(table))

    def test_tentative_surname(self):
        mod = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        lookup = lambda **q: mod['lookup']('sergi_baptisms', q)
        scan = 'https://metriki.gaso-ural.ru/show/images/1344061/'
        card = URL + 'zapis-zh95'
        for surname in ('Бабкин', 'Бабкина', 'Бабкиных', 'БАБКИНЪ'):
            for extra in ({}, dict(child='Агрипина', father='Яков', mother='Авдотья'),
                          dict(scan=scan, number='Ж95'), dict(day='1916-07-04', event='birth', style='new'),
                          dict(include_unread=True, father='Иаков', mother='Евдокия')):
                result = lookup(surname=surname, **extra)
                self.assertEqual((result['total'], result['items']), (0, []))
                item, = result['unread_surnames']
                self.assertEqual((item['number'], item['scan'], item['card']), ('Ж95', scan, card))
                self.assertIsNone(item['father_surname'])
                self.assertIn('«ки»', item['review_note'])
        for extra in (dict(child='Мария'), dict(father='Василий'), dict(mother='Анна'),
                      dict(scan='1344016'), dict(number='М95'), dict(offset=1),
                      dict(day='1916-06-22', event='birth', style='old')):
            self.assertEqual(lookup(surname='Бабкин', **extra), dict(total=0, items=[]))
        for spelling in ('Агрипина', 'Агриппина'):
            self.assertEqual(lookup(child=spelling)['total'], 3)
            row, = lookup(child=spelling, father='Яков', mother='Евдокия')['items']
            self.assertEqual((row['number'], row['father_surname']), ('Ж95', None))
            self.assertIn('возможно', row['review_note'])
        original = next(row for row in mod['book'] if row['number']=='Ж95')
        for change in (dict(father_surname='Другая'), dict(url='1344016'), dict(birth='1916-06-22')):
            self.assertFalse(mod['find']['review_note'](dict(original, **change)))
        with tempfile.TemporaryDirectory() as td:
            out = Path(td)/'result.md'
            execute('find.py', 'sergi', '--surname', 'Бабкин', '--child', 'Агрипина', '--save', str(out))
            table = Path(td)/'example.csv'
            table.write_text('Ресурс,Ребёнок,Отец,Мать,Дата,Событие,Стиль,Номер,Фамилия отца\n'
                             ',Агриппина,Иаков,Евдокия,,,,,Бабкин\n', encoding='utf8')
            for doc in (out.read_text('utf8'), execute('find.py', 'list', str(table))):
                for value in (scan, card, 'Ж95', 'возможно', 'Бабкинъ', 'Проверьте «ки»'):
                    self.assertIn(value, doc)
                self.assertNotIn('Фамилия отца по указателю — Бабкин', doc)

    def test_unread_only(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        tool = 'sergi_baptisms'
        names = dict(child='Зоя', father='Иван', mother='Анна', surname='Рукавишников')
        q = dict(names, day='1916-12-17', event='birth', style='old')
        empty = dict(total=0, items=[])
        self.assertEqual(lookup(tool, q), empty)
        self.assertEqual(lookup(tool, dict(q, include_unread=False)), empty)
        extra = dict(q, include_unread=True)
        for modify in ({'offset': 1}, {'number': 'Ж33'}, {'event': 'baptism'}, {'style': 'new'}):
            self.assertEqual(lookup(tool, dict(extra, **modify)), empty)
        for bad in (0, 1, None, 'true', [], {}):
            with self.assertRaises(ValueError):
                lookup(tool, dict(q, include_unread=bad))
        for criteria in (dict(child='Зоя'), dict(father='Иван'), dict(child='Анатолий', mother='Зоя', number='М27')):
            self.assertEqual(lookup(tool, dict(criteria, surname='Версия', include_unread=True)), empty)
        for modify, why in [({}, 'рождение по старому стилю'),
                            ({'day': '1916-12-30', 'style': 'new'}, 'рождение по новому стилю'),
                            ({'day': '1916-12-18', 'event': 'baptism'}, 'крещение по старому стилю')]:
            result = lookup(tool, dict(extra, **modify))
            self.assertEqual(result['total'], 0)
            self.assertEqual(result['items'], [])
            (lead,) = result['unread_surnames']
            self.assertEqual(lead['number'], 'Ж177')
            self.assertEqual(lead['scan'], 'https://metriki.gaso-ural.ru/show/images/1343920/')
            self.assertEqual(lead['card'], URL + 'zapis-zh177')
            self.assertEqual(lead['date_matches'], [why])
            self.assertIsNone(lead['father_surname'])
        pair = lookup(tool, dict(child='Зоя', father='Иван', surname='Рукавишников', include_unread=True))
        self.assertEqual([r['number'] for r in pair['items']], ['Ж33'])
        self.assertEqual([r['number'] for r in pair['unread_surnames']], ['Ж177'])

    def test_unread_matrix(self):
        api = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))
        book = api['book']
        checks = 0
        queries, recovered = set(), set()
        for row in book:
            for keys in (('child','father'), ('child','mother'), ('father','mother'), ('child','father','mother')):
                if not all(row[k] for k in keys):
                    continue
                args = {k: row[k] for k in keys}
                out = api['lookup']('sergi_baptisms', dict(args, surname='Версия', include_unread=True))
                self.assertEqual(out['total'], 0)
                leads = out.get('unread_surnames', [])
                self.assertTrue(all(entry['father'] and entry['father_surname'] is None for entry in leads))
                self.assertEqual(row['number'] in {entry['number'] for entry in leads},
                                 bool(row['father'] and not row['father_surname']))
                queries.add(tuple(args.items()))
                recovered.update(entry['number'] for entry in leads)
                checks += 1
        self.assertEqual((checks, len(queries)), (1395, 1032))
        self.assertEqual(len(recovered), 212)
        self.assertEqual(recovered, {r['number'] for r in book if r['father'] and not r['father_surname']})

    def test_unread_files(self):
        args = ('sergi','--child','Зоя','--surname','Рукавишников','--date','1916-12-17','--style','old','--event','birth')
        with tempfile.TemporaryDirectory() as td:
            dest = Path(td)/'Зоя.md'
            save = ('--save', str(dest))
            self.assertEqual(execute('find.py', *args, *save), '')
            self.assertFalse(dest.exists())
            self.assertEqual(execute('find.py', *args, '--include-unread', *save), '')
            doc = dest.read_text('utf-8')
            self.assertIn('Ж177', doc)
            self.assertIn('17.12.1916', doc)
            self.assertIn('18.12.1916', doc)
            self.assertIn(URL+'zapis-zh177', doc)
            self.assertNotIn('Рукавишников', doc)
            self.assertNotIn('Ж33', doc)
            with self.assertRaises(subprocess.CalledProcessError):
                execute('find.py', *args, '--include-unread', *save)
            self.assertEqual(dest.read_text('utf-8'), doc)
            header = (REF/'primer.csv').read_text('utf-8-sig').splitlines()[0] + ';Фамилия отца\n'
            rows = ';Зоя;Иван;Анна;17.12.1916;рождение;старый;;Версия\n;Зоя;Иван;Анна;1916-12-31;крещение;новый;;Версия\n'
            for ext, sep in [('csv',';'), ('tsv','\t')]:
                table = Path(td)/('data.'+ext)
                table.write_text((header+rows).replace(';',sep),'utf-8')
                self.assertEqual(execute('find.py','list',str(table)), '')
                for suffix in ('', ';;;;;;;Ж177;\n'):
                    table.write_text((header+rows+suffix).replace(';',sep),'utf-8')
                    report = execute('find.py','list',str(table),'--include-unread')
                    self.assertEqual(report.count('Ж177'), 1)
                    self.assertEqual(report.count('1343920/'), 1)
                    self.assertIn('1 (рождение по старому стилю), 2 (крещение по новому стилю)', report)
                    self.assertNotIn('Версия',report)
                    self.assertNotIn('\n| 1 |', report)
                    self.assertEqual('\n| 3 | 1 |' in report, bool(suffix))
            empty = Path(td)/'empty.md'
            self.assertEqual(execute('find.py', *args,'--number','Ж33','--include-unread','--save',str(empty)), '')
            self.assertFalse(empty.exists())

    def test_disputed_birth(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        search = runpy.run_path(str(SCRIPTS / 'find.py'))
        pairs = [{'old': '1916-01-16', 'new': '1916-01-29'}, {'old': '1916-01-14', 'new': '1916-01-27'}]
        family = dict(child='Мария', father='Иоанн', mother='Анастасия', surname='Косолапов')
        def hits(day, style, event):
            return lookup('sergi_baptisms', dict(family, day='1916-01-' + day, style=style, event=event))['items']
        def check_dates(text):
            self.assertEqual(text.count('Дата рождения спорная'), 1)
            for day in ('14', '16', '27', '29', '17', '30'):
                self.assertIn(day + '.01.1916', text)
        table = ['Ресурс;Ребёнок;Отец;Мать;Дата;Событие;Стиль;Номер']
        for style, label, birth, baptism, miss in [('old', 'старый', ['14','16'], '17', '15'),
                                                  ('new', 'новый', ['27','29'], '30', '28')]:
            for day in birth:
                row, = hits(day, style, 'birth')
                self.assertEqual(row['number'], 'Ж13')
                self.assertTrue(row['birth']['disputed'])
                self.assertEqual(row['birth']['readings'], pairs)
                self.assertIn('спорная', row['birth']['warning'])
                self.assertIn('одно из чтений', row['date_matches'][0])
                self.assertEqual(hits(day, 'either', 'either'), [row])
                self.assertEqual(hits(day, 'new' if style == 'old' else 'old', 'birth'), [])
                self.assertEqual(hits(day, style, 'baptism'), [])
                check_dates(execute('find.py', 'sergi', '--child', 'Мария', '--date', '1916-01-' + day,
                                    '--event', 'birth', '--style', style))
                table.append(f';Мария;Иоанн;Анастасия;{day}.01.1916;рождение;{label};')
            self.assertEqual(hits(miss, style, 'either'), [])
            self.assertEqual(hits(baptism, style, 'birth'), [])
            item, = hits(baptism, style, 'baptism')
            self.assertEqual(item['baptism'], {'old':'1916-01-17', 'new':'1916-01-30'})
            self.assertNotIn('чтений', item['date_matches'][0])
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / 'dates.csv'
            src.write_text('\n'.join(table), encoding='utf8')
            text = search['batch'](src)
            self.assertEqual(text.count('#### [Ж13'), 1)
            self.assertEqual(text.count('одно из чтений'), 4)
            check_dates(text)

    def test_cards(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        with (REF / 'sergi.tsv').open(encoding='utf-8-sig') as f:
            rows = list(csv.DictReader(f, delimiter='\t'))
        self.assertEqual(len(rows), 354)
        self.assertEqual(len({r['number'] for r in rows}), 354)
        for row in rows:
            number = row['number']
            hits = lookup('sergi_baptisms', dict(number=number))
            self.assertEqual(hits['total'], 1)
            item = hits['items'][0]
            self.assertEqual(item['card'], URL + 'zapis-' + number.replace('М', 'm').replace('Ж', 'zh'))
            self.assertEqual(item['scan'], row['url'])
            self.assertEqual(item['number'], number)
            for name in ('child', 'father', 'mother', 'father_surname'):
                self.assertEqual(item[name], row[name] or None)
            self.assertEqual(bool(item['birth'].get('disputed')), number == 'Ж13')
            for event in ('birth', 'baptism'):
                self.assertEqual(item[event]['old'], row[event])
                self.assertEqual(date.fromisoformat(item[event]['new']),
                                 date.fromisoformat(row[event]) + timedelta(days=13))

    def test_date_comparison(self):
        def run(*args, expected=0):
            p = subprocess.run([sys.executable, '-I', '-S', '-B', str(ROOT / 'check-dates.py'), *args],
                               encoding='utf-8', capture_output=True, timeout=30)
            self.assertIsNotNone(p.stderr)
            self.assertEqual(p.returncode, expected, p.stderr)
            if expected:
                self.assertIn("error:", p.stderr)
            return p.stdout

        maria = run('--child', 'Мария', '--father', 'Иоанн', '--mother', 'Анастасия', '--date', '1916-01-14')
        self.assertIn('[Ж1](', maria)
        self.assertIn('[Ж13](', maria)
        self.assertEqual(maria.count('· имена совпали'), 1)
        self.assertIn('Дата рождения спорная', maria)
        query = ('--child', 'Василий', '--date', '1916-04-14', '--father', 'Андрей', '--mother', 'Матрона')
        result = run(*query)
        self.assertIn('Рождение — 31.03.1916 ст. ст. / 13.04.1916 н. ст.', result)
        self.assertIn('[М41](' + URL + 'zapis-m41)', result)
        self.assertIn('[М42](' + URL + 'zapis-m42)', result)
        self.assertIn('крещение по новому стилю', result)
        self.assertIn('рождение по новому стилю', result)
        self.assertEqual(result.count('1344040/'), 2)
        self.assertIn('проверьте расхождение', result)
        self.assertIn('есть пропуск', run('--child', 'Анатолий', '--date', '1916-02-27', '--father', 'Андрей'))
        self.assertIn('или крещение', run('--child', 'Анатолий', '--date', '1916-02-27'))
        self.assertIn('1915', run('--child', 'Мария', '--date', '1916-01-12'))
        run('--date', '1916-02-31', '--child', 'Мария', expected=2)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'разбор.md'
            self.assertEqual(run('--child', 'Неттакогоимени', '--date', DAY, '--save', str(out)), '')
            self.assertFalse(out.exists())
            run(*query, '--save', str(out))
            run('--audit', '--save', str(out), expected=2)
            self.assertEqual(out.read_text('utf-8'), result)
        report = run('--audit')
        self.assertEqual(report, (ROOT / 'date-audit.md').read_text('utf-8'))
        self.assertIn('| 354 | 102 | 18 | 17 | 1 | 216 |', report)
        self.assertIn('| 354 | 255 | 99 | 0 | 0 | 0 |', report)
        self.assertIn('Рождение. Следующая дата раньше предыдущей в 20 из 353', report)
        self.assertIn('Крещение. Следующая дата раньше предыдущей в 0 из 353', report)
        self.assertIn('| 348 | 118 | 1 | 4 | 0 | 225 |', report)

    def test_date_ambiguity_in_chat(self):
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        def ids(**fields):
            q = dict(child='Василий', day='1916-04-14', father='Андрей', **fields)
            return [x['number'] for x in lookup('sergi_baptisms', q)['items']]
        self.assertEqual(ids(event='birth', style='new'), ['М42'])
        self.assertEqual(ids(), ['М41', 'М42'])
        self.assertEqual(ids(mother='Матрона'), ['М41'])

    def test_installed_skill(self):
        import shutil
        with tempfile.TemporaryDirectory() as folder:
            parent = Path(folder)
            skill = parent / "папка проекта" / ".agents" / "skills" / "archive-clues"
            shutil.copytree(SCRIPTS.parent, skill, ignore=shutil.ignore_patterns("cheboksary-names-*.json", "__pycache__"))
            book = skill / "references" / "cheboksary-names-5903.json"
            guide = (skill / "MCP.md").read_text("utf8")
            for agent in (".agents", ".claude"):
                self.assertIn(agent + "/skills/archive-clues/install-memory.py --download", guide)
            def call(script, *args):
                return subprocess.run([sys.executable, "-I", "-S", "-B", "-X", "utf8", str(script), *args],
                                      cwd=parent, capture_output=True, encoding="utf8", timeout=10)
            installer = skill / "install-memory.py"
            for entry in (installer, ROOT / "install-memory.py"):
                self.assertIn("--download", call(entry, "--help").stdout)
            result = call(installer)
            self.assertEqual(result.returncode, 1)
            self.assertIn("--download", result.stderr)
            self.assertEqual(call(installer, "--down").returncode, 2)
            self.assertFalse(book.exists())
            book.write_bytes(b"existing file")
            self.assertEqual(call(installer, "--download").returncode, 1)
            self.assertEqual(book.read_bytes(), b"existing file")
            self.assertFalse((parent / "references").exists())

    def test_optional_index(self):
        from unittest.mock import patch
        import hashlib
        module = runpy.run_path(str(SCRIPTS.parent / 'install-memory.py'))
        install = module['install']
        self.assertEqual(module['URL'], 'https://moya-rodoslovnaya.ru/assets/cheboksary-names-5903.json')
        self.assertEqual(module['TARGET'], REF / 'cheboksary-names-5903.json')
        sample = b'{"ok":[]}'
        with tempfile.TemporaryDirectory() as folder, patch.dict(module['MEMORY'], HASH=hashlib.sha256(sample).hexdigest()):
            target = Path(folder).resolve() / 'sample.json'
            with self.assertRaises(ValueError):
                install(target, None)
            with self.assertRaises(ValueError):
                install(target, lambda: b'not the index')
            self.assertFalse(target.exists())
            self.assertTrue(install(target, lambda: sample))
            self.assertFalse(install(target, lambda: self.fail('unexpected download')))
            self.assertEqual(target.read_bytes(), sample)
            target.write_bytes(b'other')
            with self.assertRaises(ValueError):
                install(target, lambda: self.fail('existing file'))
            self.assertEqual(target.read_bytes(), b'other')
            second = target.with_name('another.json')
            def simultaneous():
                second.write_bytes(b'keep')
                return sample
            with self.assertRaises(FileExistsError):
                install(second, simultaneous)
            self.assertEqual(second.read_bytes(), b'keep')

    def test_memory(self):
        memory = runpy.run_path(str(SCRIPTS / 'memory.py'))
        lookup = runpy.run_path(str(SCRIPTS / 'archives_mcp.py'))['lookup']
        query = dict(surname='Иванов', first='Андрей', middle='Иванович', year=1918)
        name = 'cheboksary_memory'
        with self.assertRaises(ValueError):
            lookup(name, dict(year=1918))
        with self.assertRaises(ValueError):
            lookup(name, dict(village='Атлашево', path='other'))
        if not (REF / memory['FILE']).exists():
            with self.assertRaisesRegex(ValueError, 'полный комплект'):
                lookup(name, query)
            return
        from urllib.parse import parse_qs, urlsplit
        peter = dict(first="Пётр", middle="Ильич", year=1924)
        three = lookup(name, peter)
        self.assertEqual(three["total"], 3)
        self.assertNotIn("portal_search", three)
        two = lookup(name, dict(peter, village="Пронькасы", rvk="Ишлейский"))
        self.assertEqual(two["total"], 2)
        self.assertEqual(two["comparisons"], three["comparisons"])
        pair, = two["comparisons"]
        self.assertEqual(pair["cards"], [r["card"] for r in two["items"]])
        self.assertTrue(pair["quote"].endswith("?from=mcbook#rvk-300r55~300r61"))
        self.assertEqual(parse_qs(urlsplit(two["portal_search"]).query),
                         dict(adv_search=["y"], first_name=["Петр"], middle_name=["Ильич"],
                              date_birth_from=["1924"], data_i_mesto_priziva=["Ишлейский"],
                              group=["all"], grouppersons=["1"]))
        md = execute("memory.py", "--first", "Пётр", "--middle", "Ильич", "--year", "1924", "--rvk", "Ишлейский")
        self.assertEqual(md, memory["report"](three["items"], two["portal_search"]))
        self.assertEqual(md.count("~300r61"), 1)
        self.assertIn(two["portal_search"], md)
        self.assertNotIn("~304l71", md)
        self.assertNotIn("portal_search", lookup(name, dict(peter, village="Пропуск", rvk="Ишлейский")))
        for invalid in [dict(peter, rvk="Тест&x=1"), dict(query, rvk="Ишлейский"), dict(first="Пётр", rvk="РВК")]:
            with self.assertRaises(ValueError):
                lookup(name, invalid)
        other = lookup(name, dict(first="Степан", middle="Алексеевич", year=1907, village="Вурманкасы"))
        self.assertEqual(other["total"], 2)
        self.assertNotIn("comparisons", other)
        all_rows = [r for *_, r in memory["load"]()]
        pairs = memory["comparisons"](all_rows)
        self.assertEqual(len(pairs), 29)
        self.assertEqual(len({c for p in pairs for c in p["cards"]}), 58)
        self.assertEqual(memory["comparisons"](all_rows, [two["items"][1]]), [pair])
        self.assertIn("158r68~159l56", " ".join(p["quote"] for p in pairs))
        result = lookup(name, query)
        self.assertEqual(result['total'], 2)
        self.assertEqual([x['page'] for x in result['items']], [228, 293])
        self.assertEqual([x['same_name'] for x in result['items']], [13, 13])
        self.assertEqual([x['same_name_year'] for x in result['items']], [2, 2])
        self.assertEqual(lookup(name, dict(first='Иван', middle='Павлович', village='Атлашево'))['total'], 2)
        self.assertEqual(lookup(name, dict(surname='Семёнов', village='Чиршкасы'))['total'], 4)
        last = lookup(name, dict(surname='Иванов', offset=348))
        self.assertEqual((last['total'], len(last['items'])), (353, 5))
        self.assertNotIn('next_offset', last)
        maria = lookup(name, dict(surname='Николаева', first='Мария', middle='Николаевна'))
        self.assertEqual([(x['village'], x['year'], x['page'], x['same_name'], x['same_name_year'])
                          for x in maria['items']], [('Шишкенеры', 1921, 53, 2, 1), ('Типнеры', 1919, 253, 2, 1)])
        self.assertEqual(lookup(name, dict(first='Мария', middle='Николаевна', village='Типнеры'))['items'],
                         maria['items'][1:])
        self.assertTrue(maria['items'][0]['card'].endswith('#rvk-053r46'))
        self.assertTrue(maria['items'][1]['card'].endswith('#rvk-253r61'))
        md = memory['report'](maria['items'])
        self.assertEqual(md.count('узнать цену'), 2)
        for ref in ('053r46', '253r61'):
            self.assertIn('poisk-predkov.html?from=mcbook#rvk-' + ref, md)
        self.assertNotIn('узнать цену', memory['report'](last['items']))
        self.assertEqual(memory['report']([]), '')
        self.assertEqual(lookup(name, dict(surname='Самсонова', first='Галина'))['items'][0]['page'], 34)
        self.assertEqual(execute('memory.py', '--surname', 'Николаева', '--first', 'Мария', '--middle', 'Николаевна'),
                         memory['report'](maria['items']))
        self.assertEqual(lookup(name, dict(village='Атлашево', council='Ошибочный')), {'items': [], 'total': 0})
        self.assertEqual(execute('memory.py', '--surname', 'Иванов', '--first', 'Андрей', '--middle', 'Иванович',
                                 '--year', '1918'), memory['report'](result['items']))

    def test_report(self):
        report = execute('find.py', 'list', str(REF / 'primer.csv'))
        self.assertEqual(report.strip(), (ROOT / 'sergi-list.md').read_text('utf-8').strip())
        self.assertIn(URL + 'sverka', report)


if __name__ == '__main__':
    unittest.main(verbosity=2)

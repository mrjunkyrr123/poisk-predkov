"""Verify the village index through a real MCP subprocess and the offline command."""
from collections import Counter
import json
from pathlib import Path
import runpy
import subprocess
import sys
import unittest

SCRIPTS = Path(__file__).parent / 'archive-clues/scripts'
api = runpy.run_path(str(SCRIPTS / 'revisions.py'))


def run(script, *args, lines=''):
    p = subprocess.run([sys.executable, '-I', '-S', '-B', '-X', 'utf8', str(SCRIPTS / script), *args],
                       input=lines, encoding='utf-8', capture_output=True, timeout=20, check=True)
    return p.stdout


class RevisionTests(unittest.TestCase):
    def test_stdio(self):
        requests = [{'method': 'initialize', 'params': {'protocolVersion': '2025-11-25', 'capabilities': {},
                     'clientInfo': {'name':'test', 'version':'1'}}}, {'method': 'notifications/initialized'},
                    {'method':'tools/list', 'params':{}}]
        queries = [dict(place='Покровское', offset=i) for i in [0,12,24]]
        queries.extend([dict(place='покровское', district='Нижегородский уезд', stan='Закудемский стан', revision='1'),
                        dict(reference='2/1949', row='4008'), dict(place='PRIVATE'), dict(district='Кашинский'),
                        dict(reference='2/1949', revision='2', row='4008'), dict(row='PRIVATE')])
        for arg in queries:
            requests.append(dict(method='tools/call', params=dict(name='archive_revisions', arguments=arg)))
        lines = [json.dumps(dict(q, jsonrpc='2.0', **({} if i == 1 else {'id':i}))) for i,q in enumerate(requests)]
        replies = run('archives_mcp.py', lines='\n'.join(lines)+'\n')
        self.assertNotIn('PRIVATE', replies)
        out = {r['id']:r['result'] for r in map(json.loads,replies.splitlines())}
        self.assertIn('archive_revisions', [tool['name'] for tool in out[2]['tools']])
        for i in (9,11):
            self.assertTrue(out[i]['isError'])
        data = {n:r['structuredContent'] for n,r in out.items() if 'structuredContent' in r}
        self.assertEqual([data[i].get('next_offset') for i in [3,4,5]], [12,24,None])
        rows = [r for i in [3,4,5] for r in data[i]['items']]
        self.assertEqual(len({r['row'] for r in rows}),26)
        self.assertEqual(sum(r['match']=='exact' for r in rows),23)
        self.assertTrue(all(r.get('warnings') for r in rows[23:]))
        self.assertEqual([r['row'] for r in data[6]['items']], [4008])
        self.assertEqual(data[7]['items'][0]['case_dates'],'1719')
        for i in (8,10):
            self.assertEqual(data[i],{'total':0,'items':[]})

    def test_references(self):
        records = api['index']()[0]['entries']
        self.assertEqual(len(set(x[0] for x in records)),6195)
        warnings = Counter()
        for entry in records:
            item = api['describe'](('reference', entry))
            self.assertTrue(item['index_url'].endswith('#page='+str(entry[1])))
            self.assertTrue(item['check'].endswith('#stroka-'+str(entry[0])))
            if item['reference']=='3/609':
                self.assertIn('possible_catalog',item)
                self.assertNotIn('catalog',item)
                self.assertNotIn('case_dates',item)
                warnings['inventory'] += 1
            else:
                self.assertIn('catalog',item)
                self.assertIn('inventory_url',item)
            if item['reference'] in ('2/162','2/4307'):
                self.assertIn('другой уезд',' '.join(item['warnings']))
                warnings['district'] += 1
        self.assertEqual(warnings['inventory'],13)
        self.assertGreaterEqual(warnings['district'],2)
        for n,place in [(5330,'Раково (без начала)'),(5331,'Покровское')]:
            hit, = api['search'](reference='2/1316',row=str(n))
            self.assertEqual(api['describe'](hit)['place'],place)

    def test_suggestion(self):
        lookup = runpy.run_path(str(SCRIPTS/'archives_mcp.py'))['lookup']
        def query(place, **args):
            return lookup('archive_revisions',dict(place=place, **args))
        for original, normalized in [('села Покровскаго','Покровское'),('въ селѣ Никольскомъ','Никольское'),
                                     ('Троицкаго','Троицкое'),('изъ села Семеновскаго','Семеновское')]:
            data = query(original)
            self.assertEqual((data['total'],data['items']),(0,[]))
            self.assertEqual(data['suggestion']['place'].replace('ё','е'),normalized)
        self.assertEqual(query('села Покровскаго')['suggestion']['exact_count'],23)
        self.assertEqual(query('села Покровскаго',district='Нижегородский')['suggestion']['exact_count'],1)
        self.assertNotIn('suggestion',query('Покровское'))
        self.assertNotIn('suggestion',query('села Покровскаго',offset=12))
        for original in ('Ивана Покровскаго','Покровской церкви','Клинскаго уѣзда села Покровскаго','PRIVATE'):
            self.assertEqual(query(original),{'total':0,'items':[]})
        for filters in (dict(stan='Дальний'),dict(district='Алатырский'),dict(reference='2/162'),
                        dict(row='5330'),dict(revision='1710',district='Нижегородский')):
            self.assertEqual(query('села Покровскаго',**filters),{'total':0,'items':[]})
        text = run('revisions.py','села Покровскаго','--district','Нижегородский')
        self.assertIn('Покровское',text)
        self.assertNotIn('1949',text)

    def test_cli(self):
        text = run('revisions.py', 'Покровское', '--district', 'Нижегородский')
        self.assertIn('д. 1949, л. 251 об.-255', text)
        self.assertIn('#page=164', text)
        self.assertIn('350-opis_2-2.pdf#page=4', text)
        self.assertIn('#stroka-4008', text)
        self.assertEqual(run('revisions.py','PRIVATE'),'')


if __name__ == '__main__':
    unittest.main()

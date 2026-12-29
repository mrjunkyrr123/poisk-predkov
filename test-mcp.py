"""Offline checks for the same public example in the terminal, MCP and Markdown."""
import csv
from datetime import date, timedelta
import json
from pathlib import Path
import runpy
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parent
SCRIPTS = ROOT / 'archive-clues' / 'scripts'
REF = SCRIPTS.parent / 'references'
URL = 'https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#'
DAY = '1916-02-19'


def execute(script, *args, lines=''):
    p = subprocess.run([sys.executable, '-I', '-S', '-B', str(SCRIPTS / script), *args],
                       input=lines, encoding='utf-8', capture_output=True, timeout=15, check=True)
    return p.stdout


class Search(unittest.TestCase):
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
            call('archive_sources', region='Тверская область'),
        ]
        lines = [json.dumps(dict(jsonrpc='2.0', id=i, method=method, params=params))
                 for i, (method, params) in enumerate(requests)]
        lines.insert(1, '{"jsonrpc":"2.0","method":"notifications/initialized"}')
        out = execute('archives_mcp.py', lines='\n'.join(lines) + '\n')
        replies = [json.loads(line) for line in out.splitlines()]
        self.assertEqual([r['id'] for r in replies], list(range(len(requests))))
        results = [r['result'] for r in replies]
        self.assertEqual({t['name'] for t in results[1]['tools']}, {'sergi_baptisms', 'archive_sources'})
        for result in results[2:]:
            self.assertEqual(json.loads(result['content'][0]['text']), result['structuredContent'])
        both, one, region = [r['structuredContent']['items'] for r in results[2:]]
        self.assertEqual([row['number'] for row in both], ['М15', 'М16'])
        self.assertEqual(one, [both[1]])
        self.assertTrue(region)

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
            for name in ('child', 'father', 'mother'):
                self.assertEqual(item[name], row[name] or None)
            for event in ('birth', 'baptism'):
                self.assertEqual(item[event]['old'], row[event])
                self.assertEqual(date.fromisoformat(item[event]['new']),
                                 date.fromisoformat(row[event]) + timedelta(days=13))

    def test_report(self):
        report = execute('find.py', 'list', str(REF / 'primer.csv'))
        self.assertEqual(report.strip(), (ROOT / 'sergi-list.md').read_text('utf-8').strip())
        self.assertIn(URL + 'sverka', report)


if __name__ == '__main__':
    unittest.main(verbosity=2)

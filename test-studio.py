"""Offline fixtures for studio.py. Run with python -I -S -B -X utf8 test-studio.py."""
from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
from pathlib import Path
import runpy
import sys
import tempfile
import unittest
from unittest.mock import patch

s = runpy.run_path(str(Path(__file__).with_name('studio.py')))
env = s['main'].__globals__
pages = {
    'photographs/': '''
      <a href="/photographs/11/">Тестовъ Е., Юдин И.<span class="NavCatNumbers">9</span></a>
      <a href="/photographs/12/">Тестов Д.</a>
      <a href="/photographs/13/">Тестова М.</a>
      <a href="/photographs/14/">Тестовский А.</a>
      <a href="/photographs/15/">Фотография братьев Примеровых</a>
      <a href="https://invalid.example/photographs/16/">Тестов</a>
      <a href="/photographs/17/?dest=x">Тестов</a>''',
    'photographs/11/': '''
      <a href="/photos/23/"><span class="Date">1901</span>
      <span class="Descr">Тестов, Шуя, 1899 год.</span></a>
      <a href="/photos/24/"><span class="Descr">Другой портрет, Тула.</span></a>''',
    'photos/23/': '''
      <div id="AdoptedText">Дом Учебный.<br>Литография. Москва.<a href="#">Вид</a></div>
      <div id="PaperText">Домъ Учебный.<br>Лит. Москва.</div>
      <a href="/photographs/11/">Тестов</a><a href="/organizations/88/">Фотоателье (1)</a><script>hidden</script>'''
}


pages['organizations/88/'] = pages['photographs/11/']


class Studio(unittest.TestCase):
    def setUp(self):
        self.log = []

        def fetch(path):
            self.log.append(path)
            return pages[path]

        self.patch = patch.dict(env, load=fetch)
        self.patch.start()
        self.addCleanup(self.patch.stop)

    def cli(self, *args, error=False):
        result = StringIO()
        with patch.object(sys, 'argv', ['studio.py', *args]), redirect_stdout(result), redirect_stderr(StringIO()):
            if error:
                with self.assertRaises(SystemExit) as caught:
                    s['main']()
                self.assertEqual(caught.exception.code, 2)
            else:
                s['main']()
        return result.getvalue()

    def test_exact(self):
        rows = s['entries'](pages['photographs/'], 'photographs')
        self.assertEqual(len(rows), 5)
        self.assertEqual(s['find'](rows, 'тестов', 'юдинъ'), {'11': 'Тестовъ Е., Юдин И.'})
        self.assertEqual(set(s['find'](rows, 'тестовъ')), {'11', '12'})
        self.assertFalse(s['find'](rows, 'Тест'))
        self.assertEqual(s['find'](rows, 'Тестов', 'Примеровых'), {})

    def test_forms(self):
        result = self.cli('--online', '--name', 'Тестов', '--forms')
        self.assertEqual(result.count('Возможная форма'), 1)
        self.assertNotIn('Тестовский', result)
        self.assertIn('Примеровых', self.cli('--online', '--name', 'Примеровы', '--forms'))
        self.assertIn('Тестовский', self.cli('--online', '--name', 'Тестовскаго', '--forms'))

    def test_titles(self):
        result = self.cli('--online', '--name', 'юдин', '--partner', 'Тестовъ', '--cards', '--title', 'Шуя')
        self.assertIn('/photos/23/', result)
        self.assertNotIn('/photos/24/', result)
        self.assertEqual(self.log, ['photographs/', 'photographs/11/'])
        self.assertEqual('', self.cli('--online', '--name', 'Юдин', '--cards', '--title', '1901'))
        self.cli('--online', '--name', 'Юдин', '--cards', '--profile', '13', error=True)

    def test_lines(self):
        result = self.cli('--online', '--photo', '23', '--fragment', 'дом')
        self.assertEqual(self.log, ['photos/23/'])
        self.assertIn('Домъ Учебный', result)
        self.assertIn('Дом Учебный', result)
        self.assertNotIn('Москва', result)
        self.assertNotIn('hidden', result)
        self.assertEqual('', self.cli('--online', '--photo', '23', '--fragment', 'учебный литография'))

    def test_org(self):
        result = self.cli('--online', '--photo', '23')
        self.assertIn('/organizations/88/', result)
        result = self.cli('--online', '--org', '88', '--title', 'Шуя')
        self.assertIn('/photos/23/', result)
        self.assertNotIn('/photos/24/', result)
        self.assertEqual(self.log, ['photos/23/', 'organizations/88/'])
        self.cli('--online', '--org', '88', '--partner', 'Тестов', error=True)

    def test_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'text.md'
            args = ['--online', '--save', str(path), '--name']
            self.assertEqual('', self.cli(*args, 'Ктонибудь'))
            self.assertFalse(path.exists())
            result = self.cli(*args, 'Примеровы', '--forms')
            self.assertIn('ghstudio', result)
            self.cli(*args, 'Тестов', error=True)
            self.assertEqual(path.read_text('utf8'), result)

    def test_invalid(self):
        for args in (['--name', 'Тестов'], ['--online', '--name', 'Те'],
                     ['--online', '--name', 'тестов', '--partner', 'тестовъ'],
                     ['--online', '--photo', '12', '--forms'],
                     ['--online', '--name', 'Тестов', '--save', 'out.htm']):
            self.cli(*args, error=True)
        self.assertFalse(self.log)
        for path in ('photos/1/?x', 'https://other.invalid/', 'photographs/../', 'photos/0/'):
            with self.assertRaises(ValueError):
                s['load'](path)
        with self.assertRaises(ValueError):
            s['entries']('<a href="/photos/23/">Bad layout</a>', 'photos')

    def test_limit(self):
        many = ''.join(f'<a href="/photographs/{i}/">Тестов</a>' for i in range(1, 6))
        with patch.dict(pages, {'photographs/': many}), self.assertRaises(ValueError):
            s['directory']('Тестов', cards=True)
        self.assertEqual(self.log, ['photographs/'])


if __name__ == '__main__':
    unittest.main()

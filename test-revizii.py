"""Run with python test-revizii.py [350-ukaz_2.pdf]. No network required."""
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import revizii as t

SOURCE = Path(sys.argv.pop(1)) if len(sys.argv) > 1 and sys.argv[1].endswith('.pdf') else None


class Unit(unittest.TestCase):
    def setUp(self):
        self.rows = [
            t.Record(4504, 180, 'III ревизия', 'Ефремовский', 'Ламская', 2, 976, '107-114 об.'),
            t.Record(2623, 110, 'II ревизия', 'Владимирский', 'Левино', 3, 609, '1-16'),
        ]

    def test_conflict(self):
        text = t.render(self.rows[:1])
        for item in ('opisi/350-ukaz_2.pdf#page=180', 'opis_2-1.pdf#page=140',
                     '1719', 'III ревизия', 'л. 107-114 об.', '№ 4504'):
            self.assertIn(item, text)
        self.assertIn('Какую дату', text)
        self.assertNotIn('Ламская', t.OFFER)

    def test_alternative(self):
        text = t.render(self.rows[1:])
        self.assertIn('оп. 3, д. 609', text)
        self.assertIn('opis_2-1.pdf#page=96', text)
        self.assertIn('К какой описи', text)
        self.assertIsNone(self.rows[1].guide())

    def test_catalog(self):
        self.assertEqual(len(set(t.CARDS.values())), 70)
        for link in t.CARDS.values():
            self.assertRegex(link, r'^[0-9]{14}/[0-9]{14}/$')
        for n, place, case, district, other, card in [
            (2553, 'Доброе', 162, 'Владимирский', 'Двинский', '10000002593014'),
            (2397, '', 4307, 'Кашинский', 'Ярославский', '10000006829014'),
        ]:
            row = t.Record(n, 107 if n == 2553 else 101, 'II ревизия' if n == 2553 else 'III ревизия',
                           district, place, 2, case, '1-17 об.' if n == 2553 else '69 - 70 об.')
            text = t.render([row])
            for term in (t.FUND, card, t.FORMS, t.TERMS, 'Уезды расходятся', other, district):
                self.assertIn(term, text)
            self.assertIn(other, t.request_text([row]))
        self.assertNotIn((3, 609), t.CARDS)
        self.assertIn('Сравнить с делом 609 из описи 2', t.catalog_link(self.rows[1]))
        self.assertIn('10000003048014/', t.catalog_link(self.rows[1]))

    def test_row_links(self):
        for offset in range(len(self.rows)):
            page = t.render(self.rows, offset=offset, limit=1)
            row = self.rows[offset]
            self.assertEqual(page.count('#stroka-'), 1)
            self.assertIn(f']({t.LOOKUP}&via=cli#stroka-{row.number})', page)
        self.assertEqual(t.render(self.rows).count('#stroka-'), 2)
        self.assertNotIn('#stroka-', t.render([]))

    def test_browser_links(self):
        for rows in (self.rows[:1], self.rows[1:], self.rows):
            text = t.render(rows)
            self.assertEqual(text.count('('+t.LOOKUP+')'), 1)
            self.assertEqual(text.count('('+t.OFFER+')'), 1)
            for value in ('4504', '2623', 'Ламская', 'Левино'):
                self.assertNotIn(value, t.LOOKUP + t.OFFER)
        self.assertEqual(t.LOOKUP, 'https://moya-rodoslovnaya.ru/revizskie-skazki-rgada.html?from=ghrgada')
        self.assertEqual(t.OFFER, 'https://moya-rodoslovnaya.ru/poisk-predkov.html?from=ghrgada&via=revision#sverka')
        self.assertNotIn(t.LOOKUP, t.render([]))

    def test_keys(self):
        self.assertEqual(t.key('Берёзово'), t.key('БЕРЕЗО ВО'))
        self.assertEqual(t.search(self.rows, 'ламская', 'Ефремовский уезд'), self.rows[:1])
        self.assertFalse(t.search(self.rows, 'Ламская', 'Владимирский'))
        self.assertFalse(t.search(self.rows, ref=(2, 609)))
        self.assertEqual(t.search(self.rows, 'Лев', contains=True), self.rows[1:])
        self.assertFalse(t.search(self.rows, 'Лев'))

    def test_revision(self):
        self.assertEqual(t.search(self.rows, place='Ламская', revision='3'), self.rows[:1])
        self.assertEqual(t.search(self.rows, row=4504, revision='1'), [])
        for kw in ({'stan': '...'}, {'revision': '4'}):
            with self.assertRaises(ValueError):
                t.search(self.rows, row=4504, **kw)

    def test_limits(self):
        for args in ({}, {'place': '...'}, {'place': 'ле', 'contains': True}):
            with self.assertRaises(ValueError):
                t.search(self.rows, **args)
        with self.assertRaises(ValueError):
            t.render(self.rows, 2)
        text = t.render(self.rows, limit=1)
        self.assertIn('--offset 1', text)
        self.assertIn('--row', text)
        self.assertNotIn('Левино', text)
        self.assertNotIn(t.OFFER, t.render([]))

    def test_local_rejects_changed_file(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(t, 'build_opener') as remote:
            file = Path(folder)/'copy.pdf'
            file.write_bytes(b'%PDF')
            with self.assertRaises(ValueError):
                t.read_source(file)
            remote.assert_not_called()


@unittest.skipUnless(SOURCE, 'Укажите файл 350-ukaz_2.pdf')
class Index(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch.object(t, 'build_opener') as remote:
            cls.rows = t.extract(t.read_source(SOURCE))
            remote.assert_not_called()

    def test_numbering(self):
        self.assertEqual(len(self.rows), 6195)
        self.assertEqual(len({r.district for r in self.rows}), 12)
        self.assertEqual(len({(r.inventory, r.case) for r in self.rows}), 70)
        for n in (2395, 2396, 4122, 4123):
            self.assertFalse(t.search(self.rows, row=n))
        self.assertEqual(t.search(self.rows, row=6199)[0].place, 'Борисовка')

    def test_stan(self):
        hits = t.search(self.rows, 'Покровское', 'Кашинский')
        self.assertEqual(len(hits), 21)
        self.assertEqual(len(t.search(hits, 'Покровское', revision='2')), 11)
        row, = t.search(hits, 'Покровское', stan='кочемской стан', revision='2', ref=(2, 1316))
        self.assertEqual((row.number, row.page, row.leaves), (5331, 200, '53 об-57 об'))
        self.assertEqual(row.guide(), ('2-1', 180, '1748'))
        self.assertIn('Кочемской', t.render([row]))
        self.assertEqual(len(t.search(hits, 'Покровское', stan='Нерехоцкий')), 7)
        self.assertEqual(len(t.search(hits, 'Покровское', stan='Нерехотский')), 10)
        self.assertEqual(sum(not r.stan for r in self.rows), 640)
        self.assertEqual(t.search(self.rows, row=160)[0].stan, '[текст не читается]')
        self.assertEqual(sum(r.census == t.REVISIONS['1710'] for r in self.rows), 153)

    def test_pokrovskoe(self):
        self.assertEqual(len(t.search(self.rows, 'Покровское')), 23)
        hit, = t.search(self.rows, 'Покровское', 'Нижегородский')
        self.assertEqual((hit.number, hit.page, hit.leaves), (4008, 164, '251 об.-255'))
        self.assertEqual(hit.guide(), ('2-2', 4, '1719'))
        self.assertEqual(len(t.search(self.rows, 'Медяны', 'Алатырский')), 62)

    def test_catalog_coverage(self):
        ids = {(r.inventory, r.case) for r in self.rows}
        self.assertEqual(ids - set(t.CARDS), {(3, 609)})
        self.assertEqual(set(t.CARDS) - ids, {(2, 609)})
        flagged = [r for r in self.rows if (r.inventory, r.case) in t.OTHER_DISTRICT]
        self.assertEqual(len(flagged), 23)
        self.assertEqual({r.district for r in flagged}, {'Кашинский', 'Владимирский'})
        self.assertEqual(sum('Сравнить с делом' in t.catalog_link(r) for r in self.rows), 13)

    def test_cases(self):
        self.assertEqual(len(t.search(self.rows, ref=(2, 976))), 168)
        self.assertEqual(len(t.search(self.rows, ref=(3, 609))), 13)
        self.assertEqual(len([r for r in self.rows if r.guide()]), 6182)
        self.assertEqual(t.search(self.rows, row=2400)[0].guide(), ('1-1', 12, '1710'))
        self.assertEqual(t.search(self.rows, row=4352)[0].leaves, '155-156')
        self.assertEqual(t.search(self.rows, row=2635)[0].leaves, '48 об.-52 об.(?)')
        self.assertEqual(t.search(self.rows, 'Ламская')[0].number, 4504)
        self.assertEqual(t.search(self.rows, 'Берёзовы Дубровы')[0].number, 2)


if __name__ == '__main__':
    unittest.main()

"""Find a settlement or reference in RGADA 350. Only the pinned public index is read."""
import argparse
from bisect import bisect_right
from dataclasses import dataclass
import hashlib
from http.client import HTTPException
from pathlib import Path
import re
import sys
import unicodedata
from urllib.request import build_opener, HTTPRedirectHandler, Request

BASE = 'https://rgada.info/opisi/350-'
INDEX = BASE + 'ukaz_2.pdf'
DIGEST = '6bd43224982c33db42587396bf4a6d4e76e91f6a5a7b6c13ec233312624924cf'
SIZE = 17870096
LOOKUP = 'https://moya-rodoslovnaya.ru/revizskie-skazki-rgada.html?from=ghrgada'
OFFER = 'https://moya-rodoslovnaya.ru/poisk-predkov.html?from=ghrgada&via=revision#sverka'
# Inventory 2. Case number -> page in part 1 or 2, dates of the whole volume.
CASES = {
    1: (6, '1719'), 162: (30, '1745'), 560: (90, '1722–1727'),
    561: (91, '[1722–1727]'), 606: (96, '1748'), 607: (96, '1748'),
    610: (96, '1748'), 611: (96, '1748'), 612: (96, '1748'),
    620: (97, '1762'), 621: (97, '1762'), 622: (97, '1762'),
    623: (97, '1762'), 624: (97, '1762'), 625: (97, '1762'),
    627: (97, '1762–1763'), 628: (97, '1762, 1768'), 629: (97, '1763–1767'),
    630: (98, '1762–1764'), 631: (98, '1762'), 633: (98, '1762–1764'),
    634: (98, '1763'), 635: (98, '1762–1764'), 636: (98, '1762'),
    637: (98, '1762'), 638: (98, 'после 1763'), 639: (98, '1763–1767'),
    640: (98, '1762'), 641: (98, '1762'), 642: (98, '1763'),
    643: (98, '1762'), 644: (98, '1763'), 645: (99, '1762'),
    646: (99, '1762'), 647: (99, '1762'), 648: (99, '1762'),
    976: (140, '1719'), 1314: (179, '1748'), 1315: (179, '1748'),
    1316: (180, '1748'), 1317: (180, '1762–1763'), 1318: (180, '1762–1764'),
    1319: (180, '1762–1764'), 1320: (180, '1762–1764'), 1321: (180, '1762–1765'),
    1322: (180, '1762–1765'), 1323: (180, '1762–1765'), 1324: (180, '1762–1766'),
    1325: (180, '1762–1766'), 1326: (180, '1762–1766'), 1327: (180, '1762–1766'),
    1328: (181, '1762–1767'), 1338: (181, '1762'), 1504: (202, '1748'),
    1552: (208, '1762–1763'), 1553: (208, '1762–1764'), 1760: (231, '1762'),
    1942: (4, '1719'), 1943: (4, '1719'), 1944: (4, '1719–1720'),
    1946: (4, '1719'), 1947: (4, '1719'), 1948: (4, '1719'),
    1949: (4, '1719'), 2452: (71, '1762–1764'), 2453: (71, '1762–1765'),
    3983: (289, '1767'), 4307: (333, '1762–1768'),
}


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read_source(local):
    if local is None:
        req = Request(INDEX, headers={'User-Agent': 'PoiskPredkov/1.0 RGADA index'})
        stream = build_opener(Direct).open(req, timeout=40)
    else:
        stream = local.open('rb')
    with stream:
        data = stream.read(SIZE + 1)
    if len(data) != SIZE or hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError('Файл отличается от проверенного указателя. Сверьте версию на сайте РГАДА.')
    return data


@dataclass(frozen=True)
class Record:
    number: int
    page: int
    census: str
    district: str
    place: str
    inventory: int
    case: int
    leaves: str
    stan: str = ''

    def guide(self):
        if self.inventory == 1 and self.case == 66:
            return '1-1', 12, '1710'
        if self.inventory == 2 and self.case in CASES:
            page, dates = CASES[self.case]
            return ('2-1' if self.case < 1942 else '2-2'), page, dates
        return None


def page_rows(page):
    lines = sorted({round(item['rect'].y0, 1) for item in page.get_drawings()
                    if item['rect'].width > 650 and item['rect'].height < 1})
    if page.number == 0:
        lines = lines[1:]  # header
    columns = [80.6, 123.1, 181, 246.6, 292.6, 327.1, 373.9, 421.4,
               486.6, 623.4, 643.1, 669.7, 689.7]
    cells = [[[] for _ in range(14)] for _ in lines[1:]]
    for x, y, x1, y1, word, *_ in page.get_text('words'):
        row = bisect_right(lines, (y+y1)/2) - 1
        if 0 <= row < len(cells):
            cells[row][bisect_right(columns, (x+x1)/2)].append((round(y, 1), x, word))
    for row in cells:
        yield [' '.join(w for _, _, w in sorted(c)) for c in row]


def extract(data):
    import pymupdf
    entries = []
    with pymupdf.open(stream=data, filetype='pdf') as doc:
        if len(doc) != 231:
            raise ValueError('Изменилось число страниц.')
        for page in doc:
            if page.number == 230:  # explanations
                break
            for r in page_rows(page):
                number, inventory, case = (int(r[i]) for i in (0, 10, 11))
                if not r[2] or r[12] or not r[13]:
                    raise ValueError('Не удалось выделить шифр, страница %d.' % (page.number+1))
                entries.append(Record(number, page.number+1, r[1], r[2], r[7],
                                      inventory, case, r[13], r[3]))
    if [r.number for r in entries] != [i for i in range(1, 6200) if i not in (2395, 2396, 4122, 4123)]:
        raise ValueError('Не совпала нумерация строк. Проверьте версию PyMuPDF.')
    if any(not r.guide() and (r.inventory, r.case) != (3, 609) for r in entries):
        raise ValueError('В таблице есть неожиданный шифр.')
    return entries


def key(value):
    # PDF wraps even single words. Keep the original text for inspection.
    value = unicodedata.normalize('NFC', value).casefold().replace('ё', 'е')
    return ''.join(re.findall('[а-я0-9a-z]+', value))


REVISIONS = {'1710': '1710 г.', '1': 'I ревизия', '2': 'II ревизия', '3': 'III ревизия'}


def search(records, place='', district='', ref=None, row=None, contains=False, stan='', revision=''):
    needle = key(place)
    area = key(re.sub(r'\s+уезд$', '', district.strip(), flags=re.I))
    region = key(re.sub(r'\s+стан$', '', stan.strip(), flags=re.I))
    if (stan and not region) or (revision and revision not in REVISIONS):
        raise ValueError('Проверьте название стана и номер ревизии.')
    if (place and not needle) or (district and not area) or not (needle or ref or row):
        raise ValueError('Укажите название селения, номер строки или шифр опись/дело.')
    if contains and len(needle) < 3:
        raise ValueError('Для поиска части названия введите хотя бы три буквы.')
    found = []
    for r in records:
        if area and key(r.district) != area:
            continue
        if region and key(r.stan) != region:
            continue
        if revision and r.census != REVISIONS[revision]:
            continue
        if row is not None and row != r.number:
            continue
        if ref and ref != (r.inventory, r.case):
            continue
        name = key(r.place)
        if needle and not (needle in name if contains else needle == name):
            continue
        found.append(r)
    return found


def request_text(hits):
    if len(hits) != 1:
        return ('Сначала выберите одну строку и повторите поиск с --row и её номером. '
                'В отчёте появится черновик запроса по выбранной записи.')
    r = hits[0]
    label = r.place or 'название пропущено'
    intro = (f'В указателе к фонду 350 на странице {r.page} в строке № {r.number} '
             f'({label}, {r.district} уезд) указан шифр РГАДА, ф. 350, оп. {r.inventory}, '
             f'д. {r.case}, л. {r.leaves}. ')
    if r.stan:
        intro += f'Графа «Стан» в указателе — {r.stan}. '
    if (r.inventory, r.case) == (3, 609):
        question = ('В описи 2 есть дело 609 по Гуской волости за 1748 год. '
                    'К какой описи относятся указанные листы?')
    elif (r.inventory, r.case) == (2, 976):
        question = ('В описи указан 1719 год, в указателе — III ревизия. '
                    'Какую дату и номер ревизии подтверждает само дело?')
    else:
        question = 'Подскажите, пожалуйста, действующий шифр и дату документа.'
    return (intro + question + ' Как посмотреть титульный лист и начало нужного раздела? '
            'Если услуга платная, прошу сначала сообщить стоимость и срок.')


def render(hits, offset=0, limit=20):
    if not hits:
        return 'В указателе нет совпадений по заданным условиям. Проверьте вариант названия и границы уезда.\n'
    if not 1 <= limit <= 100 or not 0 <= offset < len(hits):
        raise ValueError('Проверьте начало выборки и размер страницы (1–100).')
    chosen = hits[offset:offset+limit]
    result = ['# РГАДА · фонд 350', '',
              f'Строк по запросу — {len(hits)}. Показаны {offset+1}–{offset+len(chosen)}.',
              'В разных строках могут встречаться одноимённые селения или разные дворы одного села.',
              'Датировка относится ко всему делу. Состав семьи и родство проверяются по рукописи.', '']
    for r in chosen:
        place = r.place.replace('[', r'\[').replace(']', r'\]') or 'название пропущено'
        result.extend([f'## № {r.number} · {place} · {r.district} уезд', '',
                       f'- [Указатель, с. {r.page}]({INDEX}#page={r.page}) · {r.census}',
                       f'- РГАДА, ф. 350, оп. {r.inventory}, д. {r.case}, л. {r.leaves}'])
        result.append('- Графа «Стан» — ' + (r.stan or 'не заполнено'))
        guide = r.guide()
        if guide:
            part, page, years = guide
            result.append(f'- [Опись, с. {page}]({BASE}opis_{part}.pdf#page={page}) · {years}')
        if (r.inventory, r.case) == (2, 976):
            result.append('- **Расхождение.** Дело датировано 1719 годом. В указателе стоит III ревизия '
                          f'([1762–1767]({BASE}opis_2-1.pdf#page=4)). Уточните дату по титульному листу.')
        if (r.inventory, r.case) == (3, 609):
            result.append('- **Проверьте номер описи.** В указателе стоит оп. 3. '
                          f'[В описи 2, с. 96]({BASE}opis_2-1.pdf#page=96) есть дело 609 за 1748 год '
                          'по Гуской волости Владимирского уезда. Это версия для запроса в архив.')
        result.append('')
    if offset + limit < len(hits):
        result.extend([f'Продолжить с параметром --offset {offset+limit}.', ''])
    result.extend(['## Что спросить в архиве', '',
                   request_text(hits), '',
                   '## Задание для ИИ', '',
                   'Сравни строку указателя с описью. Выпиши расхождения и сохрани оба чтения. '
                   'По снимку отдели номер листа от номера изображения. Укажи дословно, кто назван '
                   'в выбранном дворе и как обозначено родство. Без снимка оставь этот вопрос открытым.', '',
                   f'[Открыть поиск на телефоне]({LOOKUP}). Введите номер строки из заголовка. '
                   'Название и номер не включены в ссылку.', '',
                   f'[Узнать цену и срок ручной сверки одной записи]({OFFER}). '
                   'Для оценки нужен фрагмент или ссылка. Стоимость согласуем заранее.', ''])
    return '\n'.join(result)


def main():
    parser = argparse.ArgumentParser(description='Поиск по указателю РГАДА, фонд 350.')
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--pdf', type=Path, help='Локальный файл 350-ukaz_2.pdf')
    group.add_argument('--online', action='store_true', help='Получить указатель с rgada.info (18 МБ)')
    parser.add_argument('--place', default='', help='Название без слов «село» и «деревня»')
    parser.add_argument('--district', default='', help='Уезд, например Кашинский')
    parser.add_argument('--stan', default='', help='Стан по указателю, например Кочемской')
    parser.add_argument('--revision', choices=REVISIONS, help='Номер ревизии или перепись 1710 года')
    parser.add_argument('--contains', action='store_true', help='Искать часть названия')
    parser.add_argument('--ref', help='Опись/дело, например 2/976')
    parser.add_argument('--row', type=int, help='Номер строки в указателе')
    parser.add_argument('--offset', type=int, default=0, help='Пропустить столько совпадений')
    parser.add_argument('--limit', type=int, default=20, help='Показать от 1 до 100 совпадений')
    parser.add_argument('--save', type=Path, help='Сохранить в новый Markdown')
    args = parser.parse_args()
    if args.ref is not None and not re.fullmatch('[123]/[1-9][0-9]{0,3}', args.ref):
        parser.error('Нужны номер описи и номер дела через косую черту.')
    if args.save and args.save.suffix.lower() != '.md':
        parser.error('Для отчёта укажите новый файл с расширением .md')
    ref = tuple(map(int, args.ref.split('/'))) if args.ref else None
    def select(data):
        return search(data, args.place, args.district, ref, args.row, args.contains, args.stan, args.revision or '')
    try:
        select([])  # validate before contacting the archive
        hits = select(extract(read_source(args.pdf)))
        text = render(hits, args.offset, args.limit)
        if hits and args.save:
            with args.save.open('x', encoding='utf-8', newline='\n') as f:
                f.write(text)
        sys.stdout.buffer.write(text.encode('utf-8'))
    except FileExistsError:
        parser.error('Файл уже существует. Выберите другое имя.')
    except ImportError:
        parser.error('Установите PyMuPDF по инструкции revizii.md.')
    except (OSError, ValueError, HTTPException, RuntimeError) as err:
        parser.error(str(err))


if __name__ == '__main__':
    main()

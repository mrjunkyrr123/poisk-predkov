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


# Explicit links from the public inventory, not inferred from consecutive case numbers.
FUND = 'https://online.archives.ru/guide/10000000001014/10000000297014/'
TERMS = 'https://online.archives.ru/services/predostavlenie-udalennogo-dostupa/'
FORMS = 'https://rgada.info/index.php?page=23'
CARDS = {
    (1, 66): '10000005244014/10000001954014/',
    (2, 1): '10000003363014/10000002420014/',
    (2, 162): '10000003363014/10000002593014/',
    (2, 560): '10000003363014/10000002999014/',
    (2, 561): '10000003363014/10000003000014/',
    (2, 606): '10000003363014/10000003045014/',
    (2, 607): '10000003363014/10000003046014/',
    (2, 609): '10000003363014/10000003048014/',
    (2, 610): '10000003363014/10000003049014/',
    (2, 611): '10000003363014/10000003050014/',
    (2, 612): '10000003363014/10000003051014/',
    (2, 620): '10000003363014/10000003059014/',
    (2, 621): '10000003363014/10000003060014/',
    (2, 622): '10000003363014/10000003061014/',
    (2, 623): '10000003363014/10000003062014/',
    (2, 624): '10000003363014/10000003063014/',
    (2, 625): '10000003363014/10000003064014/',
    (2, 627): '10000003363014/10000003066014/',
    (2, 628): '10000003363014/10000003067014/',
    (2, 629): '10000003363014/10000003068014/',
    (2, 630): '10000003363014/10000003069014/',
    (2, 631): '10000003363014/10000003070014/',
    (2, 633): '10000003363014/10000003072014/',
    (2, 634): '10000003363014/10000003073014/',
    (2, 635): '10000003363014/10000003074014/',
    (2, 636): '10000003363014/10000003075014/',
    (2, 637): '10000003363014/10000003076014/',
    (2, 638): '10000003363014/10000003077014/',
    (2, 639): '10000003363014/10000003078014/',
    (2, 640): '10000003363014/10000003079014/',
    (2, 641): '10000003363014/10000003080014/',
    (2, 642): '10000003363014/10000003081014/',
    (2, 643): '10000003363014/10000003082014/',
    (2, 644): '10000003363014/10000003083014/',
    (2, 645): '10000003363014/10000003084014/',
    (2, 646): '10000003363014/10000003085014/',
    (2, 647): '10000003363014/10000003086014/',
    (2, 648): '10000003363014/10000003087014/',
    (2, 976): '10000003363014/10000003422014/',
    (2, 1314): '10000003363014/10000003766014/',
    (2, 1315): '10000003363014/10000003767014/',
    (2, 1316): '10000003363014/10000003768014/',
    (2, 1317): '10000003363014/10000003769014/',
    (2, 1318): '10000003363014/10000003770014/',
    (2, 1319): '10000003363014/10000003771014/',
    (2, 1320): '10000003363014/10000003772014/',
    (2, 1321): '10000003363014/10000003773014/',
    (2, 1322): '10000003363014/10000003774014/',
    (2, 1323): '10000003363014/10000003775014/',
    (2, 1324): '10000003363014/10000003776014/',
    (2, 1325): '10000003363014/10000003777014/',
    (2, 1326): '10000003363014/10000003778014/',
    (2, 1327): '10000003363014/10000003779014/',
    (2, 1328): '10000003363014/10000003780014/',
    (2, 1338): '10000003363014/10000003790014/',
    (2, 1504): '10000003363014/10000003959014/',
    (2, 1552): '10000003363014/10000004007014/',
    (2, 1553): '10000003363014/10000004008014/',
    (2, 1760): '10000003363014/10000004219014/',
    (2, 1942): '10000003364014/10000004409014/',
    (2, 1943): '10000003364014/10000004410014/',
    (2, 1944): '10000003364014/10000004411014/',
    (2, 1946): '10000003364014/10000004413014/',
    (2, 1947): '10000003364014/10000004414014/',
    (2, 1948): '10000003364014/10000004415014/',
    (2, 1949): '10000003364014/10000004416014/',
    (2, 2452): '10000003364014/10000004933014/',
    (2, 2453): '10000003364014/10000004934014/',
    (2, 3983): '10000003364014/10000006488014/',
    (2, 4307): '10000003364014/10000006829014/',
}
OTHER_DISTRICT = {(2, 162): 'Двинский', (2, 4307): 'Ярославский'}


def catalog_link(record):
    ref = record.inventory, record.case
    candidate = ref == (3, 609)
    path = CARDS.get((2, 609) if candidate else ref)
    if not path:
        return f'[Фонд 350 в ГИС УИАД]({FUND})'
    label = ('Сравнить с делом 609 из описи 2' if candidate else
             'Сравнить уезд в карточке дела' if ref in OTHER_DISTRICT else
             'Карточка дела в ГИС УИАД')
    return f'[{label}]({FUND}{path})'


def request_text(hits):
    if len(hits) != 1:
        return ('Сначала выберите одну строку и повторите поиск с --row и её номером. '
                'В отчёте появится черновик запроса по выбранной записи.')
    r = hits[0]
    label = r.place or 'название пропущено'
    intro = (f'В указателе к фонду 350 на странице {r.page} в строке № {r.number} '
             f'({label}, {r.district} уезд) указан шифр РГАДА, ф. 350, оп. {r.inventory}, '
             f'д. {r.case}, л. {r.leaves.rstrip(".")}. ')
    if r.stan:
        intro += f'Графа «Стан» в указателе — {r.stan}. '
    district = OTHER_DISTRICT.get((r.inventory, r.case))
    if district:
        question = (f'В указателе указан {r.district} уезд, в описи и каталоге — {district}. '
                    'Какое дело и какие листы относятся к этой строке указателя?')
    elif (r.inventory, r.case) == (3, 609):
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
        result.append('- ' + catalog_link(r))
        result.append(f'- [Открыть строку № {r.number} и запрос в архив]({LOOKUP}&via=cli#stroka-{r.number})')
        district = OTHER_DISTRICT.get((r.inventory, r.case))
        if district:
            result.append(f'- **Уезды расходятся.** В указателе указан {r.district} уезд, '
                          f'в описи и каталоге — {district}. Перед заказом уточните шифр в РГАДА.')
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
    result.extend(['## Как посмотреть дело', '',
                   'Описание в ГИС УИАД открывается бесплатно. Уточните, есть ли снимки. '
                   f'Для удалённого просмотра копий нужны регистрация и оплата. [Условия доступа]({TERMS})', '',
                   'В заявлении на копирование укажите листы подлинника. Номера кадров могут отличаться. '
                   'При отправке по электронной почте архив просит изображение заявления с собственноручной подписью. '
                   f'[Формы и контакты РГАДА]({FORMS})', '',
                   '## Что спросить в архиве', '',
                   request_text(hits), '',
                   '## Задание для ИИ', '',
                   'Сравни строку указателя с описью. Выпиши расхождения и сохрани оба чтения. '
                   'По снимку отдели номер листа от номера изображения. Укажи дословно, кто назван '
                   'в выбранном дворе и как обозначено родство. Без снимка оставь этот вопрос открытым.', '',
                   f'[Открыть поиск на телефоне]({LOOKUP}). Если ссылка у дела не открывается, '
                   'введите номер строки из заголовка.', '',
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

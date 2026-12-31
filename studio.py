"""Look up a photo studio in the public HisDoc directory. Python 3.9+, stdlib."""
import argparse
from html.parser import HTMLParser
from http.client import HTTPException
from pathlib import Path
import re
import unicodedata
from urllib.request import build_opener, HTTPRedirectHandler, Request

SITE = 'https://www.hisdoc.ru/'
OFFER = 'https://moya-rodoslovnaya.ru/poisk-predkov.html?from=ghstudio&via=imprint#sverka'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def load(path):
    if not re.fullmatch(r'photographs/(?:[1-9][0-9]{0,7}/)?|(?:photos|organizations)/[1-9][0-9]{0,7}/', path):
        raise ValueError('Неверный номер раздела или снимка.')
    req = Request(SITE + path, headers={'User-Agent': 'PoiskPredkov/1.0 (directory lookup)'})
    with build_opener(NoRedirect).open(req, timeout=15) as response:
        data = response.read(1048577)
        if response.status != 200 or len(data) > 1048576 or response.headers.get_content_type() != 'text/html':
            raise ValueError('Источник вернул неожиданный ответ.')
    return data.decode('utf-8-sig')


def clean(value):
    return ' '.join(''.join(' ' if unicodedata.category(c).startswith('C') else c for c in value).split())


def tokens(value):
    text = unicodedata.normalize('NFC', value).lower().translate(str.maketrans('ёѣіѳ', 'ееиф'))
    return re.findall(r'[^\W_]+', re.sub(r'ъ\b', '', text))


def query(value, label=False):
    key = tokens(value)
    if (len(value) > 85 or not any(len(k) >= 3 for k in key)
            or label and (len(key) != 1 or not key[0].isalpha())):
        raise ValueError('Укажите одно слово от трёх букв без инициалов. Для фрагмента нужны хотя бы три знака в одном слове.')
    return key


def contains(text, key):
    parts = tokens(text)
    return any(parts[i:i+len(key)] == key for i in range(len(parts)))


class Source(HTMLParser):
    """Read only fixed relative links or transcription panels."""
    def __init__(self, html):
        super().__init__()
        self.links = {'photographs': {}, 'photos': {}, 'organizations': {}}
        self.lines = {'AdoptedText': [], 'PaperText': []}
        self.active = self.panel = self.span = None
        self.buffer = []
        self.feed(html)
        self.close()
        self.flush()

    def flush(self):
        if self.panel and self.buffer:
            text = clean(''.join(self.buffer))
            if text:
                self.lines[self.panel].append(text)
        self.buffer = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'div' and values.get('id') in self.lines:
            self.panel = values['id']
        elif tag == 'br':
            self.flush()
        elif tag == 'a':
            self.flush()
            self.panel = self.active = self.span = None
            m = re.fullmatch(r'/(photographs|photos|organizations)/([1-9][0-9]{0,7})/', values.get('href') or '')
            if m:
                self.active = m.groups()
        elif tag == 'span':
            self.span = values.get('class')

    def handle_data(self, data):
        if self.panel or (self.active and
             (self.active[0] in ('photographs', 'organizations') and self.span is None or
              self.active[0] == 'photos' and self.span == 'Descr')):
            self.buffer.append(data)

    def handle_endtag(self, tag):
        if tag == 'span':
            self.span = None
        elif tag == 'div' and self.panel:
            self.flush()
            self.panel = None
        elif tag == 'a' and self.active:
            group, number = self.active
            name = clean(''.join(self.buffer))
            if name:
                self.links[group][number] = name
            self.active = None
            self.flush()


def entries(html, group):
    rows = Source(html).links[group]
    if not rows:
        raise ValueError('Не удалось прочитать список. Откройте указатель вручную.')
    return rows


def spellings(word):
    # A clue to check, never an identity. Keep both readings of -ова.
    yield word
    if len(word) >= 5:
        for ending, replacement in (('ов', 'ова'), ('ев', 'ева'), ('ин', 'ина'),
                                    ('овы', 'овых'), ('евы', 'евых'), ('ины', 'иных'),
                                    ('ский', 'ского'), ('ский', 'скаго'), ('цкий', 'цкого'),
                                    ('цкий', 'цкаго'), ('ая', 'ой')):
            if word.endswith(ending):
                yield word[:-len(ending)] + replacement
            if word.endswith(replacement):
                yield word[:-len(replacement)] + ending


def find(rows, first, partner=None, forms=False):
    keys = [query(name, True)[0] for name in (first, partner) if name is not None]
    choices = [set(spellings(k)) if forms else {k} for k in keys]
    if len(keys) == 2 and choices[0] & choices[1]:
        raise ValueError('Укажите разные фамилии.')
    return {i: title for i, title in rows.items() if all(key.intersection(tokens(title)) for key in choices)}


def link(group, number, name):
    escaped = re.sub(r'([\\\[\]<>*_~\x60&!])', r'\\\1', name)
    return f'[{escaped}]({SITE}{group}/{number}/)'


def directory(name, partner=None, cards=False, profile=None, title=None, forms=False):
    find({}, name, partner, forms)
    key = query(title) if title is not None else None
    rows = entries(load('photographs/'), 'photographs')
    exact = find(rows, name, partner)
    hits = find(rows, name, partner, forms)
    if profile:
        if profile not in hits:
            raise ValueError('Номер раздела не соответствует запросу.')
        hits = {profile: hits[profile]}
    if cards and len(hits) > 3:
        raise ValueError('Уточните раздел через --profile. Сначала выполните поиск без --cards.')
    out = []
    for number, name in hits.items():
        photos = []
        if cards:
            labels = entries(load(f'photographs/{number}/'), 'photos')
            photos = [link('photos', i, t) for i, t in labels.items() if not key or contains(t, key)]
            if not photos:
                continue
        out.extend(['', f'## № {number} · ' + link('photographs', number, name)])
        if number not in exact:
            out += ['', 'Возможная форма фамилии. Сверьте окончание, пол и инициалы.']
        if cards:
            out.extend(['', 'По заголовкам на первой странице раздела', ''])
            out.extend('- ' + item for item in photos)
    if not out:
        return []
    return [f'# Фотографы и ателье · всего в указателе {len(rows)}', '',
            f'[Указатель коллекции «История России в документах»]({SITE}photographs/)', '',
            'Совпали слова в названии раздела. Сверьте инициалы и адрес на бланке. '
            'Название раздела не устанавливает место съёмки.'] + out


def photo(number, fragment=None):
    key = query(fragment) if fragment is not None else None
    source = Source(load(f'photos/{number}/'))
    if not any(source.lines.values()):
        raise ValueError('Нет доступной расшифровки. Проверьте снимок в коллекции.')
    out = ['# ' + link('photos', number, 'Снимок № ' + number), '',
           'Расшифровка из коллекции «История России в документах». Сверьте с изображением. '
           'Город литографии может отличаться от города ателье.']
    for i, name in source.links['photographs'].items():
        out += ['', 'Раздел фотографа · ' + link('photographs', i, name)]
    if source.links['organizations']:
        out += ['', '## Организации по указателю', '',
                'Роль каждой организации проверьте по надписи. Встречаются и ателье, и литографии.', '']
        out.extend('- № ' + i + ' · ' + link('organizations', i, name)
                   for i, name in source.links['organizations'].items())
    printed = False
    for panel, label in [('PaperText', 'Исходное написание'), ('AdoptedText', 'Современное написание')]:
        lines = [line for line in source.lines[panel] if not key or contains(line, key)]
        if lines:
            printed = True
            out += ['', '## ' + label, '']
            out.extend('    ' + line for line in lines)
    return out if printed else []


def organization(number, title=None):
    key = query(title) if title is not None else None
    photos = entries(load(f'organizations/{number}/'), 'photos')
    matches = [link('photos', i, t) for i, t in photos.items() if not key or contains(t, key)]
    if not matches:
        return []
    return ['# ' + link('organizations', number, 'Организация № ' + number), '',
            'Снимки с первой страницы раздела в коллекции «История России в документах». '
            'Упоминание организации не доказывает авторство.', ''] + ['- ' + item for item in matches]


def main():
    parser = argparse.ArgumentParser(description='Поиск по указателю фотографов HisDoc. Загружаются только страницы с текстом.')
    parser.add_argument('--online', required=True, action='store_true', help='разрешить обращение к www.hisdoc.ru')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--name', help='одно слово из названия ателье или фамилия фотографа')
    mode.add_argument('--org', help='номер организации на карточке снимка')
    mode.add_argument('--photo', help='номер снимка из ссылки /photos/')
    parser.add_argument('--forms', action='store_true', help='проверить отдельные падежные варианты фамилии')
    parser.add_argument('--partner', help='второе слово в том же названии')
    parser.add_argument('--cards', action='store_true', help='показать ссылки на снимки максимум из трёх разделов')
    parser.add_argument('--profile', help='вместе с --cards выбрать раздел фотографа по номеру')
    parser.add_argument('--title', help='фрагмент заголовка снимка для --cards или --org')
    parser.add_argument('--fragment', help='оставить строки с фрагментом в расшифровке --photo')
    parser.add_argument('--save', type=Path, help='записать результат в новый файл .md')
    args = parser.parse_args()
    if args.name is None and (args.forms or args.cards or args.partner is not None):
        parser.error('Для --forms, --partner и --cards нужно --name.')
    if args.fragment is not None and args.photo is None:
        parser.error('Для --fragment нужен --photo.')
    if not args.cards and args.profile is not None:
        parser.error('Для --profile нужен --cards.')
    if args.title is not None and not args.cards and args.org is None:
        parser.error('Для --title нужен --cards или --org.')
    if args.save and args.save.suffix.lower() != '.md':
        parser.error('Укажите новый файл .md.')
    if args.profile is not None and not re.fullmatch('[1-9][0-9]{0,7}', args.profile):
        parser.error('Нужен номер раздела.')
    try:
        if args.photo is not None:
            lines = photo(args.photo, args.fragment)
        elif args.org is not None:
            lines = organization(args.org, args.title)
        else:
            lines = directory(args.name, args.partner, args.cards, args.profile, args.title, args.forms)
        if not lines:
            return
        lines += ['', f'[Узнать цену ручной сверки надписи]({OFFER})', '']
        report = '\n'.join(lines)
        if args.save:
            with args.save.open('x', encoding='utf8') as output:
                output.write(report)
        print(report, end='')
    except FileExistsError:
        parser.error('Файл уже существует. Выберите другое имя.')
    except (OSError, ValueError, HTTPException) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()

"""Two marks on one photographic mount. No image upload, OCR, network or external packages."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import re
import sys
import unicodedata

DATA = Path(__file__).resolve().parents[1] / 'references' / 'photos.json'
SITE = 'https://moya-rodoslovnaya.ru/'
SOURCE = 'ghstudio'
SCOPE = ('54 описания из 15 городов по коллекции «История России в документах». Сверьте обе стороны своего снимка. '
         'Адрес ателье не доказывает место съёмки или проживания семьи. Имя дарителя не определяет, кто на портрете.')
ROLES = {'фотограф': 'Ателье', 'фотография': 'Ателье', 'фотографа': 'Ателье',
         'ателье': 'Ателье', 'фотоателье': 'Ателье', 'литография': 'Литография',
         'лит': 'Литография', 'от': 'Дарственная', 'бывшая': 'Прежнее', 'быв': 'Прежнее'}
FOLD = str.maketrans('ёѣіѳ', 'ееиф')


def words(text):
    if not isinstance(text, str) or not text.strip() or len(text) > 100:
        raise ValueError('Укажите от 1 до 100 знаков на поле.')
    text = unicodedata.normalize('NFC', text).lower().translate(FOLD)
    return re.findall(r'[^\W_]+', re.sub(r'ъ(?![^\W\d_])', '', text))


def label(text):
    tokens = words(text)
    role = ''
    if tokens and tokens[0] in ROLES:
        role = ROLES[tokens.pop(0)]
    initials = ''
    while tokens and len(tokens[0]) == 1:
        initials += tokens.pop(0)
    if not initials:
        while tokens and len(tokens[-1]) == 1:
            initials = tokens.pop() + initials
    if not tokens or len(initials) > 2 or not (initials + ''.join(tokens)).isalpha():
        raise ValueError('Для каждой надписи укажите одну фамилию или название ателье. Можно с инициалами.')
    return role, initials, ['рембрандт'] if tokens == ['rembrandt'] else tokens


def matches(clue, entry):
    role, initials, tokens = clue
    _, forms, letters, kind = entry
    return (kind.startswith(role) and
            any(t.lower().translate(FOLD).startswith(initials) for t in letters.split('|')) and
            any(words(alias) == tokens for alias in forms.split('|')))


STUDIO_PHONES = {19427: '3939', 19513: '3939', 22490: '660', 26306: '22120', 24544: '1700'}


def split_street(text):
    if text is None:
        return [], ''
    if not isinstance(text, str) or not text.strip() or len(text) > 100:
        raise ValueError('Укажите адрес или телефон с бланка.')
    text = re.sub('[–—‑−‐]', '-', text.strip().lower())
    match = re.search(r'(?:^|[\s,;])(?:телефонъ?|тел\.?|telefon|tel\.?)\s*№?\s*(\d{1,5}(?:\s*-\s*\d{1,3})?)(?=$|[\s,;.])', text)
    if match:
        rest = text[:match.start()] + ' ' + text[match.end():]
        return address_keys(rest.strip()) if rest.strip() else [], re.sub(r'\D', '', match[1])
    if re.fullmatch(r'\d{2,3}\s*-\s*\d{2}', text):
        return [], re.sub(r'\D', '', text)
    return address_keys(text), ''


def address_keys(text):
    return [re.sub(r'(ск|н)(ая|ой|ую)$', r'\1', t) for t in ('земельного' if x == 'земельнаго' else 'кантакузиных' if x == 'контакузиных' else x for x in words(text))
            if t not in ('ул', 'улица', 'дом', 'д', 'пл', 'г', 'город')]


@lru_cache(maxsize=1)
def _load():
    return json.loads(DATA.read_text('utf8'))


def city_and_street(keys):
    """Match full names at either end of the address, never the printer's location."""
    for city in dict.fromkeys(c for row in _load() for c in row[1].split(' или ')):
        parts = words(city)
        if keys[:len(parts)] == parts:
            return city, keys[len(parts):]
        if keys[-len(parts):] == parts:
            return city, keys[:-len(parts)]
    return '', keys


def search(mark=None, second=None, street=None):
    if second is not None and mark is None:
        raise ValueError('Вторую надпись укажите вместе с первой.')
    clues = [label(s) for s in (mark, second) if s is not None]
    keys, phone = split_street(street)
    wanted_city, keys = city_and_street(keys)
    if (street is not None and ((not keys and not phone and not wanted_city) or any(k.isalpha() and len(k) < 2 for k in keys))
            or not clues and not wanted_city and not phone and not any(len(k) >= 4 and k.isalpha() for k in keys)):
        raise ValueError('Нужна фамилия или хотя бы четыре буквы адреса ателье.')
    if len(clues) == 2 and clues[0] == clues[1]:
        raise ValueError('Повтор одной надписи не даёт второго признака.')
    results = []
    for number, city, place, note, entries in _load():
        if phone and STUDIO_PHONES.get(number) != phone:
            continue
        # Keep each branch address together, even on a shared mount.
        if wanted_city and wanted_city not in city.split(' или '):
            continue
        locations = place.split(' / ') if place else []
        matching = []
        if keys or (wanted_city and ' или ' in city):
            for part in locations:
                if wanted_city and ' или ' in city and part.split(' · ')[0] != wanted_city:
                    continue
                address = address_keys(part)
                if all(any((word == key if any(c.isdigit() for c in key) else word.startswith(key))
                           for word in address) for key in keys):
                    matching.append(part)
            if not matching:
                continue
        indices = [[i for i, entry in enumerate(entries) if matches(clue, entry)] for clue in clues]
        if not all(indices):
            continue
        # Both labels must occur on this very card, in distinct entries.
        if len(indices) == 2 and not any(i != j for i in indices[0] for j in indices[1]):
            continue
        marks = [{'name': row[0], 'role': row[3], 'matched': any(i in group for group in indices)}
                 for i, row in enumerate(entries)]
        results.append({'id': number, 'url': f'https://www.hisdoc.ru/photos/{number}/',
                        'studio': '«Рембрандт» И. И. Попова' if any(r[3] == 'Ателье · фотограф' for r in entries) else ' и '.join(r[0] for r in entries if r[3] == 'Ателье'),
                        'studio_city': city, 'address': place, 'matched_addresses': matching,
                        'marks': marks, 'note': note, 'address_filter': bool(matching)})
    return results


def report(rows):
    if not rows:
        return ''
    lines = ['# Надписи на старой фотографии', '', SCOPE, '']
    for row in rows:
        lines += [f"## {row['studio_city']} · {row['studio']}", '']
        if row['address']:
            lines += ['Адрес на бланке · ' + row['address'], '']
            if row['address_filter']:
                lines += ['Совпал адрес · ' + ' / '.join(row['matched_addresses']), '']
        for m in row['marks']:
            prefix = '**Совпало** · ' if m['matched'] else ''
            lines.append(f"- {prefix}{m['name']} · {m['role']}")
        lines += ['', row['note'], '', f"[Снимок и расшифровка № {row['id']}]({row['url']})", '']
    lines += ['## Следующая проверка', '',
              'Сравните инициалы и адрес на бланке. Отдельно запишите, кто кому подарил снимок. '
              'Дата посвящения может отличаться от даты съёмки.', '',
              f'[Пример разбора]({SITE}assets/orlov-photo.md) · '
              f'[Узнать цену ручной сверки надписи]({SITE}poisk-predkov.html?from={SOURCE}&via=imprint#sverka)', '']
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=SCOPE, allow_abbrev=False)
    parser.add_argument('--mark', help='Например, Орловъ')
    parser.add_argument('--second', help='Другая надпись на том же бланке, например Боруцкого')
    parser.add_argument('--street', help='Город, адрес или телефон ателье, например Шуя, Миллионная')
    parser.add_argument('--save', type=Path, help='Новый отчёт .md только при наличии совпадения')
    args = parser.parse_args()
    try:
        if args.save and args.save.suffix.lower() != '.md':
            raise ValueError('Укажите новый файл с расширением .md.')
        md = report(search(args.mark, args.second, args.street))
        if not md:
            return
        if args.save:
            with args.save.open('x', encoding='utf8', newline='\n') as f:
                f.write(md)
        else:
            sys.stdout.buffer.write(md.encode('utf8'))
    except ValueError as exc:
        parser.error(str(exc))
    except FileExistsError:
        parser.error('Укажите новое имя файла.')
    except OSError:
        parser.error('Проверьте доступность папки и файлов указателя.')


if __name__ == '__main__':
    main()

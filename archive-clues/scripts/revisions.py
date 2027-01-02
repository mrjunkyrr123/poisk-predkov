"""Lookup in RGADA fund 350. No network, local documents or external packages."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import re
import unicodedata

SCOPE = ('РГАДА, фонд 350. Географический указатель к части дел, 12 уездов. '
         'Дата относится ко всему делу. Титул и листы нужно проверить отдельно. '
         'Название селения не устанавливает присутствие человека или родство. '
         'Ссылка check открывает строку и необязательный запрос цены сверки снимка.')
CHECK = 'https://moya-rodoslovnaya.ru/revizskie-skazki-rgada.html?from=ghrgada&via=link#stroka-'
REVISIONS = {'1710': '1710', '1': 'I', '2': 'II', '3': 'III', 'I': 'I', 'II': 'II', 'III': 'III'}


def key(s):
    folded = unicodedata.normalize('NFC', s).casefold().replace('ё', 'е')
    return ''.join(re.findall('[а-я0-9a-z]+', folded))


def variants(label):
    normal = key(label)
    if not normal:
        return {}
    options = {normal: 'exact'}
    head, _, tail = label.partition('(')
    if tail and len(key(head)) >= 3:
        options.setdefault(key(head), 'qualified')
        alt = tail.rstrip(') ').strip()
        if '?' not in tail and re.fullmatch('[А-ЯЁ][а-яёА-ЯЁ -]{2,}', alt):
            options.setdefault(key(alt), 'parentheses')
    return options


@lru_cache(maxsize=1)
def index():
    path = Path(__file__).resolve().parents[1] / 'references/rgada.json'
    data = json.loads(path.read_bytes())
    grouped = {}
    for entry in data['entries']:
        for k, kind in variants(entry[2]).items():
            grouped.setdefault(k, []).append((kind, entry))
    return data, grouped


def search(place='', district='', stan='', revision='', reference='', row=''):
    if not (place or reference or row):
        raise ValueError('Укажите селение, опись/дело или номер строки указателя.')
    if reference and not re.fullmatch(r'[1-3]/[1-9][0-9]{0,3}', reference):
        raise ValueError('Укажите опись/дело, например 2/1949.')
    if row and not re.fullmatch(r'[1-9][0-9]{0,3}', row):
        raise ValueError('Нужен номер строки указателя.')
    if revision and revision not in REVISIONS:
        raise ValueError('Укажите 1710, 1, 2 или 3.')
    area = key(re.sub(r'\s+уезд$', '', district.strip(), flags=re.I))
    region = key(re.sub(r'\s+стан$', '', stan.strip(), flags=re.I))
    if (place and not key(place)) or (district and not area) or (stan and not region):
        raise ValueError('Проверьте написание селения, уезда и стана.')
    data, grouped = index()
    candidates = grouped.get(key(place), ()) if place else (('reference', e) for e in data['entries'])
    found = []
    for kind, entry in candidates:
        n, page, label, d, s, census, ref, leaves = entry
        if row and n != int(row) or reference and ref != reference:
            continue
        if revision and REVISIONS[revision] != census:
            continue
        if area and key(data['districts'][d]) != area or region and key(data['stans'][s]) != region:
            continue
        found.append((kind, entry))
    return sorted(found, key=lambda hit: (hit[0] in ('qualified', 'parentheses'), hit[1][0]))


def suggestion(place='', **filters):
    """Offer a second query, never turn an inflected word into evidence."""
    folded = unicodedata.normalize('NFC', place).strip().lower().translate(str.maketrans('ѣіё', 'еие'))
    m = re.fullmatch(r'(?:(?:изъ?\s+)?сел(?:а|ьца)\s+|(?:въ?\s+)?сел(?:е|ьце)\s+|'
                     r'(?:село|сельцо)\s+)?([а-я-]{3,})', folded)
    if not m:
        return None
    name = re.sub(r'(ск|цк)(?:аго|ого|омъ?)$', r'\1ое', m[1]).removesuffix('ъ')
    if key(name) == key(place):
        return None
    exact = [entry for kind, entry in search(place=name, **filters) if kind == 'exact']
    label = next((e[2] for e in exact if re.fullmatch('[А-ЯЁ][а-яё]{2,}(?:-[А-ЯЁ][а-яё]+)?', e[2])), None)
    if label:
        return dict(place=label, exact_count=len(exact),
                    note='Это вариант названия. Сверьте уезд и графу документа. '
                         'Для проверки повторите поиск с этим названием и теми же фильтрами.')


def describe(hit):
    data, _ = index()
    kind, (n, page, label, d, s, census, ref, leaves) = hit
    guide, path, conflict = data['cases'][ref]
    inventory, case = ref.split('/')
    out = dict(row=n, place=label or None, match=kind, district=data['districts'][d],
               stan=data['stans'][s] or None, revision=census, reference=ref, leaves=leaves,
               citation=f'РГАДА, ф. 350, оп. {inventory}, д. {case}, л. {leaves}',
               index_page=page, index_url=data['pdf']+'#page='+str(page), check=CHECK+str(n))
    warnings = []
    if not label:
        warnings.append('Проверьте отсылку или пропуск в указателе. Название не подставлено.')
    if kind in ('qualified', 'parentheses'):
        warnings.append('Совпадение по части названия. Проверьте помету в скобках.')
    if guide:
        part, p, dates = guide
        out.update(case_dates=dates, inventory_url=f'https://rgada.info/opisi/350-opis_{part}.pdf#page={p}')
    if path:
        out['catalog'] = data['fund'] + path
    if conflict:
        warnings.append('В карточке дела другой уезд — '+conflict+'. До заказа уточните шифр в архиве.')
    if ref == '3/609':
        warnings.append('В указателе опись 3. Дело 609 описи 2 только для сравнения. Запросите подтверждение.')
        out['possible_catalog'] = data['fund'] + data['comparison']
    if warnings:
        out['warnings'] = warnings
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=SCOPE)
    parser.add_argument('place', nargs='?', default='', help='Название без слова «деревня»')
    for name in ('district', 'stan', 'revision', 'reference', 'row'):
        parser.add_argument('--'+name, default='')
    args = vars(parser.parse_args())
    try:
        hits = search(**args)
    except ValueError as exc:
        parser.error(str(exc))
    if not hits:
        option = suggestion(**args)
        if option:
            print(f"Проверить «{option['place']}» · точных совпадений по варианту {option['exact_count']}.")
            print(option['note'])
    if hits:
        print('# РГАДА · фонд 350\n\n'+SCOPE.split('Ссылка check')[0].strip())
        print('\nСтрок в подборке —', len(hits))
        for hit in hits:
            item = describe(hit)
            title = item['place'] or 'Сверить название по указателю'
            print(f"\n## № {item['row']} · {title} · {item['district']} уезд\n")
            print(item['citation'])
            print('\nСтан — '+(item['stan'] or 'уточнить')+'. Перепись или ревизия — '+item['revision']+'.')
            for warning in item.get('warnings', []):
                print('\n**'+warning+'**')
            print(f"\n[Указатель, с. {item['index_page']}]({item['index_url']})")
            if 'case_dates' in item:
                print(f"· [Опись, дело за {item['case_dates']}]({item['inventory_url']})")
            if 'catalog' in item:
                print('· [Описание дела]('+item['catalog']+')')
            print('· [Открыть строку и проверить шифр]('+item['check']+')')

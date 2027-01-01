"""Compare two local Markdown exports from the archive excerpt tool, without a network."""
import argparse
from collections import Counter, defaultdict
from pathlib import Path
import re
import sys
import unicodedata

UNKNOWN = 'Роль уточнить по скану'
ROLES = ('Крёстный отец|Крёстная мать|Восприемник|Восприемница|Отец|Мать|Поручитель|'
         'Жених|Невеста|Родившийся|Родившаяся|Умерший|Умершая|Священник|Иерей|'
         'Протоиерей|Диакон|Дьячок|Псаломщик|' + UNKNOWN).split('|')
MARK = r'([\w./-]{1,32})'
CITE = re.compile(
    r'(.{2,134}?), (?:фонд|ф\.) №?' + MARK + r', (?:опись|оп\.) №?' + MARK +
    r', (?:дело|д\.) №?' + MARK +
    r', (скан|стр\.|л\.) №?([0-9]{1,7}(?: об\.)?(?: — [0-9]{1,7}(?: об\.)?)?)'
    r'(?: · ([МЖ][0-9]{1,5}))?')
FRAME = re.compile(r'\[Скан в Яндексе\]\((https://yandex\.ru/archive/catalog/'
                   r'[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/([0-9]{1,7}))\)')
SPREAD = re.compile(r'\[Разворот в ГАСО\]\((https://metriki\.gaso-ural\.ru/show/images/[0-9]{1,12}/)\)')
LIMIT = 256 * 1024


def check(ok):
    if not ok:
        raise ValueError('Проверьте исходную выгрузку, шифры и число фрагментов.')


def parse(text):
    lines = [s for s in text.lstrip('\ufeff').splitlines() if s.strip()]
    check(len(lines) >= 8 and lines[0] == '# Разбор архивной выдачи')
    counts = re.fullmatch(r'Фрагментов · (\d{1,4}) +/ +(?:Сканов|Ориентиров) · (\d{1,4})', lines[1])
    check(counts and 1 <= int(counts[1]) <= 1200 and '## Задание для ИИ' in lines)
    # No prompt, file path, header commentary or arbitrary Markdown is copied.
    body = lines[:lines.index('## Задание для ИИ')]
    starts = [i for i, s in enumerate(body) if s.startswith('## ')]
    check(len(starts) == int(counts[1]) and starts[0] >= 4)
    result, labels, books = {}, Counter(), {}
    for i, end in zip(starts, starts[1:] + [len(body)]):
        block = body[i:end]
        check(3 <= len(block) <= 5 and all(s.startswith('    ') for s in block[1:3]))
        role = block[0][3:]
        check(role.lower().replace('ё', 'е') in {s.lower().replace('ё', 'е') for s in ROLES})
        name, raw = (s.strip() for s in block[1:3])
        check(name and len(raw) <= 360 and not any(unicodedata.category(c).startswith('C') for c in name + raw))
        ref = CITE.fullmatch(raw)
        check(ref)
        place = ref.groups()[:6]
        key = (place, ref[7] or '', name, role)
        check(key not in result)
        labels['Без явной роли' if role == UNKNOWN else role] += 1
        link = ''
        for j, s in enumerate(block[3:], 3):
            if s.startswith('['):
                check(j == 3)
                frame, spread = FRAME.fullmatch(s), SPREAD.fullmatch(s)
                if frame:
                    check(ref[5] != 'л.' and ref[6] == frame[2])
                    link = frame[1]
                    check(books.setdefault(link.rsplit('/', 1)[0], place[:4]) == place[:4])
                elif spread:
                    link = spread[1]
                else:
                    # An automatically suggested image is not a source.
                    check(s.startswith('[Сопоставить с разворотом Введенской церкви в Верхних Сергах, 1916 год]('))
            else:
                check(end == len(body) and j == len(block)-1 and not s.startswith('    '))
        result[key] = (raw, link)
    check(len({k[0] for k in result}) == int(counts[2]))
    check(' · '.join(f'{k} — {n}' for k, n in labels.items()) == lines[2])
    return result


def compare(first, second):
    old, new = parse(first), parse(second)
    shared = old.keys() & new.keys()
    roles, urls, targets = defaultdict(set), defaultdict(set), defaultdict(set)
    for batch in (old, new):
        for key, (_, link) in batch.items():
            roles[key[:3]].add(key[3])
            if link:
                urls[key[0]].add(link)
                targets[link].add(key[0])
    rows = []
    for key in dict.fromkeys([*new, *old]):
        place, number, name, role = key
        raw, link = new.get(key, old.get(key))
        state = 'В обеих' if key in shared else 'Только во второй' if key in new else 'Только в первой'
        notes = []
        if len(roles[key[:3]]) > 1:
            notes.append('Разные роли при одинаковом тексте и шифре. Проверьте графу и номер строки.')
        if role == UNKNOWN:
            notes.append('Найдите роль на изображении.')
        if len(urls[place]) > 1 or (link and len(targets[link]) > 1):
            notes.append('Ссылки и шифры расходятся. Сопоставьте обе выгрузки вручную.')
            link = ''
        elif key in shared and old[key][1] != new[key][1]:
            notes.append('Ссылка только в одной выгрузке.')
            link = link or old[key][1]
            if len(targets[link]) > 1:
                link = ''
        rows.append((not notes, state, role, name, raw, link, notes))
    lines = ['# Сравнение архивных выписок', '',
             f'Только во второй — {len(new)-len(shared)} · Только в первой — {len(old)-len(shared)} · В обеих — {len(shared)}',
             '', f'Разных фрагментов — {len(rows)} · Ориентиров — {len({k[0] for k in old.keys() | new.keys()})}',
             '', 'Проверьте сначала строки с пометками. Совпадение выписок не подтверждает родство. '
             'Пропуск может зависеть от запроса и фильтров. Ссылки взяты из файлов, изображения не проверялись.', '']
    for i, (_, state, role, name, ref, link, notes) in enumerate(sorted(rows, key=lambda x: x[0]), 1):
        lines.extend([f'## {i}. {state} · {role}', ''])
        if notes:
            lines.extend([' '.join(notes), ''])
        lines.extend(['    ' + name, '    ' + ref, ''])
        if link:
            lines.extend([f'[Открыть изображение]({link})', ''])
    lines.extend(['## Следующий шаг', '',
                  'Сверьте номер записи и заголовки граф. Сохраните оба чтения спорного места.',
                  '', '[Разобрать другую выписку](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#razbor-vydachi) · '
                  '[Узнать цену ручной сверки одной записи](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#sverka)', ''])
    return '\n'.join(lines)


def read(path):
    check(path.is_file() and path.suffix.lower() in ('.md', '.markdown'))
    with path.open('rb') as f:
        data = f.read(LIMIT+1)
    check(len(data) <= LIMIT)
    return data.decode('utf-8-sig')


def main():
    parser = argparse.ArgumentParser(description='Сравнить две выгрузки «Разбор архивной выдачи» на компьютере.')
    parser.add_argument('first', type=Path)
    parser.add_argument('second', type=Path)
    parser.add_argument('-o', '--output', type=Path, help='Новый файл Markdown')
    args = parser.parse_args()
    try:
        report = compare(read(args.first), read(args.second))
        if args.output:
            check(args.output.suffix.lower() == '.md')
            with args.output.open('x', encoding='utf-8') as out:
                out.write(report)
        else:
            sys.stdout.buffer.write(report.encode('utf-8'))
    except FileExistsError:
        parser.error('Отчёт уже существует. Выберите новое имя.')
    except (ValueError, OSError):
        parser.error('Нужны два полных отчёта Markdown до 256 КБ каждый и доступ к папке для нового отчёта.')


if __name__ == '__main__':
    main()

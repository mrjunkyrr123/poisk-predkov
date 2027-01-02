"""Поиск в локальных указателях ВГД по Старому и Новому Пьяному Бору."""
import argparse
import hashlib
from pathlib import Path
import re
import unicodedata

SOURCES = {
    'f3b69d80f295e41e67d112fc2382559acec0bd3f9ecc0c56bc3900f1679f1ba6':
        ('СПБ', 'Старый Пьяный Бор', 'https://forum.vgd.ru/post/2486/78237/p3076030.htm#pp3076030'),
    '5f725002b443ab55ef8c5133a412e642fc0e9f676a4f64feba73be363cf88067':
        ('НПБ', 'Новый Пьяный Бор', 'https://forum.vgd.ru/post/2486/78237/p3745323.htm#pp3745323'),
}

def key(text):
    return unicodedata.normalize('NFC', text).casefold().replace('ё','е').strip()

def read_book(path):
    if path.stat().st_size > 5000000:
        raise ValueError('Ожидается один из двух файлов из инструкции.')
    data = path.read_bytes()
    source = SOURCES.get(hashlib.sha256(data).hexdigest())
    if not source:
        raise ValueError('Версия таблицы не проверена. Сверьте дату сообщения и возьмите неизменённый XLS.')
    import xlrd
    rows = []
    code, place, url = source
    with xlrd.open_workbook(file_contents=data, on_demand=True) as book:
        for year in (1748,1762):
            sheet = book.sheet_by_name(f'{code} {year}')
            if sheet.cell_value(1,0) != 'номер семейства' or sheet.cell_value(1,10) != 'на момент прошлой РС':
                raise ValueError('Не совпадают заголовки таблицы.')
            for i in range(2,sheet.nrows):
                line = sheet.row_values(i)
                if not isinstance(line[0], float) or not line[0].is_integer():
                    continue
                # A head repeated in columns D–F is context, not a second person.
                member = any(line[6:9])
                name = line[6:9] if member else line[3:6]
                if not name[0]:
                    continue
                age = line[12] if year == 1748 else line[10]
                if not isinstance(age, float) or not age.is_integer():
                    age = None
                rows.append(dict(sheet=sheet.name, row=i+1, year=year, family=int(line[0]),
                                 surname=str(name[0]), name=' '.join(map(str,name)).strip(),
                                 role=str(line[9]) if member else 'глава', age=None if age is None else int(age)))
    return place, url, rows

def compare(rows, surname):
    # Compare exact indexed surname spellings. Do not rank or merge people.
    people = [r for r in rows if key(r['surname']) == key(surname)]
    earlier = [r for r in people if r['year'] == 1748]
    later = [r for r in people if r['year'] == 1762]
    return people, [(a,b) for a in earlier for b in later
                    if a['age'] is not None and a['age'] == b['age']]

def report(books, surname):
    output = [f'# {surname} · две ревизии', '',
              'Указатели himic617 на ВГД. Номера относятся к строкам XLS. Для вывода о родстве нужны снимки.',
              'В 1748 году берём текущий возраст, в 1762-м — возраст при прошлой ревизии. Прочерк означает, что целого числа нет.']
    for place, url, rows in books:
        people, pairs = compare(rows,surname)
        if not people:
            continue
        output += ['',f'## [{place}]({url})', '',
                   '| Вкладка | Строка | Семья | Имя в указателе | Роль | Возраст для сравнения |',
                   '|---|---:|---:|---|---|---:|']
        for p in people:
            age = p['age'] if p['age'] is not None else '—'
            output.append(f"| {p['sheet']} | {p['row']} | {p['family']} | {p['name']} | {p['role']} | {age} |")
        if pairs:
            output += ['', '### Где совпали только ключи поиска — фамилия и возраст', '',
                       'Проверьте имена, родство с главой, пометы о выбытии и состав семьи. Одному человеку могут соответствовать несколько строк.', '']
            for a,b in pairs:
                output.append(f"- Строки {a['row']} → {b['row']}, семьи № {a['family']} → № {b['family']}, возраст {a['age']}.")
    if len(output) == 4:
        return ''
    output += ['', '[Разобрать пример и подготовить проверку снимка](https://moya-rodoslovnaya.ru/revizskie-skazki-rgada.html?from=ghrgada&via=borfile#dve-revizii)', '']
    return '\n'.join(output)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('surname',help='Фамилия как в таблице, например Шергин')
    parser.add_argument('xls',type=Path,nargs='+')
    parser.add_argument('--output', type=Path, help='Новый файл Markdown')
    args = parser.parse_args()
    if not re.fullmatch(r'[А-Яа-яЁё()-]{2,60}',args.surname):
        parser.error('Введите одну фамилию кириллицей.')
    try:
        books = [read_book(path) for path in args.xls]
    except ImportError:
        parser.error('Для XLS установите xlrd по инструкции.')
    except (ValueError,OSError) as exc:
        parser.error(str(exc))
    if len({b[0] for b in books}) != len(books):
        parser.error('Одна и та же таблица выбрана дважды.')
    md = report(books,args.surname)
    if not md:
        raise SystemExit(1)
    if args.output:
        try:
            with args.output.open('x',encoding='utf-8') as out:
                out.write(md)
        except OSError as exc:
            parser.error(str(exc))
    else:
        import sys
        sys.stdout.buffer.write(md.encode('utf-8'))

if __name__ == '__main__':
    main()

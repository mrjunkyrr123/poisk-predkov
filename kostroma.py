"""Проверка номеров дел по открытому указателю ГАКО. Работает без сети."""
import argparse
import hashlib
from pathlib import Path
import re
import sys
import unicodedata

SHA256 = 'f6db11b3c1f63fe43fb6d5064565c723a6a5434528186adb3ba879b60d730e51'
SOURCE = 'https://kosarchive.ru/upload/metric/Kostromskaya_gubernia.xls'


def norm(text):
    return ' '.join(unicodedata.normalize('NFC', text).casefold().replace('ё', 'е').split())


def number(text):
    return norm(text).replace(' ', '').removesuffix(')')


def field(cell):
    if isinstance(cell, float) and cell.is_integer():
        return str(int(cell))
    return ' '.join(str(cell).split())


def records(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError('Версия таблицы другая. Сверьте колонки и даты вручную.')
    import xlrd
    book = xlrd.open_workbook(file_contents=data)
    sheet = book.sheet_by_name('Лист1')
    for index in range(7, sheet.nrows):
        cells = list(map(field, sheet.row_values(index)))
        if cells[4]:
            yield index + 1, cells


def periods(text):
    spans = []
    for part in re.split('[,;]', text):
        match = re.fullmatch(r'(\d{4})(?:\s*[-–—]\s*(\d{4}))?', part.strip())
        if not match:
            return None
        start = int(match[1])
        end = int(match[2] or match[1])
        if start > end:
            return None
        spans.append((start, end))
    return spans


def search(rows, place='', year=None, opis=None, case=''):
    hits, unclear = [], []
    for line, cells in rows:
        village, county, church, district, ref, files, dates, note, extra = cells
        if norm(place) not in norm(village):
            continue
        if opis is not None and ref != f'56-{opis}':
            continue
        if case and number(case) not in [number(f) for f in files.split(',')]:
            continue
        spans = periods(dates)
        if spans and year and not any(a <= year <= b for a, b in spans):
            continue
        result = (f'- **ГАКО, ф. 56, оп. {ref.split("-")[1]}, д. {files}** · {village} · '
                  f'{dates or "год не указан"} {extra}'.rstrip()
                  + f' · строка {line}\n  - Церковь — {church or "—"}. Уезд — {county or "—"}. '
                  + f'Район — {district or "—"}.')
        if note:
            result += '\n  - Примечание архива — ' + note
        (hits if spans else unclear).append(result)
    return hits, unclear


def main(args=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('xls', type=Path)
    parser.add_argument('--place', default='', help='часть названия села')
    parser.add_argument('--year', type=int)
    parser.add_argument('--opis', type=int)
    parser.add_argument('--case', default='')
    parser.add_argument('--md', type=Path)
    opt = parser.parse_args(args)
    if not norm(opt.place) and (not opt.opis or not number(opt.case)):
        parser.error('Задайте --place или оба параметра --opis и --case.')
    if opt.year is not None and not 1000 <= opt.year <= 9999:
        parser.error('Укажите четырёхзначный год.')
    try:
        hits, unclear = search(records(opt.xls), opt.place, opt.year, opt.opis, opt.case)
        if not hits and not unclear:
            return 1
        parts = ['# Метрические книги Костромской губернии',
                 f'[Указатель ГАКО]({SOURCE}) · Лист1 · SHA-256 ' + SHA256]
        if opt.year:
            parts.append(f'Искомый год — {opt.year}.')
        if hits:
            parts.extend(['## По указателю', *hits])
        if unclear:
            parts.extend(['## Требуют проверки года',
                          'Дата неполная или неоднозначная. Эти строки нельзя считать совпадениями по году.',
                          *unclear])
        parts.extend(['Сверьте приход, примечания, обложку дела и лист. Указатель не подтверждает родство.',
                      '[Пример с делами 8 и 48](https://moya-rodoslovnaya.ru/ded-gagarina.html#lookup)'])
        out = '\n\n'.join(parts) + '\n'
        if opt.md:
            with opt.md.open('x', encoding='utf-8') as target:
                target.write(out)
        else:
            print(out, end='')
        return 0
    except (OSError, ValueError, ImportError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    sys.exit(main())

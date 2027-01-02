"""Проверка двух разворотов НЭБ по оригинальным PDF. Python, PyMuPDF 1.28.2 и Node.js 18+."""
from pathlib import Path
from collections import Counter
import hashlib
import json
import subprocess
import sys
import pymupdf

# Номера строк получены методом page.get_text() без сортировки.
# -1 означает видимую на бумаге запись, пропавшую в текстовом слое.
BOOKS = [
    ("Могилёв, 1909", "003755219", "92f58e7ad78391f96666fe244e1378e790a1bfc3b79bbab9f7eff08e876c9652", 8,
     {
        "Звонарев":[12], "Зубовский":[22,26,30], "Зуев":[34,39], "Иванов":[48],
        "Кисликов":[92], "Коржец":[134,138], "Костенич":[15], "Кравченко":[19],
        "Сементовский-Курилло":[50], "Лепешинский":[87,90], "Десятино-Лукьянов":[128],
        "Малиновский":[158], "Мигай":[206,212], "Михаловский":[228], "Грабя-Мурашко":[249],
        "Новицкий":[270,274], "Носович":[279,284], "Ольшевский":[304,308], "Панченко":[166],
        "Подашевский":[226,231], "Рецкий":[298], "Родкевич":[303,305],
        "Кисляков":[], "Иванков":[], "Сидоров":[]
     }, (25,0,8), (32,3,1)),
    ("Владимир, 1905", "003730943", "d52fa2418ddefcd2f61e2451f9f9ce1eb75c1297e0312653d91c169f32c7c819", 47,
     {
        "Ковшов":[4,6], "Кожин":[11,13,16,19,23,43,46], "Козельский":[47,52],
        "Козлов":[60,65,68], "Коленов":[69,75,81,86], "Колзаков":[87,91], "Колли":[95,103,-1],
        "Колмогоров":[104,106], "Колобов":[108], "Колокольцов":[109,112,-1,-1],
        "Колосов":[113,118], "Колпский":[119,-1,-1,-1,-1], "Колтовский":[127,-1],
        "Колосков":[], "Колчин":[], "Козловский":[]
     }, (29,0,10), (30,2,9))
]
NODE = """
const {oldSearch}=require('./old-spelling.cjs');
const [qs,t]=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(qs.map(q=>oldSearch(q,t).rows.map(r=>[r.line,!!r.weak]))));
"""

def check(source, book):
    title, catalog, sha, page, truth, strict, all_hits = book
    if hashlib.sha256(Path(source).read_bytes()).hexdigest() != sha:
        raise SystemExit(f"Нужна исходная копия https://rusneb.ru/catalog/000199_000009_{catalog}/")
    with pymupdf.open(source) as pdf:
        text = pdf[page-1].get_text()
    result = json.loads(subprocess.check_output(
        ["node", "-e", NODE], cwd=Path(__file__).parent,
        input=json.dumps([list(truth),text]).encode("utf-8")))
    expected = Counter((q,i) for q,lines in truth.items() for i in lines)
    print(title, "· кадр", page, "· на скане", sum(expected.values()))
    for weak, baseline in [(False,strict),(True,all_hits)]:
        got = Counter((q,i) for q,items in zip(truth,result) for i,similar in items if weak or not similar)
        score = tuple(sum(c.values()) for c in (expected & got, got - expected, expected - got))
        print("С подсказками" if weak else "Написание и окончания",
              "· верно, лишних, пропусков", score)
        if weak:
            for label, delta in [("Лишнее", got-expected),("Пропуск", expected-got)]:
                for (q,i),n in sorted(delta.items()):
                    print(" ",label,q,("строка "+str(i)) if i>0 else "нет в тексте",n)
        if score != baseline:
            raise SystemExit("Результат изменился, сверьте PDF, версию PyMuPDF и правила поиска.")

if __name__ == "__main__":
    if len(sys.argv)!=3 or pymupdf.__version__!="1.28.2":
        raise SystemExit("Нужен PyMuPDF 1.28.2. Запуск: python check-old-spelling.py mogilev.pdf vladimir.pdf")
    for filename,book in zip(sys.argv[1:],BOOKS):
        check(filename,book)

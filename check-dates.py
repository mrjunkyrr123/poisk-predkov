"""Compare birth and baptism hypotheses against the public Verkhnie Sergi index."""
import argparse
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
import runpy
import sys

ROOT = Path(__file__).resolve().parent
search = runpy.run_path(str(ROOT / "archive-clues" / "scripts" / "find.py"))
book = search["rows"]("sergi.tsv")
NARROW = {"event": "birth", "style": "new"}


def matches(**criteria):
    return search["find_records"](book, **criteria)


def compare(child, day, father="", mother=""):
    """Keep alternatives visible even if a parent's name is missing or different."""
    base = dict(child=child, day=day)
    broad = matches(**base)
    if not broad:
        return
    strict = {r["number"] for r, _ in matches(**base, **NARROW)}
    by_parent = {r["number"] for r, _ in matches(**base, father=father, mother=mother)}
    yield "# Что означает дата · Верхние Серги, 1916"
    yield ""
    yield f"Если это рождение по новому стилю, по имени ребёнка и дате найдены записи — {len(strict)}."
    yield f"При проверке рождения и крещения по обоим календарям — {len(broad)}."
    if father or mother:
        yield f"С указанными именами родителей совпадают — {len(by_parent)}."
        yield "Пропуск имени в указателе не исключает кандидата. Сверьте графу родителей."
    yield ""
    for row, reasons in broad:
        code = row["number"]
        label = "в узком поиске" if code in strict else "дополнительный вариант"
        if father or mother:
            if code in by_parent:
                label += " · имена совпали"
            elif (father and not row["father"]) or (mother and not row["mother"]):
                label += " · есть пропуск"
            else:
                label += " · проверьте расхождение в именах"
        yield f"## [{code}]({search['card_url'](code)}) · {row['child']} · {label}"
        yield ""
        yield f"- {day:%d.%m.%Y} — " + " или ".join(reasons) + "."
        yield f"- Отец — {row['father'] or 'нет имени в указателе'}. Мать — {row['mother'] or 'нет имени в указателе'}."
        yield from search["date_lines"](row)
        leaf = int(row["leaf"])
        yield f"- [ГАСО, ф. 6, оп. 11, д. 403, л. {leaf} об. — {leaf+1}]({row['url']})"
        yield ""
    yield "Указатель предварительный. Проверьте номер, обе даты и родителей по оригиналу. Для родства нужен отдельный источник."


def outcome(target, keys):
    if not keys:
        return "empty"
    if target in keys:
        return "only" if len(keys) == 1 else "among"
    return "other" if len(keys) == 1 else "others"


def audit():
    # Simulate a known baptism date reported in the new style, with its label lost.
    # Row numbers are held out of the search and used only to score its result.
    cases = (
        ("Только рождение, новый стиль", NARROW, ()),
        ("Оба события, оба стиля", {}, ()),
        ("Только рождение, новый стиль + отец", NARROW, ("father",)),
        ("Оба события, оба стиля + отец", {}, ("father",)),
        ("Оба события, оба стиля + оба родителя", {}, ("father", "mother")),
    )
    for label, scope, fields in cases:
        counts = Counter()
        traps = []
        for row in book:
            if any(not row[k] for k in fields):
                continue
            observed = date.fromisoformat(row["baptism"]) + timedelta(days=13)
            query = {k: row[k] for k in fields}
            hits = matches(child=row["child"], day=observed, **scope, **query)
            keys = [hit["number"] for hit, _ in hits]
            kind = outcome(row["number"], keys)
            counts[kind] += 1
            if kind == "other":
                traps.append((row["number"], keys[0]))
        yield label, counts, traps


def summary():
    yield "# Что случится, если дату крещения принять за день рождения?"
    yield ""
    yield "Верхние Серги, 1916 год. Из каждой строки берём имя ребёнка и дату крещения, прибавляем 13 дней для перехода на новый стиль. Скрываем тип события. Ищем строку по имени и полученной дате. Номер используем только при проверке ответа."
    yield ""
    yield "| Условия поиска | Запросы | Только исходная | Исходная среди других | Одна чужая | Несколько чужих | Пусто |"
    yield "|---|---:|---:|---:|---:|---:|---:|"
    results = list(audit())
    for label, counts, _ in results:
        values = [sum(counts.values())] + [counts[k] for k in ("only", "among", "other", "others", "empty")]
        yield "| " + label + " | " + " | ".join(map(str, values)) + " |"
    yield ""
    yield "В строках с родителями учитываем только заполненные имена. Сравнение использует варианты написания из [поиска](archive-clues/scripts/find.py). Один запрос приходится на одну запись, даже если вопрос повторяется."
    yield ""
    yield "Почему у Марии два совпадения на 14 января? В [Ж1](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh1) это крещение по новому стилю. В [Ж13](https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#zapis-zh13) это одно из чтений дня рождения по старому стилю. У первой Марии родители Василий и Таисия, у второй Иоанн и Анастасия."
    yield ""
    yield "## Где единственное совпадение ведёт к другой записи"
    yield ""
    yield "Слева исходная запись, справа результат при ошибочном выборе рождения. В каждой паре можно открыть обе карточки и перейти к сканам."
    for i, caption in ((0, "По имени ребёнка"), (2, "Если добавить имя отца")):
        yield ""
        yield "### " + caption
        yield ""
        for a, b in results[i][2]:
            yield f"- [{a}]({search['card_url'](a)}) → [{b}]({search['card_url'](b)})"
    yield ""
    yield "## Две Марии на одном листе"
    yield ""
    yield "В [Ж119 и Ж120](https://metriki.gaso-ural.ru/show/images/1343951/) у обеих Марий в графе рождения стоит 27 июля, то есть 9 августа по новому стилю. Дни крещения различаются. У первой родители Димитрий и Агриппина, у второй Пётр и Александра. Первое чтение рождения Ж119 было 25 июля. Сравните последнюю цифру с пятёркой у Ж118 и семёркой у Ж120. После исправления строгий поиск на 9 августа даёт обеих Марий. Число запросов с единственной чужой записью снизилось с 18 до 17."
    yield ""
    yield "## Проверка порядка дат в книге"
    yield ""
    for field, title in (("birth", "Рождение"), ("baptism", "Крещение")):
        reversals = [(a['number'], b['number']) for a,b in zip(book,book[1:]) if b[field] < a[field]]
        yield f"- {title}. Следующая дата раньше предыдущей в {len(reversals)} из {len(book)-1} переходов."
    yield ""
    yield "В [М120](https://metriki.gaso-ural.ru/show/images/1343925/) в обеих графах прочитано 29 сентября. Первое чтение 20-го давало разрыв после крещения 26-го в М119. Сравните нижний штрих девятки с [М144](https://metriki.gaso-ural.ru/show/images/1343968/) и нулём в [М116](https://metriki.gaso-ural.ru/show/images/1344135/). Разные интервалы до крещения могут менять порядок рождений. [Повторить на первом варианте выписки](https://moya-rodoslovnaya.ru/poisk-predkov-s-ii.html?from=github#proverit-daty)."
    yield ""
    yield "## Как читать результаты"
    yield ""
    yield "Это проверка поведения поиска на одном [предварительном указателе](archive-clues/references/sergi.tsv). Дата и имена взяты из него же. Полный поиск включает исходную строку по построению. По этим числам нельзя оценить точность распознавания рукописи, частоту ошибок в семьях или качество ответов ИИ."
    yield ""
    yield "Повторить расчёт из корня репозитория с Python 3.9 или новее можно без сети."
    yield ""
    yield "~~~sh"
    yield "python -I -S -B check-dates.py --audit"
    yield "~~~"
    yield ""
    yield "## Пример на одном развороте"
    yield ""
    yield "~~~sh"
    yield "python -I -S -B check-dates.py --child Василий --father Андрей --mother Матрона --date 1916-04-14"
    yield "~~~"
    yield ""
    yield from list(compare("Василий", date(1916, 4, 14), "Андрей", "Матрона"))[2:]


def main():
    parser = argparse.ArgumentParser(description="Сравнить дату рождения и крещения в книге Верхних Серёг 1916 года.")
    parser.add_argument("--audit", action="store_true", help="проверить указатель целиком")
    parser.add_argument("--date", type=date.fromisoformat, metavar="YYYY-MM-DD")
    for field in ("child", "father", "mother"):
        parser.add_argument("--" + field, default="", type=str.strip)
    parser.add_argument("--save", type=Path, help="сохранить в новом файле .md")
    args = parser.parse_args()
    if args.audit:
        if any((args.date, args.child, args.father, args.mother)):
            parser.error("Для --audit укажите только --save или запустите без дополнительных параметров.")
        lines = summary()
    else:
        if not (args.child and args.date):
            parser.error("Укажите --child и --date или запустите с --audit.")
        lines = compare(args.child, args.date, args.father, args.mother)
    text = "\n".join(lines)
    if not text:
        return
    if args.save:
        if args.save.suffix.lower() != ".md":
            parser.error("Выберите новый файл с расширением .md.")
        try:
            with args.save.open("x", encoding="utf-8", newline="\n") as dest:
                dest.write(text + "\n")
        except OSError as exc:
            parser.error(str(exc))
    else:
        print(text)


if __name__ == "__main__":
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    main()

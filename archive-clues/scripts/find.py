"""Search public indexes without network access. Optional new Markdown file for a list."""
import argparse
import csv
from datetime import date, timedelta
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1] / "references"
SHIFT = timedelta(days=13)  # Only for dates surrounding this specific register.
VARIANTS = [
    ("Агрипина", "Агриппина"),
    ("Анфиса", "Анфуса"), ("Иван", "Иоанн"), ("Степан", "Стефан"), ("Фёдор", "Феодор"), ("Татьяна", "Татиана"),
    ("Дмитрий", "Димитрий"), ("Сергей", "Сергий"), ("Елизавета", "Елисавета"),
    ("Наталья", "Наталия"), ("Семён", "Симеон"), ("Дарья", "Дария"), ("Яков", "Иаков"),
    ("Прасковья", "Параскева"), ("Алексей", "Алексий"), ("Илья", "Илия"), ("Авдотья", "Евдокия")
]


def rows(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as src:
        return list(csv.DictReader(src, delimiter="\t"))


def key(text):
    return text.casefold().replace("ё", "е")


def forms(text):
    word = key(text)
    for pair in VARIANTS:
        group = set(map(key, pair))
        if word in group:
            return group
    return {word}


def words(text):
    return re.findall(r"[^\W_]+", key(text))


def stem(word):
    if word in ("область", "области"):
        return "област"
    if word in ("край", "края"):
        return "кра"
    return re.sub(r"ск(?:ая|ой|ую|ие|их|ий|ого|ом)$", "ск", word)


def find_sources(catalog, term):
    wanted = [stem(w) for w in words(term)]
    hits = {}
    if wanted:
        for record in catalog:
            title = record["title"]
            tokens = words(title)
            if all(any(token.startswith(s) for token in tokens) for s in wanted):
                hits.setdefault(record["url"], []).append(title)
    if wanted and not hits:
        for item in find_places(rows("places.tsv"), term):
            title = " · ".join(filter(None, (item["reference"], str(item["year"] or ""),
                                             item["coverage"], ", ".join(item["places"]))))
            hits[item["url"]] = [title]
    return hits


PLACE_SCOPE = ("Тамбовский уезд, ГАТО, ф. 1049, оп. 5, дела 1–20 за отдельные годы. "
               "Тверская губерния, Новоторжский уезд, ГАТО, ф. 160, оп. 15-3. Уточните приход до заказа копий. "
               "Липецкая область, 19 разделов Книги Памяти и две страницы с примерами. "
               "Год относится к метрической книге. У разделов Книги Памяти такого фильтра нет. "
               "Сверьте уезд, приход и запись по оригиналу. Совпадение названия не доказывает родство.")


TVER_VILLAGES = ("Искулиха", "Выставка", "Исачиха", "Глыбиха", "Дерново", "Высокуши",
                 "Селищи", "Дубиха", "Курочкино", "Сутоки", "Покровка", "Шулгино", "Павлово")
TVER_GUIDE = "https://docs.tverlib.ru/kraevedenie/lb0000935/436/"


def guide_for(item):
    if item["region"] == "Новоторжский уезд":
        return "prihod"
    return "tambov" if item["year"] else "po-selu"


def tver_places(entries, value, year, code):
    village = next((name for name in TVER_VILLAGES if key(name) == value), "")
    parish = value == "парфеново"
    county = not value or value == "новоторжский уезд"
    if not (village or parish or county or code):
        return []
    if village and year is not None and not 1900 <= year <= 1917:
        return []
    found = []
    for row in entries:
        if row["region"] != "tver" or (code and value != " ".join(words(row["reference"]))):
            continue
        span = row["year"].split("–")
        if year is not None and not int(span[0]) <= year <= int(span[-1]):
            continue
        named = row["place"] == "Парфеново"
        if (village or parish) and year is None and not named:
            continue
        label = row["coverage"] + " Крайние даты дела — " + row["year"] + "."
        if village:
            parish_note = "По справочнику на 1915 год " + village + " относится к приходу села Парфеново. На год события проверьте приход отдельно."
            label += " " + parish_note
        if (village or parish) and year is None:
            label += " Для поиска в общих томах уезда укажите год."
        item = {"region": "Новоторжский уезд", "reference": row["reference"], "url": row["url"],
                "coverage": label, "year": year if year is not None else (int(span[0]) if len(span)==1 else None),
                "places": [row["place"]], "parish_named": named, "span": row["year"]}
        if village:
            item["directory"] = TVER_GUIDE
            item["parish_note"] = parish_note
        found.append(item)
    if (village or parish) and any(item["parish_named"] for item in found):
        return [item for item in found if item["parish_named"]]
    return found


def find_places(entries, query, year=None):
    """Match whole place names or one full archive reference. Keep all homonyms."""
    if year is not None and (type(year) is not int or not 1000 <= year <= 2099):
        raise ValueError("Для года книги нужны четыре цифры.")
    value = " ".join(words(query))
    if not value:
        raise ValueError("Укажите село, район или шифр дела.")
    region = ""
    for tag, labels in [
        ("tver", ("новоторжский уезд тверской губернии", "тверская губерния новоторжский уезд",
                  "новоторжский уезд тверская область", "тверская область новоторжский уезд",
                  "новоторжский уезд", "новоторжского уезда", "тверская область", "тверской области",
                  "тверская обл", "тверской обл", "тверская губерния", "тверской губернии")),
        ("tambov", ("тамбовская губерния", "тамбовской губернии", "тамбовская область",
                    "тамбовской области", "тамбовский уезд", "тамбовского уезда")),
        ("lipetsk", ("липецкая область", "липецкой области"))]:
        for label in labels:
            if value == label or value.startswith(label + " ") or value.endswith(" " + label):
                region = tag
                value = value.removeprefix(label).removesuffix(label).strip()
                break
        if region:
            break
    code = re.fullmatch(r"(?:гато )?(?:ф(?:онд)? ?)?1049 (?:оп(?:ись)? ?)?5 (?:д(?:ело)? ?)?([1-9]\d*)", value)
    if code:
        value = f"гато ф 1049 оп 5 д {code[1]}"
    tver_code = re.fullmatch(r"(?:гато )?(?:ф(?:онд)? ?)?160 (?:оп(?:ись)? ?)?15 3 (?:д(?:ело)? ?)?([1-9]\d*)", value)
    if tver_code:
        value = f"гато ф 160 оп 15 3 д {tver_code[1]}"
    value = re.sub(r"^(?:с|село|д|деревня|город|г) ", "", value)
    if region == "tver" or tver_code:
        return tver_places(entries, value, year, tver_code) if region in ("", "tver") and not code else []
    hits = {}
    for row in entries:
        if row["region"] == "tver":
            continue
        if region and row["region"] != region:
            continue
        if year is not None and row["year"] != str(year):
            continue
        place = row["place"]
        base, _, alt = place.partition(" (")
        titles = [place, base, alt.rstrip(")"), *row["aliases"].split("|")]
        if not code and value and not any(" ".join(words(t)) == value for t in titles):
            continue
        if code and value != " ".join(words(row["reference"])):
            continue
        data = hits.setdefault(row["url"], {
            "region": "Тамбовский уезд" if row["region"] == "tambov" else "Липецкая область",
            "reference": row["reference"], "url": row["url"], "coverage": row["coverage"],
            "year": int(row["year"]) if row["year"] else None, "places": []})
        data["places"].append(place + (" · книги " + row["church"] + " церкви" if row["church"] else ""))
    return list(hits.values())


def render_places(hits):
    if not hits:
        return
    yield "# Где искать запись"
    if guide_for(hits[0]) == "prihod":
        yield ""
        yield "Государственный архив Тверской области · Новоторжский уезд"
        if hits[0].get("directory"):
            yield ""
            yield hits[0]["parish_note"]
            yield f"[Справочник Тверской епархии на 1915 год, с. 429, п. 10]({TVER_GUIDE})"
        yield ""
        for hit in hits:
            scope = "Тихвинская церковь села Парфеново" if hit["parish_named"] else "по уезду"
            yield f"- [{hit['reference']}]({hit['url']}) · {hit['span']} · {scope}"
        yield ""
        if hits[0]["year"] is None and all(hit["parish_named"] for hit in hits) and len(hits)>1:
            yield "Чтобы проверить общие тома уезда, добавьте год события."
        if any(not hit["parish_named"] for hit in hits):
            yield "До заказа копий уточните в архиве, в каком томе и на каких листах указан ваш приход."
        yield "Сверьте год, раздел и саму запись. В читальном зале просмотр бесплатный, на сайте архива платный."
    else:
        for hit in hits:
            yield ""
            yield f"## [{hit['reference']}]({hit['url']})"
            yield ""
            yield " · ".join(filter(None, (hit["region"], str(hit["year"] or ""), hit["coverage"])))
            yield ""
            yield from ("- " + item for item in hit["places"])
        yield ""
        yield PLACE_SCOPE
    yield ""
    anchor = guide_for(hits[0])
    yield f"[Продолжить поиск самостоятельно]({PICKER}{anchor}) · [Узнать цену сверки скана]({PICKER}sverka)"


SURNAME_SCOPE = ("Фамилия отца предварительно прочитана в 136 из 354 записей. "
                 "В остальных 218 строках эта графа указателя не заполнена.")


def surname_key(s):
    # Strict surname normalization is independent of suggestions.
    return re.sub(r"(ов|ев|ин|ын)(?:а|ы|ых)$", r"\1", key(s.strip()).removesuffix("ъ"))


# Additional readings are tied to the scan and transcription. Re-review if either date changes.
# ГАСО, ф. 6, оп. 11, д. 403, л. 4 об. — 5. Two readings give 14, the index gives 16.
OTHER_BIRTHS = {
    ("https://metriki.gaso-ural.ru/show/images/1344066/", "Ж13", "1916-01-16", "1916-01-17"): (date(1916, 1, 14),),
}
DATE_NOTE = "Дата рождения спорная. Сохраните оба чтения до сверки с независимым источником."


def readings(row, field):
    primary = date.fromisoformat(row[field])
    if field != "birth":
        return (primary,)
    key = (row["url"], row["number"], row["birth"], row["baptism"])
    return (primary,) + OTHER_BIRTHS.get(key, ())


# Separate the follow-up reading from the frozen DeepHoard control sample.
REVIEWED = {'М6':82,'Ж55':57,'Ж64':70,'М46':30,'М60':72,'М121':80,'Ж145':91,'Ж168':31,'М161':72}

# A reading belongs to a specific scan and row. It never supplies the indexed surname.
TENTATIVE_SURNAMES = {
    ("Ж95", "https://metriki.gaso-ural.ru/show/images/1344061/", "1916-06-21", "1916-06-22",
     "Агриппина", "Иаков", "Евдокия"):
        ("Бабкин", "Во второй записи слева после «Иаковъ Петровъ» на новой строке, возможно, написано "
         "«Бабкинъ». Проверьте «ки». В имени дочери, вероятно, одна «п»."),
}


def tentative_reading(row):
    if row["father_surname"]:
        return None
    return TENTATIVE_SURNAMES.get(tuple(row[k] for k in (
        "number", "url", "birth", "baptism", "child", "father", "mother")))


def review_note(row):
    n = row['number']
    reading = tentative_reading(row)
    if reading:
        return reading[1]
    if n == 'М31':
        return 'Имя отца спорное. В указателе Иосиф, при повторном чтении Иоанн. Проверьте по скану и другой записи этой семьи.'
    if n == 'М120':
        return 'В обеих графах 29 сентября. В первой выписке было 20-е. У девятки штрих уходит вниз влево. Сравните с нулём в номере М120 и с датой рождения в М116.'
    if n == 'М123':
        return 'Даты в выписках расходятся. Два независимых чтения по скану дают 3 и 4 октября. Сравните с тройками в М122 и четвёркой в номере М124. 5 октября под именем — день памяти святого.'
    if n not in REVIEWED:
        return ''
    text = f'Фамилия отца по повторному чтению. Слева в {REVIEWED[n]}% от верха скана.'
    if n == 'Ж168':
        text += ' На скане Клавдия. В первом указателе Пелагия.'
    if n in ('М6','Ж64'):
        text += ' Имя матери требует сверки.'
    return text


def date_lines(row):
    if review_note(row):
        yield '- ' + review_note(row)
    for field, label in (("birth", "Рождение"), ("baptism", "Крещение")):
        dates = readings(row, field)
        if len(dates) > 1:
            yield "- " + DATE_NOTE
        values = (f"{day:%d.%m.%Y} ст. ст. / {day+SHIFT:%d.%m.%Y} н. ст." for day in sorted(dates))
        yield f"- {label} — " + " или ".join(values)


def reference_number(value):
    """Support transcription with a number sign. Keep the two registers separate."""
    text = value.strip().upper().replace("M", "М")
    if not text:
        return ""
    m = re.fullmatch(r"(?:№[ \u00a0\u202f]*([МЖ]?)|([МЖ])[ \u00a0\u202f]*№?)?[ \u00a0\u202f]*([1-9][0-9]{0,2})", text)
    if not m:
        raise ValueError("Пример номера — М27, Ж36 или № 36.")
    return (m[1] or m[2] or "") + m[3]


def scan_url(value):
    """Match only the local book. Never open input as a link or a file."""
    if value is None:
        return ""
    m = re.fullmatch(r"(?:https://metriki\.gaso-ural\.ru/show/images/([1-9][0-9]{6})/?|([1-9][0-9]{6}))", value.strip())
    if not m:
        raise ValueError("Для скана укажите ссылку ГАСО без параметров или семь цифр, например 1343983.")
    return "https://metriki.gaso-ural.ru/show/images/" + (m[1] or m[2]) + "/"


def find_records(book, *, number="", scan=None, child="", father="", mother="", surname="", day=None,
                 event="either", style="either"):
    number = reference_number(number)
    scan = scan_url(scan)
    names = {field: forms(name.strip()) for field, name in
             (("child", child), ("father", father), ("mother", mother)) if name.strip()}
    last = surname_key(surname)
    if not (names or number or day or last or scan):
        raise ValueError("Укажите имя, фамилию отца, номер, дату или скан.")
    hits = []
    for row in book:
        if scan and row["url"] != scan:
            continue
        if number and number not in (row["number"], row["number"][1:]):
            continue
        if last and key(row["father_surname"]) != last:
            continue
        if not all(key(row[k]) in v or (
            k == "child" and row["number"] == "Ж168" and "пелагия" in v
        ) or (
            k == "father" and row["number"] == "М31" and v.intersection({"иоанн", "иван", "осип"})
        ) for k, v in names.items()):
            continue
        reasons = []
        if day:
            for field, label in (("birth", "рождение"), ("baptism", "крещение")):
                if event not in ("either", field):
                    continue
                dates = readings(row, field)
                caveat = " (одно из чтений)" if len(dates) > 1 else ""
                if style in ("either", "old") and day in dates:
                    reasons.append(label + " по старому стилю" + caveat)
                if style in ("either", "new") and any(old + SHIFT == day for old in dates):
                    reasons.append(label + " по новому стилю" + caveat)
            if not reasons:
                continue
        hits.append((row, reasons))
    return hits


def card_url(number):
    slug = ("m" if number[0] == "М" else "zh") + number[1:]
    return PICKER + "zapis-" + slug


SUGGEST_NOTE = ("Разница в одну букву. Проверьте каждую фамилию по скану, сравните родителей и даты. "
                "До сверки не меняйте фамилию и не связывайте людей в дереве.")


def surname_suggestions(book, hits, *, surname="", **query):
    """Offer one insertion/deletion only outside the index. Keep all other filters."""
    if hits or not surname:
        return {}
    term = surname_key(surname)
    if not re.fullmatch("[а-я]{5,}", term):
        return {}
    indexed = {row["father_surname"] for row in book if row["father_surname"]}
    if any(key(name) == term for name in indexed):
        return {}
    choices = {}
    for name in sorted(indexed):
        other = key(name)
        if term[0] != other[0] or abs(len(term) - len(other)) != 1:
            continue
        short, long = sorted((term, other), key=len)
        if any(long[:i] + long[i+1:] == short for i in range(1, len(long))):
            found = find_records(book, surname=name, **query)
            if found:
                choices[name] = found
    return choices


def suggestion_lines(surname, choices, prefix=""):
    yield ""
    yield f"## {prefix}Похожие фамилии для проверки · запрос «{surname.strip()}»"
    yield ""
    yield SUGGEST_NOTE
    for name, candidates in choices.items():
        yield ""
        yield f"### Проверить «{name}»"
        for row, reasons in candidates:
            leaf = int(row["leaf"])
            n = row["number"]
            yield ""
            yield f"#### [{n} · {row['child']}]({card_url(n)})"
            yield ""
            for k, label in (("father", "Отец"), ("mother", "Мать")):
                if row[k] and not (k == "father" and n == "М31"):
                    yield f"- {label} — {row[k]}."
            if reasons:
                yield "- По дате подходит " + " или ".join(reasons) + "."
            yield from date_lines(row)
            yield f"- [ГАСО, ф. 6, оп. 11, д. 403, л. {leaf} об. — {leaf+1}]({row['url']})"


def missing_surnames(book, hits, *, include_unread=False, **query):
    """Never infer an unread surname from the query. A scan note may identify a lead."""
    last = surname_key(query.pop("surname", ""))
    if not last:
        return []
    names = {field for field in ("child", "father", "mother") if query.get(field, "").strip()}
    child_day = "child" in names and query.get("day")
    broader = ((len(names) >= 2 or child_day) if include_unread else
               (hits and ({"father", "mother"} <= names or child_day)))
    if not broader and last not in {surname_key(s) for s, _ in TENTATIVE_SURNAMES.values()}:
        return []
    leads = []
    constrained = names or query.get("day") or query.get("scan") or query.get("number")
    candidates = find_records(book, **query) if constrained else ((row, []) for row in book)
    for row, why in candidates:
        if not row["father"] or row["father_surname"]:
            continue
        reading = tentative_reading(row)
        if broader or (reading and surname_key(reading[0]) == last):
            leads.append((row, why))
    return leads


def gap_line(row):
    leaf = int(row["leaf"])
    born, baptized = (date.fromisoformat(row[k]) for k in ("birth", "baptism"))
    mother = row["mother"] or "имя не внесено"
    father = 'Иосиф или Иоанн (спорно, сверьте по скану)' if row["number"] == "М31" else row["father"]
    return (f"- {row['number']} · {row['child']} · отец {father} · мать {mother}. "
            f"В указателе нет фамилии отца. Рождение {born:%d.%m.%Y}, крещение {baptized:%d.%m.%Y} "
            f"по старому стилю. [ГАСО, ф. 6, оп. 11, д. 403, л. {leaf} об. — {leaf+1}]({row['url']}) · "
            f"[Карточка и сверка записи]({card_url(row['number'])})"
            + ("\n  - " + review_note(row) if review_note(row) else ""))


GAP_NOTE = ("Фамилия отца не заполнена в указателе. Не переносите её из запроса. "
            "Откройте скан и проверьте графу родителей. Эти строки не входят в число совпадений по фамилии.")


def next_clue(hits):
    """Suggest a check across all same-name hits. Never use a missing value as evidence."""
    records = [row for row, _ in hits]
    if len(records) < 2 or len({key(row["child"]) for row in records}) != 1:
        return ""
    same_day = len({row["birth"] for row in records}) == 1
    same_day = same_day and all(len(readings(row, "birth")) == 1 for row in records)
    prefix = ("Имя и день рождения совпадают у нескольких детей. " if same_day
              else "В указателе несколько детей с одним именем. ")
    options = []
    for field, label in (("mother", "имя матери"), ("father", "имя отца"), ("birth", "дату рождения")):
        if not all(row[field] for row in records):
            continue
        if field == "father" and any(row["number"] == "М31" for row in records):
            continue
        if field == "birth" and any(len(readings(row, field)) > 1 for row in records):
            continue
        groups = {}
        for row in records:
            value = row[field]
            if field == "birth":
                value = date.fromisoformat(value).strftime("%d.%m.%Y ст. ст.")
            groups.setdefault(value, []).append(row["number"])
        if len(groups) > 1:
            options.append((max(map(len, groups.values())), label, groups))
    if not options:
        return prefix + "Сверьте фамилии, отчества родителей и место по оригиналам. Не объединяйте строки."
    largest, label, groups = min(options, key=lambda x: x[0])
    hint = prefix + "Уточните по другому документу " + label + "."
    if len(records) <= 6:
        hint += " " + ". ".join(", ".join(numbers) + " — " + value for value, numbers in groups.items()) + "."
    if largest > 1:
        hint += " Даже после такой проверки могут остаться несколько строк."
    return hint + " Не выбирайте первую запись автоматически."


def render(hits, gaps=()):
    yield "# Верхние Серги · Введенская церковь · книга 1916 года"
    yield ""
    if hits:
        yield f"Совпадений в предварительном указателе крещений — {len(hits)}. Даты в книге по старому стилю."
    yield SURNAME_SCOPE
    check = next_clue(hits)
    if check:
        yield ""
        yield "## Как различить записи"
        yield check
    if len({r["number"][1:] for r, _ in hits}) < len(hits):
        yield "Номера повторяются в мужском и женском рядах. Сверьте букву, имя ребёнка и родителей."
    for row, reasons in hits:
        yield ""
        yield f"## {row['number']} · {row['child']}"
        if reasons:
            yield "Совпадение по дате — " + " или ".join(reasons) + "."
        yield from date_lines(row)
        for col, label in (("father", "Имя отца"), ("mother", "Имя матери")):
            if col=="father" and row["number"]=="М31":
                continue  # Both readings appear in the review note.
            yield f"- {label} — " + (row[col] or "нет в указателе") + "."
        yield f"- [Карточка и сверка записи]({card_url(row['number'])})"
        if row["father_surname"]:
            yield f"- Фамилия отца по указателю — {row['father_surname']}."
        leaf = int(row["leaf"])
        yield f"- [ГАСО, ф. 6, оп. 11, д. 403, л. {leaf} об. — {leaf+1}]({row['url']})"
    if gaps:
        yield ""
        yield "## Дополнительные строки по другим признакам" if hits else "## Строки для проверки по именам и датам"
        yield ""
        yield GAP_NOTE
        yield ""
        for row, why in gaps:
            yield gap_line(row)
            if why:
                yield "  - Совпадение по дате — " + " или ".join(why) + "."
    if hits or gaps:
        yield ""
        yield "Проверьте строки по оригиналу. Совпадение имён само по себе не устанавливает родство."


HEADERS = "Ресурс Ребёнок Отец Мать Дата Событие Стиль Номер".split()
EVENTS = {"": "either", "рождение": "birth", "крещение": "baptism"}
STYLES = {"": "either", "старый": "old", "новый": "new"}
PICKER = "https://moya-rodoslovnaya.ru/poisk-predkov.html?from=github#"


def gap_queries(queries):
    return ", ".join(str(n) + (" (" + " или ".join(why) + ")" if why else "") for n, why in queries)


def batch(path, *, include_unread=False):
    if path.suffix.lower() not in (".csv", ".tsv") or not path.is_file() or path.stat().st_size > 1024*1024:
        raise ValueError("Выберите таблицу CSV или TSV до 1 МБ.")
    book, catalog = rows("sergi.tsv"), rows("sources.tsv")
    records, resources, counts, gaps, suggestions = {}, {}, {}, {}, {}
    with path.open(encoding="utf-8-sig", newline="") as src:
        head = src.readline()
        sep = "\t" if "\t" in head else ";" if ";" in head else ","
        src.seek(0)
        data = csv.reader(src, delimiter=sep, strict=True)
        header = [key(s.strip()) for s in next(data, [])]
        expected = [key(s) for s in HEADERS]
        if header[:8] != expected or header[8:] not in ([], ["фамилия отца"], ["скан"], ["фамилия отца", "скан"]):
            raise ValueError("Сохраните графы primer.csv. В конце можно добавить «Фамилия отца» и «Скан».")
        for n, fields in enumerate(data, 1):
            if n > 500:
                raise ValueError("В одном списке допустимо до 500 строк.")
            if not any(item.strip() for item in fields):
                continue
            if len(fields) != len(header):
                raise ValueError(f"В строке {n} нужно {len(header)} граф.")
            term, child, father, mother, when, event, style, number = (item.strip() for item in fields[:8])
            extra = dict(zip(header[8:], fields[8:]))
            surname = extra.get("фамилия отца", "").strip()
            scan = extra.get("скан", "").strip() or None
            if term:
                if any((child, father, mother, when, event, style, number, surname, scan)):
                    raise ValueError(f"Строка {n}. Запрос к каталогу и поиск в книге разделите на две строки.")
                for url, titles in find_sources(catalog, term).items():
                    found = resources.setdefault(url, ([], []))
                    found[0].append(n)
                    found[1].extend(t for t in titles if t not in found[1])
                continue
            if (event or style) and not when:
                raise ValueError(f"Строка {n}. Для события или стиля нужна дата.")
            try:
                if re.fullmatch(r"[0-9]{1,2}\.[0-9]{1,2}\.[0-9]{4}", when):
                    when = date(*reversed(list(map(int, when.split(".")))))
                elif re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", when):
                    when = date.fromisoformat(when)
                elif when:
                    raise ValueError()
                query = dict(child=child, father=father, mother=mother, day=when or None,
                             number=number, scan=scan, event=EVENTS[key(event)], style=STYLES[key(style)], surname=surname)
                hits = find_records(book, **query)
                choices = surname_suggestions(book, hits, **query)
                if choices:
                    suggestions[n] = (surname, choices)
                for other, why in missing_surnames(book, hits, include_unread=include_unread, **query):
                    gaps.setdefault(other["number"], (other, []))[1].append((n, why))
            except (KeyError, ValueError):
                raise ValueError(f"Строка {n}. Сверьте номер, скан, дату, событие и стиль с примером.") from None
            if hits:
                counts[n] = len(hits)
            for record, reasons in hits:
                records.setdefault(record["number"], (record, []))[1].append((n, reasons))
    if not (records or resources or gaps or suggestions):
        return ""
    out = ["# Находки по списку", "",
           "Запросы пронумерованы по строкам исходной таблицы после заголовка. Показаны только совпадения.", ""]
    if gaps:
        out[2] = "Номер запроса — строка таблицы после заголовка. Для запросов с фамилией отдельно отмечены строки, где она не прочитана."
    if records:
        spreads = {}
        for record, matches in records.values():
            spreads.setdefault(int(record["leaf"]), []).append((record, matches))
        out += ["## Верхние Серги · Введенская церковь · 1916 год", "",
                f"Записей в указателе — {len(records)}. Разворотов для сверки — {len(spreads)}. ГАСО, ф. 6, оп. 11, д. 403.", "",
                "Даты в книге по старому стилю. Имена прочитаны предварительно. Сначала сверьте по скану родителей и обе даты. Родство требует отдельного подтверждения.", "",
                "| Запрос | Записей |", "|---|---:|"]
        out.extend(f"| {n} | {total} |" for n, total in counts.items())
        out.extend(["", "Одна запись может подходить нескольким запросам. Номера М и Ж относятся к разным рядам."])
        for leaf, group in sorted(spreads.items()):
            url = group[0][0]["url"]
            out.extend(["", f"### [Л. {leaf} об. — {leaf+1} · открыть скан]({url})"])
            for row, matches in group:
                number = row["number"]
                out.extend(["", f"#### [{number} · {row['child']}]({card_url(number)})", ""])
                for n, reasons in matches:
                    why = " — " + " или ".join(reasons) if reasons else ""
                    out.append(f"- Запрос {n}{why}.")
                out.extend(date_lines(row))
                for col, role in (("father", "Отец"), ("mother", "Мать")):
                    if row[col] and not (col=="father" and row["number"]=="М31"):
                        out.append(f"- {role} — {row[col]}.")
                if row["father_surname"]:
                    out.append(f"- Фамилия отца по указателю — {row['father_surname']}.")
                if number in gaps:
                    _, queries = gaps.pop(number)
                    out.append("- По другим признакам для запросов " + gap_queries(queries) + ". " + GAP_NOTE)
                out.append("- [ ] Сверено с рукописью")
        out.extend(["", SURNAME_SCOPE])
    if gaps:
        if not records:
            out.extend(["## Верхние Серги · Введенская церковь · 1916 год", "", SURNAME_SCOPE])
        out.extend(["", "### Дополнительно по другим признакам, вне подсчёта по фамилии" if records
                    else "### Строки для проверки по именам и датам", "", GAP_NOTE, ""])
        for other, queries in gaps.values():
            out.append(gap_line(other))
            out.append("  - Запросы — " + gap_queries(queries))
    if suggestions:
        out[2] = "Номер запроса — строка таблицы после заголовка. Похожие фамилии и строки без фамилии не входят в число совпадений."
        for n, (surname, choices) in suggestions.items():
            out.extend(suggestion_lines(surname, choices, f"Запрос {n} · "))
    if records or gaps or suggestions:
        out.extend(["", "Если сомневаетесь в чтении, откройте карточку по номеру и выберите «Узнать цену сверки этой записи». Стоимость и срок согласуются отдельно."])
    if resources:
        out.extend(["", "## Куда обратиться", "", "Совпадения по названиям ресурсов. Проверьте территорию и период по описи.", ""])
        for url, (numbers, titles) in resources.items():
            label = ", ".join(map(str, numbers))
            out.append(f"- № {label} · {' / '.join(titles)} — <{url}>")
        if "https://archives.tverreg.ru/" in resources:
            out.extend(["", "### Тверская область",
                        "", "[Форма о рождении с XVIII века по 1925 год включительно](https://archives.tverreg.ru/request_forms?p_p_id=requestPortlet&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&_requestPortlet_request_type_id=5) · [Все формы](https://archives.tverreg.ru/request_forms)",
                        "", "Перед входом подготовьте ФИО, дату и место рождения, сведения об отце и матери, вероисповедание. Проверьте, где крестили или регистрировали рождение. Укажите цель и способ получения ответа. Для отправки нужна регистрация. Если сведения неизвестны, уточните у архива, как заполнить поля."])
        if "https://gato.tularegion.ru/" in resources:
            out.extend(["", "### Тульская область", "",
                        "[Генеалогический поиск](https://gato.tularegion.ru/readingrooms/genealogy) · [Прейскурант](https://gato.tularegion.ru/pricelist) · [Подать запрос](https://gato.tularegion.ru/private/rq)",
                        "", "Уточните, нужна ли копия известного листа, поиск отдельного факта или исследование нескольких поколений. Это разные позиции прейскуранта. Для подачи через кабинет потребуется вход."])
        out.extend(["", "### Черновик для архива", "", "Здравствуйте! Ищу [событие, место, год и имя]. Подскажите, сохранилась ли книга за этот период, каков её шифр и можно ли посмотреть сканы? Если требуется платный поиск, прошу заранее сообщить стоимость и срок. Платную работу прошу начать только после моего согласия."])
    out.extend(["", f"[Поиск по архивам]({PICKER}route) · [Согласовать стоимость сверки одной записи]({PICKER}sverka)", ""])
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description="Подбор открытых источников или записей о крещении")
    actions = parser.add_subparsers(dest="action", required=True)
    places = actions.add_parser("places", help="Село, район или шифр дела ГАТО")
    places.add_argument("query", help="Например, Дальняя Липовица или 1049-5-11")
    places.add_argument("--year", type=int, help="Год метрической книги")
    places.add_argument("--save", type=Path, help="Сохранить найденное в новом файле Markdown")
    sources = actions.add_parser("sources", help="Поиск по заголовкам ресурсов")
    sources.add_argument("term", help="Регион или название архива")
    sergi = actions.add_parser("sergi", help="Верхние Серги, крещения 1916 года")
    for option in ("child", "father", "mother", "number"):
        sergi.add_argument("--"+option, default="")
    sergi.add_argument("--scan", help="Скан ГАСО, ссылка или номер изображения из семи цифр")
    sergi.add_argument("--surname", default="", help="Фамилия отца по указателю, например Округин")
    sergi.add_argument("--save", type=Path, help="Сохранить результат в новом файле Markdown")
    sergi.add_argument("--date", type=date.fromisoformat, metavar="YYYY-MM-DD")
    sergi.add_argument("--style", choices=("either", "old", "new"), default="either")
    sergi.add_argument("--event", choices=("either", "birth", "baptism"), default="either")
    many = actions.add_parser("list", help="Сводка по списку запросов из CSV или TSV")
    many.add_argument("table", type=Path)
    many.add_argument("--save", type=Path, help="Сохранить находки в новый файл Markdown")
    for action in (sergi, many):
        action.add_argument("--include-unread", action="store_true",
                            help="При поиске по фамилии отдельно показать строки без неё по двум именам или имени ребёнка и дате.")
    args = parser.parse_args()
    if args.action == "places":
        try:
            hits = find_places(rows("places.tsv"), args.query, args.year)
            if hits:
                report = "\n".join(render_places(hits)) + "\n"
                if args.save:
                    if args.save.suffix.lower() != ".md":
                        raise ValueError("Укажите имя нового файла Markdown с расширением .md.")
                    with args.save.open("x", encoding="utf-8", newline="") as dst:
                        dst.write(report)
                else:
                    print(report, end="")
        except FileExistsError:
            parser.error("Этот файл уже существует. Выберите новое имя.")
        except OSError:
            parser.error("Проверьте доступ к файлам.")
        except ValueError as exc:
            parser.error(str(exc))
        return
    if args.action == "list":
        try:
            if args.save and args.save.suffix.lower() != ".md":
                raise ValueError("Для сводки укажите новое имя файла с расширением .md.")
            report = batch(args.table, include_unread=args.include_unread)
            if report:
                if args.save:
                    with args.save.open("x", encoding="utf-8", newline="") as dst:
                        dst.write(report)
                else:
                    print(report, end="")
        except FileExistsError:
            parser.error("Файл уже существует. Выберите новое имя для сводки.")
        except (UnicodeError, csv.Error, OSError):
            parser.error("Проверьте доступ к файлам, кодировку UTF-8 и формат таблицы.")
        except ValueError as exc:
            parser.error(str(exc))
        return
    if args.action == "sources":
        if not words(args.term):
            parser.error("Укажите поисковые слова.")
        hits = find_sources(rows("sources.tsv"), args.term)
        if not hits:
            return
        print("# Подходящих адресов в каталоге —", len(hits))
        for url, titles in hits.items():
            print("\n- " + " / ".join(titles) + " — <" + url + ">")
        print("\nУточните территорию, период и наличие дела в каждом выбранном источнике.")
        return
    if not args.date and (args.style != "either" or args.event != "either"):
        parser.error("Для стиля или вида даты нужен параметр --date.")
    try:
        book = rows("sergi.tsv")
        query = dict(number=args.number, scan=args.scan, child=args.child, father=args.father, surname=args.surname,
                     mother=args.mother, day=args.date, event=args.event, style=args.style)
        hits = find_records(book, **query)
        gaps = missing_surnames(book, hits, include_unread=args.include_unread, **query)
        choices = surname_suggestions(book, hits, **query)
        if hits or gaps or choices:
            lines = list(render(hits, gaps))
            if choices:
                lines.extend(suggestion_lines(args.surname, choices))
            report = "\n".join(lines) + "\n"
            if args.save:
                if args.save.suffix.lower() != ".md":
                    raise ValueError("Выберите новое имя файла Markdown с расширением .md.")
                with args.save.open("x", encoding="utf-8", newline="") as dst:
                    dst.write(report)
            else:
                print(report, end="")
    except FileExistsError:
        parser.error("Этот файл уже существует. Выберите новое имя.")
    except OSError:
        parser.error("Проверьте доступ к файлам.")
    except ValueError as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")
    main()

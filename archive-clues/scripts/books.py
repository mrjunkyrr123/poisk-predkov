"""Look up public catalogue entries. No network, model, or family data required."""
import argparse
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1] / "references"
HOUSE, PARISH, PDF = json.loads((ROOT / "books.json").read_bytes())
SITE = "https://moya-rodoslovnaya.ru/"
SOURCE = "?from=github#"
SCOPE = ("Указатель описаний. Сверьте регион, название и годы по описи. "
         "Крайние даты могут включать пропуски. Копии могут повторять одну запись. "
         "Наличие сведений о семье проверяют по листам.")
LABEL = {"m": "Метрическая книга", "birth": "Только рождения", "b": "Брачные обыски",
         "i": "Исповедная ведомость", "a": "Пропустившие исповедь", "h": "Исповедь на дому",
         "t": "Тетрадь об исповедовавшихся", "d": "Сведения об исповеди в тетради обязанностей духовенства"}
KINDS = {"birth": ("m", "birth"), "death": ("m",), "marriage": ("m", "b"),
         "house": ("i", "d", "t", "a", "h"), "any": tuple(LABEL)}
TYPES = {"село": "с", "дер": "д", "деревня": "д", "станция": "ст", "пос": "п", "поселок": "п",
         "д": "д", "с": "с", "п": "п", "ст": "ст"}
ISK = r"искитимского района|искитимский (?:район|р н)|новосибирск(?:ая|ой) (?:область|области|обл)|нсо"
VYT = r"вытегорск(?:ий уезд|ого уезда)|олонецк(?:ая губерния|ой губернии)|вологодск(?:ая|ой) (?:область|области|обл)"


def words(s, area=None):
    value = " ".join(re.findall(r"[^\W_]+", s.casefold().replace("ё", "е")))
    if area:
        value = " ".join(re.sub(r"\b(?:" + area + r")\b", " ", value).split())
    return value


def village(s):
    parts = s.split()
    typ = TYPES[parts.pop(0)] if parts and parts[0] in TYPES else ""
    return typ, "".join(parts)


def parish(s):
    return " ".join(re.sub("ской$|ского$|скому$|скую$", "ская", re.sub("^вытегр[ыауе]$", "вытегра", w))
                    for w in s.split() if w not in {"церковь", "церкви", "приход", "прихода", "г", "город"})


def signature(s):
    prefix = r"^(?:государственный архив вологодской области(?: \(гаво\))?|гаво(?: \(вологодская область\))?)[· ,.:]+"
    ref = re.sub(prefix, "", " ".join(s.casefold().split()))
    match = (re.fullmatch(r"(\d+)\s*[./-]\s*(\d+)\s*[./-]\s*(\d+)", ref)
             or re.fullmatch(r"ф(?:онд)?\.?\s*№?\s*(\d+)[\s,.;·/]+оп(?:ись)?\.?\s*№?\s*(\d+)[\s,.;·/]+д(?:ело)?\.?\s*№?\s*(\d+)\.?", ref))
    return ".".join(str(int(x)) for x in match.groups()) if match else None


VILLAGES = [(village(words(name)), name, anchor, entries) for name, anchor, entries in HOUSE]
CHURCHES = []
for title, slug, entries in PARISH:
    a, b = [parish(words(x)) for x in title.split(" · ")]
    CHURCHES.append(({a, a + " " + b, b + " " + a}, title, slug, entries))


def search(query, year, event="any"):
    if type(year) is not int or not 1000 <= year <= 2099 or event not in KINDS:
        raise ValueError("Проверьте год и вид события.")
    if not isinstance(query, str) or not words(query) or len(query) > 100:
        raise ValueError("Укажите селение, церковь или шифр дела. До 100 знаков.")
    hits = []
    if event in ("house", "any"):
        area = words(query, ISK)
        council = area.endswith(" сельсовет")
        typ, key = village(area.removesuffix(" сельсовет"))
        for (t, k), name, anchor, rows in VILLAGES:
            if key != k or (typ and typ != t):
                continue
            for start, end, fund, district, page, kind, note in rows:
                if not start <= year <= end or (council and kind != "сельсовет"):
                    continue
                hits.append(dict(region="Искитимский район Новосибирской области",
                                 place=name + (" сельсовет" if kind == "сельсовет" else ""),
                                 book="Посемейный список" if kind == "список" else "Похозяйственная книга",
                                 dates=str(start) if start == end else f"{start}–{end}",
                                 reference=f"Фонд {fund} · {district}", location=f"Путеводитель, стр. {page}",
                                 note=note, url=PDF + str(page),
                                 guide=SITE + "pohozyaystvennye-knigi.html" + SOURCE + anchor))
        if key == "рябчинка" and typ in ("", "п") and not council and 1949 <= year <= 1999:
            hits.append(dict(region="Искитимский район Новосибирской области", place="п. Рябчинка",
                             book="Похозяйственная книга", dates="1949-199 гг. (так в источнике)",
                             reference="Фонд 60 · Чернореченский", location="Путеводитель, стр. 19",
                             note="Год не подтверждён. Последняя цифра отсутствует. Уточните даты в описи.",
                             url=PDF + "19", guide=SITE + "pohozyaystvennye-knigi.html" + SOURCE + "ryabchinka"))
    term, code = parish(words(query, VYT)), signature(query)
    for names, name, anchor, rows in CHURCHES:
        if not code and term not in names:
            continue
        for kind, dates, period, ref, number, leaf, note, detailed in rows:
            if (code and ref != code) or year not in period or kind not in KINDS[event]:
                continue
            f, o, d = ref.split(".")
            hits.append(dict(region="Вытегорский уезд", archive="Государственный архив Вологодской области", place=name, book=LABEL[kind], dates=dates,
                             reference=f"ГАВО, ф. {f}, оп. {o}, д. {d}",
                             location=("л. " + leaf if leaf else "Листы уточнить") + ("" if detailed else " · по заголовку"),
                             note=note, url="https://gosarchive.gov35.ru/archive1/unit/" + number,
                             guide=SITE + "vytegorskiy-uezd.html" + SOURCE + anchor))
    return hits


def report(hits, year):
    if not hits:
        return ""
    lines = [f"# Где искать запись за {year} год", "", SCOPE, ""]
    for row in hits:
        lines.extend([f"## {row['place']} · {row['reference']}", "",
                      f"{row['region']} · {row['book']} · {row['dates']}", "",
                      f"[{row['location']}]({row['url']}) · [Другие годы]({row['guide']})", ""])
        if row.get("archive"):
            lines.extend([row["archive"] + ". Сверьте область, если в выписке только сокращение ГАВО.", ""])
        if row["note"]:
            lines.extend([row["note"], ""])
    lines += ["## Первая проверка", "",
              "Сверьте место и вид документа. Запросите в архиве нужный раздел с заголовками граф и оборотом листа. "
              "Уточните срок и стоимость до заказа.", "",
              "Для чтения с ИИ передайте разрешённый фрагмент отдельно от семейной версии. "
              "Попросите привести заголовки, даты, роли и дословную цитату о родстве с номером строки. "
              "Если указано только совместное проживание, родство остаётся открытым вопросом.", "",
              f"[Подобрать архив и подготовить запрос]({SITE}poisk-predkov.html{SOURCE}route) · "
              f"[Узнать цену сверки одного листа]({SITE}poisk-predkov.html{SOURCE}sverka)", ""]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=SCOPE)
    parser.add_argument("query", help="Селение, церковь или шифр дела ГАВО")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--event", choices=KINDS, default="any")
    parser.add_argument("--save", type=Path, help="Новый файл .md")
    args = parser.parse_args()
    try:
        text = report(search(args.query, args.year, args.event), args.year)
        if not text:
            return
        if args.save:
            if args.save.suffix.lower() != ".md":
                parser.error("Нужен файл .md.")
            with args.save.open("x", encoding="utf-8", newline="") as out:
                out.write(text)
        else:
            sys.stdout.buffer.write(text.encode())
    except ValueError as exc:
        parser.error(str(exc))
    except FileExistsError:
        parser.error("Выберите новое имя файла.")
    except OSError:
        parser.error("Не удалось записать файл.")


if __name__ == "__main__":
    main()

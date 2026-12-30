"""Local lookup in the partial 1995 Cheboksary District memorial book index."""
import argparse
from collections import Counter
import functools
import hashlib
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1] / "references"
FILE = "cheboksary-given-full.json"
HASH = "d0fb9cede8fa47f4f259a8657bcf734a85509ba2c23a6ccd473a176a8cecf3a7"
HEADINGS = "c2ebe6a58af90a16de62b61653bea388f98321f80c2e5a841741f3e14656ec23"
PDF = "https://kugesilib.ru/images/dokyment/kniga_pamati.pdf#page="
ATLAS = "https://moya-rodoslovnaya.ru/kniga-pamyati-cheboksarskogo-rayona.html?from=mcbook#rvk-"
SCOPE = ("Книга Памяти Чебоксарского района, 1995. Неполный указатель по текстовому слою. "
         "Сверьте заголовок раздела и строку по изображению. Числа совпадений относятся ко всей книге в пределах указателя. "
         "До проверки по донесениям не объединяйте строки по ФИО, году и военкомату.")


def norm(text):
    return " ".join(text.lower().replace("ё", "е").replace("‑", "-").split())


def source(name, expected):
    try:
        raw = (ROOT / name).read_bytes()
    except OSError:
        raise ValueError("Для поиска по Книге Памяти распакуйте полный комплект с сайта "
                         "https://moya-rodoslovnaya.ru/assets/archive-clues.zip или добавьте указатель по инструкции MCP.md.") from None
    if hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError("Версия указателя не совпадает. Распакуйте полный комплект в новую папку.")
    return json.loads(raw)


@functools.lru_cache(maxsize=1)
def load():
    index = source(FILE, HASH)
    groups = source("district-headings.json", HEADINGS)
    records, by_name, by_year = [], Counter(), Counter()
    for first, lines in index.items():
        for line in lines:
            last, middle = line[:-10].split()
            born = int(line[-10:-6])
            pos = line[-6:]
            page, side, top = int(pos[:3]), pos[3], int(pos[4:])
            # A full-width council heading can start midway down either column.
            _, _, council, sections = next(g for g in reversed(groups) if g[:2] < [page, top])
            heading, _, _, village = next(s for s in reversed(sections) if s[:3] < [page, side, top])
            name = tuple(norm(part) for part in (last, first, middle))
            by_name[name] += 1
            by_year[name, born] += 1
            record = dict(name=" ".join(name).title(), year=born, village=village, council=council,
                          page=page, column="левая" if side == "Л" else "правая", percent_from_top=top,
                          section=PDF + str(heading), scan=PDF + str(page),
                          card=ATLAS + pos.replace("Л", "l").replace("П", "r"))
            records.append((name, norm(village), norm(council), record))
    for name, _, _, r in records:
        r.update(same_name=by_name[name], same_name_year=by_year[name, r["year"]])
    return sorted(records, key=lambda a: a[3]["card"])


def search(surname="", first="", middle="", village="", council="", year=None):
    if year is not None and (type(year) is not int or not 1800 <= year <= 1945):
        raise ValueError("Укажите год рождения от 1800 до 1945.")
    requested_place = bool(village.strip())
    village = re.sub(r"^(?:(?:село|деревня|поселок|с|д|дер|п|пос)\s+|(?:д|с|п|дер|пос)\.\s*)", "", norm(village))
    council = re.sub(r" сельсовет$", "", norm(council))
    if requested_place and not village:
        raise ValueError("Укажите название населённого пункта.")
    if not any(x.strip() for x in (surname, first, middle, village, council)):
        raise ValueError("Укажите фамилию, имя, отчество, село или сельсовет.")
    query = tuple(map(norm, (surname, first, middle, village, council)))
    return [dict(row) for fio, town, area, row in load()
            if (year is None or row["year"] == year)
            and all(not term or term == value for term, value in zip(query, (*fio, town, area)))]


def report(rows):
    if not rows:
        return ""
    lines = ["# Книга Памяти Чебоксарского района · 1995", "", SCOPE, ""]
    for r in rows:
        lines.extend([f"## {r['name']} · {r['year']} г. р.", "",
                      f"[{r['village']} · {r['council']} сельсовет]({r['section']})",
                      f"[PDF, стр. {r['page']}, {r['column']} колонка, около {r['percent_from_top']}% сверху]({r['scan']})",
                      f"В указателе с тем же ФИО — {r['same_name']}, с тем же ФИО и годом — {r['same_name_year']}.",
                      f"[Карточка для родных и сравнение]({r['card']})", ""])
    lines.extend(["## Проверка с ИИ", "", "По каждому изображению выпиши заголовок раздела, ФИО, год рождения, "
                  "военкомат, звание, дату и причину выбытия. Отметь расхождения. Если скан не открыт, "
                  "не выдавай текст указателя за прочитанную запись. Для проверки родства найди адрес и имя родного в донесении.", ""])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=SCOPE)
    for field in ("surname", "first", "middle", "village", "council"):
        parser.add_argument("--" + field, default="")
    parser.add_argument("--year", type=int, help="Год рождения")
    parser.add_argument("--save", type=Path, help="Новый файл .md")
    args = vars(parser.parse_args())
    dest = args.pop("save")
    try:
        if dest and dest.suffix.lower() != ".md":
            parser.error("Нужен новый файл с расширением .md.")
        result = report(search(**args))
        if not result:
            return
        if dest:
            with dest.open("x", encoding="utf-8", newline="") as stream:
                stream.write(result)
        else:
            sys.stdout.buffer.write(result.encode("utf-8"))
    except FileExistsError:
        parser.error("Файл уже существует. Выберите другое имя.")
    except OSError:
        parser.error("Не удалось записать файл.")
    except ValueError as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()

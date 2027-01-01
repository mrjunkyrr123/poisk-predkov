"""Check a transcription against the public 1916 index. Local files only."""
import argparse
import csv
from collections import Counter
from pathlib import Path

INDEX = Path(__file__).resolve().parent / "archive-clues/references/sergi.tsv"
STEPS = ((), ("birth",), ("birth", "baptism"), ("birth", "baptism", "url"))
LABELS = ("Имена", "+ рождение", "+ крещение", "+ разворот")


def read_index():
    with INDEX.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter="\t"))
    if len({r["number"] for r in rows}) != len(rows):
        raise ValueError("Повторяется номер записи")
    return rows


def parents(row):
    return row["father"], row["mother"]


def adjacent(rows, i):
    for j in (i - 1, i + 1):
        if 0 <= j < len(rows) and rows[i]["url"] == rows[j]["url"]:
            yield rows[j]


def compatible(row, pair):
    return all(not name or name == value for name, value in zip(parents(row), pair))


def audit(rows):
    counts = Counter()
    results = [Counter() for _ in STEPS]
    by_name = {}
    for row in rows:
        by_name.setdefault(row["child"], []).append(row)
    for i, row in enumerate(rows):
        for other in adjacent(rows, i):
            pair = parents(other)
            if not all(parents(row) + pair):
                counts["blank"] += 1
                continue
            if pair == parents(row):
                counts["same"] += 1
                continue
            counts["changed"] += 1
            hits = [x for x in by_name[row["child"]] if compatible(x, pair)]
            for keys, result in zip(STEPS, results):
                hits = [x for x in hits if all(x[k] == row[k] for k in keys)]
                if not hits:
                    result["empty"] += 1
                elif len(hits) > 1:
                    result["many"] += 1
                elif not all(parents(hits[0])):
                    result["gap"] += 1
                else:
                    result["single"] += 1
                    result["adjacent"] += int(hits[0] is other)
    return counts, results


def describe(row):
    pair = " и ".join(x or "?" for x in parents(row))
    return (f"{row['number']} · {row['child']} · рождение {row['birth']} · "
            f"крещение {row['baptism']} · {pair}")


def inspect(rows, number, pair):
    i = next((i for i, row in enumerate(rows) if row["number"] == number), None)
    if i is None:
        raise ValueError("Такого номера в указателе нет. Пример номера — Ж180")
    row = rows[i]
    near = list(adjacent(rows, i))
    lines = [row["url"], "Выбранная строка", describe(row), "Рядом в указателе"]
    lines.extend([describe(x) for x in near] or ["Других строк этого разворота рядом нет."])
    if pair:
        matches = [x["number"] for x in near if parents(x) == pair]
        if parents(row) == pair:
            lines.append("Имена совпали с выбранной строкой указателя. Родство требует проверки.")
        elif compatible(row, pair):
            lines.append("В выбранной строке есть пропуск. Для проверки нужен скан.")
        else:
            lines.append("Имена расходятся с выбранной строкой. Проверьте номер на скане.")
        if matches:
            lines.append("Та же пара имён в соседних строках — " + ", ".join(matches) + ".")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", help="Номер с буквой М или Ж, например Ж180")
    parser.add_argument("--father")
    parser.add_argument("--mother")
    args = parser.parse_args()
    rows = read_index()
    pair = tuple((v or "").strip() for v in (args.father, args.mother))
    if args.father is not None or args.mother is not None:
        if not (args.record and all(pair)):
            parser.error("Для сверки укажите --record, --father и --mother вместе")
    if args.record is not None:
        try:
            print(inspect(rows, args.record.strip().upper(), pair if all(pair) else None))
        except ValueError as exc:
            parser.error(str(exc))
        return
    counts, results = audit(rows)
    print(f"Строк {len(rows)}, направленных подстановок {sum(counts.values())}")
    print(f"Пропуски {counts['blank']}, без изменения {counts['same']}, проверено {counts['changed']}")
    print("Критерии | Одна чужая | Из них соседняя | Несколько | Одна с пропуском | Нет")
    for title, result in zip(LABELS, results):
        print(title, *(result[key] for key in ("single", "adjacent", "many", "gap", "empty")), sep=" | ")


if __name__ == "__main__":
    main()

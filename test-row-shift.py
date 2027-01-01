from row_shift import read_index, inspect, audit, adjacent

rows = read_index()
counts, stats = audit(rows)
assert len(rows) == 354
assert counts == {"blank": 22, "same": 12, "changed": 522}
for result, expected in zip(stats, [(95,70,16,2,409), (33,32,0,0,489), (29,28,0,0,493), (28,28,0,0,494)]):
    assert tuple(result[k] for k in ("single", "adjacent", "many", "gap", "empty")) == expected
assert len(stats) == 4
assert "расходятся" in inspect(rows, "Ж180", ("Спиридон", "Екатерина"))
assert "строках — Ж181." in inspect(rows, "Ж180", ("Спиридон", "Екатерина"))
assert "совпали" in inspect(rows, "Ж181", ("Спиридон", "Екатерина"))
assert "1916-12-24" in inspect(rows, "Ж180", None)
a = dict(rows[0], number="a", father="А", mother="Б")
b = dict(a, number="b", father="В", mother="Г")
c = dict(b, number="c", father="", url="other")
assert list(adjacent([a,b,c], 0)) == [b]
assert list(adjacent([a,b,c], 2)) == []
assert "есть пропуск" in inspect([a,b,c], "c", ("В","Г"))
assert audit([a,b,c])[1][0]["many"] == 1
assert audit([a,b,c])[1][-1]["single"] == 2
try:
    inspect(rows, "Ж999", None)
except ValueError:
    pass
else:
    raise AssertionError("unknown row accepted")
print("PASS 354 rows, both directions, neighboring scan boundary, blanks and dates")

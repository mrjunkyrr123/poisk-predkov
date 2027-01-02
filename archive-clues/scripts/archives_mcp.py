"""Read-only MCP stdio interface for the bundled public indexes. Python 3.9+."""
from datetime import date
import json
from pathlib import Path
import re
import runpy
import sys

revisions = runpy.run_path(str(Path(__file__).with_name("revisions.py")))
photos = runpy.run_path(str(Path(__file__).with_name("photos.py")))
books = runpy.run_path(str(Path(__file__).with_name("books.py")))
memory = runpy.run_path(str(Path(__file__).with_name("memory.py")))
find = runpy.run_path(str(Path(__file__).with_name("find.py")))
book = find["rows"]("sergi.tsv")
catalog = find["rows"]("sources.tsv")
places = find["rows"]("places.tsv")
current = "2026-07-28"
legacy = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
versions = [current, *legacy]
caps = {"tools": {"listChanged": False}}
info = {"name": "archive-clues", "version": "1.12.1"}
guidance = ("Используй только открытые сведения. Показывай найденные строки раздельно, "
            "с номером, ссылками на скан и карточку. Не утверждай родство. "
            "Пустую выдачу не сохраняй и не иллюстрируй.")
size = 12


def text(description, **extra):
    return dict(type="string", description=description, minLength=1, maxLength=100, **extra)


def tool(name, description, fields, required=()):
    fields["offset"] = {"type": "integer", "minimum": 0, "maximum": 5903 if name == "cheboksary_memory" else 6194 if name == "archive_revisions" else 354,
                        "description": "Для продолжения передай next_offset из прошлого ответа."}
    return {"name": name, "description": description,
            "inputSchema": {"type": "object", "properties": fields,
                            "additionalProperties": False, "required": list(required)},
            "annotations": {"readOnlyHint": True, "openWorldHint": False,
                            "destructiveHint": False, "idempotentHint": True}}


tools = [
    tool("archive_revisions", "Ревизские сказки по деревне. РГАДА, фонд 350, 12 уездов. "
         "Нужны place, reference или row. Проверь suggestion отдельно от найденных строк. "
         "Покажи warnings, index_url, inventory_url и check. Сверь next_offset.",
         {"place": text("Название без слов деревня или село, например Покровское."),
          "district": text("Исторический уезд, например Нижегородский."),
          "stan": text("Стан, например Закудемский."),
          "revision": text("Номер ревизии или перепись 1710 года.", enum=list(revisions["REVISIONS"])),
          "reference": text("Опись и дело фонда 350, например 2/1949."),
          "row": text("Номер строки указателя, например 4008.")}),
    tool("photo_marks", "Проверить фамилию на паспарту. Локально по 54 описаниям снимков. "
         "Укажи фамилию, адрес или телефон с бланка. Проверь next_offset. Две надписи ищи на одном бланке, улицу и дом в одном адресе. Не устанавливай личность по подписи.",
         {"mark": text("Одна фамилия с возможными инициалами или ролью, например от М. Орлова."),
          "second": text("Другая фамилия на том же снимке, например Боруцкого. Нужен также mark."),
          "street": text("Город, улица или телефон ателье, например Шуя, Миллионная.")}),
    tool("cheboksary_memory", "Книга Памяти Чебоксарского района, 1995. "
         "Неполный указатель, 5 903 записи. Нужен хотя бы один именной или географический признак. "
         "В ZIP с сайта данные уже есть, для версии из GitHub добавьте указатель по MCP.md.",
         {"surname": text("Фамилия, например Иванов."), "first": text("Имя, например Андрей."),
          "middle": text("Отчество."), "village": text("Название села или деревни, например Кугеси."),
          "council": text("Сельсовет, например Кугесьский."),
          "rvk": text("Только по просьбе о ссылке на «Память народа» без фамилии. Нужны first, middle и year. "
                      "Военкомат, например Ишлейский, не ограничивает местный поиск."),
          "year": {"type": "integer", "minimum": 1800, "maximum": 1945, "description": "Год рождения."}}),
    tool("archive_books", "Искитимский район по селению или Вытегорский уезд по церкви или шифру ГАВО. "
         "Описание книг по году без имён. Учитывай предупреждения о датировке и копиях.",
         {"query": text("Селение, церковь или шифр. Например, станция Евсино, Андомская или 1057.1.17."),
          "year": {"type": "integer", "minimum": 1000, "maximum": 2099, "description": "Год поиска."},
          "event": text("Состав семьи, рождение, смерть, брак или все виды.", enum=list(books["KINDS"]))},
         ("query", "year")),
    tool("archive_places", "Книги Тамбовского и Новоторжского уездов по месту или шифру ГАТО. Для Твери укажи область или уезд. "
         "Разделы липецкой Книги Памяти по району, примеры Климентьево и Троекурово. Без ФИО.",
         {"query": text("Целое название села, района, области или шифр, например 1049-5-11."),
          "year": {"type": "integer", "minimum": 1000, "maximum": 2099,
                   "description": "Только год метрической книги. Для Книги Памяти пропусти."}}, ("query",)),
    tool("archive_sources", "Найти ресурсы по названию или региону в локальном каталоге. Без сетевых запросов.",
         {"region": text("Регион или название учреждения, например Тверская область.")}, ("region",)),
    tool("sergi_baptisms", "Только Верхние Серги, Введенская церковь, книга 1916 года. "
         "Нужно имя, фамилия отца, номер, скан или дата. В 136 строках прочитаны 57 фамилий. "
         "Покажи все surname_suggestions отдельно от совпадений. Сохрани фамилию из запроса и предложи сверить сканы. "
         "При нулевом total тоже проверь unread_surnames. Покажи review_note как версию по скану, "
         "оставь father_surname пустой, если его нет в указателе. "
         "При birth.disputed покажите все birth.readings и предупреждение, без выбора одной даты.",
         {"number": text("Номер, например М27, Ж48 или № 1. Без буквы проверяются оба ряда."),
          "scan": text("Ссылка на скан ГАСО без параметров или семь цифр, например 1343983. Поиск только в указателе."),
          "child": text("Личное имя ребёнка, именительный падеж."),
          "surname": text("Только фамилия отца, например Округин. Пустые фамилии не засчитываются."),
          "father": text("Личное имя отца."), "mother": text("Личное имя матери."),
          "include_unread": {"type": "boolean", "default": False,
                             "description": "Для фамилии и двух имён или имени ребёнка с датой отдельно показать "
                                            "unread_surnames, даже если total равен нулю. Не подставляй фамилию."},
          "day": text("Дата ГГГГ-ММ-ДД.", pattern=r"^\d{4}-\d{2}-\d{2}$"),
          "event": text("Рождение, крещение или оба варианта.", enum=["birth", "baptism", "either"]),
          "style": text("Старый, новый или оба стиля.", enum=["old", "new", "either"])})
]


def unpack(schema, args):
    if not isinstance(args, dict) or set(args) - schema["properties"].keys() or set(schema["required"]) - args.keys():
        raise ValueError("Проверьте названия и наличие полей.")
    data = {}
    for key, value in args.items():
        spec = schema["properties"][key]
        if spec["type"] == "boolean":
            if type(value) is not bool:
                raise ValueError("Для include_unread передайте true или false.")
        elif key == "year":
            if type(value) is not int or not spec["minimum"] <= value <= spec["maximum"]:
                raise ValueError(f"Год укажите целым числом от {spec['minimum']} до {spec['maximum']}.")
        elif key == "offset":
            if type(value) is not int or not 0 <= value <= spec["maximum"]:
                raise ValueError("Для продолжения передайте next_offset.")
        else:
            if not isinstance(value, str) or not value.strip() or len(value) > spec["maxLength"]:
                raise ValueError("Пустые поля пропустите. До 100 знаков на поле.")
            value = value.strip()
            if "enum" in spec and value not in spec["enum"]:
                raise ValueError("Проверьте событие и календарный стиль.")
        data[key] = value
    return data


def record(row, reasons):
    n, leaf = row["number"], int(row["leaf"])
    result = {"number": n, "child": row["child"], "father": row["father"] or None,
              "mother": row["mother"] or None, "father_surname": row["father_surname"] or None,
              "date_matches": reasons,
              "reference": f"ГАСО, ф. 6, оп. 11, д. 403, л. {leaf} об. — {leaf+1}",
              "scan": row["url"], "card": find["card_url"](n)}
    note = find["review_note"](row)
    if note:
        result["review_note"] = note
    if n == "М31":
        result["father_readings"] = ["Иосиф", "Иоанн"]
        result["father_disputed"] = True
    for key in ("birth", "baptism"):
        pairs = [{"old": old.isoformat(), "new": (old + find["SHIFT"]).isoformat()}
                 for old in find["readings"](row, key)]
        result[key] = pairs[0].copy()
        if len(pairs) > 1:
            result[key].update(disputed=True, readings=pairs, warning=find["DATE_NOTE"])
    return result


def lookup(name, args):
    schema = next((t["inputSchema"] for t in tools if t["name"] == name), None)
    if schema is None:
        raise ValueError("Инструмент не найден.")
    data = unpack(schema, args)
    start = data.pop("offset", 0)
    if name == "photo_marks":
        hits = photos["search"](**data)
        note = photos["SCOPE"]
        page = hits[start:start+size]
    elif name == "cheboksary_memory":
        rvk = data.pop("rvk", "")
        hits = memory["search"](**data)
        portal = memory["portal_link"](data, rvk)
        note = memory["SCOPE"]
        page = hits[start:start+size]
    elif name == "archive_books":
        hits = books["search"](**data)
        note = books["SCOPE"]
        if any(r.get("archive") for r in hits):
            note += " Этот указатель ГАВО относится к Вологодской области. Сверьте область в исходном документе."
        page = hits[start:start+size]
    elif name == "archive_revisions":
        hits = revisions["search"](**data)
        page = [revisions["describe"](hit) for hit in hits[start:start+size]]
        note = revisions["SCOPE"]
    elif name == "archive_places":
        hits = find["find_places"](places, **data)
        note = find["PLACE_SCOPE"]
        page = hits[start:start+size]
        for item in page:
            item["guide"] = find["PICKER"] + find["guide_for"](item)
    elif name == "archive_sources":
        if not find["words"](data["region"]):
            raise ValueError("Укажите регион или учреждение.")
        matches = find["find_sources"](catalog, data["region"])
        hits = [{"titles": titles, "url": url} for url, titles in matches.items()]
        note = "Каталог открытых ресурсов. Наличие нужной записи проверяется отдельно."
        page = hits[start:start+size]
    else:
        if "day" in data:
            try:
                if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", data["day"]):
                    raise ValueError
                data["day"] = date.fromisoformat(data["day"])
            except ValueError:
                raise ValueError("Проверьте дату в формате ГГГГ-ММ-ДД.") from None
        elif "style" in data or "event" in data:
            raise ValueError("Для фильтра по календарю или событию укажите день.")
        include_unread = data.pop("include_unread", False)
        hits = find["find_records"](book, **data)
        note = ("Верхние Серги, Введенская церковь, книга 1916 года. Предварительный указатель. "
                "Пустое имя означает пробел в указателе. Сверьте каждый номер по скану. "
                "Совпадение имён само по себе не подтверждает родство.")
        page = [record(row, why) for row, why in hits[start:start+size]]
    result = {"total": len(hits), "items": page}
    if name == "archive_revisions" and not hits and not start:
        option = revisions["suggestion"](**data)
        if option:
            result["suggestion"] = option
    gaps, choices = [], {}
    if name == "sergi_baptisms" and start == 0:
        gaps = find["missing_surnames"](book, hits, include_unread=include_unread, **data)
        choices = find["surname_suggestions"](book, hits, **data)
    if page or gaps or choices:
        result["scope"] = note
        if name == "cheboksary_memory":
            pairs = memory["comparisons"](hits, page)
            if pairs:
                result["comparisons"] = pairs
                result["scope"] += " " + memory["WARNING"] + " В quote можно запросить цену сверки двух строк."
            if portal:
                result["portal_search"] = portal
                result["scope"] += " " + memory["PORTAL"]
        if name == "sergi_baptisms":
            check = find["next_clue"](hits)
            if check:
                result["next_check"] = check
            result["scope"] += " " + find["SURNAME_SCOPE"]
            if len({r["number"][1:] for r, _ in hits}) < len(hits):
                result["scope"] += " Номера повторяются в мужском и женском рядах. Сверьте букву, имя ребёнка и родителей."
        if choices:
            result["surname_suggestions"] = [
                {"surname": surname, "candidates": [record(row, why) for row, why in candidates]}
                for surname, candidates in choices.items()]
            result["scope"] += " Варианты surname_suggestions вне total. " + find["SUGGEST_NOTE"]
        if gaps:
            result["unread_surnames"] = [record(r, why) for r, why in gaps]
            result["scope"] += " В unread_surnames приведены отдельные строки вне total. " + find["GAP_NOTE"]
        if start + size < len(hits):
            result["next_offset"] = start + size
    return result


def dispatch(msg, state):
    key, method, params = msg["id"], msg.get("method"), msg.get("params", {})
    def error(code, message, **data):
        err = {"code": code, "message": message}
        if data:
            err["data"] = data
        return {"jsonrpc": "2.0", "id": key, "error": err}

    if not isinstance(params, dict) or not isinstance(params.get("_meta", {}), dict):
        return error(-32602, "Invalid params")
    version = params.get("_meta", {}).get("io.modelcontextprotocol/protocolVersion")
    if version is not None and version != current:
        return error(-32022, "Unsupported protocol version", requested=version, supported=versions)
    if method == "initialize":
        requested = params.get("protocolVersion")
        state["legacy"] = requested if requested in legacy else legacy[0]
        out = {"protocolVersion": state["legacy"], "capabilities": caps,
               "serverInfo": info, "instructions": guidance}
    elif method == "server/discover":
        out = {"supportedVersions": versions, "capabilities": caps, "instructions": guidance}
    elif method == "ping":
        out = {}
    elif not version and "legacy" not in state:
        return error(-32600, "Initialize first")
    elif method == "tools/list":
        out = {"tools": tools}
    elif method == "tools/call":
        if params.get("name") not in [t["name"] for t in tools]:
            return error(-32602, "Unknown tool")
        try:
            data = lookup(params["name"], params.get("arguments", {}))
            out = {"content": [{"type": "text", "text": json.dumps(data, ensure_ascii=False)}]}
            if version or state.get("legacy") in legacy[:2]:
                out["structuredContent"] = data
        except ValueError as exc:
            out = {"content": [{"type": "text", "text": str(exc)}], "isError": True}
    else:
        return error(-32601, "Method not found")
    if version and method in ("server/discover", "tools/list"):
        out.update(ttlMs=0, cacheScope="private")
    if version and method in ("server/discover", "tools/list", "tools/call"):
        out["resultType"] = "complete"
    return {"jsonrpc": "2.0", "id": key, "result": out}


def main():
    state = {}
    for raw in sys.stdin.buffer:
        try:
            msg = json.loads(raw.decode("utf-8"))
            if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0":
                reply = {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Invalid request"}}
            elif "id" not in msg or "method" not in msg:
                continue
            else:
                reply = dispatch(msg, state)
        except (ValueError, RecursionError):
            reply = {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
        sys.stdout.buffer.write(json.dumps(reply, ensure_ascii=True, separators=(",", ":")).encode("ascii") + b"\n")
        sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()

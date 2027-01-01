"""Install only the optional Cheboksary index. Not called by the search tools."""
import argparse
import hashlib
from http.client import HTTPException
from pathlib import Path
import runpy
from urllib.request import build_opener, HTTPRedirectHandler

BASE = Path(__file__).resolve().parent
MEMORY = runpy.run_path(str(BASE / "scripts" / "memory.py"))
TARGET = BASE / "references" / MEMORY["FILE"]
URL = "https://moya-rodoslovnaya.ru/assets/" + MEMORY["FILE"]
LIMIT = 512 * 1024


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def download():
    with build_opener(DirectOnly).open(URL, timeout=30) as reply:
        if reply.status != 200 or reply.geturl() != URL:
            raise ValueError("Сайт не подтвердил адрес указателя.")
        return reply.read(LIMIT + 1)


def verify(data):
    if len(data) > LIMIT or hashlib.sha256(data).hexdigest() != MEMORY["HASH"]:
        raise ValueError("Указатель не соответствует этой версии. Проверьте комплект в новой папке.")


def install(target, fetch):
    if target.is_symlink() or target.parent.resolve() != target.parent:
        raise ValueError("Выберите обычную папку без перенаправлений.")
    if target.exists():
        with target.open("rb") as stream:
            verify(stream.read(LIMIT + 1))
        return False
    if not fetch:
        raise ValueError("Файл отсутствует. Для установки с сайта запустите команду с --download.")
    data = fetch()
    verify(data)
    # Exclusive creation preserves any file placed here during the download.
    with target.open("xb") as stream:
        stream.write(data)
    return True


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False, description="Проверка локального указателя Книги Памяти Чебоксарского района.")
    parser.add_argument("--download", action="store_true", help="Загрузить с сайта проекта только недостающий указатель.")
    args = parser.parse_args()
    try:
        changed = install(TARGET, download if args.download else None)
        print("Указатель установлен." if changed else "Указатель уже установлен.")
        print("Проверено строк в указателе —", len(MEMORY["load"]()))
    except (OSError, ValueError, HTTPException) as exc:
        parser.exit(1, f"Не удалось подготовить указатель. {exc}\n")


if __name__ == "__main__":
    main()

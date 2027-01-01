"""Preserve the repository-root command for the standalone skill installer."""
from pathlib import Path
import runpy

if __name__ == "__main__":
    runpy.run_path(str(Path(__file__).resolve().parent / "archive-clues" / "install-memory.py"), run_name="__main__")

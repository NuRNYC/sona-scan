from __future__ import annotations

import json
from pathlib import Path

from .app import analyze


def main() -> None:
    root = Path(__file__).parent
    demo = json.loads((root / "data" / "demo-cupola.json").read_text(encoding="utf-8"))
    report = analyze(demo)
    (root / "data" / "demo-cache.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print("Saved demo cache.")


if __name__ == "__main__":
    main()

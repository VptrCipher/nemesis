from importlib.metadata import distributions
from pathlib import Path
import sys

folder = Path("native/dist/nemesis_intel")
text = []
for name in ("LICENSE", "CREDITS.md"):
    (folder / name).write_bytes(Path(name).read_bytes())
for d in distributions():
    for f in d.files or []:
        if ".dist-info/" in str(f) and f.name.lower().startswith(
            ("notice", "license", "copying")
        ):
            text.append(
                d.name
                + " "
                + d.version
                + "\n"
                + f.locate().read_text(encoding="utf-8", errors="replace")
            )
text.append(
    (Path(sys.base_prefix) / "LICENSE.txt").read_text(
        encoding="utf-8", errors="replace"
    )
)
(folder / "THIRD_PARTY.txt").write_text("\n\n".join(text), encoding="utf-8")

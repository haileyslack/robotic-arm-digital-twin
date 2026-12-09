"""Render editable Graphviz DOT sources into PNG and SVG evidence."""

from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parent
for source in ROOT.glob("*.dot"):
    for kind in ("png", "svg"):
        target = source.with_suffix(f".{kind}")
        subprocess.run(["dot", f"-T{kind}", str(source), "-o", str(target)], check=True)
        print(target.name)

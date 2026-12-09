"""Set the declared deck font in every used chart-workbook font style."""

from __future__ import annotations

from pathlib import Path
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile


MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
ET.register_namespace("", MAIN)


def patch_workbook(content: bytes, family: str) -> bytes:
    files: dict[str, bytes] = {}
    with zipfile.ZipFile(__import__("io").BytesIO(content), "r") as source:
        files = {name: source.read(name) for name in source.namelist()}
    styles_key = "xl/styles.xml"
    if styles_key not in files:
        raise RuntimeError("Embedded chart workbook has no styles.xml")
    root = ET.fromstring(files[styles_key])
    fonts = root.find(f"{{{MAIN}}}fonts")
    if fonts is None:
        fonts = ET.Element(f"{{{MAIN}}}fonts", {"count": "0"})
        root.insert(0, fonts)
    font_items = list(fonts.findall(f"{{{MAIN}}}font"))
    if not font_items:
        font = ET.SubElement(fonts, f"{{{MAIN}}}font")
        ET.SubElement(font, f"{{{MAIN}}}sz", {"val": "11"})
        ET.SubElement(font, f"{{{MAIN}}}name", {"val": family})
        ET.SubElement(font, f"{{{MAIN}}}family", {"val": "2"})
        font_items = [font]
    for font in font_items:
        name = font.find(f"{{{MAIN}}}name")
        if name is None:
            ET.SubElement(font, f"{{{MAIN}}}name", {"val": family})
        else:
            name.set("val", family)
    fonts.set("count", str(len(font_items)))
    files[styles_key] = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    output = __import__("io").BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as target:
        for name, payload in files.items():
            target.writestr(name, payload)
    return output.getvalue()


def main() -> None:
    package = Path(sys.argv[1])
    family = sys.argv[2]
    with zipfile.ZipFile(package, "r") as original:
        entries = {info.filename: original.read(info.filename) for info in original.infolist()}
    workbook_names = [name for name in entries
                      if name.startswith("ppt/") and "/embeddings/" in name and name.endswith(".xlsx")]
    if not workbook_names:
        raise RuntimeError("Expected at least one embedded chart workbook")
    for name in workbook_names:
        entries[name] = patch_workbook(entries[name], family)
    with tempfile.NamedTemporaryFile(dir=package.parent, suffix=".pptx", delete=False) as temp:
        temporary = Path(temp.name)
    try:
        with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as result:
            for name, payload in entries.items():
                result.writestr(name, payload)
        temporary.replace(package)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"Applied {family} to {len(workbook_names)} embedded chart workbook(s)")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Check a Cold Open PPTX using independent archive, XML, and slide readers."""

import argparse
import json
import posixpath
import shutil
import subprocess
import tempfile
import zipfile
from io import BytesIO
from pathlib import Path, PurePosixPath
from xml.etree import ElementTree


DOCUMENT_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify_package(path):
    subprocess.run(["unzip", "-tqq", str(path)], check=True)
    with zipfile.ZipFile(path) as archive:
        entries = archive.namelist()
        names = set(entries)
        check(len(entries) == len(names), "The ZIP contains duplicate package paths.")
        xml = {
            name: ElementTree.fromstring(archive.read(name))
            for name in entries
            if name.endswith((".xml", ".rels"))
        }

    content_types = xml["[Content_Types].xml"]
    overrides = {item.attrib["PartName"].removeprefix("/") for item in content_types.findall("{*}Override")}
    defaults = {item.attrib["Extension"] for item in content_types.findall("{*}Default")}
    check(overrides.issubset(names), "A content type override refers to a missing part.")
    for name in names - overrides - {"[Content_Types].xml"}:
        extension = name.rsplit(".", 1)[-1]
        check(extension in defaults, f"No content type for {name}.")

    relationships = {}
    for name, root in xml.items():
        if not name.endswith(".rels"):
            continue
        location = PurePosixPath(name)
        check(location.parent.name == "_rels", f"Invalid relationship part path {name}.")
        directory = location.parent.parent
        owner = "" if name == "_rels/.rels" else str(directory / location.name.removesuffix(".rels"))
        check(not owner or owner in names, f"Missing relationship owner {owner}.")
        by_id = {}
        for relationship in root.findall("{*}Relationship"):
            identifier = relationship.attrib["Id"]
            check(identifier not in by_id, f"Duplicate relationship {identifier} in {name}.")
            check(relationship.get("TargetMode") != "External", f"Unexpected external relationship in {name}.")
            target = relationship.attrib["Target"]
            joined = posixpath.normpath(str(directory / target)) if not target.startswith("/") else target.lstrip("/")
            check(joined in names, f"{name} points to missing part {joined}.")
            by_id[identifier] = joined
        relationships[owner] = by_id

    for name, root in xml.items():
        for element in root.iter():
            for key, value in element.attrib.items():
                if key.startswith("{" + DOCUMENT_REL_NS + "}"):
                    check(value in relationships.get(name, {}), f"{name} refers to missing relationship {value}.")
    return len(entries), len(xml)


def read_deck(path):
    from PIL import Image
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE

    presentation = Presentation(path)
    runs = []
    notes_lines = []
    picture_counts = []
    images = set()
    for slide in presentation.slides:
        runs.append([
            [run.text for paragraph in shape.text_frame.paragraphs for run in paragraph.runs]
            for shape in slide.shapes if shape.shape_type == MSO_SHAPE_TYPE.TEXT_BOX
        ])
        check(slide.has_notes_slide, f"No speaker notes part for {slide.name}.")
        notes = slide.notes_slide.notes_text_frame
        check(notes is not None, f"No editable speaker notes placeholder for {slide.name}.")
        if runs[-1]:
            check(bool(notes.text.strip()), f"No instructions in the speaker notes for {slide.name}.")
        notes_lines.append([paragraph.text for paragraph in notes.paragraphs])
        pictures = [shape.image for shape in slide.shapes if shape.shape_type == MSO_SHAPE_TYPE.PICTURE]
        picture_counts.append(len(pictures))
        for picture in pictures:
            if picture.sha1 not in images:
                with Image.open(BytesIO(picture.blob)) as image:
                    image.verify()
                images.add(picture.sha1)
    return runs, notes_lines, picture_counts


def compare(expected, actual, label):
    check(len(expected) == len(actual), f"{label} slide counts differ.")
    for index, (expected_page, actual_page) in enumerate(zip(expected, actual), start=1):
        check(expected_page == actual_page,
              f"{label} differ on slide {index}. Expected {expected_page!r}, read {actual_page!r}.")


def render_deck(path, destination):
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cold-open-pptx-") as temporary:
        work = Path(temporary)
        subprocess.run([
            "soffice", "--headless", "--convert-to", "pdf", "--outdir", str(work), str(path.resolve()),
        ], check=True)
        pdf = work / path.with_suffix(".pdf").name
        check(pdf.is_file(), "LibreOffice reported success without producing a PDF.")
        prefix = path.stem + "-slide"
        subprocess.run(["pdftoppm", "-png", "-r", "96", str(pdf), str(work / prefix)], check=True)
        pages = sorted(work.glob(prefix + "-*.png"))
        check(bool(pages), "The PDF rasterizer produced no slide images.")
        for page in pages:
            shutil.copyfile(page, destination / page.name)
        shutil.copyfile(pdf, destination / pdf.name)
    return len(pages)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    parser.add_argument("--expect", type=Path, help="Check ordered native text runs against a JSON array.")
    parser.add_argument("--render", type=Path, help="Convert to PDF and rasterize the slides in this directory.")
    args = parser.parse_args()

    parts, xml_parts = verify_package(args.path)
    runs, notes, pictures = read_deck(args.path)
    if args.expect:
        expected = json.loads(args.expect.read_text(encoding="utf-8"))
        if isinstance(expected, dict):
            compare(expected["runs"], runs, "Text runs")
            compare(expected["notes"], notes, "Speaker notes")
            compare(expected["pictures"], pictures, "Picture counts")
        else:
            compare(expected, runs, "Text runs")
    if args.render:
        check(render_deck(args.path, args.render) == len(runs), "The raster page count differs from the slide count.")
    print(f"{args.path.name}: {parts} ZIP parts, {xml_parts} XML parts, {len(runs)} slides, "
          f"{sum(len(slide) for slide in runs)} editable text boxes, and speaker notes verified.")


if __name__ == "__main__":
    main()

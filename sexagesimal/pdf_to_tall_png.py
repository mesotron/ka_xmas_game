#!/usr/bin/env python3
"""
Convert a PDF into one tall PNG by vertically concatenating rendered pages.

Usage:
  python pdf_to_tall_png.py sexagesimal.pdf out.png --dpi 200
"""

import argparse
import os
import sys

from PIL import Image

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("pdf_path", help="Input PDF path (e.g., sexagesimal.pdf)")
    parser.add_argument("out_png", nargs="?", default=None, help="Output PNG path (default: <pdf_stem>_tall.png)")
    parser.add_argument("--dpi", type=int, default=200, help="Render DPI (default: 200)")
    parser.add_argument("--max-dimension", type=int, default=65000,
                        help="Safety limit for PNG height/width in pixels (default: 65000). "
                             "If exceeded, script will stop with guidance.")
    args = parser.parse_args()

    pdf_path = args.pdf_path
    if not os.path.exists(pdf_path):
        print(f"ERROR: PDF not found: {pdf_path}", file=sys.stderr)
        return 2

    out_png = args.out_png
    if out_png is None:
        stem, _ = os.path.splitext(os.path.basename(pdf_path))
        out_png = f"{stem}_tall.png"

    try:
        import fitz  # PyMuPDF
    except ImportError:
        print(
            "ERROR: Missing dependency PyMuPDF.\n"
            "Install with: pip install pymupdf pillow\n",
            file=sys.stderr,
        )
        return 3

    doc = fitz.open(pdf_path)

    # Convert DPI -> scale factor for PyMuPDF (which uses 72 DPI as 1.0)
    scale = args.dpi / 72.0
    mat = fitz.Matrix(scale, scale)

    page_images: list[Image.Image] = []
    widths: list[int] = []
    heights: list[int] = []

    for i in range(doc.page_count):
        page = doc.load_page(i)
        pix = page.get_pixmap(matrix=mat, alpha=False)  # RGB
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)

        page_images.append(img)
        widths.append(img.width)
        heights.append(img.height)

        print(f"Rendered page {i+1}/{doc.page_count}: {img.width}x{img.height}")

    if not page_images:
        print("ERROR: PDF has no pages.", file=sys.stderr)
        return 4

    max_width = max(widths)
    total_height = sum(heights)

    # Basic sanity checks (very tall images can exceed encoder/viewer limits)
    if max_width > args.max_dimension or total_height > args.max_dimension:
        print(
            "ERROR: Output image would be too large for a single PNG on many systems.\n"
            f"Planned size: {max_width} x {total_height} pixels.\n"
            "Try one or more of:\n"
            "  - lower DPI (e.g., --dpi 150 or --dpi 100)\n"
            "  - output as multiple chunks instead of one file\n",
            file=sys.stderr,
        )
        return 5

    # If pages differ in width, center them on a uniform canvas
    tall = Image.new("RGB", (max_width, total_height), (255, 255, 255))

    y = 0
    for img in page_images:
        x = (max_width - img.width) // 2  # center
        tall.paste(img, (x, y))
        y += img.height

    tall.save(out_png, format="PNG", optimize=True)
    print(f"Saved: {out_png}  ({max_width}x{total_height})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

from pathlib import Path
from PIL import Image
import string

# --- Inputs ---
src_dir = Path(r"C:\Users\grecc\OneDrive\Pictures\Screenshots")
start_n = 2621
end_n = 2648  # inclusive

# Crop rectangle: top-left (4, 90), width 263, height 45
left, top = 4, 90
width, height = 263, 45
right, bottom = left + width, top + height  # PIL crop box is (left, top, right, bottom)

# --- Output naming ---
letters = list(string.ascii_uppercase)  # A..Z
name_map = {}

# 2621..2646 -> A..Z
for i, n in enumerate(range(2621, 2647)):
    name_map[n] = f"{letters[i]}.png"

# 2647..2648 -> GOODBYE_*
name_map[2647] = "GOODBYE_START.png"
name_map[2648] = "GOODBYE_END.png"

# --- Crop and save ---
out_dir = Path.cwd()
saved_files = []

for n in range(start_n, end_n + 1):
    src_path = src_dir / f"Screenshot ({n}).png"
    out_name = name_map.get(n)
    if out_name is None:
        raise ValueError(f"No output name defined for screenshot number {n}")

    if not src_path.exists():
        raise FileNotFoundError(f"Missing file: {src_path}")

    with Image.open(src_path) as im:
        crop = im.crop((left, top, right, bottom))
        # Ensure consistent mode for saving/pasting
        crop = crop.convert("RGB")
        out_path = out_dir / out_name
        crop.save(out_path, format="PNG", quality=95)
        saved_files.append(out_path)

# --- Create ALL.png stacked vertically ---
total_w = width
total_h = height * len(saved_files)  # should be 28*45 = 1260

all_img = Image.new("RGB", (total_w, total_h))
y = 0
for p in saved_files:
    with Image.open(p) as piece:
        piece = piece.convert("RGB")
        if piece.size != (width, height):
            raise ValueError(f"{p.name} has size {piece.size}, expected {(width, height)}")
        all_img.paste(piece, (0, y))
        y += height

all_path = out_dir / "ALL.png"
all_img.save(all_path, format="JPEG", quality=95)

print(f"Saved {len(saved_files)} crops to: {out_dir}")
print(f"Saved stacked image: {all_path} ({total_w}x{total_h})")

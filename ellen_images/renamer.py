import os
import re

def normalize_name(filename: str) -> str:
    base, ext = os.path.splitext(filename)
    # Lowercase + replace any run of whitespace with a single underscore
    base = re.sub(r"\s+", "_", base.strip().lower())
    return base + ext.lower()

def unique_target_name(target: str, taken: set[str]) -> str:
    """
    If target already exists (on disk or planned), add _1, _2, ... before extension.
    """
    base, ext = os.path.splitext(target)
    candidate = target
    i = 1
    while os.path.exists(candidate) or candidate in taken:
        candidate = f"{base}_{i}{ext}"
        i += 1
    return candidate

def rename_pngs(dry_run: bool = True) -> None:
    files = [f for f in os.listdir(".") if os.path.isfile(f)]
    pngs = [f for f in files if f.lower().endswith(".png")]

    planned_targets: set[str] = set()
    renames: list[tuple[str, str]] = []

    for src in pngs:
        dst = normalize_name(src)
        if dst == src:
            continue
        dst = unique_target_name(dst, planned_targets)
        planned_targets.add(dst)
        renames.append((src, dst))

    if not renames:
        print("No .png files need renaming.")
        return

    print("Planned renames:")
    for src, dst in renames:
        print(f"  {src!r} -> {dst!r}")

    if dry_run:
        print("\nDry run only. Re-run with dry_run=False to apply changes.")
        return

    for src, dst in renames:
        os.rename(src, dst)

    print("\nDone.")

if __name__ == "__main__":
    # Change to False to actually rename files
    rename_pngs(dry_run=False)

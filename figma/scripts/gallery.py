"""Refresh the offline design reference after running measure/reference.ts."""
import json
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / "reference"
out = root / "gallery"
out.mkdir(exist_ok=True)


def layers(tree):
    for layer in tree:
        if not layer.get("unseen"):
            yield layer
            yield from layers(layer.get("children", []))


def specimen(path, picture):
    image = Image.open(path / picture["file"]).convert("RGB")
    # Keep fine strokes at twice their size on small controls. Wide examples
    # share a row, leaving 544 px each in a 1,440 px frame.
    image.thumbnail((580, 820), Image.Resampling.LANCZOS)
    name = f'{path.name}-{picture["scheme"]}.jpg'
    image.save(out / name, quality=88, optimize=True)
    return {"w": picture["width"], "h": picture["height"], "file": name}


def number(n):
    return " ".join(map(str, n)) if isinstance(n, list) else str(n)


def describe(path, picture):
    drawing = json.loads((path / picture["json"]).read_text())
    seen = list(layers(drawing.get("above", []) + drawing["tree"]))
    colours = {}
    details = {}
    for item in seen:
        for key in ("fillToken", "colorToken"):
            if key in item:
                colours[item[key].split(" / ")[0]] = True
        name = item.get("is") or item.get("role")
        if isinstance(name, list):
            name = name[0]
        if not name or name in details or len(details) >= 6:
            continue
        w, h = item["box"][2:]
        if min(w, h) < 2:
            continue
        details[name] = [f"{round(w, 1):g} × {round(h, 1):g}"]
        for key in ("pad", "gap", "radius", "depth"):
            if item.get(key):
                details[name].append(f"{key} {number(item[key])}")
    return {"parts": details, "colours": list(colours)[:12]}


gallery = {}
for family in json.loads((source / "index.json").read_text())["components"]:
    slug = family["slug"]
    path = source / slug
    examples = []
    for i, example in enumerate(family["examples"]):
        shots = example["pictures"]
        # With an overlay closed the only thing to see would be its trigger.
        pair = [p for p in shots if p.get("shows") == "open"]
        if len(pair) != 2:
            pair = [p for p in shots if not p.get("shows")]
        by_mode = {p["scheme"]: p for p in pair}
        views = {mode: specimen(path, by_mode[mode]) for mode in ("light", "dark")} if i == 0 else None
        examples.append(dict(title=example["title"], caption=example.get("caption", ""),
                             views=views, **describe(path, by_mode["light"])))
    gallery[slug] = examples

(out / "examples.json").write_text(json.dumps(gallery, ensure_ascii=False, indent=2) + "\n")

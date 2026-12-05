"""Build out/decky-forza-car-tracker-v<version>.zip (one top folder, Decky's layout).

Run after `pnpm run build` (and tools/sync_core.py when the shared core changed).
"""
import json
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = "decky-forza-car-tracker"
FILES = ["main.py", "package.json", "plugin.json", "LICENSE", "README.md", "dist/index.js",
         "py_modules/tracker_data.py", "py_modules/car_query.py", "py_modules/cloud_sync.py",
         "data/cars.json", "data/cars_fh5.json"]

version = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8"))["version"]
out = os.path.join(ROOT, "out", "%s-v%s.zip" % (NAME, version))
os.makedirs(os.path.dirname(out), exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in FILES:
        z.write(os.path.join(ROOT, rel), "%s/%s" % (NAME, rel))
print(out)

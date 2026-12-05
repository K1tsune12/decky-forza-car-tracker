"""Copy the shared Python core and car lists from the desktop app's repo.

The desktop app (forza-car-tracker) owns the data model, search and cloud sync;
this plugin runs the very same modules. Run after changing them there:

    python tools/sync_core.py [path to forza-car-tracker]
"""
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_APP = os.path.join(ROOT, "..", "..", "Windows", "Random", "forza-car-tracker")
MODULES = ["tracker_data.py", "car_query.py", "cloud_sync.py"]
DATA = ["cars.json", "cars_fh5.json"]

app = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_APP)
for name in MODULES:
    shutil.copy2(os.path.join(app, "src", name), os.path.join(ROOT, "py_modules", name))
    print("py_modules/" + name)
for name in DATA:
    shutil.copy2(os.path.join(app, "data", name), os.path.join(ROOT, "data", name))
    print("data/" + name)

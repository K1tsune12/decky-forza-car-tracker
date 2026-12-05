"""Forza Car Tracker for Decky: the desktop app's data model, search and cloud
sync (py_modules, copied from forza-car-tracker by tools/sync_core.py) behind a
few methods for the Gaming Mode UI.

Progress lives in the plugin's settings folder; the cloud sync keeps it in step
with the desktop app through a secret GitHub gist. The gist token can be typed
or copied from the desktop app on the same network with a one-time pairing code.
"""

import asyncio
import ipaddress
import json
import os
import socket
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import decky

PLUGIN_DIR = os.environ.get("DECKY_PLUGIN_DIR") or os.path.dirname(os.path.abspath(__file__))
if os.path.join(PLUGIN_DIR, "py_modules") not in sys.path:
    sys.path.insert(0, os.path.join(PLUGIN_DIR, "py_modules"))

import tracker_data as td  # noqa: E402

td.configure(data_dir=decky.DECKY_PLUGIN_SETTINGS_DIR, resource_root=PLUGIN_DIR)

import car_query  # noqa: E402
import cloud_sync  # noqa: E402

DESKTOP_PORT = 47390
MAX_ROWS = 2000                 # above the longest car list (FH5: 902)
ADV_KEYS = ("Make", "Car Type", "Country", "Collection", "Add-Ons", "class_from", "class_to",
            "year_from", "year_to", "added", "tag")


# legacy sort names (older frontends): column id + reverse
OLD_SORTS = {"name": ("Car Name", False), "make": ("Make", False), "pi": ("Car Class", True),
             "pi_asc": ("Car Class", False), "missing": ("owned", False)}


def _car_row(c, gd):
    season = gd.season_by_name.get(c.get("Added", ""), {})
    return {
        "id": c["_id"], "make": c.get("Make", ""), "name": c.get("Car Name", ""),
        "type": c.get("Car Type", ""), "cls": c.get("_class", ""), "pi": c.get("_pi"),
        "country": c.get("Country", ""), "coll": c.get("Collection", ""),
        "addon": c.get("Add-Ons", ""), "added": c.get("Added", ""),
        "addedTitle": season.get("title", ""), "new": gd.is_new(c),
        "owned": c["_id"] in gd.owned,
        "tags": sorted(gd.tags.get(c["_id"], ()), key=str.lower),
        # every data column, as the desktop table shows them
        "cols": {h: str(c.get(h, "") or "") for h in gd.headers},
    }


def _local_ipv4():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return ""
    finally:
        s.close()


def _probe(host, port):
    """The desktop app's web server answers /api/version with its own Server header."""
    try:
        req = urllib.request.Request(f"http://{host}:{port}/api/version",
                                     headers={"User-Agent": "decky-forza-car-tracker"})
        with urllib.request.urlopen(req, timeout=0.6) as r:
            server = r.headers.get("Server", "")
    except urllib.error.HTTPError as exc:          # 401 without a device cookie: fine
        server = exc.headers.get("Server", "") if exc.headers else ""
    except Exception:  # pylint: disable=broad-except  (any odd reply = not the app)
        return False
    return server.startswith("ForzaCarTracker")


def _clean_adv(adv):
    """Keep only known filter keys with plain string values."""
    if not isinstance(adv, dict):
        return {"added": str(adv)} if isinstance(adv, str) and adv else {}
    out = {}
    for key in ADV_KEYS:
        value = adv.get(key)
        if isinstance(value, (str, int)) and str(value) and str(value) != "All":
            out[key] = str(value)
    for key in ("year_from", "year_to"):
        if key in out and not out[key].isdigit():
            del out[key]
    return out


class Plugin:
    store = None
    sync = None

    async def _main(self):
        self.store = td.DataStore()
        self.sync = cloud_sync.CloudSync(self.store, device="Steam Deck")
        self.sync.start()
        decky.logger.info("Forza Car Tracker ready, data in %s", td.app_dir())

    async def _unload(self):
        if self.sync:
            self.sync.timeout = 6
            try:
                await asyncio.get_running_loop().run_in_executor(
                    None, lambda: self.sync.stop(final_sync=True))
            except Exception:  # pylint: disable=broad-except
                decky.logger.exception("final sync failed")

    async def _uninstall(self):
        pass

    # ---- data ----
    async def get_meta(self):
        games = []
        for key in td.GAME_ORDER:
            gd = self.store.game(key)
            with gd.lock:
                latest = [c for c in gd.cars if gd.is_new(c)]
                games.append({
                    "key": key, "label": td.GAMES[key]["label"], "short": td.GAMES[key]["short"],
                    "total": len(gd.cars), "owned": len(gd.owned),
                    "latest": gd.latest_season or "",
                    "latestTitle": (gd.season_by_name.get(gd.latest_season) or {}).get("title", "")
                    if gd.latest_season else "",
                    "latestTotal": len(latest),
                    "latestOwned": sum(1 for c in latest if c["_id"] in gd.owned),
                    "seasons": [s["name"] for s in reversed(gd.seasons)],
                    "headers": list(gd.headers),
                    "tags": gd.all_tags(),
                    "filters": {
                        "makes": gd.makes, "types": gd.car_types, "countries": gd.countries,
                        "collections": gd.coll_tags, "addons": gd.add_ons,
                        "classes": gd.class_cats, "years": gd.years,
                    },
                })
        return {"games": games, "version": self.store.version, "sync": self.sync.status()}

    async def get_cars(self, game, query="", show="all", adv=None, sort="", limit=60,
                       reverse=False):
        """Filtered, sorted rows. `sort` is a column id like the desktop table's
        ('owned', 'tags', 'added' or a data header) with `reverse`; '' keeps the
        list order."""
        if game not in td.GAMES:
            return {"ok": False, "error": "unknown game"}
        gd = self.store.game(game)
        adv = _clean_adv(adv)
        show_value = {"owned": "Owned", "missing": "Not owned"}.get(show, "All")
        sort = str(sort or "")
        if sort in ("owned", "tags", "added") or sort in gd.headers:
            col, rev = sort, bool(reverse)
        elif sort in OLD_SORTS:
            col, rev = OLD_SORTS[sort]
        else:
            col, rev = None, False
        with self.store.lock:
            cars = car_query.filter_cars(gd, query or "", show_value, adv)
            if col:
                car_query.sort_cars(cars, col, rev, gd)
            limit = max(1, min(int(limit or 60), MAX_ROWS))
            rows = [_car_row(c, gd) for c in cars[:limit]]
        return {"ok": True, "count": len(cars), "total": len(gd.cars), "owned": len(gd.owned),
                "rows": rows, "version": self.store.version}

    async def set_owned(self, game, ids, owned):
        if game not in td.GAMES or not isinstance(ids, list):
            return {"ok": False, "error": "bad request"}
        gd = self.store.game(game)
        if gd.set_owned([str(i) for i in ids], bool(owned)):
            self.store.bump()
        return {"ok": True, "owned": len(gd.owned), "version": self.store.version}

    async def set_tags(self, game, ids, add, remove):
        if game not in td.GAMES or not isinstance(ids, list):
            return {"ok": False, "error": "bad request"}

        def names(values):
            return [str(v).strip()[:40] for v in (values or []) if str(v).strip()]

        gd = self.store.game(game)
        if gd.apply_tags([str(i) for i in ids], names(add), names(remove)):
            self.store.bump()
        return {"ok": True, "tags": gd.all_tags(), "version": self.store.version}

    async def get_version(self):
        return self.store.version

    # ---- cloud sync ----
    async def sync_status(self):
        return self.sync.status()

    async def _run(self, fn):
        try:
            await asyncio.get_running_loop().run_in_executor(None, fn)
            return {"ok": True, "sync": self.sync.status()}
        except cloud_sync.SyncError as exc:
            return {"ok": False, "error": exc.kind, "sync": self.sync.status()}
        except Exception:  # pylint: disable=broad-except
            decky.logger.exception("sync call failed")
            return {"ok": False, "error": "github", "sync": self.sync.status()}

    async def sync_connect(self, token):
        return await self._run(lambda: self.sync.connect(token))

    async def sync_now(self):
        return await self._run(self.sync.sync_now)

    async def sync_disconnect(self):
        self.sync.disconnect()
        return {"ok": True, "sync": self.sync.status()}

    # ---- pairing with the desktop app ----
    async def find_desktop(self):
        """Scan the local /24 for the desktop app's web access (it must be on)."""
        def scan():
            ip = _local_ipv4()
            if not ip:
                return []
            net = ipaddress.ip_network(ip + "/24", strict=False)
            hosts = [str(h) for h in net.hosts() if str(h) != ip]
            with ThreadPoolExecutor(max_workers=64) as pool:
                hits = list(pool.map(lambda h: (h, _probe(h, DESKTOP_PORT)), hosts))
            return [h for h, ok in hits if ok]

        found = await asyncio.get_running_loop().run_in_executor(None, scan)
        return {"ok": True, "hosts": found, "port": DESKTOP_PORT}

    async def pair_desktop(self, host, code, port=DESKTOP_PORT):
        """Ask the desktop app for its gist token with the one-time pairing code shown in
        its Settings (Cloud sync, Pair a device), then connect."""
        def fetch():
            body = json.dumps({"code": str(code).strip()}).encode()
            req = urllib.request.Request(f"http://{host}:{int(port)}/api/sync-share", data=body,
                                         method="POST", headers={
                                             "Content-Type": "application/json",
                                             "User-Agent": "decky-forza-car-tracker"})
            try:
                with urllib.request.urlopen(req, timeout=8) as r:
                    return json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                kind = {403: "code", 429: "locked", 409: "nosync",
                        410: "nopair"}.get(exc.code, "desktop")
                raise cloud_sync.SyncError(kind) from exc
            except Exception as exc:  # pylint: disable=broad-except
                raise cloud_sync.SyncError("desktop") from exc

        def pair():
            info = fetch()
            self.sync.connect(info.get("token", ""))

        return await self._run(pair)

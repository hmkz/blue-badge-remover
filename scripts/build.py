#!/usr/bin/env python3
"""
Build store-ready ZIP packages (no external dependencies).

  dist/blue-badge-remover-chrome-v<ver>.zip   -> Chrome Web Store / Microsoft Edge Add-ons
  dist/blue-badge-remover-firefox-v<ver>.zip  -> Firefox Add-ons (AMO)

Usage:  python3 scripts/build.py
"""
import copy
import json
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")

# Only these paths are shipped to stores (tests/docs/store assets are excluded)
INCLUDE_DIRS = ["src", "icons"]
INCLUDE_FILES = ["LICENSE"]


def load_manifest():
    with open(os.path.join(ROOT, "manifest.json"), encoding="utf-8") as f:
        return json.load(f)


def chrome_manifest(base):
    m = copy.deepcopy(base)
    # Chrome / Edge: service worker only, no Gecko-specific keys
    m["background"] = {"service_worker": base["background"]["service_worker"]}
    m.pop("browser_specific_settings", None)
    # content_scripts "world": "MAIN" requires Chromium 111+
    m["minimum_chrome_version"] = "111"
    return m


def firefox_manifest(base):
    m = copy.deepcopy(base)
    # Firefox: event-page scripts only
    m["background"] = {"scripts": base["background"]["scripts"]}
    return m


def iter_files():
    for d in INCLUDE_DIRS:
        for dirpath, _dirnames, filenames in os.walk(os.path.join(ROOT, d)):
            for name in sorted(filenames):
                if name.startswith(".") or name.endswith((".map", ".test.js")):
                    continue
                full = os.path.join(dirpath, name)
                yield full, os.path.relpath(full, ROOT).replace(os.sep, "/")
    for f in INCLUDE_FILES:
        full = os.path.join(ROOT, f)
        if os.path.exists(full):
            yield full, f


def build(target, manifest):
    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, f"blue-badge-remover-{target}-v{manifest['version']}.zip")
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        # manifest.json must be at the ZIP root
        zf.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for full, arc in iter_files():
            zf.write(full, arc)
    print(f"  built {os.path.relpath(out, ROOT)} ({os.path.getsize(out) // 1024} KiB)")
    return out


if __name__ == "__main__":
    base = load_manifest()
    print(f"Building Blue Badge Remover v{base['version']}")
    build("chrome", chrome_manifest(base))
    build("firefox", firefox_manifest(base))
    print("Done. Upload the chrome ZIP to Chrome Web Store & Edge Add-ons, the firefox ZIP to AMO.")

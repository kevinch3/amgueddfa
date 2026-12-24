"""Which captured pages no longer open (#197): marks them `rota` in src/data/fuentes-capturas.json, with the
closest Wayback copy when there is one, and clears the mark of one that opens again.

    python3 -m scripts.fuentes.revisar [--dry-run]

Only a definite answer counts (404, 410, or a site that no longer exists): a refusal (403), an error of the
server or a slow answer leaves the page as it was. Asks each site once every 11 seconds.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / 'src/data/fuentes-capturas.json'
PAUSE = 11
AGENT = 'Mozilla/5.0 (compatible; link-check/1.0)'


def verdict(status: int, curl_exit: int) -> bool | None:
    """True: gone. False: opens. None: cannot tell."""
    if curl_exit == 6:  # the name of the site does not resolve
        return True
    if status in (404, 410):
        return True
    return False if 200 <= status < 300 else None


def mark(entry: dict, gone: bool | None, copy: str | None = None) -> dict:
    """The manifest entry after a check."""
    if gone is None:
        return entry
    out = {k: v for k, v in entry.items() if k not in ('rota', 'wayback')}
    if gone:
        out['rota'] = True
        if copy:
            out['wayback'] = copy
    return out


def ask(url: str) -> tuple[int, int]:
    p = subprocess.run(['curl', '-sL', '-m', '40', '-A', AGENT, '-o', '/dev/null', '-w', '%{http_code}', url], capture_output=True, text=True)
    return int(p.stdout or 0), p.returncode


def wayback(url: str) -> str | None:
    q = 'https://archive.org/wayback/available?url=' + urllib.parse.quote(url, safe='')
    p = subprocess.run(['curl', '-sL', '-m', '40', '-A', AGENT, q], capture_output=True, text=True)
    try:
        hit = json.loads(p.stdout)['archived_snapshots']['closest']
    except (ValueError, KeyError):
        return None
    return hit['url'].replace('http://', 'https://', 1) if hit.get('available') and hit.get('status') == '200' else None


def cited() -> dict[str, str]:
    """Slug → address of every page the facts cite."""
    js = "import('./scripts/fuentes/paginas.mjs').then(m => console.log(JSON.stringify(Object.fromEntries(m.citedPages().map(u => [m.sourceSlug(u), u])))))"
    return json.loads(subprocess.run(['node', '-e', js], cwd=ROOT, check=True, capture_output=True, text=True).stdout)


def main(argv: list[str]) -> None:
    data = json.loads(MANIFEST.read_text(encoding='utf-8'))
    pages = {s: u for s, u in cited().items() if s in data}
    last: dict[str, float] = {}
    for slug, url in pages.items():
        host = urllib.parse.urlsplit(url).netloc
        time.sleep(max(0.0, last.get(host, 0) + PAUSE - time.monotonic()))
        gone = verdict(*ask(url))
        last[host] = time.monotonic()
        new = mark(data[slug], gone, wayback(url) if gone else None)
        if new != data[slug]:
            print('GONE' if gone else 'BACK', url, new.get('wayback', ''))
        elif gone is None:
            print('?', url)
        data[slug] = new
    print(f"{sum(1 for e in data.values() if e.get('rota'))} of {len(data)} captured pages no longer open")
    if '--dry-run' not in argv:
        MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main(sys.argv[1:])

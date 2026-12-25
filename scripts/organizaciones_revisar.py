"""Which contacts of «Para saber más» (src/data/organizaciones.json) stopped working.

    python3 -m scripts.organizaciones_revisar

Prints each page that no longer opens, or that now leads to another site (a lapsed domain bought by a stranger:
eisteddfodpatagonia.com went to a betting site in 2026), and each email whose domain receives no mail. Changes
nothing: read the organisation's own page, correct the entry and its `revisado`. A refusal or a slow answer is «?».
"""
from __future__ import annotations

import json
import subprocess
import sys
import urllib.parse
from pathlib import Path

from scripts.fuentes.revisar import AGENT, verdict

DATA = Path(__file__).resolve().parents[1] / 'src/data/organizaciones.json'


def site(url: str) -> str:
    """The host without its www."""
    return (urllib.parse.urlsplit(url).hostname or '').removeprefix('www.')


def problem(url: str, status: int, curl_exit: int, final: str) -> str | None:
    """What is wrong with a page, or None."""
    if status and final and site(final) != site(url):
        return f'leads to another site: {final}'
    gone = verdict(status, curl_exit)
    return 'does not open' if gone else '?' if gone is None else None


def ask(url: str) -> tuple[int, int, str]:
    p = subprocess.run(['curl', '-sL', '-m', '40', '-A', AGENT, '-o', '/dev/null', '-w', '%{http_code} %{url_effective}', url], capture_output=True, text=True)
    status, _, final = p.stdout.partition(' ')
    return int(status or 0), p.returncode, final


def has_mail(domain: str) -> bool:
    return bool(subprocess.run(['dig', '+short', 'MX', domain], capture_output=True, text=True).stdout.strip())


def main() -> int:
    bad = 0
    for o in json.loads(DATA.read_text(encoding='utf-8'))['organizaciones']:
        if o.get('web') and (what := problem(o['web'], *ask(o['web']))):
            print(o['id'], o['web'], what)
            bad += what != '?'
        if o.get('correo') and not has_mail(o['correo'].split('@')[1]):
            print(o['id'], o['correo'], 'its domain receives no mail')
            bad += 1
    print(f'{bad} contacts to correct')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())

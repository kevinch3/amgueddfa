"""Open questions to ask people, one per message (outreach, 2026-11-30).

Reads the catalog and the approved facts and lists, per edition, what the archive
does not know yet and a person may remember: who won the Chair or the Crown, where
it was held, and whether anyone kept a programa. Each question comes as a message
ready to send, in Spanish and in Welsh, with the link to the edition.

Read-only. Prints JSON:  python3 -m scripts.preguntas_abiertas > preguntas.json
"""
from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://amgueddfa.org"

# Living memory: nobody is asked about an edition older than this.
DESDE = 1960
# Winners are only asked where results are public (colecciones.json: ganadores_publicos).
NOMBRES = {
    "chubut": ("Eisteddfod del Chubut", "Eisteddfod y Wladfa"),
    "trevelin": ("Eisteddfod de Trevelin", "Eisteddfod Trevelin"),
    "juventud": ("Eisteddfod de la Juventud", "Eisteddfod yr Ifanc"),
    "mimosa": ("Eisteddfod Mimosa", "Eisteddfod Mimosa"),
    "dolavon": ("Eisteddfod de Dolavon", "Eisteddfod Dolavon"),
    "gaiman": ("Minieisteddfod de Gaiman", "Minieisteddfod Gaiman"),
    "trelew": ("Cwrdd Cystadleuol de Trelew", "Cwrdd Cystadleuol Trelew"),
}
CIERRE_ES = "Me podés contestar por acá; con un audio alcanza."
CIERRE_CY = "Gallwch chi ateb yma; mae neges lais yn ddigon."


def cargar(root: Path = ROOT):
    cat = json.loads((root / "src/data/catalog.json").read_text())
    items = cat if isinstance(cat, list) else cat["items"]
    aportes = json.loads((root / "data/approved/contributions.json").read_text())
    cols = json.loads((root / "src/data/colecciones.json").read_text())["colecciones"]
    return items, aportes, cols


def estado(items, aportes):
    """(coleccion, year) -> {'docs': set of tipos, 'facts': {field: [values]}}."""
    out = defaultdict(lambda: {"docs": set(), "facts": defaultdict(list)})
    for i in items:
        y = (i.get("fecha") or {}).get("year")
        if y and not i.get("hidden"):
            out[(i["coleccion"], y)]["docs"].add(i["tipo"])
    for a in aportes:
        if a["type"] == "fact" and a.get("year"):
            out[(a["coleccion"], a["year"])]["facts"][a["payload"]["field"]].append(str(a["payload"].get("value", "")))
        elif a["type"] == "upload" and a.get("year"):
            out[(a["coleccion"], a["year"])]["docs"].add(a["payload"].get("tipo", "otros"))
    return out


def enlace(col: str, year: int | None, lang: str) -> str:
    pre = "" if lang == "es" else f"/{lang}"
    return f"{SITE}{pre}/eisteddfod/{col}/" + (f"{year}/" if year else "")


def tramos(years: list[int]) -> list[tuple[int, int]]:
    """Consecutive years as (first, last) runs."""
    runs: list[tuple[int, int]] = []
    for y in sorted(years):
        if runs and y == runs[-1][1] + 1:
            runs[-1] = (runs[-1][0], y)
        else:
            runs.append((y, y))
    return runs


def preguntas(items, aportes, cols, hasta: int) -> list[dict]:
    st = estado(items, aportes)
    publicos = {c["id"] for c in cols if c.get("ganadores_publicos")}
    out: list[dict] = []
    sitio = json.loads((ROOT / "src" / "i18n" / "es-AR.json").read_text(encoding="utf-8"))
    for col in [c["id"] for c in cols if c.get("grupo", "eisteddfod") == "eisteddfod"]:
        # A festival with no wording of its own here is named as the site names it.
        es, cy = NOMBRES.get(col) or (sitio["festivales"][col], sitio["festivales_cy"][col])
        con_algo = sorted(y for (c, y) in st if c == col and y >= DESDE)
        if not con_algo:
            continue
        vacios = []
        for y in range(max(DESDE, min(y for (c, y) in st if c == col)), hasta + 1):
            e = st.get((col, y))
            if e is None:
                vacios.append(y)
                continue
            f = e["facts"]
            if any(v.strip().lower() == "no" for v in f.get("edicion_realizada", [])):
                continue
            base = {"coleccion": col, "year": y, "decada": y // 10 * 10}
            # A results list on file already names the winners, even before they are loaded as facts.
            if col in publicos and "resultados" not in e["docs"]:
                falta_s, falta_c = not f.get("ganador_silla"), not f.get("ganador_corona")
                if falta_s or falta_c:
                    que_es = "la silla o la corona" if falta_s and falta_c else "la silla" if falta_s else "la corona"
                    que_cy = "y Gadair neu'r Goron" if falta_s and falta_c else "y Gadair" if falta_s else "y Goron"
                    out.append({**base, "tipo": "ganadores",
                                "es": f"¿Te acordás quién ganó {que_es} en el {es} de {y}? Todavía no lo tenemos en el archivo: {enlace(col, y, 'es')} {CIERRE_ES}",
                                "cy": f"Ydych chi'n cofio pwy enillodd {que_cy} yn {cy} {y}? Does gynnon ni mo'r wybodaeth yn yr archif eto: {enlace(col, y, 'cy')} {CIERRE_CY}"})
            if not f.get("venue"):
                out.append({**base, "tipo": "sede",
                            "es": f"¿Te acordás dónde se hizo el {es} de {y}, en qué ciudad y en qué salón o gimnasio? Nos falta ese dato: {enlace(col, y, 'es')} {CIERRE_ES}",
                            "cy": f"Ydych chi'n cofio lle cafodd {cy} {y} ei chynnal, ym mha dref ac ym mha neuadd neu gampfa? Does gynnon ni mo'r wybodaeth: {enlace(col, y, 'cy')} {CIERRE_CY}"})
            if "programa" not in e["docs"]:
                out.append({**base, "tipo": "programa",
                            "es": f"¿Tenés guardado el programa del {es} de {y}? No lo tenemos: {enlace(col, y, 'es')} Con unas fotos sacadas con el celular alcanza.",
                            "cy": f"Oes gynnoch chi raglen {cy} {y} wedi'i chadw? Does gynnon ni mohoni: {enlace(col, y, 'cy')} Mae lluniau efo'r ffôn yn ddigon."})
        # Years the archive has nothing of: one question per run of years, not one per year.
        for a, b in tramos(vacios):
            cuando_es = f"de {a}" if a == b else f"de algún año entre {a} y {b}"
            cuando_cy = f"{a}" if a == b else f"o unrhyw flwyddyn rhwng {a} a {b}"
            out.append({"coleccion": col, "year": a, "hasta": b, "decada": a // 10 * 10, "tipo": "sin_nada",
                        "es": f"¿Tenés guardado un programa, una foto o un recorte del {es} {cuando_es}? De esos años no tenemos nada: {enlace(col, None, 'es')} Con unas fotos sacadas con el celular alcanza.",
                        "cy": f"Oes gynnoch chi raglen, llun neu doriad papur newydd o {cy} {cuando_cy} wedi'i gadw? Does gynnon ni ddim byd o'r blynyddoedd hynny: {enlace(col, None, 'cy')} Mae lluniau efo'r ffôn yn ddigon."})
    return out


def main(argv: list[str]) -> int:
    items, aportes, cols = cargar()
    hasta = max((a.get("year") or 0) for a in aportes)
    json.dump(preguntas(items, aportes, cols, hasta), sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))

"""Fetch the ground of one Lugares place (a height grid, plus the rivers on it) into
src/lib/lugares/terrenos/<slug>.json, for views of places that are landscapes rather than buildings.

Run once, by hand: `python3 -m scripts.lugares_terreno valle-de-los-martires -43.73667 -67.31111 --lado 3000`.
The build never calls these services; the JSON is committed.

Heights: Terrain Tiles on AWS Open Data (terrarium encoding, zoom 13, about 14 m a pixel), built
from SRTM and other public sources. Rivers and main roads: OpenStreetMap (ODbL), through Overpass.
"""
from __future__ import annotations

import argparse
import io
import json
import math
import time
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Callable

from scripts.lugares_base import OVERPASS, simplificar

TESELAS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
ZOOM = 13
SALIDA = Path(__file__).resolve().parent.parent / 'src' / 'lib' / 'lugares' / 'terrenos'
AGENTE = {'User-Agent': 'amgueddfa-lugares (amgueddfa.org)'}
M_LAT = 110574.0  # metres per degree of latitude, as in the views' OSM projection


def altura_terrarium(rgb: tuple[int, int, int]) -> float:
    """Height in metres of one terrarium pixel."""
    r, g, b = rgb[:3]
    return r * 256 + g + b / 256 - 32768


def tesela(lat: float, lon: float, z: int) -> tuple[float, float]:
    """Web-Mercator tile coordinates (fractional) of a point at zoom z."""
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def a_local(lat: float, lon: float, lat0: float, lon0: float) -> tuple[float, float]:
    """Metres east and north of (lat0, lon0), with the same projection the views use for OSM."""
    return round((lon - lon0) * 111320 * math.cos(math.radians(lat0)), 1), round((lat - lat0) * M_LAT, 1)


def muestrear(lat0: float, lon0: float, lado: float, paso: float, leer: Callable[[float, float], float]) -> list[list[float]]:
    """A square grid `lado` metres wide centred on (lat0, lon0), every `paso` metres:
    rows from north to south, columns from west to east."""
    n = int(round(lado / paso)) + 1
    m_lon = 111320 * math.cos(math.radians(lat0))
    filas = []
    for j in range(n):
        norte = lado / 2 - j * paso
        filas.append([leer(lat0 + norte / M_LAT, lon0 + (-lado / 2 + i * paso) / m_lon) for i in range(n)])
    return filas


def suavizar(filas: list[list[float]], veces: int) -> list[list[float]]:
    """The grid blurred `veces` times with a 1-2-1 kernel (edges repeat their own value). The tiles'
    heights come from data about 30 m apart with a few metres of noise; on flat ground that noise
    draws as rings of contour lines, and two passes at 15 m spacing take it out."""
    g = [list(f) for f in filas]
    for _ in range(veces):
        n, m = len(g), len(g[0])
        v = lambda j, i: g[min(max(j, 0), n - 1)][min(max(i, 0), m - 1)]
        g = [[sum(v(j + dj, i + di) * (2 - abs(dj)) * (2 - abs(di)) for dj in (-1, 0, 1) for di in (-1, 0, 1)) / 16
              for i in range(m)] for j in range(n)]
    return g


def recortar(linea: list[tuple[float, float]], medio: float) -> list[list[tuple[float, float]]]:
    """The runs of `linea` (E, N metres) that fall inside the square |E|, |N| <= `medio`, each with
    its neighbouring point on either side so the line still reaches the square's edge."""
    dentro = [abs(e) <= medio and abs(n) <= medio for e, n in linea]
    tramos, i = [], 0
    while i < len(linea):
        if not dentro[i]:
            i += 1
            continue
        j = i
        while j + 1 < len(linea) and dentro[j + 1]:
            j += 1
        tramos.append(list(linea[max(i - 1, 0):min(j + 2, len(linea))]))
        i = j + 1
    return tramos


def lector_teselas(z: int = ZOOM) -> Callable[[float, float], float]:  # pragma: no cover - network
    from PIL import Image

    cache: dict[tuple[int, int], object] = {}

    def pixel(px: int, py: int) -> float:
        clave = (px // 256, py // 256)
        if clave not in cache:
            url = TESELAS.format(z=z, x=clave[0], y=clave[1])
            datos = urllib.request.urlopen(urllib.request.Request(url, headers=AGENTE), timeout=60).read()
            cache[clave] = Image.open(io.BytesIO(datos)).convert('RGB').load()
            time.sleep(0.3)
        return altura_terrarium(cache[clave][px % 256, py % 256])

    def leer(lat: float, lon: float) -> float:
        x, y = tesela(lat, lon, z)
        fx, fy = x * 256 - 0.5, y * 256 - 0.5
        ix, iy = math.floor(fx), math.floor(fy)
        tx, ty = fx - ix, fy - iy
        a, b, c, d = pixel(ix, iy), pixel(ix + 1, iy), pixel(ix, iy + 1), pixel(ix + 1, iy + 1)
        return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty

    return leer


def lineas(lat0: float, lon0: float, lado: float, filtro: str) -> list[list[tuple[float, float]]]:  # pragma: no cover - network
    m_lon = 111320 * math.cos(math.radians(lat0))
    s, w = lat0 - lado / 2 / M_LAT, lon0 - lado / 2 / m_lon
    n, e = lat0 + lado / 2 / M_LAT, lon0 + lado / 2 / m_lon
    q = f'[out:json][timeout:90];way{filtro}({s},{w},{n},{e});out geom;'
    for url in OVERPASS:
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers=AGENTE)
            datos = json.load(urllib.request.urlopen(req, timeout=120))
            break
        except Exception as error:  # noqa: BLE001 - try the next mirror
            print('overpass', url, error)
    else:
        raise SystemExit('Overpass did not answer')
    lineas = []
    for way in datos['elements']:
        pts = [(p['lon'], p['lat']) for p in way.get('geometry', [])]
        pts = simplificar(pts, 0.00005)
        lineas += recortar([a_local(lat, lon, lat0, lon0) for lon, lat in pts], lado / 2)
    return lineas


def main() -> None:  # pragma: no cover - network
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('slug')
    ap.add_argument('lat', type=float)
    ap.add_argument('lon', type=float)
    ap.add_argument('--lado', type=float, default=3000, help='width of the square, metres')
    ap.add_argument('--paso', type=float, default=30, help='grid spacing, metres')
    ap.add_argument('--zoom', type=int, default=ZOOM, help='tile zoom (14: about 7 m a pixel; the data under it is about 30 m)')
    ap.add_argument('--suavizar', type=int, default=2, help='passes of a 1-2-1 blur (0: none)')
    ap.add_argument('--solo-alturas', action='store_true', help='heights only: no rivers or roads (the view draws its own)')
    a = ap.parse_args()
    leer = lector_teselas(a.zoom)
    filas = muestrear(a.lat, a.lon, a.lado, a.paso, lambda la, lo: max(leer(la, lo), 0.0))  # the tiles carry the seabed: the sea is drawn at 0
    filas = suavizar(filas, a.suavizar)
    minimo = math.floor(min(min(f) for f in filas))
    salida = {
        'fuente': 'Terrain Tiles on AWS Open Data (SRTM y otras fuentes públicas); ríos y rutas: OpenStreetMap (ODbL)',
        'lat': a.lat, 'lon': a.lon, 'lado': a.lado, 'paso': a.paso, 'minimo': minimo,
        'alturas': [[round(h - minimo, 1) for h in f] for f in filas],
    }
    if not a.solo_alturas:
        salida['rios'] = lineas(a.lat, a.lon, a.lado, '["waterway"="river"]')
        salida['caminos'] = lineas(a.lat, a.lon, a.lado, '["highway"~"^(trunk|primary|secondary|tertiary)$"]')
    SALIDA.mkdir(parents=True, exist_ok=True)
    destino = SALIDA / f'{a.slug}.json'
    destino.write_text(json.dumps(salida, separators=(',', ':')) + '\n')
    print(destino, len(filas), 'rows; relief', minimo, '+', max(max(f) for f in salida['alturas']), 'm;', len(salida.get('rios', [])), 'river lines,', len(salida.get('caminos', [])), 'road lines')


if __name__ == '__main__':  # pragma: no cover
    main()

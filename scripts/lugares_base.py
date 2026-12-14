"""Fetch the Lugares base map (río Chubut, coast, towns) from OpenStreetMap into src/data/lugares-base.json.

Run once, by hand, when the frames change: `python3 -m scripts.lugares_base`. The build never calls
OSM; the JSON is committed. Data © OpenStreetMap contributors (ODbL).
"""
from __future__ import annotations

import datetime
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
SALIDA = Path(__file__).resolve().parent.parent / 'src' / 'data' / 'lugares-base.json'

# (south, west, north, east) per frame, a little larger than the frames in src/lib/lugares/mapa.ts.
CAJAS = {
    'valle': (-43.45, -66.0, -43.06, -64.97),
    'madryn': (-42.80, -65.07, -42.74, -64.97),
    'cordillera': (-43.24, -71.62, -42.87, -71.26),
    'meseta': (-43.79, -67.39, -43.68, -67.23),
}
PUEBLOS = {
    'valle': ['Trelew', 'Rawson', 'Gaiman', 'Dolavon', '28 de Julio', 'Veintiocho de Julio'],
    'madryn': ['Puerto Madryn'],
    'cordillera': ['Trevelin', 'Esquel'],
    'meseta': ['Las Plumas'],
}
TOLERANCIA = 0.0006  # degrees; about half a pixel in the valley frame


def simplificar(puntos: list[tuple[float, float]], tolerancia: float) -> list[tuple[float, float]]:
    """Douglas–Peucker: keep the points that stray more than `tolerancia` from the simplified line."""
    if len(puntos) < 3:
        return list(puntos)
    (x0, y0), (x1, y1) = puntos[0], puntos[-1]
    dx, dy = x1 - x0, y1 - y0
    largo = (dx * dx + dy * dy) ** 0.5
    peor, indice = -1.0, 0
    for i in range(1, len(puntos) - 1):
        px, py = puntos[i]
        d = abs(dy * (px - x0) - dx * (py - y0)) / largo if largo else ((px - x0) ** 2 + (py - y0) ** 2) ** 0.5
        if d > peor:
            peor, indice = d, i
    if peor <= tolerancia:
        return [puntos[0], puntos[-1]]
    return simplificar(puntos[: indice + 1], tolerancia)[:-1] + simplificar(puntos[indice:], tolerancia)


def unir_tramos(tramos: list[list]) -> list[list]:
    """Join ways that share an end point into longer lines (reversing a way when needed)."""
    pendientes = [list(t) for t in tramos if len(t) >= 2]
    lineas: list[list] = []
    while pendientes:
        linea = pendientes.pop(0)
        unido = True
        while unido:
            unido = False
            for i, t in enumerate(pendientes):
                if t[0] == linea[-1]:
                    linea += t[1:]
                elif t[-1] == linea[-1]:
                    linea += t[::-1][1:]
                elif t[-1] == linea[0]:
                    linea = t[:-1] + linea
                elif t[0] == linea[0]:
                    linea = t[::-1][:-1] + linea
                else:
                    continue
                pendientes.pop(i)
                unido = True
                break
        lineas.append(linea)
    return lineas


def _overpass(consulta: str) -> dict:
    datos = urllib.parse.urlencode({'data': consulta}).encode()
    for intento in range(6):
        try:
            servidor = OVERPASS[intento % len(OVERPASS)]
            pedido = urllib.request.Request(servidor, data=datos, headers={'User-Agent': 'amgueddfa-lugares'})
            with urllib.request.urlopen(pedido, timeout=120) as r:
                return json.load(r)
        except Exception:
            if intento == 5:
                raise
            time.sleep(10)
    raise RuntimeError('unreachable')


def _lineas(filtro: str, caja: tuple) -> list[list[tuple[float, float]]]:
    s, w, n, e = caja
    d = _overpass(f'[out:json][timeout:90];way{filtro}({s},{w},{n},{e});out geom;')
    tramos = [[(round(p['lon'], 5), round(p['lat'], 5)) for p in el['geometry']] for el in d['elements'] if el.get('geometry')]
    return [[(round(x, 4), round(y, 4)) for x, y in simplificar(l, TOLERANCIA)] for l in unir_tramos(tramos)]


def main() -> None:
    rio, costa, pueblos = [], [], []
    for zona, caja in CAJAS.items():
        rio += _lineas('["waterway"="river"]["name"~"Chubut"]', caja)
        if zona in ('valle', 'madryn'):
            costa += _lineas('["natural"="coastline"]', caja)
        s, w, n, e = caja
        d = _overpass(f'[out:json][timeout:60];node["place"~"city|town|village"]({s},{w},{n},{e});out;')
        for el in d['elements']:
            nombre = el.get('tags', {}).get('name')
            if nombre in PUEBLOS[zona]:
                pueblos.append({'nombre': '28 de Julio' if 'Julio' in nombre else nombre, 'lon': round(el['lon'], 4), 'lat': round(el['lat'], 4), 'zona': zona})
        time.sleep(2)
    salida = {
        'rio': rio,
        'costa': costa,
        'pueblos': pueblos,
        'fuente': '© colaboradores de OpenStreetMap (ODbL)',
        'fecha': datetime.date.today().isoformat(),
    }
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'{SALIDA}: {SALIDA.stat().st_size} bytes, {sum(map(len, rio))} river points, {len(pueblos)} towns')


if __name__ == '__main__':
    main()

"""Unit tests for scripts/lugares_terreno.py: data passed in explicitly, no network."""
import math

from scripts.lugares_terreno import a_local, altura_terrarium, muestrear, recortar, suavizar, tesela


def test_altura_terrarium_decodes_red_green_blue():
    # (R * 256 + G + B / 256) − 32768
    assert altura_terrarium((128, 0, 0)) == 0
    assert altura_terrarium((128, 165, 128)) == 165.5
    assert altura_terrarium((127, 255, 0)) == -1


def test_tesela_puts_lat0_lon0_at_the_centre_of_the_world_at_zoom_0():
    x, y = tesela(0.0, 0.0, 0)
    assert math.isclose(x, 0.5) and math.isclose(y, 0.5)


def test_tesela_grows_east_and_south():
    x1, y1 = tesela(-43.7, -67.3, 13)
    x2, y2 = tesela(-43.8, -67.2, 13)
    assert x2 > x1 and y2 > y1


def test_a_local_gives_metres_east_and_north_of_the_origin():
    e, n = a_local(-43.7, -67.3, -43.7, -67.3)
    assert (e, n) == (0, 0)
    e, n = a_local(-43.69, -67.29, -43.7, -67.3)
    assert 800 < e < 810 and 1100 < n < 1110


def test_muestrear_walks_rows_north_to_south_and_columns_west_to_east():
    vistos = []

    def leer(lat, lon):
        vistos.append((lat, lon))
        return lat * 1000 + lon  # any function of position

    filas = muestrear(-43.7, -67.3, lado=200, paso=100, leer=leer)
    assert len(filas) == 3 and all(len(f) == 3 for f in filas)
    assert vistos[0][0] > vistos[-1][0]  # first row is the northernmost
    assert vistos[0][1] < vistos[2][1]  # columns run west to east
    centro = filas[1][1]
    assert math.isclose(centro, -43.7 * 1000 - 67.3, abs_tol=1e-6)


def test_recortar_keeps_only_the_runs_inside_the_square_plus_one_point_each_side():
    linea = [(-500, 0), (-150, 0), (-50, 0), (50, 0), (150, 0), (500, 0), (500, 500), (50, 60), (0, 70), (-300, 80)]
    tramos = recortar(linea, 100)
    assert tramos == [[(-150, 0), (-50, 0), (50, 0), (150, 0)], [(500, 500), (50, 60), (0, 70), (-300, 80)]]


def test_recortar_of_a_line_that_never_enters_is_empty():
    assert recortar([(-500, 0), (-400, 0)], 100) == []


def test_suavizar_leaves_a_plane_alone():
    plano = [[float(i + 2 * j) for i in range(7)] for j in range(7)]
    assert suavizar(plano, 2)[3][2:5] == plano[3][2:5]  # two cells in from the edges a sloping plane stays a plane


def test_suavizar_flattens_a_spike_and_keeps_the_grid_size():
    g = [[0.0] * 5 for _ in range(5)]
    g[2][2] = 16.0
    s = suavizar(g, 1)
    assert len(s) == 5 and len(s[0]) == 5
    assert s[2][2] == 4.0  # the centre keeps 4/16 of the spike
    assert s[1][2] == 2.0 and s[1][1] == 1.0  # neighbours get 2/16 and corners 1/16
    assert g[2][2] == 16.0  # the input is untouched


def test_suavizar_zero_passes_is_a_copy():
    g = [[1.0, 2.0], [3.0, 4.0]]
    assert suavizar(g, 0) == g

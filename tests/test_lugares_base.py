from scripts.lugares_base import simplificar, unir_tramos


def test_simplificar_drops_points_on_a_straight_line():
    linea = [(0, 0), (1, 0), (2, 0), (3, 0), (4, 0)]
    assert simplificar(linea, 0.1) == [(0, 0), (4, 0)]


def test_simplificar_keeps_a_corner():
    esquina = [(0, 0), (1, 0), (2, 0), (2, 1), (2, 2)]
    assert simplificar(esquina, 0.1) == [(0, 0), (2, 0), (2, 2)]


def test_unir_tramos_joins_ways_sharing_an_end_reversing_when_needed():
    a, b, c = (0, 0), (1, 1), (2, 2)
    assert unir_tramos([[a, b], [c, b]]) == [[a, b, c]]


def test_unir_tramos_keeps_disconnected_ways_apart():
    assert unir_tramos([[(0, 0), (1, 0)], [(5, 5), (6, 6)]]) == [[(0, 0), (1, 0)], [(5, 5), (6, 6)]]

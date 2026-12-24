from scripts.fuentes.revisar import mark, verdict


def test_only_a_definite_answer_counts():
    assert verdict(404, 0) is True
    assert verdict(410, 0) is True
    assert verdict(0, 6) is True  # the site no longer exists
    assert verdict(200, 0) is False
    for status, code in [(403, 0), (429, 0), (500, 0), (0, 28), (0, 7)]:
        assert verdict(status, code) is None


def test_mark():
    e = {'titulo': 'x', 'rota': True, 'wayback': 'https://w/1'}
    assert mark(e, None) == e
    assert mark(e, False) == {'titulo': 'x'}
    assert mark({'titulo': 'x'}, True, 'https://w/2') == {'titulo': 'x', 'rota': True, 'wayback': 'https://w/2'}
    assert mark({'titulo': 'x'}, True) == {'titulo': 'x', 'rota': True}

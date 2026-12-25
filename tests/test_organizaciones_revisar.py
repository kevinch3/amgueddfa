from scripts.organizaciones_revisar import problem


def test_a_page_that_leads_to_another_site_is_a_problem():
    assert problem('https://a.com/', 200, 0, 'https://apuestas.lat/').startswith('leads to another site')
    assert problem('https://a.com/', 403, 0, 'https://apuestas.lat/').startswith('leads to another site')
    assert problem('http://a.com/x', 200, 0, 'https://www.a.com/y') is None


def test_only_a_definite_answer_is_a_failure():
    assert problem('https://a.com/', 404, 0, 'https://a.com/') == 'does not open'
    assert problem('https://a.com/', 0, 6, 'https://a.com/') == 'does not open'
    assert problem('https://a.com/', 403, 0, 'https://a.com/') == '?'
    assert problem('https://a.com/', 0, 28, 'https://a.com/') == '?'

"""The press transcription run: tiles, the question, the reply cache, the checker, writing back.
No model is called: `run` is a stand-in."""
import json
import subprocess
from pathlib import Path

import pytest
from PIL import Image

from scripts.prensa import checker, tiles, transcribir as T
from scripts.prensa.numero import Articulo, from_markdown, to_markdown

OCR = ("Yr oedd y cyfarfod yn un da iawn a daeth llawer o bobl ynghyd i wrando ar y canu a'r adrodd "
       "yn y capel newydd nos Wener diweddaf dan lywyddiaeth y brawd o'r Gaiman a chafwyd hwyl fawr")
GOOD = OCR.replace("cyfarfod", "cyfarfod").replace("hwyl fawr", "hwyl fawr.")


def issue(tmp_path: Path, estado="ocr") -> tuple[Path, Path]:
    store = tmp_path / ".prensa" / "Y_Drafod"
    folder = store / "1913" / "1913-11-28_1"
    folder.mkdir(parents=True)
    for k in (1, 2):
        Image.new("RGB", (1969, 2992), "white").save(folder / f"p0{k}.jpg")
    meta = {"coleccion": "y-drafod", "fecha": "1913-11-28", "numero": "1913-11-28", "titulo": "Y Drafod",
            "fuente_url": "https://x/1", "paginas": [{"archivo": "p01.jpg", "id": "1"}, {"archivo": "p02.jpg", "id": "2"}]}
    (folder / "numero.json").write_text(json.dumps(meta), encoding="utf-8")
    textos = tmp_path / "textos"
    tf = T.text_file("y-drafod", "1913-11-28", textos)
    tf.parent.mkdir(parents=True)
    tf.write_text(to_markdown(meta, [
        Articulo(1, "Cyfarfod", OCR, p=1, estado=estado, fuente="https://x/1/1/"),
        Articulo(2, "[No title]", OCR + " eto", p=2, tipo="aviso"),
        Articulo(3, "Byr", "Ar werth.", p=2, tipo="aviso"),
    ]), encoding="utf-8")
    return folder, textos


def reply(*arts, notas=""):
    return {"articulos": [{"n": n, "titulo": t, "lang": "cy", "tipo": "noticia", "parrafos": ps} for n, t, ps in arts], "notas": notas}


def runner(payload, calls):
    def run(argv, cwd):
        calls.append((argv, cwd))
        return subprocess.CompletedProcess(argv, 0, json.dumps([{"type": "result", "is_error": False, "structured_output": payload, "duration_ms": 5, "total_cost_usd": 0.1}]), "")
    return run


def test_tiles_hold_every_column_whole_and_cover_the_page():
    g = tiles.grid(1969, 2992)
    assert [t.name for t in g] == ["f1c1", "f1c2", "f1c3", "f2c1", "f2c2", "f2c3"]
    # no tile is shrunk when shown: long side near 1,570 px
    assert all(max(x1 - x0, y1 - y0) <= 1700 for _, (x0, y0, x1, y1), _ in [(t.name, t.box, t.where) for t in g])
    # a column of a 3- or 4-column page lies whole inside some strip
    for cols in (3, 4):
        w = 1969 / cols
        for k in range(cols):
            assert any(t.box[0] <= k * w + 1 and (k + 1) * w - 1 <= t.box[2] for t in g[:3]), (cols, k)
    assert min(t.box[1] for t in g) == 0 and max(t.box[3] for t in g) == 2992 and g[0].box[3] > g[3].box[1]


def test_the_question_names_the_tiles_and_gives_the_machine_text_only_as_a_hint(tmp_path):
    folder, textos = issue(tmp_path)
    pg = T.paginas(folder, textos)[1]
    assert [a.n for a in pg.articulos] == [2, 3]
    made = tiles.cut(pg.imagen, tmp_path / "t")
    q = T.page_prompt(pg, made, pista=True)
    assert "f1c1.jpg (top row, left strip)" in q and "### n=2 · [No title]" in q and "ARTICLES:" in q
    assert "ARTICLES:" not in T.page_prompt(pg, made, pista=False)
    argv = T.argv_for(q)
    assert argv[argv.index("--tools") + 1] == "Read" and "--json-schema" in argv and argv[-1] == q


def test_a_reply_is_kept_and_not_asked_twice_until_the_question_changes(tmp_path):
    folder, textos = issue(tmp_path)
    pg = T.paginas(folder, textos)[0]
    calls: list = []
    run = runner(reply((1, "Cyfarfod", [GOOD])), calls)
    work = tmp_path / "w"
    a = T.ask(pg, work, run=run)
    assert a["articulos"][0]["n"] == 1 and a["_ms"] == 5 and len(calls) == 1
    assert T.ask(pg, work, run=run) == a and len(calls) == 1
    assert T.guardada(pg, work) == a and T.guardada(pg, work, pase=2) is None  # looked up without asking
    T.ask(pg, work, run=run, pase=2)  # an independent second reading is another question
    T.ask(pg, work, run=run, pista=False)
    assert len(calls) == 3
    with pytest.raises(T.ModelError):
        T.ask(T.paginas(folder, textos)[1], work, run=lambda argv, cwd: subprocess.CompletedProcess(argv, 1, "", "usage limit"))


def test_checker_passes_the_same_article_better_spelled_and_holds_the_rest():
    lex = set(checker.words(OCR))
    arts = [Articulo(1, "a", OCR.replace("cyfarfod", "cyfarfcd").replace("canu", "cauu")), Articulo(2, "b", OCR), Articulo(3, "c", OCR), Articulo(4, "d", "Ar werth."), Articulo(5, "e", OCR)]
    r = reply((1, "A", [GOOD]), (2, "B", ["Dim ond hyn."]), (3, "C", ["xqz " * 20]), (4, "D", ["Ar werth y ty."]), (9, "X", ["arall"]))
    j = {x.n: x for x in checker.revisar(arts, r, lex)}
    assert j[1].ok and j[1].despues < j[1].antes and j[1].parecido > 0.8
    assert not j[2].ok and "length" in j[2].motivo
    assert not j[3].ok
    assert j[4].ok  # a short notice is judged only on having text
    assert not j[5].ok and "missing" in j[5].motivo
    assert not j[9].ok and "not an article" in j[9].motivo
    # unreadable marks are not words, and too many of them hold the article
    marks = checker.revisar([arts[1]], reply((2, "B", [" ".join(["[ilegible]"] * 10 + OCR.split()[:14])])), lex)[0]
    assert not marks.ok


def test_lexicon_knows_words_printed_in_several_issues(tmp_path):
    for k in range(5):
        f = tmp_path / "y-drafod" / "1913" / f"1913-01-0{k + 1}.md"
        f.parent.mkdir(parents=True, exist_ok=True)
        meta = {"coleccion": "y-drafod", "fecha": f"1913-01-0{k + 1}", "numero": f"1913-01-0{k + 1}", "titulo": "Y Drafod", "paginas": []}
        f.write_text(to_markdown(meta, [Articulo(1, "t", "Eisteddfod y Wladfa" + (" gwallx" if k == 0 else ""))]), encoding="utf-8")
    lex = checker.lexico(tmp_path, tmp_path / "lexico.json")
    assert {"eisteddfod", "wladfa"} <= lex and "gwallx" not in lex
    assert checker.lexico(tmp_path, tmp_path / "lexico.json") == lex  # from the cache
    assert checker.desconocidas(["eisteddfod", "gwallx", "y"], lex) == 0.5


def test_articles_that_pass_are_written_as_transcrito_and_the_rest_left_alone(tmp_path):
    folder, textos = issue(tmp_path)
    lex = set(checker.words(OCR + " paragraff un ail"))
    pg1, pg2 = T.paginas(folder, textos)
    j = T.apply(pg1, reply((1, "CYFARFOD.", ["Paragraff un " + GOOD, "# ail"])), lex, textos, dry_run=True)
    assert j[0].ok and "estado=transcrito" not in T.text_file("y-drafod", "1913-11-28", textos).read_text(encoding="utf-8")
    T.apply(pg1, reply((1, "CYFARFOD.", ["Paragraff un " + GOOD, "# ail"])), lex, textos)
    T.apply(pg2, reply((2, "", ["Dim."]), (3, "Byr", ["Ar werth, ty."])), lex, textos)
    text = T.text_file("y-drafod", "1913-11-28", textos).read_text(encoding="utf-8")
    meta, arts = from_markdown(text)
    assert meta["fuente"] == "https://x/1" and meta["paginas"] == 2  # front matter untouched
    a1, a2, a3 = arts
    assert (a1.estado, a1.titulo, a1.fuente) == ("transcrito", "CYFARFOD.", "https://x/1/1/") and a1.texto.split("\n\n")[1] == "# ail"
    assert (a2.estado, a2.titulo) == ("ocr", "[No title]") and a2.texto.endswith("eto")  # too short a reply: held
    assert (a3.estado, a3.texto) == ("transcrito", "Ar werth, ty.")


def test_run_order_puts_eisteddfod_issues_first(tmp_path):
    textos = tmp_path
    for numero, titulo in (("1913-01-03", "Newyddion"), ("1913-02-07", "EISTEDDFOD y Wladfa"), ("1914-01-02", "Gorsedd")):
        f = T.text_file("y-drafod", numero, textos)
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(to_markdown({"coleccion": "y-drafod", "fecha": numero, "numero": numero, "titulo": "Y Drafod", "paginas": []}, [Articulo(1, titulo, "x")]), encoding="utf-8")
    assert checker.orden({"1913-01-03": Path("a"), "1913-02-07": Path("b"), "1914-01-02": Path("c")}, textos) == ["1913-02-07", "1914-01-02", "1913-01-03"]


def test_only_machine_text_is_replaced_a_reviewed_article_never(tmp_path):
    folder, textos = issue(tmp_path, estado="revisado")
    lex = set(checker.words(OCR))
    pg = T.paginas(folder, textos)[0]
    assert T.apply(pg, reply((1, "X", [GOOD])), lex, textos, rehacer=True)[0].ok
    assert from_markdown(T.text_file("y-drafod", "1913-11-28", textos).read_text(encoding="utf-8"))[1][0].titulo == "Cyfarfod"
    folder, textos = issue(tmp_path / "b", estado="transcrito")
    pg = T.paginas(folder, textos)[0]
    T.apply(pg, reply((1, "X", [GOOD])), lex, textos)
    assert from_markdown(T.text_file("y-drafod", "1913-11-28", textos).read_text(encoding="utf-8"))[1][0].titulo == "Cyfarfod"
    T.apply(pg, reply((1, "X", [GOOD])), lex, textos, rehacer=True)
    assert from_markdown(T.text_file("y-drafod", "1913-11-28", textos).read_text(encoding="utf-8"))[1][0].titulo == "X"


def test_a_paper_copy_with_no_text_gets_its_file_from_the_pages_read(tmp_path):
    folder, textos = issue(tmp_path)
    tf = T.text_file("y-drafod", "1913-11-28", textos)
    r1 = {"articulos": [{"n": 2, "titulo": "", "lang": "es", "tipo": "aviso", "parrafos": ["Se vende."]}, {"n": 1, "titulo": "NEWYDDION.", "lang": "cy", "tipo": "noticia", "parrafos": ["Un.", " ", "Dau."]}], "notas": ""}
    r2 = {"articulos": [{"n": 1, "titulo": "Marw.", "lang": "cy", "tipo": "familia", "parrafos": ["Bu farw."]}, {"n": 2, "titulo": "gwag", "lang": "cy", "tipo": "aviso", "parrafos": []}], "notas": ""}
    with pytest.raises(FileExistsError):
        T.crear_texto(folder, [r1, r2], textos)
    tf.unlink()
    with pytest.raises(ValueError):
        T.crear_texto(folder, [r1], textos)
    meta, arts = from_markdown(T.crear_texto(folder, [r1, r2], textos).read_text(encoding="utf-8"))
    assert [(a.n, a.p, a.titulo, a.tipo, a.lang, a.estado) for a in arts] == [
        (1, 1, "NEWYDDION.", "noticia", "cy", "transcrito"), (2, 1, "[sin título]", "aviso", "es", "transcrito"), (3, 2, "Marw.", "familia", "cy", "transcrito")]
    assert arts[0].texto == "Un.\n\nDau." and meta["numero"] == "1913-11-28"


def test_a_batch_takes_whole_issues_only(tmp_path):
    # The site shows no machine text, so an issue goes out when every page waiting has been read.
    folder, textos = issue(tmp_path)
    p1, p2 = T.paginas(folder, textos)
    work = tmp_path / "w"
    T.ask(p1, work, run=runner(reply((1, "Cyfarfod", [GOOD])), []))
    assert T.completos([p1, p2], work) == []
    T.ask(p2, work, run=runner(reply((2, "Hysbysiad", [OCR + " eto"]), (3, "Byr", ["Ar werth."])), []))
    assert T.completos([p1, p2], work) == [p1, p2]


# The usage limit: the run sleeps until the reset the error names, then reads on.

from datetime import datetime
from zoneinfo import ZoneInfo

STOCKHOLM = ZoneInfo("Europe/Stockholm")
LIMITE = ('claude exited 1: ..."api_error":"usage_limit_reached","result":"You\'ve hit your 5-hour limit '
          '· resets 4:40pm (Europe/Stockholm)","type":"result"}]')


def test_the_usage_limit_is_told_apart_from_other_errors():
    assert T.es_limite(LIMITE)
    assert not T.es_limite("timeout after 600s")
    assert not T.es_limite("claude exited 1: invalid JSON")


def test_the_wait_runs_to_the_named_reset_plus_a_margin():
    ahora = datetime(2026, 12, 10, 14, 0, tzinfo=STOCKHOLM)
    assert T.espera(LIMITE, ahora) == (2 * 3600 + 40 * 60) + T.MARGEN


def test_a_reset_already_past_today_means_tomorrow():
    ahora = datetime(2026, 12, 10, 17, 0, tzinfo=STOCKHOLM)
    assert T.espera(LIMITE, ahora) == (23 * 3600 + 40 * 60) + T.MARGEN


def test_a_reset_on_the_hour_and_in_another_zone():
    msg = "You've hit your limit · resets 9am (America/Argentina/Buenos_Aires)"
    ahora = datetime(2026, 12, 10, 12, 0, tzinfo=STOCKHOLM)  # 08:00 in Buenos Aires
    assert T.espera(msg, ahora) == 3600 + T.MARGEN


def test_a_limit_with_no_readable_time_waits_half_an_hour():
    assert T.espera("usage_limit_reached", datetime(2026, 12, 10, 12, 0, tzinfo=STOCKHOLM)) == 1800


def test_at_the_limit_the_page_is_asked_again_after_the_sleep():
    respuestas = [T.ModelError(LIMITE), T.ModelError(LIMITE), {"articulos": []}]
    dormidas = []

    def pedir():
        r = respuestas.pop(0)
        if isinstance(r, Exception):
            raise r
        return r

    assert T.preguntar(pedir, "x", dormir=dormidas.append) == {"articulos": []}
    assert len(dormidas) == 2


def test_other_errors_are_not_slept_on():
    def pedir():
        raise T.ModelError("timeout after 600s")

    with pytest.raises(T.ModelError):
        T.preguntar(pedir, "x", dormir=lambda s: pytest.fail("slept"))


# Machine text that is mostly noise: judged against its real words only (maintainer, 2026-12-11).

RUIDO = " ".join(f"x{c}q j7f lf r" for c in "abcdefghijklmnop")  # 64 fragments nobody printed


def test_a_reading_of_noisy_machine_text_is_judged_against_its_real_words():
    lex = set(checker.words(OCR))
    noisy = Articulo(1, "Ad", RUIDO + " " + OCR)  # about 40% real words
    j = checker.revisar([noisy], reply((1, "Ad", [GOOD])), lex)[0]
    assert j.ok and j.ruido and 0.9 < j.largo < 1.1 and j.parecido > 0.9
    # garbled words are lost from the known ones: a reading longer than them still passes
    longer = checker.revisar([noisy], reply((1, "Ad", [GOOD + " " + GOOD[:120]])), lex)[0]
    assert longer.ok and longer.largo > 1.2


def test_noisy_machine_text_still_holds_a_reading_that_is_not_the_article():
    lex = set(checker.words(OCR))
    noisy = Articulo(1, "Ad", RUIDO + " " + OCR)
    short = checker.revisar([noisy], reply((1, "Ad", [" ".join(OCR.split()[:12])])), lex)[0]
    other = checker.revisar([noisy], reply((1, "Ad", ["Gwerthir ceffylau a gwartheg rhad iawn yn y siop " * 3])), lex)[0]
    assert not short.ok and "length" in short.motivo
    assert not other.ok


def test_clean_machine_text_is_judged_as_before():
    lex = set(checker.words(OCR))
    j = checker.revisar([Articulo(2, "b", OCR)], reply((2, "B", ["Dim ond hyn."])), lex)[0]
    assert not j.ok and not j.ruido and "length" in j.motivo


def test_a_held_article_is_judged_again_from_the_newest_reading_of_its_page(tmp_path):
    folder, textos = issue(tmp_path)
    pg2 = T.paginas(folder, textos)[1]
    work = tmp_path / "work"
    assert T.ultima(pg2, work) is None
    d = work / "y-drafod" / "1913-11-28" / "p02"
    d.mkdir(parents=True)
    (d / "respuesta-viejo.json").write_text(json.dumps(reply((2, "", ["vieja"]))), encoding="utf-8")
    nueva = d / "respuesta-nuevo.json"
    nueva.write_text(json.dumps(reply((2, "", ["nueva"]))), encoding="utf-8")
    import os
    os.utime(nueva, (2_000_000_000, 2_000_000_000))
    assert T.ultima(pg2, work)["articulos"][0]["parrafos"] == ["nueva"]


def test_a_title_may_have_its_own_reading_rules():
    from scripts.prensa import transcribir as tr
    assert tr.prompt_de("el-regional").name == "transcripcion_prompt.el-regional.md"
    assert tr.prompt_de("y-drafod") == tr.PROMPT  # its kept replies depend on this file
    args = tr.argv_for("x", reglas=tr.prompt_de("el-regional"))
    assert args[args.index("--system-prompt-file") + 1].endswith("transcripcion_prompt.el-regional.md")


def test_the_effort_is_part_of_the_question_and_the_old_replies_keep_their_name(tmp_path):
    from scripts.prensa import transcribir as tr
    img = tmp_path / "p01.jpg"
    img.write_bytes(b"x")
    pg = tr.Pagina("el-regional", "1946-05-25", 1, img, [])
    base = tr.reply_key(pg, False, 1, tr.MODEL)
    assert tr.reply_key(pg, False, 1, tr.MODEL, tr.EFFORT) == base
    assert tr.reply_key(pg, False, 1, tr.MODEL, "low") != base
    args = tr.argv_for("x", "claude-sonnet-5-6", "low")
    assert args[args.index("--effort") + 1] == "low"


def test_a_spread_is_cut_in_strips_as_wide_as_a_page_s(tmp_path):
    from scripts.prensa.tiles import grid
    una = grid(2000, 2800)
    assert len(una) == 6 and una[0].box[2] - una[0].box[0] == 1000 and una[1].where == "top row, middle strip"
    doble = grid(4400, 3000)
    assert len(doble) == 14 and {t.box[2] - t.box[0] for t in doble} == {1100}
    arriba = doble[:7]
    assert arriba[0].box[0] == 0 and arriba[-1].box[2] == 4400
    # every column of up to an eighth of the spread is whole in some strip
    assert all(b.box[0] - a.box[0] <= 550 for a, b in zip(arriba, arriba[1:]))

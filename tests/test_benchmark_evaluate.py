import json

from scripts.benchmark.evaluate import reference, report


def test_reference_reads_each_source_in_its_own_style():
    assert reference({"text": "Hola, ¿qué tal?", "style": "plain", "lang": "es"}) == [("hola", "es"), ("qué", "es"), ("tal", "es")]
    assert reference({"text": ["ia pedwar bloc .", "[- spa] claro que sí ."], "style": "chat", "lang": "mix"}) == [
        ("ia", "cy"), ("pedwar", "cy"), ("bloc", "cy"), ("claro", "es"), ("que", "es"), ("sí", "es")]


def test_report_counts_a_hand_made_example(tmp_path):
    rows = [{"id": "a", "set": "x", "audio": "a.wav", "text": "bore da i bawb", "style": "plain", "lang": "cy"},
            {"id": "b", "set": "x", "audio": "b.wav", "text": ["bore da .", "[- spa] buenas tardes a todos ."],
             "style": "chat", "lang": "mix"}]
    (tmp_path / "m.jsonl").write_text("\n".join(json.dumps(r) for r in rows))
    hyps = [{"id": "a", "text": "Bore da i bawb.", "work": 1.0, "audio": 4.0},       # 0 errors of 4
            {"id": "b", "text": "bore da buenos tardes todos", "work": 1.0, "audio": 4.0}]  # 1 sub + 1 del of 6
    (tmp_path / "turbo.jsonl").write_text("\n".join(json.dumps(h) for h in hyps))
    (t,) = report(tmp_path / "m.jsonl", tmp_path, tmp_path / "r.csv")
    assert (t["set"], t["candidate"], t["clips"], t["words"], t["wer"]) == ("x", "turbo", 2, 10, 20.0)
    assert (t["switch_words"], t["switch_wer"], t["speed"]) == (3, 66.7, 0.25)   # buenas, tardes, a: two wrong
    assert (tmp_path / "r.csv").read_text().startswith("set,candidate,clips")

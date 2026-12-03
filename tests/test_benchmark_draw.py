from scripts.benchmark.draw import draw, seconds

VIDEOS = [{"video_id": f"v{k}", "duration": d} for k, d in enumerate(["1:00:00", "20:00", "5:00", "3600", "2:10:00"])]


def test_seconds_reads_clock_times_and_plain_seconds():
    assert (seconds("1:02:03"), seconds("12:30"), seconds("90"), seconds("")) == (3723.0, 750.0, 90.0, 0.0)


def test_the_draw_repeats_and_every_stretch_fits_its_video():
    got = draw(VIDEOS, 3, 10)
    assert got == draw(VIDEOS, 3, 10) and len({v for v, _ in got}) == 3
    length = {v["video_id"]: seconds(v["duration"]) for v in VIDEOS}
    assert all(0 <= s <= length[v] - 600 for v, s in got)


def test_videos_too_short_for_a_stretch_are_never_drawn():
    assert "v2" not in {v for v, _ in draw(VIDEOS, 5, 10)} and len(draw(VIDEOS, 9, 10)) == 4

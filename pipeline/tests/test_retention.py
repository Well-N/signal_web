# -*- coding: utf-8 -*-
from datetime import date

from src.storage.retention import prune_daily_artifacts


def test_prunes_only_old_dated_artifacts(tmp_path):
    exports = tmp_path / "export"
    summaries = tmp_path / "summaries"
    reports = tmp_path / "reports"
    for directory in (exports, summaries, reports):
        directory.mkdir()

    old_files = [
        exports / "2026-01-01-zh.json",
        summaries / "horizon-2026-01-01-zh.md",
        reports / "signalweb-2026-01-01-grid.pdf",
    ]
    recent_files = [
        exports / "2026-02-01-zh.json",
        summaries / "horizon-2026-02-01-zh.md",
        reports / "signalweb-2026-02-01-grid.pdf",
    ]
    untouched = [
        exports / "latest.json",
        exports / "wordcloud.json",
        exports / "notes.txt",
        reports / "personal-report.pdf",
    ]
    for path in old_files + recent_files + untouched:
        path.write_text("test", encoding="utf-8")

    result = prune_daily_artifacts(
        exports,
        summaries,
        reports,
        retention_days=30,
        reference_date=date(2026, 2, 10),
    )

    assert result["enabled"] is True
    assert result["cutoff"] == "2026-01-12"
    assert result["deleted"] == 3
    assert all(not path.exists() for path in old_files)
    assert all(path.exists() for path in recent_files + untouched)


def test_zero_retention_keeps_all_files(tmp_path):
    exports = tmp_path / "export"
    exports.mkdir()
    old = exports / "2020-01-01-zh.json"
    old.write_text("test", encoding="utf-8")

    result = prune_daily_artifacts(
        exports,
        tmp_path / "summaries",
        tmp_path / "reports",
        retention_days=0,
        reference_date=date(2026, 2, 10),
    )

    assert result["enabled"] is False
    assert result["deleted"] == 0
    assert old.exists()

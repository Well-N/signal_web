# -*- coding: utf-8 -*-
"""Remove dated report artifacts older than the configured retention window."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any


DAILY_JSON = re.compile(r"^(\d{4}-\d{2}-\d{2})-[A-Za-z0-9_-]+\.json$")
DAILY_SUMMARY = re.compile(r"^horizon-(\d{4}-\d{2}-\d{2})-[A-Za-z0-9_-]+\.md$")
DAILY_PDF = re.compile(r"^signalweb-(\d{4}-\d{2}-\d{2})-[A-Za-z0-9_-]+\.pdf$")


def _reference_date(value: str | date | None) -> date:
    if isinstance(value, date):
        return value
    if value is None:
        return datetime.now(timezone.utc).date()
    try:
        return date.fromisoformat(str(value))
    except ValueError as exc:
        raise ValueError("日报日期格式无效，无法计算保留期限") from exc


def prune_daily_artifacts(
    export_dir: Path,
    summaries_dir: Path,
    report_dir: Path,
    retention_days: int,
    reference_date: str | date | None = None,
) -> dict[str, Any]:
    """Delete only this app's dated JSON, Markdown and PDF files."""
    if isinstance(retention_days, bool) or not isinstance(retention_days, int):
        raise ValueError("保留天数必须是整数")
    if retention_days < 0:
        raise ValueError("保留天数不能小于 0")

    result: dict[str, Any] = {
        "enabled": retention_days > 0,
        "retention_days": retention_days,
        "cutoff": None,
        "deleted": 0,
        "errors": [],
    }
    if retention_days == 0:
        return result

    cutoff = _reference_date(reference_date) - timedelta(days=retention_days - 1)
    result["cutoff"] = cutoff.isoformat()
    targets = (
        (export_dir, DAILY_JSON),
        (summaries_dir, DAILY_SUMMARY),
        (report_dir, DAILY_PDF),
    )
    errors: list[str] = result["errors"]
    for directory, pattern in targets:
        if not directory.is_dir():
            continue
        for path in directory.iterdir():
            if path.is_symlink() or not path.is_file():
                continue
            match = pattern.fullmatch(path.name)
            if match is None:
                continue
            try:
                file_date = date.fromisoformat(match.group(1))
            except ValueError:
                continue
            if file_date >= cutoff:
                continue
            try:
                path.unlink()
                result["deleted"] += 1
            except OSError as exc:
                errors.append(f"{path.name}: {exc}")
    return result

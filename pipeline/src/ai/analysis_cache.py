# -*- coding: utf-8 -*-
"""Reuse successful scores only for identical model requests."""

import hashlib
import json
import sqlite3
import time
from pathlib import Path

from pydantic import ValidationError

from ..models import ContentAnalysis


class AnalysisCacheError(RuntimeError):
    """A score cache could not be read or written."""


class AnalysisCache:
    LIFETIME_SECONDS = 7 * 24 * 60 * 60

    def __init__(self, path: Path, model_context: dict):
        self.path = path
        scope = json.dumps(model_context, sort_keys=True, ensure_ascii=False)
        self.scope = hashlib.sha256(scope.encode("utf-8")).hexdigest()
        self.db: sqlite3.Connection

    def __enter__(self) -> "AnalysisCache":
        connection = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            connection = sqlite3.connect(self.path)
            with connection:
                connection.execute("""
                    CREATE TABLE IF NOT EXISTS analysis (
                        request_key TEXT PRIMARY KEY,
                        response TEXT NOT NULL,
                        expires_at INTEGER NOT NULL
                    )
                """)
                connection.execute("DELETE FROM analysis WHERE expires_at <= ?", (int(time.time()),))
        except (OSError, sqlite3.Error) as exc:
            if connection is not None:
                connection.close()
            raise AnalysisCacheError("无法打开本地评分缓存") from exc
        self.db = connection
        return self

    def __exit__(self, *_):
        self.db.close()

    def key(self, system: str, user: str) -> str:
        request = json.dumps([self.scope, system, user], ensure_ascii=False)
        return hashlib.sha256(request.encode("utf-8")).hexdigest()

    def read(self, request_key: str) -> ContentAnalysis | None:
        try:
            row = self.db.execute(
                "SELECT response FROM analysis WHERE request_key = ? AND expires_at > ?",
                (request_key, int(time.time())),
            ).fetchone()
        except sqlite3.Error as exc:
            raise AnalysisCacheError("无法读取本地评分缓存") from exc
        if row is None:
            return None
        try:
            analysis = ContentAnalysis.model_validate_json(row[0])
        except ValidationError as exc:
            raise AnalysisCacheError("本地评分缓存格式无效") from exc
        if analysis.score is None:
            raise AnalysisCacheError("本地评分缓存缺少有效评分")
        return analysis

    def write(self, request_key: str, analysis: ContentAnalysis) -> None:
        try:
            with self.db:
                self.db.execute(
                    "INSERT OR REPLACE INTO analysis (request_key, response, expires_at) VALUES (?, ?, ?)",
                    (
                        request_key,
                        analysis.model_dump_json(),
                        int(time.time()) + self.LIFETIME_SECONDS,
                    ),
                )
        except sqlite3.Error as exc:
            raise AnalysisCacheError("无法保存本地评分缓存") from exc

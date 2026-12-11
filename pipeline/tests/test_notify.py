# -*- coding: utf-8 -*-
from pathlib import Path

from src.services.notify import _message


def test_feishu_message_summarizes_news_by_category() -> None:
    latest = {
        "date": "2026-10-29",
        "stats": {"source_count": 2},
        "stories": [
            {
                "title": "English AI title",
                "url": "https://example.com/ai",
                "profile": "ai-news",
                "score": 8,
                "artifact": {
                    "title": "AI 新闻标题",
                    "blocks": [
                        {
                            "id": "summary",
                            "primary": True,
                            "content": "这是 AI 新闻的中文摘要。",
                        }
                    ],
                },
            },
            {
                "title": "财经标题",
                "url": "https://example.com/finance",
                "category": "finance-news",
                "score": 7,
                "one_liner": "财经摘要。",
            },
        ],
    }

    card, markdown = _message(
        latest,
        Path("signalweb-2026-10-29-grid.pdf"),
    )

    assert card["msg_type"] == "interactive"
    assert "## AI 资讯 · 1 条" in markdown
    assert "## 财经 · 1 条" in markdown
    assert "这是 AI 新闻的中文摘要。" in markdown
    assert "财经摘要。" in markdown
    assert "PDF 已归档：signalweb-2026-10-29-grid.pdf" in markdown


def test_feishu_omits_disabled_topic_and_formats_market_comment():
    latest = {
        "date": "2026-12-07",
        "stories": [
            {
                "title": "A股测试标题", "profile": "a-share-news", "category": "markets",
                "url": "https://example.test/cn", "score": 9,
            },
            {
                "title": "美股测试标题", "profile": "finance-news",
                "url": "https://example.test/us", "score": 8,
                "artifact": {"title": "美股测试标题", "blocks": [
                    {"id": "market_view", "title": "利空", "content": "利率走高可能压制美股估值。"},
                ]},
            },
        ],
    }
    card, _ = _message(latest, Path("report.pdf"), frozenset({"a-share-news"}))
    markdown = card["card"]["body"]["elements"][0]["content"]
    assert "今日收录 **1** 条" in markdown
    assert "A股" not in markdown
    assert "## 美股 · 1 条" in markdown
    assert "[美股测试标题](https://example.test/us)" in markdown
    assert "**利空** · 利率走高可能压制美股估值。" in markdown


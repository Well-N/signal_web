# -*- coding: utf-8 -*-
import asyncio
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

from src.ai.analyzer import ContentAnalyzer
from src.models import Config, ContentItem
from src.orchestrator import HorizonOrchestrator
from src.processing.profiles import ProfileRegistry
from src.scrapers.base import FetchResult


def test_disabled_profiles_skip_network_sources_without_overwriting_subscriptions(monkeypatch):
    config = Config.model_validate({
        "ai": {"provider": "openai", "model": "test", "api_key_env": "TEST_MODEL_KEY"},
        "processing": {"profile_settings": {"a-share-news": {"enabled": False}, "ai-news": {"enabled": False}}},
        "sources": {
            "hackernews": {"enabled": True, "profile": "ai-news"},
            "google_news": {"enabled": True, "profile": "ai-news"},
            "rss": [
                {"name": "A股", "url": "https://example.test/cn", "profile": "a-share-news"},
                {"name": "美股", "url": "https://example.test/us", "profile": "finance-news"},
            ],
        },
    })
    seen = []

    class Rss:
        def __init__(self, sources, client, extractors):
            seen.extend(feed.name for feed in sources)

        async def fetch(self, since):
            return FetchResult()

    def unexpected_request(*args):
        raise AssertionError("disabled source should not be initialized")

    monkeypatch.setattr("src.orchestrator.RSSScraper", Rss)
    monkeypatch.setattr("src.orchestrator.HackerNewsScraper", unexpected_request)
    monkeypatch.setattr("src.orchestrator.GoogleNewsScraper", unexpected_request)

    registry = ProfileRegistry.load(Path(__file__).resolve().parents[1] / "profiles", "tech-news")
    orchestrator = HorizonOrchestrator(config, SimpleNamespace(), profiles=registry)
    asyncio.run(orchestrator.fetch_all_sources(datetime.now(timezone.utc)))

    assert seen == ["美股"]
    assert config.sources.rss[0].enabled is True
    assert config.sources.google_news.enabled is True


def test_disabled_classification_does_not_reach_ai_scoring():
    registry = ProfileRegistry.load(Path(__file__).resolve().parents[1] / "profiles", "tech-news")
    article = ContentItem(
        id="test:cn", title="A股测试", url="https://example.test/cn", source_type="rss",
        published_at=datetime.now(timezone.utc), profile="a-share-news",
    )

    requests = []

    async def complete(**request):
        requests.append(request)
        return '{"score":8,"reason":"Test","summary":"Test","tags":[]}'

    analyzer = ContentAnalyzer(SimpleNamespace(complete=complete), registry,
                               disabled_profiles=frozenset({"a-share-news"}))
    assert asyncio.run(analyzer.analyze_batch([article])) == []
    assert not requests

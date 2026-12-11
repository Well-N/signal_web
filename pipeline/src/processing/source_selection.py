# -*- coding: utf-8 -*-
"""Apply topic switches before making requests to known-topic sources."""

from ..models import SourcesConfig


def select_sources(sources: SourcesConfig, disabled_profiles: frozenset[str]) -> SourcesConfig:
    if not disabled_profiles:
        return sources

    def allowed(source) -> bool:
        route = source.profile
        if isinstance(route, list):
            return any(profile not in disabled_profiles for profile in route)
        if route and route != "auto":
            return route not in disabled_profiles
        return source.category not in disabled_profiles

    def select_group(group, *fields: str):
        selected = {field: [entry for entry in getattr(group, field) if allowed(entry)] for field in fields}
        return group.model_copy(update={**selected, "enabled": group.enabled and any(selected.values())})

    selected = {
        "rss": [feed for feed in sources.rss if allowed(feed)],
        "github": [entry for entry in sources.github if allowed(entry)],
        "reddit": select_group(sources.reddit, "subreddits", "users"),
        "telegram": select_group(sources.telegram, "channels"),
    }
    if sources.openbb is not None:
        selected["openbb"] = select_group(sources.openbb, "watchlists")
    for name in ("hackernews", "twitter", "ossinsight", "gdelt", "google_news"):
        source = getattr(sources, name)
        if source is not None and not allowed(source):
            selected[name] = source.model_copy(update={"enabled": False})
    return sources.model_copy(update=selected)

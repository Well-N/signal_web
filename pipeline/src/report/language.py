# -*- coding: utf-8 -*-
"""Shared language choices for desktop report output."""

REPORT_LANGUAGES = ("zh", "en", "bilingual")
DEFAULT_REPORT_LANGUAGE = "bilingual"

PROFILE_LABELS = {
    "ai-news": ("AI 资讯", "AI news"),
    "finance-news": ("美股", "U.S. markets"),
    "a-share-news": ("A股", "China A-shares"),
    "world-news": ("世界大事", "World news"),
    "solopreneur": ("创业", "Entrepreneurship"),
    "cross-border": ("跨境电商", "Cross-border commerce"),
    "tech-news": ("科技新闻", "Technology news"),
    "tech-blog": ("技术博客", "Engineering blogs"),
    "ai-creator": ("AI 创作", "AI creators"),
    "research": ("研究论文", "Research"),
    "tooling": ("工具与开源", "Tools and open source"),
    "industry": ("行业与政策", "Industry and policy"),
    "other": ("其他动态", "Other news"),
    "top3": ("今日重点", "Top stories"),
}


def report_languages(mode: str) -> tuple[str, ...]:
    if mode not in REPORT_LANGUAGES:
        raise ValueError(f"Unsupported report language: {mode}")
    return ("zh", "en") if mode == "bilingual" else (mode,)


def label(mode: str, zh: str, en: str) -> str:
    if mode == "bilingual":
        return f"{zh} / {en}"
    return en if mode == "en" else zh


def profile_label(mode: str, profile: str, name: str) -> str:
    if profile in PROFILE_LABELS:
        return label(mode, *PROFILE_LABELS[profile])
    return name


def story_text(story: dict, field: str, language: str) -> str:
    value = story.get("bilingual", {}).get(field, {}).get(language)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Story {story.get('id')} has no {language} translation for {field}. Generate the report again.")
    return value.strip()

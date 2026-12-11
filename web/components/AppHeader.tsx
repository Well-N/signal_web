"use client";

import Link from "next/link";
import { useLocale } from "./LocaleProvider";
import { ThemeToggle } from "./ThemeToggle";

const views = [
  ["/", "简报", "Brief"],
  ["/markets", "市场", "Markets"],
  ["/network", "网络", "Network"],
  ["/wordcloud", "词云", "Word cloud"],
  ["/setup", "设置", "Settings"],
] as const;

export function AppHeader({ date, status, active, themeSwitch }: {
  date?: string;
  status?: string;
  active?: typeof views[number][1];
  themeSwitch?: boolean;
}) {
  const { t, language } = useLocale();
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Link href="/" className="brand">
          <span className="brand__name">{t("织讯", "SignalWeb")}</span>
          {language === "zh" ? <span className="brand__sub">SignalWeb</span> : null}
        </Link>
        <nav className="nav" aria-label={t("主要导航", "Main navigation")}>
          {views.map(([href, zh, en]) => <Link key={href} href={href} aria-current={active === zh ? "page" : undefined}>{t(zh, en)}</Link>)}
        </nav>
        <div className="topbar__meta">
          <span>{date || t("等待首次运行", "Awaiting first run")}</span>
          <span className="topbar__status">{status || t("未连接数据", "No data connected")}</span>
          {themeSwitch ? <ThemeToggle /> : null}
        </div>
      </div>
    </header>
  );
}

"use client";

import { useLocale } from "@/components/LocaleProvider";
import Link from "next/link";

export function EmptyBrief({ message, sourcePath }: { message: string; sourcePath: string }) {
  const { t } = useLocale();
  return (
    <main className="page">
      <section className="empty-state surface-marble">
        <h1>{t("还没有可读的日报", "No daily brief yet")}</h1>
        <p>{message}</p>
        <div className="command">
          cd pipeline<br />
          uv run horizon --hours 24
        </div>
        <p className="path">{t("读取位置：", "Data file: ")}{sourcePath}</p>
        <p>{t("这里不会自动填入示例新闻。先配置 API 和每日任务，再读取一次真实运行结果。", "Configure your model and run SignalWeb to generate your first brief.")}</p>
        <div className="actions">
          <Link href="/setup" className="key key--primary">{t("打开设置", "Open settings")}</Link>
        </div>
      </section>
    </main>
  );
}

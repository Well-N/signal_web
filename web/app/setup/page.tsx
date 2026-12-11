"use client";

import { useLocale } from "@/components/LocaleProvider";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppHeader } from "../../components/AppHeader";
import { NEWS_TOPICS } from "@/lib/news-topics";
import { defaultReportLanguage, profileLabel, reportLanguageCookie, reportLanguageOf, uiLanguageOf, type ReportLanguage } from "@/lib/locale";
import { useRouter } from "next/navigation";

type Settings = {
  endpoint: string;
  model: string;
  time: string;
  report_language: ReportLanguage;
  schedule_enabled: boolean;
  headers?: Record<string, string>;
  notify_feishu?: boolean;
  notify_wecom?: boolean;
  notify_enabled?: boolean;
  report_dir?: string;
  pdf_style?: string;
  retention_days?: number;
  updated_at?: string;
};

type RunStatus = {
  ok: boolean;
  started_at?: string;
  finished_at?: string;
  stage?: string;
  error?: string;
  date?: string;
  story_count?: number;
  pdf_path?: string;
  pdf_style?: string;
  notifications?: Record<string, { ok: boolean; error?: string }>;
};

type RunnerStatus = {
  settings_path: string;
  settings: Settings | null;
  settings_error?: string;
  has_api_key: boolean;
  has_extra_headers?: boolean;
  has_feishu_webhook?: boolean;
  has_wecom_webhook?: boolean;
  run_active?: boolean;
  default_report_dir?: string;
  pdf_styles?: { id: string; name: string; description: string }[];
  last_run: RunStatus | null;
  latest: {
    date?: string;
    is_sample?: boolean;
    stats?: { story_count?: number; source_count?: number };
    generated_at?: string;
  } | null;
};

type RunProgress = {
  state: string;
  stage?: string;
  percent?: number;
  started_at?: string;
  error?: string;
};

type StatusEnvelope = {
  ok: boolean;
  status?: RunnerStatus;
  error?: string;
};

type SourceConfig = {
  hackernews: { enabled: boolean; min_score: number; fetch_top_stories: number };
  google_news: { enabled: boolean; query: string; max_results: number; language: string; country: string };
  rss: { name: string; url: string; enabled: boolean; profile: string }[];
  section_keywords: Record<string, string>;
  section_enabled: Record<string, boolean>;
  section_thresholds: Record<string, number | null>;
};

function isGoogleNewsSearchFeed(value: string) {
  try {
    const url = new URL(value);
    return url.hostname === "news.google.com" && url.pathname === "/rss/search";
  } catch {
    return false;
  }
}

const ENGLISH_SETTINGS_LABELS: Record<string, string> = {
  "网格档案": "Grid Archive",
  "暗房": "Darkroom",
  "手作工坊": "Atelier",
  "孔版印刷": "Risograph",
  "白纸、群青与瑞士红，像一张现代主义展册。": "White paper, ultramarine, and Swiss red.",
  "暖黑纸、纤维白与一盏琥珀安全灯，安静而克制。": "Warm black paper, off-white, and amber.",
  "亚麻纸、深褐字与石板蓝，像一本安静的造物目录。": "Linen paper, dark brown type, and slate blue.",
  "蓝墨、荧光粉与错位套印，像一份小出版社的日报。": "Blue ink, fluorescent pink, and offset printing.",
  "准备运行": "Preparing",
  "正在运行": "Running",
  "抓取来源": "News sources",
  "AI 分析": "AI analysis",
  "筛选与去重": "Filtering and deduplicating",
  "补充背景": "Adding context",
  "生成日报": "Generating the daily brief",
  "生成 PDF": "Generating the PDF",
  "完成": "Complete",
  "运行失败": "Run failed",
  "飞书": "Feishu",
  "企业微信": "WeCom",
  "中转站或自定义地址": "Custom endpoint or gateway",
  "月之暗面 Kimi": "Moonshot Kimi",
  "智谱 GLM": "Zhipu GLM",
  "阿里云百炼": "Alibaba Cloud Model Studio",
  "硅基流动": "SiliconFlow"
};

const PDF_STYLE_OPTIONS = [
  { id: "grid", name: "网格档案", description: "白纸、群青与瑞士红，像一张现代主义展册。" },
  { id: "darkroom", name: "暗房", description: "暖黑纸、纤维白与一盏琥珀安全灯，安静而克制。" },
  { id: "atelier", name: "手作工坊", description: "亚麻纸、深褐字与石板蓝，像一本安静的造物目录。" },
  { id: "riso", name: "孔版印刷", description: "蓝墨、荧光粉与错位套印，像一份小出版社的日报。" },
];

const RUN_STAGE_LABELS: Record<string, string> = {
  starting: "准备运行",
  fetching: "抓取来源",
  analyzing: "AI 分析",
  filtering: "筛选与去重",
  enriching: "补充背景",
  exporting: "生成日报",
  pdf: "生成 PDF",
  finished: "完成",
  failed: "运行失败",
};

const DELIVERY_CHANNEL_LABELS: Record<string, string> = {
  feishu: "飞书",
  wecom: "企业微信",
};

function formatRunTime(language: string, value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

type Provider = {
  id: string;
  name: string;
  endpoint: string;
  model: string;
  headers?: Record<string, string>;
};

const PROVIDERS: Provider[] = [
  { id: "", name: "中转站或自定义地址", endpoint: "", model: "" },
  {
    id: "opencode",
    name: "OpenCode Go",
    endpoint: "https://opencode.ai/inference/go/openai/v1",
    model: "deepseek-v4.1-flash",
    headers: { "x-opencode-session": "signalweb-local" },
  },
  { id: "openai", name: "OpenAI", endpoint: "https://api.openai.com/v1", model: "gpt-6.1-sol" },
  { id: "deepseek", name: "DeepSeek", endpoint: "https://api.deepseek.com/v1", model: "deepseek-flash" },
  { id: "moonshot", name: "月之暗面 Kimi", endpoint: "https://api.moonshot.ai/v1", model: "kimi-k3.1-pro" },
  { id: "zhipu", name: "智谱 GLM", endpoint: "https://open.bigmodel.cn/api/paas/v4", model: "glm-5.3" },
  { id: "dashscope", name: "阿里云百炼", endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen3.8-max" },
  { id: "siliconflow", name: "硅基流动", endpoint: "https://api.siliconflow.cn/v1", model: "deepseek-ai/DeepSeek-V4.1-Flash" },
];

function providerForEndpoint(value: string) {
  const clean = value.trim().replace(/\/+$/, "");
  return PROVIDERS.find((provider) => provider.endpoint && provider.endpoint === clean)?.id ?? "";
}

function parseHeaders(value: string, invalidMessage: string): Record<string, string> {
  const text = value.trim();
  if (!text) return {};
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(invalidMessage);
  }
  return Object.fromEntries(
    Object.entries(parsed as Record<string, unknown>).map(([name, headerValue]) => [name, String(headerValue)]),
  );
}

function rememberReportLanguage(value: ReportLanguage) {
  document.cookie = `${reportLanguageCookie}=${value}; Path=/; Max-Age=31536000; SameSite=Strict`;
}

export default function SetupPage() {
  const { t, language, changeLanguage } = useLocale();
  const router = useRouter();
  const [reportLanguage, setReportLanguage] = useState<ReportLanguage>(defaultReportLanguage);
  const [languageSaving, setLanguageSaving] = useState(false);
  const [languageMessage, setLanguageMessage] = useState("");
  const reportLanguageEdited = useRef(false);
  const settingLabel = (name: string) => language === "en" ? ENGLISH_SETTINGS_LABELS[name] ?? name : name;
  const topicName = (topic: (typeof NEWS_TOPICS)[number]) => profileLabel(topic.id, language, topic.label);

  async function saveReportLanguage() {
    setLanguageSaving(true);
    setLanguageMessage("");
    try {
      const response = await fetch("/api/setup/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report_language: reportLanguage }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || t("报告语言保存失败。", "Could not save the report language."));
      }
      reportLanguageEdited.current = false;
      rememberReportLanguage(reportLanguage);
      setLanguageMessage(t("报告语言已保存。", "Report language saved."));
      router.refresh();
    } catch (error) {
      setLanguageMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setLanguageSaving(false);
    }
  }
  const [endpoint, setEndpoint] = useState("");
  const [provider, setProvider] = useState("");
  const [headers, setHeaders] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [time, setTime] = useState("08:00");
  const [scheduleEnabled, setScheduleEnabled] = useState(true);
  const [runner, setRunner] = useState<RunnerStatus | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sources, setSources] = useState<SourceConfig | null>(null);
  const [sourceSaving, setSourceSaving] = useState(false);
  const [sourceMessage, setSourceMessage] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [polling, setPolling] = useState(false);
  const [notifyFeishu, setNotifyFeishu] = useState(false);
  const [notifyWecom, setNotifyWecom] = useState(false);
  const [notifyEnabled, setNotifyEnabled] = useState(false);
  const [feishuWebhook, setFeishuWebhook] = useState("");
  const [wecomWebhook, setWecomWebhook] = useState("");
  const [reportDir, setReportDir] = useState("");
  const [pdfStyle, setPdfStyle] = useState("grid");
  const [retentionDays, setRetentionDays] = useState("90");
  const [deliverySaving, setDeliverySaving] = useState(false);
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [deliveryError, setDeliveryError] = useState("");
  const [folderPicking, setFolderPicking] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [runProgress, setRunProgress] = useState<RunProgress | null>(null);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [runStarting, setRunStarting] = useState(false);
  const [startupEnabled, setStartupEnabled] = useState(false);
  const [startupAvailable, setStartupAvailable] = useState(false);
  const [startupBusy, setStartupBusy] = useState(false);
  const deliveryToggleBusy = useRef(false);
  const headersTouched = useRef(false);
  const pendingRunStartedAt = useRef<number | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/setup", { cache: "no-store" });
      const payload = (await response.json()) as StatusEnvelope;
      if (payload.status) {
        setRunner(payload.status);
        const statusRun = payload.status.last_run;
        const pending = pendingRunStartedAt.current;
        const recordedStart = statusRun?.started_at ? Date.parse(statusRun.started_at) : NaN;
        const currentRun = pending !== null && Number.isFinite(recordedStart)
          && recordedStart >= pending - 1_000;
        if (statusRun?.started_at && !statusRun.finished_at && !statusRun.error) {
          const statusStartedAt = Date.parse(statusRun.started_at);
          setRunStartedAt((current) =>
            current ?? (Number.isFinite(statusStartedAt) ? statusStartedAt : null),
          );
          setPolling(true);
        } else if (payload.status.run_active) {
          setPolling(true);
        } else if (currentRun && statusRun?.finished_at) {
          pendingRunStartedAt.current = null;
          setPolling(false);
          setRunStartedAt(null);
          setRunProgress({
            state: statusRun.ok ? "finished" : "failed",
            stage: statusRun.ok ? "finished" : "failed",
            percent: 100,
            error: statusRun.error,
          });
        } else if (pending !== null && Date.now() - pending < 15_000) {
          setPolling(true);
        } else if (!payload.status.run_active) {
          pendingRunStartedAt.current = null;
          setPolling(false);
          setRunStartedAt(null);
          setRunProgress((current) =>
            current?.state === "running"
              ? { ...current, state: "failed", stage: "failed", percent: 100, error: t("运行未能启动或已意外中断", "The run did not start or was interrupted.") }
              : current,
          );
        }
        if (payload.status.settings) {
          if (!reportLanguageEdited.current) {
            const saved = payload.status.settings.report_language;
            setReportLanguage(saved);
            rememberReportLanguage(saved);
          }
          setEndpoint(payload.status.settings.endpoint);
          setModel(payload.status.settings.model);
          setTime(payload.status.settings.time);
          if (!deliveryToggleBusy.current) {
            setScheduleEnabled(payload.status.settings.schedule_enabled);
            setNotifyEnabled(Boolean(payload.status.settings.notify_enabled));
          }
          if (!headersTouched.current) setHeaders("");
          setProvider(providerForEndpoint(payload.status.settings.endpoint));
          setNotifyFeishu(Boolean(payload.status.settings.notify_feishu));
          setNotifyWecom(Boolean(payload.status.settings.notify_wecom));
          setReportDir(payload.status.settings.report_dir || payload.status.default_report_dir || "");
          setPdfStyle(payload.status.settings.pdf_style || "grid");
          setRetentionDays(String(payload.status.settings.retention_days ?? 90));
        }
      } else if (payload.error) {
        setError(payload.error);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }, [t]);

  useEffect(() => {
    // Initial status hydration reads a local runner status endpoint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStatus();
    void (async () => {
      try {
        const response = await fetch("/api/sources", { cache: "no-store" });
        const payload = (await response.json()) as {
          ok?: boolean;
          sources?: SourceConfig;
          error?: string;
        };
        if (payload.ok && payload.sources) setSources(payload.sources);
        else if (payload.error) setSourceError(payload.error);
      } catch (caught) {
        setSourceError(caught instanceof Error ? caught.message : String(caught));
      }
    })();
  }, [loadStatus]);

  useEffect(() => {
    const bridge = (
      window as unknown as {
        signalweb?: {
          getStartup?: () => Promise<boolean>;
        };
      }
    ).signalweb;
    if (!bridge?.getStartup) return;
    bridge
      .getStartup()
      .then((enabled) => {
        setStartupAvailable(true);
        setStartupEnabled(Boolean(enabled));
      })
      .catch(() => setStartupAvailable(false));
  }, []);

  async function toggleStartup(enabled: boolean) {
    const bridge = (
      window as unknown as {
        signalweb?: {
          setStartup?: (value: boolean) => Promise<boolean>;
        };
      }
    ).signalweb;
    if (!bridge?.setStartup) {
      setDeliveryError(t("开机自启动只能在桌面应用里设置。", "Launch at login can be configured in the desktop app."));
      return;
    }
    setStartupBusy(true);
    setDeliveryError("");
    setStartupEnabled(enabled);
    try {
      const result = await bridge.setStartup(enabled);
      if (Boolean(result) !== enabled) throw new Error(t("开机自启动设置没有生效，请检查系统启动项。", "The login setting did not take effect. Check your system login items."));
      setDeliveryMessage(result ? t("已开启开机自启动。", "Launch at login enabled.") : t("已关闭开机自启动。", "Launch at login disabled."));
    } catch (caught) {
      setStartupEnabled(!enabled);
      setDeliveryError(caught instanceof Error ? caught.message : t("开机自启动设置失败", "Could not update launch at login."));
    } finally {
      setStartupBusy(false);
    }
  }

  async function toggleDeliveryOption(option: "schedule_enabled" | "notify_enabled", enabled: boolean) {
    deliveryToggleBusy.current = true;
    setDeliverySaving(true);
    setDeliveryError("");
    setDeliveryMessage("");
    if (option === "schedule_enabled") setScheduleEnabled(enabled);
    else setNotifyEnabled(enabled);
    try {
      const response = await fetch("/api/setup/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [option]: enabled }),
      });
      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok || payload.ok !== true) {
        throw new Error(String(payload.error || t("设置更新失败", "Could not update settings.")));
      }
      setDeliveryMessage(
        option === "schedule_enabled"
          ? enabled ? t("已开启每日自动运行。", "Daily runs enabled.") : t("已取消每日自动运行。", "Daily runs disabled.")
          : enabled ? t("已开启每日推送。", "Daily notifications enabled.") : t("已取消每日推送。", "Daily notifications disabled."),
      );
    } catch (caught) {
      if (option === "schedule_enabled") setScheduleEnabled(!enabled);
      else setNotifyEnabled(!enabled);
      setDeliveryError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      deliveryToggleBusy.current = false;
      setDeliverySaving(false);
    }
  }

  useEffect(() => {
    if (!polling) return;
    const timer = window.setInterval(() => {
      void loadStatus();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [polling, loadStatus]);

  useEffect(() => {
    if (!polling) return;
    let cancelled = false;
    const readProgress = async () => {
      try {
        const response = await fetch("/api/crawl/events", { cache: "no-store" });
        const payload = (await response.json()) as RunProgress;
        if (cancelled) return;
        const eventStarted = payload.started_at ? Date.parse(payload.started_at) : 0;
        const current = !runStartedAt || eventStarted >= runStartedAt - 1_000;
        if (!current) return;
        setRunProgress(payload);
        if (payload.state === "finished" || payload.state === "failed") {
          pendingRunStartedAt.current = null;
          setPolling(false);
          setRunStartedAt(null);
          if (payload.state === "failed") setError(payload.error || t("后台运行失败", "The background run failed."));
          await loadStatus();
        }
      } catch {
        // The event file is replaced at run start; the next tick retries.
      }
    };
    void readProgress();
    const timer = window.setInterval(() => void readProgress(), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [polling, runStartedAt, loadStatus, t]);

  async function save() {
    const requestedAt = Date.now();
    setSaving(true);
    setError("");
    setMessage("");
    let headerMap: Record<string, string> | undefined;
    try {
      headerMap = headers.trim() ? parseHeaders(headers, t("额外请求头必须是 JSON 对象", "Additional headers must be a JSON object.")) : undefined;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("额外请求头格式不对", "Invalid additional headers."));
      setSaving(false);
      return;
    }
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint,
          model,
          api_key: apiKey,
          time,
          report_language: reportLanguage,
          schedule_enabled: scheduleEnabled,
          ...(headerMap === undefined ? {} : { headers: headerMap }),
        }),
      });
      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok || payload.ok !== true) {
        throw new Error(String(payload.error || t("配置失败", "Could not save configuration.")));
      }
      setApiKey("");
      reportLanguageEdited.current = false;
      rememberReportLanguage(reportLanguage);
      router.refresh();
      setHeaders("");
      headersTouched.current = false;
      if (payload.run_started === false) {
        pendingRunStartedAt.current = null;
        setError(t("配置已保存，但首次抓取未能启动：", "Settings saved, but the first run could not start: ") + String(payload.run_error || t("未知原因", "Unknown error")));
      } else {
        setMessage(t("配置已保存，每日任务已注册，首次抓取正在后台开始。", "Settings saved. The first run is starting in the background."));
        pendingRunStartedAt.current = requestedAt;
        setRunStartedAt(pendingRunStartedAt.current);
        setRunProgress({ state: "running", stage: "starting", percent: 2 });
        setPolling(true);
      }
      await loadStatus();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  async function runNow() {
    if (runStarting || polling) return;
    const requestedAt = Date.now();
    setError("");
    setMessage("");
    setRunStarting(true);
    try {
      const response = await fetch("/api/setup/run", { method: "POST" });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error || t("启动失败", "Could not start."));
      setMessage(t("已启动一次后台抓取，状态会自动刷新。", "The run has started. Status updates automatically."));
      pendingRunStartedAt.current = requestedAt;
      setRunStartedAt(pendingRunStartedAt.current);
      setRunProgress({ state: "running", stage: "starting", percent: 2 });
      setPolling(true);
    } catch (caught) {
      pendingRunStartedAt.current = null;
      setError(caught instanceof Error ? caught.message : t("启动失败", "Could not start."));
      setPolling(false);
      setRunProgress({ state: "failed", stage: "failed", percent: 100 });
    } finally {
      setRunStarting(false);
    }
  }

  async function testConnection() {
    if (!endpoint.trim()) {
      setError(t("先填 API Base URL，或者在上面的服务商里选一个。", "Enter an API base URL or select a provider above."));
      setMessage("");
      return;
    }
    if (!model.trim()) {
      setError(t("模型名不能为空。", "Enter a model name."));
      setMessage("");
      return;
    }
    if (!apiKey.trim() && !runner?.has_api_key) {
      setError(t("先填 API Key 再测试。", "Enter an API key before testing."));
      setMessage("");
      return;
    }
    let headerMap: Record<string, string> | undefined;
    try {
      headerMap = headers.trim() ? parseHeaders(headers, t("额外请求头必须是 JSON 对象", "Additional headers must be a JSON object.")) : undefined;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("额外请求头格式不对", "Invalid additional headers."));
      setMessage("");
      return;
    }
    setTesting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/setup/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint,
          model,
          api_key: apiKey,
          ...(headerMap === undefined ? {} : { headers: headerMap }),
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        endpoint?: string;
        model?: string;
      };
      if (!response.ok || payload.ok !== true) {
        throw new Error(payload.error || t("连接测试失败", "The connection test failed."));
      }
      setMessage(t("连接正常，", "Connection successful. ") + (payload.model || model) + t("可以调用。", " is available."));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setTesting(false);
    }
  }

  async function saveSources(scope: "all" | "sections" = "all") {
    if (!sources) return;
    setSourceSaving(true);
    setSourceError("");
    setSourceMessage("");
    try {
      const response = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sources),
      });
      const payload = (await response.json()) as { ok?: boolean; sources?: SourceConfig; error?: string };
      if (!response.ok || payload.ok !== true) {
        throw new Error(payload.error || t("保存来源失败", "Could not save sources."));
      }
      if (payload.sources) setSources(payload.sources);
      setSourceMessage(
        scope === "sections"
          ? t("板块设置已保存，下次运行生效。", "Topic settings will apply on the next run.")
          : t("来源设置已保存，下次运行按新设置抓取。", "The new source settings will apply on the next run."),
      );
    } catch (caught) {
      setSourceError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSourceSaving(false);
    }
  }

  async function chooseFolder() {
    const bridge = (
      window as unknown as {
        signalweb?: { selectFolder: () => Promise<string | null> };
      }
    ).signalweb;
    if (!bridge?.selectFolder) {
      setDeliveryError(t("当前是浏览器预览，请直接在输入框填写绝对路径。", "In the browser, enter an absolute path in the text field."));
      return;
    }
    setFolderPicking(true);
    setDeliveryError("");
    try {
      const picked = await bridge.selectFolder();
      if (picked) setReportDir(picked);
    } catch (caught) {
      setDeliveryError(caught instanceof Error ? caught.message : t("无法打开文件夹选择器", "Could not open the folder picker."));
    } finally {
      setFolderPicking(false);
    }
  }

  async function saveDelivery() {
    if (notifyEnabled && notifyFeishu && !feishuWebhook.trim() && !runner?.has_feishu_webhook) {
      setDeliveryError(t("启用飞书投递前，需要填写飞书机器人 Webhook。", "Enter a Feishu webhook before enabling delivery."));
      return;
    }
    if (notifyEnabled && notifyWecom && !wecomWebhook.trim() && !runner?.has_wecom_webhook) {
      setDeliveryError(t("启用企业微信投递前，需要填写企业微信机器人 Webhook。", "Enter a WeCom webhook before enabling delivery."));
      return;
    }
    const retention = Number(retentionDays);
    if (!Number.isInteger(retention) || retention < 0 || retention > 3650) {
      setDeliveryError(t("数据保留天数必须是 0 到 3650 之间的整数。", "Retention must be a whole number between 0 and 3650 days."));
      return;
    }
    setDeliverySaving(true);
    setDeliveryError("");
    setDeliveryMessage("");
    try {
      const response = await fetch("/api/setup/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          time,
          schedule_enabled: scheduleEnabled,
          notify_enabled: notifyEnabled,
          notify_feishu: notifyFeishu,
          notify_wecom: notifyWecom,
          feishu_webhook: feishuWebhook.trim(),
          wecom_webhook: wecomWebhook.trim(),
          report_dir: reportDir.trim(),
          pdf_style: pdfStyle,
          retention_days: retention,
        }),
      });
      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok || payload.ok !== true) {
        throw new Error(String(payload.error || t("投递设置保存失败", "Could not save delivery settings.")));
      }
      setFeishuWebhook("");
      setWecomWebhook("");
      setDeliveryMessage(t("投递设置已保存，定时任务已按新时间更新。", "Delivery settings and the schedule have been updated."));
      await loadStatus();
    } catch (caught) {
      setDeliveryError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setDeliverySaving(false);
    }
  }

  async function publishToday() {
    setPublishing(true);
    setDeliveryError("");
    setDeliveryMessage("");
    try {
      const response = await fetch("/api/setup/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report_dir: reportDir.trim(), pdf_style: pdfStyle }),
      });
      const payload = (await response.json()) as Record<string, unknown>;
      if (!response.ok || payload.ok !== true) {
        throw new Error(String(payload.error || t("PDF 导出失败", "Could not export the PDF.")));
      }
      setDeliveryMessage(t("今日 PDF 已导出：", "PDF exported: ") + String(payload.pdf_path || ""));
      await loadStatus();
    } catch (caught) {
      setDeliveryError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setPublishing(false);
    }
  }

  function updateHn(patch: Partial<SourceConfig["hackernews"]>) {
    setSources((prev) => (prev ? { ...prev, hackernews: { ...prev.hackernews, ...patch } } : prev));
  }

  function updateGn(patch: Partial<SourceConfig["google_news"]>) {
    setSources((prev) => (prev ? { ...prev, google_news: { ...prev.google_news, ...patch } } : prev));
  }

  function updateSectionKeyword(profile: string, value: string) {
    setSources((prev) =>
      prev
        ? {
            ...prev,
            google_news:
              profile === "ai-news"
                ? { ...prev.google_news, query: value }
                : prev.google_news,
            section_keywords: { ...prev.section_keywords, [profile]: value },
          }
        : prev,
    );
  }

  function updateSectionThreshold(profile: string, value: string) {
    setSources((prev) =>
      prev
        ? {
            ...prev,
            section_thresholds: {
              ...prev.section_thresholds,
              [profile]: value === "" ? null : Number(value),
            },
          }
        : prev,
    );
  }

  function updateSectionEnabled(profile: string, enabled: boolean) {
    setSources((prev) => prev
      ? { ...prev, section_enabled: { ...prev.section_enabled, [profile]: enabled } }
      : prev);
  }

  function updateFeed(index: number, patch: Partial<SourceConfig["rss"][number]>) {
    setSources((prev) =>
      prev
        ? { ...prev, rss: prev.rss.map((feed, i) => (i === index ? { ...feed, ...patch } : feed)) }
        : prev,
    );
  }

  function removeFeed(index: number) {
    setSources((prev) => (prev ? { ...prev, rss: prev.rss.filter((_, i) => i !== index) } : prev));
  }

  function addFeed() {
    setSources((prev) =>
      prev ? { ...prev, rss: [...prev.rss, { name: "", url: "https://", enabled: true, profile: "ai-news" }] } : prev,
    );
  }

  const configured = Boolean(runner?.settings);
  const lastRun = runner?.last_run;
  const pdfStyleOptions = runner?.pdf_styles?.length ? runner.pdf_styles : PDF_STYLE_OPTIONS;
  const selectedPdfStyle = pdfStyleOptions.find((style) => style.id === pdfStyle) || pdfStyleOptions[0];
  const progressPercent = Math.min(100, Math.max(0, runProgress?.percent ?? 2));
  const progressStage = settingLabel(RUN_STAGE_LABELS[runProgress?.stage ?? "starting"] || "正在运行");
  const lastRunRunning = Boolean(lastRun && !lastRun.finished_at && !lastRun.error);

  return (
    <div className="app-shell app-shell--warm">
      <AppHeader active="设置" themeSwitch />
      <main className="page">
        <header className="page-head">
          <div className="page-head__copy">
            <h1>{t("让织讯自己工作", "Set up SignalWeb")}</h1>
            <p>{t("填写一次 API 信息，织讯会把密钥存进系统凭据库，注册每日任务，并立即抓取第一批内容。", "Configure your model once. SignalWeb stores the key in the system credential store and starts your first run.")}</p>
          </div>
          <Link href="/" className="text-link">{t("返回看板", "Back to the brief")}</Link>
        </header>

        {polling || runProgress?.state === "running" ? (
          <section className="run-progress" aria-live="polite" aria-label={t("抓取进度", "Run progress")}>
            <div className="run-progress__head">
              <span>{progressStage}</span>
              <strong>{Math.round(progressPercent)}%</strong>
            </div>
            <div className="run-progress__track">
              <div
                className="run-progress__bar"
                style={{ transform: `scaleX(${progressPercent / 100})` }}
              />
            </div>
            <p>{t("后台抓取和 AI 分析正在运行，完成后会自动刷新。", "Collection and analysis are running in the background. The page refreshes when the run completes.")}</p>
          </section>
        ) : null}

        <div className="setup-grid">
          <section className="setup-sheet surface-marble">
            <div className="form-field">
              <label htmlFor="ui-language">{t("界面语言", "Interface language")}</label>
              <select id="ui-language" className="field" value={language} onChange={(event) => {
                changeLanguage(uiLanguageOf(event.target.value));
                router.refresh();
              }}>
                <option value="zh">简体中文</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="report-language">{t("报告语言", "Report language")}</label>
              <select id="report-language" className="field" value={reportLanguage} onChange={(event) => {
                reportLanguageEdited.current = true;
                setReportLanguage(reportLanguageOf(event.target.value));
              }}>
                <option value="zh">简体中文</option>
                <option value="en">English</option>
                <option value="bilingual">{t("双语（中文和英文）", "Bilingual (Chinese and English)")}</option>
              </select>
              <span className="field-hint">{t("控制日报、PDF 和消息推送。保存后生效。", "Applies to the brief, PDFs, and notifications after you save.")}</span>
              {configured ? (
                <div className="actions">
                  <button className="key" type="button" onClick={saveReportLanguage} disabled={languageSaving}>
                    {languageSaving ? t("保存中…", "Saving…") : t("保存报告语言", "Save report language")}
                  </button>
                  <span role="status">{languageMessage}</span>
                </div>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="provider">{t("服务商", "Provider")}</label>
              <select
                id="provider"
                value={provider}
                onChange={(event) => {
                  const next = event.target.value;
                  setProvider(next);
                  const preset = PROVIDERS.find((item) => item.id === next);
                  if (preset?.endpoint) {
                    setEndpoint(preset.endpoint);
                    setModel(preset.model);
                    headersTouched.current = true;
                    setHeaders(JSON.stringify(preset.headers ?? {}, null, 2));
                  }
                }}
                className="field"
              >
                {PROVIDERS.map((item) => (
                  <option key={item.id || "custom"} value={item.id}>{settingLabel(item.name)}</option>
                ))}
              </select>
              <span className="field-hint">
                {t("选一个服务商会自动填入地址和对应的默认模型。用中转站时选第一项，把中转站给的 Base URL 填到下面，通常以 /v1 结尾。", "Select a provider to fill in its endpoint and default model. For a gateway, select the custom option and enter its base URL, usually ending in /v1.")}
              </span>
            </div>
            <div className="form-field">
              <label htmlFor="endpoint">API Base URL</label>
              <input
                id="endpoint"
                value={endpoint}
                onChange={(event) => setEndpoint(event.target.value)}
                placeholder="https://api.openai.com/v1"
                autoComplete="url"
                className="field"
              />
              <span className="field-hint">{t("需要以 https:// 开头；只支持兼容 /chat/completions 的接口。", "Use an HTTPS endpoint compatible with /chat/completions.")}</span>
            </div>
            <div className="form-field">
              <label htmlFor="model">{t("模型名", "Model name")}</label>
              <input
                id="model"
                value={model}
                onChange={(event) => setModel(event.target.value)}
                placeholder="gpt-6.1-sol"
                autoComplete="off"
                className="field"
              />
            </div>
            <div className="form-field">
              <label htmlFor="api-key">API Key</label>
              <input
                id="api-key"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                type="password"
                autoComplete="off"
                placeholder={runner?.has_api_key ? t("已保存，留空则不修改", "Saved. Leave blank to keep it.") : t("输入 API Key", "Enter an API key")}
                className="field"
              />
              <span className="field-hint">
                {t("Key 只写入 Windows Credential Manager 或 macOS Keychain，不进入浏览器存储和 JSON 配置文件。", "Your key is stored in Windows Credential Manager or macOS Keychain.")}
              </span>
            </div>
            <div className="form-field">
              <label htmlFor="extra-headers">{t("额外请求头", "Additional request headers")}</label>
              <textarea
                id="extra-headers"
                value={headers}
                onChange={(event) => {
                  headersTouched.current = true;
                  setHeaders(event.target.value);
                }}
                rows={3}
                spellCheck={false}
                className="field field--area"
                placeholder='{"x-opencode-session": "signalweb-local"}'
              />
              <span className="field-hint">
                {runner?.has_extra_headers && !headers
                  ? t("已保存到系统凭据库；留空保持，输入 {} 可清除。", "Saved in the system credential store. Leave blank to keep the headers or enter {} to clear them.")
                  : t("可选。值会保存在系统凭据库；输入 {} 可清除。", "Optional. Headers are saved in the system credential store. Enter {} to clear them.")}
              </span>
            </div>
            <div className="actions">
              <button onClick={save} disabled={saving} className="key key--primary" type="button">
                {saving ? t("保存中…", "Saving…") : t("保存并开始运行", "Save and run")}
              </button>
              <button onClick={testConnection} disabled={testing} className="key" type="button">
                {testing ? t("测试中…", "Testing…") : t("测试连接", "Test connection")}
              </button>
              {configured ? (
                <button
                  onClick={runNow}
                  disabled={runStarting || polling || runner?.run_active || runProgress?.state === "running"}
                  className="key"
                  type="button"
                >
                  {t("立即运行一次", "Run now")}
                </button>
              ) : null}
            </div>
            <p className={error ? "message message--error" : "message message--ok"} aria-live="polite">
              {error || message}
            </p>
          </section>

          <aside className="setup-side">
            <section className="setup-status">
              <h2>{t("配置状态", "Setup status")}</h2>
              <p>{configured ? t("已完成初始化", "Setup complete") : t("等待初始化", "Awaiting setup")}</p>
              <p>{runner?.has_api_key ? t("系统凭据库中有 API Key", "API key saved in the system credential store") : t("尚未保存 API Key", "No API key saved")}</p>
              <p>{runner?.has_extra_headers ? t("系统凭据库中有额外请求头", "Additional headers saved in the system credential store") : t("未配置额外请求头", "No additional headers configured")}</p>
            </section>
            <section className="setup-status">
              <h2>{t("投递与归档", "Delivery and archive")}</h2>
              <p>PDF：{selectedPdfStyle ? settingLabel(selectedPdfStyle.name) : t("网格档案", "Grid Archive")}</p>
              <p>{t("每日运行：", "Daily runs: ")}{runner?.settings?.schedule_enabled ? t("开", "On") : t("关", "Off")}</p>
              <p>{t("每日推送：", "Daily notifications: ")}{notifyEnabled ? t("开", "On") : t("关", "Off")}</p>
              <p>{t("开机自启动：", "Launch at login: ")}{startupAvailable ? (startupEnabled ? t("开", "On") : t("关", "Off")) : t("仅桌面版", "Desktop only")}</p>
              <p>{t("飞书：", "Feishu: ")}{runner?.has_feishu_webhook ? t("Webhook 已保存", "Webhook saved") : t("未配置", "Not configured")}</p>
              <p>{t("企业微信：", "WeCom: ")}{runner?.has_wecom_webhook ? t("Webhook 已保存", "Webhook saved") : t("未配置", "Not configured")}</p>
              {runner?.settings?.report_dir ? (
                <p className="setup-path">{runner.settings.report_dir}</p>
              ) : null}
            </section>
            <section className="setup-status">
              <h2>{t("最近一次运行", "Last run")}</h2>
              {lastRun ? (
                <>
                  <p className={lastRunRunning || lastRun.ok ? "message--ok" : "message--error"}>
                    {lastRunRunning ? t("正在运行", "Running") : lastRun.ok ? t("运行成功", "Run completed") : t("运行失败", "Run failed")}
                  </p>
                  {lastRunRunning && lastRun.started_at ? (
                    <p>{t("开始于", "Started at")}{" "}{formatRunTime(language, lastRun.started_at)}</p>
                  ) : null}
                  {lastRun.finished_at ? <p>{formatRunTime(language, lastRun.finished_at)}</p> : null}
                  {!lastRunRunning && lastRun.story_count !== undefined ? <p>{lastRun.story_count}{" "}{t("个故事", "stories")}</p> : null}
                  {!lastRunRunning && lastRun.pdf_path ? <p className="setup-path">{lastRun.pdf_path}</p> : null}
                  {!lastRunRunning && lastRun.notifications
                    ? Object.entries(lastRun.notifications).map(([channel, result]) => (
                        <p
                          className={result.ok ? "message--ok" : "message--error"}
                          key={channel}
                        >
                          {settingLabel(DELIVERY_CHANNEL_LABELS[channel] || channel)}:{" "}
                          {result.ok ? t("已发送", "Sent") : result.error || t("发送失败", "Delivery failed")}
                        </p>
                      ))
                    : null}
                  {!lastRunRunning && lastRun.error ? (
                    <p className="message--error">{lastRun.error}</p>
                  ) : null}
                </>
              ) : (
                <p>{t("还没有运行记录。", "No runs yet.")}</p>
              )}
            </section>
            <section className="setup-status">
              <h2>{t("工作方式", "How it works")}</h2>
              <p>{t("保存 Key，注册系统每日任务，后台运行 Horizon，生成 latest.json，再由看板读取。", "SignalWeb runs Horizon in the background and reads the resulting latest.json to display your brief.")}</p>
            </section>
          </aside>
        </div>

        <section className="setup-sheet setup-delivery surface-marble" aria-labelledby="delivery-heading">
          <div className="setup-sources__head">
            <h2 id="delivery-heading">{t("日报投递", "Report delivery")}</h2>
            <span>{t("时间会立即更新任务，通知与 PDF 从下一次运行生效", "Schedule changes apply immediately. Notification and PDF settings apply on the next run.")}</span>
          </div>

          <div className="delivery-schedule">
            <div className="form-field">
              <label htmlFor="daily-time">{t("每日运行时间", "Daily run time")}</label>
              <input
                id="daily-time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                type="time"
                className="field"
              />
            </div>
            <label className="checkbox-row" htmlFor="schedule-enabled">
              <input
                id="schedule-enabled"
                checked={scheduleEnabled}
                disabled={deliverySaving}
                onChange={(event) => void toggleDeliveryOption("schedule_enabled", event.target.checked)}
                type="checkbox"
                role="switch"
                className="toggle-switch"
              />
              {t("每日自动运行", "Run automatically each day")}
            </label>
            <label className="checkbox-row" htmlFor="startup-enabled">
              <input
                id="startup-enabled"
                checked={startupEnabled}
                disabled={!startupAvailable || startupBusy}
                onChange={(event) => void toggleStartup(event.target.checked)}
                type="checkbox"
                role="switch"
                className="toggle-switch"
              />
              {t("开机自启动", "Launch at login")}
            </label>
            <label className="checkbox-row" htmlFor="notify-enabled">
              <input
                id="notify-enabled"
                checked={notifyEnabled}
                disabled={deliverySaving}
                onChange={(event) => void toggleDeliveryOption("notify_enabled", event.target.checked)}
                type="checkbox"
                role="switch"
                className="toggle-switch"
              />
              {t("每日推送", "Daily notifications")}
            </label>
          </div>

          <div className="delivery-grid">
            <div className="delivery-pane">
              <div className="delivery-pane__head">
                <h3>{t("消息通知", "Notifications")}</h3>
                <span>{t("可同时启用飞书和企业微信", "Feishu and WeCom can both be enabled.")}</span>
              </div>

              <div className="delivery-channel">
                <label className="checkbox-row" htmlFor="notify-feishu">
                  <input
                    id="notify-feishu"
                    type="checkbox"
                    role="switch"
                    className="toggle-switch"
                    checked={notifyFeishu}
                    onChange={(event) => setNotifyFeishu(event.target.checked)}
                  />
                  {t("飞书机器人", "Feishu bot")}
                </label>
                <input
                  id="feishu-webhook"
                  className="field"
                  type="url"
                  value={feishuWebhook}
                  onChange={(event) => setFeishuWebhook(event.target.value)}
                  placeholder={
                    runner?.has_feishu_webhook
                      ? t("已保存，留空不修改", "Saved. Leave blank to keep it.")
                      : "https://open.feishu.cn/open-apis/bot/v2/hook/..."
                  }
                  autoComplete="off"
                />
                <span className="field-hint">
                  {t("接受飞书自定义机器人 Webhook；立即运行和每日运行都会在 PDF 生成后发送摘要。 地址保存在系统凭据库，不写入 JSON。", "Enter a Feishu custom bot webhook. Both manual and scheduled runs send a summary after creating the PDF. The webhook is stored in the system credential store.")}
                </span>
              </div>

              <div className="delivery-channel">
                <label className="checkbox-row" htmlFor="notify-wecom">
                  <input
                    id="notify-wecom"
                    type="checkbox"
                    role="switch"
                    className="toggle-switch"
                    checked={notifyWecom}
                    onChange={(event) => setNotifyWecom(event.target.checked)}
                  />
                  {t("企业微信机器人", "WeCom bot")}
                </label>
                <input
                  id="wecom-webhook"
                  className="field"
                  type="url"
                  value={wecomWebhook}
                  onChange={(event) => setWecomWebhook(event.target.value)}
                  placeholder={
                    runner?.has_wecom_webhook
                      ? t("已保存，留空不修改", "Saved. Leave blank to keep it.")
                      : "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
                  }
                  autoComplete="off"
                />
                <span className="field-hint">
                  {t("企业微信机器人会收到同一条信号摘要；两个渠道可以同时开启。", "WeCom receives the same digest. Both delivery channels can be enabled.")}
                </span>
              </div>
            </div>

            <div className="delivery-pane">
              <div className="delivery-pane__head">
                <h3>{t("PDF 归档", "PDF archive")}</h3>
                <span>{t("每天生成一份可打印日报", "One printable brief per day")}</span>
              </div>

              <div className="form-field">
                <label htmlFor="report-dir">{t("保存位置", "Save location")}</label>
                <div className="path-row">
                  <input
                    id="report-dir"
                    className="field"
                    value={reportDir}
                    onChange={(event) => setReportDir(event.target.value)}
                    placeholder={runner?.default_report_dir || t("选择或输入绝对路径", "Choose a folder or enter an absolute path")}
                  />
                  <button
                    type="button"
                    className="key key--small"
                    onClick={chooseFolder}
                    disabled={folderPicking}
                  >
                    {folderPicking ? t("选择中…", "Choosing…") : t("选择文件夹", "Choose folder")}
                  </button>
                </div>
                <span className="field-hint">
                  {t("默认放在文档目录下的 SignalWeb Reports；文件名为 signalweb-日期-风格.pdf。", "PDFs are saved in Documents/SignalWeb Reports by default, using the filename signalweb-date-style.pdf.")}
                </span>
              </div>

              <div className="form-field">
                <label htmlFor="retention-days">{t("数据保留天数", "Retention in days")}</label>
                <input
                  id="retention-days"
                  className="field"
                  type="number"
                  min={0}
                  max={3650}
                  step={1}
                  value={retentionDays}
                  onChange={(event) => setRetentionDays(event.target.value)}
                />
                <span className="field-hint">
                  {t("每天成功生成日报后，删除早于该天数的日期 JSON、摘要和 PDF；0 表示永久保留。摘要同时用于历史检索。", "After a successful run, dated JSON files, summaries, and PDFs older than this limit are removed. Enter 0 to keep them indefinitely.")}
                </span>
              </div>

              <fieldset className="pdf-style-fieldset">
                <legend>{t("PDF 风格", "PDF style")}</legend>
                <div className="pdf-style-grid">
                  {pdfStyleOptions.map((style) => (
                    <label
                      key={style.id}
                      className={`pdf-style-option${pdfStyle === style.id ? " is-selected" : ""}`}
                    >
                      <input
                        className="pdf-style-radio"
                        type="radio"
                        name="pdf-style"
                        value={style.id}
                        checked={pdfStyle === style.id}
                        onChange={() => setPdfStyle(style.id)}
                      />
                      <span
                        className={`pdf-style-preview pdf-style-preview--${style.id}`}
                        aria-hidden="true"
                      >
                        <span className="pdf-style-preview__mark">PDF</span>
                        <span className="pdf-style-preview__rule" />
                        <span className="pdf-style-preview__sample">{t("AI 信号日报", "Daily AI brief")}</span>
                      </span>
                      <span className="pdf-style-name">{settingLabel(style.name)}</span>
                      <span className="pdf-style-desc">{settingLabel(style.description)}</span>
                    </label>
                  ))}
                </div>
                <span className="field-hint">
                  {t("当前选择：", "Selected style: ")}{selectedPdfStyle ? settingLabel(selectedPdfStyle.name) : t("网格档案", "Grid Archive")}{t("。风格只影响 PDF，不改变看板。", ". This applies to PDFs only.")}
                </span>
              </fieldset>
            </div>
          </div>

          <div className="actions">
            <button
              type="button"
              className="key key--primary"
              onClick={saveDelivery}
              disabled={deliverySaving}
            >
              {deliverySaving ? t("保存中…", "Saving…") : t("保存投递设置", "Save delivery settings")}
            </button>
            <button
              type="button"
              className="key"
              onClick={publishToday}
              disabled={publishing}
            >
              {publishing ? t("导出中…", "Exporting…") : t("立即导出今日 PDF", "Export today’s PDF")}
            </button>
          </div>
          <p
            className={deliveryError ? "message message--error" : "message message--ok"}
            aria-live="polite"
          >
            {deliveryError || deliveryMessage}
          </p>
        </section>

        <section className="setup-sheet setup-sources surface-marble" aria-labelledby="sources-heading">
          <div className="setup-sources__head">
            <h2 id="sources-heading">{t("抓取来源", "News sources")}</h2>
            <span>{t("改动从下一次运行开始生效", "Changes apply on the next run.")}</span>
          </div>

          {sources ? (
            <>
              <div className="source-block source-block--keywords">
                <div className="source-block__head">
                  <h3>{t("板块设置", "Topic settings")}</h3>
                  <span>{t("采集开关、关键词与评分", "Collection switches, keywords, and scores")}</span>
                </div>
                <p className="source-note">
                  {t("美股、A股和世界大事以 Google News RSS 搜索为主，官方 RSS 在下方「RSS 订阅」补充。搜索关键词在这里管理，Google News 源不会重复出现在 RSS 列表。", "Manage Google News search terms for U.S. markets, China A-shares, and world news here. Additional RSS feeds appear under RSS subscriptions.")}
                </p>
                <div className="section-keyword-grid">
                  {NEWS_TOPICS.map((topic) => {
                    const keyword = sources.section_keywords?.[topic.id] || "";
                    const feed = sources.rss.find(
                      (entry) =>
                        entry.profile === topic.id &&
                        isGoogleNewsSearchFeed(entry.url),
                    );
                    const sectionOn = sources.section_enabled[topic.id];
                    const sourceName =
                      topic.id === "ai-news"
                        ? t("Google News 通用检索", "General Google News search")
                        : feed?.name || topic.feedName + t("（未创建）", " (not created)");
                    const sourceEnabled =
                      topic.id === "ai-news"
                        ? sources.google_news.enabled
                        : Boolean(feed?.enabled);
                    return (
                      <div className="form-field" key={topic.id}>
                        <div className="section-keyword-title">
                          <label htmlFor={`keyword-${topic.id}`}>
                            {topicName(topic)}
                            {!keyword.trim() && sources.section_enabled[topic.id]
                              ? <span className="keyword-empty-label">{" "}{t("· 未设置", "· Not set")}</span>
                              : null}
                          </label>
                          <input
                            className="toggle-switch"
                            type="checkbox"
                            role="switch"
                            aria-label={t(`采集${topicName(topic)}`, `Collect ${topicName(topic)}`)}
                            checked={sources.section_enabled[topic.id]}
                            onChange={(event) => updateSectionEnabled(topic.id, event.target.checked)}
                            disabled={sourceSaving}
                          />
                        </div>
                        <textarea
                          id={`keyword-${topic.id}`}
                          className={keyword.trim() ? "field" : "field field--empty-keyword"}
                          value={keyword}
                          rows={1}
                          placeholder={t(`点击输入${topicName(topic)}关键词`, `Enter keywords for ${topicName(topic)}`)}
                          aria-label={t(`${topicName(topic)}关键词`, `${topicName(topic)} keywords`)}
                          onChange={(event) => updateSectionKeyword(topic.id, event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              void saveSources("sections");
                            }
                          }}
                        />
                        <div className="section-source">
                          <span>{t("搜索源", "Search source")}</span>
                          <strong>{sourceName}</strong>
                          <span className={sectionOn && sourceEnabled ? "" : "section-source--off"}>
                            {!sectionOn ? t("板块已关闭", "Topic disabled") : sourceEnabled ? t("已启用", "Enabled") : t("源未启用", "Source disabled")}
                          </span>
                          {feed ? (
                            <a href={feed.url} target="_blank" rel="noreferrer" title={feed.url}>
                              {t("查看搜索源", "View search source")}
                            </a>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <span className="field-hint">
                  {t("用 OR 连接同义词，也可使用引号、site: 或 when:；进入编辑框会自动放大，按 Enter 保存。 留空则不为此板块发起 Google News 搜索。", "Use OR between synonyms, or use quotation marks, site:, or when:. Press Enter to save. Leave the field blank to skip Google News searches for this topic.")}
                </span>
                <div className="section-threshold-block">
                  <div className="source-block__head">
                    <h4>{t("入选评分阈值", "Minimum score for the brief")}</h4>
                    <span>{t("满分 10 分", "Out of 10")}</span>
                  </div>
                  <div className="section-threshold-grid">
                    {NEWS_TOPICS.map((topic) => (
                      <div className="form-field" key={topic.id}>
                        <label htmlFor={`threshold-${topic.id}`}>{topicName(topic)}</label>
                        <input
                          id={`threshold-${topic.id}`}
                          className="field"
                          type="number"
                          min={0}
                          max={10}
                          step={0.5}
                          value={sources.section_thresholds?.[topic.id] ?? ""}
                          placeholder={t("不限制", "No minimum")}
                          onChange={(event) => updateSectionThreshold(topic.id, event.target.value)}
                        />
                      </div>
                    ))}
                  </div>
                  <span className="field-hint">
                    {t("AI 评分低于阈值的新闻不会进入日报；留空表示不限制。阈值从下一次运行开始生效。", "Stories below this score are excluded from the next brief. Leave blank to include stories at any score.")}
                  </span>
                </div>
                <div className="keyword-save-row">
                  <button
                    type="button"
                    className="key key--primary"
                    onClick={() => void saveSources("sections")}
                    disabled={sourceSaving}
                  >
                    {sourceSaving ? t("保存中…", "Saving…") : t("保存板块设置", "Save topic settings")}
                  </button>
                  <span>{t("关闭的板块下次运行不采集，飞书日报也不显示。", "Disabled topics are skipped on the next run and omitted from the Feishu brief.")}</span>
                </div>
                <p
                  className={sourceError ? "message message--error" : "message message--ok"}
                  aria-live="polite"
                >
                  {sourceError || sourceMessage}
                </p>
              </div>

              <div className="source-block">
                <label className="checkbox-row" htmlFor="hn-enabled">
                  <input
                    id="hn-enabled"
                    type="checkbox"
                    role="switch"
                    className="toggle-switch"
                    checked={sources.hackernews.enabled}
                    onChange={(event) => updateHn({ enabled: event.target.checked })}
                  />
                  Hacker News
                </label>
                <div className="source-block__fields">
                  <div className="form-field">
                    <label htmlFor="hn-score">{t("最低热度", "Minimum score")}</label>
                    <input
                      id="hn-score"
                      type="number"
                      min={0}
                      className="field"
                      value={sources.hackernews.min_score}
                      onChange={(event) => updateHn({ min_score: Number(event.target.value) })}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="hn-count">{t("取前几条", "Top stories to fetch")}</label>
                    <input
                      id="hn-count"
                      type="number"
                      min={1}
                      max={500}
                      className="field"
                      value={sources.hackernews.fetch_top_stories}
                      onChange={(event) => updateHn({ fetch_top_stories: Number(event.target.value) })}
                    />
                  </div>
                </div>
              </div>

              <div className="source-block">
                <div className="source-block__head">
                  <label className="checkbox-row" htmlFor="gn-enabled">
                    <input
                      id="gn-enabled"
                      type="checkbox"
                      role="switch"
                      className="toggle-switch"
                      checked={sources.google_news.enabled}
                      onChange={(event) => updateGn({ enabled: event.target.checked })}
                    />
                    {t("Google News 通用检索", "General Google News search")}
                  </label>
                  <span>{t("关键词在上方统一设置", "Manage keywords in the topic settings above.")}</span>
                </div>
                <div className="source-block__fields">
                  <div className="form-field">
                    <label htmlFor="gn-max">{t("每次条数", "Results per run")}</label>
                    <input
                      id="gn-max"
                      type="number"
                      min={1}
                      max={100}
                      className="field"
                      value={sources.google_news.max_results}
                      onChange={(event) => updateGn({ max_results: Number(event.target.value) })}
                    />
                  </div>
                </div>
              </div>

              <div className="source-block">
                <div className="source-block__head">
                  <h3>{t("RSS 订阅", "RSS subscriptions")}</h3>
                  <span>{sources.rss.filter((feed) => !isGoogleNewsSearchFeed(feed.url)).length}{" "}{t("个", "items")}</span>
                </div>
                <span className="field-hint">
                  {t("Google News 市场搜索源由上方「板块设置」管理，此处只列出手动 RSS 订阅。", "Manage Google News searches in Topic settings. This list contains RSS subscriptions.")}
                </span>
                <div className="rss-groups">
                  {NEWS_TOPICS.map((topic) => {
                    const rows = sources.rss
                      .map((feed, index) => ({ feed, index }))
                      .filter(
                        ({ feed }) =>
                          (feed.profile || "ai-news") === topic.id &&
                          !isGoogleNewsSearchFeed(feed.url),
                      );
                    if (!rows.length) return null;
                    return (
                      <div className="rss-group" key={topic.id}>
                        <div className="rss-group__head">
                          <h4>{topicName(topic)}</h4>
                          <span>{rows.length}{" "}{t("个", "items")}</span>
                        </div>
                        <ul className="rss-list">
                          {rows.map(({ feed, index }) => (
                            <li className="rss-row" key={index}>
                              <input
                                type="checkbox"
                                role="switch"
                                className="toggle-switch"
                                checked={feed.enabled}
                                aria-label={t("启用这个订阅", "Enable this subscription")}
                                onChange={(event) => updateFeed(index, { enabled: event.target.checked })}
                              />
                              <input
                                className="field"
                                value={feed.name}
                                aria-label={t("订阅名称", "Subscription name")}
                                placeholder={t("名称", "Name")}
                                onChange={(event) => updateFeed(index, { name: event.target.value })}
                              />
                              <input
                                className="field"
                                value={feed.url}
                                aria-label={t("RSS 地址", "RSS URL")}
                                placeholder="https://example.com/feed.xml"
                                onChange={(event) => updateFeed(index, { url: event.target.value })}
                              />
                              <select
                                className="field field--topic"
                                value={feed.profile || "ai-news"}
                                aria-label={t("所属主题", "Topic")}
                                onChange={(event) => updateFeed(index, { profile: event.target.value })}
                              >
                                {NEWS_TOPICS.map((option) => (
                                  <option key={option.id} value={option.id}>{option.label}</option>
                                ))}
                              </select>
                              <button type="button" className="key key--small" onClick={() => removeFeed(index)}>
                                {t("删除", "Delete")}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="actions">
                <button type="button" className="key" onClick={addFeed}>{t("添加 RSS", "Add RSS feed")}</button>
                <button
                  type="button"
                  className="key key--primary"
                  onClick={() => void saveSources("all")}
                  disabled={sourceSaving}
                >
                  {sourceSaving ? t("保存中…", "Saving…") : t("保存来源设置", "Save source settings")}
                </button>
              </div>
              <p className={sourceError ? "message message--error" : "message message--ok"} aria-live="polite">
                {sourceError || sourceMessage}
              </p>
            </>
          ) : (
            <p className="status-line">{sourceError || t("正在读取来源配置…", "Loading source settings…")}</p>
          )}
        </section>
      </main>
    </div>
  );
}

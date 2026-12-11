import type { Metadata } from "next";
import { Bodoni_Moda, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { getLocale } from "../lib/locale-server";
import { LocaleProvider } from "../components/LocaleProvider";
import "./globals.css";

const bodoni = Bodoni_Moda({
  variable: "--font-bodoni",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const plex = IBM_Plex_Sans({
  variable: "--font-ibm-plex",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getLocale();
  return {
    title: t("织讯 · SignalWeb", "SignalWeb"),
    description: t("AI 资讯信号台：简报、故事与关系网络", "AI-powered news briefings, stories, and topic networks"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { language } = await getLocale();
  return (
    <html lang={language === "en" ? "en" : "zh-CN"} className={[bodoni.variable, plex.variable, jetbrains.variable, "h-full antialiased"].join(" ")}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('signalweb-theme');if(t==='dark'){document.documentElement.dataset.theme='dark'}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-full"><LocaleProvider initialLanguage={language}>{children}</LocaleProvider></body>
    </html>
  );
}


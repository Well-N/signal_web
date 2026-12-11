const usNews = "https://news.google.com/rss/search?hl=en-US&gl=US&ceid=US%3Aen";
const chinaNews = "https://news.google.com/rss/search?hl=zh-CN&gl=CN&ceid=CN%3Azh-Hans";

export const MARKET_TOPICS = [
  { id: "finance-news", label: "美股", feedName: "Google News 美股", searchUrl: usNews, placeholder: "US stocks OR S&P 500 OR Federal Reserve" },
  { id: "a-share-news", label: "A股", feedName: "Google News A股", searchUrl: chinaNews, placeholder: "A股 OR 上证指数 OR 沪深300" },
  { id: "world-news", label: "世界大事", feedName: "Google News 世界大事", searchUrl: usNews, placeholder: "world news OR geopolitics OR conflict" },
] as const;

export const NEWS_TOPICS = [
  ...MARKET_TOPICS,
  { id: "ai-news", label: "AI 资讯", feedName: "Google News AI", searchUrl: usNews, placeholder: "AI OR OpenAI OR Anthropic OR LLM" },
  { id: "solopreneur", label: "创业", feedName: "Google News 创业", searchUrl: usNews, placeholder: "solopreneur OR indie hacker OR one-person business" },
  { id: "cross-border", label: "跨境电商", feedName: "Google News 跨境", searchUrl: usNews, placeholder: "cross-border ecommerce OR Amazon seller" },
] as const;

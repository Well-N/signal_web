# 新闻源与 AI 分析

## 新闻源

在「设置 → 抓取来源」管理板块、搜索关键词和 RSS 订阅。关闭板块后，下一次运行跳过分配给该板块的专属来源，飞书日报省略该板块。

| 板块 | 桌面版预置来源 |
| --- | --- |
| 美股 | Google News 美股搜索、Yahoo Finance 标普 500、美联储货币政策、SEC 新闻稿 |
| A 股 | Google News A 股搜索、中新网财经、国家统计局最新发布 |
| 世界大事 | Google News 世界大事搜索、BBC World、Al Jazeera |

搜索词、数据源 URL 和启用状态以 [桌面预置配置](../pipeline/data/config.desktop.json) 及用户保存的配置为准。来源失败时，可在运行记录里查看该来源的错误。桌面管线支持更多可配置适配器。 [Horizon 抓取器说明](../pipeline/docs/scrapers.md)

应用保留新闻原文链接和来源信息。添加订阅时使用来源公开提供的 RSS 或 API，并遵守其访问及转载条件。

## AI 分析

1. 按启用状态和采集时间窗抓取新闻，规范化条目并去重。
2. 按 [Profile](../pipeline/profiles/) 匹配板块，调用所配置的模型评分。Profile 维护匹配规则、评分细则和详情模板。
3. 根据分数阈值、主题去重和板块配额选出日报新闻，再生成双语标题、简评及背景。市场页展示 AI 判断的影响方向。启用的背景检索与详情字段以对应 Profile 为准。
4. 导出日报及词云，按设置生成 PDF 并推送。网络页可以查看本次成功评分但未入选日报的新闻。 [日报数据字段](architecture.md#数据流与文件)

模型接口、模型名及连接测试在「设置」中配置。桌面版使用系统凭据库保存密钥。Profile 调整和模型分析属于不同环节，排查时可从 [采集编排](../pipeline/src/orchestrator.py)、[分析器](../pipeline/src/ai/analyzer.py) 和 [详情生成](../pipeline/src/ai/enricher.py) 入手。

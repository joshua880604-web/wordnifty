# 含 Z 与无重复字母页面

2026-12-10。本批新增两个不同的查词任务，继续使用现有词库和匹配算法。

| 页面 | 默认规则 | 本站词数 | 页内筛选（词数） |
|---|---|---:|---|
| `/5-letter-words-with-z/` | 五字母，至少一个 Z，位置不限 | 371 | Z 第一位（99）、Z 第三位（137）、含 Z 且无重复（230） |
| `/5-letter-words-with-no-repeating-letters/` | 五字母，每个字母在单个词中最多一次 | 8,079 | 无重复 S 首（821）、无重复 E 尾（923）、无重复且恰好三次 AEIOU（600） |

主词历史指标来自已有美国 Magic：`5 letter words with z` 为 1,600/KD29，`5 letter words containing z` 为 1,000/KD20，同页承接，不相加。`5 letter words with no repeating letters` 为 140/KD11。已有含 Z SERP 对应任意位置任务；无重复 SERP 还混入多个词组成不重字母集合的问题，本页明确只检查每个词内部。没有把低 KD 或词库规模当成排名保证。

含 Z 不等于 Z 开头或第三位，也允许多次 Z。Contains letters ZZ 表示至少两次，Contains sequence ZZ 还要求相邻。无重复既排除 APPLE 的相邻 P，也排除 RADAR 的分离 A/R；CRANE 与 STORM 各自符合，但跨词仍共享 R。每页提供完整静态词表、六个编辑使用 FAQ、三个可编辑预设、相关内链。

ToolApp 增加默认 Contains letters 与 No repeated letters 的渲染参数，现有表单重置和保存逻辑直接复用。其他页面默认仍为空/未勾选；未改动算法、存储字段、分析事件或词库来源。通用词库 word-list 4.1.0 包含生僻、地域和屈折词，词数不表示官方游戏接受范围。

中心页和共享导航新增 Letter rules 分类；中心页 Known positions 卡片补齐已有 E/O 第三位入口，继续保留 A 的快捷按钮。正常 sitemap 从 43 增至 45，导航从 26 增至 28；六个组合保留在页内。

验证包括独立集合比对、无 JavaScript 的完整词表、六个预设、可编辑默认规则、保留其他条件的撤销、保存/刷新/重置、手机入口和全站元数据/内链。共用表单改动运行完整浏览器套件。研究来源和筛选词集见 `research/z-unique-pages-2026-12-10/`，发布证据见 `artifacts/z-unique-pages-2026-12-10/RELEASE-VERIFICATION.md`。GSC 由用户在账号中操作。

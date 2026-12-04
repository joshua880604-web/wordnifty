# 性能与无障碍验证

2026-12-04 对生产静态构建进行测量，并优化查词索引和浅色背景上的可读性。以下分别记录用户提供的线上报告、本机页面检测和算法基准，三者的测量条件不同。

## 线上报告

用户提供的 PageSpeed Insights 首页截图，报告时间为 2026-12-04 13:30:29，显示移动端性能 97、桌面端性能 100；两端无障碍均为 95、最佳做法和 SEO 均为 100。报告没有真实用户体验数据。这些是本轮修改发布前的线上实验室结果，不能用本机测量代替发布后的复测。

本轮尝试公开 PageSpeed API 时返回 429 配额耗尽，随后改用本地 Lighthouse。未取得线上工具页评分或真实访客的 Core Web Vitals。

## 查词索引

过去，查询一个字母位置会一次构建该词长的所有位置索引；包含字母查询也会一次构建全部字母的索引。现在只构建请求的位置列，以及实际需要的包含字母列表。缓存仍按词长失效，不改变词库、筛选条件或结果排序。

使用相同完整词库、同一台机器顺序运行修改前后的脚本。Node 24.22.3；词库 274,137 条；每个场景运行 5 次独立首次查询和 20 次缓存查询，取中位数。首次查询计时包含索引建立、匹配和排序，**不包含 Dictionary 实例构造、文件读取、JSON 解析或网络下载**。索引内存为强制 GC 后的堆增量估计，不是浏览器总内存。

| 查询场景 | 结果数 | 首次计算，修改前 → 后（ms） | 缓存计算，前 → 后（ms） | 索引内存，前 → 后（MiB） |
| --- | ---: | ---: | ---: | ---: |
| 五字母 `??A??` | 1,219 | 10.51 → 2.56 | 0.42 → 0.35 | 1.71 → 0.33 |
| 五字母 S 开头、ER 结尾 | 48 | 11.60 → 3.25 | 0.10 → 0.10 | 1.71 → 1.01 |
| 全长度 A 开头 | 16,097 | 449.24 → 23.42 | 3.54 → 3.17 | 70.43 → 7.68 |
| 全长度包含 A 和 B | 25,757 | 412.77 → 42.26 | 21.43 → 20.36 | 56.11 → 5.54 |
| LISTEN 完整 Anagram | 7 | 13.81 → 13.01 | <0.01 → <0.01 | 4.17 → 4.17 |
| LISTEN 字母池 | 119 | 12.12 → 12.87 | 0.15 → 0.15 | 20.35 → 20.35 |

六个场景均对完整、有序结果计算 SHA-256，修改前后全部一致。Anagram 和字母池的索引未修改，细小耗时差异属于本次测量波动。这些数字不是手机速度、首屏指标或包含下载的端到端加速比例。

Worker 现在会在等待词库期间被新请求替代后，跳过旧请求的匹配、排序和错误回传。已经开始的分片下载仍可能完成。浏览器回归测试阻塞五字母分片，依次发送三个查询，旧版返回 ID 2、1、3，新版只返回 ID 2、3；同时核对后两个查询的完整结果。

复现算法基准：

```sh
npm run benchmark:search -- artifacts/search-benchmark.json
```

脚本使用项目已有 TypeScript 和许可词库，不引入运行时依赖；临时编译文件运行结束后删除。原始修改前后报告保存在 Git 忽略的 `artifacts/performance-2026-12-04/`。

## 页面检测

本机使用 Lighthouse 13.7.0、Chromium 156.0.8078.79，对 `astro preview` 的生产输出进行默认移动端模拟，顺序检测以避免 CPU 竞争。未允许分析，因此 Google tag 未加载。检测的是回环地址，不包含 Cloudflare 网络、CDN 压缩、真实手机、已同意后的分析脚本或广告。该检测不能证明真实访客的 INP 或其他 Core Web Vitals 已通过。

首页修改前本机性能 100、无障碍 95、最佳做法 100、SEO 100。无障碍失败项为文字与浅色背景对比度，以及品牌、手机菜单、首页示例链接的可访问名称未包含可见文字。核心工具复测还发现结果区与猜测轮次在普通 div 上使用了不被允许的命名属性。此次加深相关辅助文字和 Finder 图标颜色，移除覆盖原生可见文字的错误标签，并为结果区和猜测轮次提供有名称的 group 角色，保留键盘与原生导航交互。

修正后，以下七页的本机移动端 Lighthouse 性能、无障碍、最佳做法和 SEO 均为 100：

- 首页 `/`
- `/word-unscrambler/`
- `/anagram-solver/`
- `/word-finder/`
- `/five-letter-word-helper/`
- `/5-letter-words/`
- `/guides/repeated-letters-and-color-clues/`

四个额外的 axe-core WCAG A/AA 场景检查了桌面首页、手机首页，以及已有结果的手机 Finder 和两轮反馈辅助工具，未报告违反项，捕获期间没有 pageerror。截图复核包括首次同意提示的两种宽度、输入条件、反馈颜色文字标签与结果复制入口。自动检查通过不等于完成全部人工无障碍审计。

复现页面检测时，先构建并启动独立预览，再使用单独安装的 Lighthouse：

```sh
npm run build
npm run preview -- --port 4322
# 另一终端；Lighthouse 安装在临时工具目录，不加入网站依赖
npm install --prefix /tmp/wordnifty-perf-tools lighthouse@13.7.0
CHROME_PATH=/usr/bin/chromium \
XDG_CONFIG_HOME=/tmp/wordnifty-lighthouse-config \
XDG_CACHE_HOME=/tmp/wordnifty-lighthouse-cache \
/tmp/wordnifty-perf-tools/node_modules/.bin/lighthouse \
  http://127.0.0.1:4322/ \
  --only-categories=performance,accessibility,best-practices,seo \
  --output=json --output=html --output-path=artifacts/home-audit \
  --chrome-flags='--headless --no-sandbox --disable-gpu'
```

发布后应在 PageSpeed Insights 复测正式域名和核心工具页。真实用户数据需要足够流量和时间积累，目前没有可据以判断的现场数据。

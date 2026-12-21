# Cloudflare Pages 部署与服务接入

## 构建设置

1. 将审核后的代码分支保存在 GitHub。当前开发分支为 feat/wordnifty-launch。
2. 在 Cloudflare 控制台进入 Workers & Pages，创建 Pages 项目并连接 joshua880604-web/wordnifty 仓库。
3. 选择经过审核、准备发布的分支作为 Production branch。分支审核和合并由仓库维护者决定。
4. Framework preset 选择 Astro，Build command 填 `npm run build`，Build output directory 填 `dist`，Root directory 使用仓库根目录。
5. 构建环境设置 NODE_VERSION 为 24，并可设置 ASTRO_TELEMETRY_DISABLED 为 1。项目也提供 .node-version。
6. 首次发布前先检查 Cloudflare 的构建日志和 pages.dev 环境，确认四个核心工具、五字母检索、联系信息、字典分片与 404 行为。

本项目输出纯静态文件，运行时无需数据库、应用服务器或 Cloudflare adapter。依赖安装需要包含 devDependencies，因为构建用到 Astro check、TypeScript 和 word-list。

## 绑定 wordnifty.com

1. 在 Pages 项目的 Custom domains 中添加 wordnifty.com，按照 Cloudflare 给出的指引完成验证。
2. 如果 DNS 仍由阿里云管理，先核实根域名接入方案。根域通常涉及 Cloudflare zone 和 nameserver 配置。调整前保存现有 DNS 记录，并核实邮件的 MX、SPF、DKIM 和其他业务记录。
3. 在阿里云或当前权威 DNS 服务处，仅由域名维护者按最终方案执行 DNS 或 nameserver 变更。
4. 如需支持 www.wordnifty.com，也将其接入相同 Pages 项目，并按下节配置域名级 301 跳转。
5. 等待证书就绪后，确认 HTTPS、非 www canonical、重定向、robots 和 sitemap。

Cloudflare 或 DNS 的实际控制台设置取决于账户中的现有 zone、域名和记录。本文提供接入顺序，当前交付范围为代码与部署准备。

## www 到非 www 的 301 跳转

在 Cloudflare 中打开 wordnifty.com 域名，进入 Rules 的 Overview 页面，点击 Create rule，再选择 Redirect Rule。

| 项目 | 配置 |
| --- | --- |
| Rule name | www to non-www |
| 匹配方式 | Custom filter expression |
| 匹配表达式 | `(http.host eq "www.wordnifty.com")` |
| URL redirect 类型 | Dynamic |
| 目标表达式 | `concat("https://wordnifty.com", http.request.uri.path)` |
| Status code | 301 |
| Preserve query string | 开启 |

规则保留路径及查询参数，例如 www 主机下的 /word-finder/ 会跳到 https://wordnifty.com/word-finder/。生效后验证首页与工具路径的状态码和 Location。

Cloudflare Pages 的 _redirects 文件支持路径规则。域名级规则应由上述 Cloudflare Redirect Rules 处理。官方格式与支持范围见 [Cloudflare Pages Redirects](https://developers.cloudflare.com/pages/configuration/redirects/)。

## 部署后验证

- 正常页面返回 200，不存在的路径返回 404。dist 根目录的 404.html 用于 Cloudflare 静态错误响应。
- www 主机名返回非 www 的 301，页面 canonical 指向 https://wordnifty.com 的规范路径。
- 查看 sitemap.xml，确认生产域名、工具路由与信息页面，404 页面不进入 sitemap。
- 使用浏览器检查控制台、词库下载、复制操作和移动屏宽布局。
- 检查 _astro、dictionary/words-*、frequency/frequency-* 哈希资源的缓存头；两份 manifest 使用重新验证策略。
- 检查 Common first 排序与失败降级、空白牌说明、Use all tiles、刷新恢复、清除及关闭保存。词频许可与完整致谢通过 dictionary 页面公开提供。
- Cloudflare _headers 和域名 Redirect Rules 的实际响应行为需要在 Pages 部署后验证。本地 Astro preview 不执行 Cloudflare 平台规则。
- 在真实移动设备和网络上使用 PageSpeed Insights 或 Web Vitals 测量 LCP、INP 和 CLS。

## Google Search Console

1. 在 Search Console 添加 wordnifty.com 的 Domain property，按 Google 提供的 TXT 记录完成 DNS 验证。
2. 如采用 URL-prefix property 的 HTML meta 验证，将真实 token 放入 PUBLIC_GOOGLE_SITE_VERIFICATION 后重新构建部署。
3. 提交 https://wordnifty.com/sitemap.xml，检查首页和工具页的 URL Inspection、抓取状态、canonical 和索引情况。
4. 后续按实际查询与页面的展示、点击和索引数据调整内容。Semrush 数据是估计，Search Console 提供本站的实际搜索表现。

## Google Analytics 4

1. 已接入用户提供的公开衡量 ID `G-Q7MFDDPF03`，可用 PUBLIC_GA_ID 覆盖。显式设置为空可禁用分析。
2. GA4 网站数据流的增强型衡量保持关闭，由站点发送 page_view、tool_search、tool_no_results、tool_list_filter、tool_copy。
3. 站点只在访客允许后加载 gtag。访客可以在页脚 Privacy preferences 调整选择；撤回会停用、清理可访问的第一方 GA Cookie 并重新加载。
4. 页面与来源网址去除 query 和 fragment。工具事件只包含工具类型、数量区间和复制类型，不发送输入或猜测内容。隐私政策已更新。
5. 部署后检查网络请求，并在用户自己的 GA4 实时报告中确认接收。事件定义、自定义维度与测试范围见 [GA4 接入说明](ANALYTICS.md)。

## 可选 Google AdSense

1. 用真实网站资料向 AdSense 申请并完成审核。站点可用、信息透明和许可清晰有助于申请准备，审核结果由 Google 决定。
2. 使用获批账户的真实 Publisher ID 和内容广告单元 ID，配置 PUBLIC_ADSENSE_CLIENT 与 PUBLIC_ADSENSE_CONTENT_SLOT。先保留 PUBLIC_ENABLE_ADS=false。
3. 按适用地区要求接入 Google-certified CMP，配置告知、选择和撤回操作。
4. 在 CMP 官方支持的回调中，将其最终许可状态传入 `window.wordniftySetAdConsent(true)`。未许可或撤回时传入 false。该函数是站点集成桥接，CMP 的真实读取方式应遵循提供方文档。用户拒绝时保持脚本未加载。
5. 配好 CMP、隐私说明、真实广告位并测试后，将 PUBLIC_ENABLE_ADS 设为 true，再构建部署。
6. 如 AdSense 要求 ads.txt，使用账户提供的真实内容创建 public/ads.txt。仓库默认没有未知账户的声明。
7. 广告组件位于工具说明内容之后，预留高度，远离输入框和查询按钮。启用后继续检查实际广告尺寸与 CLS。

环境变量会在静态构建时写入页面。改变 PUBLIC_ 配置后需要重新构建。Publisher ID、slot、GA Measurement ID 和公开验证 token 属于公开标识。账户凭证应通过服务的安全设置管理。

## 后续开发方向

工具结果区现有邮件草稿反馈入口，沿用 `PUBLIC_CONTACT_EMAIL`。部署后检查默认不附线索、勾选后的当前状态、修改后草稿失效、邮件链接与复制/联系页回退。准备草稿不等于已发送，真实收件由用户邮箱操作和邮件服务完成，详见 [工具反馈说明](TOOL-FEEDBACK.md)。

当前包含 A/E/O/S/SH/ST 开头、E/EE/ER/ET/Y 结尾十一个单首尾条件页、S 开头且 E 结尾组合页，以及最多元音、无元音、中间 A、中间 I 四个专题页。它们提供完整静态词表、共享分类导航与筛选工具。集合页复用 32 个可编辑条件示例定义，四个专题页另有 12 个。S 页可加载 ST、SH、S 开头且 E 结尾；ER 页可加载连续 EER 和 ISER；E 页可加载连续 EE。独立 ST/SH 页按前三位分组，提供更长开头及已知结尾组合；独立 EE 页提供包含 R、连续 SEE 结尾组合。S＋E 页位于独立的 First and last 分类，完整词表、中心页计数和重置都同时应用首字母 S 与末字母 E。点击示例后可继续编辑，重置恢复所在页的默认条件。Y 列表按末两位分组。后续根据 Search Console 实际查询、抓取情况和页面表现决定扩展顺序，具体依据见 [SEO 优化说明](SEO-OPTIMIZATION.md)。

2026-12-07 的功能深化包括 Word Finder 字母不重复、条件冲突说明与恢复；Anagram 单词/双词模式及完整词条件；五字母工具按需比较下一次猜词。双词模式限两个词、20 个输入字母和 1,000 组返回；推荐比较限候选与手工探索选择，大集合明确标注抽样。上线检查要分别验证三项实际交互，不能只看构建成功。范围及本地检查见 [Word Finder](FINDER-IMPROVEMENTS.md)、[双词 Anagram](ANAGRAM-IMPROVEMENTS.md)、[下一次猜词](NEXT-GUESS.md)。

更长短语、释义、词频与游戏官方词表需要另行验证数据来源和实现边界。语义 crossword 仍需先解决合法可用的线索及答案数据。

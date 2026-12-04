# 测试报告

最近执行日期为 2026-12-04。运行环境为 Linux、Node 24.22.3、npm 11.19.1、Astro 7.4.14 和本机 Chromium。浏览器用 Playwright 以 headless 模式验证生产静态输出。锁文件重装与依赖审计记录来自 2026-12-03；本轮重新执行算法、构建和浏览器检查。

## 实际执行与结果

| 检查 | 结果 |
| --- | --- |
| npm ci，使用锁文件重新安装 | 2026-12-03 通过 |
| npm test | 35 / 35 通过 |
| npm run build | 通过，包含 Astro check 和静态输出准备 |
| Astro check | 0 errors、0 warnings、0 hints |
| npm run test:e2e | 18 / 18 通过 |
| npm audit --omit=dev --json | 2026-12-03，0 个已知生产依赖漏洞 |
| 本轮桌面与手机截图复核 | 7 张，捕获期间 0 个 pageerror |

## 算法覆盖

- 乱序字母的子集、重复数量、两种 wildcard、两个 blank、长度与首尾组合、排序。
- Anagram 全字母、重复数量、空白归一化、空输入、无匹配与错误输入。
- Word Finder 的未知位置、组合筛选、重复包含、任意顺序与连续片段区分、固定中间位置、冲突长度。
- 五字母反馈的绿色优先、黄色与灰色副本数量、多轮交集、矛盾线索、空输入与错误猜测。
- 索引更新后的缓存失效，完整 27 万余词来源上的代表性查询。

## 浏览器覆盖

- 首页进入查询、URL fragment 传递和真实结果。
- Unscrambler 的通配符、筛选、单词复制、全部复制、清空和错误反馈。
- Anagram 的完整字母计数。
- Finder 的实时更新、排除条件、冲突长度提示。
- 五字母通用检索的固定长度、位置条件与连续片段。
- A/S 开头与 E/ER 结尾页面自动应用条件、三种快捷搜索互相切换、恢复初始筛选。
- 关闭 JavaScript 后，四页静态完整词表分别与原始许可词库的独立首尾筛选逐词核对，并检查分组展开。通用页的计数和条件页入口仍可读取。
- 主导航进入五字母中心、四个分类入口、条件页之间切换、三级面包屑与结构化数据、按结尾分类跳转，以及从中间字母示例带入模式并聚焦输入框。
- 多轮颜色输入、重复字母、移除一轮和全部重置。
- 360、768、820、1024、1280 像素屏宽的横向溢出检查、导航、键盘输入与 Enter 查询；桌面导航检查品牌、导航和操作入口之间的空间。
- 17 个正常页面的 HTTP 200、唯一 Title、Description、H1、canonical、OG、结构化数据与内部链接。
- Sitemap 包含 17 个正常页面，排除 404；robots 可读取；不存在路径返回 404；/404/ 可访问。
- 默认配置没有 Google 跟踪脚本和广告容器，social-card.png 可访问。

## 修复并重跑的结果

初轮两项单元测试的预期漏列了符合条件的 ABBEY 和 BOBBY，核对条件后修正预期并全部重跑。浏览器测试发现实时筛选会在 debounce 窗口短暂保留旧结果，已在输入变更时立即失效旧请求并清除旧结果，再等待新查询。

依赖审计发现初始 Astro 版本的已知漏洞，升级至 7.4.14。迁移时调整了构建阶段词库元数据路径，并按该版本支持的方式关闭测试进程的自动后台化。最终从 npm ci 开始重新执行单元、构建和浏览器检查，结果全部通过。

截图复核发现默认字体缺少斜向箭头字形，已改为可正常显示的方向箭头。截图包含桌面首页、桌面 Unscrambler、移动首页和移动颜色辅助工具。

## 验证边界

部署后通过普通浏览器实际打开 https://wordnifty.pages.dev/ 和 https://wordnifty.com/，并分别从首页输入 TAC，确认查词返回 ACT、CAT、AT、TA。公开 DNS 的权威服务器指向 Cloudflare。核对 Cloudflare 官方文档后，已在本地移除无效的域名级 _redirects 规则，并在部署说明中提供域名 Redirect Rules 配置。

2026-12-04，用户完成 Cloudflare 域名规则配置后，使用禁止自动跟随跳转的客户端请求 https://www.wordnifty.com/word-finder/?check=redirect，实际返回 HTTP 301，Location 为 https://wordnifty.com/word-finder/?check=redirect。路径和查询参数保留。早期检测环境请求 sitemap.xml 与 robots.txt 返回过 403／1010，本轮发布后复核均返回 HTTP 200。用户提供的 Search Console 首页实际网址测试截图显示「网址可编入 Google 索引」并检测到 1 项有效路径内容，随后用户确认已提交编入索引请求。这是首页的实时测试与提交记录，尚不能证明实际收录或所有路径的 Google 抓取状态。

本轮功能提交 3ca412b 经用户确认后已推送部署，GitHub 上 Cloudflare Pages 检查结果为 success。线上两个条件页与通用五字母页均返回 HTTP 200，canonical 正确，完整静态词表分别为 717 和 1,485 条，且全部满足各自的长度及首尾条件。线上 sitemap 包含 15 个地址及两个新页面，robots 允许抓取并声明正确 sitemap。普通浏览器实际操作 A??LE 返回 19 个匹配，??A?E 返回 198 个匹配。页面的 X-Frame-Options、X-Content-Type-Options、Referrer-Policy 与 Permissions-Policy 响应头已复核。

本地截图保存在 Git 忽略的 artifacts/optimization-2026-12-04/，线上 HTTP 检查记录在 artifacts/deployment-2026-12-04.json。

第二轮中心导航和 S/ER 扩展的本地生产构建、35 项算法测试和 18 项浏览器测试均通过。新增 S 开头词表为 1,529 条，ER 结尾词表为 432 条。第二轮截图在 artifacts/navigation-2026-12-04/，包括手机和桌面中心页、两个新条件页，以及手机分类区域。以上第二轮记录描述提交前的本地验证，线上结果另行复核。

线上静态资源缓存仍待复核。Core Web Vitals 尚无真实访客数据，需要在真实移动设备和网络上测量。GA、AdSense 和真实 CMP 尚未配置，真实服务接入后的追踪与广告行为需要另行验证。广泛词库与特定游戏的接受范围可能不同。

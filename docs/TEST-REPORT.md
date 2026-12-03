# 测试报告

执行日期为 2026-12-03。运行环境为 Linux、Node 24.22.3、npm 11.19.1、Astro 7.4.14 和本机 Chromium。浏览器用 Playwright 以 headless 模式验证生产静态输出。

## 实际执行与结果

| 检查 | 结果 |
| --- | --- |
| npm ci，使用锁文件重新安装 | 通过 |
| npm test | 35 / 35 通过 |
| npm run build | 通过，包含 Astro check 和静态输出准备 |
| Astro check | 0 errors、0 warnings、0 hints |
| npm run test:e2e | 10 / 10 通过 |
| npm audit --omit=dev --json | 0 个已知生产依赖漏洞 |
| 桌面与手机截图复核 | 4 张，捕获期间 0 个 pageerror |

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
- 多轮颜色输入、重复字母、移除一轮和全部重置。
- 360、768、1280 像素屏宽的横向溢出检查、导航、键盘输入与 Enter 查询。
- 13 个正常页面的 HTTP 200、唯一 Title、Description、H1、canonical、OG、结构化数据与内部链接。
- Sitemap 包含 13 个正常页面，排除 404；robots 可读取；不存在路径返回 404；/404/ 可访问。
- 默认配置没有 Google 跟踪脚本和广告容器，social-card.png 可访问。

## 修复并重跑的结果

初轮两项单元测试的预期漏列了符合条件的 ABBEY 和 BOBBY，核对条件后修正预期并全部重跑。浏览器测试发现实时筛选会在 debounce 窗口短暂保留旧结果，已在输入变更时立即失效旧请求并清除旧结果，再等待新查询。

依赖审计发现初始 Astro 版本的已知漏洞，升级至 7.4.14。迁移时调整了构建阶段词库元数据路径，并按该版本支持的方式关闭测试进程的自动后台化。最终从 npm ci 开始重新执行单元、构建和浏览器检查，结果全部通过。

截图复核发现默认字体缺少斜向箭头字形，已改为可正常显示的方向箭头。截图包含桌面首页、桌面 Unscrambler、移动首页和移动颜色辅助工具。

## 验证边界

部署后通过普通浏览器实际打开 https://wordnifty.pages.dev/ 和 https://wordnifty.com/，并分别从首页输入 TAC，确认查词返回 ACT、CAT、AT、TA。公开 DNS 的权威服务器指向 Cloudflare。www.wordnifty.com 可加载站点，但浏览器未跳到非 www。核对 Cloudflare 官方文档后，已移除无效的域名级 _redirects 规则，并在部署说明中提供域名 Redirect Rules 配置。该规则仍需账户维护者在 Cloudflare 设置后复核。

线上缓存与安全响应头、www 到非 www 的 HTTP 301 和 Location 仍待复核。Core Web Vitals 尚无真实访客数据，需要在真实移动设备和网络上测量。GA、AdSense 和真实 CMP 尚未配置，真实服务接入后的追踪与广告行为需要另行验证。广泛词库与特定游戏的接受范围可能不同。

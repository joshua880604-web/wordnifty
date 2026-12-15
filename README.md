# WordNifty

Smart Words. Easy Tools.

面向英语单词游戏和谜题的免费静态工具网站。使用 Astro、TypeScript 和浏览器 Web Worker，共享 274,137 词的许可清晰英文词库。生产域名为 https://wordnifty.com。

## 本地开发

使用 Node 24，依赖版本由 package-lock.json 锁定。

```sh
npm ci
npm run dev
```

开发命令会先生成词库分片。服务器地址由终端输出，默认端口 4321。所有查词逻辑在浏览器执行。

此云机的用户主目录不可写，命令可以按以下方式执行。

```sh
export ASTRO_TELEMETRY_DISABLED=1
export ASTRO_DEV_BACKGROUND=0
export ASTRO_PREVIEW_BACKGROUND=0
export npm_config_cache=/tmp/wordnifty-npm-cache
npm ci
npm run dev
```

## 构建与验证

```sh
npm test
npm run build
npm run test:e2e
npm run benchmark:search
npm run preview
```

build 包含词库生成、Astro TypeScript 检查、静态构建与 404 路径准备，输出到 dist。浏览器测试会自行启动生产预览服务器，运行前先完成构建。若本地没有 Chromium，可执行 `npx playwright install chromium`。测试配置优先使用环境变量 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH，其次使用云机已有的 /usr/bin/chromium，其余情况使用 Playwright 安装的浏览器。

## 页面

- `/` 和 `/tools/` 提供品牌入口与工具导航。
- 单词详情按词义展示词典提供的例句。展开 Anagrams & one-letter changes 后按需加载相同长度的词库，可查看字母及次数完全相同的异序词、仅一个位置不同的词，逐步返回原结果。此操作不改变查词条件。
- My words 在同一浏览器的工具页之间共享最多 100 个收藏。浏览历史默认关闭，启用后保留最近查看的 20 个不同单词，关闭即清空。浏览器存储不可用时仅在当前页生效。
- `/word-unscrambler/` 从字母池查词，支持两个 blank、长度、首尾和包含筛选。
  可点 Add blank 加入空白牌，并实时查看牌数和重复字母。无结果时按允许的词长判断首尾是否重叠，预览移除单个字母筛选后的匹配数。
  支持 Use all tiles。结果标记空白牌替代的字母及未用牌。多种长度可切换查看，Copy all 只复制所选长度的全部匹配词。
- `/anagram-solver/` 精确使用全部字母查找单词或双词组合。双词模式支持每词长度、必含完整单词、排除单词及最多 1,000 组结果，达到上限时明确提示。双词模式按总字母数加载 Open English Wordnet 词组，可按词典词组或两词长度组合筛选并复制。
- `/word-finder/` 联合匹配位置、词长、首尾、任意顺序包含、连续片段、排除与字母不重复。位置预览与可编辑示例帮助输入；当前条件可逐项移除，连续字母和任意顺序可一键切换。无结果时预览放宽单个位置或筛选条件后的匹配数。详情解释匹配原因，可选择 2–3 个单词对比位置、重复字母和元音。
  元音筛选精确匹配 AEIOU 出现次数或不同种类数；Y 可单独排除。筛选、结果计数、复制和本机进度共用同一条件。
- `/five-letter-word-helper/` 支持六轮颜色反馈、逐轮候选数量和重复字母提示。Hard mode 可检查绿格位置、黄格移位和最低字母数量。推荐卡片可按完整候选集预览反馈分组，第六猜只提供候选词。可按需比较下一次猜词，默认仅推荐符合全部线索的候选；探索猜词需主动开启，并显示分组理由、比较范围和抽样状态。
- `/5-letter-words/` 提供固定五字母筛选、静态词例，以及按开头、结尾、已知位置组织的分类入口。主导航和手机菜单均可进入中心页。
- 五字母条件页的示例和完整词表支持查看单词详情、收藏和相关词。Filter this list 在原词表内匹配连续拼写或带 `?` 的片段，每个 `?` 占一个字母。筛选独立于上方工具，匹配数不超过 50 时自动展开对应分组，清除后恢复原展开状态。详情按当前示例或组内筛选结果翻页。关闭 JavaScript 仍可浏览完整分组。
- `/5-letter-words-starting-with-a/`、`/5-letter-words-starting-with-s/`、`/5-letter-words-ending-in-e/`、`/5-letter-words-ending-in-er/` 提供完整静态词表、默认筛选与具体条件说明。条件页通过共享导航切换，面包屑返回五字母中心。词表与浏览器搜索共用生成词库。
- `/5-letter-words-starting-with-o/`、`/5-letter-words-starting-with-e/`、`/5-letter-words-ending-in-et/`、`/5-letter-words-ending-in-y/` 分别提供 260、289、87、1,252 个静态匹配词，以及 14 个可编辑的组合示例。Y 结尾完整列表按末两位分组；八个条件页与中心页互链。
- `/5-letter-words-with-most-vowels/` 与 `/5-letter-words-with-no-vowels/` 分别提供 28 个四次元音词与 54 个无 AEIOU 词。专题额外展示四种不同元音的 9 词、排除 AEIOUY 的 5 词，以及计算口径和 FAQ。
- `/5-letter-words-with-a-in-the-middle/` 与 `/5-letter-words-with-i-in-the-middle/` 提供第三位 A/I 的 1,219/1,022 词表；默认模式可编辑、保存、恢复和重置。四个新专题共增加 12 个可编辑示例，详见 [元音与位置页说明](docs/VOWEL-AND-POSITION-PAGES.md)。
- OR、OT、TE 结尾页分别收录 63、51、114 个五字母词，按末三位分组，提供 12 个快捷示例。OT 页可从 AB?OT 单独移除位置条件，保留首字母 A 和词尾 OT。
- EN 结尾、RE 和 CA 开头页分别收录 103、179 和 166 个五字母词，按末三位或前三位分组。11 个快捷示例支持继续添加条件，移除附加条件后可保留页面的默认字母。
- H、IT、SE 结尾与 D、G 开头页增加 15 组可编辑示例。ET 页支持放宽 A 的位置，中间 I 页可切换是否限定第三位。详见[词表与筛选说明](docs/FIVE-LETTER-REFINEMENTS.md)。
- `/guides/` 汇总三篇工具教程，分别说明字母池与 Anagram、位置及包含筛选、重复字母颜色反馈。教程、条件页与工具相互链接，共用可直接载入的查询示例。
- `/about/`、`/contact/`、`/dictionary/`、`/privacy-policy/`、`/terms/`、`/disclaimer/` 提供信息与来源。
- `/404/` 展示找不到页面的说明，根目录 404.html 供静态主机返回实际 404。

## 项目结构

四个工具默认 Common first 排序，保留完整匹配以及 Length / A–Z 选项。通用词频由固定版本 wordfreq 3.1.1 的 CC BY-SA 4.0 数据生成，与游戏官方词表无关。进度按页面保存在当前浏览器，七天内可恢复；支持关闭保存、清除副本与最多 30 步页内撤销。详见 [结果质量与进度说明](docs/QUALITY-AND-PROGRESS.md)。

工具结果区提供三类问题反馈：默认只把页面、工具、结果状态和问题说明放入邮件草稿，勾选后才附上当前线索。用户检查后通过自己的邮箱发送，也可复制草稿；没有自动提交到服务器或写入分析事件。详见 [工具反馈说明](docs/TOOL-FEEDBACK.md)。

```text
src/
  components/       工具表单、结果、工具卡片、FAQ、广告位
  data/             工具说明、条件页定义、指南索引与示例
  layouts/          SEO、导航、页脚与文章布局
  lib/
    dictionary.ts   长度、位置、字母、签名与trie索引
    unscramble.ts
    anagram.ts
    word-finder.ts
    five-letter-helper.ts
    filters.ts
    config.ts
  pages/            Astro静态页面与sitemap
  scripts/          Worker、界面交互、可选集成
  styles/           移动端优先响应式样式
scripts/            可复现词库准备与静态输出准备
tests/              算法与Playwright浏览器检查
public/
  licenses/         MIT、CC0、CC BY-SA许可与词频来源说明
  _headers          Cloudflare Pages响应头与缓存
  robots.txt
  dictionary/       构建生成的长度分片与manifest，Git忽略
  frequency/        构建生成的词频分片与manifest，Git忽略
docs/               部署、词库与测试说明
```

## 运行边界

词库包含罕见词、词形变化与区域拼写，不是官方比赛词典或每日答案列表。工具结果的接受范围由对应游戏决定。首页向工具传递的字母位于 URL fragment，后续查询不调用应用后端或外部查词 API。首次搜索需要下载相应长度的字典文件。

教程使用 `#example=` 中的固定示例 ID 载入输入、筛选或反馈。客户端仅识别预设清单中属于当前工具的条目，并忽略未知 ID、其他工具的示例和冲突的固定长度。编辑反馈时复制预设数据，切换示例会重新载入初始条件。示例不会生成额外的可索引页面。

www 到非 www 的域名规范化通过 Cloudflare 域名的 Redirect Rules 设置，具体匹配表达式见部署说明。

联系页使用用户提供的公开邮箱 joshua880604@gmail.com，可通过 PUBLIC_CONTACT_EMAIL 覆盖。GA4 默认使用用户提供的 G-Q7MFDDPF03，仅在访客允许后加载并发送经过筛选的页面和工具事件；PUBLIC_GA_ID 可覆盖，显式设置为空可禁用。Search Console 和 AdSense 使用 .env.example 中的配置入口，广告当前未启用。详情见 [GA4 接入说明](docs/ANALYTICS.md)。

详细上线步骤见 [部署说明](docs/DEPLOYMENT.md)，词库出处见 [词库与许可](docs/DICTIONARY.md)，实际验证结果见 [测试报告](docs/TEST-REPORT.md)，测量条件与查词基准见 [性能说明](docs/PERFORMANCE.md)，本轮关键词取舍与后续观察见 [SEO 优化说明](docs/SEO-OPTIMIZATION.md)。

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
npm run preview
```

build 包含词库生成、Astro TypeScript 检查、静态构建与 404 路径准备，输出到 dist。浏览器测试会自行启动生产预览服务器，运行前先完成构建。若本地没有 Chromium，可执行 `npx playwright install chromium`。测试配置优先使用环境变量 PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH，其次使用云机已有的 /usr/bin/chromium，其余情况使用 Playwright 安装的浏览器。

## 页面

- `/` 和 `/tools/` 提供品牌入口与工具导航。
- `/word-unscrambler/` 从字母池查词，支持两个 blank、长度、首尾和包含筛选。
- `/anagram-solver/` 精确使用全部字母查找单词重排。
- `/word-finder/` 联合匹配位置、词长、首尾、任意顺序包含、连续片段与排除。
- `/five-letter-word-helper/` 支持六轮颜色反馈与重复字母数量约束。
- `/5-letter-words/` 提供固定五字母筛选、静态词例，以及按开头、结尾、已知位置组织的分类入口。主导航和手机菜单均可进入中心页。
- `/5-letter-words-starting-with-a/`、`/5-letter-words-starting-with-s/`、`/5-letter-words-ending-in-e/`、`/5-letter-words-ending-in-er/` 提供完整静态词表、默认筛选与具体条件说明。条件页通过共享导航切换，面包屑返回五字母中心。词表与浏览器搜索共用生成词库。
- `/about/`、`/contact/`、`/dictionary/`、`/privacy-policy/`、`/terms/`、`/disclaimer/` 提供信息与来源。
- `/404/` 展示找不到页面的说明，根目录 404.html 供静态主机返回实际 404。

## 项目结构

```text
src/
  components/       工具表单、结果、工具卡片、FAQ、广告位
  data/tools.ts     核心工具的说明、示例和FAQ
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
  licenses/         MIT与CC0许可原文
  _headers          Cloudflare Pages响应头与缓存
  robots.txt
  dictionary/       构建生成的长度分片与manifest，Git忽略
docs/               部署、词库与测试说明
```

## 运行边界

词库包含罕见词、词形变化与区域拼写，不是官方比赛词典或每日答案列表。工具结果的接受范围由对应游戏决定。首页向工具传递的字母位于 URL fragment，后续查询不调用应用后端或外部查词 API。首次搜索需要下载相应长度的字典文件。

www 到非 www 的域名规范化通过 Cloudflare 域名的 Redirect Rules 设置，具体匹配表达式见部署说明。

联系页使用用户提供的公开邮箱 joshua880604@gmail.com，可通过 PUBLIC_CONTACT_EMAIL 覆盖。GA、Search Console 和 AdSense 使用 .env.example 中的配置入口。未配置时不加载广告和追踪脚本。

详细上线步骤见 [部署说明](docs/DEPLOYMENT.md)，词库出处见 [词库与许可](docs/DICTIONARY.md)，实际验证结果见 [测试报告](docs/TEST-REPORT.md)，本轮关键词取舍与后续观察见 [SEO 优化说明](docs/SEO-OPTIMIZATION.md)。

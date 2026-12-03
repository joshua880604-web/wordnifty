# 英文词库与许可

## 来源

生产构建使用 npm 包 word-list 4.1.0，版本精确固定，内容通过 package-lock.json 的 integrity 字段校验。该包采用 MIT License，上游英文数据来自 atebits/Words，采用 CC0 1.0 Universal。

- https://github.com/sindresorhus/word-list
- https://github.com/atebits/Words
- MIT 原文位于 public/licenses/word-list-MIT.txt。
- CC0 原文位于 public/licenses/atebits-Words-CC0.txt。

MIT 要求在分发的全部或重要部分中保留版权和许可通知。构建保留许可文本，并在公开 dictionary 页面链接。CC0 允许商业使用，本项目同时保留其许可原文与来源说明。

## 准备和索引

scripts/prepare-dictionary.mjs 读取已安装的固定版本词表，转换为小写，保留 2–45 个 ASCII 字母的词并去重。当前结果为 274,137 个词，按实际长度生成 26 个 JSON 分片。每个分片文件名包含内容 SHA-256 的前 16 位，manifest 记录文件名和条数。

构建从统一数据生成所有工具所需的分片。算法代码与词库文件独立。Worker 按当前条件下载所需长度，并校验分片条数、字母格式和单词长度。加载结果与索引在同一页面会话中复用。

- Anagram 使用排序字母签名索引。
- Unscrambler 使用按长度建立的 trie 和字母数量递归匹配。
- Word Finder 使用位置和字母出现索引缩小候选集合。
- 五字母颜色辅助重演反馈，先处理绿色，再按剩余副本分配黄色。

宽泛查询可能需要大量候选，Worker 避免阻塞主线程。页面每次显示最多新增 120 个结果，完整数量与 Copy all 使用完整匹配集合。

## 范围

数据包括区域拼写、词形变化与罕见词，源词表排除单字母词。它不是官方 Scrabble 比赛词典或官方 Wordle 答案列表。某些词被游戏拒绝不代表字母匹配算法错误。

更新词库版本时需要重新核对来源、许可、归一化规则、条数和算法测试。版权、许可文本与来源信息应随分发继续保留。

# 提示词速递 · Prompt Palette

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web 界面的提示词插件：把联网发现、自动化精选、个人提示词库和使用统计放在输入框旁，一键插入，不必来回复制。

## 功能

- **我的**：新建、编辑、删除和复制自己的提示词；Host 持久化保存，localStorage 仅作离线缓存，首次打开可迁移旧浏览器数据。
- **市场**：展示自动化任务通过 Agent 工具写入的精选提示词，保留来源、评分、点评、适合度和标签；可以收藏、改编或淘汰。
- **联网搜索**：按关键词或当前会话线索搜索可粘贴的提示词，并尽量保留来源链接。
- **统计**：插入后只有消息真正发出才计为使用；复制直接计数。展示累计次数、Top 20 和近 14 天趋势。
- **变量模板**：正文支持 `{{变量}}`，插入前填写，替换后进入输入框。
- **快捷入口**：输入框左下「提示词」按钮，或 Alt/Option+P。

## 安装

### 通过插件索引（推荐）

1. 在 DSH「设置 → 插件 → 实验性插件」中打开 **Custom plugin indexes**。
2. 打开插件页的 **Discover** 标签，选择 **Add index source**，填入索引地址：

   ```text
   https://raw.githubusercontent.com/mk43/prompt-palette/main/index.json
   ```

3. 在列表中找到「提示词速递」，点 **Install** 并确认安装来源。

### 直接按 Git 版本安装

用索引里给出的安装规格（`git+https://github.com/mk43/prompt-palette.git#<40 位 commit>`），在插件页 **Add plugin** 输入框或 CLI 中安装：

```sh
dsh plugin --profile <profile> add git+https://github.com/mk43/prompt-palette.git#<40 位 commit>
```

`<40 位 commit>` 取 `index.json` 里 `source.commit` 的值，也就是 `v1.0.0` 标签指向的提交。安装后重启对应 Harness。

## 自动化精选

插件注册两个全局 Agent 工具：

- `prompt_palette_ingest`：批量写入精选。`replace=true` 可刷新同主题条目；支持 `score`、`review`、`relevance`、`weight` 和来源 URL。
- `prompt_palette_list`：读取当前精选、使用次数和最近使用时间，供采集任务查重。

任务提示词示例：

> 搜索近期中文网络上可直接使用的短提示词，挑选 8 条有明确约束、不是“你是专家”式套话的提示词。保留真实来源 URL，并调用 prompt_palette_ingest，以 topic=热门、replace=true 写入。

## 数据与隐私

数据默认保存在 `$DSH_HOME/storages/prompt-palette/`；未设置 `DSH_HOME` 时为 `~/.dsh/storages/prompt-palette/`：

| 文件 | 内容 |
| --- | --- |
| `market.json` | 精选、淘汰快照与主题信息 |
| `mine.json` | 个人提示词库 |
| `stats.json` | 使用统计，保留 60 天滚动数据 |

数据不跨设备同步。联网搜索会把输入的关键词或当前会话摘要发送给已配置的搜索服务，并读取公开网页；不要在搜索关键词中填写密钥或隐私信息。插件包本身不包含任何账号、令牌或个人提示词数据。

## 精选排序与淘汰

- 排序主要按 `score × weight`，发布时间用于打破平局。
- 同主题刷新时，近 14 天使用过的旧条目可保留。
- 连续 30 天未使用的条目退休。
- 精选最多保留 200 条，超出时按排序裁尾。

## 开发与发布检查

```sh
npm test
npm pack --dry-run
```

测试使用临时目录和合成数据，不读取真实用户库。公开包为预构建 JavaScript，无安装构建脚本。

## License

MIT

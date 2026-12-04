# Formbricks for Dopame OS

开源问卷与表单平台（Typeform / Qualtrics 替代）的 Dopame OS 迁移版。
界面、后端、数据库、缓存全部随应用打包，离线可用。

## 原项目

- 地址：https://github.com/formbricks/formbricks
- 版本：`5.4.11`（commit `383576ee5cfd9a551d5c15bc11db791c5093773b`）
- 许可证：AGPLv3。`apps/web/modules/ee` 等企业版目录按上游例外条款授权，见 `LICENSE`。
- 迁移方式：不修改上游源码；用上游的 Next.js standalone 产物作为后端，
  另写一个适配层 `server.ts` 负责启动随包服务与同源代理。

## 改了什么

| 改动 | 内容 | 为什么 |
|---|---|---|
| `server.ts` | 启动 PostgreSQL、Redis，用随包 Bun 运行 Next standalone；HTTP/WebSocket 同源反向代理 | Dopame OS 只给应用一个后端入口，页面来源固定为 `http://acde.local` |
| `server.ts` | 入口调用 `listen(3000)`；Dopame 运行时把它改写到 `$ACDE_APP_SOCKETS/3000.sock`，不占 TCP | 符合 Dopame“后端不对外开端口”的约定 |
| `server.ts` | 首次启动把 `runtime/postgres/pgdata-template` 复制到应用数据目录，再启动 PostgreSQL | 数据库随包，首次打开即用，不要求用户装数据库 |
| `server.ts` | 端口全部取空闲端口；PostgreSQL 走 Unix socket + `127.0.0.1`，Redis 只绑 `127.0.0.1` | 不对外开端口，多个实例互不冲突 |
| `server.ts` | `EMAIL_VERIFICATION_DISABLED=1`、`PASSWORD_HIBP_CHECK_DISABLED=1`；HUB/CUBEJS 填占位地址 | 免邮件验证；企业版功能不启用 |
| `server.ts` | 注入 `src/panel.js`，提供 `/__formbricks/*` 内部接口 | 应用窗口没有地址栏，需要一个打开问卷链接的入口；同时给总管提供可调用接口 |
| `src/panel.js` | 右下角“问卷工具”面板；给原生图标按钮补 `aria-label` | 让总管能读页面语义、能操作 |
| `acde.config.jsonc` | 声明 3 个 actions | 总管能调用 |

没有改数据库结构；上游自带的 Prisma 迁移已在打包时执行完毕，模板库含 57 张表、0 条业务数据。

## 安装与启动

1. 在 Dopame OS 里安装 `Formbricks` 应用（或导入 `acdev build` 生成的包），点图标打开。
2. 不需要安装数据库、Redis、Bun，也不需要命令行；随包运行时会自动解压 Bun、
   把 PostgreSQL 空库模板复制到应用数据目录。
3. 本机 Docker 命名卷实测：首次打开到可用约 12–17 秒；关闭应用再打开约 13–17 秒。
4. 数据存放在系统分配的应用数据目录（`ACDE_APP_DATA`）；卸载应用前请先备份该目录。

## 服务

全部随包，不要求现场安装：

| 服务 | 版本 | 通信方式 | 数据位置 |
|---|---|---|---|
| PostgreSQL | 17.12 | Unix socket `<data>/sock`，端口启动时取空闲值，只监听 `127.0.0.1` | `<data>/pgdata` |
| Redis | 8.8.0 | `127.0.0.1:<空闲端口>`，只绑回环 | 仅缓存/限流/队列，不持久化 |
| Bun | 1.4.5 | 随包 `runtime/bun/bun.gz`，首次启动解压 | 运行 Next standalone |
| Next.js（Formbricks Web） | 上游 5.4.11 standalone | 由 Bun 启动，内部端口启动时取空闲值 | 只读 |

`<data>` 是 Dopame OS 分配的应用数据目录（`ACDE_APP_DATA`）。关闭应用再打开，数据仍在。

## 核心功能怎么验

1. **首次注册管理员并创建组织/工作区**
   首次打开 → “开始使用” → “继续使用 Email” → 填姓名、邮箱、密码（至少 8 位，含大小写和数字）→ 提交 →
   登录页“使用邮箱登录” → 填同一邮箱密码 → 创建组织（如“验收组织”）→ 邀请页点“跳过”。
   应看到工作区与“创建你的第一份调查问卷”。
   邮件验证已关闭，不需要收邮件。

2. **新建链接问卷，加单选、评分、开放文本三道题并发布**
   工作区 → “调查” → 新建 → “从头开始” → 第 1 题保持“开放文本” → “添加问题到区块” → 单选 →
   “添加问题到区块” → 评分 → 右上角“发布” → “分享 问卷调查” 复制链接。
   三道题在同一个区块里，公开页一次填完。
   也可以点右下角“问卷工具 → 创建演示问卷（3 道题）”，一次生成同样结构的已发布问卷。

3. **打开问卷链接并提交两份答卷**
   点“问卷工具 → 打开问卷填写页”。应用用 `acde:open` 的 `newWindow` 在**另一个窗口**
   打开 `/s/<问卷ID>`，管理台窗口保持不动（也可以点“在当前窗口打开”）。
   填开放题、选一个单选项、点星级评分 → “下一步” → 看到“谢谢！我们已经收到你的反馈。”
   提交后刷新该窗口可再填一份；回到管理台刷新，“Completed”增加 2。
   两个窗口共用同一套后端：第二个实例读到 `$ACDE_APP_DATA/instance.json` 后，
   通过 `$ACDE_APP_DATA/sock/api.sock` 反代到第一个实例，不会再起第二套
   PostgreSQL/Redis/Next。

4. **汇总页与答卷列表**
   问卷 → “概要”：顶部显示印象、开始、完成、流失、完成时间；下面每道题显示回复数与统计
   （单选显示各项占比，评分显示平均值）。
   “反馈”页按题列出每份答卷的答案、时间、响应 ID。

5. **按答案筛选并导出 CSV**
   概要页 → “筛选” → “添加过滤器” → 选题（如“你最喜欢的部分是什么？”）→ 选值（如“内容质量”）→
   “应用筛选” → 列表只剩匹配的答卷 → “下载” → “过滤 反馈 （CSV）”。
   CSV 只包含筛选后的行。

## 新功能

原项目没有、迁移版新增的功能，入口都在右下角“问卷工具”面板：

1. **问卷 JSON 导出 / 导入**
   用途：把一份问卷的结构带走，或在另一台机器复刻。
   验证：打开问卷 → “导出当前问卷 JSON” 得到文件；把内容粘贴到面板文本框 → “从 JSON 导入问卷” →
   生成同名问卷，公开链接可打开，题目和选项一致。

2. **Markdown 报告**
   用途：把汇总数据变成可直接贴进文档的报告。
   验证：面板 → “生成 Markdown 报告” → 下载 `.md`，内含问卷名、回复数、每题统计和全部开放题答案。

3. **问卷体检**
   用途：发布前检查空标题、无选项、无结尾等常见问题。
   验证：面板 → “问卷体检” → 正常问卷显示“体检通过”；把某题标题清空保存后再体检，会列出该问题。

4. **答卷关键词搜索**
   用途：在开放题答案里快速找原话。
   验证：面板 → 输入关键词（如“导出”）→ “搜索答卷” → 返回命中的问卷、题目和答案片段。

## 总管

### 总管能操作

- 面板按钮全部是原生 `button`，带中文可见文字。
- 原生界面里的图标按钮（分享、预览、设置、下载、筛选、排序、删除等）由 `src/panel.js`
  在页面加载后补 `aria-label` / `title`；登录、注册等提交按钮也补了名字。
- 编辑器的问题标题、选项、占位符都是原生输入控件；状态（进行中、已发布、回复数）是文字。

### 总管能调用

`acde.config.jsonc` 声明了 3 个 actions，覆盖核心功能 2、3、5：

| action | 用途 | 主要参数 |
|---|---|---|
| `create_survey` | 新建并发布一份含开放文本、单选、评分三道题的链接问卷 | `name`、`workspaceId`（可选） |
| `submit_response` | 向问卷提交一份答卷 | `answers`（必填）、`surveyId`（可选） |
| `export_responses_csv` | 导出答卷 CSV 文本 | `surveyId`（可选） |

本地调试：

```bash
acdev action formbricks create_survey '{"name":"总管测试问卷"}'
acdev action formbricks submit_response '{"answers":{"1":"很好用","2":"内容质量","3":5}}'
acdev action formbricks export_responses_csv '{}'
```

返回示例（`create_survey`）：

```json
{
  "surveyId": "8ccdb86c2862ca7bd0f873e2",
  "name": "总管测试问卷",
  "link": "http://acde.local/s/8ccdb86c2862ca7bd0f873e2",
  "questions": [
    { "index": 1, "type": "openText", "headline": "请留下你的建议" },
    { "index": 2, "type": "multipleChoiceSingle", "headline": "你最喜欢的部分是什么？" },
    { "index": 3, "type": "rating", "headline": "整体满意度（1-5 分）" }
  ]
}
```

## AI 工具

- Codex（OpenAI）用于代码迁移、适配层实现、自测脚本与文档整理。
- 未使用需要粘贴未公开开发文档的外部 AI 工具。

## 已知问题与边界

- **首次启动较慢**：要解压约 50 MB 的 Bun、把约 150 MB 的 PostgreSQL 模板复制到数据目录，
  再初始化连接。本机 Docker 命名卷实测首次就绪约 12–17 秒；机械盘或网络盘会更慢。
  关闭再打开约 13–17 秒（实测 11.6、13.2、14.6、16.3 秒）。
- **文件上传未启用**：上游文件上传依赖 S3，本项目没有配置对象存储。编辑器顶部会提示
  “文件存储未设置，上传可能失败”。五条核心功能都不涉及上传。
- **企业版功能未启用**：`HUB_API_URL`、`CUBEJS_API_URL` 填的是占位地址，相关页面不可用。
- **SMTP 未配置**：邀请成员、找回密码等邮件不会发出；首次注册不需要邮件验证，邀请页可以直接跳过。
- **进行中的问卷编辑**：上游策略是关闭自动保存，改完要手动点“保存”。草稿问卷仍自动保存。
- **Redis 不持久化**：重启后缓存、限流计数、后台队列清空；答卷、问卷、账号都在 PostgreSQL 里，不受影响。
- **界面语言**：跟随浏览器语言；中文文案来自上游翻译。
- **多实例**：每个应用实例使用独立的数据目录和随机端口，互不干扰。

## 目录

```
acde.config.jsonc   应用配置（入口、后端、actions）
server.ts           适配层：随包服务 + 反向代理 + 内部接口
src/panel.js        问卷工具面板与 actions 处理函数
runtime/web/        Next.js standalone 产物（上游构建）
runtime/postgres/   PostgreSQL 17.12 与空库模板
runtime/redis/      Redis 8
runtime/bun/        Bun 1.4.5（gzip）
LICENSE             上游 AGPLv3
e2e/                选手侧自测脚本与截图（不参与应用运行）
```

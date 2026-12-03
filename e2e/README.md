# Formbricks 迁移版自测脚本

这些脚本在选手侧运行，用于复现证据；不代表官方验收。
截图默认写入 `D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据`。

## 前置

```powershell
$env:FB_BASE="http://acde.local"
$env:FB_EMAIL="admin@example.com"
$env:FB_PASSWORD="<管理员密码>"
```

`FB_WS`、`FB_SID` 可在概要页地址里看到：
`/workspaces/<FB_WS>/surveys/<FB_SID>/summary`。

## final_run.py

从空数据库开始跑 F1–F5，并截图：

```powershell
python e2e/final_run.py
```

输出最后两行是本次创建的 `SID` 与 `WS`，供后续脚本使用。

## verify.py

概要统计 + 按单选答案筛选 + 导出过滤 CSV + 无名字按钮统计：

```powershell
$env:FB_WS="<工作区 ID>"; $env:FB_SID="<问卷 ID>"
python e2e/verify.py
```

## persist_check.py

重启后确认问卷与两份答卷仍在，并截图：

```powershell
$env:FB_WS="<工作区 ID>"; $env:FB_SID="<问卷 ID>"
python e2e/persist_check.py
```

## actions_check.py

注入 `window.acde.actions.handle`，依次调用 `create_survey`、`submit_response`、
`export_responses_csv`：

```powershell
python e2e/actions_check.py
```

注意：会在数据库里创建一份“总管调用测试”问卷，验证后应删除。

## panel_shot.py

截取右下角“问卷工具”面板展开状态：

```powershell
$env:FB_WS="<工作区 ID>"
python e2e/panel_shot.py
```

## extras_check.py

逐条验证四个新功能（Markdown 报告、问卷体检、JSON 导出/导入、答卷搜索），
下载物写入 `P7_四个新功能/`：

```powershell
$env:FB_WS="<工作区 ID>"
python e2e/extras_check.py
```

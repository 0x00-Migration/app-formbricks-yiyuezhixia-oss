"""验证四个新功能：Markdown 报告、问卷体检、问卷 JSON 导出/导入、答卷关键词搜索。

用法（PowerShell）：
  $env:FB_PASSWORD="<管理员密码>"; $env:FB_WS="<工作区ID>"
  python e2e/extras_check.py
"""
import io
import json
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright

BASE = os.environ.get("FB_BASE", "http://acde.local")
PASSWORD = os.environ["FB_PASSWORD"]
WS = os.environ["FB_WS"]
EV = os.environ.get(
    "FB_EV",
    r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据\P7_四个新功能",
)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--host-resolver-rules=MAP acde.local 127.0.0.1"])
    ctx = browser.new_context(
        viewport={"width": 1440, "height": 1000}, locale="zh-CN", accept_downloads=True
    )
    page = ctx.new_page()
    page.goto(BASE + "/auth/login", wait_until="domcontentloaded", timeout=120000)
    page.wait_for_timeout(1500)
    if not page.locator("input[type=email]").count():
        page.get_by_role("button", name="使用邮箱登录").click()
        page.wait_for_timeout(800)
    page.locator("input[type=email]").fill("admin@example.com")
    page.locator("input[type=password]").fill(PASSWORD)
    page.locator("button[type=submit]").click()
    page.wait_for_timeout(6000)
    page.goto(f"{BASE}/workspaces/{WS}/surveys", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    page.get_by_role("button", name="问卷工具").click()
    page.wait_for_timeout(1500)
    os.makedirs(EV, exist_ok=True)

    def output():
        return page.locator("[data-fb-output]").inner_text()

    # 1. Markdown 报告
    with page.expect_download(timeout=60000) as dl:
        page.get_by_text("生成 Markdown 报告", exact=True).click()
    report = os.path.join(EV, "report.md")
    dl.value.save_as(report)
    text = open(report, encoding="utf-8").read()
    print("报告含问卷名:", "客户满意度调查" in text)
    print("报告含回复数:", "2" in text)
    print("报告含开放题答案:", "界面清爽" in text)

    # 2. 问卷体检
    page.get_by_text("问卷体检", exact=True).click()
    page.wait_for_timeout(4000)
    health = output()
    print("体检通过:", "体检通过" in health, "|", health.splitlines()[0][:80])

    # 3. 导出问卷 JSON
    with page.expect_download(timeout=60000) as dl:
        page.get_by_text("导出当前问卷 JSON", exact=True).click()
    survey_json = os.path.join(EV, "survey.json")
    dl.value.save_as(survey_json)
    data = json.load(open(survey_json, encoding="utf-8"))
    survey = data.get("survey", {})
    questions = [el for block in survey.get("blocks", []) for el in block.get("elements", [])]
    print("JSON 含 3 道题:", len(questions) == 3, "name:", survey.get("name"))

    # 4. 导入问卷 JSON
    page.locator("[data-fb-import]").fill(json.dumps(data, ensure_ascii=False))
    page.get_by_text("从 JSON 导入问卷", exact=True).click()
    page.wait_for_timeout(6000)
    imported = json.loads(output())
    print("导入成功:", bool(imported.get("surveyId")), "name:", imported.get("name"))
    page.screenshot(path=os.path.join(EV, "01_import_and_health.png"), full_page=True)

    # 5. 答卷关键词搜索
    page.locator("[data-fb-search]").fill("导出")
    page.get_by_text("搜索答卷", exact=True).click()
    page.wait_for_timeout(4000)
    hits = output()
    print("搜索命中:", "客户满意度调查" in hits and "导出 CSV" in hits)
    page.screenshot(path=os.path.join(EV, "02_search.png"), full_page=True)

    print("IMPORTED_SID:", imported.get("surveyId"))
    browser.close()

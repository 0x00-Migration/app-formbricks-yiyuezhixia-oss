"""从空数据库开始跑完五条核心功能，并把截图写进交付审查目录。

运行前设置：$env:FB_PASSWORD="<管理员密码>"
"""
import csv
import io
import json
import os
import re
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright

BASE = "http://acde.local"
PASSWORD = os.environ["FB_PASSWORD"]
EVIDENCE = r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据"

def shot(page, rel):
    path = os.path.join(EVIDENCE, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    page.screenshot(path=path, full_page=True)
    print("screenshot:", path)

def login(page):
    page.goto(BASE + "/auth/login", wait_until="domcontentloaded", timeout=120000)
    page.wait_for_timeout(1500)
    if not page.locator("input[type=email]").count():
        page.get_by_role("button", name="使用邮箱登录").click()
        page.wait_for_timeout(800)
    page.locator("input[type=email]").fill("admin@example.com")
    page.locator("input[type=password]").fill(PASSWORD)
    page.locator("button[type=submit]").click()
    page.wait_for_timeout(6000)

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--host-resolver-rules=MAP acde.local 127.0.0.1"])
    ctx = browser.new_context(
        viewport={"width": 1440, "height": 1000}, locale="zh-CN", accept_downloads=True
    )
    page = ctx.new_page()

    # F1 首次注册管理员
    page.goto(BASE, wait_until="domcontentloaded", timeout=120000)
    page.wait_for_timeout(1500)
    print("F1 首次打开进入:", page.url)
    page.get_by_text("开始使用", exact=True).click()
    page.wait_for_timeout(1000)
    page.get_by_test_id("signup-show-login").click()
    page.wait_for_timeout(1000)
    page.get_by_test_id("signup-name").fill("验收管理员")
    page.get_by_test_id("signup-email").fill("admin@example.com")
    page.get_by_test_id("signup-password").fill(PASSWORD)
    shot(page, r"F1_注册与建组织\截图\01_signup_form.png")
    page.get_by_test_id("signup-submit").click()
    page.wait_for_timeout(3000)
    print("F1 注册后:", page.url)

    login(page)
    if "/organization/create" in page.url:
        page.locator('input[placeholder="e.g., Acme Inc"]').fill("验收组织")
        shot(page, r"F1_注册与建组织\截图\02_create_org.png")
        page.locator("button[type=submit]").click()
        page.wait_for_timeout(5000)
    print("F1 建组织后:", page.url)
    if "/invite" in page.url:
        shot(page, r"F1_注册与建组织\截图\03_invite_page.png")
        page.get_by_role("button", name="跳过", exact=True).click()
        page.wait_for_timeout(5000)
    print("F1 进入工作区:", page.url)

    # F2 通过面板创建并发布三道题的链接问卷
    page.get_by_role("button", name="问卷工具").click()
    page.wait_for_timeout(1500)
    page.get_by_text("创建演示问卷（3 道题）", exact=True).click()
    page.wait_for_timeout(4000)
    out = page.locator("[data-fb-output]").inner_text()
    result = json.loads(out)
    sid = result["surveyId"]
    print("F2 创建问卷:", sid, result["name"])
    info = page.evaluate("async () => (await (await fetch('/__formbricks/api/overview')).json())")
    ws = info["currentWorkspaceId"]
    print("F2 工作区:", ws)
    shot(page, r"F2_建问卷并发布\截图\01_panel_created.png")

    page.goto(f"{BASE}/workspaces/{ws}/surveys/{sid}/edit", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    shot(page, r"F2_建问卷并发布\截图\02_editor_three_questions.png")
    page.goto(f"{BASE}/workspaces/{ws}/surveys", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    shot(page, r"F2_建问卷并发布\截图\03_survey_list.png")

    # F3 公开链接提交两份答卷
    responses = [("界面清爽，创建问卷很快。", "内容质量", 5), ("导出 CSV 很方便，筛选也好用。", "使用体验", 4)]
    for i, (text, choice, stars) in enumerate(responses, 1):
        rctx = browser.new_context(viewport={"width": 1000, "height": 900}, locale="zh-CN")
        rp = rctx.new_page()
        rp.goto(f"{BASE}/s/{sid}", wait_until="domcontentloaded", timeout=120000)
        rp.wait_for_timeout(3500)
        rp.locator("textarea").first.fill(text)
        rp.get_by_text(choice, exact=True).click()
        rp.locator(f'input[aria-label="Rate {stars} out of 5 stars"]').check(force=True)
        if i == 1:
            shot(rp, r"F3_公开表单提交\截图\01_form_filled.png")
        rp.get_by_role("button", name="下一步").click()
        rp.wait_for_timeout(3000)
        body = rp.inner_text("body")
        print(f"F3 第 {i} 份提交:", "谢谢" in body)
        if i == 1:
            shot(rp, r"F3_公开表单提交\截图\02_thank_you.png")
        rctx.close()

    # F4 概要 + 答卷列表
    page.goto(f"{BASE}/workspaces/{ws}/surveys/{sid}/summary", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    body = page.inner_text("body")
    print("F4 概要有 2 份完成:", "完成" in body and "2" in body)
    shot(page, r"F4_汇总与答卷列表\截图\01_summary.png")
    page.goto(f"{BASE}/workspaces/{ws}/surveys/{sid}/responses", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    print("F4 答卷页含两份答案:", "界面清爽" in page.inner_text("body"))
    shot(page, r"F4_汇总与答卷列表\截图\02_responses.png")

    # F5 筛选 + 导出过滤 CSV
    page.goto(f"{BASE}/workspaces/{ws}/surveys/{sid}/summary", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    page.get_by_role("button", name="筛选").click(); page.wait_for_timeout(1000)
    page.get_by_text(re.compile("添加.*过滤器")).click(); page.wait_for_timeout(1000)
    page.get_by_role("combobox").nth(2).click(); page.wait_for_timeout(800)
    page.get_by_role("option", name="你最喜欢的部分是什么？").click(); page.wait_for_timeout(1500)
    page.get_by_role("button").filter(has_text=re.compile("^选择\\.\\.\\.$")).first.click(); page.wait_for_timeout(1000)
    page.get_by_role("option", name="内容质量").click(); page.wait_for_timeout(800)
    page.get_by_text(re.compile("应用.*筛选")).click(); page.wait_for_timeout(3500)
    filtered = page.inner_text("body")
    print("F5 筛选后只剩 1 份:", "界面清爽" in filtered and "导出 CSV 很方便" not in filtered)
    shot(page, r"F5_筛选与CSV导出\截图\01_filter_applied.png")
    page.get_by_role("button", name="下载").click(); page.wait_for_timeout(1000)
    with page.expect_download(timeout=60000) as dl:
        page.get_by_text(re.compile("过滤.*CSV")).click()
    dest = os.path.join(EVIDENCE, r"F5_筛选与CSV导出\filtered-responses.csv")
    dl.value.save_as(dest)
    with open(dest, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    print("F5 CSV 数据行数:", len(rows) - 1)
    print("F5 CSV 目标答案:", rows[1][12])

    print("SID:", sid)
    print("WS:", ws)
    browser.close()

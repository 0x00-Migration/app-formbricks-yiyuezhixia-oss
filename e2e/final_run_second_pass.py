"""核心功能第二遍：登录后重建一份问卷，提交两份答卷，看概要、筛选、导出 CSV。

第一遍（含首次注册）见 final_run.py。运行前设置：
  $env:FB_PASSWORD="<管理员密码>"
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
EVIDENCE = r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据\P5_干净容器整包复跑"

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
    print("第二遍登录:", page.url)

    page.get_by_role("button", name="问卷工具").click()
    page.wait_for_timeout(1500)
    page.get_by_text("创建演示问卷（3 道题）", exact=True).click()
    page.wait_for_timeout(4000)
    result = json.loads(page.locator("[data-fb-output]").inner_text())
    sid = result["surveyId"]
    info = page.evaluate("async () => (await (await fetch('/__formbricks/api/overview')).json())")
    ws = info["currentWorkspaceId"]
    print("第二遍创建问卷:", sid, result["name"])

    responses = [("第二遍答卷一，页面稳定。", "内容质量", 5), ("第二遍答卷二，导出正常。", "使用体验", 4)]
    for i, (text, choice, stars) in enumerate(responses, 1):
        rctx = browser.new_context(viewport={"width": 1000, "height": 900}, locale="zh-CN")
        rp = rctx.new_page()
        rp.goto(f"{BASE}/s/{sid}", wait_until="domcontentloaded", timeout=120000)
        rp.wait_for_timeout(3500)
        rp.locator("textarea").first.fill(text)
        rp.get_by_text(choice, exact=True).click()
        rp.locator(f'input[aria-label="Rate {stars} out of 5 stars"]').check(force=True)
        rp.get_by_role("button", name="下一步").click()
        rp.wait_for_timeout(3000)
        print(f"第二遍第 {i} 份提交:", "谢谢" in rp.inner_text("body"))
        rctx.close()

    page.goto(f"{BASE}/workspaces/{ws}/surveys/{sid}/summary", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    body = page.inner_text("body")
    print("第二遍概要有 2 份完成:", "完成" in body and "2" in body)
    os.makedirs(EVIDENCE + r"\截图", exist_ok=True)
    page.screenshot(path=EVIDENCE + r"\截图\01_second_pass_summary.png", full_page=True)

    page.get_by_role("button", name="筛选").click()
    page.wait_for_timeout(1000)
    page.get_by_text(re.compile("添加.*过滤器")).click()
    page.wait_for_timeout(1000)
    page.get_by_role("combobox").nth(2).click()
    page.wait_for_timeout(800)
    page.get_by_role("option", name="你最喜欢的部分是什么？").click()
    page.wait_for_timeout(1500)
    page.get_by_role("button").filter(has_text=re.compile("^选择\\.\\.\\.$")).first.click()
    page.wait_for_timeout(1000)
    page.get_by_role("option", name="内容质量").click()
    page.wait_for_timeout(800)
    page.get_by_text(re.compile("应用.*筛选")).click()
    page.wait_for_timeout(3500)
    filtered = page.inner_text("body")
    print("第二遍筛选后只剩 1 份:", "第二遍答卷一" in filtered and "第二遍答卷二" not in filtered)
    page.screenshot(path=EVIDENCE + r"\截图\02_second_pass_filtered.png", full_page=True)

    page.get_by_role("button", name="下载").click()
    page.wait_for_timeout(1000)
    with page.expect_download(timeout=60000) as dl:
        page.get_by_text(re.compile("过滤.*CSV")).click()
    dest = os.path.join(EVIDENCE, "second-pass-filtered.csv")
    dl.value.save_as(dest)
    with open(dest, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    print("第二遍 CSV 数据行数:", len(rows) - 1)
    print("第二遍 CSV 目标答案:", rows[1][12])
    print("SECOND_SID:", sid)
    print("SECOND_WS:", ws)
    browser.close()

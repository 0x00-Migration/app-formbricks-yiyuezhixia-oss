"""Formbricks 迁移版自测：概要统计 + 筛选 + 过滤 CSV 导出 + 无障碍检查。

用法（PowerShell）：
  $env:FB_BASE="http://acde.local"; $env:FB_EMAIL="admin@example.com"
  $env:FB_PASSWORD="<管理员密码>"; $env:FB_WS="<工作区ID>"; $env:FB_SID="<问卷ID>"
  python e2e/verify.py
"""
import csv
import io
import os
import re
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright

BASE = os.environ.get("FB_BASE", "http://acde.local")
EMAIL = os.environ.get("FB_EMAIL", "admin@example.com")
PASSWORD = os.environ.get("FB_PASSWORD", "")
WS = os.environ.get("FB_WS", "")
SID = os.environ.get("FB_SID", "")
EV = os.environ.get(
    "FB_EV",
    r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据\P4_面板与actions",
)
OUT = os.environ.get("FB_OUT", os.path.join(EV, "verify-filtered.csv"))
os.makedirs(EV, exist_ok=True)


def login(page):
    page.goto(BASE + "/auth/login", wait_until="domcontentloaded", timeout=120000)
    page.wait_for_timeout(1500)
    if not page.locator("input[type=email]").count():
        page.get_by_role("button", name="使用邮箱登录").click()
        page.wait_for_timeout(800)
    page.locator("input[type=email]").fill(EMAIL)
    page.locator("input[type=password]").fill(PASSWORD)
    page.locator("button[type=submit]").click()
    page.wait_for_timeout(5000)


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--host-resolver-rules=MAP acde.local 127.0.0.1"])
    ctx = browser.new_context(
        viewport={"width": 1440, "height": 1000}, locale="zh-CN", accept_downloads=True
    )
    page = ctx.new_page()
    login(page)

    page.goto(f"{BASE}/workspaces/{WS}/surveys/{SID}/summary", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    print("概要已加载:", "完成" in page.inner_text("body"))
    page.screenshot(path=os.path.join(EV, "verify-summary.png"), full_page=True)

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
    print("筛选后只剩匹配答卷:", "界面清爽" in filtered and "导出 CSV 很方便" not in filtered)
    page.screenshot(path=os.path.join(EV, "verify-filtered.png"), full_page=True)

    page.get_by_role("button", name="下载").click()
    page.wait_for_timeout(1000)
    with page.expect_download(timeout=60000) as dl:
        page.get_by_text(re.compile("过滤.*CSV")).click()
    dl.value.save_as(OUT)
    with open(OUT, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    print("CSV 数据行数:", len(rows) - 1)
    print("CSV 含目标答案:", "界面清爽" in rows[1][12])

    unnamed = page.evaluate(
        """() => [...document.querySelectorAll('button')]
      .filter(el => el.getBoundingClientRect().height > 0)
      .filter(el => !((el.innerText || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title'))).length"""
    )
    print("无名字的可见按钮数:", unnamed)
    browser.close()

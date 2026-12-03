"""重启后持久化自测：登录后确认问卷与两份答卷仍在，并截图。

用法（PowerShell）：
  $env:FB_PASSWORD="<管理员密码>"; $env:FB_WS="<工作区ID>"; $env:FB_SID="<问卷ID>"
  python e2e/persist_check.py
"""
import io
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright

BASE = os.environ.get("FB_BASE", "http://acde.local")
PASSWORD = os.environ["FB_PASSWORD"]
WS = os.environ["FB_WS"]
SID = os.environ["FB_SID"]
EV = os.environ.get(
    "FB_EV",
    r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据\P1_重启持久化\截图",
)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--host-resolver-rules=MAP acde.local 127.0.0.1"])
    ctx = b.new_context(viewport={"width": 1440, "height": 1000}, locale="zh-CN")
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
    print("after login:", page.url)
    page.goto(f"{BASE}/workspaces/{WS}/surveys/{SID}/summary", wait_until="domcontentloaded")
    page.wait_for_timeout(5000)
    body = page.inner_text("body")
    print("survey present:", "客户满意度调查" in body)
    print("answer1 count:", body.count("界面清爽"), "answer2 count:", body.count("导出 CSV 很方便"))
    print("completed:", "完成" in body)
    os.makedirs(EV, exist_ok=True)
    page.screenshot(path=EV + r"\01_after_restart_summary.png", full_page=True)
    page.goto(f"{BASE}/workspaces/{WS}/surveys/{SID}/responses", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    print("responses page ok:", "界面清爽" in page.inner_text("body"))
    page.screenshot(path=EV + r"\02_after_restart_responses.png", full_page=True)
    b.close()

"""截取右下面板展开状态，作为“总管能操作”的证据。

用法（PowerShell）：
  $env:FB_PASSWORD="<管理员密码>"; $env:FB_WS="<工作区ID>"
  python e2e/panel_shot.py
"""
import io
import os
import sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright

BASE = os.environ.get("FB_BASE", "http://acde.local")
PASSWORD = os.environ["FB_PASSWORD"]
WS = os.environ["FB_WS"]
OUT = os.environ.get(
    "FB_OUT",
    r"D:\ai_biancheng\迁移挑战赛\交付审查\Formbricks\02_测试证据\P4_面板与actions\截图\01_panel_open.png",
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
    page.goto(f"{BASE}/workspaces/{WS}/surveys", wait_until="domcontentloaded")
    page.wait_for_timeout(4000)
    page.get_by_role("button", name="问卷工具").click()
    page.wait_for_timeout(1200)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    page.screenshot(path=OUT, full_page=True)
    print("saved:", OUT)
    print("panel visible:", page.locator("#fb-panel").is_visible())
    print("panel buttons:", page.locator("#fb-panel button[data-act]").count())
    b.close()

import sys, io, os, json
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from playwright.sync_api import sync_playwright
BASE="http://acde.local"
with sync_playwright() as p:
    b=p.chromium.launch(args=["--host-resolver-rules=MAP acde.local 127.0.0.1"])
    ctx=b.new_context(viewport={"width":1200,"height":900},locale="zh-CN")
    ctx.add_init_script("""window.__handlers={};window.acde={actions:{handle(name,fn){window.__handlers[name]=fn}}};""")
    page=ctx.new_page()
    page.goto(BASE+"/auth/login", wait_until="domcontentloaded", timeout=120000); page.wait_for_timeout(2000)
    if not page.locator('input[type=email]').count():
        page.get_by_role("button", name="使用邮箱登录").click(); page.wait_for_timeout(800)
    page.locator('input[type=email]').fill("admin@example.com")
    page.locator('input[type=password]').fill(os.environ["FB_PASSWORD"])
    page.locator('button[type=submit]').click(); page.wait_for_timeout(6000)
    names=page.evaluate("Object.keys(window.__handlers)")
    print("REGISTERED:", names)
    created=page.evaluate("() => window.__handlers.create_survey({name:'总管调用测试'})")
    print("CREATE:", json.dumps(created, ensure_ascii=False))
    sid=created["output"]["surveyId"]
    submitted=page.evaluate("(sid) => window.__handlers.submit_response({surveyId:sid, answers:{'1':'总管提交的答案','2':'内容质量','3':5}})", sid)
    print("SUBMIT:", json.dumps(submitted, ensure_ascii=False)[:400])
    exported=page.evaluate("(sid) => window.__handlers.export_responses_csv({surveyId:sid})", sid)
    out=exported.get("output",{})
    print("EXPORT ok:", exported.get("ok"), "rows:", out.get("rows"), "has answer:", "总管提交的答案" in out.get("csv",""))
    print("SID:", sid)
    b.close()

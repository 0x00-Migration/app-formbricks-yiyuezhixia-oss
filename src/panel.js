(() => {
  if (window.__formbricksPanelInstalled) return
  window.__formbricksPanelInstalled = true

  const state = { surveyId: '', workspaceId: '', busy: false }

  const style = document.createElement('style')
  style.textContent = `
    [data-formbricks-panel] {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483000;
      font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
      color: #1f2328;
    }
    [data-formbricks-panel] * { box-sizing: border-box; }
    [data-formbricks-panel] .fb-toggle {
      padding: 7px 12px;
      border: 1px solid #c7d2fe;
      border-radius: 8px;
      background: #eef2ff;
      color: #3730a3;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 18px rgb(49 46 129 / 18%);
    }
    [data-formbricks-panel] .fb-panel {
      width: 340px;
      max-height: 76vh;
      overflow: auto;
      margin-bottom: 8px;
      padding: 12px;
      border: 1px solid #d0d5dd;
      border-radius: 10px;
      background: #fff;
      box-shadow: 0 12px 40px rgb(16 24 40 / 22%);
    }
    [data-formbricks-panel] h2 {
      margin: 0 0 6px;
      font-size: 14px;
      line-height: 1.3;
    }
    [data-formbricks-panel] p {
      margin: 0 0 8px;
      color: #667085;
      font-size: 12px;
    }
    [data-formbricks-panel] button {
      display: block;
      width: 100%;
      margin: 4px 0;
      padding: 6px 9px;
      border: 1px solid #d0d5dd;
      border-radius: 7px;
      background: #fff;
      color: #1f2328;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    [data-formbricks-panel] button:hover { background: #f5f8ff; }
    [data-formbricks-panel] button:disabled { opacity: .55; cursor: progress; }
    [data-formbricks-panel] .fb-row { display: flex; gap: 6px; }
    [data-formbricks-panel] .fb-row button { flex: 1; }
    [data-formbricks-panel] label {
      display: block;
      margin: 8px 0 2px;
      font-weight: 600;
      font-size: 12px;
    }
    [data-formbricks-panel] input,
    [data-formbricks-panel] textarea {
      width: 100%;
      padding: 6px 8px;
      border: 1px solid #d0d5dd;
      border-radius: 7px;
      background: #fff;
      color: #1f2328;
      font: inherit;
    }
    [data-formbricks-panel] textarea { min-height: 54px; resize: vertical; }
    [data-formbricks-panel] pre {
      margin: 8px 0 0;
      padding: 8px;
      max-height: 190px;
      overflow: auto;
      border-radius: 7px;
      background: #f8fafc;
      color: #344054;
      font: 11px/1.45 ui-monospace, SFMono-Regular, Consolas, monospace;
      white-space: pre-wrap;
      word-break: break-word;
    }
    [data-formbricks-panel] .fb-hint { color: #667085; font-size: 11px; }
    @media (prefers-color-scheme: dark) {
      [data-formbricks-panel] { color: #e6edf3; }
      [data-formbricks-panel] .fb-toggle { background: #1f2937; border-color: #374151; color: #c7d2fe; }
      [data-formbricks-panel] .fb-panel { background: #161b22; border-color: #30363d; }
      [data-formbricks-panel] p, [data-formbricks-panel] .fb-hint { color: #9aa4af; }
      [data-formbricks-panel] button { background: #0d1117; border-color: #30363d; color: #e6edf3; }
      [data-formbricks-panel] button:hover { background: #1f2937; }
      [data-formbricks-panel] input, [data-formbricks-panel] textarea, [data-formbricks-panel] select { background: #0d1117; border-color: #30363d; color: #e6edf3; }
      [data-formbricks-panel] pre { background: #0d1117; color: #c9d1d9; }
    }
  `
  document.head.appendChild(style)

  const root = document.createElement('div')
  root.setAttribute('data-formbricks-panel', '')
  root.innerHTML = `
    <section class="fb-panel" id="fb-panel" aria-label="Formbricks 问卷工具" hidden>
      <h2>Formbricks 问卷工具</h2>
      <p data-fb-status>正在读取问卷…</p>
      <div class="fb-row">
        <button type="button" data-act="open-window">打开问卷填写页</button>
        <button type="button" data-act="open-here">在当前窗口打开</button>
      </div>
      <div class="fb-row">
        <button type="button" data-act="open-surveys">打开调查列表</button>
        <button type="button" data-act="open-summary">打开概要</button>
      </div>
      <button type="button" data-act="open-responses">打开答卷列表</button>
      <button type="button" data-act="create">创建演示问卷（3 道题）</button>
      <button type="button" data-act="seed">提交两份演示答卷</button>
      <button type="button" data-act="csv">导出全部答卷 CSV</button>
      <label for="fb-filter-q">按题筛选并导出 CSV</label>
      <div class="fb-row">
        <select id="fb-filter-q" data-fb-filter-question>
          <option value="">全部题目</option>
          <option value="1">第 1 题</option>
          <option value="2">第 2 题</option>
          <option value="3">第 3 题</option>
        </select>
        <input id="fb-filter" data-fb-filter type="search" placeholder="答案包含…">
      </div>
      <button type="button" data-act="filtered-csv">筛选并导出 CSV</button>
      <button type="button" data-act="report">生成 Markdown 报告</button>
      <button type="button" data-act="health">问卷体检</button>
      <button type="button" data-act="export-json">导出当前问卷 JSON</button>
      <label for="fb-import">导入问卷 JSON</label>
      <textarea id="fb-import" data-fb-import placeholder="粘贴导出的 JSON，然后点下面的按钮"></textarea>
      <button type="button" data-act="import">从 JSON 导入问卷</button>
      <label for="fb-search">搜索答卷关键词</label>
      <input id="fb-search" data-fb-search type="search" placeholder="例如：导出、满意度">
      <button type="button" data-act="search">搜索答卷</button>
      <pre data-fb-output aria-live="polite">准备就绪。</pre>
    </section>
    <button type="button" class="fb-toggle" data-fb-toggle aria-expanded="false" aria-controls="fb-panel">问卷工具</button>
  `
  document.body.appendChild(root)

  const panel = root.querySelector('#fb-panel')
  const toggle = root.querySelector('[data-fb-toggle]')
  const status = root.querySelector('[data-fb-status]')
  const output = root.querySelector('[data-fb-output]')
  const importBox = root.querySelector('[data-fb-import]')
  const searchBox = root.querySelector('[data-fb-search]')
  const filterBox = root.querySelector('[data-fb-filter]')
  const filterQuestion = root.querySelector('[data-fb-filter-question]')

  toggle.addEventListener('click', () => {
    const opening = panel.hidden
    panel.hidden = !opening
    toggle.setAttribute('aria-expanded', String(opening))
    if (opening) void refreshOverview()
  })

  function show(value) {
    output.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  }

  function setBusy(busy) {
    state.busy = busy
    for (const button of root.querySelectorAll('button[data-act]')) button.disabled = busy
  }

  async function api(path, options) {
    const response = await fetch(path, { cache: 'no-store', ...options })
    const text = await response.text()
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = { error: { message: text.slice(0, 300) } }
    }
    if (!response.ok) {
      const message = body?.error?.message || body?.error || body?.detail || `HTTP ${response.status}`
      throw new Error(typeof message === 'string' ? message : JSON.stringify(message))
    }
    return body
  }

  async function loadOverview() {
    return api('/__formbricks/api/overview')
  }

  async function refreshOverview() {
    try {
      const data = await loadOverview()
      state.surveyId = data.latestSurveyId || ''
      state.workspaceId = data.currentWorkspaceId || data.workspaces?.[0]?.id || ''
      const latest = (data.surveys || [])[0]
      status.textContent = latest
        ? `当前问卷：${latest.name}（${latest.status}，${latest.block_count || 0} 块）`
        : '还没有问卷。可以点“创建演示问卷（3 道题）”。'
    } catch (error) {
      status.textContent = `读取失败：${error.message}`
    }
  }

  async function callAction(name, args) {
    const body = await api('/__formbricks/api/action', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, args: args || {} }),
    })
    return body?.result
  }

  async function ensureSurvey() {
    if (state.surveyId) return state.surveyId
    const data = await loadOverview()
    state.surveyId = data.latestSurveyId || ''
    state.workspaceId = data.currentWorkspaceId || data.workspaces?.[0]?.id || ''
    if (state.surveyId) return state.surveyId
    const created = await callAction('create_survey', { name: '演示问卷' })
    state.surveyId = created.surveyId
    return state.surveyId
  }

  async function openPage(kind) {
    const id = await ensureSurvey()
    if (!state.workspaceId) throw new Error('还没有工作区，请先完成注册引导')
    const base = `/workspaces/${encodeURIComponent(state.workspaceId)}/surveys`
    if (kind === 'surveys') location.href = base
    else if (kind === 'summary') location.href = `${base}/${encodeURIComponent(id)}/summary`
    else location.href = `${base}/${encodeURIComponent(id)}/responses`
  }

  async function openSurvey(newWindow) {
    const id = await ensureSurvey()
    const url = `/s/${encodeURIComponent(id)}`
    if (newWindow) {
      try {
        const mod = await import('acde:open')
        const open = mod.open || mod.default
        if (typeof open === 'function') {
          await open('formbricks', { kind: 'survey', id }, { newWindow: true, size: [900, 680] })
          return
        }
      } catch {
        // Not in the desktop shell: fall back to this window.
      }
    }
    location.href = url
  }

  async function saveBlob(name, blob) {
    try {
      const response = await fetch('/__formbricks/api/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, content: await blob.text() }),
      })
      if (!response.ok) return false
      const body = await response.json()
      if (!body?.ok) return false
      show(`已保存到下载文件夹：${body.name || name}`)
      return true
    } catch {
      return false
    }
  }

  async function download(path, fallbackName) {
    const response = await fetch(path, { cache: 'no-store' })
    if (!response.ok) {
      const text = await response.text()
      throw new Error(text.slice(0, 300) || `HTTP ${response.status}`)
    }
    const disposition = response.headers.get('content-disposition') || ''
    const match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
    const name = match ? decodeURIComponent(match[1]) : fallbackName
    const blob = await response.blob()
    if (await saveBlob(name, blob)) return name
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = name
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(link.href)
    return name
  }

  root.addEventListener('click', async (event) => {
    const button = event.target.closest('button[data-act]')
    if (!button || state.busy) return
    const act = button.dataset.act
    setBusy(true)
    try {
      if (act === 'open-window') {
        await openSurvey(true)
      } else if (act === 'open-here') {
        await openSurvey(false)
      } else if (act === 'open-surveys') {
        await openPage('surveys')
      } else if (act === 'open-summary') {
        await openPage('summary')
      } else if (act === 'open-responses') {
        await openPage('responses')
      } else if (act === 'create') {
        const result = await callAction('create_survey', { name: '客户满意度调查' })
        state.surveyId = result.surveyId
        show(result)
        status.textContent = `已创建：${result.name}`
      } else if (act === 'seed') {
        const id = await ensureSurvey()
        const body = await api('/__formbricks/api/demo-responses', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ surveyId: id, count: 2 }),
        })
        show(body.result)
        status.textContent = '已提交 2 份演示答卷。'
      } else if (act === 'csv') {
        const id = await ensureSurvey()
        const name = await download(`/__formbricks/api/export/responses.csv?id=${encodeURIComponent(id)}`, 'responses.csv')
        show(`已导出：${name}`)
      } else if (act === 'filtered-csv') {
        const keyword = filterBox.value.trim()
        if (!keyword) throw new Error('请先输入筛选关键词')
        const id = await ensureSurvey()
        const question = filterQuestion.value
        const query = new URLSearchParams({ id, q: keyword })
        if (question) query.set('question', question)
        const name = await download(`/__formbricks/api/export/responses.csv?${query.toString()}`, 'filtered-responses.csv')
        show(`已导出筛选结果：${name}`)
      } else if (act === 'report') {
        const id = await ensureSurvey()
        const name = await download(`/__formbricks/api/report?id=${encodeURIComponent(id)}`, 'report.md')
        show(`已导出：${name}`)
      } else if (act === 'health') {
        const report = await api('/__formbricks/api/health')
        if (!report.issues.length) {
          show(`体检通过：${report.total} 份问卷没有发现问题。`)
        } else {
          show(report.issues.map((issue) => `[${issue.level}] ${issue.name}：${issue.message}`).join('\n'))
        }
      } else if (act === 'export-json') {
        const id = await ensureSurvey()
        const name = await download(`/__formbricks/api/export/survey?id=${encodeURIComponent(id)}`, 'survey.json')
        show(`已导出：${name}`)
      } else if (act === 'import') {
        const text = importBox.value.trim()
        if (!text) throw new Error('请先粘贴问卷 JSON')
        const body = await api('/__formbricks/api/import/survey', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ data: JSON.parse(text) }),
        })
        state.surveyId = body.result.surveyId
        show(body.result)
        status.textContent = `已导入：${body.result.name}`
      } else if (act === 'search') {
        const keyword = searchBox.value.trim()
        if (!keyword) throw new Error('请输入关键词')
        const result = await api(`/__formbricks/api/search?q=${encodeURIComponent(keyword)}`)
        if (!result.count) {
          show(`没有找到包含“${keyword}”的答卷。`)
        } else {
          show(result.matches.map((item) => `${item.surveyName} / ${item.question}\n${item.snippet}`).join('\n\n'))
        }
      }
    } catch (error) {
      show(`操作失败：${error.message}`)
    } finally {
      setBusy(false)
    }
  })

  function actionHandler(name) {
    return async (args) => {
      try {
        return { ok: true, output: await callAction(name, args || {}) }
      } catch (error) {
        return { error: { code: 'failed', message: error?.message || String(error) } }
      }
    }
  }

  async function registerActions() {
    if (location.pathname.startsWith('/s/')) return
    if (window.__formbricksActionsRegistered) return
    let actions = window.acde && window.acde.actions
    if (!actions || typeof actions.handle !== 'function') {
      try {
        actions = (await import('acde:actions')).actions
      } catch {
        return
      }
    }
    if (!actions || typeof actions.handle !== 'function') return
    window.__formbricksActionsRegistered = true
    actions.handle('create_survey', actionHandler('create_survey'))
    actions.handle('submit_response', actionHandler('submit_response'))
    actions.handle('export_responses_csv', actionHandler('export_responses_csv'))
  }

  const ariaHints = [
    [/sign-?in|log-?in/i, '登录'],
    [/sign-?up|register/i, '注册'],
    [/continue/i, '继续'],
    [/skip/i, '跳过'],
    [/share/i, '分享'],
    [/preview/i, '预览'],
    [/publish/i, '发布'],
    [/setting/i, '设置'],
    [/download/i, '下载'],
    [/export/i, '导出'],
    [/filter/i, '筛选'],
    [/search/i, '搜索'],
    [/add/i, '添加'],
    [/create/i, '创建'],
    [/delete/i, '删除'],
    [/close/i, '关闭'],
    [/copy/i, '复制'],
    [/more|option|menu/i, '更多选项'],
    [/monitor|desktop|laptop/i, '桌面预览'],
    [/smartphone|mobile|phone/i, '移动端预览'],
    [/chevron|arrow|caret/i, '展开或收起'],
  ]

  function guessLabel(button) {
    const raw = [
      button.getAttribute('data-testid'),
      button.getAttribute('title'),
      button.getAttribute('name'),
      button.id,
      button.querySelector('svg')?.getAttribute('class'),
    ]
      .filter(Boolean)
      .join(' ')
    for (const [pattern, label] of ariaHints) {
      if (pattern.test(raw)) return label
    }
    if (button.type === 'submit') {
      if (location.pathname.includes('/auth/login')) return '登录'
      if (location.pathname.includes('signup')) return '注册'
      return '提交'
    }
    const icon = button.querySelector('svg')?.getAttribute('class') || ''
    const named = icon.match(/lucide-([a-z0-9-]+)/)
    if (named) return named[1]
    return ''
  }

  function nearestText(element, maxLength = 60) {
    let node = element
    for (let depth = 0; depth < 4 && node; depth++) {
      node = node.parentElement
      if (!node) break
      const text = (node.innerText || '').replace(/\s+/g, ' ').trim()
      if (text && text.length <= maxLength) return text
    }
    return ''
  }

  function enhanceAccessibility() {
    for (const button of document.querySelectorAll('button, [role="button"]')) {
      const text = (button.innerText || '').replace(/\s+/g, ' ').trim()
      if (text || button.getAttribute('aria-label') || button.getAttribute('aria-labelledby')) continue
      const label = guessLabel(button) || nearestText(button)
      if (!label) continue
      button.setAttribute('aria-label', label)
      if (!button.getAttribute('title')) button.setAttribute('title', label)
    }
    for (const control of document.querySelectorAll('[role="switch"], [role="checkbox"]')) {
      if ((control.innerText || '').trim()) continue
      if (control.getAttribute('aria-label') || control.getAttribute('aria-labelledby')) continue
      const label = nearestText(control)
      if (label) control.setAttribute('aria-label', label)
    }
  }

  async function listenForRequests() {
    try {
      const mod = await import('acde:window')
      const win = mod.window || mod.default
      if (win && typeof win.on === 'function') {
        win.on('request', (request) => {
          if (request && request.kind === 'survey' && request.id) {
            location.href = `/s/${encodeURIComponent(request.id)}`
          }
        })
      }
    } catch {
      // Requests are optional outside the desktop shell.
    }
  }
  void listenForRequests()

  void registerActions()
  setInterval(() => void registerActions(), 1000)
  enhanceAccessibility()
  new MutationObserver(enhanceAccessibility).observe(document.documentElement, { childList: true, subtree: true })

  const nativeClick = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    try {
      const href = typeof this.href === 'string' ? this.href : ''
      if (this.download && href.startsWith('blob:')) {
        const name = this.download
        fetch(href)
          .then((response) => response.blob())
          .then((blob) => saveBlob(name, blob))
          .then((saved) => {
            if (!saved) nativeClick.call(this)
          })
          .catch(() => nativeClick.call(this))
        return
      }
    } catch {
      // Fall through to the original click.
    }
    return nativeClick.call(this)
  }

  void refreshOverview()
})()

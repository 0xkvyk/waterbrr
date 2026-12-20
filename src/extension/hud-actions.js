void function initWaterbrrHudActions(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  function createUndoManager() {
    let state = null

    function armPreTrim(rawText) {
      if (typeof rawText !== 'string' || !rawText.trim()) {
        return false
      }
      state = {
        originalText: rawText,
        trimmedText: null,
        armedAt: Date.now(),
        committed: false
      }
      return true
    }

    function commitPostTrim(currentText) {
      if (!state || typeof currentText !== 'string') {
        return false
      }
      if (currentText === state.originalText || !currentText.trim()) {
        return false
      }
      state.trimmedText = currentText
      state.committed = true
      return true
    }

    function setDirectUndo(originalText, currentText) {
      if (typeof originalText !== 'string') {
        return false
      }
      state = {
        originalText,
        trimmedText: typeof currentText === 'string' ? currentText : '',
        armedAt: Date.now(),
        committed: true
      }
      return true
    }

    function canUndo(currentEditorText) {
      if (!state || !state.committed) {
        return false
      }
      if (typeof currentEditorText === 'string' && state.trimmedText !== null) {
        if (currentEditorText.trim() === '' && state.trimmedText.trim() !== '') {
          state = null
          return false
        }
      }
      return true
    }

    function popUndo() {
      if (!state || !state.committed) {
        return null
      }
      const restored = state.originalText
      state = null
      return restored
    }

    function clear() {
      state = null
    }

    return {
      armPreTrim,
      commitPostTrim,
      setDirectUndo,
      canUndo,
      popUndo,
      clear
    }
  }

  const undoManager = createUndoManager()
  root.Waterbrr.undoManager = undoManager
  root.Waterbrr.createUndoManager = createUndoManager

  if (typeof document === 'undefined' || root._wbHudV070Mounted) {
    return
  }
  root._wbHudV070Mounted = true

  const PENDING_KEY = '_wb_pending_chrysalis_v070'

  function findActiveEditor() {
    const wb = root.Waterbrr || {}
    if (wb.adapters) {
      if (typeof wb.adapters.findEditor === 'function') {
        const ed = wb.adapters.findEditor()
        if (ed) {
          return ed
        }
      }
      if (typeof wb.adapters.getEditor === 'function') {
        const ed = wb.adapters.getEditor()
        if (ed) {
          return ed
        }
      }
    }
    return document.querySelector('#prompt-textarea, div.ProseMirror[contenteditable="true"], div.ql-editor[contenteditable="true"], textarea')
  }

  function readEditorText(el) {
    const target = el || findActiveEditor()
    if (!target) {
      return ''
    }
    const wb = root.Waterbrr || {}
    if (wb.adapters && typeof wb.adapters.readText === 'function') {
      try {
        const val = wb.adapters.readText(target)
        if (typeof val === 'string') {
          return val
        }
      } catch (e) {}
    }
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
      return target.value || ''
    }
    return target.innerText || target.textContent || ''
  }

  function writeEditorText(newText) {
    const target = findActiveEditor()
    if (!target) {
      return false
    }
    const wb = root.Waterbrr || {}
    if (wb.adapters) {
      const writerNames = ['writeText', 'setText', 'replaceText', 'setEditorText']
      for (const fnName of writerNames) {
        if (typeof wb.adapters[fnName] === 'function') {
          try {
            wb.adapters[fnName](target, newText)
            return true
          } catch (e) {}
        }
      }
    }
    target.focus()
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') {
      target.value = newText
      target.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    }
    const lines = String(newText).split('\n')
    while (target.firstChild) {
      target.removeChild(target.firstChild)
    }
    for (const ln of lines) {
      const p = document.createElement('p')
      if (ln) {
        p.textContent = ln
      } else {
        p.appendChild(document.createElement('br'))
      }
      target.appendChild(p)
    }
    target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: newText }))
    return true
  }

  function locateWaterbrrPill() {
    const roots = [document].concat(root._wbShadowRoots || [])
    for (const r of roots) {
      if (!r || typeof r.querySelectorAll !== 'function') {
        continue
      }
      const candidates = r.querySelectorAll('button, div, span')
      let i = 0
      while (i < candidates.length) {
        const el = candidates[i]
        if (el.id !== 'wb-v070-bar' && !el.closest('#wb-v070-bar')) {
          const txt = String(el.textContent || '').trim()
          if (txt.startsWith('waterbrr') && txt.length < 64 && el.children.length <= 4) {
            const rect = el.getBoundingClientRect()
            if (rect.width > 30 && rect.height > 14 && rect.height < 60) {
              return el
            }
          }
        }
        i += 1
      }
    }
    return null
  }

  const bar = document.createElement('div')
  bar.id = 'wb-v070-bar'
  Object.assign(bar.style, {
    position: 'fixed',
    zIndex: '2147483646',
    display: 'none',
    alignItems: 'center',
    gap: '6px',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '12px',
    pointerEvents: 'auto'
  })

  function styleChip(btn, bg, border, fg) {
    Object.assign(btn.style, {
      display: 'none',
      alignItems: 'center',
      gap: '4px',
      padding: '4px 9px',
      borderRadius: '999px',
      border: '1px solid ' + border,
      backgroundColor: bg,
      color: fg,
      fontSize: '11.5px',
      fontWeight: '600',
      lineHeight: '1.2',
      cursor: 'pointer',
      boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
      userSelect: 'none',
      whiteSpace: 'nowrap'
    })
  }

  const undoBtn = document.createElement('button')
  undoBtn.type = 'button'
  undoBtn.textContent = 'Undo'
  undoBtn.title = 'Restore exact prompt before waterbrr trim'
  styleChip(undoBtn, '#11261e', '#2dd4bf', '#5eead4')

  const compactBtn = document.createElement('button')
  compactBtn.type = 'button'
  compactBtn.textContent = 'Compact Thread'
  styleChip(compactBtn, '#1e1b4b', '#818cf8', '#c7d2fe')

  bar.appendChild(undoBtn)
  bar.appendChild(compactBtn)
  document.documentElement.appendChild(bar)

  let latestThreadAudit = { eligible: false }

  function syncBarPosition() {
    const showUndo = undoBtn.style.display !== 'none'
    const showCompact = compactBtn.style.display !== 'none'
    if (!showUndo && !showCompact) {
      bar.style.display = 'none'
      return
    }
    bar.style.display = 'flex'
    const pill = locateWaterbrrPill()
    if (pill) {
      const pr = pill.getBoundingClientRect()
      const barRect = bar.getBoundingClientRect()
      const leftPos = Math.max(8, pr.left - barRect.width - 8)
      const topPos = Math.max(8, pr.top + (pr.height - barRect.height) / 2)
      bar.style.left = Math.round(leftPos) + 'px'
      bar.style.top = Math.round(topPos) + 'px'
      bar.style.bottom = 'auto'
      bar.style.right = 'auto'
      return
    }
    const ed = findActiveEditor()
    if (ed) {
      const er = ed.getBoundingClientRect()
      bar.style.right = Math.max(16, Math.round(window.innerWidth - er.right + 140)) + 'px'
      bar.style.bottom = Math.max(16, Math.round(window.innerHeight - er.bottom + 8)) + 'px'
      bar.style.left = 'auto'
      bar.style.top = 'auto'
    }
  }

  function refreshUndoVisibility() {
    const curText = readEditorText()
    if (undoManager.canUndo(curText)) {
      undoBtn.style.display = 'inline-flex'
    } else {
      undoBtn.style.display = 'none'
    }
    syncBarPosition()
  }

  undoBtn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    const restored = undoManager.popUndo()
    if (restored !== null) {
      writeEditorText(restored)
      undoBtn.style.display = 'none'
      syncBarPosition()
    }
  })

  function savePendingCapsule(payload) {
    const raw = JSON.stringify(payload)
    try {
      sessionStorage.setItem(PENDING_KEY, raw)
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        const obj = {}
        obj[PENDING_KEY] = payload
        chrome.storage.local.set(obj, () => {})
      }
    } catch (e) {}
  }

  function consumePendingCapsule(cb) {
    try {
      const sRaw = sessionStorage.getItem(PENDING_KEY)
      if (sRaw) {
        sessionStorage.removeItem(PENDING_KEY)
        const parsed = JSON.parse(sRaw)
        if (parsed && Date.now() - parsed.ts < 20000) {
          cb(parsed)
          return
        }
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([PENDING_KEY], (res) => {
          const item = res && res[PENDING_KEY]
          if (item && Date.now() - item.ts < 20000) {
            chrome.storage.local.remove([PENDING_KEY], () => {})
            cb(item)
          }
        })
      }
    } catch (e) {}
  }

  function triggerNewChatNavigation() {
    const selectors = [
      '[data-testid="create-new-chat-button"]',
      'a[href="/"]',
      'a[href="/new"]',
      'a[href="/app"]',
      'button[aria-label*="New chat" i]'
    ]
    for (const sel of selectors) {
      const el = document.querySelector(sel)
      if (el && typeof el.click === 'function') {
        el.click()
        return true
      }
    }
    return false
  }

  compactBtn.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    const wb = root.Waterbrr || {}
    if (!wb.chrysalis) {
      return
    }
    const audit = wb.chrysalis.inspectCurrentThread(document, location.hostname)
    if (!audit || !audit.eligible || !audit.capsule) {
      return
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(audit.capsule).catch(() => {})
    }
    const payload = {
      capsule: audit.capsule,
      savedTokens: audit.savedTokens,
      ts: Date.now()
    }
    savePendingCapsule(payload)
    const navigated = triggerNewChatNavigation()
    const injectDelay = navigated ? 650 : 50
    setTimeout(() => {
      consumePendingCapsule((p) => {
        const prev = readEditorText()
        if (writeEditorText(p.capsule)) {
          undoManager.setDirectUndo(prev, p.capsule)
          refreshUndoVisibility()
        }
      })
    }, injectDelay)
  })

  // Capture-phase listener on waterbrr pill clicks to snapshot exact pre-trim text
  window.addEventListener('pointerdown', (e) => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target]
    for (const node of path) {
      if (node && node.id === 'wb-v070-bar') {
        return
      }
    }
    for (const node of path) {
      if (node && node.textContent && String(node.textContent).trim().startsWith('waterbrr') && String(node.textContent).length < 64) {
        const snap = readEditorText()
        if (snap && snap.trim()) {
          undoManager.armPreTrim(snap)
          setTimeout(() => {
            if (undoManager.commitPostTrim(readEditorText())) {
              refreshUndoVisibility()
            }
          }, 80)
          setTimeout(() => {
            if (undoManager.commitPostTrim(readEditorText())) {
              refreshUndoVisibility()
            }
          }, 260)
        }
        return
      }
    }
  }, true)

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      setTimeout(() => {
        if (!readEditorText().trim()) {
          undoManager.clear()
          refreshUndoVisibility()
        }
      }, 250)
    }
  }, true)

  function pollChrysalisAndPending() {
    const wb = root.Waterbrr || {}
    if (wb.chrysalis && typeof wb.chrysalis.inspectCurrentThread === 'function') {
      latestThreadAudit = wb.chrysalis.inspectCurrentThread(document, location.hostname)
      if (latestThreadAudit && latestThreadAudit.eligible) {
        compactBtn.textContent = 'Compact -' + latestThreadAudit.reductionPct + '%'
        compactBtn.title = 'Chrysalis: Distill ' + latestThreadAudit.turnCount + ' turns (-' + latestThreadAudit.savedTokens + ' tok) into a fresh Turn-1 chat'
        compactBtn.style.display = 'inline-flex'
      } else {
        compactBtn.style.display = 'none'
      }
    }
    refreshUndoVisibility()
  }

  setTimeout(() => {
    consumePendingCapsule((p) => {
      if (writeEditorText(p.capsule)) {
        undoManager.setDirectUndo('', p.capsule)
        refreshUndoVisibility()
      }
    })
    pollChrysalisAndPending()
  }, 500)

  setInterval(pollChrysalisAndPending, 1800)
  window.addEventListener('resize', syncBarPosition)
}(typeof globalThis !== 'undefined' ? globalThis : window)

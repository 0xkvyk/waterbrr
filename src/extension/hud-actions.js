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

  if (typeof document === 'undefined' || root._wbHudV071Mounted) {
    return
  }
  root._wbHudV071Mounted = true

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
    return document.querySelector('#prompt-textarea, div.ql-editor[contenteditable="true"], rich-textarea div[contenteditable="true"], div.ProseMirror[contenteditable="true"], textarea')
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

  function locatePillRect() {
    const tracked = root._wbShadowRoots || []
    for (const entry of tracked) {
      const sr = entry && entry.root ? entry.root : entry
      if (sr && typeof sr.querySelectorAll === 'function') {
        const els = sr.querySelectorAll('button, div, span')
        for (const el of els) {
          const t = String(el.textContent || '').trim()
          if (t.startsWith('waterbrr') && t.length < 64) {
            const r = el.getBoundingClientRect()
            if (r.width > 30 && r.height > 14) {
              return r
            }
          }
        }
      }
    }
    const lightEls = document.querySelectorAll('button, div, span')
    let i = 0
    while (i < lightEls.length) {
      const el = lightEls[i]
      if (el.id !== 'wb-v070-bar' && !el.closest('#wb-v070-bar')) {
        const t = String(el.textContent || '').trim()
        if (t.startsWith('waterbrr') && t.length < 64 && el.children.length <= 4) {
          const r = el.getBoundingClientRect()
          if (r.width > 30 && r.height > 14 && r.height < 60) {
            return r
          }
        }
      }
      i += 1
    }
    return null
  }

  const bar = document.createElement('div')
  bar.id = 'wb-v070-bar'
  Object.assign(bar.style, {
    position: 'fixed',
    right: '16px',
    bottom: '50px',
    zIndex: '2147483647',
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
      padding: '5px 11px',
      borderRadius: '999px',
      border: '1px solid ' + border,
      backgroundColor: bg,
      color: fg,
      fontSize: '11.5px',
      fontWeight: '600',
      lineHeight: '1.2',
      cursor: 'pointer',
      boxShadow: '0 4px 12px rgba(0,0,0,0.32)',
      userSelect: 'none',
      whiteSpace: 'nowrap'
    })
  }

  const undoBtn = document.createElement('button')
  undoBtn.type = 'button'
  undoBtn.textContent = 'Undo'
  undoBtn.title = 'Restore exact prompt before waterbrr trim'
  styleChip(undoBtn, '#0f2922', '#2dd4bf', '#5eead4')

  const compactBtn = document.createElement('button')
  compactBtn.type = 'button'
  compactBtn.textContent = 'Compact Thread'
  styleChip(compactBtn, '#1e1b4b', '#818cf8', '#e0e7ff')

  bar.appendChild(undoBtn)
  bar.appendChild(compactBtn)
  document.documentElement.appendChild(bar)

  function syncBarPosition() {
    const showUndo = undoBtn.style.display !== 'none'
    const showCompact = compactBtn.style.display !== 'none'
    if (!showUndo && !showCompact) {
      bar.style.display = 'none'
      return
    }
    bar.style.display = 'flex'
    const pr = locatePillRect()
    if (pr && pr.width > 0) {
      const rightGap = Math.max(12, Math.round(window.innerWidth - pr.left + 8))
      const bottomGap = Math.max(10, Math.round(window.innerHeight - pr.bottom + 2))
      if (rightGap + 150 < window.innerWidth) {
        bar.style.right = rightGap + 'px'
        bar.style.bottom = bottomGap + 'px'
        bar.style.left = 'auto'
        bar.style.top = 'auto'
        return
      }
    }
    bar.style.right = '16px'
    bar.style.bottom = '52px'
    bar.style.left = 'auto'
    bar.style.top = 'auto'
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
      '[data-test-id="new-chat-button"]',
      '[data-test-id="expanded-button"]',
      'button[aria-label*="New chat" i]',
      'a[aria-label*="New chat" i]',
      'a[href="/app"]',
      'a[href="/new"]',
      'a[href="/"]'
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
    const injectDelay = navigated ? 750 : 60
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

  // Capture-phase snapshot when clicking the waterbrr pill (even inside closed Shadow DOM!)
  window.addEventListener('pointerdown', (e) => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target]
    for (const node of path) {
      if (node && node.id === 'wb-v070-bar') {
        return
      }
    }
    const pr = locatePillRect()
    const clickedNearPill = pr && e.clientX >= pr.left - 6 && e.clientX <= pr.right + 6 && e.clientY >= pr.top - 6 && e.clientY <= pr.bottom + 6
    let clickedPillNode = clickedNearPill
    if (!clickedPillNode) {
      for (const node of path) {
        if (node && node.textContent && String(node.textContent).trim().startsWith('waterbrr') && String(node.textContent).length < 64) {
          clickedPillNode = true
          break
        }
      }
    }
    if (clickedPillNode) {
      const snap = readEditorText()
      if (snap && snap.trim()) {
        undoManager.armPreTrim(snap)
        setTimeout(() => {
          if (undoManager.commitPostTrim(readEditorText())) {
            refreshUndoVisibility()
          }
        }, 90)
        setTimeout(() => {
          if (undoManager.commitPostTrim(readEditorText())) {
            refreshUndoVisibility()
          }
        }, 280)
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
      const audit = wb.chrysalis.inspectCurrentThread(document, location.hostname)
      if (audit && audit.eligible) {
        compactBtn.textContent = 'Compact -' + audit.reductionPct + '%'
        compactBtn.title = 'Chrysalis: Distill ' + audit.turnCount + ' turns (-' + audit.savedTokens + ' tok) into a fresh Turn-1 chat'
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
  }, 450)

  setInterval(pollChrysalisAndPending, 1400)
  window.addEventListener('resize', syncBarPosition)
}(typeof globalThis !== 'undefined' ? globalThis : window)

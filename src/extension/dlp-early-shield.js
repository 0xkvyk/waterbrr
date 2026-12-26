void function initWaterbrrEarlyCaptureShield(root) {
  if (!root || typeof window === 'undefined') return
  if (root.__wbEarlyShieldInstalled) return
  root.__wbEarlyShieldInstalled = true

  const hooks = {
    keydown: null,
    beforeinput: null,
    pointerdown: null,
    mousedown: null,
    click: null,
    submit: null,
    change: null,
    drop: null,
    paste: null
  }
  const earlyQueue = []
  root.__wbEarlyHooks = hooks
  root.__wbEarlyQueue = earlyQueue

  const PRE_MOUNT_SECRET_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY|\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{18,}|xox[baprs]-[A-Za-z0-9-]{12,}|(?:AKIA|ASIA)[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|[STFGM]\d{7}[A-Z])\b/i

  const CAPTURE_EVENTS = [
    'keydown',
    'beforeinput',
    'pointerdown',
    'mousedown',
    'click',
    'submit',
    'change',
    'drop',
    'paste'
  ]

  function enqueueEarlyItem(item) {
    if (earlyQueue.length < 8) {
      earlyQueue.push(item)
    }
  }

  for (const evName of CAPTURE_EVENTS) {
    window.addEventListener(
      evName,
      (evt) => {
        const fn = hooks[evName]
        if (typeof fn === 'function') {
          fn(evt)
          return
        }
        if (root.__wbLiveHudMountedV125) return
        if (evName === 'drop' && evt && evt.dataTransfer && evt.dataTransfer.files && evt.dataTransfer.files.length > 0) {
          const filesCopy = Array.from(evt.dataTransfer.files)
          evt.preventDefault()
          evt.stopPropagation()
          if (typeof evt.stopImmediatePropagation === 'function') evt.stopImmediatePropagation()
          enqueueEarlyItem({ kind: 'files', evType: 'drop', files: filesCopy, target: evt.target || null, inputEl: null })
        } else if (evName === 'change' && evt && evt.target && evt.target.tagName === 'INPUT' && evt.target.type === 'file' && evt.target.files && evt.target.files.length > 0) {
          const filesCopy = Array.from(evt.target.files)
          const inp = evt.target
          evt.preventDefault()
          evt.stopPropagation()
          if (typeof evt.stopImmediatePropagation === 'function') evt.stopImmediatePropagation()
          try { inp.value = '' } catch (e) {}
          enqueueEarlyItem({ kind: 'files', evType: 'change', files: filesCopy, target: inp, inputEl: inp })
        } else if (evName === 'paste' && evt && evt.clipboardData) {
          if (evt.clipboardData.files && evt.clipboardData.files.length > 0) {
            const filesCopy = Array.from(evt.clipboardData.files)
            evt.preventDefault()
            evt.stopPropagation()
            if (typeof evt.stopImmediatePropagation === 'function') evt.stopImmediatePropagation()
            enqueueEarlyItem({ kind: 'files', evType: 'paste', files: filesCopy, target: evt.target || null, inputEl: null })
          } else if (typeof evt.clipboardData.getData === 'function') {
            const plain = evt.clipboardData.getData('text/plain') || ''
            if (plain && PRE_MOUNT_SECRET_RE.test(plain) && document.documentElement) {
              document.documentElement.setAttribute('data-wb-dlp-armed', '1')
            }
          }
        } else if (evName === 'keydown' && evt && evt.key === 'Enter' && !evt.shiftKey && !evt.altKey && !evt.isComposing) {
          if (document.documentElement && document.documentElement.getAttribute('data-wb-dlp-armed') === '1') {
            evt.preventDefault()
            evt.stopPropagation()
            if (typeof evt.stopImmediatePropagation === 'function') evt.stopImmediatePropagation()
          }
        }
      },
      true
    )
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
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
  root.__wbEarlyHooks = hooks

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

  for (const evName of CAPTURE_EVENTS) {
    window.addEventListener(
      evName,
      (evt) => {
        const fn = hooks[evName]
        if (typeof fn === 'function') {
          fn(evt)
        }
      },
      true
    )
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function () {
  const get = (id) => document.getElementById(id)
  const storage = globalThis.wbSafeStorageLocal

  const masterBtn = get('master-toggle')
  const subState = get('SubState')
  const savedCountEl = get('saved-count')
  const maskDomCheck = get('mask-dom')
  const dlpBlockCheck = get('dlp-block')
  const resetBtn = get('reset-stats')
  const tierLeadEl = get('tier-lead')
  const tierBodyEl = get('tier-body')
  const tierBtns = Array.from(document.querySelectorAll('.tier-btn'))

  const tabControls = get('tab-controls')
  const tabPrivate = get('tab-private')
  const panelControls = get('panel-controls')
  const panelPrivate = get('panel-private')

  const source = get('source')
  const result = get('result')
  const status = get('status')
  const copy = get('copy')
  const wbBtn = get('workbench')
  const stressBtn = get('stress-runner')
  if (stressBtn) {
    stressBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
        chrome.tabs.create({ url: chrome.runtime.getURL('src/extension/stress-suite.html') })
      } else {
        window.open('stress-suite.html', '_blank')
      }
    })
  }

  const TIER_META = {
    safe: {
      lead: 'Safe (Lossless JSON): ',
      body: 'Strips JSON whitespace only while preserving duplicate keys and exact numbers. Prose and code stay untouched.'
    },
    balanced: {
      lead: 'Balanced (Recommended): ',
      body: 'Schema-once TOON tables, log folding (preserving unique INFO events), query-scented prose pruning, and secret vaulting.'
    },
    max: {
      lead: 'Max Cut: ',
      body: 'Adds constant-column factoring, query-targeted column projection, tighter submodular prose budgets, and cross-turn code diffs.'
    }
  }

  let uiState = {
    enabled: true,
    compressionMode: 'balanced',
    savedTokens: 0,
    maskSecretsInDom: true,
    dlpAutoBlock: true
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-US')
  }

  function renderControls() {
    if (masterBtn) {
      masterBtn.setAttribute('aria-checked', uiState.enabled ? 'true' : 'false')
    }
    if (subState) {
      subState.textContent = uiState.enabled
        ? 'Active on ChatGPT, Claude & Gemini'
        : 'Paused across all tabs'
      subState.style.color = uiState.enabled ? '#94a3b8' : '#f59e0b'
    }
    if (savedCountEl) {
      savedCountEl.textContent = formatNumber(uiState.savedTokens)
    }
    if (dlpBlockCheck) {
    dlpBlockCheck.addEventListener('change', () => {
      uiState.dlpAutoBlock = Boolean(dlpBlockCheck.checked)
      if (storage) storage.set({ dlpAutoBlock: uiState.dlpAutoBlock })
    })
  }

  if (maskDomCheck) {
      maskDomCheck.checked = Boolean(uiState.maskSecretsInDom)
    }
    if (dlpBlockCheck) {
      dlpBlockCheck.checked = Boolean(uiState.dlpAutoBlock)
    }
    for (const btn of tierBtns) {
      const m = btn.getAttribute('data-mode')
      if (m === uiState.compressionMode) {
        btn.classList.add('is-selected')
      } else {
        btn.classList.remove('is-selected')
      }
    }
    const meta = TIER_META[uiState.compressionMode] || TIER_META.balanced
    if (tierLeadEl) tierLeadEl.textContent = meta.lead
    if (tierBodyEl) tierBodyEl.textContent = meta.body
  }

  function switchTab(which) {
    const showControls = which === 'controls'
    tabControls.classList.toggle('is-active', showControls)
    tabPrivate.classList.toggle('is-active', !showControls)
    panelControls.hidden = !showControls
    panelPrivate.hidden = showControls
  }

  if (tabControls) tabControls.addEventListener('click', () => switchTab('controls'))
  if (tabPrivate) tabPrivate.addEventListener('click', () => switchTab('private'))

  if (masterBtn) {
    masterBtn.addEventListener('click', () => {
      uiState.enabled = !uiState.enabled
      if (storage) storage.set({ enabled: uiState.enabled })
      renderControls()
    })
  }

  for (const btn of tierBtns) {
    btn.addEventListener('click', () => {
      const nextMode = btn.getAttribute('data-mode') || 'balanced'
      uiState.compressionMode = nextMode
      if (storage) storage.set({ compressionMode: nextMode, v1StableReady: true })
      renderControls()
    })
  }

  if (dlpBlockCheck) {
    dlpBlockCheck.addEventListener('change', () => {
      uiState.dlpAutoBlock = Boolean(dlpBlockCheck.checked)
      if (storage) storage.set({ dlpAutoBlock: uiState.dlpAutoBlock })
    })
  }

  if (maskDomCheck) {
    maskDomCheck.addEventListener('change', () => {
      uiState.maskSecretsInDom = Boolean(maskDomCheck.checked)
      if (storage) storage.set({ maskSecretsInDom: uiState.maskSecretsInDom })
    })
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      uiState.savedTokens = 0
      if (storage) storage.set({ savedTokens: 0 })
      renderControls()
    })
  }

  if (wbBtn) {
    wbBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.openOptionsPage === 'function') {
        chrome.runtime.openOptionsPage()
      }
    })
  }

  if (storage) {
    storage.get(['enabled', 'savedTokens', 'compressionMode', 'maskSecretsInDom', 'dlpAutoBlock'], (res) => {
      if (typeof res.enabled === 'boolean') uiState.enabled = res.enabled
      if (typeof res.savedTokens === 'number') uiState.savedTokens = res.savedTokens
      if (typeof res.compressionMode === 'string') uiState.compressionMode = res.compressionMode
      if (typeof res.maskSecretsInDom === 'boolean') uiState.maskSecretsInDom = res.maskSecretsInDom
      if (typeof res.dlpAutoBlock === 'boolean') uiState.dlpAutoBlock = res.dlpAutoBlock
      renderControls()
    })
  } else {
    renderControls()
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.enabled) uiState.enabled = Boolean(changes.enabled.newValue)
      if (changes.savedTokens && typeof changes.savedTokens.newValue === 'number') {
        uiState.savedTokens = changes.savedTokens.newValue
      }
      if (changes.compressionMode && typeof changes.compressionMode.newValue === 'string') {
        uiState.compressionMode = changes.compressionMode.newValue
      }
      renderControls()
    })
  }

  function resetResult() {
    result.value = ''
    copy.disabled = true
    status.textContent = 'Nothing is saved or sent by this panel.'
  }

  source.addEventListener('input', resetResult)

  get('redact').addEventListener('click', () => {
    const out = globalThis.WaterbrrPrivate.redact(source.value)
    if (!out || !out.count) {
      resetResult()
      status.textContent = 'No supported credential patterns detected. Review manually before pasting.'
      return
    }
    result.value = out.text
    copy.disabled = false
    status.textContent = out.count + ' credential match(es) redacted locally. Review before copying.'
  })

  get('clear').addEventListener('click', () => {
    source.value = ''
    resetResult()
    source.focus()
  })

  copy.addEventListener('click', async () => {
    if (copy.disabled || !result.value) return
    try {
      await navigator.clipboard.writeText(result.value)
      status.textContent = 'Redacted text copied to clipboard.'
    } catch {
      result.select()
      status.textContent = 'Clipboard unavailable. Copy the selected output manually.'
    }
  })
}()

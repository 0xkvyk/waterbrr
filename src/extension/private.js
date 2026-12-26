void function () {
  const get = (id) => document.getElementById(id)
  const storage = globalThis.wbSafeStorageLocal

  const masterBtn = get('master-toggle')
  const subState = get('SubState')
  const savedCountEl = get('saved-count')
  const dlpBlockCheck = get('dlp-block')
  const maskDomCheck = get('mask-dom')
  const piiCheck = get('pii-shield')
  const fileDlpCheck = get('file-dlp')
  const resetBtn = get('reset-stats')
  const tierLeadEl = get('tier-lead')
  const tierBodyEl = get('tier-body')
  const tierBtns = Array.from(document.querySelectorAll('.tier-btn'))

  const tabControls = get('tab-controls')
  const tabAudit = get('tab-audit')
  const tabPrivate = get('tab-private')
  const panelControls = get('panel-controls')
  const panelAudit = get('panel-audit')
  const panelPrivate = get('panel-private')

  const auditBox = get('audit-log-box')
  const exportAuditBtn = get('export-audit')
  const clearAuditBtn = get('clear-audit')
  const policyBadge = get('policy-badge')

  const source = get('source')
  const result = get('result')
  const status = get('status')
  const copy = get('copy')
  const wbBtn = get('workbench')
  const stressBtn = get('stress-runner')

  const TIER_META = {
    safe: {
      lead: 'Safe (JSON + Enterprise DLP): ',
      body: 'Lossless JSON minification plus active secret, PII/PHI, PDF, and file-upload protection.'
    },
    balanced: {
      lead: 'Balanced (Recommended): ',
      body: 'TOON tables, log folding, telegraphic + query-scented pruning, and full Enterprise DLP.'
    },
    max: {
      lead: 'Max Cut: ',
      body: 'Maximum column projection, tighter prose budgets, cross-turn diffs, and full Enterprise DLP.'
    }
  }

  let uiState = {
    enabled: true,
    compressionMode: 'balanced',
    savedTokens: 0,
    maskSecretsInDom: true,
    dlpAutoBlock: true,
    piiAutoShield: true,
    fileDlpEnabled: true,
    auditLog: []
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-US')
  }

  function renderAuditLog() {
    if (!auditBox) return
    if (!uiState.auditLog || uiState.auditLog.length === 0) {
      auditBox.value = 'No DLP interceptions recorded yet.'
      return
    }
    auditBox.value = uiState.auditLog
      .map((e) => e.ts.slice(11, 19) + ' [' + e.action.toUpperCase() + '] ' + e.item + ' -> ' + e.summary)
      .join('\n')
  }

  function renderControls() {
    const ent = globalThis.Waterbrr && globalThis.Waterbrr.enterpriseDlp
    const pol = ent && typeof ent.getPolicyState === 'function' ? ent.getPolicyState() : {}
    if (pol.enterpriseForceDlp) {
      uiState.enabled = true
      uiState.dlpAutoBlock = true
      uiState.piiAutoShield = true
      uiState.fileDlpEnabled = true
      if (masterBtn) masterBtn.disabled = true
      if (dlpBlockCheck) dlpBlockCheck.disabled = true
      if (piiCheck) piiCheck.disabled = true
      if (fileDlpCheck) fileDlpCheck.disabled = true
      if (policyBadge) policyBadge.textContent = 'Policy: Enforced by Organization MDM / GPO (Locked).'
    }
    if (pol.forcedCompressionMode) {
      uiState.compressionMode = pol.forcedCompressionMode
      for (const b of tierBtns) {
        b.disabled = b.getAttribute('data-mode') !== pol.forcedCompressionMode
      }
    }

    if (masterBtn) masterBtn.setAttribute('aria-checked', uiState.enabled ? 'true' : 'false')
    if (subState) {
      subState.textContent = uiState.enabled
        ? 'Enterprise DLP Active \u00B7 ChatGPT, Claude & Gemini'
        : 'Paused across all tabs'
      subState.style.color = uiState.enabled ? '#94a3b8' : '#f59e0b'
    }
    if (savedCountEl) savedCountEl.textContent = formatNumber(uiState.savedTokens)
    if (dlpBlockCheck) dlpBlockCheck.checked = Boolean(uiState.dlpAutoBlock)
    if (maskDomCheck) maskDomCheck.checked = Boolean(uiState.maskSecretsInDom)
    if (piiCheck) piiCheck.checked = Boolean(uiState.piiAutoShield)
    if (fileDlpCheck) fileDlpCheck.checked = Boolean(uiState.fileDlpEnabled)

    for (const btn of tierBtns) {
      const m = btn.getAttribute('data-mode')
      btn.classList.toggle('is-selected', m === uiState.compressionMode)
    }
    const meta = TIER_META[uiState.compressionMode] || TIER_META.balanced
    if (tierLeadEl) tierLeadEl.textContent = meta.lead
    if (tierBodyEl) tierBodyEl.textContent = meta.body
    renderAuditLog()
  }

  function switchTab(which) {
    if (tabControls) tabControls.classList.toggle('is-active', which === 'controls')
    if (tabAudit) tabAudit.classList.toggle('is-active', which === 'audit')
    if (tabPrivate) tabPrivate.classList.toggle('is-active', which === 'private')
    if (panelControls) panelControls.hidden = which !== 'controls'
    if (panelAudit) panelAudit.hidden = which !== 'audit'
    if (panelPrivate) panelPrivate.hidden = which !== 'private'
  }

  if (tabControls) tabControls.addEventListener('click', () => switchTab('controls'))
  if (tabAudit) tabAudit.addEventListener('click', () => switchTab('audit'))
  if (tabPrivate) tabPrivate.addEventListener('click', () => switchTab('private'))

  if (masterBtn) {
    masterBtn.addEventListener('click', () => {
      const ent = globalThis.Waterbrr && globalThis.Waterbrr.enterpriseDlp
      const pol = ent && typeof ent.getPolicyState === 'function' ? ent.getPolicyState() : {}
      if (pol.enterpriseForceDlp) return
      uiState.enabled = !uiState.enabled
      if (storage) storage.set({ enabled: uiState.enabled })
      renderControls()
    })
  }

  for (const btn of tierBtns) {
    btn.addEventListener('click', () => {
      const ent = globalThis.Waterbrr && globalThis.Waterbrr.enterpriseDlp
      const pol = ent && typeof ent.getPolicyState === 'function' ? ent.getPolicyState() : {}
      if (pol.forcedCompressionMode) return
      const nextMode = btn.getAttribute('data-mode') || 'balanced'
      uiState.compressionMode = nextMode
      if (storage) storage.set({ compressionMode: nextMode, v1StableReady: true })
      renderControls()
    })
  }

  if (globalThis.Waterbrr && globalThis.Waterbrr.enterpriseDlp && typeof globalThis.Waterbrr.enterpriseDlp.syncManagedPolicy === 'function') {
    globalThis.Waterbrr.enterpriseDlp.syncManagedPolicy(() => renderControls())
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
  if (piiCheck) {
    piiCheck.addEventListener('change', () => {
      uiState.piiAutoShield = Boolean(piiCheck.checked)
      if (storage) storage.set({ piiAutoShield: uiState.piiAutoShield })
    })
  }
  if (fileDlpCheck) {
    fileDlpCheck.addEventListener('change', () => {
      uiState.fileDlpEnabled = Boolean(fileDlpCheck.checked)
      if (storage) storage.set({ fileDlpEnabled: uiState.fileDlpEnabled })
    })
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      uiState.savedTokens = 0
      if (storage) storage.set({ savedTokens: 0 })
      renderControls()
    })
  }

  if (exportAuditBtn) {
    exportAuditBtn.addEventListener('click', async () => {
      const jsonStr = JSON.stringify(uiState.auditLog || [], null, 2)
      await navigator.clipboard.writeText(jsonStr).catch(() => {})
      exportAuditBtn.textContent = 'Copied JSON!'
      setTimeout(() => { exportAuditBtn.textContent = 'Copy JSON Log' }, 1200)
    })
  }

  if (clearAuditBtn) {
    clearAuditBtn.addEventListener('click', () => {
      uiState.auditLog = []
      if (storage) storage.set({ dlpAuditLog: [] })
      renderAuditLog()
    })
  }

  if (wbBtn) {
    wbBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.openOptionsPage === 'function') {
        chrome.runtime.openOptionsPage()
      }
    })
  }

  if (stressBtn) {
    stressBtn.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.runtime && typeof chrome.runtime.getURL === 'function') {
        chrome.tabs.create({ url: chrome.runtime.getURL('src/extension/stress-suite.html') })
      }
    })
  }

  const prefKeys = ['enabled', 'savedTokens', 'compressionMode', 'maskSecretsInDom', 'dlpAutoBlock', 'piiAutoShield', 'fileDlpEnabled', 'dlpAuditLog']
  if (storage) {
    storage.get(prefKeys, (res) => {
      if (typeof res.enabled === 'boolean') uiState.enabled = res.enabled
      if (typeof res.savedTokens === 'number') uiState.savedTokens = res.savedTokens
      if (typeof res.compressionMode === 'string') uiState.compressionMode = res.compressionMode
      if (typeof res.maskSecretsInDom === 'boolean') uiState.maskSecretsInDom = res.maskSecretsInDom
      if (typeof res.dlpAutoBlock === 'boolean') uiState.dlpAutoBlock = res.dlpAutoBlock
      if (typeof res.piiAutoShield === 'boolean') uiState.piiAutoShield = res.piiAutoShield
      if (typeof res.fileDlpEnabled === 'boolean') uiState.fileDlpEnabled = res.fileDlpEnabled
      if (Array.isArray(res.dlpAuditLog)) uiState.auditLog = res.dlpAuditLog
      renderControls()
    })
  } else {
    renderControls()
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes) => {
      if (changes.enabled) uiState.enabled = Boolean(changes.enabled.newValue)
      if (changes.savedTokens && typeof changes.savedTokens.newValue === 'number') uiState.savedTokens = changes.savedTokens.newValue
      if (changes.compressionMode && typeof changes.compressionMode.newValue === 'string') uiState.compressionMode = changes.compressionMode.newValue
      if (changes.maskSecretsInDom && typeof changes.maskSecretsInDom.newValue === 'boolean') uiState.maskSecretsInDom = changes.maskSecretsInDom.newValue
      if (changes.dlpAutoBlock && typeof changes.dlpAutoBlock.newValue === 'boolean') uiState.dlpAutoBlock = changes.dlpAutoBlock.newValue
      if (changes.piiAutoShield && typeof changes.piiAutoShield.newValue === 'boolean') uiState.piiAutoShield = changes.piiAutoShield.newValue
      if (changes.fileDlpEnabled && typeof changes.fileDlpEnabled.newValue === 'boolean') uiState.fileDlpEnabled = changes.fileDlpEnabled.newValue
      if (changes.dlpAuditLog && Array.isArray(changes.dlpAuditLog.newValue)) uiState.auditLog = changes.dlpAuditLog.newValue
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
    if (out === null) {
      resetResult()
      status.textContent = 'Input exceeds 100,000-character offline paste limit.'
      return
    }
    if (!out || !out.count) {
      resetResult()
      status.textContent = 'No supported credential or PII patterns detected.'
      return
    }
    result.value = out.text
    copy.disabled = false
    status.textContent = out.count + ' secret/PII item(s) scrubbed locally. Review before copying.'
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
      status.textContent = 'Sanitized text copied to clipboard.'
    } catch {
      result.select()
      status.textContent = 'Clipboard unavailable. Copy manually.'
    }
  })
}()

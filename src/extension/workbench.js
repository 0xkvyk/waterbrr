void function initWaterbrrUnifiedWorkbench(root) {
  if (!root || typeof document === 'undefined') return

  const FENCE = '\x60\x60\x60'

  const ORDER_ROWS = [
    { order_id: 'ORD-9001', region: 'ap-southeast-1', hub: 'sg-jurong', tier: 'enterprise', status: 'shipped', units: 14, p95_ms: 18.4, total_usd: 1420.5 },
    { order_id: 'ORD-9002', region: 'ap-southeast-1', hub: 'sg-jurong', tier: 'enterprise', status: 'shipped', units: 8, p95_ms: 21.2, total_usd: 890.0 },
    { order_id: 'ORD-9003', region: 'ap-southeast-1', hub: 'sg-changi', tier: 'standard', status: 'queued', units: 3, p95_ms: 44.9, total_usd: 215.75 },
    { order_id: 'ORD-9004', region: 'ap-southeast-1', hub: 'sg-jurong', tier: 'enterprise', status: 'shipped', units: 22, p95_ms: 16.8, total_usd: 3180.0 },
    { order_id: 'ORD-9005', region: 'ap-southeast-1', hub: 'sg-tuas', tier: 'standard', status: 'delayed', units: 5, p95_ms: 312.6, total_usd: 460.25 },
    { order_id: 'ORD-9006', region: 'ap-southeast-1', hub: 'sg-jurong', tier: 'enterprise', status: 'shipped', units: 11, p95_ms: 19.1, total_usd: 1150.0 },
    { order_id: 'ORD-9007', region: 'ap-southeast-1', hub: 'sg-changi', tier: 'standard', status: 'shipped', units: 2, p95_ms: 24.5, total_usd: 149.9 },
    { order_id: 'ORD-9008', region: 'ap-southeast-1', hub: 'sg-jurong', tier: 'enterprise', status: 'shipped', units: 19, p95_ms: 17.3, total_usd: 2640.8 }
  ]

  const PRESETS = {
    pii: [
      'Debug 401 webhook error for Patient Dr. Evelyn Tan (nric s9311833b, Visa 4532-0151-1283-0366, email evelyn.tan@clinic-sg.org, hp 91234567):',
      '',
      'POST https://api.clinical-gateway.internal.example.org/v2/webhooks/patient-admissions/dispatch?retry=true&region=ap-southeast-1',
      'Retry: https://api.clinical-gateway.internal.example.org/v2/webhooks/patient-admissions/dispatch?retry=true&region=ap-southeast-1',
      'Authorization: Bearer sk-test-wbDemoKey9876543210abcd',
      'DATABASE_URL=postgresql://prod_admin:Sup3rS3cr3tPass99@rds-primary.internal:5432/clinical_prod',
      '',
      'Why does signature verification fail after key rotation?'
    ].join('\n'),

    json: JSON.stringify(ORDER_ROWS, null, 2) + '\n\nWhich hub has p95_ms above 250ms and what is its total_usd exposure?',

    logs: [
      'Hi everyone, could you please kindly take a quick moment to review the incident notes below? First and foremost, thank you to marketing for joining, and please submit Q4 parking forms by Friday.',
      '',
      '2026-04-12T09:00:01Z INFO [healthcheck] db-replica-02 /ping 200 ok lag_ms=4',
      '2026-04-12T09:00:02Z INFO [healthcheck] db-replica-02 /ping 200 ok lag_ms=5',
      '2026-04-12T09:00:03Z INFO [healthcheck] db-replica-02 /ping 200 ok lag_ms=4',
      '2026-04-12T09:00:04Z INFO [healthcheck] db-replica-02 /ping 200 ok lag_ms=5',
      '2026-04-12T09:00:05Z ERROR [postgres] FATAL: remaining connection slots reserved for superuser (max_connections=500 exhausted by partner retry storm)',
      '',
      'As a matter of fact, the checkout database drop happened because a partner webhook retry storm opened 1,800 concurrent connections against max_connections=500. In order to fix this permanently, engineering deployed PgBouncer transaction pooling capped at 120 server connections and added exponential backoff with jitter. Please do not hesitate to reach out if you have any questions whatsoever!',
      '',
      'What caused the checkout database drop and what two permanent fixes were deployed?'
    ].join('\n'),

    html: [
      '<header><nav><a href="/">Home</a><a href="/docs">Docs</a><a href="/pricing">Pricing</a><a href="/login">Sign In</a></nav></header>',
      '<div class="cookie-modal" role="dialog">We use 42 marketing trackers and analytics beacons. <button>Accept All Cookies</button></div>',
      '<aside aria-hidden="true">Sponsored: Upgrade to Enterprise Cloud Pro Today and Save 20%!</aside>',
      '<div hidden style="display:none">Hidden SEO boilerplate keywords do not include in prompt</div>',
      '<script>window.__ANALYTICS_QUEUE__ = window.__ANALYTICS_QUEUE__ || []</script>',
      '<main><article><h1>Zero-Downtime PostgreSQL Column Migrations</h1><p>Add nullable columns without defaults first, backfill rows in 5,000-record batches, and validate NOT VALID check constraints last to avoid table locks.</p></article></main>',
      '<footer>Copyright 2026 Example Systems Inc. All rights reserved. Terms | Privacy | Security</footer>'
    ].join('\n'),

    diff: [
      '=== TURN 1 (ALREADY SENT IN CHAT) ===',
      'class SettlementWorker:',
      '    def __init__(self):',
      '        self.service = "checkout-settlement"',
      '        self.region = "ap-southeast-1"',
      '        self.currency = "SGD"',
      '        self.max_retries = 2',
      '        self.timeout_ms = 3000',
      '        self.use_jitter = False',
      '        self.batch_limit = 250',
      '',
      '    def can_retry(self, status_code, attempt):',
      '        return attempt < self.max_retries and status_code in (408, 429, 500, 502, 503, 504)',
      '',
      '=== TURN 2 (YOUR EDITED VERSION) ===',
      'class SettlementWorker:',
      '    def __init__(self):',
      '        self.service = "checkout-settlement"',
      '        self.region = "ap-southeast-1"',
      '        self.currency = "SGD"',
      '        self.max_retries = 5',
      '        self.timeout_ms = 1200',
      '        self.use_jitter = True',
      '        self.batch_limit = 250',
      '',
      '    def can_retry(self, status_code, attempt):',
      '        return attempt < self.max_retries and status_code in (408, 429, 500, 502, 503, 504)'
    ].join('\n'),

    chat: [
      'USER: Hi! We need to migrate our user session store from PostgreSQL 15 to Redis 7 next Tuesday with zero downtime and zero forced logouts. How should we sequence it?',
      'ASSISTANT: Use a 3-phase dual-write rollout. Phase 1: write every new or updated session to both PostgreSQL and Redis while still reading from PostgreSQL.',
      'USER: Makes sense. How do we avoid logging out users whose sessions were created before Phase 1 when we flip reads over to Redis?',
      'ASSISTANT: Phase 2: switch reads to Redis-first with a lazy PostgreSQL read-through fallback. On a Redis miss, fetch from PostgreSQL, backfill Redis with a 24-hour rolling TTL, and return seamlessly.',
      'USER: Lock in these exact specs: key prefix sess:v2:, MessagePack binary encoding instead of JSON, and max 40 Redis connections per pod.',
      'ASSISTANT: Locked: Redis namespace sess:v2:, MessagePack serialization (~35% less RAM), dual-write + read-through lazy backfill (24h TTL), and pool cap 40/pod.',
      'USER: Add a safety circuit breaker if Redis p99 latency exceeds 12ms for 30 seconds, plus 48h shadow parity checks before dropping the Postgres table.',
      'ASSISTANT: Added: automatic fallback to PostgreSQL-only reads if Redis p99 > 12ms for 30s, followed by 48h shadow parity verification prior to Phase 3 cleanup.'
    ].join('\n\n')
  }

  function estTok(str) {
    const s = String(str || '')
    if (!s) return 0
    const wb = root.Waterbrr || {}
    if (wb.tokenizer) {
      if (typeof wb.tokenizer.estimateTokens === 'function') return wb.tokenizer.estimateTokens(s)
      if (typeof wb.tokenizer.countTokens === 'function') return wb.tokenizer.countTokens(s)
    }
    return Math.max(1, Math.ceil(s.length / 4))
  }

  function unwrapText(res) {
    if (typeof res === 'string') return res
    if (!res || typeof res !== 'object') return null
    const keys = ['text', 'output', 'packed', 'capsule', 'pruned', 'delta', 'markdown', 'result', 'compressed']
    for (const k of keys) {
      if (typeof res[k] === 'string' && res[k].trim()) return res[k]
    }
    return null
  }

  function callEngineMethod(mod, preferred, argSets, prevStr) {
    if (!mod || typeof mod !== 'object') return null
    const skipRe = /^(?:decode|restore|verify|is|has|check|parse|inspectCurrent|hydrate|record|reset|clear|count|estimate|alloc|lookup)/i
    const names = []
    for (const p of preferred) {
      if (typeof mod[p] === 'function') names.push(p)
    }
    for (const k of Object.keys(mod)) {
      if (typeof mod[k] === 'function' && !names.includes(k) && !skipRe.test(k)) names.push(k)
    }
    const baseTrim = String(prevStr || '').trim()
    for (const fn of names) {
      for (const args of argSets) {
        try {
          const out = unwrapText(mod[fn].apply(mod, args))
          if (out && out.trim() && out.trim() !== baseTrim) return out
        } catch (e) {}
      }
    }
    return null
  }

  function packJsonSegment(rawText, mode) {
    const trimmed = String(rawText || '').trim()
    if (!trimmed.startsWith('[')) return null
    let depth = 0
    let inStr = false
    let esc = false
    let endIdx = -1
    let idx = -1
    while ((idx += 1) < trimmed.length) {
      const ch = trimmed.charAt(idx)
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
      } else {
        if (ch === '"') inStr = true
        else if (ch === '[') depth += 1
        else if (ch === ']') {
          depth -= 1
          if (depth === 0) {
            endIdx = idx
            break
          }
        }
      }
    }
    if (endIdx < 0) return null
    const jsonPart = trimmed.slice(0, endIdx + 1)
    const tailPart = trimmed.slice(endIdx + 1).trim()
    let parsed = null
    try {
      parsed = JSON.parse(jsonPart)
    } catch (e) {
      return null
    }
    if (!Array.isArray(parsed) || parsed.length === 0) return null

    if (mode === 'safe') {
      const minStr = JSON.stringify(parsed)
      return { text: tailPart ? (minStr + '\n\n' + tailPart) : minStr, label: 'JSON Minify (' + parsed.length + ' rows)' }
    }

    const wb = root.Waterbrr || {}
    if (tailPart && wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
      const fullRes = wb.losslessPack.optimizeStructuredOrLogs(trimmed, { mode })
      if (fullRes && fullRes.savedTokens > 0 && typeof fullRes.text === 'string') {
        return { text: fullRes.text, label: 'TOON Pack (' + parsed.length + ' rows)' }
      }
    }
    const fenced = FENCE + 'json\n' + jsonPart + '\n' + FENCE
    const lpOut = callEngineMethod(wb.losslessPack, ['optimizeStructuredOrLogs', 'tryEncodeLosslessToon', 'minifyJSONLexically'], [[jsonPart, { mode }], [fenced, { mode }]], jsonPart)
    if (lpOut) {
      const clean = lpOut.replace(new RegExp('^' + FENCE + '[a-z]*\\n|\\n' + FENCE + '$', 'gi'), '')
      return { text: tailPart ? (clean + '\n\n' + tailPart) : clean, label: 'TOON Pack (' + parsed.length + ' rows)' }
    }

    if (parsed.length >= 2 && parsed.every((r) => r && typeof r === 'object' && !Array.isArray(r))) {
      const keys = Object.keys(parsed.at(0))
      const uniform = keys.length > 0 && parsed.every((r) => {
        const rk = Object.keys(r)
        return rk.length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(r, k) && (r[k] === null || typeof r[k] !== 'object'))
      })
      if (uniform) {
        const consts = []
        const vars = []
        for (const k of keys) {
          const v0 = parsed.at(0)[k]
          if (parsed.length >= 3 && parsed.every((r) => r[k] === v0)) consts.push(k + '=' + JSON.stringify(v0))
          else vars.push(k)
        }
        const cols = vars.length > 0 ? vars : keys
        const lines = []
        if (consts.length > 0 && vars.length > 0) lines.push('@const ' + consts.join(' '))
        lines.push('rows[' + parsed.length + ']{' + cols.join(',') + '}:')
        for (const r of parsed) {
          lines.push(cols.map((k) => {
            const v = r[k]
            if (v === null || v === undefined) return ''
            if (typeof v === 'number' || typeof v === 'boolean') return String(v)
            const s = String(v)
            return /[,\n\r"]/.test(s) ? JSON.stringify(s) : s
          }).join(','))
        }
        const toon = lines.join('\n')
        return { text: tailPart ? (toon + '\n\n' + tailPart) : toon, label: 'TOON Pack (' + parsed.length + ' rows)' }
      }
    }

    const minFallback = JSON.stringify(parsed)
    return { text: tailPart ? (minFallback + '\n\n' + tailPart) : minFallback, label: 'JSON Minify (' + parsed.length + ' rows)' }
  }

  function computeSingleBoxDiff(raw, mode) {
    const m = String(raw || '').match(/^===\s*TURN\s*1[^\n]*===\n([\s\S]*?)\n===\s*TURN\s*2[^\n]*===\n([\s\S]*)$/i)
    if (!m) return null
    const baseStr = m.at(1).trim()
    const nextStr = m.at(2).trim()
    if (!baseStr || !nextStr) return null
    if (mode === 'safe') {
      return { text: nextStr, baseForTok: nextStr, label: 'Safe Passthrough (Turn 2)' }
    }

    const wb = root.Waterbrr || {}
    if (wb.differ && typeof wb.differ.recordSentPrompt === 'function' && typeof wb.differ.previewDiff === 'function') {
      wb.differ.recordSentPrompt(baseStr)
      const p = wb.differ.previewDiff(nextStr, { mode })
      if (p && p.savedTokens > 0 && typeof p.text === 'string') {
        return { text: p.text, baseForTok: nextStr, label: 'DeltaSpike Patch' }
      }
    }

    if (baseStr === nextStr) return { text: '[Identical: 0 lines changed vs Turn 1]', baseForTok: nextStr, label: 'DeltaSpike (0 changes)' }
    const a = baseStr.split('\n')
    const b = nextStr.split('\n')
    const out = ['[DeltaSpike Patch vs Turn 1 - apply edits below]:']
    const maxLen = Math.max(a.length, b.length)
    let i = -1
    let edits = 0
    while ((i += 1) < maxLen) {
      const la = i < a.length ? a.at(i) : undefined
      const lb = i < b.length ? b.at(i) : undefined
      if (la !== lb) {
        edits += 1
        out.push('@@ line ' + (i + 1) + ' @@')
        if (la !== undefined) out.push('- ' + la)
        if (lb !== undefined) out.push('+ ' + lb)
      }
    }
    return { text: out.join('\n'), baseForTok: nextStr, label: 'DeltaSpike (' + edits + ' lines)' }
  }

  function compactChatThread(raw, mode) {
    const blocks = String(raw || '').split(/\n(?=(?:USER|ASSISTANT|Human|AI)\s*:)/i).map((s) => s.trim()).filter(Boolean)
    if (blocks.length < 3) return null
    const wb = root.Waterbrr || {}
    if (wb.chrysalis && typeof wb.chrysalis.inspectCurrentThread === 'function') {
      try {
        const vDoc = new DOMParser().parseFromString('<!doctype html><html><body><main></main></body></html>', 'text/html')
        const main = vDoc.querySelector('main')
        for (const blk of blocks) {
          const m = blk.match(/^(USER|ASSISTANT|Human|AI)\s*:\s*([\s\S]*)$/i)
          if (!m) continue
          const div = vDoc.createElement('div')
          div.setAttribute('data-message-author-role', /^(?:user|human)$/i.test(m.at(1)) ? 'user' : 'assistant')
          div.textContent = m.at(2).trim()
          main.appendChild(div)
        }
        const audit = wb.chrysalis.inspectCurrentThread(vDoc, 'chatgpt.com', { mode })
        if (audit && typeof audit.capsule === 'string' && audit.capsule.trim()) {
          return { text: audit.capsule, label: 'Chrysalis (' + blocks.length + ' turns)' }
        }
      } catch (e) {}
    }
    const goals = []
    const locked = []
    for (const blk of blocks) {
      const m = blk.match(/^(USER|ASSISTANT|Human|AI)\s*:\s*([\s\S]*)$/i)
      if (!m) continue
      const isU = /^(?:user|human)$/i.test(m.at(1))
      const body = m.at(2).replace(/\b(?:hi|hello|absolutely|makes sense|great idea)[!.,\s]*/gi, '').trim()
      const first = body.split(/(?<=[.?!])\s+/).at(0) || body
      if (isU) goals.push('- ' + first.slice(0, 160))
      else locked.push('- ' + first.slice(0, 180))
    }
    const out = ['[Context Capsule - ' + blocks.length + ' turns compacted]']
    if (goals.length > 0) out.push('Goals:\n' + goals.slice(0, 4).join('\n'))
    if (locked.length > 0) out.push('Decisions:\n' + locked.slice(0, 4).join('\n'))
    return { text: out.join('\n'), label: 'Chrysalis (' + blocks.length + ' turns)' }
  }

  function lookupAnyHandle(h) {
    const wb = root.Waterbrr || {}
    if (wb.enterpriseDlp && typeof wb.enterpriseDlp.lookupPiiHandle === 'function') {
      const p = wb.enterpriseDlp.lookupPiiHandle(h)
      if (typeof p === 'string' && p !== h) return p
    }
    if (wb.splicer && typeof wb.splicer.restoreHandlesInString === 'function') {
      const r = wb.splicer.restoreHandlesInString(h, { maskSecrets: false })
      if (typeof r === 'string' && r !== h) return r
    }
    return null
  }

  function executePipeline(raw, mode, redactLabels) {
    const wb = root.Waterbrr || {}
    let working = String(raw || '')
    const firedStages = []
    let effectiveInText = working

    if (!working.trim()) {
      return { text: '', inText: '', firedStages: [], vaultPairs: [], hasDlp: false }
    }

    const diffOut = computeSingleBoxDiff(working, mode)
    if (diffOut) {
      working = diffOut.text
      effectiveInText = diffOut.baseForTok
      firedStages.push(diffOut.label)
    }

    if (!diffOut && mode !== 'safe' && /<(?:header|nav|main|article|footer|aside|script|style)\b[\s\S]*>/i.test(working)) {
      if (wb.xylem && typeof wb.xylem.extractSemanticText === 'function') {
        const cleaned = wb.xylem.extractSemanticText(working, '')
        if (cleaned && cleaned.trim() && cleaned.length < working.length) {
          working = cleaned
          firedStages.push('XylemDOM HTML Strip')
        }
      }
    }

    let hasDlp = false
    if (wb.enterpriseDlp && typeof wb.enterpriseDlp.scanFullEnterpriseText === 'function') {
      const ent = wb.enterpriseDlp.scanFullEnterpriseText(working, {
        commit: !redactLabels,
        redactLabels
      })
      if (ent && ent.totalFindings > 0) {
        working = ent.text
        hasDlp = true
        firedStages.push('DLP Shield (' + ent.totalFindings + ' protected)')
      }
    }

    if (!redactLabels && mode !== 'safe' && wb.splicer) {
      const spliced = callEngineMethod(wb.splicer, ['splicePrompt', 'splice', 'compress'], [[working, { commit: true }], [working]], working)
      if (spliced && spliced !== working) {
        working = spliced
        const uCount = (working.match(/\b_[up]\d+\b/g) || []).length
        if (uCount > 0) firedStages.push('SpliceBPE (' + uCount + ' URL/path)')
      }
    }

    if (!diffOut) {
      const packed = packJsonSegment(working, mode)
      if (packed && packed.text.length < working.length) {
        working = packed.text
        firedStages.push(packed.label)
      } else if (/^(?:USER|ASSISTANT)\s*:/im.test(working) && mode !== 'safe') {
        const cap = compactChatThread(working, mode)
        if (cap && cap.text.length < working.length) {
          working = cap.text
          firedStages.push(cap.label)
        }
      } else if (mode !== 'safe' && wb.pruner) {
        const pruned = callEngineMethod(wb.pruner, ['pruneText', 'telegraphicCompress'], [[working, { mode }], [working]], working)
        if (pruned && pruned.length < working.length) {
          working = pruned
          firedStages.push('OccamSink Pruner')
        }
      }
    }

    const seen = new Set()
    const vaultPairs = []
    for (const h of (working.match(/\b_[tuapihek]\d+\b/g) || [])) {
      if (seen.has(h)) continue
      seen.add(h)
      const val = lookupAnyHandle(h)
      if (val) vaultPairs.push({ handle: h, raw: val })
    }

    return { text: working, inText: effectiveInText, firedStages, vaultPairs, hasDlp: hasDlp || vaultPairs.length > 0 }
  }

  function calcTiles(w, h) {
    const tx = Math.max(1, Math.ceil(w / 512))
    const ty = Math.max(1, Math.ceil(h / 512))
    const tiles = tx * ty
    return { tiles, tok: 85 + tiles * 170 }
  }

  function mount() {
    const get = (id) => document.getElementById(id)
    const engineSel = get('engine')
    const tierBtns = Array.from(document.querySelectorAll('.tier-btn'))
    const presetBtns = Array.from(document.querySelectorAll('.preset-pill'))
    const filePicker = get('file-picker')

    const textGrid = get('text-grid')
    const imageGrid = get('image-grid')
    const inputEl = get('input')
    const outputEl = get('output')
    const inputMeta = get('input-meta')
    const outputMeta = get('output-meta')
    const pasteBtn = get('paste-btn')
    const clearBtn = get('clear')
    const runBtn = get('run')
    const copyBtn = get('copy')

    const vaultModeSeg = get('vault-mode-seg')
    const btnHandle = get('btn-mode-handle')
    const btnRedact = get('btn-mode-redact')
    const stagePills = get('stage-pills')
    const latencyStat = get('latency-stat')
    const vaultDrawer = get('vault-drawer')
    const vaultChips = get('vault-chips')
    const toggleRestoreBtn = get('toggle-restore-demo')
    const restoreDemoBox = get('restore-demo-box')

    const imgInCvs = get('img-in-canvas')
    const imgOutCvs = get('img-out-canvas')
    const imgInMeta = get('img-in-meta')
    const imgOutMeta = get('img-out-meta')
    const imgSavedMeta = get('img-saved-meta')
    const imgEdge = get('img-edge')
    const imgMime = get('img-mime')
    const imgDownload = get('img-download')

    let mode = 'balanced'
    let redactLabels = false
    let showRestoreDemo = false
    let curImgBlob = null
    let curImgName = 'diagram.png'
    let optImgBlob = null
    let optImgExt = '.webp'
    let curVaultPairs = []

    function renderRestoreDemo() {
      if (!showRestoreDemo || curVaultPairs.length === 0) {
        restoreDemoBox.hidden = true
        return
      }
      restoreDemoBox.hidden = false
      const topHandles = curVaultPairs.slice(0, 3).map((x) => x.handle).join(', ')
      const wireLine = 'Cloud AI sees only:  Confirmed record for ' + topHandles
      let localLine = 'Confirmed record for ' + topHandles
      for (const pair of curVaultPairs) {
        localLine = localLine.split(pair.handle).join(pair.raw)
      }
      restoreDemoBox.textContent = wireLine + '\nBrowser restores:    ' + localLine
    }

    function runLiveText() {
      if (!imageGrid.hidden) return
      const t0 = performance.now()
      const res = executePipeline(inputEl.value, mode, redactLabels)
      const ms = performance.now() - t0

      outputEl.value = res.text
      curVaultPairs = res.vaultPairs
      vaultModeSeg.hidden = !res.hasDlp && !redactLabels

      const inTok = estTok(res.inText)
      const outTok = estTok(res.text)
      const inBytes = new Blob([inputEl.value]).size
      const savedTok = Math.max(0, inTok - outTok)
      const pct = inTok > 0 ? Math.round((savedTok / inTok) * 100) : 0

      inputMeta.textContent = inTok.toLocaleString('en-US') + ' tok \u00B7 ' + inBytes.toLocaleString('en-US') + ' B'
      outputMeta.textContent = savedTok > 0
        ? (outTok.toLocaleString('en-US') + ' tok  (-' + savedTok.toLocaleString('en-US') + ' tok / -' + pct + '%)')
        : (outTok.toLocaleString('en-US') + ' tok')
      latencyStat.textContent = ms.toFixed(1) + ' ms'

      stagePills.replaceChildren()
      if (!inputEl.value.trim()) {
        const idle = document.createElement('span')
        idle.className = 'stage-tag is-idle'
        idle.textContent = 'Ready: type, paste, or drop a file'
        stagePills.appendChild(idle)
      } else if (res.firedStages.length === 0) {
        const pass = document.createElement('span')
        pass.className = 'stage-tag is-idle'
        pass.textContent = 'Passthrough: 0 changes (already concise & clean)'
        stagePills.appendChild(pass)
      } else {
        for (const st of res.firedStages) {
          const tag = document.createElement('span')
          tag.className = 'stage-tag is-active'
          tag.textContent = st
          stagePills.appendChild(tag)
        }
      }

      if (curVaultPairs.length > 0) {
        vaultDrawer.hidden = false
        vaultChips.replaceChildren()
        for (const p of curVaultPairs.slice(0, 8)) {
          const chip = document.createElement('span')
          chip.className = 'v-chip'
          const kEl = document.createElement('code')
          kEl.textContent = p.handle
          const vEl = document.createElement('span')
          const clipped = p.raw.length > 30 ? (p.raw.slice(0, 27) + '...') : p.raw
          vEl.textContent = ' = ' + clipped
          chip.appendChild(kEl)
          chip.appendChild(vEl)
          vaultChips.appendChild(chip)
        }
        renderRestoreDemo()
      } else {
        vaultDrawer.hidden = true
        restoreDemoBox.hidden = true
      }
    }

    async function renderImageOptimizer(blob, fileName) {
      if (!blob) return
      textGrid.hidden = true
      imageGrid.hidden = false
      curImgBlob = blob
      curImgName = fileName || 'image.png'

      const bmp = await createImageBitmap(blob)
      const ow = bmp.width
      const oh = bmp.height
      imgInCvs.width = ow
      imgInCvs.height = oh
      imgInCvs.getContext('2d', { willReadFrequently: true }).drawImage(bmp, 0, 0)

      let stageBmp = bmp
      const wbIp = root.Waterbrr && root.Waterbrr.imagepack
      if (mode !== 'safe' && wbIp && typeof wbIp.optimizeImageFile === 'function') {
        const srcFile = blob instanceof File ? blob : new File(Array.of(blob), curImgName, { type: blob.type || 'image/png' })
        const fp = await wbIp.optimizeImageFile(srcFile, { mode }).catch(() => null)
        if (fp && fp.changed && fp.file) {
          const croppedBmp = await createImageBitmap(fp.file).catch(() => null)
          if (croppedBmp) {
            try { bmp.close() } catch (e) {}
            stageBmp = croppedBmp
          }
        }
      }

      const maxE = Number(imgEdge.value) || 1024
      const mime = imgMime.value || 'image/webp'
      const scale = Math.min(1, maxE / Math.max(stageBmp.width, stageBmp.height))
      const nw = Math.max(1, Math.round(stageBmp.width * scale))
      const nh = Math.max(1, Math.round(stageBmp.height * scale))

      imgOutCvs.width = nw
      imgOutCvs.height = nh
      const ctx = imgOutCvs.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(stageBmp, 0, 0, nw, nh)
      try { stageBmp.close() } catch (e) {}

      const outB = await new Promise((resolve) => imgOutCvs.toBlob(resolve, mime, 0.86))
      optImgBlob = outB
      optImgExt = mime === 'image/png' ? '.png' : (mime === 'image/jpeg' ? '.jpg' : '.webp')

      const vIn = calcTiles(ow, oh)
      const vOut = calcTiles(nw, nh)
      const savedTok = Math.max(0, vIn.tok - vOut.tok)
      const pct = vIn.tok > 0 ? Math.round((savedTok / vIn.tok) * 100) : 0

      imgInMeta.textContent = curImgName + ' \u00B7 ' + ow + 'x' + oh + ' px \u00B7 ' + (blob.size / 1024).toFixed(1) + ' KB \u00B7 ' + vIn.tiles + ' vision tiles (' + vIn.tok + ' tok)'
      imgOutMeta.textContent = nw + 'x' + nh + ' px \u00B7 ' + (outB ? (outB.size / 1024).toFixed(1) : '0') + ' KB \u00B7 ' + vOut.tiles + ' vision tiles (' + vOut.tok + ' tok)'
      imgSavedMeta.textContent = savedTok > 0 ? ('-' + savedTok + ' tok (-' + pct + '%)') : (vOut.tok + ' tok')
    }

    async function buildSampleDiagramBlob() {
      const c = document.createElement('canvas')
      c.width = 2200
      c.height = 1400
      const g = c.getContext('2d', { willReadFrequently: true })
      g.fillStyle = '#070b14'
      g.fillRect(0, 0, 2200, 1400)
      g.strokeStyle = '#2dd4bf'
      g.lineWidth = 8
      g.strokeRect(80, 80, 2040, 1240)
      g.fillStyle = '#111b30'
      g.fillRect(160, 420, 560, 340)
      g.fillRect(820, 420, 560, 340)
      g.fillRect(1480, 420, 560, 340)
      g.fillStyle = '#f8fafc'
      g.font = 'bold 56px sans-serif'
      g.fillText('2200x1400 High-DPI System Architecture', 160, 250)
      g.fillStyle = '#38bdf8'
      g.font = 'bold 40px sans-serif'
      g.fillText('1. Local Browser', 265, 605)
      g.fillText('2. RAM DLP Vault', 935, 605)
      g.fillText('3. AI Cloud Host', 1605, 605)
      return new Promise((resolve) => c.toBlob(resolve, 'image/png'))
    }

    async function handleFileInput(fileObj) {
      if (!fileObj) return
      const name = String(fileObj.name || '')
      const type = String(fileObj.type || '')
      for (const b of presetBtns) b.classList.remove('is-active')

      if (type.startsWith('image/') || /\.(?:jpe?g|png|webp|gif|bmp)$/i.test(name)) {
        await renderImageOptimizer(fileObj, name)
        return
      }

      imageGrid.hidden = true
      textGrid.hidden = false
      const wb = root.Waterbrr || {}
      if (wb.enterpriseDlp && typeof wb.enterpriseDlp.inspectUploadedFile === 'function') {
        const audit = await wb.enterpriseDlp.inspectUploadedFile(fileObj, { mode: 'safe', reviewImages: false })
        if (audit && audit.unscannable) {
          inputEl.value = ''
          outputEl.value = '[FAIL-CLOSED ZERO-TRUST HOLD]\n' + name + ': ' + audit.summary
          stagePills.replaceChildren()
          const holdTag = document.createElement('span')
          holdTag.className = 'stage-tag is-active'
          holdTag.textContent = 'Blocked Unscannable Binary'
          stagePills.appendChild(holdTag)
          return
        }
        if (audit && audit.sanitizedPromptText) {
          let rawBody = audit.sanitizedPromptText
            .replace(/^\[Handles[^\n]*\n+/i, '')
            .replace(/^\[Sanitized[^\n]*\n+/i, '')
          if (wb.splicer && typeof wb.splicer.restoreHandlesInString === 'function') {
            rawBody = wb.splicer.restoreHandlesInString(rawBody, { maskSecrets: false })
          }
          if (wb.enterpriseDlp && typeof wb.enterpriseDlp.lookupPiiHandle === 'function') {
            rawBody = rawBody.replace(/\b_(?:e|k)\d+\b/g, (h) => wb.enterpriseDlp.lookupPiiHandle(h) || h)
          }
          inputEl.value = rawBody.trim()
          runLiveText()
          return
        }
      }
      inputEl.value = await fileObj.text().catch(() => '')
      runLiveText()
    }

    async function selectPreset(key) {
      for (const b of presetBtns) {
        b.classList.toggle('is-active', b.getAttribute('data-preset') === key)
      }
      if (key === 'image') {
        if (engineSel) engineSel.value = 'imagepack'
        const blob = curImgBlob || await buildSampleDiagramBlob()
        await renderImageOptimizer(blob, curImgBlob ? curImgName : 'architecture_2200x1400.png')
        return
      }
      imageGrid.hidden = true
      textGrid.hidden = false
      const mapEng = { pii: 'splicer', json: 'chromamorph', logs: 'pruner', html: 'xylem', diff: 'deltaspike', chat: 'chrysalis' }
      if (engineSel && mapEng[key]) engineSel.value = mapEng[key]
      inputEl.value = PRESETS[key] || PRESETS.pii
      runLiveText()
    }

    let timer = null
    inputEl.addEventListener('input', () => {
      clearTimeout(timer)
      timer = setTimeout(runLiveText, 45)
    })

    for (const b of presetBtns) {
      b.addEventListener('click', () => selectPreset(b.getAttribute('data-preset')))
    }

    for (const tb of tierBtns) {
      tb.addEventListener('click', () => {
        mode = tb.getAttribute('data-mode') || 'balanced'
        for (const x of tierBtns) x.classList.toggle('is-active', x === tb)
        if (!imageGrid.hidden && curImgBlob) {
          renderImageOptimizer(curImgBlob, curImgName)
        } else {
          runLiveText()
        }
      })
    }

    if (engineSel) {
      engineSel.addEventListener('change', () => {
        const rev = { splicer: 'pii', chromamorph: 'json', pruner: 'logs', xylem: 'html', deltaspike: 'diff', chrysalis: 'chat', imagepack: 'image' }
        selectPreset(rev[engineSel.value] || 'pii')
      })
    }

    btnHandle.addEventListener('click', () => {
      redactLabels = false
      btnHandle.classList.add('is-active')
      btnRedact.classList.remove('is-active')
      runLiveText()
    })

    btnRedact.addEventListener('click', () => {
      redactLabels = true
      btnRedact.classList.add('is-active')
      btnHandle.classList.remove('is-active')
      runLiveText()
    })

    toggleRestoreBtn.addEventListener('click', () => {
      showRestoreDemo = !showRestoreDemo
      toggleRestoreBtn.textContent = showRestoreDemo ? 'Hide AI Reply Demo' : 'Simulate AI Reply Restore'
      renderRestoreDemo()
    })

    clearBtn.addEventListener('click', () => {
      for (const b of presetBtns) b.classList.remove('is-active')
      inputEl.value = ''
      runLiveText()
      inputEl.focus()
    })

    pasteBtn.addEventListener('click', async () => {
      try {
        const clip = await navigator.clipboard.readText()
        if (clip) {
          for (const b of presetBtns) b.classList.remove('is-active')
          inputEl.value = clip
          runLiveText()
        }
      } catch (e) {
        inputEl.focus()
      }
    })

    runBtn.addEventListener('click', runLiveText)

    copyBtn.addEventListener('click', async () => {
      if (!outputEl.value) return
      try {
        await navigator.clipboard.writeText(outputEl.value)
        copyBtn.textContent = 'Copied!'
        setTimeout(() => { copyBtn.textContent = 'Copy Output' }, 1000)
      } catch (e) {
        outputEl.select()
      }
    })

    filePicker.addEventListener('change', () => {
      const f = filePicker.files && filePicker.files.item(0)
      if (f) handleFileInput(f)
      filePicker.value = ''
    })

    imgEdge.addEventListener('change', () => {
      if (curImgBlob) renderImageOptimizer(curImgBlob, curImgName)
    })

    imgMime.addEventListener('change', () => {
      if (curImgBlob) renderImageOptimizer(curImgBlob, curImgName)
    })

    imgDownload.addEventListener('click', () => {
      if (!optImgBlob) return
      const u = URL.createObjectURL(optImgBlob)
      const a = document.createElement('a')
      a.href = u
      a.download = String(curImgName || 'image').replace(/\.[^.]+$/, '') + '_optimized' + optImgExt
      a.click()
      setTimeout(() => URL.revokeObjectURL(u), 3000)
    })

    window.addEventListener('dragover', (e) => e.preventDefault())
    window.addEventListener('drop', (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.item(0)
      if (f) {
        e.preventDefault()
        handleFileInput(f)
      }
    })

    window.addEventListener('paste', (e) => {
      const f = e.clipboardData && e.clipboardData.files && e.clipboardData.files.item(0)
      if (f && f.type.startsWith('image/')) {
        e.preventDefault()
        handleFileInput(f)
      }
    })

    selectPreset('pii')
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true })
  } else {
    mount()
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

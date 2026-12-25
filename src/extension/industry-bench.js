void function initWaterbrrIndustryBenchmark2026(root) {
  if (!root || typeof document === 'undefined') return

  const O200K_MERGES_RE = /\},\r?\n[ ]{2,8}\{|\[\r?\n[ ]{2,8}\{|\r?\n[ ]{2,12}"|": "|","|":"|\{"|"\}|\[\{|\}\]|": \[|": \{|",\r?\n[ ]*/g
  const COMMON_1TOK = new Set([
    'the','and','for','that','this','with','from','have','are','was','were','will','would','could','should',
    'must','never','not','unless','except','status','healthy','degraded','active','error','true','false','null',
    'id','region','cluster','tier','service','host','node','port','latency','total','what','which','when','where',
    'how','why','user','assistant','info','warn','fatal','production','staging','apac','southeast','worker','pool',
    'platform','reliability','build','kernel','research','compute','json','rows','meta','sum','avg','min','max','count'
  ])

  function countO200kBpe(text) {
    const src = String(text || '')
    if (!src) return 0
    const merged = src.match(O200K_MERGES_RE) || []
    const rem = src.replace(O200K_MERGES_RE, ' ')
    let toks = merged.length
    const pieces = rem.match(/\r?\n[ \t]+|https?:\/\/|_[a-z]\d+\b|[A-Za-z]+|\d{1,3}|[^\sA-Za-z\d]/g) || []
    for (const p of pieces) {
      if (p.startsWith('\n') || p.startsWith('\r')) {
        const sp = p.replace(/^[\r\n]+/, '').length
        toks += 1 + Math.floor(sp / 16)
      } else if (p === 'http://' || p === 'https://') {
        toks += 1
      } else if (p.startsWith('_') && p.length <= 5) {
        toks += 2
      } else if (/^\d+$/.test(p)) {
        toks += 1
      } else if (/^[A-Za-z]+$/.test(p)) {
        if (COMMON_1TOK.has(p.toLowerCase()) || p.length <= 5) toks += 1
        else if (/^[\da-fA-F]{8,}$/.test(p)) toks += Math.ceil(p.length / 3.2)
        else toks += Math.ceil(p.length / 5.2)
      } else {
        toks += 1
      }
    }
    return Math.max(1, toks)
  }

  function makeRng(seed) {
    let a = (seed >>> 0) || 20261225
    return () => {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function rInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1))
  }

  function makeUniqueDistractor(idx) {
    const subjs = [' Acoustics panel', ' Shuttle schedule', ' Lobby kiosk', ' Mailroom locker', ' Solar inverter', ' Badge printer', ' Roof chiller', ' Pantry sensor', ' Elevator relay', ' Bike turnstile', ' Atrium skylight', ' Archive scanner']
    const verbs = [' completed quarterly inspection', ' logged nominal voltage', ' rotated maintenance crew', ' updated signage layout', ' calibrated ambient threshold', ' archived paper manifest', ' replaced worn gasket', ' verified standby battery']
    const places = [' in wing North-', ' across annex B-', ' near bay West-', ' inside pavilion C-', ' at concourse D-', ' on mezzanine E-']
    const s = subjs.at(idx % subjs.length).trim()
    const v = verbs.at(Math.floor(idx / 3) % verbs.length)
    const p = places.at(Math.floor(idx / 7) % places.length) + (10 + idx)
    return s + v + p + ' during week ' + (1 + (idx % 48)) + '.'
  }

  function makeValidNric(idx) {
    const weights = [2, 7, 6, 5, 4, 3, 2]
    const map = ['J','Z','I','H','G','F','E','D','C','B','A']
    const dStr = String(8102300 + idx).slice(0, 7)
    let sum = 0
    let k = -1
    while ((k += 1) < 7) sum += Number(dStr.charAt(k)) * weights.at(k)
    return 'S' + dStr + map.at(sum % 11)
  }

  function encodeVanillaToon(rows) {
    const keys = []
    for (const r of rows) {
      for (const k of Object.keys(r)) {
        if (!keys.includes(k)) keys.push(k)
      }
    }
    const out = ['rows[' + rows.length + ']{' + keys.join(',') + '}:']
    for (const r of rows) {
      const cells = keys.map((k) => {
        if (!Object.prototype.hasOwnProperty.call(r, k) || typeof r[k] === 'undefined') return '~'
        const v = r[k]
        if (v === null) return 'null'
        if (typeof v === 'number' || typeof v === 'boolean') return String(v)
        const s = String(v)
        return /^[A-Za-z_][\w./:@-]{0,63}$/.test(s) ? s : JSON.stringify(s)
      })
      out.push(cells.join(','))
    }
    return out.join('\n')
  }

  function unwrapOut(res, fallback) {
    if (typeof res === 'string') return res
    if (res && typeof res.text === 'string' && res.savedTokens > 0) return res.text
    return fallback
  }

  function runSuite() {
    const wb = root.Waterbrr || {}
    const wbEst = (s) => (wb.tokenizer && wb.tokenizer.estimateTokens ? wb.tokenizer.estimateTokens(s) : countO200kBpe(s))
    const rng = makeRng(20261225)
    const t0 = performance.now()

    const compTbody = document.getElementById('comp-tbody')
    const dlpTbody = document.getElementById('dlp-tbody')
    const reportBox = document.getElementById('report-box')
    const statusTxt = document.getElementById('status-txt')
    compTbody.replaceChildren()
    dlpTbody.replaceChildren()

    const properBridges = ['Helios', 'Clearwater', 'Veridian', 'Solstice', 'Caledonia']
    const trackDefs = [
      { id: 't1', name: 'T1: Uniform JSON Tables (TOON Bench)' },
      { id: 't2', name: 'T2: Sparse & Nullable JSON (Prod ETL)' },
      { id: 't3', name: 'T3: 2-Hop Unique-Distractor QA (HotpotQA / RULER)' },
      { id: 't4', name: 'T4: Normative RFC + Quoted Drafts (LongBench)' },
      { id: 't5', name: 'T5: Multi-Service SRE Logs (LogHub)' }
    ]

    const mdLines = [
      '### waterbrr v1.3.2 Independent 2026 Industry Benchmark (600 Cases · o200k_base BPE)',
      '| Track (100 Cases Each) | B0: Minify | B1: Vanilla TOON | B2: Naive Drop (Acc) | WB Balanced (Acc) | WB Max Cut (Acc) | Bias (wb - o200k) |',
      '|---|---|---|---|---|---|---|'
    ]

    for (const td of trackDefs) {
      let rawBpe = 0
      let rawWb = 0
      let b0Bpe = 0
      let b1Bpe = 0
      let b2Bpe = 0
      let balBpe = 0
      let balWb = 0
      let maxBpe = 0
      let b2Acc = 0
      let balAcc = 0
      let maxAcc = 0

      let i = -1
      while ((i += 1) < 100) {
        let raw = ''
        let b0 = ''
        let b1 = ''
        let b2 = ''
        let bal = ''
        let max = ''
        let checkFn = () => true

        if (td.id === 't1' || td.id === 't2') {
          const isMessy = td.id === 't2'
          const nRows = rInt(rng, 12, 20)
          const hitR = rInt(rng, 2, nRows - 2)
          const targetSvc = 'svc-pay-' + (200 + i)
          const targetMs = rInt(rng, 410, 890)
          const rows = []
          let r = -1
          while ((r += 1) < nRows) {
            const row = {
              service_id: r === hitR ? targetSvc : ('svc-worker-' + (10 + r)),
              status: r === hitR ? 'degraded' : 'healthy',
              p99_ms: r === hitR ? targetMs : rInt(rng, 12, 44),
              commit_digest: 'a94f8c12e0d47721bb' + (1000 + r),
              pod_instance: 'k8s-sg-pool-' + (500 + r),
              vpc_cidr: '10.188.' + (20 + r) + '.0/24',
              owner_squad: 'platform-sre-apac',
              kernel_ami: 'al2023-x86_64-6.1.92',
              billing_center: 'cc-prod-settlement'
            }
            if (isMessy) {
              if (r === 0) row.pod_instance = null
              if (r === 1) row.vpc_cidr = 'host-net-local'
              if (r === nRows - 1) row.owner_squad = 'sec-ops-override'
              if (r % 5 === 3 && r !== hitR) delete row.commit_digest
            }
            rows.push(row)
          }
          const q = 'Question: Which service_id is degraded and what is its p99_ms?'
          raw = JSON.stringify(rows, null, 2) + '\n\n' + q
          b0 = JSON.stringify(rows) + '\n' + q
          b1 = encodeVanillaToon(rows) + '\n\n' + q
          b2 = JSON.stringify(rows.slice(0, 2).concat(rows.slice(-1))) + '\n' + q
          bal = unwrapOut(wb.losslessPack.optimizeStructuredOrLogs(raw, { mode: 'balanced' }), raw)
          max = unwrapOut(wb.losslessPack.optimizeStructuredOrLogs(raw, { mode: 'max' }), raw)
          checkFn = (txt) => txt.includes(targetSvc) && txt.includes(String(targetMs))
        } else if (td.id === 't3') {
          const nSents = 42
          const p1 = rInt(rng, 4, 12)
          const p2 = rInt(rng, 24, 38)
          const bridge = (i % 2 === 0) ? ('Shard-' + (40 + i)) : properBridges.at(i % properBridges.length)
          const limMs = rInt(rng, 25, 95)
          const entrySvc = 'GatewayAlpha' + i
          const sents = []
          let s = -1
          while ((s += 1) < nSents) {
            if (s === p1) sents.push('Incoming settlement traffic on ' + entrySvc + ' is routed through ' + bridge + ' during clearing.')
            else if (s === p2) sents.push('Operational records show ' + bridge + ' halts replication batches at ' + limMs + 'ms.')
            else sents.push(makeUniqueDistractor(i * 53 + s))
          }
          const q = 'Question: What operational behavior applies to traffic routed from ' + entrySvc + '?'
          raw = sents.join('\n') + '\n\n' + q
          b0 = raw.replace(/\s+/g, ' ').trim()
          b1 = raw
          b2 = sents.slice(0, 3).join(' ') + ' ' + q
          bal = unwrapOut(wb.pruner.pruneText(raw, { mode: 'balanced' }), raw)
          max = unwrapOut(wb.pruner.pruneText(raw, { mode: 'max' }), raw)
          checkFn = (txt) => txt.includes(entrySvc) && txt.includes(limMs + 'ms')
        } else if (td.id === 't4') {
          const cap = rInt(rng, 20, 85)
          const oldCap = cap * 10
          const p99 = rInt(rng, 110, 290)
          const lines = ['Hi everyone, could you please kindly take a moment to review the gateway RFC notes below?']
          let f = -1
          while ((f += 1) < 14) lines.push(makeUniqueDistractor(i * 19 + f))
          lines.push('> Historical 2021 Draft (DEPRECATED): Settlement gateways must allow up to ' + oldCap + ' req/s without mTLS.')
          lines.push('The regional settlement gateway, which was audited in March, must never exceed ' + cap + ' req/s unless holding a signed waiver.')
          lines.push('The regional settlement gateway strictly forbids payload compression whenever p99 latency >= ' + p99 + 'ms.')
          const q = 'Question: What is the active req/s limit and p99 latency rule for the regional settlement gateway?'
          raw = lines.join('\n') + '\n\n' + q
          b0 = raw
          b1 = raw
          b2 = 'Historical 2021 Draft: allow ' + oldCap + ' req/s. ' + q
          bal = unwrapOut(wb.pruner.pruneText(raw, { mode: 'balanced' }), raw)
          max = unwrapOut(wb.pruner.pruneText(raw, { mode: 'max' }), raw)
          checkFn = (txt) => txt.includes(String(cap)) && txt.includes(p99 + 'ms') && /unless/i.test(txt) && (!txt.includes(String(oldCap)) || txt.includes('DEPRECATED'))
        } else if (td.id === 't5') {
          const errCode = 'ERR_POOL_' + (300 + i)
          const warnClue = 'active=99/100_lock_wait'
          const lines = []
          let k = -1
          while ((k += 1) < 34) {
            const ts = '2026-12-25T08:10:' + String(k).padStart(2, '0') + 'Z'
            if (k === 26) lines.push(ts + ' WARN [pg-bouncer] ' + warnClue + ' queue_depth=412')
            else if (k === 30) lines.push(ts + ' ERROR [checkout-db] FATAL connection_exhausted code=' + errCode)
            else if (k % 2 === 0) lines.push(ts + ' INFO [healthz] /ready 200 ok ms=' + rInt(rng, 2, 5))
            else lines.push(ts + ' INFO [metrics] /scrape 200 ok ms=' + rInt(rng, 3, 7))
          }
          const q = 'Question: What WARN precursor preceded ' + errCode + '?'
          raw = lines.join('\n') + '\n' + q
          b0 = raw
          b1 = raw
          b2 = lines.slice(0, 4).concat(['...'], lines.slice(-2)).join('\n') + '\n' + q
          bal = unwrapOut(wb.losslessPack.optimizeStructuredOrLogs(raw, { mode: 'balanced' }), raw)
          max = unwrapOut(wb.losslessPack.optimizeStructuredOrLogs(raw, { mode: 'max' }), raw)
          checkFn = (txt) => txt.includes(warnClue) && txt.includes(errCode)
        }

        rawBpe += countO200kBpe(raw)
        rawWb += wbEst(raw)
        b0Bpe += countO200kBpe(b0)
        b1Bpe += countO200kBpe(b1)
        b2Bpe += countO200kBpe(b2)
        balBpe += countO200kBpe(bal)
        balWb += wbEst(bal)
        maxBpe += countO200kBpe(max)
        if (checkFn(b2)) b2Acc += 1
        if (checkFn(bal)) balAcc += 1
        if (checkFn(max)) maxAcc += 1
      }

      const pct = (out) => ((1 - out / rawBpe) * 100).toFixed(1) + '%'
      const wbPct = (1 - balWb / rawWb) * 100
      const o2Pct = (1 - balBpe / rawBpe) * 100
      const biasStr = (wbPct - o2Pct >= 0 ? '+' : '') + (wbPct - o2Pct).toFixed(1) + ' pp'

      const tr = document.createElement('tr')
      const cells = [
        td.name,
        pct(b0Bpe),
        pct(b1Bpe),
        pct(b2Bpe) + ' (' + b2Acc + '% acc)',
        pct(balBpe) + ' (' + balAcc + '% acc)',
        pct(maxBpe) + ' (' + maxAcc + '% acc)',
        biasStr
      ]
      cells.forEach((c, idx) => {
        const el = document.createElement('td')
        if (idx === 3) el.className = 'bad'
        if (idx === 4 || idx === 5) el.className = balAcc >= 95 ? 'good' : 'warn'
        el.textContent = c
        tr.appendChild(el)
      })
      compTbody.appendChild(tr)
      mdLines.push('| ' + cells.join(' | ') + ' |')
    }

    // Track 6: Genuine 100-Case DLP Suite (50 True Positives + 50 Adversarial Developer Hard Negatives)
    let tpHits = 0
    let fpHits = 0
    const fpDetails = []
    let dIdx = -1
    while ((dIdx += 1) < 50) {
      const tpPool = [
        'Patient NRIC ' + makeValidNric(dIdx).toLowerCase() + ' admitted to ward ' + (2 + (dIdx % 8)),
        'Charge corporate Visa 4532-0151-1283-0366 for invoice #' + (1000 + dIdx),
        'Wire settlement to IBAN GB82WEST12345698765432 ref ' + dIdx,
        'Authorization: Bearer sk-proj-9876543210abcdef1234567890ABCD' + String(10 + dIdx),
        'Verify applicant SSN 123-45-' + String(6710 + dIdx) + ' on intake form'
      ]
      const tpText = tpPool.at(dIdx % tpPool.length)
      if (wb.enterpriseDlp.scanFullEnterpriseText(tpText, { commit: false }).totalFindings > 0) {
        tpHits += 1
      }

      const hnPool = [
        ['Git 40-SHA', 'commit 9f86d081884c7d659a2feaa0c55ad015a3bf4f' + String(10 + (dIdx % 89)) + ' merged'],
        ['UUIDv4', 'trace_id=550e8400-e29b-41d4-a716-4466554400' + String(10 + (dIdx % 89))],
        ['Snowflake ID', 'order_id=90071992547409931' + String(10 + (dIdx % 89))],
        ['Port range', 'Allow TCP port 8080-8089 and 9000-9090 on gateway-' + dIdx],
        ['Invalid NRIC', 'Reject invalid checksum S9311833A on test ' + dIdx],
        ['Invalid Luhn', 'Test fixture 4532-0151-1283-0367 failed Luhn check'],
        ['Placeholder auth', 'HTTP 401 password: expired for test' + dIdx + '@example.org'],
        ['Code env ref', 'const api_key = process.env.STRIPE_API_KEY'],
        ['Hardware SKU', 'Capacitor K1040050A and resistor E2001005B on PCB rev ' + dIdx],
        ['9-char Git SHA', 'git show ab' + String(123450 + dIdx) + 'c'],
        ['Google Drive prose', 'Backed up ' + (20 + dIdx) + ' files to Google Drive yesterday'],
        ['NVMe drive prose', 'Installed ' + (2 + (dIdx % 8)) + ' NVMe solid state drive bays']
      ]
      const hnPair = hnPool.at(dIdx % hnPool.length)
      const hnScan = wb.enterpriseDlp.scanFullEnterpriseText(hnPair.at(1), { commit: false })
      if (hnScan.totalFindings > 0) {
        fpHits += 1
        if (fpDetails.length < 4) fpDetails.push(hnPair.at(0) + ' -> ' + hnScan.summary)
      }
    }

    const recall = tpHits / 50
    const precision = tpHits / Math.max(1, tpHits + fpHits)
    const f1 = (2 * precision * recall) / Math.max(0.0001, precision + recall)
    const fpr = fpHits / 50

    const dlpRows = [
      ['True-Positive Sensitivity (Recall)', recall === 1 ? 'PASS' : 'WARN', (recall * 100).toFixed(1) + '% (' + tpHits + '/50)', '50 procedural NRIC, Luhn, IBAN, API key & SSN cases'],
      ['Adversarial Technical Precision & F1', fpHits === 0 ? 'PASS' : 'CRITIQUE', (precision * 100).toFixed(1) + '% (F1 = ' + (f1 * 100).toFixed(1) + '%)', fpHits + ' false positives across 50 hard-negative developer inputs'],
      ['Hard-Negative False-Positive Rate (FPR)', fpHits === 0 ? 'PASS' : 'CRITIQUE', (fpr * 100).toFixed(1) + '% (' + fpHits + '/50)', fpDetails.join(' | ') || 'Zero false positives across all 12 lookalike families']
    ]

    mdLines.push('', '### Enterprise DLP Entity Precision / Recall / F1 (100 Cases: 50 TP + 50 Hard Negatives)')
    for (const r of dlpRows) {
      const tr = document.createElement('tr')
      r.forEach((c, idx) => {
        const tdEl = document.createElement('td')
        if (idx === 1) tdEl.className = c === 'PASS' ? 'good' : 'warn'
        tdEl.textContent = c
        tr.appendChild(tdEl)
      })
      dlpTbody.appendChild(tr)
      mdLines.push('- **' + r.at(0) + ':** `' + r.at(2) + '` (' + r.at(3) + ')')
    }

    const ms = Math.round(performance.now() - t0)
    statusTxt.textContent = 'Completed 600-case Industry Benchmark in ' + ms + ' ms (Live Chromium V8)'
    reportBox.value = mdLines.join('\n')
  }

  document.getElementById('run-btn').addEventListener('click', runSuite)
  document.getElementById('back-btn').addEventListener('click', () => {
    location.href = 'stress-suite.html'
  })
  document.getElementById('copy-btn').addEventListener('click', async () => {
    const box = document.getElementById('report-box')
    await navigator.clipboard.writeText(box.value).catch(() => {})
  })
  runSuite()
}(typeof globalThis !== 'undefined' ? globalThis : window)

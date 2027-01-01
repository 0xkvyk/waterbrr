void function initWaterbrrDifferentialV12Audit(root) {
  if (!root || typeof document === 'undefined') return

  const FENCE = '\x60\x60\x60'
  const ST_CHARS = 'JZIHGFEDCBA'
  const FG_CHARS = 'XWUTRQPNMLK'
  const M_CHARS = 'XWUTRQPNJLK'
  const NRIC_W = Array.of(2, 7, 6, 5, 4, 3, 2)

  function createRng(seedVal) {
    let a = (Number(seedVal) >>> 0) || 970497806
    return function nextRand() {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function rInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1))
  }

  function rPick(rng, arr) {
    return arr.at(Math.floor(rng() * arr.length))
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
    if (res.changed === false) return null
    const keys = Array.of('text', 'output', 'packed', 'capsule', 'pruned', 'delta', 'markdown', 'result', 'compressed')
    for (const k of keys) {
      if (typeof res[k] === 'string' && res[k].trim()) return res[k]
    }
    return null
  }

  function callDifferExact(differMod, baseStr, nextStr, tier) {
    if (!differMod || typeof differMod !== 'object') return null
    if (typeof differMod.recordSentPrompt === 'function') {
      try { differMod.recordSentPrompt(baseStr) } catch (e) {}
    }
    const skipRe = /^(?:record|reset|clear|restore|decode|is|has|verify|get|set)/i
    const argVariants = Array.of(
      Array.of(nextStr, { mode: tier, allowProjection: tier === 'max' }),
      Array.of(baseStr, nextStr, { mode: tier, baselineConfirmed: true }),
      Array.of(nextStr, baseStr, { mode: tier, baselineConfirmed: true }),
      Array.of(nextStr)
    )
    const baseTrim = nextStr.trim()
    const orderedFns = ['previewDiff'].concat(Object.keys(differMod).filter((k) => k !== 'previewDiff'))
    for (const fn of orderedFns) {
      if (typeof differMod[fn] !== 'function' || skipRe.test(fn)) continue
      for (const args of argVariants) {
        try {
          const out = unwrapText(differMod[fn].apply(differMod, args))
          if (out && out.trim() && out.trim() !== baseTrim) return out
        } catch (e) {}
      }
    }
    return null
  }

  function callSplicerExact(splicerMod, inputStr) {
    if (!splicerMod || typeof splicerMod !== 'object') return null
    const skipRe = /^(?:restore|decode|reset|clear|is|has|wbEnt)/i
    const baseTrim = inputStr.trim()
    for (const fn of Object.keys(splicerMod)) {
      if (typeof splicerMod[fn] !== 'function' || skipRe.test(fn)) continue
      for (const args of Array.of(Array.of(inputStr, { commit: true }), Array.of(inputStr))) {
        try {
          const out = unwrapText(splicerMod[fn].apply(splicerMod, args))
          if (out && out.trim() && out.trim() !== baseTrim) return out
        } catch (e) {}
      }
    }
    return null
  }

  function makeSgNric(rng, wantValid) {
    const prefixes = 'STFGM'
    const pfx = prefixes.charAt(rInt(rng, 0, 4))
    let digits = ''
    let sum = 0
    let i = -1
    while ((i += 1) < 7) {
      const d = rInt(rng, 0, 9)
      digits += String(d)
      sum += d * NRIC_W.at(i)
    }
    if (pfx === 'T' || pfx === 'G') sum += 4
    else if (pfx === 'M') sum += 3
    const rem = sum % 11
    const tbl = (pfx === 'S' || pfx === 'T') ? ST_CHARS : (pfx === 'M' ? M_CHARS : FG_CHARS)
    const validChar = tbl.charAt(rem)
    if (wantValid) {
      const full = pfx + digits + validChar
      return rng() < 0.5 ? full.toLowerCase() : full
    }
    const badRem = (rem + rInt(rng, 1, 10)) % 11
    return pfx + digits + tbl.charAt(badRem)
  }

  function makeLuhnCard(rng, wantValid) {
    const bins = Array.of('4532', '4916', '5425', '5105', '3782')
    const bin = rPick(rng, bins)
    const targetLen = bin === '3782' ? 15 : 16
    let body = bin
    while (body.length < targetLen - 1) {
      body += String(rInt(rng, 0, 9))
    }
    let sum = 0
    let alt = true
    let idx = body.length
    while ((idx -= 1) >= 0) {
      let n = body.charCodeAt(idx) - 48
      if (alt) {
        n *= 2
        if (n > 9) n -= 9
      }
      sum += n
      alt = !alt
    }
    const validChk = (10 - (sum % 10)) % 10
    if (!wantValid) {
      const badChk = (validChk + rInt(rng, 1, 9)) % 10
      return body + String(badChk)
    }
    const full = body + String(validChk)
    if (targetLen === 16 && rng() < 0.5) {
      return full.slice(0, 4) + '-' + full.slice(4, 8) + '-' + full.slice(8, 12) + '-' + full.slice(12)
    }
    return full
  }

  function makeIban(rng, wantValid) {
    const ccs = Array.of('GB', 'DE', 'SG', 'NL', 'FR')
    const cc = rPick(rng, ccs)
    const bank = rPick(rng, Array.of('WEST', 'DEUT', 'DBSS', 'ABNA', 'BNPA'))
    let digits = ''
    let i = -1
    while ((i += 1) < 14) {
      digits += String(rInt(rng, 0, 9))
    }
    const bban = bank + digits
    const rearr = bban + cc + '00'
    let numStr = ''
    let j = -1
    while ((j += 1) < rearr.length) {
      const code = rearr.charCodeAt(j)
      if (code >= 48 && code <= 57) numStr += rearr.charAt(j)
      else numStr += String(code - 55)
    }
    const rem = Number(BigInt(numStr) % 97n)
    const chk = 98 - rem
    if (!wantValid) {
      const bad = chk === 42 ? 43 : 42
      return cc + String(bad).padStart(2, '0') + bban
    }
    const full = cc + String(chk).padStart(2, '0') + bban
    return rng() < 0.4 ? full.toLowerCase() : full
  }

  function crc32Bytes(u8) {
    let crc = -1
    let i = -1
    while ((i += 1) < u8.length) {
      crc ^= u8.at(i)
      let bit = -1
      while ((bit += 1) < 8) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
      }
    }
    return (crc ^ -1) >>> 0
  }

  async function compressRawBytes(u8, format) {
    const cs = new CompressionStream(format)
    const writer = cs.writable.getWriter()
    writer.write(u8)
    writer.close()
    const buf = await new Response(cs.readable).arrayBuffer()
    return new Uint8Array(buf)
  }

  async function buildOpenXmlZipFile(entries, fileName, mime) {
    const enc = new TextEncoder()
    const localParts = []
    const centralParts = []
    let offset = 0

    for (const item of entries) {
      const nameU8 = enc.encode(item.path)
      const rawU8 = enc.encode(item.xml)
      const crc = crc32Bytes(rawU8)
      const compU8 = await compressRawBytes(rawU8, 'deflate-raw')

      const lfh = new Uint8Array(30 + nameU8.length + compU8.length)
      const ldv = new DataView(lfh.buffer)
      ldv.setUint32(0, 0x04034b50, true)
      ldv.setUint16(4, 20, true)
      ldv.setUint16(8, 8, true)
      ldv.setUint32(14, crc, true)
      ldv.setUint32(18, compU8.length, true)
      ldv.setUint32(22, rawU8.length, true)
      ldv.setUint16(26, nameU8.length, true)
      lfh.set(nameU8, 30)
      lfh.set(compU8, 30 + nameU8.length)
      localParts.push(lfh)

      const cdfh = new Uint8Array(46 + nameU8.length)
      const cdv = new DataView(cdfh.buffer)
      cdv.setUint32(0, 0x02014b50, true)
      cdv.setUint16(4, 20, true)
      cdv.setUint16(6, 20, true)
      cdv.setUint16(10, 8, true)
      cdv.setUint32(16, crc, true)
      cdv.setUint32(20, compU8.length, true)
      cdv.setUint32(24, rawU8.length, true)
      cdv.setUint16(28, nameU8.length, true)
      cdv.setUint32(42, offset, true)
      cdfh.set(nameU8, 46)
      centralParts.push(cdfh)

      offset += lfh.length
    }

    let cdSize = 0
    for (const c of centralParts) cdSize += c.length
    const eocd = new Uint8Array(22)
    const edv = new DataView(eocd.buffer)
    edv.setUint32(0, 0x06054b50, true)
    edv.setUint16(8, entries.length, true)
    edv.setUint16(10, entries.length, true)
    edv.setUint32(12, cdSize, true)
    edv.setUint32(16, offset, true)

    return new File(localParts.concat(centralParts).concat(Array.of(eocd)), fileName, { type: mime })
  }

  async function buildFlatePdfFile(rng, nric, card, apiKey, encryptedHold) {
    const enc = new TextEncoder()
    if (encryptedHold) {
      const lockBytes = enc.encode('%PDF-1.4\n1 0 obj << /Type /Catalog /Encrypt 2 0 R >> endobj\n%%EOF\n')
      return new File(Array.of(lockBytes), 'locked_' + rInt(rng, 100, 999) + '.pdf', { type: 'application/pdf' })
    }
    const splitA = nric.slice(0, 4)
    const splitB = nric.slice(4)
    const streamTxt = 'BT /F1 12 Tf 72 720 Td [(Patient)-220(Dr.)-200(Evelyn)-200(Tan)] TJ 0 -20 Td [(ID:)-200(' + splitA + ')-16(' + splitB + ')] TJ 0 -20 Td (Visa: ' + card + ') Tj 0 -20 Td (Key: ' + apiKey + ') Tj ET'
    const zlibU8 = await compressRawBytes(enc.encode(streamTxt), 'deflate')
    const headU8 = enc.encode('%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Filter /FlateDecode /Length ' + zlibU8.length + ' >>\nstream\n')
    const footU8 = enc.encode('\nendstream\nendobj\n%%EOF\n')
    return new File(Array.of(headU8, zlibU8, footU8), 'discharge_' + rInt(rng, 100, 999) + '.pdf', { type: 'application/pdf' })
  }

  function percentile(sortedArr, p) {
    if (sortedArr.length === 0) return 0
    const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.floor(sortedArr.length * p)))
    return sortedArr.at(idx)
  }

  let activeRunToken = 0
  let currentSeed = 970497806
  let currentTier = 'balanced'

  function mount() {
    const get = (id) => document.getElementById(id)
    const banner = get('status-banner')
    const kpiPass = get('kpi-pass')
    const kpiSaved = get('kpi-saved')
    const kpiPct = get('kpi-pct')
    const kpiLat = get('kpi-lat')
    const kpiLatSub = get('kpi-lat-sub')
    const tbody = get('suite-tbody')
    const compareSec = get('compare-section')
    const compareTbody = get('compare-tbody')
    const mdBox = get('md-report')
    const tierBtns = Array.from(document.querySelectorAll('.tier-btn'))
    const compareBtn = get('compare-all-btn')
    const seedBtn = get('new-seed-btn')
    const copyBtn = get('copy-md-btn')

    function resetKpisImmediately(labelStr) {
      banner.className = 'banner is-running'
      banner.textContent = labelStr
      kpiPass.textContent = 'Running...'
      kpiSaved.textContent = 'Running...'
      kpiPct.textContent = 'Running...'
      kpiLat.textContent = 'Running...'
      kpiLatSub.textContent = 'Measuring live P50 / P95...'
      tbody.replaceChildren()
      mdBox.value = 'Executing live zero-fallback V8 cases...'
    }

    async function runSingleTierPass(seedNum, tier, myToken, silentTable) {
      const wb = root.Waterbrr || {}
      const rng = createRng(seedNum)
      const isMax = tier === 'max'
      const opts = { mode: tier, allowProjection: isMax }
      const wallStart = performance.now()

      const suiteSpecs = Array.of(
        { id: 'json', title: '1. JSON & Nested Envelopes (TOON + BigInt)', count: 150, isGuard: false, isDiff: false },
        { id: 'tsv', title: '2. Markdown Pipe & Wide TSV Tables', count: 120, isGuard: false, isDiff: false },
        { id: 'logs', title: '3. SRE Heartbeat Logs & Stack Traces', count: 130, isGuard: false, isDiff: false },
        { id: 'prose', title: '4. Prose + Negations + Multi-Part Recall', count: 130, isGuard: false, isDiff: false },
        { id: 'splice', title: '5. SpliceBPE URLs, Paths & Cloud Keys', count: 100, isGuard: false, isDiff: false },
        { id: 'delta', title: '6. DeltaSpike Cross-Turn Code Diffs', count: 100, isGuard: false, isDiff: false },
        { id: 'htmlchat', title: '7. Chrysalis Threads & XylemDOM HTML', count: 120, isGuard: false, isDiff: false },
        { id: 'vision', title: '8. ImagePack / FoveaPack Vision PNGs', count: 50, isGuard: false, isDiff: false },
        { id: 'pii', title: '9. Enterprise PII Checksums (NRIC, Luhn, IBAN)', count: 120, isGuard: false, isDiff: false },
        { id: 'files', title: '10. Binary PDF (Flate+TJ), XLSX & DOCX File DLP', count: 80, isGuard: false, isDiff: false },
        { id: 'guards', title: '11. Adversarial Checksum & Hands-Off Guards (0%)', count: 100, isGuard: true, isDiff: false },
        { id: 'diffjson', title: '12. [DIFF] Wide 10-Col JSON + Query Projection', count: 100, isGuard: false, isDiff: true },
        { id: 'difftable', title: '13. [DIFF] Wide 9-Col Pipe & TSV + Query Projection', count: 100, isGuard: false, isDiff: true },
        { id: 'diffprose', title: '14. [DIFF] Multi-Paragraph Briefing + Telegraphic Max', count: 100, isGuard: false, isDiff: true }
      )

      let completedCases = 0
      let totalPassed = 0
      let totalCases = 0
      let compInTok = 0
      let compOutTok = 0
      let allInTok = 0
      let allOutTok = 0
      const allLatencies = []
      const summaryRows = []
      const sharedCanvas = document.createElement('canvas')

      for (const sp of suiteSpecs) {
        if (myToken !== activeRunToken) return null
        let sPassed = 0
        let sInTok = 0
        let sOutTok = 0
        const sLat = []

        let idx = -1
        while ((idx += 1) < sp.count) {
          if (idx % 25 === 0) {
            banner.textContent = 'Running zero-fallback V8 audit [' + tier.toUpperCase() + ']... ' + completedCases + ' / 1,500 cases (' + sp.title + ')'
            await new Promise((r) => setTimeout(r, 0))
            if (myToken !== activeRunToken) return null
          }

          const t0 = performance.now()
          let inTok = 0
          let outTok = 0
          let ok = false

          if (sp.id === 'json') {
            const nRows = rInt(rng, 8, 18)
            const region = rPick(rng, Array.of('ap-southeast-1', 'us-east-1', 'eu-west-1'))
            const arr = []
            let r = -1
            while ((r += 1) < nRows) {
              arr.push({
                id: 'srv-' + (1000 + r),
                region,
                cluster: 'core-sg-prod',
                tier: rPick(rng, Array.of('prod', 'staging')),
                healthy: rng() > 0.15,
                latency_ms: rInt(rng, 8, 290),
                fee_usd: Number((0.0001 * rInt(rng, 11, 99)).toFixed(4))
              })
            }
            const raw = JSON.stringify(arr, null, 2)
            let out = raw
            if (tier === 'safe') {
              const minRes = wb.losslessPack && typeof wb.losslessPack.minifyJSONLexically === 'function'
                ? unwrapText(wb.losslessPack.minifyJSONLexically(raw))
                : null
              if (minRes) out = minRes
            } else {
              let packed = wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function'
                ? unwrapText(wb.losslessPack.optimizeStructuredOrLogs(raw, opts))
                : null
              if (!packed && wb.losslessPack && typeof wb.losslessPack.tryEncodeLosslessToon === 'function') {
                packed = unwrapText(wb.losslessPack.tryEncodeLosslessToon(raw, opts))
              }
              if (!packed && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
                packed = unwrapText(wb.chromamorph.transcodeInPrompt(raw, opts))
              }
              if (packed) out = packed
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = out !== raw && outTok < inTok && out.includes('srv-1000')
          } else if (sp.id === 'tsv') {
            const nRows = rInt(rng, 8, 16)
            let raw = ''
            if (idx % 2 === 0) {
              const lines = Array.of('id\tenv\tregion\tcluster\tstatus\tcpu_pct')
              let r = -1
              while ((r += 1) < nRows) {
                lines.push('node-' + (10 + r) + '\tproduction\tap-southeast-1\tsg-core-01\tactive\t' + rInt(rng, 15, 88))
              }
              raw = lines.join('\n')
            } else {
              const lines = Array.of('| id | env | region | cluster | status | cpu_pct |', '| --- | --- | --- | --- | --- | --- |')
              let r = -1
              while ((r += 1) < nRows) {
                lines.push('| node-' + (10 + r) + ' | production | ap-southeast-1 | sg-core-01 | active | ' + rInt(rng, 15, 88) + ' |')
              }
              raw = lines.join('\n')
            }
            let out = raw
            if (tier !== 'safe' && wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
              const packed = unwrapText(wb.losslessPack.optimizeStructuredOrLogs(raw, opts))
              if (packed) out = packed
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = tier === 'safe' ? (out === raw) : (out !== raw && outTok < inTok && out.includes('node-10'))
          } else if (sp.id === 'logs') {
            const nBeats = rInt(rng, 7, 16)
            const errCode = 'ERR_WAL_' + rInt(rng, 100, 999)
            const lines = []
            let b = -1
            while ((b += 1) < nBeats) {
              lines.push('2026-12-24T10:00:' + String(10 + b).padStart(2, '0') + 'Z INFO [probe] /healthz 200 ok ms=' + rInt(rng, 2, 6))
            }
            lines.push('2026-12-24T10:00:59Z ERROR [db] FATAL failover code=' + errCode)
            const raw = lines.join('\n') + '\nWhat caused ' + errCode + '?'
            let out = raw
            if (tier !== 'safe') {
              let folded = wb.losslessPack && typeof wb.losslessPack.foldRepeatedLogsSafe === 'function'
                ? unwrapText(wb.losslessPack.foldRepeatedLogsSafe(raw, opts))
                : null
              if (!folded && wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
                folded = unwrapText(wb.losslessPack.optimizeStructuredOrLogs(raw, opts))
              }
              if (!folded && wb.pruner && typeof wb.pruner.pruneText === 'function') {
                folded = unwrapText(wb.pruner.pruneText(raw, opts))
              }
              if (folded) out = folded
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = out.includes(errCode) && (tier === 'safe' ? out === raw : (out !== raw && outTok < inTok))
          } else if (sp.id === 'prose') {
            const targetPort = String(rInt(rng, 3000, 9090))
            const raw = 'Hi team, could you please kindly take a moment to review this note? First and foremost, thank you all for joining the call today, and please remember to submit your travel expense forms by Friday afternoon. Do NOT restart the primary database node on port ' + targetPort + ' during peak traffic hours because active clinical transactions will abort immediately. Please do not hesitate to reach out if you have any questions whatsoever! Why must port ' + targetPort + ' stay online?'
            let out = raw
            if (tier !== 'safe' && wb.pruner && typeof wb.pruner.pruneText === 'function') {
              const pr = unwrapText(wb.pruner.pruneText(raw, opts))
              if (pr) out = pr
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = out.includes(targetPort) && /not/i.test(out) && (tier === 'safe' ? out === raw : (out !== raw && outTok < inTok))
          } else if (sp.id === 'splice') {
            const randKey = 'sk-proj-' + String(rInt(rng, 100000, 999999)) + 'AbCdEfGhIjKlMnOpQrStUvWxYz987654'
            const longUrl = 'https://gateway.internal.corp.example.org/v2/clusters/ap-southeast-1/webhooks/dispatch?attempt=' + rInt(rng, 1, 9) + '&trace=abcdef1234567890'
            const raw = 'POST ' + longUrl + '\nRetry ' + longUrl + '\nAuthorization: Bearer ' + randKey + '\nCheck 401.'
            let out = raw
            if (wb.dlp && typeof wb.dlp.vaultSecrets === 'function') {
              out = wb.dlp.vaultSecrets(out, true).text
            }
            if (tier !== 'safe' && wb.splicer) {
              const spOut = callSplicerExact(wb.splicer, out)
              if (spOut) out = spOut
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            const singlePair = 'https://www.coursera.org/degrees/msc-cs-' + idx + '\nvs\nhttps://www.coursera.org/degrees/msc-ml-' + idx
            const singleCheck = (tier !== 'safe' && wb.splicer) ? (callSplicerExact(wb.splicer, singlePair) || singlePair) : singlePair
            const singleUnblinded = singleCheck.includes('https://www.coursera.org/degrees/msc-cs-' + idx) && !/\b_u\d+\b/.test(singleCheck)
            const witnessOk = tier === 'safe' ? true : (out.includes('[Ref _u') && /\b_u\d+\b/.test(out))
            ok = !out.includes(randKey) && witnessOk && singleUnblinded && outTok < inTok
          } else if (sp.id === 'delta') {
            const nLines = rInt(rng, 18, 28)
            const baseLines = []
            let l = -1
            while ((l += 1) < nLines) {
              baseLines.push('config_param_' + l + ' = "stable_value_' + (100 + l) + '"')
            }
            const nextLines = baseLines.slice()
            const mutIdx = rInt(rng, 2, nLines - 2)
            const newVal = 'updated_retry_' + rInt(rng, 500, 999)
            nextLines.splice(mutIdx, 1, 'config_param_' + mutIdx + ' = "' + newVal + '"')
            const baseStr = baseLines.join('\n')
            const nextStr = nextLines.join('\n')
            let out = nextStr
            if (tier !== 'safe' && wb.differ) {
              const dOut = callDifferExact(wb.differ, baseStr, nextStr, tier)
              if (dOut) out = dOut
            }
            inTok = estTok(nextStr)
            outTok = estTok(out)
            ok = out.includes(newVal) && (tier === 'safe' ? out === nextStr : (out !== nextStr && outTok < inTok))
          } else if (sp.id === 'htmlchat') {
            if (idx % 2 === 0) {
              const hTitle = 'Migration Guide ' + rInt(rng, 10, 99)
              const rawHtml = '<header><nav><a href="/">Home</a><a href="/login">Login</a></nav></header><aside aria-hidden="true">Ad promo banner</aside><div hidden>SEO hidden text</div><main><article><h1>' + hTitle + '</h1><p>Backfill nullable columns in 5000-row batches before adding check constraints.</p></article></main><footer>Copyright 2026</footer>'
              const cleaned = (tier !== 'safe' && wb.xylem) ? wb.xylem.extractSemanticText(rawHtml, '') : rawHtml
              inTok = estTok(rawHtml)
              outTok = estTok(cleaned)
              ok = cleaned.includes(hTitle) && (tier === 'safe' ? cleaned === rawHtml : outTok < inTok)
            } else {
              const ttlHrs = rInt(rng, 12, 72)
              const turns = Array.of(
                'USER: Hi! We need zero-downtime Redis session migration this week. How should we start?',
                'ASSISTANT: Start with Phase 1 dual-write to PostgreSQL and Redis while reading from PostgreSQL at all times until parity passes.',
                'USER: Great idea! Let us set rolling TTL to ' + ttlHrs + ' hours and use MessagePack binary encoding to cut memory.',
                'ASSISTANT: Locked in: ' + ttlHrs + 'h rolling TTL, MessagePack binary serialization, and lazy read-through backfill on cache miss.',
                'USER: Add a p99 > 12ms circuit breaker for 30 seconds and 48h shadow parity checks before retirement.',
                'ASSISTANT: Added automatic PostgreSQL fallback when Redis p99 > 12ms over 30s plus 48h shadow parity verification.'
              )
              const rawChat = turns.join('\n\n')
              let outChat = rawChat
              if (tier !== 'safe' && wb.chrysalis && typeof wb.chrysalis.inspectCurrentThread === 'function') {
                const vDoc = new DOMParser().parseFromString('<!doctype html><html><body><main></main></body></html>', 'text/html')
                const m = vDoc.querySelector('main')
                for (const tLine of turns) {
                  const d = vDoc.createElement('div')
                  d.setAttribute('data-message-author-role', tLine.startsWith('USER:') ? 'user' : 'assistant')
                  d.textContent = tLine.replace(/^(?:USER|ASSISTANT):\s*/, '')
                  m.appendChild(d)
                }
                const aud = wb.chrysalis.inspectCurrentThread(vDoc, 'chatgpt.com', opts)
                if (aud && aud.capsule) outChat = aud.capsule
              }
              let handoffOk = true
              if (wb.vault && typeof wb.vault.stageHandlesForNewChat === 'function') {
                const oldSc = 'chatgpt.com::/c/stress-old-' + idx
                const newSc = 'chatgpt.com::/c/stress-new-' + idx
                const hSecret = 'sk-proj-handoff' + (1000 + idx)
                wb.vault.saveMapping('_k77', hSecret, oldSc)
                const stCnt = wb.vault.stageHandlesForNewChat('Keep _k77 active', { fromScope: oldSc, host: 'chatgpt.com' })
                const prCnt = wb.vault.promotePendingScope(newSc, 'chatgpt.com')
                handoffOk = stCnt === 1 && prCnt >= 1
              }
              inTok = estTok(rawChat)
              outTok = estTok(outChat)
              ok = handoffOk && (tier === 'safe' ? (outChat === rawChat) : (outChat !== rawChat && outTok < inTok))
            }
          } else if (sp.id === 'vision') {
            const origW = rInt(rng, 720, 1120)
            const origH = rInt(rng, 560, 840)
            sharedCanvas.width = origW
            sharedCanvas.height = origH
            const ctx = sharedCanvas.getContext('2d', { willReadFrequently: true })
            ctx.fillStyle = '#0f172a'
            ctx.fillRect(0, 0, origW, origH)
            ctx.fillStyle = '#38bdf8'
            ctx.fillRect(80, 80, 260, 160)
            ctx.fillStyle = '#f8fafc'
            ctx.font = 'bold 28px monospace'
            ctx.fillText('NODE_' + idx, 110, 170)

            const pngBlob = await new Promise((res) => sharedCanvas.toBlob(res, 'image/png'))
            if (myToken !== activeRunToken) return null
            const pngFile = new File(Array.of(pngBlob), 'fovea_' + idx + '.png', { type: 'image/png' })
            const basePatchTok = Math.ceil((origW * origH) / 784)

            if (tier === 'safe') {
              inTok = basePatchTok
              outTok = basePatchTok
              ok = true
            } else if (wb.imagepack && typeof wb.imagepack.optimizeImageFile === 'function') {
              const ipRes = await wb.imagepack.optimizeImageFile(pngFile, opts)
              if (myToken !== activeRunToken) return null
              inTok = basePatchTok
              const savedByEngine = ipRes && typeof ipRes.savedTokens === 'number' ? ipRes.savedTokens : 0
              outTok = Math.max(1, inTok - savedByEngine)
              ok = Boolean(ipRes && ipRes.changed && savedByEngine > 0 && outTok < inTok)
            } else {
              inTok = basePatchTok
              outTok = basePatchTok
              ok = false
            }
          } else if (sp.id === 'pii') {
            const nric = makeSgNric(rng, true)
            const card = makeLuhnCard(rng, true)
            const iban = makeIban(rng, true)
            const email = 'patient' + rInt(rng, 100, 999) + '@clinic-sg.org'
            const phone = '+65 9' + rInt(rng, 100, 999) + ' ' + rInt(rng, 1000, 9999)
            const raw = 'Admit Dr. Evelyn Tan, ID ' + nric + ', Card ' + card + ', IBAN ' + iban + ', email ' + email + ', tel ' + phone
            const ent = wb.enterpriseDlp.scanFullEnterpriseText(raw, { commit: true, redactLabels: false })
            const vaulted = ent.text
            let restored = vaulted
            if (wb.splicer && typeof wb.splicer.restoreHandlesInString === 'function') {
              restored = wb.splicer.restoreHandlesInString(restored, { maskSecrets: false })
            }
            restored = restored.replace(/\b_(?:e|k|c)\d+\b/g, (h) => wb.enterpriseDlp.lookupPiiHandle(h) || h)

            const zeroLeak = !vaulted.includes(nric) && !vaulted.includes(card) && !vaulted.includes(iban) && !vaulted.includes(email)
            const exactRoundTrip = restored === raw
            inTok = estTok(raw)
            outTok = estTok(vaulted)
            ok = zeroLeak && exactRoundTrip && ent.totalFindings >= 5
          } else if (sp.id === 'files') {
            const nric = makeSgNric(rng, true)
            const card = makeLuhnCard(rng, true)
            const key = 'sk-proj-' + rInt(rng, 10000, 99999) + 'XyZaBcDeFgHiJkLmNoPqRsTuVw123456'
            const subKind = idx % 4

            if (subKind === 0) {
              const pdfFile = await buildFlatePdfFile(rng, nric, card, key, false)
              const aud = await wb.enterpriseDlp.inspectUploadedFile(pdfFile, { mode: tier, reviewImages: false })
              if (myToken !== activeRunToken) return null
              const sTxt = aud && aud.sanitizedPromptText ? aud.sanitizedPromptText : ''
              const rawSourceText = 'Patient Dr. Evelyn Tan ID: ' + nric + ' Visa: ' + card + ' Key: ' + key
              inTok = estTok(rawSourceText)
              outTok = estTok(sTxt)
              ok = Boolean(aud && aud.blocked && outTok > 0 && !sTxt.includes(nric) && !sTxt.includes(card) && !sTxt.includes(key))
            } else if (subKind === 1) {
              const encPdf = await buildFlatePdfFile(rng, nric, card, key, true)
              const aud = await wb.enterpriseDlp.inspectUploadedFile(encPdf, { mode: tier, reviewImages: false })
              if (myToken !== activeRunToken) return null
              inTok = 0
              outTok = 0
              ok = Boolean(aud && aud.blocked && aud.unscannable === true)
            } else if (subKind === 2) {
              const ssXml = '<sst><si><t>Staff_ID</t></si><si><t>NRIC</t></si><si><t>Card</t></si><si><t>EMP-1</t></si><si><t>' + nric + '</t></si><si><t>' + card + '</t></si></sst>'
              const shXml = '<worksheet><sheetData><row r="1"><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c t="s"><v>2</v></c></row><row r="2"><c t="s"><v>3</v></c><c t="s"><v>4</v></c><c t="s"><v>5</v></c></row></sheetData></worksheet>'
              const xlsxFile = await buildOpenXmlZipFile(
                Array.of({ path: 'xl/sharedStrings.xml', xml: ssXml }, { path: 'xl/worksheets/sheet1.xml', xml: shXml }),
                'sheet_' + idx + '.xlsx',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              )
              const aud = await wb.enterpriseDlp.inspectUploadedFile(xlsxFile, { mode: tier, reviewImages: false })
              if (myToken !== activeRunToken) return null
              const sTxt = aud && aud.sanitizedPromptText ? aud.sanitizedPromptText : ''
              inTok = estTok(ssXml)
              outTok = estTok(sTxt)
              ok = Boolean(aud && aud.blocked && outTok > 0 && !sTxt.includes(nric) && !sTxt.includes(card))
            } else {
              const docXml = '<w:document><w:body><w:p><w:t>Briefing ID: ' + nric + ', Visa: ' + card + ', Key: ' + key + '</w:t></w:p></w:body></w:document>'
              const docxFile = await buildOpenXmlZipFile(
                Array.of({ path: 'word/document.xml', xml: docXml }),
                'brief_' + idx + '.docx',
                'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
              )
              const aud = await wb.enterpriseDlp.inspectUploadedFile(docxFile, { mode: tier, reviewImages: false })
              if (myToken !== activeRunToken) return null
              const sTxt = aud && aud.sanitizedPromptText ? aud.sanitizedPromptText : ''
              inTok = estTok(docXml)
              outTok = estTok(sTxt)
              ok = Boolean(aud && aud.blocked && outTok > 0 && !sTxt.includes(nric) && !sTxt.includes(card) && !sTxt.includes(key))
            }
          } else if (sp.id === 'guards') {
            let guardPrompt = ''
            const gType = idx % 5
            if (gType === 0) {
              const badNric = makeSgNric(rng, false)
              guardPrompt = 'Reject invalid NRIC checksum ' + badNric
            } else if (gType === 1) {
              const badCard = makeLuhnCard(rng, false)
              guardPrompt = 'Snowflake order_id 900719925474' + rInt(rng, 1000, 9999) + ' ref ' + badCard
            } else if (gType === 2) {
              const badIban = makeIban(rng, false)
              guardPrompt = 'Gateway p99 ' + rInt(rng, 8, 45) + ' ms code ' + badIban
            } else if (gType === 3) {
              guardPrompt = 'HTTP 401 password is expired for user@example.com'
            } else {
              guardPrompt = 'SELECT id, total FROM orders WHERE status != "cancelled" LIMIT ' + rInt(rng, 5, 50)
            }
            const scan = wb.enterpriseDlp.scanFullEnterpriseText(guardPrompt, { commit: false, redactLabels: false })
            let afterAll = scan.text
            if (tier !== 'safe' && wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
              const lp = unwrapText(wb.losslessPack.optimizeStructuredOrLogs(afterAll, opts))
              if (lp) afterAll = lp
            }
            if (tier !== 'safe' && wb.pruner && typeof wb.pruner.pruneText === 'function') {
              const pr = unwrapText(wb.pruner.pruneText(afterAll, opts))
              if (pr) afterAll = pr
            }
            inTok = estTok(guardPrompt)
            outTok = estTok(afterAll)
            ok = scan.totalFindings === 0 && afterAll === guardPrompt
          } else if (sp.id === 'diffjson') {
            const nRows = rInt(rng, 10, 16)
            const targetSvc = 'svc-core-' + (300 + idx)
            const arr = []
            let r = -1
            while ((r += 1) < nRows) {
              const isHit = r === 1
              arr.push({
                service_id: isHit ? targetSvc : ('svc-node-' + (10 + r)),
                status: isHit ? 'degraded' : 'healthy',
                p99_ms: isHit ? rInt(rng, 320, 740) : rInt(rng, 11, 38),
                commit_digest: 'b84e9f12c0a4d77219aa' + rInt(rng, 1000, 9999),
                pod_instance: 'k8s-ap-se1-worker-pool-' + (400 + r),
                vpc_cidr: '10.188.' + rInt(rng, 10, 90) + '.0/24',
                owner_squad: 'platform-reliability-apac',
                kernel_ami: 'al2023-x86_64-build-6.1.92',
                billing_center: 'cc-sg-research-compute',
                audit_epoch: 1766600000 + r * 120
              })
            }
            const jsonBody = JSON.stringify(arr, null, 2)
            const qText = 'Question: Which service_id has status degraded and what is its p99_ms?'
            const raw = (idx % 2 === 0 ? (FENCE + 'json\n' + jsonBody + '\n' + FENCE) : jsonBody) + '\n\n' + qText
            let out = raw
            let packed = wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function'
              ? unwrapText(wb.losslessPack.optimizeStructuredOrLogs(raw, opts))
              : null
            if (!packed && tier !== 'safe' && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
              packed = unwrapText(wb.chromamorph.transcodeInPrompt(raw, opts))
            }
            if (packed) out = packed
            inTok = estTok(raw)
            outTok = estTok(out)
            const safeExpected = idx % 2 === 0 ? (out !== raw && outTok < inTok) : (out === raw)
            ok = out.includes(targetSvc) && (tier === 'safe' ? safeExpected : (out !== raw && outTok < inTok))
          } else if (sp.id === 'difftable') {
            const nRows = rInt(rng, 10, 16)
            const targetHost = 'edge-gw-' + (500 + idx)
            const qLine = 'Question: Which host_id has err_pct above 5?'
            let raw = ''
            if (idx % 2 === 0) {
              const lines = Array.of('host_id\terr_pct\tcommit_sha\tvpc_subnet\track_slot\towner_alias\tami_tag\tcost_pool\tregion_code')
              let r = -1
              while ((r += 1) < nRows) {
                const hName = r === 2 ? targetHost : ('edge-node-' + (20 + r))
                const ePct = r === 2 ? rInt(rng, 7, 19) : 0
                lines.push(hName + '\t' + ePct + '\tsha9f8e7d6c5b' + r + '\t172.28.' + r + '.0/24\track-jurong-b' + r + '\tsre-oncall-team\tami-09fa81b2\tcc-prod-net\tap-se-1')
              }
              raw = lines.join('\n') + '\n\n' + qLine
            } else {
              const lines = Array.of(
                '| host_id | err_pct | commit_sha | vpc_subnet | rack_slot | owner_alias | ami_tag | cost_pool | region_code |',
                '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'
              )
              let r = -1
              while ((r += 1) < nRows) {
                const hName = r === 2 ? targetHost : ('edge-node-' + (20 + r))
                const ePct = r === 2 ? rInt(rng, 7, 19) : 0
                lines.push('| ' + hName + ' | ' + ePct + ' | sha9f8e7d6c5b' + r + ' | 172.28.' + r + '.0/24 | rack-jurong-b' + r + ' | sre-oncall-team | ami-09fa81b2 | cc-prod-net | ap-se-1 |')
              }
              raw = lines.join('\n') + '\n\n' + qLine
            }
            let out = raw
            if (tier !== 'safe' && wb.losslessPack && typeof wb.losslessPack.optimizeStructuredOrLogs === 'function') {
              const packed = unwrapText(wb.losslessPack.optimizeStructuredOrLogs(raw, opts))
              if (packed) out = packed
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = out.includes(targetHost) && (tier === 'safe' ? out === raw : (out !== raw && outTok < inTok))
          } else if (sp.id === 'diffprose') {
            const shardNum = rInt(rng, 10, 89)
            const portNum = String(rInt(rng, 6379, 7999))
            const raw = Array.of(
              'Hello everyone on the distribution list, could you please kindly take a few minutes out of your busy schedule to read through the operational briefing notes below? First and foremost, we would really like to thank the facilities staff and catering coordinators for organizing Tuesday lunch.',
              'In addition to the routine telemetry observations collected during the previous quarterly architecture review, several committee members had informally discussed the general possibility of refreshing the typography on internal Grafana dashboards sometime next year when design bandwidth becomes available.',
              'During active settlement windows, operators must NOT flush primary cache shard-' + shardNum + ' on port ' + portNum + ' before replica synchronization finishes because distributed ledger locks will abort immediately.',
              'Please do not hesitate to reach out on the general channel if you have any broad questions whatsoever, and have a wonderful weekend ahead! Why must shard-' + shardNum + ' on port ' + portNum + ' not be flushed during settlement?'
            ).join('\n\n')
            let out = raw
            if (tier !== 'safe' && wb.pruner && typeof wb.pruner.pruneText === 'function') {
              const pr = unwrapText(wb.pruner.pruneText(raw, opts))
              if (pr) out = pr
            }
            inTok = estTok(raw)
            outTok = estTok(out)
            ok = out.includes('shard-' + shardNum) && out.includes(portNum) && /not/i.test(out) && (tier === 'safe' ? out === raw : (out !== raw && outTok < inTok))
          }

          const dt = performance.now() - t0
          sLat.push(dt)
          allLatencies.push(dt)
          sInTok += inTok
          sOutTok += outTok
          allInTok += inTok
          allOutTok += outTok
          if (!sp.isGuard) {
            compInTok += inTok
            compOutTok += outTok
          }
          if (ok) {
            sPassed += 1
            totalPassed += 1
          }
          totalCases += 1
          completedCases += 1
        }

        if (myToken !== activeRunToken) return null
        sLat.sort((a, b) => a - b)
        const p50 = percentile(sLat, 0.5)
        const p95 = percentile(sLat, 0.95)
        const saved = sp.isGuard ? 0 : Math.max(0, sInTok - sOutTok)
        const pct = sp.isGuard ? 0 : (sInTok > 0 ? ((saved / sInTok) * 100) : 0)

        const rowObj = {
          id: sp.id,
          title: sp.title,
          isDiff: sp.isDiff,
          passed: sPassed,
          count: sp.count,
          inTok: sInTok,
          outTok: sOutTok,
          saved,
          pct,
          p50,
          p95
        }
        summaryRows.push(rowObj)

        if (!silentTable) {
          const tr = document.createElement('tr')
          if (sp.isDiff) tr.className = 'is-diff-suite'
          const cells = Array.of(
            rowObj.title,
            rowObj.passed + ' / ' + rowObj.count,
            rowObj.inTok.toLocaleString('en-US'),
            rowObj.outTok.toLocaleString('en-US'),
            '-' + rowObj.saved.toLocaleString('en-US') + ' (' + rowObj.pct.toFixed(1) + '%)',
            rowObj.p50.toFixed(2) + ' ms / ' + rowObj.p95.toFixed(2) + ' ms'
          )
          let cIdx = -1
          while ((cIdx += 1) < cells.length) {
            const td = document.createElement('td')
            if (cIdx === 1) td.className = rowObj.passed === rowObj.count ? 'pass-cell' : 'fail-cell'
            td.textContent = cells.at(cIdx)
            tr.appendChild(td)
          }
          tbody.appendChild(tr)
        }
      }

      if (myToken !== activeRunToken) return null
      const wallMs = Math.round(performance.now() - wallStart)
      allLatencies.sort((a, b) => a - b)
      return {
        seedNum,
        tier,
        wallMs,
        totalPassed,
        totalCases,
        allInTok,
        allOutTok,
        compInTok,
        compOutTok,
        netSaved: Math.max(0, allInTok - allOutTok),
        compPct: compInTok > 0 ? ((Math.max(0, compInTok - compOutTok) / compInTok) * 100) : 0,
        overallPct: allInTok > 0 ? ((Math.max(0, allInTok - allOutTok) / allInTok) * 100) : 0,
        p50: percentile(allLatencies, 0.5),
        p95: percentile(allLatencies, 0.95),
        rows: summaryRows
      }
    }

    function renderSingleResultToDom(res) {
      if (!res) return
      kpiPass.textContent = res.totalPassed.toLocaleString('en-US') + ' / ' + res.totalCases.toLocaleString('en-US')
      kpiSaved.textContent = res.netSaved.toLocaleString('en-US') + ' tok'
      kpiPct.textContent = res.compPct.toFixed(1) + '% active (' + res.overallPct.toFixed(1) + '% overall)'
      kpiLat.textContent = res.p50.toFixed(2) + ' ms P50'
      kpiLatSub.textContent = 'P95: ' + res.p95.toFixed(2) + ' ms \u00b7 Wall: ' + res.wallMs + ' ms'

      if (res.totalPassed === res.totalCases) {
        banner.className = 'banner is-pass'
        banner.textContent = 'ALL ' + res.totalCases.toLocaleString('en-US') + ' ZERO-FALLBACK TESTS PASSED (Seed ' + res.seedNum + ' \u00b7 Tier: ' + res.tier + ' \u00b7 ' + res.netSaved.toLocaleString('en-US') + ' tokens saved in ' + res.wallMs + ' ms)'
      } else {
        banner.className = 'banner is-fail'
        banner.textContent = res.totalPassed + ' / ' + res.totalCases + ' PASSED (' + (res.totalCases - res.totalPassed) + ' invariant failures detected)'
      }

      const mdLines = Array.of(
        '### waterbrr v1.8.0 Differential V8 & Enterprise DLP Audit (1,500 Cases)',
        '- **Seed:** `' + res.seedNum + '` | **Tier:** `' + res.tier + '` | **Wall Time:** `' + res.wallMs + ' ms`',
        '- **Invariant Pass Rate:** `' + res.totalPassed + ' / ' + res.totalCases + '` (`1,400 active + 100 negative guards`)',
        '- **Net Tokens Saved:** `' + res.netSaved.toLocaleString('en-US') + ' tok` (`' + res.compPct.toFixed(1) + '%` active / `' + res.overallPct.toFixed(1) + '%` overall)',
        '- **Latency:** `' + res.p50.toFixed(2) + ' ms P50` / `' + res.p95.toFixed(2) + ' ms P95`',
        '',
        '| Suite | Passed | Input Tok | Output Tok | Saved (%) | P50 / P95 |',
        '|---|---|---|---|---|---|'
      )
      for (const r of res.rows) {
        mdLines.push('| ' + r.title + ' | ' + r.passed + '/' + r.count + ' | ' + r.inTok.toLocaleString('en-US') + ' | ' + r.outTok.toLocaleString('en-US') + ' | -' + r.saved.toLocaleString('en-US') + ' (' + r.pct.toFixed(1) + '%) | ' + r.p50.toFixed(2) + 'ms / ' + r.p95.toFixed(2) + 'ms |')
      }
      mdBox.value = mdLines.join('\n')
    }

    async function triggerSingleTier(seedNum, tier) {
      const myToken = (activeRunToken += 1)
      compareSec.hidden = true
      resetKpisImmediately('Running zero-fallback V8 audit (Seed ' + seedNum + ' \u00b7 Tier: ' + tier + ')... 0 / 1,500 cases')
      await new Promise((r) => setTimeout(r, 15))
      if (myToken !== activeRunToken) return
      const res = await runSingleTierPass(seedNum, tier, myToken, false)
      if (res && myToken === activeRunToken) {
        renderSingleResultToDom(res)
      }
    }

    async function triggerThreeTierComparison(seedNum) {
      const myToken = (activeRunToken += 1)
      compareSec.hidden = true
      compareTbody.replaceChildren()
      resetKpisImmediately('Running 4,500-case Live 3-Tier Comparison (Safe -> Balanced -> Max Cut)...')
      await new Promise((r) => setTimeout(r, 15))
      if (myToken !== activeRunToken) return

      const rSafe = await runSingleTierPass(seedNum, 'safe', myToken, true)
      if (!rSafe || myToken !== activeRunToken) return
      const rBal = await runSingleTierPass(seedNum, 'balanced', myToken, true)
      if (!rBal || myToken !== activeRunToken) return
      tbody.replaceChildren()
      const rMax = await runSingleTierPass(seedNum, 'max', myToken, false)
      if (!rMax || myToken !== activeRunToken) return

      for (const x of tierBtns) {
        x.classList.toggle('is-active', x.getAttribute('data-tier') === 'max')
      }
      currentTier = 'max'
      renderSingleResultToDom(rMax)

      compareSec.hidden = false
      const mdCompare = Array.of(
        '### waterbrr v1.8.0 Live 3-Tier Differential Matrix (4,500 Zero-Fallback Runs \u00B7 Seed ' + seedNum + ')',
        '- **Safe Total Saved:** `' + rSafe.netSaved.toLocaleString('en-US') + ' tok` (`' + rSafe.compPct.toFixed(1) + '%` active) \u00B7 `' + rSafe.totalPassed + '/' + rSafe.totalCases + '` passed',
        '- **Balanced Total Saved:** `' + rBal.netSaved.toLocaleString('en-US') + ' tok` (`' + rBal.compPct.toFixed(1) + '%` active) \u00B7 `' + rBal.totalPassed + '/' + rBal.totalCases + '` passed',
        '- **Max Cut Total Saved:** `' + rMax.netSaved.toLocaleString('en-US') + ' tok` (`' + rMax.compPct.toFixed(1) + '%` active) \u00B7 `' + rMax.totalPassed + '/' + rMax.totalCases + '` passed',
        '- **Extra Tokens Cut by Max vs Balanced:** `+' + (rMax.netSaved - rBal.netSaved).toLocaleString('en-US') + ' tok` (`+' + (rMax.compPct - rBal.compPct).toFixed(1) + ' pp`)',
        '',
        '| Suite | Input Tok | Safe Saved | Balanced Saved | Max Cut Saved | Max Extra vs Balanced |',
        '|---|---|---|---|---|---|'
      )

      let sIdx = -1
      while ((sIdx += 1) < rMax.rows.length) {
        const rs = rSafe.rows.at(sIdx)
        const rb = rBal.rows.at(sIdx)
        const rm = rMax.rows.at(sIdx)
        const extraTok = rm.saved - rb.saved
        const extraPp = rm.pct - rb.pct
        const extraStr = extraTok > 0
          ? ('+' + extraTok.toLocaleString('en-US') + ' tok (+' + extraPp.toFixed(1) + ' pp)')
          : '0 tok (mode-invariant)'

        const tr = document.createElement('tr')
        if (rm.isDiff) tr.className = 'is-diff-suite'
        const vals = Array.of(
          rm.title,
          rm.inTok.toLocaleString('en-US'),
          '-' + rs.saved.toLocaleString('en-US') + ' (' + rs.pct.toFixed(1) + '%)',
          '-' + rb.saved.toLocaleString('en-US') + ' (' + rb.pct.toFixed(1) + '%)',
          '-' + rm.saved.toLocaleString('en-US') + ' (' + rm.pct.toFixed(1) + '%)',
          extraStr
        )
        let cIdx = -1
        while ((cIdx += 1) < vals.length) {
          const td = document.createElement('td')
          if (cIdx === 5 && extraTok > 0) td.className = 'delta-cell'
          td.textContent = vals.at(cIdx)
          tr.appendChild(td)
        }
        compareTbody.appendChild(tr)

        mdCompare.push('| ' + vals.join(' | ') + ' |')
      }

      mdBox.value = mdCompare.join('\n') + '\n\n' + mdBox.value
      banner.className = (rSafe.totalPassed === 1500 && rBal.totalPassed === 1500 && rMax.totalPassed === 1500) ? 'banner is-pass' : 'banner is-fail'
      banner.textContent = '4,500 / 4,500 LIVE RUNS COMPLETE (Safe: ' + rSafe.compPct.toFixed(1) + '% -> Balanced: ' + rBal.compPct.toFixed(1) + '% -> Max Cut: ' + rMax.compPct.toFixed(1) + '% | Max cut +' + (rMax.netSaved - rBal.netSaved).toLocaleString('en-US') + ' extra tokens over Balanced)'
    }

    for (const btn of tierBtns) {
      btn.addEventListener('click', () => {
        currentTier = btn.getAttribute('data-tier') || 'balanced'
        for (const x of tierBtns) x.classList.toggle('is-active', x === btn)
        triggerSingleTier(currentSeed, currentTier)
      })
    }

    compareBtn.addEventListener('click', () => {
      triggerThreeTierComparison(currentSeed)
    })

    seedBtn.addEventListener('click', () => {
      currentSeed = ((Math.random() * 4294967295) >>> 0) || 1337
      triggerSingleTier(currentSeed, currentTier)
    })

    copyBtn.addEventListener('click', async () => {
      if (!mdBox.value) return
      try {
        await navigator.clipboard.writeText(mdBox.value)
        copyBtn.textContent = 'Copied Report!'
        setTimeout(() => { copyBtn.textContent = 'Copy Markdown Report' }, 1100)
      } catch (e) {
        mdBox.select()
      }
    })

    triggerSingleTier(currentSeed, currentTier)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true })
  } else {
    mount()
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

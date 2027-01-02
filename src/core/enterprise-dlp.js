void function initWaterbrrEnterpriseDlp(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const MAX_ARCHIVE_UNCOMPRESSED = 26214400
  const NRIC_ST_MAP = ['J','Z','I','H','G','F','E','D','C','B','A']
  const NRIC_FG_MAP = ['X','W','U','T','R','Q','P','N','M','L','K']
  const NRIC_M_MAP = ['X','W','U','T','R','Q','P','N','J','L','K']
  const NRIC_WEIGHTS = [2, 7, 6, 5, 4, 3, 2]

  const IBAN_COUNTRIES = new Set([
    'AD','AE','AT','BE','BG','BH','CH','CY','CZ','DE','DK','EE','ES','FI','FR','GB',
    'GI','GR','HR','HU','IE','IL','IS','IT','JO','KW','LI','LT','LU','LV','MC','MT',
    'NL','NO','PL','PT','QA','RO','SA','SE','SG','SI','SK','SM','TR','UA','VA'
  ])

  const NON_NAME_STOPWORDS = new Set([
    'is','are','was','were','has','have','had','will','would','can','could','should',
    'to','in','on','at','by','for','with','from','into','about','and','or','but','so',
    'the','a','an','this','that','who','whom','which','said','says','told','asked',
    'latency','timeout','error','status','server','client','request','response','none',
    'null','missing','invalid','valid','expired','wrong','recovering','stable','admitted','plan','drill','test','site','mode','node','cluster','pepper','clean','fixed','added','updated','removed','merged','reverted','resolved','render','react','fiber','hook','commit'
  ])

  const LABELED_NRIC_RE = /(\b(?:my\s+|the\s+|patient\s+|staff\s+|applicant\s+)?(?:nric|fin|ic(?:\s+no|\s+number)?)\s*(?:is\s+|[:=]\s*|\s+))([STFGM][\s-]?\d{7}[\s-]?[A-Z])\b/gi
  const NRIC_ANY_CASE_RE = /\b([STFGM])[\s-]?(\d{7})[\s-]?([A-Z])\b/gi
  const MASKED_NRIC_RE = /(?<![A-Za-z0-9])(?:\*{3,5}|X{3,5})\d{3,4}[A-Z]\b/gi
  const MYKAD_RE = /\b(\d{6})-(\d{2})-(\d{4})\b/g
  const SSN_DASH_RE = /\b(?!000|666|9\d\d)\d{3}[-\s](?!00)\d{2}[-\s](?!0000)\d{4}\b/g
  const SSN_CTX_RE = /(\b(?:ssn|social\s+security(?:\s+number|\s+no)?)\s*(?:is\s+|[:=]\s*|\s+))((?!000|666|9\d\d)\d{3}[-\s]?(?!00)\d{2}[-\s]?(?!0000)\d{4})\b/gi
  const UK_NINO_RE = /\b[A-CEGHJ-PR-TW-Z]{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?[A-D]\b/gi
  const IN_PAN_RE = /\b[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]\b/g
  const PASSPORT_SG_RE = /\b[KE]\d{7}[A-Z]\b/g
  const PASSPORT_CTX_RE = /(\bpassport(?:\s*(?:no|number|id|#))?\s*(?:is\s+|[:=]\s*|\s+))([A-Z0-9]{6,10})\b/gi
  const CARD_CANDIDATE_RE = /\b(?:\d[ -]*?){13,19}\b/g
  const LABELED_CARD_RE = /(\b(?:credit\s+card|debit\s+card|card\s*(?:no|number)|visa|mastercard|amex|unionpay)\s*(?:is\s+|[:=]\s*|\s+))(\d(?:[\d -]{11,19}\d))\b/gi
  const CVV_CTX_RE = /(\b(?:cvv|cvc|cvv2|security\s+code|card\s+pin)\s*(?:is\s+|[:=]\s*|\s+))(\d{3,4})\b/gi
  const IBAN_CANDIDATE_RE = /\b[A-Z]{2}\d{2}(?:[\s-]?[A-Z0-9]{4}){3,7}(?:[\s-]?[A-Z0-9]{1,3})?\b/gi
  const BANK_ACCT_CTX_RE = /(\b(?:bank\s+account|acct\s*(?:no|number|#)|account\s*(?:no|number|#)|(?:dbs|posb|ocbc|uob)\s+(?:account|acct|no)?)\s*(?:is\s+|[:=]\s*|\s+))(\d[\d -]{5,18}\d)\b/gi
  const EMAIL_RE = /\b[A-Za-z0-9._%+-]{1,64}@([A-Za-z0-9.-]+\.[A-Za-z]{2,18})\b/g
  const PHONE_INTL_RE = /(?<!\d|\.)(?:\+\d{1,3}[\s.-]?(?:\(\d{1,4}\)[\s.-]?)?\d{3,4}[\s.-]?\d{4,6}|\(\d{3}\)[\s.-]?\d{3}[\s.-]\d{4}|\b(?:6|8|9)\d{3}[\s-]\d{4}\b|\b\d{3}[.-]\d{3}[.-]\d{4}\b)(?!\.\d|\d)/g
  const PHONE_CTX_RE = /(\b(?:phone|mobile|cell|hp|handphone|whatsapp|tel|telephone|contact(?:\s+no|\s+number)?|call(?:\s+me)?(?:\s+at|\s+on)?|text(?:\s+me)?(?:\s+at|\s+on)?|my\s+number)\s*(?:is\s+|[:=]\s*|\s+))(\+?\d[\d\s().-]{6,16}\d)\b/gi
  const PHONE_POST_RE = /\b((?:6|8|9)\d{3}[\s-]?\d{4})(\s+is\s+my\s+(?:number|phone|hp|mobile|contact)\b)/gi
  const DOB_CTX_RE = /(\b(?:dob|d\.o\.b\.?|date\s+of\s+birth|birth\s*date|born\s+on|birthday)\s*(?:is\s+|[:=]\s*|\s+))(\d{1,4}[-/.\s](?:\d{1,2}|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[-/.\s]\d{1,4})\b/gi
  const SG_ADDR_RE = /\b(?:(?:blk|block)\s+\d{1,4}[A-Za-z]?\b[^\n,.]{0,55}?(?:#\d{1,2}-\d{1,4}|\bsingapore\s+\d{6}\b)|#\d{1,2}-\d{2,4}\s*,?\s*singapore\s+\d{6}\b|\bsingapore\s+\d{6}\b)/gi
  const STREET_ADDR_RE = /\b\d{1,5}\s+[A-Za-z0-9 .'-]{3,35}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Crescent|Cres|Jalan|Jln|Lorong|Lor)\b(?:\s*,?\s*#\d{1,3}-\d{1,4})?/gi
  const MAC_ADDR_RE = /\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b/g
  const JSON_PII_FIELD_RE = /(["'](?:patient_?name|full_?name|first_?name|last_?name|customer_?name|employee_?name|applicant_?name|home_?address|street_?address|residential_?address|billing_?address|date_?of_?birth|birth_?date|dob|nric|fin|ssn|tax_?id|mrn|medical_?record|passport_?no|passport_?number)["']\s*:\s*["'])([^"'\r\n]{2,80})(["'])/gi
  const PHI_LABEL_RE = /(\b(?:Patient(?:\s+Name)?|Full\s+Name|Applicant(?:\s+Name)?|Employee\s+Name|Member\s+Name|MRN|Medical\s+Record(?:\s+No|\s+Number)?|Diagnosis|Clinical\s+Note|Prescription|Residential\s+Address|Home\s+Address)\s*[:=]\s*)([^\n,|\t\r\x3b()[\]{}<>]{3,48})/gi
  const HONORIFIC_NAME_RE = /\b((?:(?:Dr|Mr|Mrs|Ms|Mdm|Prof)\.?|(?:dr|mr|mrs|mdm|prof)\.)\s+)([A-Z][a-z]{1,19}(?:\s+[A-Z][a-z]{1,19}){0,2})\b/g
  const PROSE_NAME_RE = /(\b(?:(?:my|patient(?:'s)?|applicant(?:'s)?|customer(?:'s)?|employee(?:'s)?|client(?:'s)?)\s+)?(?:full\s+name|patient\s+name|customer\s+name|applicant\s+name|employee\s+name)\s*(?:is\s+|[:=]\s*)|\b(?:my\s+name\s+is|i\s+am|i'm)\s+)([A-Za-z]{2,20}(?:\s+[A-Za-z]{2,20}){0,2})\b/gi
  const ICD10_RE = /(\bICD-?10\s*[:=]?\s*)([A-TV-Z]\d{2}(?:\.[A-Z0-9]{1,4})?)\b/gi
  const ETH_PRIV_RE = /(\b(?:private[\s_-]*key|wallet[\s_-]*key|eth[\s_-]*key|seed)\s*(?:is\s+|[:=]\s*|\s+))(0x[0-9a-fA-F]{64})\b/gi
  const AZURE_KEY_RE = /(AccountKey=)([A-Za-z0-9+/=]{32,})/gi
  const COOKIE_SEC_RE = /(\b(?:session_?id|sessionid|connect\.sid|auth_?token|jwt_?token|xsrf-token|csrf_?token)\s*=\s*)([^\s\x3b"',<>]{10,})/gi

  const fallbackPiiByScope = new Map()
  const fallbackRawByScope = new Map()
  const fallbackSeqByScope = new Map()

  function getFallbackPiiScope() {
    if (root.location && root.location.hostname) {
      return String(root.location.hostname) + '::' + String(root.location.pathname || '/')
    }
    return 'global'
  }

  const policyState = {
    enterpriseForceDlp: false,
    disallowBypass: false,
    forcedCompressionMode: ''
  }

  function syncManagedPolicy(cb) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.managed) {
      try {
        chrome.storage.managed.get(['enterpriseForceDlp', 'disallowBypass', 'forcedCompressionMode'], (res) => {
          const err = chrome.runtime && chrome.runtime.lastError
          if (!err && res) {
            policyState.enterpriseForceDlp = Boolean(res.enterpriseForceDlp)
            policyState.disallowBypass = Boolean(res.disallowBypass)
            policyState.forcedCompressionMode = typeof res.forcedCompressionMode === 'string' ? res.forcedCompressionMode : ''
          }
          if (cb) cb(policyState)
        })
        return
      } catch (e) {}
    }
    if (cb) cb(policyState)
  }

  function recordAuditEvent(evt) {
    const entry = {
      ts: new Date().toISOString(),
      host: typeof location !== 'undefined' ? (location.hostname || 'local') : 'local',
      surface: String(evt.surface || 'chat'),
      item: String(evt.item || 'prompt').slice(0, 60),
      summary: String(evt.summary || 'PII/Secret intercepted'),
      action: String(evt.action || 'vaulted')
    }
    const st = root.wbSafeStorageLocal
    if (!st || typeof st.get !== 'function') return
    st.get(['dlpAuditLog'], (res) => {
      const prev = Array.isArray(res && res.dlpAuditLog) ? res.dlpAuditLog : []
      const next = [entry].concat(prev).slice(0, 60)
      st.set({ dlpAuditLog: next })
    })
  }

  function isValidSgNric(prefix, digits, checkChar) {
    const p = String(prefix || '').toUpperCase()
    const c = String(checkChar || '').toUpperCase()
    let sum = 0
    let i = -1
    while ((i += 1) < 7) {
      sum += Number(digits.charAt(i)) * NRIC_WEIGHTS.at(i)
    }
    if (p === 'T' || p === 'G') sum += 4
    else if (p === 'M') sum += 3
    const rem = sum % 11
    if (p === 'S' || p === 'T') return NRIC_ST_MAP.at(rem) === c
    if (p === 'F' || p === 'G') return NRIC_FG_MAP.at(rem) === c
    if (p === 'M') return NRIC_M_MAP.at(rem) === c
    return false
  }

  function isValidMyKad(yymmdd, pb) {
    const mm = Number(yymmdd.slice(2, 4))
    const dd = Number(yymmdd.slice(4, 6))
    const pbNum = Number(pb)
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && pbNum >= 1 && pbNum <= 99
  }

  function isValidCardNetworkAndLuhn(rawCandidate) {
    const digits = rawCandidate.replace(/[ -]/g, '')
    if (!/^\d{13,19}$/.test(digits)) return false
    if (/^(\d)\1+$/.test(digits)) return false

    const validBin =
      /^4\d{12}(?:\d{3})?(?:\d{3})?$/.test(digits) ||
      /^5[1-5]\d{14}$/.test(digits) ||
      /^2(?:2(?:2[1-9]|[3-9]\d)|[3-6]\d\d|7(?:(?:0|1)\d|20))\d{12}$/.test(digits) ||
      /^3(?:4|7)\d{13}$/.test(digits) ||
      /^6(?:011|5\d\d|4[4-9]\d)\d{12,15}$/.test(digits) ||
      /^35(?:2(?:8|9)|[3-8]\d)\d{12,15}$/.test(digits) ||
      /^3(?:0[0-5]|(?:6|8)\d)\d{11,13}$/.test(digits) ||
      /^62\d{14,17}$/.test(digits)
    if (!validBin) return false

    let sum = 0
    let alt = false
    let idx = digits.length
    while ((idx -= 1) >= 0) {
      let n = digits.charCodeAt(idx) - 48
      if (alt) {
        n *= 2
        if (n > 9) n -= 9
      }
      sum += n
      alt = !alt
    }
    return sum % 10 === 0
  }

  function isValidIbanMod97(rawIban) {
    const clean = rawIban.replace(/[\s-]+/g, '').toUpperCase()
    if (clean.length < 15 || clean.length > 34) return false
    if (!IBAN_COUNTRIES.has(clean.slice(0, 2))) return false
    if (!/^\d\d$/.test(clean.slice(2, 4))) return false
    const rearranged = clean.slice(4) + clean.slice(0, 4)
    let numericStr = ''
    let i = -1
    while ((i += 1) < rearranged.length) {
      const code = rearranged.charCodeAt(i)
      if (code >= 48 && code <= 57) numericStr += rearranged.charAt(i)
      else if (code >= 65 && code <= 90) numericStr += String(code - 55)
      else return false
    }
    try {
      return BigInt(numericStr) % 97n === 1n
    } catch (e) {
      return false
    }
  }

  function isIgnoredTestDomain(domain) {
    const low = String(domain || '').toLowerCase()
    return (
      low === 'localhost' ||
      low.endsWith('.local') ||
      low.endsWith('.test') ||
      low.endsWith('.invalid') ||
      low === 'example.com' ||
      low === 'example.org' ||
      low === 'example.net'
    )
  }

  function extractCleanPersonSpan(rawSpan) {
    const words = String(rawSpan || '').trim().split(/\s+/)
    const kept = []
    for (const w of words) {
      const low = w.toLowerCase()
      if (NON_NAME_STOPWORDS.has(low) || /^_[tuapihekc]\d+$/i.test(w) || /^\[REDACTED/i.test(w)) {
        break
      }
      kept.push(w)
    }
    return kept.join(' ')
  }

  function resolveVaultAdapter() {
    const v = root.Waterbrr && root.Waterbrr.vault
    if (!v || typeof v !== 'object') return null
    if (typeof v.getOrCreateHandle === 'function' || (typeof v.findExistingHandle === 'function' && typeof v.nextIndex === 'function' && typeof v.saveMapping === 'function')) {
      return v
    }
    return null
  }

  function findCommittedPiiHandle(rawVal) {
    const v = resolveVaultAdapter()
    if (v && typeof v.findExistingHandle === 'function') {
      return v.findExistingHandle(rawVal)
    }
    const sc = getFallbackPiiScope()
    const m = fallbackPiiByScope.get(sc)
    return m && m.has(rawVal) ? m.get(rawVal) : null
  }

  function lookupPiiHandleUnified(handle) {
    const v = root.Waterbrr && root.Waterbrr.vault
    if (v && typeof v.lookupSync === 'function') {
      const hit = v.lookupSync(handle)
      if (typeof hit === 'string') return hit
    }
    const sc = getFallbackPiiScope()
    const m = fallbackRawByScope.get(sc)
    return m && m.has(handle) ? m.get(handle) : undefined
  }

  function allocPiiHandle(rawVal, commitToVault, redactMode) {
    if (redactMode) return null
    const existing = findCommittedPiiHandle(rawVal)
    if (existing) return existing
    const v = resolveVaultAdapter()
    if (v) {
      if (commitToVault) {
        if (typeof v.getOrCreateHandle === 'function') {
          return v.getOrCreateHandle('e', rawVal)
        }
        const h = '_e' + v.nextIndex('e')
        v.saveMapping(h, rawVal)
        return h
      }
      return '_e' + v.nextIndex('e')
    }
    const sc = getFallbackPiiScope()
    const nextN = (fallbackSeqByScope.get(sc) || 0) + 1
    const candidate = '_e' + nextN
    if (commitToVault) {
      fallbackSeqByScope.set(sc, nextN)
      if (!fallbackPiiByScope.has(sc)) fallbackPiiByScope.set(sc, new Map())
      if (!fallbackRawByScope.has(sc)) fallbackRawByScope.set(sc, new Map())
      fallbackPiiByScope.get(sc).set(rawVal, candidate)
      fallbackRawByScope.get(sc).set(candidate, rawVal)
    }
    return candidate
  }

  function scanAndProtectPii(input, opts) {
    const commitToVault = Boolean(opts && opts.commit)
    const redactMode = Boolean(opts && opts.redactLabels)
    let working = String(input || '')
    if (!working) return { text: working, totalCount: 0, categories: {} }

    const cats = {}
    let totalCount = 0
    const localMap = new Map()
    const v = resolveVaultAdapter()
    const basePreviewStart = (v && typeof v.nextIndex === 'function')
      ? (v.nextIndex('e') - 1)
      : (fallbackSeqByScope.get(getFallbackPiiScope()) || 0)
    let previewCounter = basePreviewStart

    const bumpCat = (label) => {
      cats[label] = (cats[label] || 0) + 1
      totalCount += 1
    }

    const isAlreadyVaulted = (s) => /^_[tuapihekc]\d+$/i.test(String(s || '').trim()) || /^\[REDACTED/i.test(String(s || '').trim())

    const tokenFor = (rawVal, labelTag) => {
      if (redactMode) return '[REDACTED_' + labelTag + ']'
      if (commitToVault) return allocPiiHandle(rawVal, true, false)
      const known = findCommittedPiiHandle(rawVal)
      if (known) return known
      if (localMap.has(rawVal)) return localMap.get(rawVal)
      previewCounter += 1
      let h = '_e' + previewCounter
      while (working.includes(h)) {
        previewCounter += 1
        h = '_e' + previewCounter
      }
      localMap.set(rawVal, h)
      return h
    }

    ETH_PRIV_RE.lastIndex = 0
    working = working.replace(ETH_PRIV_RE, (full, pre, keyHex) => {
      bumpCat('Crypto Key')
      return pre + tokenFor(keyHex, 'PRIVKEY')
    })

    AZURE_KEY_RE.lastIndex = 0
    working = working.replace(AZURE_KEY_RE, (full, pre, keyB64) => {
      bumpCat('Cloud Secret')
      return pre + tokenFor(keyB64, 'AZURE_KEY')
    })

    COOKIE_SEC_RE.lastIndex = 0
    working = working.replace(COOKIE_SEC_RE, (full, pre, val) => {
      if (isAlreadyVaulted(val)) return full
      bumpCat('Session Cookie')
      return pre + tokenFor(val, 'COOKIE')
    })

    LABELED_NRIC_RE.lastIndex = 0
    working = working.replace(LABELED_NRIC_RE, (full, pre, idVal, offset, whole) => {
      const beforeWin = whole.slice(Math.max(0, offset - 28), offset)
      if (/\b(?:invalid|checksum|fake|dummy)\b/i.test(beforeWin)) return full
      bumpCat('NRIC/FIN')
      return pre + tokenFor(idVal, 'NRIC')
    })

    NRIC_ANY_CASE_RE.lastIndex = 0
    working = working.replace(NRIC_ANY_CASE_RE, (full, pfx, digs, chk) => {
      if (!isValidSgNric(pfx, digs, chk)) return full
      bumpCat('NRIC/FIN')
      return tokenFor(full, 'NRIC')
    })

    MASKED_NRIC_RE.lastIndex = 0
    working = working.replace(MASKED_NRIC_RE, (full) => {
      bumpCat('Masked NRIC')
      return tokenFor(full, 'NRIC')
    })

    MYKAD_RE.lastIndex = 0
    working = working.replace(MYKAD_RE, (full, ymd, pb) => {
      if (!isValidMyKad(ymd, pb)) return full
      bumpCat('MY IC (MyKad)')
      return tokenFor(full, 'MYKAD')
    })

    SSN_CTX_RE.lastIndex = 0
    working = working.replace(SSN_CTX_RE, (full, pre, ssnVal) => {
      bumpCat('US SSN')
      return pre + tokenFor(ssnVal, 'SSN')
    })

    SSN_DASH_RE.lastIndex = 0
    working = working.replace(SSN_DASH_RE, (full) => {
      bumpCat('US SSN')
      return tokenFor(full, 'SSN')
    })

    UK_NINO_RE.lastIndex = 0
    working = working.replace(UK_NINO_RE, (full, offset, whole) => {
      const compact = full.replace(/[\s-]+/g, '')
      const p2 = compact.slice(0, 2).toUpperCase()
      if (/^(?:BG|GB|NK|KN|TN|NT|ZZ)$/.test(p2)) return full
      const hasSep = /[\s-]/.test(full)
      const isUpper = full === full.toUpperCase()
      const beforeWin = whole.slice(Math.max(0, offset - 32), offset)
      const hasNiCtx = /\b(?:nino|ni\s*(?:no|number)|national\s+insurance)\b/i.test(beforeWin)
      if (!hasNiCtx && (!hasSep || !isUpper)) return full
      bumpCat('UK NINO')
      return tokenFor(full, 'NINO')
    })

    IN_PAN_RE.lastIndex = 0
    working = working.replace(IN_PAN_RE, (full) => {
      bumpCat('Tax PAN')
      return tokenFor(full, 'PAN')
    })

    PASSPORT_CTX_RE.lastIndex = 0
    working = working.replace(PASSPORT_CTX_RE, (full, pre, ppVal) => {
      if (isAlreadyVaulted(ppVal) || !/\d/.test(ppVal)) return full
      bumpCat('Passport')
      return pre + tokenFor(ppVal, 'PASSPORT')
    })

    PASSPORT_SG_RE.lastIndex = 0
    working = working.replace(PASSPORT_SG_RE, (full, offset, whole) => {
      const beforeWin = whole.slice(Math.max(0, offset - 28), offset)
      if (/\b(?:capacitor|resistor|part|sku|model|board|pcb|chip|err|error|code)\b/i.test(beforeWin)) return full
      const digs = full.slice(1, 8)
      const chk = full.slice(8, 9)
      const hasTravelCtx = /\b(?:passport|ica|travel|holder|citizen|nationality)\b/i.test(beforeWin)
      if (!hasTravelCtx && !isValidSgNric('S', digs, chk)) return full
      bumpCat('Passport')
      return tokenFor(full, 'PASSPORT')
    })

    CARD_CANDIDATE_RE.lastIndex = 0
    working = working.replace(CARD_CANDIDATE_RE, (full) => {
      const trimmed = full.trim()
      if (!isValidCardNetworkAndLuhn(trimmed)) return full
      bumpCat('Payment Card')
      const lead = full.startsWith(' ') ? ' ' : ''
      const trail = full.endsWith(' ') ? ' ' : ''
      return lead + tokenFor(trimmed, 'CARD') + trail
    })

    LABELED_CARD_RE.lastIndex = 0
    working = working.replace(LABELED_CARD_RE, (full, pre, cardVal) => {
      if (isAlreadyVaulted(cardVal)) return full
      bumpCat('Payment Card')
      return pre + tokenFor(cardVal.trim(), 'CARD')
    })

    CVV_CTX_RE.lastIndex = 0
    working = working.replace(CVV_CTX_RE, (full, pre, cvvVal) => {
      bumpCat('Card CVV/PIN')
      return pre + tokenFor(cvvVal, 'CVV')
    })

    IBAN_CANDIDATE_RE.lastIndex = 0
    working = working.replace(IBAN_CANDIDATE_RE, (full) => {
      if (!isValidIbanMod97(full)) return full
      bumpCat('IBAN')
      return tokenFor(full, 'IBAN')
    })

    BANK_ACCT_CTX_RE.lastIndex = 0
    working = working.replace(BANK_ACCT_CTX_RE, (full, pre, acctVal) => {
      if (isAlreadyVaulted(acctVal)) return full
      bumpCat('Bank Account')
      return pre + tokenFor(acctVal.trim(), 'BANK_ACCT')
    })

    EMAIL_RE.lastIndex = 0
    working = working.replace(EMAIL_RE, (full, dom) => {
      if (isIgnoredTestDomain(dom)) return full
      bumpCat('Email')
      return tokenFor(full, 'EMAIL')
    })

        working = working.replace(/(?:\+|00)\d{1,3}[\s.-]+(?:\(0\)[\s.-]*)?(?:\(\d{1,4}\)[\s.-]*)?\d{2,5}(?:[\s.-]+\d{2,6}){1,4}(?:\s*(?:x|ext\.?)\s*\d{1,6})?/gi, (full, offset, whole) => {
      if (isAlreadyVaulted(full)) return full
      const dig = full.replace(/\D/g, '')
      if (dig.length < 9 || dig.length > 16) return full
      const beforeCtx = whole.slice(Math.max(0, offset - 18), offset)
      if (/[-./:T_k]$/.test(beforeCtx)) return full
      if (/\b(?:port|ports|range|rfc|iso|err|error|code|id|build|ver|version|lines?|rows?)\s*$/i.test(beforeCtx)) return full
      bumpCat('Phone')
      return tokenFor(full.trim(), 'PHONE')
    })

    PHONE_CTX_RE.lastIndex = 0
    working = working.replace(PHONE_CTX_RE, (full, pre, phVal) => {
      if (isAlreadyVaulted(phVal)) return full
      let cleanPre = pre
      let fullPh = phVal
      const ccTail = pre.match(/((?:\+|00)\d{1,3}[\s.-]+)$/)
      if (ccTail) {
        const ccStr = ccTail[0]
        cleanPre = pre.slice(0, pre.length - ccStr.length)
        fullPh = ccStr + phVal
      }
      bumpCat('Phone')
      return cleanPre + tokenFor(fullPh.trim(), 'PHONE')
    })

    PHONE_POST_RE.lastIndex = 0
    working = working.replace(PHONE_POST_RE, (full, phVal, post) => {
      bumpCat('Phone')
      return tokenFor(phVal.trim(), 'PHONE') + post
    })

    PHONE_INTL_RE.lastIndex = 0
    working = working.replace(PHONE_INTL_RE, (full, offset, whole) => {
      const beforeCtx = whole.slice(Math.max(0, offset - 18), offset)
      if (/[-./:T_k]$/.test(beforeCtx)) return full
      if (/\b(?:port|ports|range|rfc|iso|err|error|code|id|build|ver|version|lines?|rows?)\s*$/i.test(beforeCtx)) return full
      const rangeParts = full.match(/^([689]\d{3})-(\d{4})$/)
      if (rangeParts) {
        const n1 = Number(rangeParts.at(1))
        const n2 = Number(rangeParts.at(2))
        if (n1 % 10 === 0 && n2 >= n1 && (n2 - n1) <= 200) return full
      }
      bumpCat('Phone')
      return tokenFor(full, 'PHONE')
    })

    DOB_CTX_RE.lastIndex = 0
    working = working.replace(DOB_CTX_RE, (full, pre, dobVal) => {
      bumpCat('Date of Birth')
      return pre + tokenFor(dobVal.trim(), 'DOB')
    })

    SG_ADDR_RE.lastIndex = 0
    working = working.replace(SG_ADDR_RE, (full) => {
      bumpCat('Address')
      return tokenFor(full, 'ADDRESS')
    })

    STREET_ADDR_RE.lastIndex = 0
    working = working.replace(STREET_ADDR_RE, (full) => {
      if (/\b(?:google\s+drive|onedrive|hard\s+drive|solid\s+state|nvme|ssd|hdd|usb|flash\s+drive|disk\s+drive|pcie|files?\b|bytes?|gb|tb|mb|bays?|ports?|slots?)\b/i.test(full)) {
        return full
      }
      const afterNum = full.replace(/^\d{1,5}\s+/, '')
      if (!/^[A-Z]/.test(afterNum)) return full
      bumpCat('Address')
      return tokenFor(full, 'ADDRESS')
    })

    MAC_ADDR_RE.lastIndex = 0
    working = working.replace(MAC_ADDR_RE, (full) => {
      bumpCat('MAC Address')
      return tokenFor(full, 'MAC')
    })

    JSON_PII_FIELD_RE.lastIndex = 0
    working = working.replace(JSON_PII_FIELD_RE, (full, pre, val, post) => {
      if (isAlreadyVaulted(val)) return full
      bumpCat('Structured PII')
      return pre + tokenFor(val.trim(), 'PII') + post
    })

    PHI_LABEL_RE.lastIndex = 0
    working = working.replace(PHI_LABEL_RE, (full, pre, val) => {
      const cleanV = val.trim()
      if (isAlreadyVaulted(cleanV) || cleanV.length < 3) return full
      bumpCat('Clinical/PHI')
      return pre + tokenFor(cleanV, 'PHI')
    })

    HONORIFIC_NAME_RE.lastIndex = 0
    working = working.replace(HONORIFIC_NAME_RE, (full, titlePart, rawPerson) => {
      const cleanPerson = extractCleanPersonSpan(rawPerson)
      if (!cleanPerson || cleanPerson.length < 2) return full
      const remainder = rawPerson.slice(cleanPerson.length)
      bumpCat('Person Name')
      return titlePart + tokenFor(cleanPerson, 'NAME') + remainder
    })

    PROSE_NAME_RE.lastIndex = 0
    working = working.replace(PROSE_NAME_RE, (full, pre, rawPerson) => {
      if (/^(?:i\s+am|i'm)\s+$/i.test(pre)) {
        if (!/^[A-Z][a-z]+\s+[A-Z][a-z]+/.test(rawPerson)) return full
      }
      const cleanPerson = extractCleanPersonSpan(rawPerson)
      if (!cleanPerson || cleanPerson.length < 2) return full
      const remainder = rawPerson.slice(cleanPerson.length)
      bumpCat('Person Name')
      return pre + tokenFor(cleanPerson, 'NAME') + remainder
    })

    ICD10_RE.lastIndex = 0
    working = working.replace(ICD10_RE, (full, pre, code) => {
      bumpCat('ICD-10')
      return pre + tokenFor(code, 'ICD10')
    })

    if (typeof working === 'string') {
      const WBV14_PUB_IPV4_RE = /(?<![vV@\d.^~=/])\b(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b(?![./-]\w)/g
      working = working.replace(WBV14_PUB_IPV4_RE, (full, o1, o2, _o3, _o4, offset, whole) => {
        const a = Number(o1)
        const b = Number(o2)
        if (a === 0 || a === 10 || a === 127 || a >= 224) return full
        if (a === 192 && b === 168) return full
        if (a === 169 && b === 254) return full
        if (a === 172 && b >= 16 && b <= 31) return full
        const beforeWin = whole.slice(Math.max(0, offset - 28), offset)
        if (/(?:version|ver|release|v|build|kernel|chrome|safari|firefox|node|dotnet|sdk|pkg|package|[=@<>~^])\s*["']?$/i.test(beforeWin)) {
          return full
        }
        if (a < 20 && /\b[A-Za-z0-9_.-]+\.[A-Za-z0-9_.-]+\s+$/.test(beforeWin)) return full
        bumpCat('IP Address')
        return tokenFor(full, 'IP')
      })

      const WBV14_COMP_IPV6_RE = /\b(?:(?:[\da-fA-F]{1,4}:){4,7}[\da-fA-F]{1,4}|(?=[\da-fA-F:]*\d)(?:[\da-fA-F]{1,4}:){1,5}:[\da-fA-F]{1,4}(?::[\da-fA-F]{1,4}){0,4})\b/g
      working = working.replace(WBV14_COMP_IPV6_RE, (full) => {
        if (isAlreadyVaulted(full)) return full
        bumpCat('IPv6 Address')
        return tokenFor(full, 'IPV6')
      })

      const WBV14_MULTI_PHONE_RE = /(?<!\d)(?:\+\d{1,3}[\s.-]?(?:\(0\)[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{1,4}(?:[\s.-]\d{2,5}){2,4}(?:\s*(?:ext\.?|x)\s*\d{1,5})?|\b0(?:7\d{3}|1\d{3}|20)[\s-]\d{3}[\s-]\d{3,4}\b|\b\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\s*(?:ext\.?|x)\s*\d{1,5}\b)/gi
      working = working.replace(WBV14_MULTI_PHONE_RE, (full) => {
        if (isAlreadyVaulted(full)) return full
        bumpCat('Phone')
        return tokenFor(full.trim(), 'PHONE')
      })

      const WBV14_HAS_ANCHOR = totalCount > 0 || Boolean(opts && opts.hasUpstreamSecret)
      if (WBV14_HAS_ANCHOR) {
        const WBV14_R_CARD_RE = /\b(?:\d{4}[ -]){3}\d{1,4}\b|\b\d{4}[ -]\d{6}[ -]\d{4,5}\b/g
        working = working.replace(WBV14_R_CARD_RE, (full) => {
          if (isAlreadyVaulted(full)) return full
          bumpCat('Payment Card')
          return tokenFor(full, 'CARD')
        })

        const WBV14_ISO_IBAN_CC = new Set([
          'AD','AE','AL','AT','AZ','BA','BE','BG','BH','BR','BY','CH','CR','CY','CZ','DE','DK','DO','EE','EG',
          'ES','FI','FO','FR','GB','GE','GI','GL','GR','GT','HR','HU','IE','IL','IQ','IS','IT','JO','KW','KZ',
          'LB','LC','LI','LT','LU','LV','LY','MC','MD','ME','MK','MR','MT','MU','NL','NO','PK','PL','PS','PT',
          'QA','RO','RS','RU','SA','SC','SD','SE','SI','SK','SM','ST','SV','TL','TN','TR','UA','VA','VG','XK'
        ])
        const WBV14_R_IBAN_RE = /\b[A-Z]{2}\d{2}[A-Z\d]{11,30}\b/g
        working = working.replace(WBV14_R_IBAN_RE, (full) => {
          if (isAlreadyVaulted(full)) return full
          if (!WBV14_ISO_IBAN_CC.has(full.slice(0, 2))) return full
          if (!/[A-Z]/.test(full.slice(4)) && full.length < 18) return full
          bumpCat('IBAN')
          return tokenFor(full, 'IBAN')
        })

        const WBV14_R_DOB_RE = /\b(?:\d{1,2}[/.-]\d{1,2}[/.-](?:19[2-9]\d|20[01]\d)|(?:19[2-9]\d|20[01]\d)[/.-]\d{2}[/.-]\d{2})\b/g
        working = working.replace(WBV14_R_DOB_RE, (full) => {
          if (isAlreadyVaulted(full)) return full
          bumpCat('Date of Birth')
          return tokenFor(full, 'DOB')
        })

        const WBV14_R_POST_RE = /\b(?:[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}|[A-Z]\d[A-Z]\s?\d[A-Z]\d|\d{5}-\d{4})\b/g
        working = working.replace(WBV14_R_POST_RE, (full) => {
          if (isAlreadyVaulted(full)) return full
          bumpCat('Postal Code')
          return tokenFor(full, 'POSTAL')
        })

        const WBV14_SPDX_SKIP_RE = /^(?:MIT|ISC|BSD|GPL|LGPL|AGPL|Apache|MPL|EPL|CC0|CC-BY|Unlicense|WTFPL|Zlib|Artistic|Boost|PostgreSQL|Python|OpenSSL)\b/i
        const WBV14_R_SEC_ID_RE = /(\b(?:account|acct|iban|bic|swift|routing|sort\s+code|pin|zip\s*code|zipcode|postal|postcode|ssn|tax|driver|licence|license|dl)\b[^\n:=]{0,18}[:=\s]+["']?)(?!_[a-z]\d+\b|\[REDACTED)([A-Z\d][A-Z\d .-]{3,22}[A-Z\d])\b/gi
        working = working.replace(WBV14_R_SEC_ID_RE, (full, pre, val) => {
          const cleanVal = val.trim()
          if (!/\d/.test(cleanVal) || WBV14_SPDX_SKIP_RE.test(cleanVal)) return full
          bumpCat('Account/ID')
          return pre + tokenFor(cleanVal, 'ID')
        })

        const WBV14_R_ACCT_RE = /\b(\d{8,12})\b/g
        working = working.replace(WBV14_R_ACCT_RE, (full, digs, offset, whole) => {
          if (isAlreadyVaulted(full)) return full
          const win = whole.slice(Math.max(0, offset - 45), Math.min(whole.length, offset + 35))
          if (!/\b(?:account|acct|routing|iban|swift|bic|bank|balance|transfer|deposit|card|pin)\b/i.test(win)) {
            return full
          }
          bumpCat('Bank Account')
          return tokenFor(digs, 'BANK_ACCT')
        })
      }
    }

    return { text: working, totalCount, categories: cats }
  }
  function scanFullEnterpriseText(rawText, opts) {
    const commit = Boolean(opts && opts.commit)
    const redactLabels = Boolean(opts && opts.redactLabels)
    const dlp = root.Waterbrr.dlp
    let stage1Text = String(rawText || '')
    let secretCount = 0

    if (dlp) {
      if (redactLabels && typeof dlp.redactExtraSecrets === 'function') {
        const r1 = dlp.redactExtraSecrets(stage1Text)
        stage1Text = r1.text
        secretCount = r1.count || 0
      } else if (typeof dlp.vaultSecrets === 'function') {
        const v1 = dlp.vaultSecrets(stage1Text, commit)
        stage1Text = v1.text
        secretCount = v1.secretCount || 0
      }
    }

    const piiOut = scanAndProtectPii(stage1Text, { commit, redactLabels, hasUpstreamSecret: secretCount > 0 })
    const mergedCats = Object.assign({}, piiOut.categories)
    if (secretCount > 0) mergedCats['Secrets/Keys'] = secretCount
    const grandTotal = secretCount + piiOut.totalCount

    const summaryParts = []
    for (const k of Object.keys(mergedCats)) {
      summaryParts.push(mergedCats[k] + ' ' + k)
    }

    return {
      text: piiOut.text,
      secretCount,
      piiCount: piiOut.totalCount,
      totalFindings: grandTotal,
      categories: mergedCats,
      summary: summaryParts.join(', ')
    }
  }

  async function decompressSlice(compBytes, formatName, maxBytes) {
    if (typeof DecompressionStream === 'undefined') return { bytes: null, overflow: false }
    const cap = maxBytes || MAX_ARCHIVE_UNCOMPRESSED
    const ds = new DecompressionStream(formatName)
    const stream = new Blob([compBytes]).stream().pipeThrough(ds)
    const reader = stream.getReader()
    const chunks = []
    let total = 0
    try {
      while (true) {
        const step = await reader.read()
        if (step.done) break
        const val = step.value
        if (val && val.byteLength) {
          total += val.byteLength
          if (total > cap) {
            try { await reader.cancel() } catch (e) {}
            return { bytes: null, overflow: true }
          }
          chunks.push(val)
        }
      }
    } finally {
      try { reader.releaseLock() } catch (e) {}
    }
    const out = new Uint8Array(total)
    let off = 0
    for (const c of chunks) {
      out.set(c, off)
      off += c.byteLength
    }
    return { bytes: out, overflow: false }
  }

  function unescapeXmlText(s) {
    return String(s || '')
      .replace(/&lt\x3b/g, '<')
      .replace(/&gt\x3b/g, '>')
      .replace(/&quot\x3b/g, '"')
      .replace(/&apos\x3b/g, "'")
      .replace(/&amp\x3b/g, '&')
  }

  function decodeWordOrSlideXml(xmlStr) {
    return unescapeXmlText(
      xmlStr
        .replace(/<\/(?:w:p|a:p|p|tr)>/gi, '\n')
        .replace(/<(?:w:tab|tab)\s*\/?>/gi, '\t')
        .replace(/<[^>]+>/g, ' ')
    )
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n\s*\n+/g, '\n')
      .trim()
  }

  function reconstructExcelWorkbookTsv(xmlByPath) {
    const sharedStrings = []
    const ssXml = xmlByPath.get('xl/sharedStrings.xml') || ''
    if (ssXml) {
      const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi
      const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/gi
      let sm = null
      while ((sm = siRe.exec(ssXml)) !== null) {
        const siBody = sm.at(1)
        const parts = []
        tRe.lastIndex = 0
        let tm = null
        while ((tm = tRe.exec(siBody)) !== null) {
          parts.push(unescapeXmlText(tm.at(1)))
        }
        sharedStrings.push(parts.join(''))
      }
    }

    const sheetPaths = Array.from(xmlByPath.keys())
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const na = Number((a.match(/(\d+)/) || []).at(1) || 0)
        const nb = Number((b.match(/(\d+)/) || []).at(1) || 0)
        return na - nb
      })

    const sheetOutputs = []
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/gi
    const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/gi

    for (const sp of sheetPaths) {
      const shXml = xmlByPath.get(sp) || ''
      const tsvRows = []
      rowRe.lastIndex = 0
      let rm = null
      while ((rm = rowRe.exec(shXml)) !== null) {
        const rBody = rm.at(1)
        const cells = []
        cellRe.lastIndex = 0
        let cm = null
        while ((cm = cellRe.exec(rBody)) !== null) {
          const attrs = cm.at(1)
          const cBody = cm.at(2)
          const refM = attrs.match(/\br\s*=\s*["']([A-Za-z]+)\d+["']/i)
          if (refM) {
            const colLetters = refM.at(1).toUpperCase()
            let targetIdx = 0
            let li = -1
            while ((li += 1) < colLetters.length) {
              targetIdx = targetIdx * 26 + (colLetters.charCodeAt(li) - 64)
            }
            targetIdx -= 1
            if (targetIdx >= 0 && targetIdx <= 256) {
              while (cells.length < targetIdx) {
                cells.push('')
              }
            }
          }
          let val = ''
          if (/\bt\s*=\s*["']s["']/i.test(attrs)) {
            const vm = cBody.match(/<v>(\d+)<\/v>/i)
            if (vm) val = sharedStrings.at(Number(vm.at(1))) || ''
          } else if (/\bt\s*=\s*["']inlineStr["']/i.test(attrs)) {
            const tm = cBody.match(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/i)
            if (tm) val = unescapeXmlText(tm.at(1))
          } else {
            const vm = cBody.match(/<v>([\s\S]*?)<\/v>/i)
            if (vm) val = unescapeXmlText(vm.at(1))
          }
          cells.push(val.replace(/[\t\r\n]+/g, ' ').trim())
        }
        if (cells.some(Boolean)) tsvRows.push(cells.join('\t'))
      }
      if (tsvRows.length > 0) sheetOutputs.push(tsvRows.join('\n'))
    }
    return sheetOutputs.join('\n\n')
  }

  async function extractOfficeOpenXmlText(arrayBuf) {
    const u8 = new Uint8Array(arrayBuf)
    const view = new DataView(arrayBuf)
    const len = u8.byteLength
    if (len < 22) return null

    let eocdPos = -1
    const minSearch = Math.max(0, len - 65557)
    let p = len - 21
    while ((p -= 1) >= minSearch) {
      if (view.getUint32(p, true) === 0x06054b50) {
        eocdPos = p
        break
      }
    }
    if (eocdPos === -1) return null

    const totalEntries = view.getUint16(eocdPos + 10, true)
    let cdPos = view.getUint32(eocdPos + 16, true)
    const dec = new TextDecoder('utf-8')
    let cumulativeBytes = 0
    const xmlByPath = new Map()

    let eIdx = -1
    while ((eIdx += 1) < totalEntries && cdPos + 46 <= len) {
      if (view.getUint32(cdPos, true) !== 0x02014b50) break
      const gpFlag = view.getUint16(cdPos + 8, true)
      if ((gpFlag & 1) !== 0) return null
      const method = view.getUint16(cdPos + 10, true)
      const compSize = view.getUint32(cdPos + 20, true)
      const uncompSize = view.getUint32(cdPos + 24, true)
      const nameLen = view.getUint16(cdPos + 28, true)
      const extraLen = view.getUint16(cdPos + 30, true)
      const commentLen = view.getUint16(cdPos + 32, true)
      const lhOff = view.getUint32(cdPos + 42, true)

      const entryName = dec.decode(u8.subarray(cdPos + 46, cdPos + 46 + nameLen))
      cdPos += 46 + nameLen + extraLen + commentLen

      const isTargetXml =
        /^(?:word\/(?:document|header\d*|footer\d*|comments|footnotes|endnotes)\.xml|xl\/(?:sharedStrings|worksheets\/sheet\d+|comments\d*|tables\/table\d*)\.xml|ppt\/(?:slides\/slide\d+|notesSlides\/notesSlide\d+)\.xml|docProps\/core\.xml|content\.xml|meta\.xml)$/i.test(entryName)
      if (!isTargetXml) continue

      if (lhOff + 30 > len || view.getUint32(lhOff, true) !== 0x04034b50) continue
      const lhNameLen = view.getUint16(lhOff + 26, true)
      const lhExtraLen = view.getUint16(lhOff + 28, true)
      const dataStart = lhOff + 30 + lhNameLen + lhExtraLen
      const compSlice = u8.subarray(dataStart, dataStart + compSize)
      const remainingBudget = MAX_ARCHIVE_UNCOMPRESSED - cumulativeBytes
      if (remainingBudget <= 0) return null

      let rawBytes = null
      if (method === 0) {
        if (compSlice.byteLength > remainingBudget) return null
        rawBytes = compSlice
      } else if (method === 8) {
        const inf = await decompressSlice(compSlice, 'deflate-raw', remainingBudget).catch(() => ({ bytes: null, overflow: false }))
        if (inf.overflow) return null
        rawBytes = inf.bytes
      } else {
        return null
      }

      if (!rawBytes) return null
      cumulativeBytes += rawBytes.byteLength
      if (cumulativeBytes > MAX_ARCHIVE_UNCOMPRESSED) return null
      xmlByPath.set(entryName, dec.decode(rawBytes))
    }

    if (xmlByPath.size === 0) return null
    const isExcel = Array.from(xmlByPath.keys()).some((k) => k.startsWith('xl/worksheets/'))
    if (isExcel) {
      return reconstructExcelWorkbookTsv(xmlByPath)
    }

    const docParts = []
    for (const pair of xmlByPath.entries()) {
      const plain = decodeWordOrSlideXml(pair.at(1))
      if (plain) docParts.push(plain)
    }
    return docParts.join('\n\n')
  }

  async function detectOcrBoxesOnBlob(imgBlob, bmp) {
    if (typeof root.TextDetector === 'function') {
      try {
        const det = new root.TextDetector()
        const rawBlocks = await det.detect(bmp)
        return {
          supported: true,
          boxes: rawBlocks.map((b) => ({ rawValue: String(b.rawValue || ''), box: b.boundingBox }))
        }
      } catch (e) {}
    }
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      try {
        const dataUrl = await new Promise((resolve) => {
          const fr = new FileReader()
          fr.onload = () => resolve(fr.result)
          fr.onerror = () => resolve('')
          fr.readAsDataURL(imgBlob)
        })
        if (dataUrl) {
          const reply = await new Promise((resolve) => {
            chrome.runtime.sendMessage({ type: 'WB_RUN_OFFSCREEN_OCR', dataUrl }, (r) => {
              const err = chrome.runtime.lastError
              resolve(err || !r ? { supported: false, boxes: [] } : r)
            })
          })
          if (reply && reply.supported) return reply
        }
      } catch (e) {}
    }
    return { supported: false, boxes: [] }
  }

  async function inspectAndPrepareImageStudio(imgBlob, fileName, forceStudioOnNoOcr, compressionMode) {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
      return { blocked: false, findings: 0, summary: '' }
    }
    const bmp = await createImageBitmap(imgBlob)
    const w = bmp.width
    const h = bmp.height
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(bmp, 0, 0)

    const ocrRes = await detectOcrBoxesOnBlob(imgBlob, bmp)
    bmp.close()

    const autoBoxes = []
    let findings = 0
    const cats = {}

    if (ocrRes.supported) {
      for (const item of ocrRes.boxes) {
        const check = scanFullEnterpriseText(item.rawValue || '', { commit: false, redactLabels: true })
        if (check.totalFindings > 0 && item.box) {
          findings += check.totalFindings
          for (const ck of Object.keys(check.categories)) {
            cats[ck] = (cats[ck] || 0) + check.categories[ck]
          }
          const bx = {
            x: Math.max(0, item.box.x - 4),
            y: Math.max(0, item.box.y - 4),
            w: item.box.width + 8,
            h: item.box.height + 8
          }
          autoBoxes.push(bx)
          ctx.fillStyle = '#0f172a'
          ctx.fillRect(bx.x, bx.y, bx.w, bx.h)
        }
      }
    }

    const outBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    const cleanName = fileName.replace(/\.[^.]+$/, '') + '_sanitized.png'
    let sanitizedFile = new File([outBlob], cleanName, { type: 'image/png' })
    const effImgMode = String(compressionMode || 'balanced').toLowerCase()
    const ipEng = root.Waterbrr && root.Waterbrr.imagepack
    if (effImgMode !== 'safe' && ipEng && typeof ipEng.optimizeImageFile === 'function') {
      const fpRes = await ipEng.optimizeImageFile(sanitizedFile, { mode: effImgMode }).catch(() => null)
      if (fpRes && fpRes.changed && fpRes.file) {
        sanitizedFile = fpRes.file
      }
    }

    if (findings === 0 && ocrRes.supported && !forceStudioOnNoOcr) {
      return {
        blocked: false,
        findings: 0,
        exifStrippedFile: sanitizedFile,
        summary: ''
      }
    }

    const catParts = []
    for (const k of Object.keys(cats)) catParts.push(cats[k] + ' ' + k)
    const summaryText = findings > 0
      ? ('Auto-redacted ' + catParts.join(', ') + ' + stripped EXIF. Drag on preview to add blackout boxes.')
      : ('EXIF/GPS metadata stripped. Drag across image preview to blackout any visible PII/keys before upload.')

    return {
      blocked: findings > 0 || Boolean(forceStudioOnNoOcr),
      openCanvasStudio: true,
      ocrSupported: ocrRes.supported,
      findings,
      autoBoxes,
      sourceBlob: imgBlob,
      sanitizedFile,
      summary: summaryText
    }
  }

  function detectMagicContainerKind(headU8, totalByteSize) {
    if (!headU8 || headU8.byteLength === 0) return 'none'
    const n = headU8.byteLength
    if (n >= 4 && headU8.at(0) === 0x50 && headU8.at(1) === 0x4b && (
      (headU8.at(2) === 0x03 && headU8.at(3) === 0x04) ||
      (headU8.at(2) === 0x05 && headU8.at(3) === 0x06) ||
      (headU8.at(2) === 0x07 && headU8.at(3) === 0x08)
    )) {
      return 'zip'
    }
    const headLatin = new TextDecoder('latin1').decode(headU8)
    if (headLatin.includes('%PDF-')) return 'pdf'
    if (
      n >= 8 &&
      headU8.at(0) === 0x89 && headU8.at(1) === 0x50 &&
      headU8.at(2) === 0x4e && headU8.at(3) === 0x47 &&
      headU8.at(4) === 0x0d && headU8.at(5) === 0x0a &&
      headU8.at(6) === 0x1a && headU8.at(7) === 0x0a
    ) {
      return 'image'
    }
    if (n >= 3 && headU8.at(0) === 0xff && headU8.at(1) === 0xd8 && headU8.at(2) === 0xff) return 'image'
    if (n >= 6 && (headLatin.startsWith('GIF87a') || headLatin.startsWith('GIF89a'))) return 'image'
    if (n >= 12 && headLatin.startsWith('RIFF') && headLatin.slice(8, 12) === 'WEBP') return 'image'
    if (n >= 18 && headU8.at(0) === 0x42 && headU8.at(1) === 0x4d) {
      const dv = new DataView(headU8.buffer, headU8.byteOffset, headU8.byteLength)
      const dibSz = dv.getUint32(14, true)
      if (dv.getUint32(6, true) === 0 && (dv.getUint32(2, true) === totalByteSize || [12, 40, 52, 56, 108, 124].includes(dibSz))) {
        return 'image'
      }
    }
    if (n >= 4 && (
      (headU8.at(0) === 0x49 && headU8.at(1) === 0x49 && headU8.at(2) === 0x2a && headU8.at(3) === 0x00) ||
      (headU8.at(0) === 0x4d && headU8.at(1) === 0x4d && headU8.at(2) === 0x00 && headU8.at(3) === 0x2a) ||
      (headU8.at(0) === 0x00 && headU8.at(1) === 0x00 && headU8.at(2) === 0x01 && headU8.at(3) === 0x00)
    )) {
      return 'image'
    }
    if (n >= 12 && headLatin.slice(4, 8) === 'ftyp' && /^(?:avif|avis|heic|heix|mif1)/i.test(headLatin.slice(8, 12))) {
      return 'image'
    }
    if (
      (n >= 6 && headU8.at(0) === 0x37 && headU8.at(1) === 0x7a && headU8.at(2) === 0xbc && headU8.at(3) === 0xaf && headU8.at(4) === 0x27 && headU8.at(5) === 0x1c) ||
      (n >= 6 && headU8.at(0) === 0x52 && headU8.at(1) === 0x61 && headU8.at(2) === 0x72 && headU8.at(3) === 0x21 && headU8.at(4) === 0x1a && headU8.at(5) === 0x07) ||
      (n >= 2 && headU8.at(0) === 0x1f && headU8.at(1) === 0x8b) ||
      (n >= 6 && headU8.at(0) === 0xfd && headU8.at(1) === 0x37 && headU8.at(2) === 0x7a && headU8.at(3) === 0x58 && headU8.at(4) === 0x5a && headU8.at(5) === 0x00) ||
      (n >= 8 && headU8.at(0) === 0xd0 && headU8.at(1) === 0xcf && headU8.at(2) === 0x11 && headU8.at(3) === 0xe0 && headU8.at(4) === 0xa1 && headU8.at(5) === 0xb1) ||
      (n >= 16 && headLatin.startsWith('SQLite format 3') && headU8.at(15) === 0x00) ||
      (n >= 4 && headU8.at(0) === 0x03 && headU8.at(1) === 0xd9 && headU8.at(2) === 0xa2 && headU8.at(3) === 0x9a)
    ) {
      return 'opaque_binary'
    }
    const hasUtf16Bom = n >= 2 && (
      (headU8.at(0) === 0xff && headU8.at(1) === 0xfe) ||
      (headU8.at(0) === 0xfe && headU8.at(1) === 0xff)
    )
    if (!hasUtf16Bom) {
      let nulCount = 0
      let bIdx = -1
      while ((bIdx += 1) < n) {
        if (headU8.at(bIdx) === 0) nulCount += 1
      }
      if (nulCount >= 4) return 'binary_nul'
    }
    return 'none'
  }

  async function readMagicPrefixBytes(fileObj) {
    try {
      if (fileObj && typeof fileObj.slice === 'function') {
        const sub = fileObj.slice(0, 512)
        if (sub && typeof sub.arrayBuffer === 'function') {
          const ab = await sub.arrayBuffer()
          return new Uint8Array(ab)
        }
      }
      if (fileObj && typeof fileObj.arrayBuffer === 'function') {
        const fullAb = await fileObj.arrayBuffer()
        return new Uint8Array(fullAb, 0, Math.min(512, fullAb.byteLength))
      }
    } catch (e) {}
    return null
  }

  async function inspectUploadedFile(fileObj, opts) {
    const compressionMode = (opts && opts.mode) || 'balanced'
    const reviewImages = Boolean(opts && opts.reviewImages)
    const name = String(fileObj && fileObj.name ? fileObj.name : 'upload')
    const lowName = name.toLowerCase()
    const mime = String(fileObj && fileObj.type ? fileObj.type : '').toLowerCase()
    const isOfficeExt = /\.(?:docx|xlsx|pptx|odt|ods|odp)$/i.test(lowName)

    const headU8 = await readMagicPrefixBytes(fileObj)
    const magicKind = detectMagicContainerKind(headU8, fileObj && typeof fileObj.size === 'number' ? fileObj.size : -1)

    const claimsTextDocOrArchive =
      isOfficeExt ||
      /\.(?:csv|tsv|json|jsonl|txt|md|log|env|yml|yaml|xml|sql|ini|conf|cfg|py|js|mjs|ts|tsx|jsx|sh|ps1|html|pem|key|crt|cer|eml|rtf|pdf|zip|7z|rar|tar|gz|tgz|bz2|xz|doc|xls|ppt|msg|sqlite|sqlite3|db|parquet|pfx|p12|kdbx)$/i.test(lowName) ||
      mime.startsWith('text/') ||
      mime === 'application/json' ||
      mime === 'application/pdf'

    if (magicKind === 'opaque_binary' || (magicKind === 'binary_nul' && claimsTextDocOrArchive)) {
      return {
        blocked: true,
        unscannable: true,
        findings: 1,
        summary: 'Opaque or disguised binary container (' + name + ') cannot be verified locally (Fail-closed Zero-Trust hold)'
      }
    }
    if (magicKind === 'zip' && !isOfficeExt) {
      return {
        blocked: true,
        unscannable: true,
        findings: 1,
        summary: 'Disguised or opaque ZIP archive (' + name + ') cannot be verified locally (Fail-closed Zero-Trust hold)'
      }
    }

    const isTextLike =
      magicKind === 'none' && (
        /\.(?:csv|tsv|json|jsonl|txt|md|log|env|yml|yaml|xml|sql|ini|conf|cfg|py|js|mjs|ts|tsx|jsx|sh|ps1|html|pem|key|crt|cer|eml|rtf)$/i.test(lowName) ||
        mime.startsWith('text/') ||
        mime === 'application/json'
      )

    if (isTextLike) {
      const rawText = await fileObj.text()
      const scan = scanFullEnterpriseText(rawText, { commit: true, redactLabels: false })
      if (scan.totalFindings === 0) return { blocked: false, findings: 0, summary: '' }

      let packedText = scan.text
      let filePayloadText = scan.text
      const lp = root.Waterbrr.losslessPack
      const isJsonUpload = /\.jsonl?$/i.test(lowName) || mime === 'application/json'
      const isStrictGridUpload = /\.(?:csv|tsv|xml|yml|yaml|sql|py|js|mjs|ts|tsx|jsx|sh|ps1|html|ini|conf|cfg|env)$/i.test(lowName)
      if (lp && typeof lp.optimizeStructuredOrLogs === 'function') {
        const opt = lp.optimizeStructuredOrLogs(packedText, { mode: compressionMode })
        if (opt && opt.savedTokens > 0) packedText = opt.text
        if (isJsonUpload && !/\.jsonl$/i.test(lowName)) {
          const safeJsonOpt = lp.optimizeStructuredOrLogs(scan.text, { mode: 'safe' })
          if (safeJsonOpt && safeJsonOpt.savedTokens > 0) filePayloadText = safeJsonOpt.text
        } else if (!isJsonUpload && !isStrictGridUpload) {
          filePayloadText = packedText
        }
      }
      const outBlob = new Blob([filePayloadText], { type: fileObj.type || 'text/plain' })
      const sanitizedFile = new File([outBlob], 'sanitized_' + name, { type: fileObj.type || 'text/plain' })
      return {
        blocked: true,
        findings: scan.totalFindings,
        summary: scan.summary,
        sanitizedFile,
        sanitizedPromptText: '[Handles _u1/_k1/_t1/_e1: keep exact]\n[Sanitized ' + name + ']:\n' + packedText
      }
    }

    if (/\.(?:docx|xlsx|pptx|odt|ods|odp)$/i.test(lowName)) {
      const ab = await fileObj.arrayBuffer()
      const docText = await extractOfficeOpenXmlText(ab)
      if (docText === null) {
        return {
          blocked: true,
          unscannable: true,
          findings: 1,
          summary: 'Encrypted or unreadable Office archive (Fail-closed Zero-Trust hold)'
        }
      }
      const scan = scanFullEnterpriseText(docText, { commit: true, redactLabels: false })
      if (scan.totalFindings === 0) return { blocked: false, findings: 0, summary: '' }

      let packedDoc = scan.text
      const lp = root.Waterbrr.losslessPack
      if (/\.xlsx$/i.test(lowName) && lp && typeof lp.optimizeStructuredOrLogs === 'function') {
        const opt = lp.optimizeStructuredOrLogs(packedDoc, { mode: compressionMode })
        if (opt && opt.savedTokens > 0) packedDoc = opt.text
      }
      const baseStem = name.replace(/\.[^.]+$/, '')
      const txtFile = new File([packedDoc], baseStem + '_sanitized.txt', { type: 'text/plain' })
      return {
        blocked: true,
        findings: scan.totalFindings,
        summary: scan.summary + ' (XML metadata stripped' + (/\.xlsx$/i.test(lowName) ? ' + grid packed' : '') + ')',
        sanitizedFile: txtFile,
        sanitizedPromptText: '[Handles _u1/_k1/_t1/_e1: keep exact]\n[Sanitized ' + name + ']:\n' + packedDoc
      }
    }

    if (magicKind === 'pdf' || /\.pdf$/i.test(lowName) || mime === 'application/pdf') {
      const ab = await fileObj.arrayBuffer()
      const pdfEng = root.Waterbrr.pdfEngine
      const pdfAudit = await pdfEng.inspectPdfBuffer(ab)
      if (pdfAudit.encrypted) {
        return {
          blocked: true,
          unscannable: true,
          findings: 1,
          summary: 'Password-encrypted PDF cannot be inspected locally (Fail-closed hold)'
        }
      }
      if (pdfAudit.truncatedUnverified) {
        return {
          blocked: true,
          unscannable: true,
          findings: 1,
          summary: 'Oversized or stream-capped PDF exceeds local 25 MB / 2,000-stream inspection bound (Fail-closed hold)'
        }
      }

      const stitchScanBlobs = async (blobsArr) => {
        if (!blobsArr || blobsArr.length === 0) return null
        if (blobsArr.length === 1 || typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
          return blobsArr.at(0)
        }
        const bmps = []
        let maxW = 0
        let totalH = 0
        const gap = 8
        for (const b of blobsArr) {
          try {
            const bm = await createImageBitmap(b)
            bmps.push(bm)
            if (bm.width > maxW) maxW = bm.width
            totalH += bm.height
          } catch (e) {}
        }
        if (bmps.length === 0) return blobsArr.at(0)
        if (bmps.length === 1) {
          bmps.at(0).close()
          return blobsArr.at(0)
        }
        totalH += gap * (bmps.length - 1)
        const cappedScale = totalH > 8192 ? (8192 / totalH) : 1
        const cW = Math.max(1, Math.round(maxW * cappedScale))
        const cH = Math.max(1, Math.round(totalH * cappedScale))
        const stitchCvs = document.createElement('canvas')
        stitchCvs.width = cW
        stitchCvs.height = cH
        const sCtx = stitchCvs.getContext('2d', { willReadFrequently: true })
        sCtx.fillStyle = '#070b14'
        sCtx.fillRect(0, 0, cW, cH)
        let curY = 0
        for (const bm of bmps) {
          const dw = Math.max(1, Math.round(bm.width * cappedScale))
          const dh = Math.max(1, Math.round(bm.height * cappedScale))
          sCtx.drawImage(bm, 0, curY, dw, dh)
          curY += dh + Math.round(gap * cappedScale)
          bm.close()
        }
        const merged = await new Promise((res) => stitchCvs.toBlob(res, 'image/png'))
        return merged || blobsArr.at(0)
      }

      if (pdfAudit.scannedUnverified) {
        if (pdfAudit.scanBlobs && pdfAudit.scanBlobs.length > 0) {
          const mergedScan = await stitchScanBlobs(pdfAudit.scanBlobs)
          const studio = await inspectAndPrepareImageStudio(mergedScan, name, true, compressionMode)
          studio.summary = 'Scanned image-based PDF detected (' + pdfAudit.scanBlobs.length + ' page scan). ' + studio.summary
          return studio
        }
        return {
          blocked: true,
          unscannable: true,
          findings: 1,
          summary: 'Scanned PDF without extractable text or JPEG stream (Fail-closed hold)'
        }
      }

      const scan = scanFullEnterpriseText(pdfAudit.text, { commit: true, redactLabels: false })
      const baseStem = name.replace(/\.pdf$/i, '')

      if (scan.totalFindings > 0) {
        const txtFile = new File([scan.text], baseStem + '_sanitized.txt', { type: 'text/plain' })
        const imgNote = pdfAudit.imageCount > 0 ? ' + embedded images stripped' : ''
        return {
          blocked: true,
          findings: scan.totalFindings,
          summary: scan.summary + ' (PDF CMap/TJ decoded' + imgNote + ')',
          sanitizedFile: txtFile,
          sanitizedPromptText: '[Handles _u1/_k1/_t1/_e1: keep exact]\n[Sanitized PDF ' + name + ']:\n' + scan.text
        }
      }

      if (pdfAudit.imageCount > 0) {
        if (pdfAudit.scanBlobs && pdfAudit.scanBlobs.length > 0) {
          const mergedHybrid = await stitchScanBlobs(pdfAudit.scanBlobs)
          const imgCheck = await inspectAndPrepareImageStudio(mergedHybrid, name, reviewImages || pdfAudit.imageCount > pdfAudit.scanBlobs.length, compressionMode)
          if (imgCheck.blocked) {
            if (scan.text) {
              imgCheck.sanitizedPromptText = '[Sanitized PDF ' + name + ' (text-only)]:\n' + scan.text
            }
            imgCheck.summary = 'Hybrid PDF contains ' + pdfAudit.imageCount + ' embedded image(s). ' + imgCheck.summary
            return imgCheck
          }
          if (pdfAudit.imageCount === pdfAudit.scanBlobs.length) {
            return { blocked: false, findings: 0, summary: '' }
          }
        }
        const safeTextOnly = new File([scan.text], baseStem + '_text_only.txt', { type: 'text/plain' })
        return {
          blocked: true,
          findings: 1,
          summary: 'Hybrid PDF contains ' + pdfAudit.imageCount + ' embedded non-JPEG image stream(s) that cannot be verified locally. Upload text-only copy or review.',
          sanitizedFile: safeTextOnly,
          sanitizedPromptText: '[Sanitized PDF ' + name + ' (text-only)]:\n' + scan.text
        }
      }

      return { blocked: false, findings: 0, summary: '' }
    }

    if (magicKind === 'image' || mime.startsWith('image/') || /\.(?:png|jpe?g|webp|gif|bmp)$/i.test(lowName)) {
      return inspectAndPrepareImageStudio(fileObj, name, reviewImages, compressionMode)
    }

    if (
      /\.(?:zip|7z|rar|tar|gz|tgz|bz2|xz|doc|xls|ppt|msg|sqlite|sqlite3|db|parquet|pfx|p12|kdbx)$/i.test(lowName) ||
      /^(?:application\/(?:zip|x-zip-compressed|x-7z-compressed|x-rar-compressed|x-tar|gzip|msword|vnd\.ms-excel|vnd\.ms-powerpoint))$/i.test(mime)
    ) {
      return {
        blocked: true,
        unscannable: true,
        findings: 1,
        summary: 'Opaque archive or legacy binary container (' + name + ') cannot be verified locally (Fail-closed Zero-Trust hold)'
      }
    }

    return { blocked: false, findings: 0, summary: '' }
  }

  syncManagedPolicy()

  root.Waterbrr.enterpriseDlp = {
    isValidSgNric,
    isValidCardNetworkAndLuhn,
    isValidIbanMod97,
    scanAndProtectPii,
    scanFullEnterpriseText,
    inspectUploadedFile,
    inspectAndPrepareImageStudio,
    recordAuditEvent,
    syncManagedPolicy,
    getPolicyState: () => policyState,
    resetFallbackPii: () => {
      fallbackPiiByScope.clear()
      fallbackRawByScope.clear()
      fallbackSeqByScope.clear()
    },
    lookupPiiHandle: lookupPiiHandleUnified,
    allocPiiHandle
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

/* wb-v160-tlr-upgrade-start */
void function installWaterbrrTlrDlpUpgrade(root) {
  const wb = root && root.Waterbrr
  if (!wb || !wb.enterpriseDlp || typeof wb.enterpriseDlp.scanFullEnterpriseText !== 'function') return
  if (wb.enterpriseDlp.__wbTlrV160Installed) return

  const origScan = wb.enterpriseDlp.scanFullEnterpriseText

  const NEG_FIXTURE_RE = /\b(?:invalid|fake|dummy|mock|fixture|placeholder|checksum\s+fail|bad\s+luhn|bad\s+iban|test[_\s-]?(?:card|iban|ssn|nric|pii|number|pan)|assert(?:Equal|True|False|Raises)?|expect\(|sha256|semver)\b/i
  const DIFF_META_LINE_RE = /^(?:diff --git |index [0-9a-f]{6,}\.\.|--- a\/|\+\+\+ b\/|@@ -\d)/
  const HANDLE_OR_MASK_RE = /(?:\[REDACTED_|\[CHK_|\[NAIVE_|\b_[tuapihekc]\d+\b)/
  const SAFE_EMAIL_DOM_RE = /@(?:example\.(?:com|org|net)|localhost|test\.(?:com|org)|invalid|users\.noreply\.github\.com|djangoproject\.com|python\.org)$/i
    const VER_PREFIX_RE = /(?:version|release|semver|python|django|react|node|npm|chrome|firefox|safari|webkit|v)\s*[:=]?\s*$/i
  const ID_OR_TS_PRE_RE = /(?:[a-z0-9_]*_id|\b(?:id|uid|uuid|snowflake|trace|span|tx|order|item|sku|serial|timestamp|epoch|usec|nsec|ns|ms|port|version|build|commit|issue|ref))\s*[:=#"]*\s*$/i

  const HW_BIRTH_RE = /\b(?:dob|d\.o\.b|date\s+of\s+birth|birth\s*date|birthday|born(?:\s+on)?|geburtsdatum|naissance|holder'?s\s+name\s*:\s*(?:mr|ms|mrs|miss|dr)\.?)/i
  const HW_PHONE_RE = /\b(?:phone|tel|telephone|mobile|cell|cellular|fax|whatsapp|call\s+(?:me|us)|by\s+calling|contact\s*(?:no|num|number)?|reach\s+(?:me|us)\s+(?:at|on)|number\s+is)\b/i
  const HW_CARD_RE = /\b(?:credit\s*card|debit\s*card|card\s*(?:no|num|number|details)?|visa|mastercard|amex|american\s+express|discover|diners|jcb|cc\s*#|pan|payment\s+is\s+(?:now\s+)?due|pay\s+(?:with|by|via))\b/i
  const HW_BANK_RE = /\b(?:iban|bank\s+account|routing(?:\s+number)?|aba|swift|bic|wire\s+transfer|transit\s+number)\b/i
  const HW_SSN_RE = /\b(?:ssn|social\s+security|taxpayer|tax\s*id|tin|itin|ein|national\s+id|insee|nir|ni\s+number)\b/i
  const HW_IP_RE = /\b(?:ipv4|ipv6|ip\s*address|server\s*address|vpn(?:\s+server)?|client\s+ip|remote\s+ip|host\s+ip|mac\s+address|gateway)\b/i

  const IBAN_CC_SET = new Set([
    'AD', 'AE', 'AL', 'AT', 'AZ', 'BA', 'BE', 'BG', 'BH', 'BR', 'BY', 'CH', 'CR', 'CY', 'CZ',
    'DE', 'DK', 'DO', 'EE', 'EG', 'ES', 'FI', 'FO', 'FR', 'GB', 'GE', 'GI', 'GL', 'GR', 'GT',
    'HR', 'HU', 'IE', 'IL', 'IQ', 'IS', 'IT', 'JO', 'KW', 'KZ', 'LB', 'LC', 'LI', 'LT', 'LU',
    'LV', 'MC', 'MD', 'ME', 'MK', 'MR', 'MT', 'MU', 'NL', 'NO', 'PK', 'PL', 'PS', 'PT', 'QA',
    'RO', 'RS', 'SA', 'SC', 'SE', 'SI', 'SK', 'SM', 'ST', 'SV', 'TL', 'TN', 'TR', 'UA', 'VA', 'VG', 'XK'
  ])

  const TEST_CARD_PANS = new Set([
    '4111111111111111', '4242424242424242', '4000000000000002', '5555555555554444', '378282246310005'
  ])

  function checkLuhnDigits(d) {
    if (d.length < 13 || d.length > 19) return false
    let sum = 0
    let alt = false
    let i = d.length - 1
    while (i >= 0) {
      let n = d.charCodeAt(i) - 48
      if (n < 0 || n > 9) return false
      if (alt) {
        n *= 2
        if (n > 9) n -= 9
      }
      sum += n
      alt = !alt
      i -= 1
    }
    return sum > 0 && (sum % 10 === 0)
  }

  function detectTableHeaderCategories(text) {
    const colMap = new Map()
    if (text.indexOf('|') === -1 && text.indexOf(',') === -1 && text.indexOf('\t') === -1) return colMap
    const lines = text.split('\n')
    let activeDelim = ''
    let activeCats = []
    let li = 0
    while (li < lines.length) {
      const ln = lines.at(li).trim()
      if (!ln) {
        activeDelim = ''
        activeCats = []
        li += 1
        continue
      }
      const delim = ln.includes('|') ? '|' : (ln.includes('\t') ? '\t' : (ln.split(',').length >= 3 ? ',' : ''))
      if (!delim) {
        li += 1
        continue
      }
      const cells = ln.split(delim).map((c) => c.trim())
      if (activeCats.length === 0 && cells.length >= 2) {
        const cats = cells.map((c) => {
          if (HW_BIRTH_RE.test(c)) return 'dob'
          if (HW_PHONE_RE.test(c)) return 'phone'
          if (HW_CARD_RE.test(c)) return 'card'
          if (HW_BANK_RE.test(c)) return 'bank'
          if (HW_SSN_RE.test(c)) return 'ssn'
          if (HW_IP_RE.test(c) || /\bip\b/i.test(c)) return 'ip'
          return ''
        })
        if (cats.some(Boolean)) {
          activeDelim = delim
          activeCats = cats
          li += 1
          continue
        }
      } else if (delim === activeDelim && activeCats.length > 0) {
        let ci = 0
        while (ci < cells.length && ci < activeCats.length) {
          const cat = activeCats.at(ci)
          const cellVal = cells.at(ci)
          if (cat && cellVal && cellVal.length >= 4 && !/^[-:]+$/.test(cellVal)) {
            colMap.set(cellVal, cat)
          }
          ci += 1
        }
      }
      li += 1
    }
    return colMap
  }

  function makeEmitter(opts, workingRef) {
    const previewCache = new Map()
    let localSeq = 0
    return function emitToken(rawSpan, tag) {
      if (opts && opts.redactLabels) {
        return '[REDACTED_' + tag + ']'
      }
      const commitFlag = Boolean(opts && opts.commit)
      if (commitFlag && typeof wb.enterpriseDlp.allocPiiHandle === 'function') {
        return wb.enterpriseDlp.allocPiiHandle(rawSpan, true, false)
      }
      const v = wb.vault
      if (v && typeof v.findExistingHandle === 'function') {
        const existing = v.findExistingHandle(rawSpan)
        if (existing) return existing
      }
      if (previewCache.has(rawSpan)) return previewCache.get(rawSpan)
      const baseIdx = (v && typeof v.nextIndex === 'function') ? (v.nextIndex('e') - 1) : 400
      localSeq += 1
      let cand = '_e' + (baseIdx + localSeq)
      while (workingRef && workingRef.text && workingRef.text.includes(cand)) {
        localSeq += 1
        cand = '_e' + (baseIdx + localSeq)
      }
      previewCache.set(rawSpan, cand)
      return cand
    }
  }

  function hasWindowGuard(str, offset, len) {
    const wStart = Math.max(0, offset - 48)
    const wEnd = Math.min(str.length, offset + len + 24)
    const ctx = str.slice(wStart, wEnd)
    return NEG_FIXTURE_RE.test(ctx)
  }

  function windowCue(str, offset, len) {
    const wStart = Math.max(0, offset - 60)
    const wEnd = Math.min(str.length, offset + len + 22)
    return str.slice(wStart, wEnd)
  }

  function isDiffMetaLine(str, offset) {
    const nlBefore = str.lastIndexOf('\n', offset)
    const lineStart = nlBefore === -1 ? 0 : nlBefore + 1
    const head = str.slice(lineStart, Math.min(str.length, lineStart + 28))
    return DIFF_META_LINE_RE.test(head)
  }

  const origProtectPii = wb.enterpriseDlp.scanAndProtectPii

  function runTlrPassOnText(inputText, initialSignals, opts) {
    let working = inputText
    let piiSignals = initialSignals
    let extraHits = 0
    const workingBox = { text: working }
    const emit = makeEmitter(opts, workingBox)
    const tableCells = detectTableHeaderCategories(working)
    const hasCodeFence = working.includes('```') || working.includes('diff --git ') || working.includes('Traceback (most recent call last)')

    working = working.replace(/([_*~`("'<]*)([A-Za-z0-9][A-Za-z0-9._%+-]{0,62}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z]{2,18})+)([_*~`)"'>.,]*)/g, (full, pre, core, suf, offset, whole) => {
      const trimmedCore = core.replace(/^_+/, '').replace(/_+$/, '')
      if (!trimmedCore.includes('@') || HANDLE_OR_MASK_RE.test(full)) return full
      if (SAFE_EMAIL_DOM_RE.test(trimmedCore)) return full
      if (/^\d+\.\d+/.test(trimmedCore.split('@').at(1) || '')) return full
      if (isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, full.length)) return full
      const leadUnderscores = core.slice(0, core.indexOf(trimmedCore))
      const tailUnderscores = core.slice(core.indexOf(trimmedCore) + trimmedCore.length)
      extraHits += 1
      piiSignals += 1
      return pre + leadUnderscores + emit(trimmedCore, 'EMAIL') + tailUnderscores + suf
    })

    working = working.replace(/\b(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}\b|\b(?:[0-9A-Fa-f]{2}-){5}[0-9A-Fa-f]{2}\b/g, (m, offset, whole) => {
      const low = m.toLowerCase()
      if (low === '00:00:00:00:00:00' || low === 'ff:ff:ff:ff:ff:ff') return m
      if (isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      extraHits += 1
      piiSignals += 1
      return emit(m, 'MAC')
    })

    working = working.replace(/\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,5}\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || !/\d/.test(m) || (m.match(/:/g) || []).length < 4 || (offset > 0 && whole.charAt(offset - 1) === '[')) return m
      const low = m.toLowerCase()
      if (low === '::1' || low === '0:0:0:0:0:0:0:1' || low === '0:0:0:0:0:0:0:0') return m
      if (isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      extraHits += 1
      piiSignals += 1
      return emit(m, 'IPV6')
    })

    working = working.replace(/\b\d{2}-\d{6}-\d{6}-\d\b/g, (m, offset, whole) => {
      const dig = m.replace(/\D/g, '')
      if (!checkLuhnDigits(dig) || hasWindowGuard(whole, offset, m.length)) return m
      extraHits += 1
      piiSignals += 1
      return emit(m, 'IMEI')
    })

    working = working.replace(/(?:\+|00)\d{1,3}[\s.-]*(?:\(0\)[\s.-]*)?(?:\(\d{1,4}\)[\s.-]*)?\d{2,5}(?:[\s.-]+\d{2,6}){1,4}(?:\s*(?:x|ext\.?)\s*\d{1,6})?/gi, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m)) return m
      const dig = m.replace(/\D/g, '')
      if (dig.length < 9 || dig.length > 16) return m
      if (isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      extraHits += 1
      piiSignals += 1
      return emit(m, 'PHONE')
    })

    working = working.replace(/\b(\d{1,3})\.(\d{1,3})\.(\s?\d{1,3})\.(\d{1,3})\b/g, (m, a, b, cRaw, d, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m)) return m
      const hasSp = cRaw.startsWith(' ')
      const o1 = Number(a)
      const o2 = Number(b)
      const o3 = Number(cRaw.trim())
      const o4 = Number(d)
      if (o1 > 255 || o2 > 255 || o3 > 255 || o4 > 255) return m
      const prevCh = offset > 0 ? whole.charAt(offset - 1) : ''
      const nextCh = offset + m.length < whole.length ? whole.charAt(offset + m.length) : ''
      if (prevCh === '.' || prevCh === '/' || prevCh === 'v' || prevCh === 'V' || nextCh === '.') return m
      const pre18 = whole.slice(Math.max(0, offset - 18), offset)
      if (VER_PREFIX_RE.test(pre18) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      if (o1 === 0 || o1 === 127 || o1 === 255 || (o1 === 169 && o2 === 254)) return m
      if ((o1 === 192 && o2 === 0 && o3 === 2) || (o1 === 198 && o2 === 51 && o3 === 100) || (o1 === 203 && o2 === 113)) return m

      const cue = windowCue(whole, offset, m.length)
      const hasIpHw = HW_IP_RE.test(cue) || tableCells.get(m) === 'ip'
      if (hasSp && !hasIpHw) return m

      const isPrivate = o1 === 10 || (o1 === 192 && o2 === 168) || (o1 === 172 && o2 >= 16 && o2 <= 31)
      if (isPrivate) {
        if (!hasIpHw && (hasCodeFence || piiSignals < 1)) return m
      } else {
        const highOctet = Math.max(o1, o2, o3, o4)
        if (!hasIpHw && highOctet < 22 && piiSignals < 1) return m
        if (hasCodeFence && !hasIpHw && piiSignals < 1) return m
      }
      extraHits += 1
      piiSignals += 1
      return emit(m, 'IPV4')
    })

    working = working.replace(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2},?\s+(?:19\d{2}|20[012]\d)\b|\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(?:19\d{2}|20[012]\d)\b/gi, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const cue = windowCue(whole, offset, m.length)
      const yrMatch = m.match(/(19\d{2}|20[012]\d)/)
      const yr = yrMatch ? Number(yrMatch.at(1)) : 2025
      if (HW_BIRTH_RE.test(cue) || tableCells.get(m) === 'dob' || (!hasCodeFence && piiSignals >= 1 && yr >= 1920 && yr <= 2007)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'DOB')
      }
      return m
    })

        working = working.replace(/\b(?:(?:19\d{2}|20[012]\d)[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:19\d{2}|20[012]\d)|(?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])[-/.](?:19\d{2}|20[012]\d))\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const pre32 = whole.slice(Math.max(0, offset - 32), offset)
      if (VER_PREFIX_RE.test(pre32) || ID_OR_TS_PRE_RE.test(pre32)) return m
      const cue = windowCue(whole, offset, m.length)
      const yrMatch = m.match(/(19\d{2}|20[012]\d)/)
      const yr = yrMatch ? Number(yrMatch[0]) : 2026
      if (HW_BIRTH_RE.test(cue) || tableCells.get(m) === 'dob' || (!hasCodeFence && piiSignals >= 1 && yr >= 1905 && yr <= 2009)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'DOB')
      }
      return m
    })

    working = working.replace(/\b([A-Z]{2})(\d{2}[A-Z0-9]{4}(?:\s?[A-Z0-9]{4}){2,6}(?:\s?[A-Z0-9]{1,4})?)\b/g, (m, cc, rest, offset, whole) => {
      const compact = (cc + rest).replace(/\s+/g, '')
      if (compact.length < 15 || compact.length > 34) return m
      if (HANDLE_OR_MASK_RE.test(m) || !IBAN_CC_SET.has(cc)) return m
      const digitCnt = (compact.slice(2).match(/\d/g) || []).length
      if (digitCnt < 8 || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const rearr = compact.slice(4) + compact.slice(0, 4)
      let numStr = ''
      let bi = 0
      while (bi < rearr.length) {
        const ch = rearr.charCodeAt(bi)
        numStr += (ch >= 65 && ch <= 90) ? String(ch - 55) : rearr.charAt(bi)
        bi += 1
      }
      let mod97Ok = false
      try { mod97Ok = (BigInt(numStr) % 97n === 1n) } catch (e) {}
      const cue = windowCue(whole, offset, m.length)
      const bankExtHw = /\b(?:iban|bank|account|acct|wire|transfer|sepa|beneficiary|payment|routing|swift|bic)\b/i.test(cue)
      if (mod97Ok || bankExtHw || tableCells.get(m) === 'bank' || (!hasCodeFence && piiSignals >= 1)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'IBAN')
      }
      return m
    })

    working = working.replace(/\b(?:0\d{2,4}[\s/-]\d{3,4}[\s/-]\d{3,5}|0\d{3,4}[\s/-]\d{5,7}|\d{5}\.\d{5,6}|\d{3}\.\d{7})\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || hasCodeFence || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const prevCh = offset > 0 ? whole.charAt(offset - 1) : ''
      if (prevCh === '/' || prevCh === '.' || prevCh === '-' || prevCh === 'v') return m
      const cue = windowCue(whole, offset, m.length)
      if (HW_PHONE_RE.test(cue) || tableCells.get(m) === 'phone' || piiSignals >= 1) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'PHONE')
      }
      return m
    })

    working = working.replace(/\b(?:0?[1-9]|[12]\d|3[01])[/.-](?:0?[1-9]|1[0-2])[/.-]\d{2}\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || hasCodeFence || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const prevCh = offset > 0 ? whole.charAt(offset - 1) : ''
      if (prevCh === 'v' || prevCh === 'V' || prevCh === '.') return m
      const cue = windowCue(whole, offset, m.length)
      if (HW_BIRTH_RE.test(cue) || tableCells.get(m) === 'dob') {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'DOB')
      }
      return m
    })

        working = working.replace(/\b(?:\d{3}[\s.-]\d{2}[\s.-]\d{4}|\d{3}\.\d{4}\.\d{4}|\d{11}|\d{9})\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const pre28 = whole.slice(Math.max(0, offset - 28), offset)
      if (VER_PREFIX_RE.test(pre28) || ID_OR_TS_PRE_RE.test(pre28)) return m
      const cue = windowCue(whole, offset, m.length)
      const isDashed = m.length === 11 && m.charAt(3) === '-' && m.charAt(6) === '-'
      const isSpaced = m.length === 11 && m.charAt(3) === ' ' && m.charAt(6) === ' '
      if (HW_SSN_RE.test(cue) || tableCells.get(m) === 'ssn') {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'SSN_TIN')
      }
      if (m.length === 9 && HW_BANK_RE.test(cue)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'ROUTING')
      }
      if (!hasCodeFence && piiSignals >= 1 && (isDashed || (isSpaced && /\b(?:include|provide|enter|your)\b/i.test(cue)))) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'SSN_TIN')
      }
      if (!hasCodeFence && m.length === 11 && !m.includes('.') && !isSpaced && piiSignals >= 2) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'SSN_TIN')
      }
      return m
    })

    working = working.replace(/(?:(?<![A-Za-z0-9_])\(\d{3,5}\)[\s.-]*\d{3,5}[\s.-]*\d{4,5}|\b\d{3,5}[.-]\d{3,7}(?:[.-]\d{3,5})?|\b07\d{3}\s+\d{6}|\b0[1-9](?:\s+\d{2}){4})(?:\s*(?:x|ext\.?)\s*\d{1,5})?\b/gi, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m)) return m
      const dig = m.replace(/\D/g, '')
      if (dig.length < 9 || dig.length > 15) return m
      const prevCh = offset > 0 ? whole.charAt(offset - 1) : ''
      if (prevCh === '.' || prevCh === '/' || prevCh === 'v' || prevCh === '#') return m
      const pre18 = whole.slice(Math.max(0, offset - 18), offset)
      if (VER_PREFIX_RE.test(pre18) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const cue = windowCue(whole, offset, m.length)
      if (HW_PHONE_RE.test(cue) || tableCells.get(m) === 'phone' || (!hasCodeFence && piiSignals >= 1)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'PHONE')
      }
      return m
    })

    working = working.replace(/\b(?:[2-6]\d{3}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}|3[47]\d{2}[\s-]\d{6}[\s-]\d{5}|\d{16})\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const dig = m.replace(/\D/g, '')
      if (TEST_CARD_PANS.has(dig)) return m
      const nlPos = whole.lastIndexOf('\n', offset)
      const lineStart = nlPos === -1 ? 0 : nlPos + 1
      const preLine = whole.slice(Math.max(lineStart, offset - 44), offset)
      if (VER_PREFIX_RE.test(preLine) || ID_OR_TS_PRE_RE.test(preLine)) return m
      const isUnquotedJsonNum = /"\s*:\s*$/.test(preLine)
      const cue = windowCue(whole, offset, m.length)
      const hasCardCue = HW_CARD_RE.test(cue) || tableCells.get(m) === 'card' || /\b(?:pay|payment|charge|billing|ending|exp)\b/i.test(cue)
      if (isUnquotedJsonNum && !hasCardCue) return m
      if (hasCardCue || (!hasCodeFence && piiSignals >= 1)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'CARD')
      }
      return m
    })

    working = working.replace(/\b[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?\b/g, (m, offset, whole) => {
      if (HANDLE_OR_MASK_RE.test(m) || isDiffMetaLine(whole, offset) || hasWindowGuard(whole, offset, m.length)) return m
      const cue = windowCue(whole, offset, m.length)
      if (/\b(?:swift|bic)\b/i.test(cue)) {
        extraHits += 1
        piiSignals += 1
        return emit(m, 'SWIFT')
      }
      return m
    })

    return { text: working, extraHits }
  }

  wb.enterpriseDlp.scanAndProtectPii = function scanAndProtectPiiWithTlr(input, opts) {
    const basePii = origProtectPii.call(this, input, opts)
    if (!input || typeof input !== 'string' || !basePii || typeof basePii.text !== 'string') {
      return basePii
    }
    if (opts && opts._tlrDone) return basePii
    const initSig = Number(basePii.totalCount || 0) + (opts && opts.hasUpstreamSecret ? 1 : 0)
    const tlrOut = runTlrPassOnText(basePii.text, initSig, opts)
    if (tlrOut.extraHits > 0) {
      basePii.text = tlrOut.text
      basePii.totalCount = Number(basePii.totalCount || 0) + tlrOut.extraHits
      basePii.categories = Object.assign({}, basePii.categories)
      basePii.categories['Structured PII'] = (basePii.categories['Structured PII'] || 0) + tlrOut.extraHits
    }
    return basePii
  }

  wb.enterpriseDlp.scanFullEnterpriseText = function scanWithTlrUpgrade(rawText, opts) {
    const innerOpts = Object.assign({}, opts || {}, { _tlrDone: true })
    const baseRes = origScan.call(this, rawText, innerOpts)
    if (!rawText || typeof rawText !== 'string' || !baseRes || typeof baseRes.text !== 'string') {
      return baseRes
    }
    if (opts && opts._tlrDone) return baseRes
    const initSig = Number(baseRes.totalFindings || baseRes.piiCount || 0)
    const tlrOut = runTlrPassOnText(baseRes.text, initSig, opts)
    if (tlrOut.extraHits > 0) {
      baseRes.text = tlrOut.text
      if (typeof baseRes.totalFindings === 'number') baseRes.totalFindings += tlrOut.extraHits
      if (typeof baseRes.piiCount === 'number') baseRes.piiCount += tlrOut.extraHits
      if (typeof baseRes.count === 'number') baseRes.count += tlrOut.extraHits
      if (baseRes.categories && typeof baseRes.categories === 'object') {
        baseRes.categories['Structured PII'] = (baseRes.categories['Structured PII'] || 0) + tlrOut.extraHits
      }
    }
    return baseRes
  }

  wb.enterpriseDlp.__wbTlrV160Installed = true
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v160-tlr-upgrade-end */

/* wb-v180-thymus-codename-start */
void function installWaterbrrThymusCodenameDlpV18(root) {
  const wb = root && root.Waterbrr
  if (!wb || !wb.enterpriseDlp) return

  const ent = wb.enterpriseDlp
  const origProtectPii = ent.__wbOrigProtectBeforeThymus || ent.scanAndProtectPii.bind(ent)
  const origFullScan = ent.__wbOrigFullScanBeforeThymus || ent.scanFullEnterpriseText.bind(ent)
  const origLookup = ent.__wbOrigLookupBeforeThymus || ent.lookupPiiHandle.bind(ent)
  const origReset = ent.__wbOrigResetBeforeThymus || ent.resetFallbackPii.bind(ent)
  const origSyncManaged = ent.__wbOrigSyncBeforeThymus || ent.syncManagedPolicy.bind(ent)
  const origGetPolicy = ent.__wbOrigGetPolBeforeThymus || ent.getPolicyState.bind(ent)

  ent.__wbOrigProtectBeforeThymus = origProtectPii
  ent.__wbOrigFullScanBeforeThymus = origFullScan
  ent.__wbOrigLookupBeforeThymus = origLookup
  ent.__wbOrigResetBeforeThymus = origReset
  ent.__wbOrigSyncBeforeThymus = origSyncManaged
  ent.__wbOrigGetPolBeforeThymus = origGetPolicy

  const CODE_SKIP = new Set([
    'Array', 'Object', 'String', 'Number', 'Boolean', 'Promise', 'Function', 'Symbol', 'BigInt',
    'Error', 'TypeError', 'ValueError', 'KeyError', 'IndexError', 'RuntimeError', 'AttributeError',
    'Django', 'Python', 'React', 'JavaScript', 'TypeScript', 'GitHub', 'Windows', 'Linux', 'Docker',
    'Apache', 'OpenSSL', 'PostgreSQL', 'SQLite', 'MySQL', 'Redis', 'Traceback', 'QuerySet', 'Model'
  ])

  let userCodenames = []
  let orgCodenames = []
  let thymusSalt = ''
  let thymusSet = new Set()

  const fbFwd = new Map()
  const fbRev = new Map()
  const fbSeq = new Map()

  function getScope() {
    if (root.location && root.location.hostname) {
      return String(root.location.hostname) + '::' + String(root.location.pathname || '/')
    }
    return 'global'
  }

  function escapeRegex(s) {
    return String(s || '').replace(/[.*+?^\x24\x7b\x7d\x28\x29|\x5b\x5d\\]/g, (ch) => '\\' + ch)
  }

  function normList(arr) {
    if (!Array.isArray(arr)) return []
    const uniq = new Map()
    for (const raw of arr) {
      if (typeof raw !== 'string') continue
      const clean = raw.replace(/\s+/g, ' ').trim()
      if (clean.length < 3 || clean.length > 80) continue
      const low = clean.toLowerCase()
      if (!uniq.has(low)) uniq.set(low, clean)
    }
    return Array.from(uniq.values()).sort((a, b) => b.length - a.length)
  }

  function computeSyndrome(term, saltStr) {
    const norm = String(saltStr || 'wb-thymus-v18') + '::' + String(term || '').toLowerCase().replace(/\s+/g, ' ').trim()
    let h1 = 0xcbf29ce484222325n
    let h2 = 0x84222325cbf29ce4n
    const p1 = 0x100000001b3n
    const p2 = 0x100000001b5n
    const mask = 0xffffffffffffffffn
    let i = 0
    while (i < norm.length) {
      const b = BigInt(norm.charCodeAt(i))
      h1 = ((h1 ^ b) * p1) & mask
      const rot = ((h2 << 7n) | (h2 >> 57n)) & mask
      h2 = ((rot ^ (b + 0x9dn)) * p2) & mask
      i += 1
    }
    return ((h1 ^ ((h2 << 13n) | (h2 >> 51n))) & mask).toString(16).padStart(16, '0')
  }

  function compileThymusPolicy(wordsList, saltStr) {
    const cleanSalt = String(saltStr || 'wb-thymus-v18')
    const syndromes = normList(wordsList).map((w) => computeSyndrome(w, cleanSalt))
    return { salt: cleanSalt, syndromes }
  }

  function setThymusPolicy(polObj) {
    if (!polObj || typeof polObj !== 'object' || !Array.isArray(polObj.syndromes)) {
      thymusSalt = ''
      thymusSet = new Set()
      return
    }
    thymusSalt = String(polObj.salt || 'wb-thymus-v18')
    thymusSet = new Set(polObj.syndromes.map((s) => String(s || '').toLowerCase()).filter(Boolean))
  }

  function setCustomCodenames(listOrStr) {
    if (typeof listOrStr === 'string') {
      userCodenames = normList(listOrStr.split(/[\r\n,]+/))
    } else {
      userCodenames = normList(listOrStr)
    }
    return userCodenames.slice()
  }

  function allocCustomHandle(rawVal, commitFlag) {
    const v = wb.vault
    if (v && typeof v.findExistingHandle === 'function') {
      const known = v.findExistingHandle(rawVal, 'c') || v.findExistingHandle(rawVal)
      if (known) return known
      if (commitFlag && typeof v.getOrCreateHandle === 'function') return v.getOrCreateHandle('c', rawVal)
      if (!commitFlag && typeof v.nextIndex === 'function') return '_c' + v.nextIndex('c')
    }
    const sc = getScope()
    const rev = fbRev.get(sc)
    if (rev && rev.has(rawVal)) return rev.get(rawVal)
    const nxt = (fbSeq.get(sc) || 0) + 1
    const cand = '_c' + nxt
    if (commitFlag) {
      fbSeq.set(sc, nxt)
      if (!fbRev.has(sc)) fbRev.set(sc, new Map())
      if (!fbFwd.has(sc)) fbFwd.set(sc, new Map())
      fbRev.get(sc).set(rawVal, cand)
      fbFwd.get(sc).set(cand, rawVal)
    }
    return cand
  }

  function scanThymusSlidingLine(lineStr, emitFn) {
    if (/^(?:diff --git |--- a\/|\+\+\+ b\/|@@ )/.test(lineStr)) {
      return { line: lineStr, hits: 0 }
    }
    const capRe = /\b[A-Z][A-Za-z0-9-]{2,31}\b/g
    const toks = []
    let m = capRe.exec(lineStr)
    while (m !== null) {
      toks.push({ word: m[0], start: m.index, end: m.index + m[0].length })
      m = capRe.exec(lineStr)
    }
    if (toks.length === 0) return { line: lineStr, hits: 0 }
    const edits = []
    let i = 0
    while (i < toks.length) {
      let matchedSpan = 0
      let win = Math.min(3, toks.length - i)
      while (win >= 1) {
        let contiguous = true
        let k = i
        while (k < i + win - 1) {
          const gap = lineStr.slice(toks[k].end, toks[k + 1].start)
          if (!/^[ \t]+$/.test(gap)) {
            contiguous = false
            break
          }
          k += 1
        }
        if (contiguous) {
          const cand = lineStr.slice(toks[i].start, toks[i + win - 1].end)
          if (cand.length >= 5 && !(win === 1 && CODE_SKIP.has(cand))) {
            if (thymusSet.has(computeSyndrome(cand, thymusSalt))) {
              edits.push({ start: toks[i].start, end: toks[i + win - 1].end, raw: cand })
              matchedSpan = win
              break
            }
          }
        }
        win -= 1
      }
      i += matchedSpan > 0 ? matchedSpan : 1
    }
    if (edits.length === 0) return { line: lineStr, hits: 0 }
    let rebuilt = ''
    let cursor = 0
    for (const ed of edits) {
      rebuilt += lineStr.slice(cursor, ed.start) + emitFn(ed.raw)
      cursor = ed.end
    }
    rebuilt += lineStr.slice(cursor)
    return { line: rebuilt, hits: edits.length }
  }

  function runCodenamePass(text, opts) {
    let working = String(text || '')
    if (!working || (opts && opts._thymusDone)) return { text: working, hits: 0 }
    const commitFlag = Boolean(opts && opts.commit)
    const redactFlag = Boolean(opts && opts.redactLabels)
    const inlineWords = (opts && Array.isArray(opts.customCodenames)) ? normList(opts.customCodenames) : []
    const activeWords = normList(inlineWords.concat(orgCodenames).concat(userCodenames))
    if (activeWords.length === 0 && thymusSet.size === 0) return { text: working, hits: 0 }

    const previewMap = new Map()
    let previewSeq = 0
    const emitC = (rawMatch) => {
      if (redactFlag) return '[REDACTED_CODENAME]'
      if (commitFlag) return allocCustomHandle(rawMatch, true)
      const v = wb.vault
      if (v && typeof v.findExistingHandle === 'function') {
        const hit = v.findExistingHandle(rawMatch, 'c') || v.findExistingHandle(rawMatch)
        if (hit) return hit
      }
      const sc = getScope()
      const rev = fbRev.get(sc)
      if (rev && rev.has(rawMatch)) return rev.get(rawMatch)
      if (previewMap.has(rawMatch)) return previewMap.get(rawMatch)
      const baseN = (v && typeof v.nextIndex === 'function') ? (v.nextIndex('c') - 1) : (fbSeq.get(sc) || 0)
      previewSeq += 1
      let h = '_c' + (baseN + previewSeq)
      while (working.includes(h)) {
        previewSeq += 1
        h = '_c' + (baseN + previewSeq)
      }
      previewMap.set(rawMatch, h)
      return h
    }

    let hits = 0
    for (const term of activeWords) {
      const re = new RegExp('(?<![A-Za-z0-9_])' + escapeRegex(term) + '(?![A-Za-z0-9_])', 'gi')
      working = working.replace(re, (m, offset, whole) => {
        if (/^_[tuapihekc]\d+$/i.test(m)) return m
        if (whole.slice(Math.max(0, offset - 14), offset).endsWith('[REDACTED_')) return m
        hits += 1
        return emitC(m)
      })
    }

    if (thymusSet.size > 0) {
      const lines = working.split('\n')
      let li = 0
      while (li < lines.length) {
        const lRes = scanThymusSlidingLine(lines[li], emitC)
        if (lRes.hits > 0) {
          lines[li] = lRes.line
          hits += lRes.hits
        }
        li += 1
      }
      working = lines.join('\n')
    }
    return { text: working, hits }
  }

  ent.scanAndProtectPii = function scanAndProtectPiiWithThymus(input, opts) {
    const cOut = runCodenamePass(input, opts)
    const nextOpts = Object.assign({}, opts || {}, { _thymusDone: true })
    const baseOut = origProtectPii(cOut.text, nextOpts)
    if (cOut.hits > 0 && baseOut && typeof baseOut === 'object') {
      baseOut.totalCount = Number(baseOut.totalCount || 0) + cOut.hits
      baseOut.categories = Object.assign({}, baseOut.categories)
      baseOut.categories['Custom Codename'] = (baseOut.categories['Custom Codename'] || 0) + cOut.hits
    }
    return baseOut
  }

  ent.scanFullEnterpriseText = function scanFullEnterpriseTextWithThymus(rawText, opts) {
    const cOut = runCodenamePass(rawText, opts)
    const nextOpts = Object.assign({}, opts || {}, { _thymusDone: true })
    const baseRes = origFullScan(cOut.text, nextOpts)
    if (cOut.hits > 0 && baseRes && typeof baseRes === 'object') {
      baseRes.piiCount = Number(baseRes.piiCount || 0) + cOut.hits
      baseRes.totalFindings = Number(baseRes.totalFindings || 0) + cOut.hits
      baseRes.categories = Object.assign({}, baseRes.categories)
      baseRes.categories['Custom Codename'] = (baseRes.categories['Custom Codename'] || 0) + cOut.hits
      const parts = []
      for (const k of Object.keys(baseRes.categories)) {
        parts.push(baseRes.categories[k] + ' ' + k)
      }
      baseRes.summary = parts.join(', ')
    }
    return baseRes
  }

  ent.scanCodenamesOnly = function scanCodenamesOnly(input, opts) {
    return runCodenamePass(input, opts)
  }

  ent.lookupPiiHandle = function lookupPiiOrCodename(handle) {
    const hit = origLookup(handle)
    if (typeof hit === 'string') return hit
    const m = fbFwd.get(getScope())
    return m && m.has(handle) ? m.get(handle) : undefined
  }

  ent.resetFallbackPii = function resetAllFallback() {
    fbFwd.clear()
    fbRev.clear()
    fbSeq.clear()
    return origReset()
  }

  ent.syncManagedPolicy = function syncManagedThymus(cb) {
    origSyncManaged(() => {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.managed) {
        try {
          chrome.storage.managed.get(['enterpriseCustomCodenames', 'thymusParityPolicy'], (mRes) => {
            if (mRes) {
              if (Array.isArray(mRes.enterpriseCustomCodenames)) orgCodenames = normList(mRes.enterpriseCustomCodenames)
              if (mRes.thymusParityPolicy) setThymusPolicy(mRes.thymusParityPolicy)
            }
            if (cb) cb(ent.getPolicyState())
          })
          return
        } catch (e) {}
      }
      if (cb) cb(ent.getPolicyState())
    })
  }

  ent.getPolicyState = function getThymusPolicyState() {
    return Object.assign({}, origGetPolicy(), {
      orgCodenameCount: orgCodenames.length,
      thymusSyndromeCount: thymusSet.size
    })
  }

  ent.setCustomCodenames = setCustomCodenames
  ent.getCustomCodenames = () => userCodenames.slice()
  ent.compileThymusPolicy = compileThymusPolicy
  ent.setThymusPolicy = setThymusPolicy
  ent.allocCustomHandle = allocCustomHandle

  const stBoot = root.wbSafeStorageLocal
  if (stBoot && typeof stBoot.get === 'function') {
    stBoot.get(['customCodenames'], (r) => {
      if (r && r.customCodenames) setCustomCodenames(r.customCodenames)
    })
  }
  if (!ent.__wbThymusStorageBound && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    ent.__wbThymusStorageBound = true
    try {
      chrome.storage.onChanged.addListener((ch) => {
        if (ch && ch.customCodenames) {
          setCustomCodenames(ch.customCodenames.newValue || [])
        }
      })
    } catch (e) {}
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
/* wb-v180-thymus-codename-end */
/* wb-longest-codename-sort-guard */
void function wbEnsureUrlSecretsLongestAndUnicodeCodenames() {
  const ed = globalThis.Waterbrr && globalThis.Waterbrr.enterpriseDlp
  if (!ed || ed.__wbUrlSecretAndUnicodeReady || typeof ed.setCustomCodenames !== 'function') return
  const origSet = ed.setCustomCodenames.bind(ed)
  const origProtect = ed.scanAndProtectPii.bind(ed)
  const origFull = ed.scanFullEnterpriseText.bind(ed)
  const splitDelimRe = new RegExp('[\\r\\n,' + String.fromCharCode(59) + ']+')
  const URL_SPAN_RE = /https?:\/\/[^\s"'<>)\]]+/gi
  const EMBEDDED_URL_CRED_RE = /(?:sk-(?:proj-|ant-|live-|test-)[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{22,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{32,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g
  const BASIC_USERINFO_URL_RE = /^(https?:\/\/[^/\s:@]+:)([^/\s@]{8,})(@)/i
  let nonLatinTerms = []

  function escapeRx(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  function normalizeCodenameInput(raw) {
    const arr = Array.isArray(raw)
      ? raw
      : (typeof raw === 'string' ? raw.split(splitDelimRe) : [])
    return Array.from(new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))).sort((a, b) => b.length - a.length)
  }

  ed.setCustomCodenames = function wbSortedSetCustomCodenames(raw) {
    const clean = normalizeCodenameInput(raw)
    nonLatinTerms = clean.filter((t) => /[^\u0000-\u007F]/.test(t))
    return origSet(clean)
  }

  function scrubUrlEmbeddedSecrets(srcText, vault, commit, redactLabels) {
    if (!srcText || srcText.indexOf('http') === -1) return { text: srcText, count: 0 }
    let hits = 0
    const nextText = String(srcText).replace(URL_SPAN_RE, (fullUrl) => {
      if (/^https:\/\/(?:hooks\.slack\.com\/services\/|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/)/i.test(fullUrl)) {
        return fullUrl
      }
      let modifiedUrl = fullUrl.replace(BASIC_USERINFO_URL_RE, (_m, pre, pwd, post) => {
        if (/^_[kt]\d+$/.test(pwd)) return _m
        hits += 1
        if (redactLabels) return pre + '[REDACTED_SECRET]' + post
        if (commit && vault && typeof vault.getOrCreateHandle === 'function') {
          return pre + vault.getOrCreateHandle('k', pwd) + post
        }
        return pre + '_k1' + post
      })
      modifiedUrl = modifiedUrl.replace(EMBEDDED_URL_CRED_RE, (cred) => {
        hits += 1
        if (redactLabels) return '[REDACTED_SECRET]'
        if (commit && vault && typeof vault.getOrCreateHandle === 'function') {
          return vault.getOrCreateHandle('k', cred)
        }
        return '_k1'
      })
      return modifiedUrl
    })
    return { text: nextText, count: hits }
  }

  function applyNonLatinCodenames(srcText, vault, commit, redactLabels) {
    if (!srcText || nonLatinTerms.length === 0) return { text: srcText, count: 0 }
    let out = String(srcText)
    let hits = 0
    let idx = 0
    while (idx < nonLatinTerms.length) {
      const term = nonLatinTerms[idx]
      const rx = new RegExp(escapeRx(term), 'gi')
      out = out.replace(rx, (matched) => {
        hits += 1
        if (redactLabels) return '[REDACTED_CODENAME]'
        if (commit && vault && typeof vault.getOrCreateHandle === 'function') {
          return vault.getOrCreateHandle('c', matched)
        }
        return '_c1'
      })
      idx += 1
    }
    return { text: out, count: hits }
  }

  function resolveProtectArgs(arg2, arg3) {
    const fallbackVault = globalThis.Waterbrr && globalThis.Waterbrr.vault
    if (arg2 && typeof arg2.getOrCreateHandle === 'function') {
      const optsObj = (arg3 && typeof arg3 === 'object') ? arg3 : {}
      return {
        vault: arg2,
        opts: Object.assign({}, optsObj, { vault: arg2 })
      }
    }
    const optsObj = (arg2 && typeof arg2 === 'object') ? arg2 : {}
    const v = optsObj.vault || fallbackVault || null
    return {
      vault: v,
      opts: v ? Object.assign({}, optsObj, { vault: v }) : optsObj
    }
  }

  ed.scanAndProtectPii = function wbEnhancedScanAndProtectPii(text, arg2, arg3) {
    const resolved = resolveProtectArgs(arg2, arg3)
    const commit = !resolved.opts || resolved.opts.commit !== false
    const urlPass = scrubUrlEmbeddedSecrets(text, resolved.vault, commit, false)
    const base = origProtect.length >= 3
      ? origProtect(urlPass.text, resolved.vault, resolved.opts)
      : origProtect(urlPass.text, resolved.opts)
    const cjkPass = applyNonLatinCodenames(base.text, resolved.vault, commit, false)
    const addedCount = urlPass.count + cjkPass.count
    if (addedCount === 0) return base
    const nextCats = Array.isArray(base.categories) ? base.categories.slice() : []
    if (urlPass.count > 0 && !nextCats.includes('SECRET')) nextCats.push('SECRET')
    if (cjkPass.count > 0 && !nextCats.includes('CODENAME')) nextCats.push('CODENAME')
    return Object.assign({}, base, {
      text: cjkPass.text,
      count: (base.count || 0) + addedCount,
      categories: nextCats
    })
  }

  ed.scanFullEnterpriseText = function wbEnhancedScanFullEnterpriseText(text, opts) {
    const redactLabels = Boolean(opts && opts.redactLabels)
    const commit = Boolean(opts && opts.commit)
    const vault = (opts && opts.vault) || (globalThis.Waterbrr && globalThis.Waterbrr.vault) || null
    const urlPass = scrubUrlEmbeddedSecrets(text, vault, commit, redactLabels)
    const base = origFull(urlPass.text, opts)
    const cjkPass = applyNonLatinCodenames(base.text, vault, commit, redactLabels)
    const addedCount = urlPass.count + cjkPass.count
    if (addedCount === 0) return base
    const nextCats = Array.isArray(base.categories) ? base.categories.slice() : []
    if (urlPass.count > 0 && !nextCats.includes('SECRET')) nextCats.push('SECRET')
    if (cjkPass.count > 0 && !nextCats.includes('CODENAME')) nextCats.push('CODENAME')
    return Object.assign({}, base, {
      text: cjkPass.text,
      count: (base.count || 0) + addedCount,
      categories: nextCats
    })
  }

  if (typeof ed.getCustomCodenames === 'function') {
    ed.setCustomCodenames(ed.getCustomCodenames())
  }
  ed.__wbUrlSecretAndUnicodeReady = true
}()

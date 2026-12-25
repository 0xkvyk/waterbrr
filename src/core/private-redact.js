void function initWaterbrrPrivate(root) {
  if (!root) return

  const PEM_BLOCK_RE = /-----BEGIN [A-Z0-9 _-]+-----[\s\S]*?-----END [A-Z0-9 _-]+-----/g
  const JSON_KV_SECRET_RE = /("(?:password|passwd|pwd|secret|client_secret|api[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|private[_-]?key)"\s*:\s*")((?!\[REDACTED_)[^"\\]*(?:\\.[^"\\]*)*)(")/gi
  const ENV_KV_SECRET_RE = /(\b(?:password|passwd|pwd|secret|client_secret|api[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|private[_-]?key)\s*[=:]\s*["']?)((?!\[REDACTED_)[^\s"'`\r\n,]{4,})(["']?)/gi
  const BEARER_RE = /(\bBearer[ \t]+)(?!\[REDACTED_)([A-Za-z0-9._~+/=-]{6,})/gi
  const TOKEN_PATTERNS = [
    /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    /\b(?:sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{16,}|(?:AKIA|ASIA)[0-9A-Z]{16})\b/g,
    /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|rediss|amqp|amqps):\/\/[^\s"'`<>\x5d)]+:[^\s"'`<>\x5d)@]+@[^\s"'`<>\x5d)]+/gi
  ]

  function redact(input) {
    if (typeof input !== 'string') return { text: '', count: 0 }
    if (input.length > 100000) return null
    let count = 0
    let text = input

    text = text.replace(PEM_BLOCK_RE, () => {
      count += 1
      return '[REDACTED_PRIVATE_KEY]'
    })
    text = text.replace(JSON_KV_SECRET_RE, (m, pre, val, post) => {
      if (!val || val.startsWith('[REDACTED_')) return m
      count += 1
      return pre + '[REDACTED_SECRET]' + post
    })
    text = text.replace(BEARER_RE, (m, lead) => {
      count += 1
      return lead + '[REDACTED_TOKEN]'
    })
    for (const pat of TOKEN_PATTERNS) {
      text = text.replace(pat, (m) => {
        if (m.includes('[REDACTED_')) return m
        count += 1
        return '[REDACTED_CREDENTIAL]'
      })
    }
    const PRIV_SKIP_SET = new Set(['none','null','true','false','undefined','expired','invalid','valid','missing','wrong','empty','unset','required','default','example','placeholder','password','secret'])
    text = text.replace(ENV_KV_SECRET_RE, (m, pre, val, post) => {
      const cleanV = String(val || '').replace(/[.?!]+$/, '')
      if (!cleanV || cleanV.startsWith('[REDACTED_') || PRIV_SKIP_SET.has(cleanV.toLowerCase())) return m
      if (/^(?:process\.env|os\.environ|os\.getenv|config\.|settings\.|self\.|this\.)/i.test(cleanV)) return m
      count += 1
      return pre + '[REDACTED_SECRET]' + post
    })

    return { text, count }
  }

  root.WaterbrrPrivate = { redact }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function enhancePrivateRedactV1(root) {
  if (!root || !root.WaterbrrPrivate || root.WaterbrrPrivate.wbEnhancedDlp) return
  root.WaterbrrPrivate.wbEnhancedDlp = true
  const baseRedact = root.WaterbrrPrivate.redact.bind(root.WaterbrrPrivate)
  root.WaterbrrPrivate.redact = function enhancedRedact(rawText) {
    if (typeof rawText === 'string' && rawText.length > 100000) return null
    const firstPass = baseRedact(rawText)
    if (firstPass === null) return null
    const dlp = root.Waterbrr && root.Waterbrr.dlp
    if (!dlp || typeof dlp.redactExtraSecrets !== 'function') {
      return firstPass
    }
    const extraPass = dlp.redactExtraSecrets(firstPass.text)
    return {
      text: extraPass.text,
      count: (firstPass.count || 0) + (extraPass.count || 0)
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function attachEnterprisePiiToPrivatePaste(root) {
  if (!root || !root.WaterbrrPrivate || root.WaterbrrPrivate.wbEnterprisePiiHook) return
  root.WaterbrrPrivate.wbEnterprisePiiHook = true
  const prevRedact = root.WaterbrrPrivate.redact.bind(root.WaterbrrPrivate)
  root.WaterbrrPrivate.redact = function enterprisePrivateRedact(raw) {
    if (typeof raw === 'string' && raw.length > 100000) return null
    const r1 = prevRedact(raw)
    if (r1 === null) return null
    const ent = root.Waterbrr && root.Waterbrr.enterpriseDlp
    if (!ent || typeof ent.scanAndProtectPii !== 'function') return r1
    const r2 = ent.scanAndProtectPii(r1.text, { commit: false, redactLabels: true })
    return {
      text: r2.text,
      count: (r1.count || 0) + (r2.totalCount || 0)
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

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
    text = text.replace(ENV_KV_SECRET_RE, (m, pre, val, post) => {
      if (!val || val.startsWith('[REDACTED_')) return m
      count += 1
      return pre + '[REDACTED_SECRET]' + post
    })

    return { text, count }
  }

  root.WaterbrrPrivate = { redact }
}(typeof globalThis !== 'undefined' ? globalThis : window)

void function (root) {
  const wb = root.Waterbrr
  const estimate = wb.tokenizer.estimateTokens
  const secrets = /^(?:t|e|k)$/
  const handle = /\b_[tuapihek]\d+\b/
  const normalize = s => s.replace(/\r\n/g, '\n')
  let aliases = new Map()
  function clearAliases() { aliases.clear() }
  function splice(raw) {
    clearAliases()
    if (handle.test(raw)) return null
    const indexes = new Map()
    const values = new Map()
    const previous = wb.vault
    wb.vault = {
      nextIndex(prefix) {
        const n = (indexes.get(prefix) || 0) + 1
        indexes.set(prefix, n)
        return n
      },
      findExistingHandle(value, prefix) { return secrets.test(prefix) ? null : values.get(prefix + '\0' + value) || null },
      saveMapping(id, value) {
        const prefix = id[1]
        if (secrets.test(prefix)) return
        values.set(prefix + '\0' + value, id)
        aliases.set(id, value)
      }
    }
    try {
      const redacted = root.WaterbrrPrivate.redact(raw)
      if (!redacted) return null
      const result = wb.splicer.splicePrompt(redacted.text)
      return { text: result.text, mandatory: redacted.count > 0 || result.mustSend === true }
    } finally { wb.vault = previous }
  }
  function restore(text) {
    return text.replace(/\b_[uapih]\d+\b/g, id => aliases.get(id) ?? id)
  }
  function prune(raw, query) {
    const exact = wb.pruner.compactJsonExact(raw)
    if (exact !== null) return exact
    if (wb.router.partitionPrompt(raw).some(b => b.type !== 'prose')) return null
    const result = wb.pruner.pruneText(raw, { mode: 'safe', queryHint: query })
    // Reject a preview if a whole source sentence with a constraint or number vanished.
    const flat = normalize(result.text).replace(/\s+/g, ' ')
    const clauses = raw.split(/(?<=[.!?])\s+|\n/)
    const counts = new Map()
    for (const clause of clauses) {
      const key = clause.trim().replace(/\s+/g, ' ')
      if (key) counts.set(key, (counts.get(key) || 0) + 1)
    }
    for (const [clause, count] of counts) {
      if ((count > 1 || /\d|\b(?:must|shall|never|not|cannot|should|required|prohibited|only|no)\b/i.test(clause)) && !flat.includes(clause)) {
        return wb.pruner.foldExactProseRepeats(raw)
      }
    }
    return result.text
  }
  function capsule(raw) {
    const turns = []
    let inFence = false
    for (const line of normalize(raw).split('\n')) {
      const role = !inFence && /^(USER|ASSISTANT):[ \t]?(.*)$/i.exec(line)
      if (role) turns.push({ role: role[1].toLowerCase(), text: role[2] })
      else if (turns.length) turns.at(-1).text += '\n' + line
      else if (line.trim()) return null
      if (/^\s*\x60{3}/.test(line)) inFence = !inFence
    }
    if (inFence || turns.length < 2 || turns.length > 100) return null
    const result = wb.chrysalis.consolidateTurns(turns, { minTurns: 2, minSavedTokens: 1, preserveStructured: true })
    if (!result.changed) return null
    // Do not offer a capsule if a complete fenced code block is missing or changed.
    const blocks = normalize(raw).match(/\x60{3}[^\n]*\n[\s\S]*?\n\x60{3}/g) || []
    return blocks.every(b => result.capsule.includes(b)) ? result.capsule : null
  }
  function textPlan(engine, raw, extra = '') {
    clearAliases()
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 100000 || extra.length > 100000) return null
    let text = null
    let mandatory = false
    if (engine === 'chroma') text = wb.chromamorph.transcodeExact(raw)?.text ?? null
    if (engine === 'pruner') text = prune(raw, extra)
    if (engine === 'splice') ({ text, mandatory } = splice(raw) || {})
    if (engine === 'delta') text = wb.differ.diffAgainst(normalize(extra), normalize(raw))?.text ?? null
    if (engine === 'chrysalis') text = capsule(raw)
    if (engine === 'xylem' && /<[a-z][\s\S]*>/i.test(raw)) text = wb.xylem.extractSemanticText(raw, '')
    if (!text || text === raw) return null
    const before = estimate(raw)
    const after = estimate(text)
    if (!mandatory && engine !== 'xylem' && (after > before || (after === before && text.length >= raw.length))) return null
    return { text, before, after, aliases: aliases.size, mandatory }
  }
  async function imagePlan(file) {
    if (!file || file.type !== 'image/png' || file.size > 12 * 1024 * 1024 || file.size < 45) return null
    const bytes = new Uint8Array(await file.arrayBuffer())
    const view = new DataView(bytes.buffer)
    if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a || view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return null
    const width = view.getUint32(16), height = view.getUint32(20)
    if (width < 32 || height < 32 || width > 1536 || height > 1536) return null
    let ended = false
    let at = 8
    while (at + 12 <= bytes.length) {
      const size = view.getUint32(at), type = view.getUint32(at + 4)
      if (size > bytes.length - at - 12 || type === 0x6163544c) return null
      at += 12 + size
      if (type === 0x49454e44) {
        ended = size === 0 && at === bytes.length
        break
      }
    }
    if (!ended) return null
    const result = await wb.imagepack.optimizeImageFile(file, { noResize: true })
    return result.changed ? result.file : null
  }
  wb.workbench = { textPlan, imagePlan, restore, clearAliases }
}(globalThis)

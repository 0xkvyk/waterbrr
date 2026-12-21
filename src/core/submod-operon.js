// SubMod-Operon: Inhibitory-locked submodular selection, Oxytricha IES excision, and polycistronic operon factoring
globalThis.Waterbrr = globalThis.Waterbrr || {}

void function initSubModOperon(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const SEMI = String.fromCharCode(59)
  const SEMI_JOIN = SEMI + ' '
  const FENCE = String.fromCharCode(96, 96, 96)
  const SHIELD_TAG = 'wb_shield'
  const SHIELD_OPEN = FENCE + SHIELD_TAG
  const FENCE_SPLIT_RE = new RegExp('(' + FENCE + '[\\s\\S]*?' + FENCE + ')', 'g')
  const SHIELD_STRIP_RE = new RegExp(SHIELD_OPEN + '\\r?\\n([\\s\\S]*?)\\r?\\n' + FENCE, 'g')
  const DOT_SENTINEL = '\uE000'
  const DOT_PROTECT_RE = /(\S)\.(\S)/g
  const ABBR_PROTECT_RE = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|approx|dept|est|fig|inc|ltd|corp|req|sec|min|max|avg|vol|no)\./gi
  const DOT_RESTORE_RE = /\uE000/g

  const CITE_INLINE_RE = /\[(?:\d{1,4}|[a-z]|citation\s+needed|needs\s+update|edit)\]/gi
  const BIBLIO_HEAD_RE = /^(?:#{1,6}\s*)?(?:references|external\s+links|see\s+also|further\s+reading|bibliography|citations|notes\s+and\s+references|categories)(?:\s*\[edit\])?\s*:?$/i
  const WEB_CHROME_RE = /^(?:from\s+wikipedia,\s+the\s+free\s+encyclopedia|privacy\s*policy\s*about\s*wikipedia|wikimedia\s+foundation$|powered\s+by\s+mediawiki$|retrieved\s+from\s+"https?:\/\/)/i
  const CITATION_RETRIEVED_RE = /\b(?:retrieved|archived\s+from\s+the\s+original\s+on)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\s+[a-z]+)\s+\d{4}\b/i

  const TASK_INTENT_GUARD_RE = /\b(?:translate|translation|proofread|proofreading|rewrite|rephrase|paraphrase|fix\s+(?:the\s+)?(?:grammar|spelling|typos|punctuation)|check\s+(?:the\s+)?grammar|polish\s+(?:the\s+)?(?:tone|writing)|copyedit|reformat\s+all|sort\s+(?:all|these)|transcribe|verbatim)\b/i
  const QUERY_LEAD_RE = /^(?:what|when|where|which|who|whom|whose|why|how|under\s+what|in\s+what|summarize|explain|describe|list|extract|identify|compare|calculate|determine|review|audit|tell\s+me|give\s+me|can\s+a|does\s+|is\s+|are\s+)\b/i

  const NEGATION_RE = /\b(?:never|not|no|none|neither|nor|cannot|can't|won't|shouldn't|mustn't|unless|except|without|forbid|forbids|forbidden|prohibit|prohibits|prohibited|disallow|disallows|disallowed|deny|denied|zero)\b/i
  const STRICT_MODAL_RE = /\b(?:must|shall|mandatory|require|requires|required|strictly|only|always)\b|[<>!=]=/i
  const NORMATIVE_RULE_RE = /\b(?:must|never|shall|cannot|can't|won't|shouldn't|mustn't|forbid|forbids|forbidden|prohibit|prohibits|prohibited|disallow|disallows|disallowed|mandatory|strictly|requires|require|unless)\b|[<>!=]=/i
  const CONDITIONAL_GUARD_RE = /\b(?:if|unless|when|whenever|until|except|where|who|whose|whom|provided|assuming)\b/i
  const CAUSAL_BONUS_RE = /\b(?:because|therefore|thus|consequently|hence|prevent|prevents|prevented|causes|caused)\b/i
  const ANAPHORA_START_RE = /^(?:He|She|They|It|This|These|That|Those|Such|His|Her|Their|Its|However)\b/
  const NUMBER_ATOM_RE = /\$\d+(?:\.\d+)?|\b\d+(?:\.\d+)?%?(?=[a-z]{0,4}\b)/gi
  const CODE_ATOM_RE = /`[^`]+`|_[a-z]\d+\b|\b[a-z]+_[a-z0-9_]+\b|\b[a-z]+[A-Z][A-Za-z0-9]*\b/g

  const APPOSITIVE_RE = new RegExp(',\\s*(?:who|which|where)\\s+([^,.\\x3b!?]{10,130}),', 'g')
  const PUNCT_SPACE_RE = new RegExp('\\s+([,.\\x3b!?])', 'g')
  const DISCOURSE_LEAD_RE = /^(?:furthermore|moreover|additionally|also|finally|next|meanwhile),\s+/i

  const META_THROAT_PREFIXES = [
    /^(?:hi|hello|hey)(?:\s+(?:team|there|everyone|all))?[,!]?\s*(?:hope\s+[^.!?]{5,65}[.!]\s*)?/i,
    /^(?:furthermore|moreover|additionally|finally|also),\s+it\s+is\s+(?:worth\s+noting|important\s+to\s+note)\s+that\s+/i,
    /^(?:finally|furthermore|moreover|additionally),\s+(?:in\s+accordance\s+with|per|pursuant\s+to)\s+(?:our|the)\s+[a-z\s]{3,28},\s+/i,
    /^it\s+is\s+(?:worth\s+noting|important\s+to\s+note)\s+that\s+/i,
    /^(?:please\s+note|please\s+be\s+aware|note|bear\s+in\s+mind)\s+that\s+/i,
    /^as\s+(?:mentioned|noted|discussed|stated)\s+(?:earlier|above|previously),\s+/i,
    /^for\s+your\s+information,\s+/i,
    /^needless\s+to\s+say,\s+/i
  ]

  const VERBOSE_PHRASES = [
    [/\bdue\s+to\s+the\s+fact\s+that\b/gi, 'because'],
    [/\bin\s+spite\s+of\s+the\s+fact\s+that\b/gi, 'although'],
    [/\bin\s+the\s+event\s+that\b/gi, 'if'],
    [/\bin\s+order\s+to\b/gi, 'to'],
    [/\bfor\s+the\s+purpose\s+of\b/gi, 'for'],
    [/\bat\s+this\s+point\s+in\s+time\b/gi, 'now'],
    [/\bat\s+the\s+present\s+time\b/gi, 'now'],
    [/\bwith\s+regard\s+to\b/gi, 'regarding'],
    [/\bin\s+accordance\s+with\b/gi, 'per'], [/\bhas\s+the\s+ability\s+to\b/gi, 'can'],
    [/\bis\s+able\s+to\b/gi, 'can'],
    [/\bprior\s+to\b/gi, 'before'],
    [/\bsubsequent\s+to\b/gi, 'after']
  ]

  const META_QUERY_STEMS = new Set([
    'summar', 'explain', 'describ', 'extract', 'identifi', 'list', 'tell', 'give', 'show',
    'follow', 'below', 'abov', 'articl', 'document', 'passag', 'text', 'note', 'section',
    'pleas', 'briefli', 'concis', 'detail', 'overview', 'answer', 'question', 'base',
    'rule', 'rules', 'limit', 'limits', 'constraint', 'constraints', 'polici', 'policy'
  ])

  const QUANTIFIER_BLOCK_SET = new Set([
    'no', 'none', 'not', 'neither', 'every', 'each', 'any', 'only', 'few', 'most', 'some', 'all',
    'it', 'this', 'that', 'these', 'those', 'they', 'he', 'she', 'we', 'you', 'i', 'there', 'here'
  ])

  const PRED_START_SET = new Set([
    'must', 'shall', 'should', 'cannot', 'can', 'will', 'would', 'may', 'might',
    'is', 'are', 'was', 'were', 'has', 'have', 'had', 'does', 'do', 'did',
    'strictly', 'never', 'always', 'only', 'automatically', 'immediately',
    'requires', 'require', 'forbids', 'forbid', 'prohibits', 'prohibit',
    'disallows', 'disallow', 'allows', 'allow', 'supports', 'support',
    'uses', 'use', 'logs', 'log', 'sends', 'send', 'accepts', 'accept',
    'rejects', 'reject', 'enforces', 'enforce', 'validates', 'validate',
    'runs', 'run', 'stores', 'store', 'returns', 'return', 'drops', 'drop',
    'keeps', 'keep', 'blocks', 'block', 'limits', 'limit', 'caps', 'cap'
  ])

  const STOPWORDS = new Set([
    'a', 'about', 'above', 'across', 'after', 'again', 'against', 'all', 'almost', 'along', 'already',
    'also', 'although', 'am', 'among', 'an', 'and', 'another', 'any', 'are', 'around', 'as', 'at',
    'be', 'became', 'because', 'become', 'been', 'before', 'being', 'below', 'between', 'both', 'but',
    'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'done', 'down', 'during', 'each', 'either',
    'else', 'enough', 'even', 'ever', 'every', 'exact', 'exactly', 'for', 'from', 'further', 'get',
    'give', 'given', 'got', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'him', 'his',
    'how', 'however', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'keep', 'let', 'like', 'made',
    'make', 'many', 'may', 'me', 'might', 'more', 'most', 'much', 'my', 'near', 'need', 'now', 'of',
    'off', 'often', 'on', 'once', 'one', 'onto', 'or', 'other', 'others', 'our', 'ours', 'out', 'over',
    'own', 'per', 'please', 'put', 'quite', 'rather', 'really', 'regarding', 'same', 'say', 'says',
    'see', 'seem', 'seen', 'several', 'she', 'should', 'show', 'since', 'so', 'some', 'still', 'such',
    'take', 'taken', 'tell', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'therefore',
    'these', 'they', 'this', 'those', 'though', 'through', 'thus', 'to', 'too', 'toward', 'under',
    'until', 'up', 'upon', 'us', 'use', 'used', 'using', 'various', 'very', 'via', 'was', 'way', 'we',
    'well', 'were', 'what', 'when', 'whenever', 'where', 'whether', 'which', 'while', 'who', 'whom',
    'whose', 'why', 'will', 'with', 'within', 'would', 'yet', 'you', 'your', 'condition', 'conditions'
  ])

  const CANON_SYNONYMS = new Map([
    ['req', 'request'],
    ['reqs', 'request'],
    ['requests', 'request'],
    ['rps', 'request'],
    ['sec', 'second'],
    ['secs', 'second'],
    ['seconds', 'second'],
    ['cannot', 'never'],
    ['forbid', 'never'],
    ['forbids', 'never'],
    ['forbidden', 'never'],
    ['prohibit', 'never'],
    ['prohibits', 'never'],
    ['prohibited', 'never'],
    ['without', 'unless']
  ])

  function estimateTok(text) {
    const wb = root.Waterbrr
    if (wb && wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function') {
      return wb.tokenizer.estimateTokens(text)
    }
    return text ? Math.ceil(text.length / 4) : 0
  }

  function stemWord(word) {
    const wb = root.Waterbrr
    if (wb && wb.pruner && typeof wb.pruner.porterStem === 'function') {
      return wb.pruner.porterStem(word)
    }
    const w = String(word || '').toLowerCase().replace(/[^a-z0-9]/g, '')
    if (w.length <= 3) return w
    return w.replace(/(?:ing|ed|es|s)$/, '')
  }

  function bigramDice(a, b) {
    if (!a || !b || a.length < 4 || b.length < 4 || a.length > 32 || b.length > 32 || Math.abs(a.length - b.length) > 3) return 0
    if (a === b) return 1
    const bgA = []
    let i = 0
    while (i < a.length - 1) {
      bgA.push(a.slice(i, i + 2))
      i += 1
    }
    const bgB = []
    let j = 0
    while (j < b.length - 1) {
      bgB.push(b.slice(j, j + 2))
      j += 1
    }
    const used = new Array(bgB.length).fill(false)
    let inter = 0
    for (const x of bgA) {
      let k = 0
      while (k < bgB.length) {
        if (!used[k] && bgB[k] === x) {
          used[k] = true
          inter += 1
          break
        }
        k += 1
      }
    }
    return (2 * inter) / (bgA.length + bgB.length)
  }

  function tokenizeStems(text) {
    const safeStr = String(text || '').replace(/\S{65,}/g, ' ')
    const raw = safeStr.toLowerCase().match(/[a-z0-9]{2,48}/g) || []
    const out = []
    for (const r of raw) {
      if (!STOPWORDS.has(r)) {
        const st = stemWord(r)
        out.push({ raw: r, stem: st, canon: CANON_SYNONYMS.get(r) || CANON_SYNONYMS.get(st) || st })
      }
    }
    return out
  }

  function stripLeadMetaForCloneCheck(text) {
    let s = text
    for (const re of META_THROAT_PREFIXES) {
      s = s.replace(re, '')
    }
    return s.trim()
  }

  function analyzeInvariants(text) {
    const safeStr = String(text || '').replace(/\S{65,}/g, ' ')
    const nums = (safeStr.match(NUMBER_ATOM_RE) || []).map((x) => x.toLowerCase())
    const codes = (safeStr.match(CODE_ATOM_RE) || []).map((x) => x.toLowerCase())
    const hasNegation = NEGATION_RE.test(safeStr)
    const hasStrictModal = STRICT_MODAL_RE.test(safeStr)
    const isNormativeRule = NORMATIVE_RULE_RE.test(safeStr)
    return { nums, codes, hasNegation, hasStrictModal, isNormativeRule }
  }

  function isRedundantConstraintClone(cand, lockedList) {
    if (lockedList.length === 0) return false
    const strippedTokens = tokenizeStems(stripLeadMetaForCloneCheck(cand.text))
    const candCanon = new Set(strippedTokens.map((t) => t.canon))
    if (candCanon.size === 0) return false

    for (const prev of lockedList) {
      if (cand.inv.hasNegation !== prev.inv.hasNegation) continue
      let allNumsPresent = true
      for (const num of cand.inv.nums) {
        const bareNum = num.replace(/[^0-9.]/g, '')
        const found = prev.inv.nums.some((pn) => pn.replace(/[^0-9.]/g, '') === bareNum)
        if (!found) {
          allNumsPresent = false
          break
        }
      }
      if (!allNumsPresent) continue

      let allCodesPresent = true
      for (const ca of cand.inv.codes) {
        if (!prev.inv.codes.includes(ca)) {
          allCodesPresent = false
          break
        }
      }
      if (!allCodesPresent) continue

      const prevCanon = new Set(prev.tokens.map((t) => t.canon))
      let shared = 0
      for (const c of candCanon) {
        if (prevCanon.has(c)) shared += 1
      }
      if (shared / candCanon.size >= 0.72) {
        return true
      }
    }
    return false
  }

  function hasProtectedSpanContent(span, queryItems) {
    if (!span) return false
    if (/\d/.test(span) || /_[a-z]\d+\b/.test(span) || /`/.test(span)) return true
    if (NEGATION_RE.test(span) || STRICT_MODAL_RE.test(span) || CONDITIONAL_GUARD_RE.test(span)) return true
    const toks = tokenizeStems(span)
    for (const t of toks) {
      for (const q of queryItems) {
        if (t.stem === q.stem || bigramDice(t.raw, q.raw) >= 0.75) return true
      }
    }
    return false
  }

  function verifySingleSentenceInvariants(origInv, candidateText) {
    if (origInv.hasNegation && !NEGATION_RE.test(candidateText)) return false
    for (const num of origInv.nums) {
      const bare = num.replace(/[^0-9.]/g, '')
      if (bare && !candidateText.includes(bare)) return false
    }
    for (const ca of origInv.codes) {
      if (!candidateText.toLowerCase().includes(ca)) return false
    }
    return true
  }

  function exciseInternalIES(sentText, origInv, isLocked, queryItems) {
    if (!sentText || sentText.length < 30 || sentText.length > 2000 || /^[A-Za-z0-9 _-]{2,32}:\s+\S/.test(sentText)) {
      return sentText
    }
    let s = sentText
    for (const re of META_THROAT_PREFIXES) {
      const m = s.match(re)
      if (m && !hasProtectedSpanContent(m.at(0), queryItems)) {
        const next = s.slice(m.at(0).length).trim()
        if (next.length >= 12) {
          s = next.charAt(0).toUpperCase() + next.slice(1)
        }
      }
    }
    for (const pair of VERBOSE_PHRASES) {
      s = s.replace(pair.at(0), pair.at(1))
    }
    s = s.replace(/\s*\(([^()]{8,140})\)/g, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ''
    })
    s = s.replace(APPOSITIVE_RE, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ','
    })
    s = s.replace(/,\s*,+/g, ',').replace(/\s{2,}/g, ' ').replace(PUNCT_SPACE_RE, '$1').trim()
    s = s.replace(/^,\s*/, '')
    if (s.length > 0) {
      s = s.charAt(0).toUpperCase() + s.slice(1)
    }
    if (isLocked && origInv && !verifySingleSentenceInvariants(origInv, s)) {
      return sentText
    }
    return s
  }

  function normalizeForOperon(sent) {
    let clean = sent.replace(DISCOURSE_LEAD_RE, '').trim()
    if (clean.length > 0) {
      clean = clean.charAt(0).toUpperCase() + clean.slice(1)
    }
    return clean
  }

  function canFactorGroup(sA, sB) {
    if (!sA || !sB) return null
    if (sA.endsWith('?') || sB.endsWith('?') || sA.includes(':') || sB.includes(':')) return null
    if (/^(?:[-*+#`\[]|_[a-z]\d+)/.test(sA) || /^(?:[-*+#`\[]|_[a-z]\d+)/.test(sB)) return null
    if (/,\s+(?:and|but|or)\s+/i.test(sA) || /,\s+(?:and|but|or)\s+/i.test(sB)) return null

    const cA = normalizeForOperon(sA)
    const cB = normalizeForOperon(sB)
    const wA = cA.split(/\s+/)
    const wB = cB.split(/\s+/)
    if (wA.length < 6 || wB.length < 6 || wA.length > 42 || wB.length > 42) return null

    const firstLower = wA.at(0).toLowerCase().replace(/[^a-z]/g, '')
    if (QUANTIFIER_BLOCK_SET.has(firstLower)) return null

    let sharedLen = 0
    const maxCheck = Math.min(8, wA.length - 2, wB.length - 2)
    while (sharedLen < maxCheck) {
      const tokA = wA[sharedLen].toLowerCase().replace(/[,]/g, '')
      const tokB = wB[sharedLen].toLowerCase().replace(/[,]/g, '')
      if (tokA !== tokB) break
      sharedLen += 1
    }

    let subjLen = sharedLen
    while (subjLen >= 3) {
      const nextA = wA[subjLen].toLowerCase().replace(/[^a-z]/g, '')
      const nextB = wB[subjLen].toLowerCase().replace(/[^a-z]/g, '')
      if (PRED_START_SET.has(nextA) && PRED_START_SET.has(nextB)) {
        const rawSubjWords = wA.slice(0, subjLen)
        const strippedSubjWords = /^(?:the|a|an)$/i.test(rawSubjWords.at(0)) && rawSubjWords.length >= 3
          ? rawSubjWords.slice(1)
          : rawSubjWords
        return {
          subjLen,
          rawPrefixLower: rawSubjWords.map((x) => x.toLowerCase()).join(' '),
          header: strippedSubjWords.join(' '),
          predA: wA.slice(subjLen).join(' ').replace(/[.!]+$/, ''),
          predB: wB.slice(subjLen).join(' ').replace(/[.!]+$/, '')
        }
      }
      subjLen -= 1
    }
    return null
  }

  function factorPolycistronicOperons(sentStrings) {
    if (!Array.isArray(sentStrings) || sentStrings.length < 2) return sentStrings
    const out = []
    let i = 0
    const n = sentStrings.length
    while (i < n) {
      if (i + 1 >= n) {
        out.push(sentStrings[i])
        i += 1
        continue
      }
      const match = canFactorGroup(sentStrings[i], sentStrings[i + 1])
      if (!match) {
        out.push(sentStrings[i])
        i += 1
        continue
      }

      const preds = [match.predA, match.predB]
      const origGroup = [sentStrings[i], sentStrings[i + 1]]
      let j = i + 2
      while (j < n) {
        const cand = sentStrings[j]
        if (cand.endsWith('?') || cand.includes(':') || /,\s+(?:and|but|or)\s+/i.test(cand)) break
        const normJ = normalizeForOperon(cand)
        const wJ = normJ.split(/\s+/)
        if (wJ.length <= match.subjLen + 1 || wJ.length > 42) break
        const prefixJ = wJ.slice(0, match.subjLen).map((x) => x.toLowerCase()).join(' ')
        const nextWordJ = wJ[match.subjLen].toLowerCase().replace(/[^a-z]/g, '')
        if (prefixJ === match.rawPrefixLower && PRED_START_SET.has(nextWordJ)) {
          preds.push(wJ.slice(match.subjLen).join(' ').replace(/[.!]+$/, ''))
          origGroup.push(cand)
          j += 1
        } else {
          break
        }
      }

      const operonLine = match.header + ': ' + preds.join(SEMI_JOIN) + '.'
      const saved = estimateTok(origGroup.join(' ')) - estimateTok(operonLine)
      if (saved >= 3) {
        out.push(operonLine)
      } else {
        for (const og of origGroup) out.push(og)
      }
      i = j
    }
    return out
  }

  function parseOptions(extraOpts) {
    let mode = 'balanced'
    let optRatio = null
    let queryHint = ''
    if (typeof extraOpts === 'string' && extraOpts.trim()) {
      const low = extraOpts.trim().toLowerCase()
      if (low === 'safe' || low === 'balanced' || low === 'max') mode = low
      else queryHint = extraOpts.trim()
    } else if (typeof extraOpts === 'number' && extraOpts > 0 && extraOpts < 1) {
      optRatio = extraOpts
    } else if (extraOpts && typeof extraOpts === 'object') {
      if (typeof extraOpts.mode === 'string') {
        const m = extraOpts.mode.toLowerCase()
        if (m === 'safe' || m === 'balanced' || m === 'max') mode = m
      }
      const qh = extraOpts.query || extraOpts.queryHint
      if (typeof qh === 'string' && qh.trim()) queryHint = qh.trim()
      const rh = extraOpts.ratio || extraOpts.targetRatio || extraOpts.keepRatio
      if (typeof rh === 'number' && rh > 0 && rh < 1) optRatio = rh
    }
    return { mode, optRatio, queryHint }
  }

  function computeSpectralBudget(bodySents, mode, optRatio) {
    const nBody = bodySents.length
    const uniq = new Set()
    let total = 0
    for (const bs of bodySents) {
      total += bs.tokens.length
      for (const t of bs.tokens) uniq.add(t.stem)
    }
    const rho = total > 0 ? uniq.size / total : 1

    let lambda = 0.28
    let baseRatio = 0.42
    if (mode === 'safe') {
      lambda = 0.10
      baseRatio = 0.72
    } else if (mode === 'max') {
      lambda = 0.52
      baseRatio = 0.24
    }

    const densityScale = Math.max(0.55, Math.min(1.35, rho / 0.55))
    let adaptiveRatio = Math.min(0.88, Math.max(0.14, baseRatio * densityScale))
    if (nBody > 80 && optRatio === null && mode !== 'safe') {
      adaptiveRatio = Math.min(adaptiveRatio, mode === 'max' ? 0.16 : 0.22)
    }
    if (optRatio !== null) {
      adaptiveRatio = optRatio
    }
    const maxCap = nBody > 80 && optRatio === null && mode !== 'safe'
      ? (mode === 'max' ? 12 : 16)
      : Math.max(2, Math.ceil(nBody * adaptiveRatio))

    return { lambda, maxCap, rho }
  }

  function tightenQuerySentence(qText) {
    let q = qText
    for (const pair of VERBOSE_PHRASES) {
      q = q.replace(pair.at(0), pair.at(1))
    }
    if (q.length > 0) {
      q = q.charAt(0).toUpperCase() + q.slice(1)
    }
    return q.trim()
  }

  function runSubModProse(shieldedText, extraOpts) {
    const { mode, optRatio, queryHint } = parseOptions(extraOpts)
    const router = root.Waterbrr && root.Waterbrr.router
    const cleanedInput = router ? router.sanitizeAttentionSinks(shieldedText) : shieldedText

    const chunks = cleanedInput.split(FENCE_SPLIT_RE)
    const records = []
    let currentHeading = ''
    let inBiblio = false
    let strippedChrome = cleanedInput !== shieldedText

    let cIdx = 0
    while (cIdx < chunks.length) {
      const chunk = chunks[cIdx]
      cIdx += 1
      if (!chunk) continue
      if (chunk.startsWith(FENCE)) {
        if (!inBiblio) records.push({ type: 'fenced', text: chunk, heading: currentHeading })
        continue
      }

      const lines = chunk.split('\n')
      let lIdx = 0
      while (lIdx < lines.length) {
        const rawLine = lines[lIdx]
        lIdx += 1
        const withoutCites = rawLine.replace(CITE_INLINE_RE, '')
        if (withoutCites !== rawLine) strippedChrome = true
        const line = withoutCites.replace(/[ \t]+/g, ' ').trim()
        if (!line) continue

        if (WEB_CHROME_RE.test(line) || CITATION_RETRIEVED_RE.test(line)) {
          strippedChrome = true
          continue
        }
        if (BIBLIO_HEAD_RE.test(line)) {
          inBiblio = true
          strippedChrome = true
          continue
        }
        if (inBiblio) {
          const isTrailingQ = lIdx >= lines.length - 2 && line.length <= 420 && (line.endsWith('?') || QUERY_LEAD_RE.test(line))
          if (isTrailingQ) records.push({ type: 'sent', text: line, heading: '' })
          continue
        }
        if (line.length > 4096) {
          records.push({ type: 'sent', text: line, heading: currentHeading })
          continue
        }
        const hMatch = line.match(/^#{1,6}\s+(.+)$/)
        if (hMatch) {
          currentHeading = hMatch.at(1).trim()
          records.push({ type: 'heading', text: '## ' + currentHeading, heading: currentHeading })
          continue
        }
        if (/^[A-Z][A-Za-z0-9 &/-]{2,34}$/.test(line) && !/[.!?]$/.test(line) && line.split(/\s+/).length <= 4) {
          currentHeading = line
          records.push({ type: 'heading', text: '## ' + currentHeading, heading: currentHeading })
          continue
        }

        const dotSafe = line
          .replace(ABBR_PROTECT_RE, '$1' + DOT_SENTINEL)
          .replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2')
          .replace(DOT_PROTECT_RE, '$1' + DOT_SENTINEL + '$2')
        const parts = dotSafe.split(/(?<=[.!?])\s+/)
        for (const p of parts) {
          const restored = p.replace(DOT_RESTORE_RE, '.').trim()
          if (restored) records.push({ type: 'sent', text: restored, heading: currentHeading })
        }
      }
    }

    const sents = records.filter((r) => r.type === 'sent')
    const totalWords = sents.reduce((acc, s) => acc + (s.text.length > 4096 ? 2 : s.text.split(/\s+/).length), 0)
    const hasHugeBlob = sents.some((s) => s.text.length > 4096)
    if (!strippedChrome && !hasHugeBlob && (sents.length < 5 || totalWords < 68)) {
      return null
    }
    if (sents.length < 2) return null

    const queryRecords = []
    const lastIdx = sents.length - 1
    const sLast = sents[lastIdx]
    if (sLast.text.length <= 500 && (sLast.text.endsWith('?') || (sLast.text.split(/\s+/).length <= 42 && QUERY_LEAD_RE.test(sLast.text)))) {
      sLast.isQuery = true
      queryRecords.push(sLast)
    }
    if (lastIdx >= 1) {
      const sPrev = sents[lastIdx - 1]
      if (sPrev.text.length <= 500 && sPrev.text.endsWith('?') && sPrev.text.split(/\s+/).length <= 40) {
        sPrev.isQuery = true
        queryRecords.push(sPrev)
      }
    }
    const sFirst = sents.at(0)
    if (queryRecords.length === 0 && !sFirst.isQuery && sFirst.text.length <= 500 && (sFirst.text.endsWith('?') || (sFirst.text.split(/\s+/).length <= 35 && /^(?:summarize|explain|describe|extract|find|identify|answer|review|audit|list|based on)/i.test(sFirst.text)))) {
      sFirst.isQuery = true
      queryRecords.push(sFirst)
    }
    if (queryHint) {
      queryRecords.push({ text: queryHint })
    }

    const queryMap = new Map()
    for (const qr of queryRecords) {
      for (const tok of tokenizeStems(qr.text)) {
        if (!META_QUERY_STEMS.has(tok.stem) && !META_QUERY_STEMS.has(tok.raw) && !queryMap.has(tok.stem)) {
          queryMap.set(tok.stem, tok)
        }
      }
    }
    let queryItems = Array.from(queryMap.values())

    const bodySents = sents.filter((s) => !s.isQuery)
    const nBody = bodySents.length
    if (nBody === 0) return null
    if (nBody < 3 && !strippedChrome) return null

    const df = new Map()
    for (const bs of bodySents) {
      bs.tokens = tokenizeStems(bs.text)
      bs.uniqStems = Array.from(new Set(bs.tokens.map((t) => t.stem)))
      bs.headingTokens = bs.heading ? tokenizeStems(bs.heading) : []
      bs.inv = analyzeInvariants(bs.text)
      bs.estTok = Math.max(2, estimateTok(bs.text))
      for (const st of bs.uniqStems) {
        df.set(st, (df.get(st) || 0) + 1)
      }
    }

    if (queryItems.length > 0) {
      let anyHit = false
      for (const bs of bodySents) {
        for (const qt of queryItems) {
          const hitB = bs.tokens.some((bt) => bt.stem === qt.stem || bigramDice(bt.raw, qt.raw) >= 0.75)
          const hitH = bs.headingTokens.some((ht) => ht.stem === qt.stem || bigramDice(ht.raw, qt.raw) >= 0.75)
          if (hitB || hitH) {
            anyHit = true
            break
          }
        }
        if (anyHit) break
      }
      if (!anyHit) {
        queryItems = []
      }
    }

    const idfOf = (st) => {
      const f = df.get(st) || 1
      return Math.log(1 + (nBody - f + 0.5) / (f + 0.5))
    }

    const { lambda, maxCap } = computeSpectralBudget(bodySents, mode, optRatio)
    const isBroadQuery = queryItems.length <= 1 || mode === 'safe'

    const coveredStems = new Set()
    const lockedSents = []
    let keptCount = 0

    for (const bs of bodySents) {
      if (!bs.inv.isNormativeRule) continue

      let queryLinked = isBroadQuery && nBody <= 40
      if (!queryLinked && queryItems.length > 0) {
        for (const qt of queryItems) {
          const hitBody = bs.tokens.some((bt) => bt.stem === qt.stem || bigramDice(bt.raw, qt.raw) >= 0.75)
          const hitHead = bs.headingTokens.some((ht) => ht.stem === qt.stem || bigramDice(ht.raw, qt.raw) >= 0.75)
          if (hitBody || hitHead) {
            queryLinked = true
            break
          }
        }
      }

      if (queryLinked && !isRedundantConstraintClone(bs, lockedSents)) {
        bs.locked = true
        bs.keep = true
        lockedSents.push(bs)
        keptCount += 1
        for (const st of bs.uniqStems) coveredStems.add(st)
      }
    }

    while (keptCount < maxCap) {
      let bestSent = null
      let bestGain = 0

      for (const bs of bodySents) {
        if (bs.keep) continue
        if (bs.uniqStems.length === 0) continue

        let novelCount = 0
        let novelIdf = 0
        for (const st of bs.uniqStems) {
          if (!coveredStems.has(st)) {
            novelCount += 1
            const docFreq = df.get(st) || 1
            const topicDamper = nBody >= 12 && docFreq > nBody * 0.45 ? 0.35 : 1.0
            novelIdf += idfOf(st) * topicDamper
          }
        }

        const novelRatio = novelCount / bs.uniqStems.length
        const hasUncoveredNum = bs.inv.nums.length > 0 && !lockedSents.some((ls) => bs.inv.nums.every((nm) => ls.inv.nums.includes(nm)))
        if (novelRatio < 0.05 && !hasUncoveredNum) {
          continue
        }

        let beaconGain = 0
        if (queryItems.length > 0) {
          for (const qt of queryItems) {
            const matched = bs.tokens.some((bt) => bt.stem === qt.stem || bigramDice(bt.raw, qt.raw) >= 0.75)
            const headMatched = bs.headingTokens.some((ht) => ht.stem === qt.stem || bigramDice(ht.raw, qt.raw) >= 0.75)
            if (matched || headMatched) {
              const qIdf = Math.max(0.45, idfOf(qt.stem))
              const uncoveredBoost = coveredStems.has(qt.stem) ? 0.55 : 1.85
              if (matched) beaconGain += qIdf * 2.6 * uncoveredBoost
              if (headMatched) beaconGain += qIdf * 0.85 * uncoveredBoost
            }
          }
        }

        if (queryItems.length > 0 && beaconGain <= 0 && mode !== 'safe') {
          continue
        }

        const covWeight = queryItems.length > 0 ? 0.42 : 1.15
        const causalBonus = CAUSAL_BONUS_RE.test(bs.text) ? 0.45 : 0
        const kvBonus = /^[A-Za-z0-9 _-]{2,30}:\s+\S/.test(bs.text) ? 0.55 : 0
        const costPenalty = (lambda * bs.estTok) / 8
        const gain = beaconGain + covWeight * (novelIdf / Math.sqrt(Math.max(3, bs.uniqStems.length))) + causalBonus + kvBonus - costPenalty

        if (gain > bestGain) {
          bestGain = gain
          bestSent = bs
        }
      }

      if (!bestSent || bestGain <= 0.08) break
      bestSent.keep = true
      keptCount += 1
      for (const st of bestSent.uniqStems) coveredStems.add(st)
    }

    if (keptCount === 0) {
      if (!strippedChrome && !hasHugeBlob) return null
      const nonBlob = bodySents.filter((b) => b.text.length <= 4096)
      const pool = nonBlob.length > 0 ? nonBlob : bodySents
      const fallbackCnt = Math.max(1, Math.min(pool.length, Math.ceil(pool.length * (optRatio || 0.35))))
      let k = 0
      while (k < fallbackCnt) {
        pool[k].keep = true
        k += 1
      }
    }

    const initKept = bodySents.map((s) => Boolean(s.keep))
    let bIdx = 1
    while (bIdx < nBody) {
      if (initKept[bIdx] && !bodySents[bIdx - 1].keep && ANAPHORA_START_RE.test(bodySents[bIdx].text)) {
        if (bodySents[bIdx - 1].heading === bodySents[bIdx].heading && bodySents[bIdx - 1].tokens.length <= 40) {
          bodySents[bIdx - 1].keep = true
        }
      }
      if (initKept[bIdx - 1] && !bodySents[bIdx].keep && ANAPHORA_START_RE.test(bodySents[bIdx].text) && bodySents[bIdx].inv.hasNegation) {
        if (bodySents[bIdx - 1].heading === bodySents[bIdx].heading && bodySents[bIdx].tokens.length <= 40) {
          bodySents[bIdx].keep = true
          bodySents[bIdx].locked = true
          lockedSents.push(bodySents[bIdx])
        }
      }
      bIdx += 1
    }

    const keptHeadings = new Set()
    for (const s of bodySents) {
      if (s.keep && s.heading) keptHeadings.add(s.heading)
    }

    const outBlocks = []
    let curPara = []
    let lastHeadingEmitted = ''

    const flushPara = () => {
      if (curPara.length === 0) return
      const factored = mode === 'safe' ? curPara : factorPolycistronicOperons(curPara)
      outBlocks.push(factored.join(' '))
      curPara = []
    }

    for (const rec of records) {
      if (rec.type === 'fenced') {
        flushPara()
        outBlocks.push(rec.text)
      } else if (rec.type === 'heading') {
        if (keptHeadings.has(rec.heading) && rec.heading !== lastHeadingEmitted) {
          flushPara()
          outBlocks.push(rec.text)
          lastHeadingEmitted = rec.heading
        }
      } else if (rec.type === 'sent') {
        if (rec.isQuery) {
          flushPara()
          outBlocks.push(mode === 'safe' ? rec.text : tightenQuerySentence(rec.text))
        } else if (rec.keep) {
          const tightened = mode === 'safe'
            ? rec.text
            : exciseInternalIES(rec.text, rec.inv, Boolean(rec.locked), queryItems)
          if (/^[A-Za-z0-9 _-]{2,30}:\s+\S/.test(tightened) || tightened.startsWith('- ')) {
            flushPara()
            outBlocks.push(tightened)
          } else {
            curPara.push(tightened)
          }
        }
      }
    }
    flushPara()

    const assembled = outBlocks.join('\n\n')
    for (const ls of lockedSents) {
      if (!verifySingleSentenceInvariants(ls.inv, assembled)) {
        return null
      }
    }
    return assembled
  }

  function hasTransformativeIntent(text) {
    const nonEmpty = text.split('\n').map((l) => l.trim()).filter(Boolean)
    if (nonEmpty.length === 0) return false
    const head = nonEmpty.slice(0, 2).join(' ')
    const tail = nonEmpty.slice(-2).join(' ')
    return TASK_INTENT_GUARD_RE.test(head) || TASK_INTENT_GUARD_RE.test(tail)
  }

  function shieldBlocksViaRouter(normText) {
    const router = root.Waterbrr && root.Waterbrr.router
    if (!router) return normText
    const blocks = router.partitionPrompt(normText)
    if (blocks.length === 0) return normText
    const out = []
    for (const b of blocks) {
      if (b.type === 'prose') {
        out.push(b.text)
      } else if (b.text.startsWith(FENCE)) {
        out.push(b.text)
      } else {
        out.push(SHIELD_OPEN + '\n' + b.text + '\n' + FENCE)
      }
    }
    return out.join('\n')
  }

  function unwrapShields(text) {
    if (!text || typeof text !== 'string') return text
    let res = text.replace(DOT_RESTORE_RE, '.')
    while (res.includes(SHIELD_OPEN)) {
      const next = res.replace(SHIELD_STRIP_RE, '$1')
      if (next === res) break
      res = next
    }
    return res
  }

  function compressPrompt(rawInput, extraOpts, legacyPruneFn) {
    if (typeof rawInput !== 'string' || !rawInput.trim()) {
      return { text: rawInput || '', savedTokens: 0 }
    }
    const normRaw = rawInput.replace(/\r\n/g, '\n')
    const beforeTok = estimateTok(normRaw)

    if (hasTransformativeIntent(normRaw)) {
      const clean = normRaw.replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/\n{3,}/g, '\n\n')
      const saved = Math.max(0, beforeTok - estimateTok(clean))
      return saved >= 8 ? { text: clean, savedTokens: saved } : { text: rawInput, savedTokens: 0 }
    }

    const alreadyHasToon = /(?:^|\n)(?:rows|table)\[\d+(?:\/\d+)?\]\{[^}\n]+\}:/.test(normRaw)
    const wb = root.Waterbrr
    let working = shieldBlocksViaRouter(normRaw)
    let cmChanged = false
    if (wb && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
      const cmRes = wb.chromamorph.transcodeInPrompt(working, { shieldTag: SHIELD_TAG })
      if (cmRes && cmRes.changed) {
        working = cmRes.text
        cmChanged = true
      }
    }

    if (typeof legacyPruneFn === 'function') {
      const probe = legacyPruneFn(working, extraOpts)
      const probeText = typeof probe === 'string' ? probe : (probe && (probe.text || probe.pruned || ''))
      if (probeText && (probeText.includes('_habituated_routine_items') || probeText.includes('routine log lines habituated'))) {
        const cleanHab = unwrapShields(probeText)
        const habSaved = Math.max(0, beforeTok - estimateTok(cleanHab))
        if (habSaved >= 5) return { text: cleanHab, savedTokens: habSaved }
      }
    }

    const router = wb && wb.router
    if (!cmChanged && router && router.shouldShortCircuitCap(normRaw)) {
      return { text: rawInput, savedTokens: 0 }
    }

    const subModOut = runSubModProse(working, extraOpts)
    if (subModOut !== null) {
      const unshielded = unwrapShields(subModOut)
      const saved = beforeTok - estimateTok(unshielded)
      if (saved >= 6) {
        return { text: unshielded, savedTokens: saved }
      }
    }

    if (cmChanged) {
      const unshieldedCm = unwrapShields(working)
      const cmSaved = beforeTok - estimateTok(unshieldedCm)
      if (cmSaved >= 6) {
        return { text: unshieldedCm, savedTokens: cmSaved }
      }
    }

    if (alreadyHasToon) {
      return { text: rawInput, savedTokens: 0 }
    }

    if (typeof legacyPruneFn === 'function') {
      const fallback = legacyPruneFn(rawInput, extraOpts)
      if (fallback && typeof fallback === 'object' && (fallback.savedTokens || 0) > 0) {
        return fallback
      }
    }

    return { text: rawInput, savedTokens: 0 }
  }

  root.Waterbrr.submodOperon = {
    _v080: true,
    compressPrompt,
    exciseInternalIES,
    factorPolycistronicOperons,
    analyzeInvariants
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
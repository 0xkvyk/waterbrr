// SubMod-Operon: Language-agnostic submodular selection, IES excision, and conserved 5-prime motif operon alignment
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

  const UNICODE_WORD_RE = /[\p{L}\p{N}]{2,48}/gu
  const CJK_TEST_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
  const CJK_COUNT_RE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu
  const HAN_RUN_RE = /\p{Script=Han}{2,96}/gu
  const KATA_RUN_RE = /[\p{Script=Katakana}\u30FC]{2,64}/gu
  const HIRA_RUN_RE = /\p{Script=Hiragana}{2,32}/gu
  const CJK_STOP_BIGRAMS = new Set(Array.of('\u6211\u4EEC', '\u4ED6\u4EEC', '\u53EF\u4EE5', '\u8FDB\u884C', '\u5982\u4F55', '\u4EC0\u4E48', '\u591A\u5C11'))

  const STACK_FOLD_MARKER = 'vendor stack frames / passing tests habituated'
  const JS_FRAME_RE = /^\s*at\s+(?:async\s+)?(?:[^\n]+\x28[^\x28\x29\n]+:\d+:\d+\x29|(?:\/|[A-Za-z]:\\|file:\/\/|https?:\/\/|node:|webpack)[^\s\x28\x29]+:\d+(?::\d+)?)$/
  const PY_FILE_FRAME_RE = /^\s*File\s+"[^"]+",\s+line\s+\d+/
  const JVM_FRAME_RE = /^\s*at\s+[A-Za-z0-9_$.]+\x28[A-Za-z0-9_]+\.(?:java|kt|scala|groovy):\d+\x29(?:\s*~?\x5b[^\x5d]+\x5d)?$/
  const TEST_PASS_LINE_RE = /^\s*(?:PASS\s+\S+|PASSED\s+\x5b|\u2713\s+\S+|\u2714\s+\S+|ok\s+\d+\s+-\s+\S+)/
  const VENDOR_PATH_RE = /(?:node_modules|site-packages|dist-packages|node:internal|internal\/modules|internal\/process|<anonymous>|<frozen|\/usr\/(?:local\/)?lib\/python|java\.base\/|jdk\.internal\.|sun\.reflect\.|org\.springframework\.|org\.apache\.|org\.junit\.|org\.gradle\.|webpack-internal:)/i
  const ERROR_HEADER_RE = /(?:Traceback\s+\x28most recent call last\x29|\b(?:[A-Za-z_]*Error|[A-Za-z_]*Exception|Panic|Fatal|FAIL|FAILED|AssertionError)\b|Caused\s+by:|\u2715\s+|\u2716\s+)/
  const TOON_ANY_RE = /(?:^|\n)(?:\x5bEnvelope meta:|[A-Za-z_]\w*\x5b\d+(?:\/\d+)?\x5d\x7b[^\x7d\n]+\x7d:)/
  const TOON_HDR_LINE_RE = /^[A-Za-z_]\w*\x5b\d+(?:\/\d+)?\x5d\x7b[^\x7d\n]+\x7d:$/

  const WIKI_LEAD_PREFIX_RE = /^from\s+wikipedia,\s+the\s+free\s+encyclopedia\s*/i
  const CITE_INLINE_RE = /\x5b(?:\d{1,4}|[a-z]|citation\s+needed|needs\s+update|edit|\u7DE8\u96C6|\u7F16\u8F91)\x5d/gi
  const BIBLIO_HEAD_RE = /^(?:#{1,6}\s*)?(?:references|external\s+links|see\s+also|further\s+reading|bibliography|citations|notes\s+and\s+references|categories|\u53C2\u8003\u6587\u732E|\u5916\u90E8\u30EA\u30F3\u30AF|\u5916\u90E8\u94FE\u63A5|\u811A\u6CE8|\u95A2\u9023\u9805\u76EE|\u53C2\u89C1)(?:\s*\x5b(?:edit|\u7DE8\u96C6|\u7F16\u8F91)\x5d)?\s*[:\uFF1A]?$/i
  const WEB_FOOTER_EXACT_RE = /^(?:privacy\s*policy\s*about\s*wikipedia$|wikimedia\s+foundation$|powered\s+by\s+mediawiki$|retrieved\s+from\s+"https?:\/\/[^"]+"$)/i
  const CITATION_RETRIEVED_RE = /\b(?:retrieved|archived\s+from\s+the\s+original\s+on)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}\s+[a-z]+)\s+\d{4}\b/i

  const TASK_INTENT_GUARD_RE = /\b(?:translate|translation|proofread|proofreading|rewrite|rephrase|paraphrase|fix\s+(?:the\s+)?(?:grammar|spelling|typos|punctuation)|check\s+(?:the\s+)?grammar|polish\s+(?:the\s+)?(?:tone|writing)|copyedit|reformat\s+all|sort\s+(?:all|these)|transcribe|verbatim)\b/i
  const QUERY_LEAD_RE = /^(?:what|when|where|which|who|whom|whose|why|how|under\s+what|in\s+what|summarize|explain|describe|list|extract|identify|compare|calculate|determine|review|audit|tell\s+me|give\s+me|can\s+a|does\s+|is\s+|are\s+)\b/i

  const NEGATION_RE = /(?:\b(?:never|not|no|none|neither|nor|cannot|can't|won't|shouldn't|mustn't|unless|except|without|forbid|forbids|forbidden|prohibit|prohibits|prohibited|disallow|disallows|disallowed|deny|denied|zero)\b|\u7EDD\u4E0D|\u4E0D\u5F97|\u4E25\u7981|\u7981\u6B62|\u9664\u975E|\u3066\u306F\u306A\u3089\u306A\u3044|\u306A\u3044\u9650\u308A)/i
  const STRICT_MODAL_RE = /(?:\b(?:must|shall|mandatory|require|requires|(?:is|are|be)\s+required|strictly|only|always)\b|[<>!=]=|\u5FC5\u987B|\u5FC5\u9808|\u4E25\u7981|\u7981\u6B62|\u3066\u306F\u306A\u3089\u306A\u3044)/i
  const NORMATIVE_RULE_RE = /(?:\b(?:must|never|shall|cannot|can't|won't|shouldn't|mustn't|forbid|forbids|forbidden|prohibit|prohibits|prohibited|disallow|disallows|disallowed|mandatory|strictly|requires|require|unless)\b|[<>!=]=|\u7EDD\u4E0D|\u4E0D\u5F97|\u4E25\u7981|\u7981\u6B62|\u5FC5\u987B|\u5FC5\u9808|\u9664\u975E|\u3066\u306F\u306A\u3089\u306A\u3044|\u306A\u3044\u9650\u308A)/i
  const CONDITIONAL_GUARD_RE = /(?:\b(?:if|unless|when|whenever|until|except|where|who|whose|whom|provided|assuming)\b|\u9664\u975E|\u306A\u3044\u9650\u308A)/i
  const CAUSAL_BONUS_RE = /\b(?:because|therefore|thus|consequently|hence|prevent|prevents|prevented|causes|caused)\b/i
  const ANAPHORA_START_RE = /^(?:He|She|They|It|This|These|That|Those|Such|His|Her|Their|Its|However)\b/
  const NUMBER_ATOM_RE = /[$\u00A5\uFFE5]\d+(?:\.\d+)?|\b\d+(?:\.\d+)?%?(?=[a-z]{0,4}\b)|\d+(?:\.\d+)?%?(?=[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\u3002\uFF0C\uFF01\uFF1F]|$)/giu
  const CODE_ATOM_RE = /`[^`]+`|_[a-z]\d+\b|\b[a-z]+_[a-z0-9_]+\b|\b[a-z]+[A-Z][A-Za-z0-9]*\b/g

  const APPOSITIVE_RE = new RegExp(',\\s*(?:who|which|where)\\s+([^,.\\x3b!?]{10,130}),', 'g')
  const PUNCT_SPACE_RE = new RegExp('\\s+([,.\\x3b!?])', 'g')

  const BPE_PHRASE_CONTRACTIONS = [
    [/\bdue\s+to\s+the\s+fact\s+that\b/gi, 'because'],
    [/\bin\s+spite\s+of\s+the\s+fact\s+that\b/gi, 'although'],
    [/\bin\s+the\s+event\s+that\b/gi, 'if'],
    [/\bin\s+order\s+to\b/gi, 'to'], [/\bfor\s+the\s+purpose\s+of\b/gi, 'for'], [/\bat\s+this\s+point\s+in\s+time\b/gi, 'now'],
    [/\bwith\s+regard\s+to\b/gi, 'regarding'],
    [/\bin\s+accordance\s+with\b/gi, 'per'],
    [/\bhas\s+the\s+ability\s+to\b/gi, 'can'],
    [/\bis\s+able\s+to\b/gi, 'can']
  ]

  const QUANTIFIER_BLOCK_SET = new Set([
    'no', 'none', 'not', 'neither', 'every', 'each', 'any', 'only', 'few', 'most', 'some', 'all',
    'it', 'this', 'that', 'these', 'those', 'they', 'he', 'she', 'we', 'you', 'i', 'there', 'here', 'however'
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

  function stemWordCached(word, stemCache) {
    if (stemCache && stemCache.has(word)) return stemCache.get(word)
    let res = word
    if (/^[a-z0-9]+$/.test(word)) {
      const wb = root.Waterbrr
      if (wb && wb.pruner && typeof wb.pruner.porterStem === 'function') {
        res = wb.pruner.porterStem(word)
      } else if (word.length > 3) {
        res = word.replace(/(?:ing|ed|es|s)$/, '')
      }
    }
    if (stemCache) stemCache.set(word, res)
    return res
  }

  function bigramDice(a, b) {
    if (!a || !b || a.length < 4 || b.length < 4 || a.length > 32 || b.length > 32 || Math.abs(a.length - b.length) > 3) return 0
    if (a === b) return 1
    if (a.charCodeAt(0) > 127 && b.charCodeAt(0) > 127 && a.at(0) !== b.at(0)) return 0
    const lenA = a.length - 1
    const lenB = b.length - 1
    const used = new Uint8Array(lenB)
    let inter = 0
    let i = 0
    while (i < lenA) {
      const c0 = a.charCodeAt(i)
      const c1 = a.charCodeAt(i + 1)
      let j = 0
      while (j < lenB) {
        if (!used[j] && b.charCodeAt(j) === c0 && b.charCodeAt(j + 1) === c1) {
          used[j] = 1
          inter += 1
          break
        }
        j += 1
      }
      i += 1
    }
    return (2 * inter) / (lenA + lenB)
  }

  function effectiveWordCount(text) {
    if (!text) return 0
    if (text.length > 4096) return 2
    const sw = text.split(/\s+/).filter(Boolean).length
    if (!CJK_TEST_RE.test(text)) return sw
    return sw + Math.ceil((text.match(CJK_COUNT_RE) || new Array()).length * 0.5)
  }

  function isQuestionMarkEnd(str) {
    return Boolean(str && (str.endsWith('?') || str.endsWith('\uFF1F')))
  }

  function pushCjkRunBigrams(runs, out) {
    for (const run of runs) {
      if (run.length === 2 && !CJK_STOP_BIGRAMS.has(run)) {
        out.push({ raw: run, stem: run, canon: run })
      } else if (run.length >= 3) {
        let k = 0
        while (k < run.length - 1) {
          const bg = run.slice(k, k + 2)
          if (!CJK_STOP_BIGRAMS.has(bg)) out.push({ raw: bg, stem: bg, canon: bg })
          k += 1
        }
      }
    }
  }

  function tokenizeStems(text, stemCache) {
    const str = String(text || '')
    const safeStr = str.length > 120 ? str.replace(/\S{65,}/g, ' ') : str
    if (!CJK_TEST_RE.test(safeStr)) {
      const raw = safeStr.toLowerCase().match(UNICODE_WORD_RE) || new Array()
      const out = new Array()
      for (const r of raw) {
        if (!STOPWORDS.has(r)) {
          const st = stemWordCached(r, stemCache)
          const canonBase = CANON_SYNONYMS.get(r) || r
          const canon = canonBase === r ? st : stemWordCached(canonBase, stemCache)
          out.push({ raw: r, stem: st, canon })
        }
      }
      return out
    }
    const out = new Array()
    const nonCjk = safeStr.replace(CJK_COUNT_RE, ' ').toLowerCase().match(UNICODE_WORD_RE) || new Array()
    for (const r of nonCjk) {
      if (!STOPWORDS.has(r)) {
        const st = stemWordCached(r, stemCache)
        out.push({ raw: r, stem: st, canon: st })
      }
    }
    pushCjkRunBigrams(safeStr.match(HAN_RUN_RE) || new Array(), out)
    pushCjkRunBigrams(safeStr.match(KATA_RUN_RE) || new Array(), out)
    if (out.length === 0) pushCjkRunBigrams(safeStr.match(HIRA_RUN_RE) || new Array(), out)
    return out
  }

  function foldStackChunkLines(chunkText) {
    const lines = chunkText.split('\n')
    const len = lines.length
    if (len < 5) return chunkText
    let frameCnt = 0
    let vendorCnt = 0
    let idx = 0
    while (idx < len) {
      const ln = lines.at(idx)
      if (TEST_PASS_LINE_RE.test(ln)) {
        frameCnt += 1
        vendorCnt += 1
      } else if (JS_FRAME_RE.test(ln) || PY_FILE_FRAME_RE.test(ln) || JVM_FRAME_RE.test(ln)) {
        frameCnt += 1
        if (VENDOR_PATH_RE.test(ln)) vendorCnt += 1
      }
      idx += 1
    }
    if (frameCnt < 3 || vendorCnt < 3) return chunkText
    const foldable = new Uint8Array(len)
    let i = 0
    while (i < len) {
      const ln = lines.at(i)
      const tr = ln.trim()
      if (!tr || ERROR_HEADER_RE.test(tr) || isQuestionMarkEnd(tr)) {
        i += 1
        continue
      }
      if (TEST_PASS_LINE_RE.test(ln) || ((JS_FRAME_RE.test(ln) || JVM_FRAME_RE.test(ln)) && VENDOR_PATH_RE.test(ln))) {
        foldable[i] = 1
        i += 1
        continue
      }
      if (PY_FILE_FRAME_RE.test(ln) && VENDOR_PATH_RE.test(ln)) {
        foldable[i] = 1
        if (i + 1 < len && /^\s{4,}\S/.test(lines.at(i + 1)) && !PY_FILE_FRAME_RE.test(lines.at(i + 1)) && !ERROR_HEADER_RE.test(lines.at(i + 1).trim())) {
          foldable[i + 1] = 1
          i += 2
          continue
        }
      }
      i += 1
    }
    const LBRK = String.fromCharCode(91)
    const RBRK = String.fromCharCode(93)
    const out = new Array()
    let cur = 0
    while (cur < len) {
      if (!foldable[cur]) {
        out.push(lines.at(cur))
        cur += 1
        continue
      }
      let end = cur
      while (end < len && foldable[end]) end += 1
      if (end - cur >= 3) {
        out.push(LBRK + '... ' + (end - cur) + ' ' + STACK_FOLD_MARKER + ' ...' + RBRK)
      } else {
        let k = cur
        while (k < end) {
          out.push(lines.at(k))
          k += 1
        }
      }
      cur = end
    }
    return out.join('\n')
  }

  function foldStackAndRunnerFlood(text) {
    if (!text || text.length < 120 || text.includes(STACK_FOLD_MARKER)) return text
    const parts = text.split(FENCE_SPLIT_RE)
    let changed = false
    let p = 0
    while (p < parts.length) {
      const ch = parts.at(p)
      if (!ch.startsWith(FENCE)) {
        const f = foldStackChunkLines(ch)
        if (f !== ch) {
          parts.splice(p, 1, f)
          changed = true
        }
      } else if (!ch.startsWith(SHIELD_OPEN) && ch.endsWith(FENCE) && ch.indexOf('\n') > 2) {
        const nl = ch.indexOf('\n')
        const inner = ch.slice(nl + 1, ch.length - 3).replace(/\r?\n$/, '')
        const fIn = foldStackChunkLines(inner)
        if (fIn !== inner) {
          parts.splice(p, 1, ch.slice(0, nl) + '\n' + fIn + '\n' + FENCE)
          changed = true
        }
      }
      p += 1
    }
    return changed ? parts.join('') : text
  }
  function analyzeInvariants(text) {
    const str = String(text || '')
    const safeStr = str.length > 120 ? str.replace(/\S{65,}/g, ' ') : str
    const nums = (safeStr.match(NUMBER_ATOM_RE) || []).map((x) => x.toLowerCase())
    const codes = (safeStr.match(CODE_ATOM_RE) || []).map((x) => x.toLowerCase())
    const hasNegation = NEGATION_RE.test(safeStr)
    const hasStrictModal = STRICT_MODAL_RE.test(safeStr)
    const isNormativeRule = NORMATIVE_RULE_RE.test(safeStr)
    return { nums, codes, hasNegation, hasStrictModal, isNormativeRule }
  }

  function hasProtectedSpanContent(span, queryItems) {
    if (!span) return false
    if (/\d/.test(span) || /_[a-z]\d+\b/.test(span) || /`/.test(span)) return true
    if (NEGATION_RE.test(span) || STRICT_MODAL_RE.test(span) || CONDITIONAL_GUARD_RE.test(span)) return true
    if (queryItems && queryItems.length > 0) {
      const toks = tokenizeStems(span, null)
      for (const t of toks) {
        for (const q of queryItems) {
          if (t.stem === q.stem || bigramDice(t.raw, q.raw) >= 0.75) return true
        }
      }
    }
    return false
  }

  function stripZeroInfoPreCommaUtr(text, queryItems) {
    const commaIdx = text.indexOf(',')
    if (commaIdx <= 2 || commaIdx > 48) return text
    const pre = text.slice(0, commaIdx).trim()
    const rest = text.slice(commaIdx + 1).trim()
    if (rest.length < 18) return text
    const preWords = pre.split(/\s+/)
    if (preWords.length > 6) return text
    if (/[-_/]/.test(pre) || hasProtectedSpanContent(pre, queryItems)) return text
    let wIdx = 1
    while (wIdx < preWords.length) {
      if (/^\p{Lu}/u.test(preWords[wIdx])) return text
      wIdx += 1
    }
    return rest
  }

  function isRedundantConstraintClone(cand, lockedList, stemCache) {
    if (lockedList.length === 0) return false
    const trimmedCand = stripZeroInfoPreCommaUtr(cand.text, null)
    const candTokens = trimmedCand === cand.text ? cand.tokens : tokenizeStems(trimmedCand, stemCache)
    const candCanon = new Set(candTokens.map((t) => t.canon))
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
    if (!sentText || sentText.length < 30 || sentText.length > 2000 || CJK_TEST_RE.test(sentText) || /^[\p{L}\p{N} _-]{2,32}:\s+\S/u.test(sentText)) {
      return sentText
    }
    let s = sentText
    for (const pair of BPE_PHRASE_CONTRACTIONS) {
      s = s.replace(pair.at(0), pair.at(1))
    }
    s = s.replace(/\s*\(([^()]{8,140})\)/g, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ''
    })
    s = s.replace(APPOSITIVE_RE, (full, inner) => {
      return hasProtectedSpanContent(inner, queryItems) ? full : ''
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

  function isSafe5PrimeUtr(utrWords, queryItems) {
    if (utrWords.length === 0) return true
    if (utrWords.length > 7) return false
    const lastUtr = utrWords.at(-1)
    if (!lastUtr.endsWith(',') && !/^(?:that|que|dass)$/i.test(lastUtr)) return false
    const utrStr = utrWords.join(' ')
    if (/[-_/:]/.test(utrStr)) return false
    if (hasProtectedSpanContent(utrStr, queryItems)) return false
    let k = 1
    while (k < utrWords.length) {
      const bare = utrWords[k].replace(/^[,("']+/, '')
      if (/^\p{Lu}/u.test(bare)) return false
      k += 1
    }
    return true
  }

  function findConservedMotif(sA, sB, queryItems) {
    if (!sA || !sB || CJK_TEST_RE.test(sA) || CJK_TEST_RE.test(sB)) return null
    if (sA.endsWith('?') || sB.endsWith('?') || sA.includes(':') || sB.includes(':')) return null
    if (/^(?:[-*+#`\[]|_[a-z]\d+)/.test(sA) || /^(?:[-*+#`\[]|_[a-z]\d+)/.test(sB)) return null
    if (/,\s+(?:and|but|or)\s+/i.test(sA) || /,\s+(?:and|but|or)\s+/i.test(sB)) return null

    const wA = sA.trim().split(/\s+/)
    const wB = sB.trim().split(/\s+/)
    if (wA.length < 6 || wB.length < 6 || wA.length > 42 || wB.length > 42) return null

    const maxOffA = Math.min(7, wA.length - 5)
    const maxOffB = Math.min(7, wB.length - 5)

    let offA = 0
    while (offA <= maxOffA) {
      if (isSafe5PrimeUtr(wA.slice(0, offA), queryItems)) {
        const startCleanA = wA[offA].toLowerCase().replace(/^[,("']+|[,."')]+$/g, '')
        if (!QUANTIFIER_BLOCK_SET.has(startCleanA) && !NORMATIVE_RULE_RE.test(startCleanA)) {
          let offB = 0
          while (offB <= maxOffB) {
            const startCleanB = wB[offB].toLowerCase().replace(/^[,("']+|[,."')]+$/g, '')
            if (startCleanA === startCleanB && isSafe5PrimeUtr(wB.slice(0, offB), queryItems)) {
              let len = 0
              const limit = Math.min(8, wA.length - offA - 2, wB.length - offB - 2)
              while (len < limit) {
                const tokA = wA[offA + len].toLowerCase().replace(/[,]/g, '')
                const tokB = wB[offB + len].toLowerCase().replace(/[,]/g, '')
                if (tokA !== tokB || NORMATIVE_RULE_RE.test(tokA)) break
                len += 1
              }
              if (len >= 3) {
                const motifSlice = wA.slice(offA, offA + len).map((w) => w.replace(/[,]/g, ''))
                const contentCnt = motifSlice.filter((w) => !STOPWORDS.has(w.toLowerCase())).length
                const stripped = /^(?:the|a|an)$/i.test(motifSlice.at(0)) && motifSlice.length >= 4
                  ? motifSlice.slice(1)
                  : motifSlice
                const headerStr = stripped.join(' ')
                if (contentCnt >= 2 && headerStr.length >= 12) {
                  return {
                    motifLower: motifSlice.map((w) => w.toLowerCase()).join(' '),
                    motifLen: len,
                    header: headerStr,
                    predA: wA.slice(offA + len).join(' ').replace(/[.!]+$/, ''),
                    predB: wB.slice(offB + len).join(' ').replace(/[.!]+$/, '')
                  }
                }
              }
            }
            offB += 1
          }
        }
      }
      offA += 1
    }
    return null
  }

  function matchSentenceToMotif(sent, motifLower, motifLen, queryItems) {
    if (!sent || sent.endsWith('?') || sent.includes(':') || /,\s+(?:and|but|or)\s+/i.test(sent)) return null
    const words = sent.trim().split(/\s+/)
    if (words.length < motifLen + 2 || words.length > 42) return null
    const maxOff = Math.min(7, words.length - motifLen - 2)
    let off = 0
    while (off <= maxOff) {
      const candSlice = words.slice(off, off + motifLen).map((w) => w.toLowerCase().replace(/[,]/g, '')).join(' ')
      if (candSlice === motifLower && isSafe5PrimeUtr(words.slice(0, off), queryItems)) {
        return words.slice(off + motifLen).join(' ').replace(/[.!]+$/, '')
      }
      off += 1
    }
    return null
  }

  function factorPolycistronicOperons(sentStrings, queryItems) {
    if (!Array.isArray(sentStrings) || sentStrings.length < 2) return sentStrings
    const qList = queryItems || []
    const out = []
    let i = 0
    const n = sentStrings.length
    while (i < n) {
      if (i + 1 >= n) {
        out.push(sentStrings[i])
        i += 1
        continue
      }
      const match = findConservedMotif(sentStrings[i], sentStrings[i + 1], qList)
      if (!match) {
        out.push(sentStrings[i])
        i += 1
        continue
      }

      const preds = [match.predA, match.predB]
      const origGroup = [sentStrings[i], sentStrings[i + 1]]
      let j = i + 2
      while (j < n) {
        const extraPred = matchSentenceToMotif(sentStrings[j], match.motifLower, match.motifLen, qList)
        if (extraPred) {
          preds.push(extraPred)
          origGroup.push(sentStrings[j])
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
      for (const st of bs.uniqStems) uniq.add(st)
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
    if (CJK_TEST_RE.test(qText)) return qText.trim()
    let q = qText
    for (const pair of BPE_PHRASE_CONTRACTIONS) {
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
    const cleanedInput = shieldedText.length > 32000 || !router
      ? shieldedText
      : router.sanitizeAttentionSinks(shieldedText)

    const chunks = cleanedInput.split(FENCE_SPLIT_RE)
    const records = []
    let currentHeading = ''
    let inBiblio = false
    let strippedChrome = cleanedInput !== shieldedText
    let hasHugeBlob = false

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
        if (!rawLine) continue
        if (rawLine.length > 4096) {
          hasHugeBlob = true
          records.push({ type: 'sent', text: rawLine, heading: currentHeading })
          continue
        }

        const withoutWikiLead = rawLine.replace(WIKI_LEAD_PREFIX_RE, '')
        const withoutCites = withoutWikiLead.replace(CITE_INLINE_RE, '')
        if (withoutCites !== rawLine) strippedChrome = true
        const line = withoutCites.replace(/[ \t]+/g, ' ').trim()
        if (!line) continue

        if (WEB_FOOTER_EXACT_RE.test(line) || CITATION_RETRIEVED_RE.test(line)) {
          strippedChrome = true
          continue
        }
        if (BIBLIO_HEAD_RE.test(line)) {
          inBiblio = true
          strippedChrome = true
          continue
        }
        if (inBiblio) {
          const isTrailingQ = lIdx >= lines.length - 2 && line.length <= 420 && (isQuestionMarkEnd(line) || QUERY_LEAD_RE.test(line))
          if (isTrailingQ) records.push({ type: 'sent', text: line, heading: '' })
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
        const parts = dotSafe.split(/(?<=[.!?])\s+|(?<=[\u3002\uFF01\uFF1F])\s*/)
        for (const p of parts) {
          const restored = p.replace(DOT_RESTORE_RE, '.').trim()
          if (restored) records.push({ type: 'sent', text: restored, heading: currentHeading })
        }
      }
    }

    const sents = records.filter((r) => r.type === 'sent')
    const totalWords = sents.reduce((acc, s) => acc + effectiveWordCount(s.text), 0)
    const cjkCharsInDoc = CJK_TEST_RE.test(cleanedInput) ? (cleanedInput.match(CJK_COUNT_RE) || new Array()).length : 0
    if (!strippedChrome && !hasHugeBlob && (sents.length < 5 || totalWords < 55 || (cjkCharsInDoc > 0 && cjkCharsInDoc < 240))) {
      return null
    }
    if (sents.length < 2) return null

    const queryRecords = new Array()
    const lastIdx = sents.length - 1
    const sLast = sents.at(lastIdx)
    if (sLast.text.length <= 500 && (isQuestionMarkEnd(sLast.text) || (effectiveWordCount(sLast.text) <= 42 && QUERY_LEAD_RE.test(sLast.text)))) {
      sLast.isQuery = true
      queryRecords.push(sLast)
    }
    if (lastIdx >= 1) {
      const sPrev = sents.at(lastIdx - 1)
      if (sPrev.text.length <= 500 && isQuestionMarkEnd(sPrev.text) && effectiveWordCount(sPrev.text) <= 40) {
        sPrev.isQuery = true
        queryRecords.push(sPrev)
      }
    }
    const sFirst = sents.at(0)
    if (queryRecords.length === 0 && !sFirst.isQuery && sFirst.text.length <= 500 && (isQuestionMarkEnd(sFirst.text) || (effectiveWordCount(sFirst.text) <= 35 && QUERY_LEAD_RE.test(sFirst.text)))) {
      sFirst.isQuery = true
      queryRecords.push(sFirst)
    }
    if (queryHint) {
      queryRecords.push({ text: queryHint })
    }
    const bodySents = sents.filter((s) => !s.isQuery)
    const nBody = bodySents.length
    if (nBody === 0) return null
    if (nBody < 3 && !strippedChrome) return null

    const stemCache = new Map()
    const df = new Map()
    const bodyVocab = new Map()
    const headingTokenCache = new Map()

    for (const bs of bodySents) {
      bs.tokens = tokenizeStems(bs.text, stemCache)
      bs.uniqStems = Array.from(new Set(bs.tokens.map((t) => t.stem)))
      if (bs.heading) {
        if (!headingTokenCache.has(bs.heading)) {
          headingTokenCache.set(bs.heading, tokenizeStems(bs.heading, stemCache))
        }
        bs.headingTokens = headingTokenCache.get(bs.heading)
      } else {
        bs.headingTokens = []
      }
      bs.inv = analyzeInvariants(bs.text)
      bs.estTok = bs.text.length > 4096 ? 1024 : Math.max(2, Math.ceil(bs.text.length / 4))
      for (const st of bs.uniqStems) {
        df.set(st, (df.get(st) || 0) + 1)
      }
      for (const t of bs.tokens) {
        if (!bodyVocab.has(t.raw)) bodyVocab.set(t.raw, t.stem)
      }
      for (const ht of bs.headingTokens) {
        if (!bodyVocab.has(ht.raw)) bodyVocab.set(ht.raw, ht.stem)
      }
    }

    const candQMap = new Map()
    for (const qr of queryRecords) {
      for (const tok of tokenizeStems(qr.text, stemCache)) {
        if (!candQMap.has(tok.stem)) candQMap.set(tok.stem, tok)
      }
    }
    const rawCands = Array.from(candQMap.values())
    const activeQ = []
    const rawWordToQIndices = new Map()

    let qIdx = 0
    while (qIdx < rawCands.length) {
      const qt = rawCands[qIdx]
      qIdx += 1
      const matchedRaws = []
      let maxDocFreq = 0
      for (const [wRaw, wStem] of bodyVocab.entries()) {
        if (wStem === qt.stem || bigramDice(wRaw, qt.raw) >= 0.75) {
          matchedRaws.push(wRaw)
          const f = df.get(wStem) || 0
          if (f > maxDocFreq) maxDocFreq = f
        }
      }
      if (matchedRaws.length > 0 && (nBody < 8 || maxDocFreq <= nBody * 0.85)) {
        const activeIdx = activeQ.length
        const effDf = Math.max(1, maxDocFreq)
        const qIdf = Math.max(0.45, Math.log(1 + (nBody - effDf + 0.5) / (effDf + 0.5)))
        activeQ.push({ raw: qt.raw, stem: qt.stem, idf: qIdf })
        for (const mr of matchedRaws) {
          if (!rawWordToQIndices.has(mr)) rawWordToQIndices.set(mr, [])
          rawWordToQIndices.get(mr).push(activeIdx)
        }
      }
    }

    for (const bs of bodySents) {
      const bSet = new Set()
      for (const bt of bs.tokens) {
        const hits = rawWordToQIndices.get(bt.raw)
        if (hits) {
          for (const h of hits) bSet.add(h)
        }
      }
      const hSet = new Set()
      for (const ht of bs.headingTokens) {
        const hits = rawWordToQIndices.get(ht.raw)
        if (hits) {
          for (const h of hits) hSet.add(h)
        }
      }
      bs.bodyQHits = Array.from(bSet)
      bs.headQHits = Array.from(hSet)
      bs.hasAnyQHit = bs.bodyQHits.length > 0 || bs.headQHits.length > 0
      bs.causalBonus = CAUSAL_BONUS_RE.test(bs.text) ? 0.45 : 0
      bs.kvBonus = /^[\p{L}\p{N} _-]{2,30}:\s+\S/u.test(bs.text) ? 0.55 : 0
    }

    const idfOf = (st) => {
      const f = df.get(st) || 1
      return Math.log(1 + (nBody - f + 0.5) / (f + 0.5))
    }

    const { lambda, maxCap } = computeSpectralBudget(bodySents, mode, optRatio)
    const isBroadQuery = activeQ.length <= 1 || mode === 'safe'

    const coveredStems = new Set()
    const coveredQ = new Set()
    const coveredHeadings = new Set()
    const lockedSents = []
    let keptCount = 0

    const recordSentenceCoverage = (sentObj) => {
      for (const st of sentObj.uniqStems) coveredStems.add(st)
      for (const qi of sentObj.bodyQHits) coveredQ.add(qi)
      if (sentObj.heading) {
        coveredHeadings.add(sentObj.heading)
        for (const qi of sentObj.headQHits) coveredQ.add(qi)
      }
    }

    const rawQueryStr = queryRecords.map((q) => q.text || '').join(' ')
    const asksHistorical = /\b(?:deprecated|obsolete|historical|legacy|20\d\d\s+draft|old\s+draft)\b/i.test(rawQueryStr)
    for (const bs of bodySents) {
      const isQuotedBlock = /^\s*>/.test(bs.text)
      if (isQuotedBlock && !asksHistorical && /\b(?:deprecated|obsolete|superseded|do\s+not\s+use)\b/i.test(bs.text)) {
        bs.tokens = []
        bs.uniqStems = []
        bs.hasAnyQHit = false
        bs.isDeprecatedDrop = true
        continue
      }
      const hardRule = bs.inv.isNormativeRule || bs.inv.hasStrictModal || (bs.inv.hasNegation && (isBroadQuery || bs.hasAnyQHit || bs.inv.nums.length > 0))
      if (!hardRule || isQuotedBlock) continue
      if (mode !== 'safe' && isRedundantConstraintClone(bs, lockedSents, stemCache)) {
        bs.isDroppedClone = true
        continue
      }
      bs.locked = true
      bs.keep = true
      lockedSents.push(bs)
      keptCount += 1
      recordSentenceCoverage(bs)
    }

    const allowPureCoverage = (queryRecords.length === 0 || (activeQ.length === 0 && lockedSents.length === 0)) || mode === 'safe'

    while (keptCount < maxCap) {
      let bestSent = null
      let bestGain = 0

      for (const bs of bodySents) {
        if (bs.keep) continue
        if (!allowPureCoverage && !bs.hasAnyQHit) continue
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
        for (const qi of bs.bodyQHits) {
          const qt = activeQ[qi]
          const boost = coveredQ.has(qi) ? 0.55 : 1.85
          beaconGain += qt.idf * 2.6 * boost
        }
        if (bs.heading && !coveredHeadings.has(bs.heading)) {
          for (const qi of bs.headQHits) {
            if (!coveredQ.has(qi)) {
              const qt = activeQ[qi]
              beaconGain += qt.idf * 0.85
            }
          }
        }

        if (!allowPureCoverage && beaconGain <= 0) continue

        const covWeight = activeQ.length > 0 ? 0.42 : 1.15
        const costPenalty = (lambda * bs.estTok) / 8
        const gain = beaconGain + covWeight * (novelIdf / Math.sqrt(Math.max(3, bs.uniqStems.length))) + bs.causalBonus + bs.kvBonus - costPenalty

        if (gain > bestGain) {
          bestGain = gain
          bestSent = bs
        }
      }

      if (!bestSent || bestGain <= 0.08) break
      bestSent.keep = true
      keptCount += 1
      recordSentenceCoverage(bestSent)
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

    if (queryRecords.length > 0 && nBody >= 5) {
      const bridgeDfCap = Math.max(3, Math.floor(nBody * 0.08))
      const rareTechRe = /(?:[A-Za-z]+[-_]\w+|\w*\d+\w*|[A-Z]{2,})/
      const properMidRe = /^[A-Z][a-z]{3,}$/
      const entityKeyOf = (rw, isTech) => (isTech ? rw.toLowerCase() : ('st:' + stemWordCached(rw)))
      const entityDf = new Map()
      for (const s of bodySents) {
        if (s.isDeprecatedDrop) continue
        const seenEnts = new Set()
        const rawWords = s.text.match(/[A-Za-z\d_-]{3,}/g) || []
        let wPos = -1
        while ((wPos += 1) < rawWords.length) {
          const rw = rawWords.at(wPos)
          const isTech = rareTechRe.test(rw)
          const isProp = !isTech && wPos > 0 && properMidRe.test(rw)
          if (isTech || isProp) {
            seenEnts.add(entityKeyOf(rw, isTech))
          }
        }
        for (const ek of seenEnts) {
          entityDf.set(ek, (entityDf.get(ek) || 0) + 1)
        }
      }
      const seedBridges = new Set()
      for (const s of bodySents) {
        if (!s.keep || !s.hasAnyQHit) continue
        const rawWords = s.text.match(/[A-Za-z\d_-]{3,}/g) || []
        let wPos = -1
        while ((wPos += 1) < rawWords.length) {
          const rw = rawWords.at(wPos)
          const isTech = rareTechRe.test(rw)
          const isProp = !isTech && wPos > 0 && properMidRe.test(rw)
          if (!isTech && !isProp) continue
          const ek = entityKeyOf(rw, isTech)
          const freq = entityDf.get(ek) || 0
          if (freq >= 2 && freq <= bridgeDfCap) seedBridges.add(ek)
        }
      }
      if (seedBridges.size > 0) {
        let rescued = 0
        for (const cand of bodySents) {
          if (cand.keep || cand.isDroppedClone || cand.isDeprecatedDrop || rescued >= 2) continue
          if (cand.inv.nums.length === 0 && cand.inv.codes.length === 0 && !cand.inv.hasNegation) continue
          const cRaw = cand.text.match(/[A-Za-z\d_-]{3,}/g) || []
          let hitBridge = false
          let cPos = -1
          while ((cPos += 1) < cRaw.length) {
            const cw = cRaw.at(cPos)
            const cTech = rareTechRe.test(cw)
            const cProp = !cTech && cPos > 0 && properMidRe.test(cw)
            if ((cTech || cProp) && seedBridges.has(entityKeyOf(cw, cTech))) {
              hitBridge = true
              break
            }
          }
          if (hitBridge) {
            cand.keep = true
            rescued += 1
          }
        }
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
      const factored = mode === 'safe' ? curPara : factorPolycistronicOperons(curPara, activeQ)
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
          const statusParenRe = /\((?:DEPRECATED|OBSOLETE|SUPERSEDED|DO NOT USE|REQUIRED|MANDATORY|EXPERIMENTAL|DRAFT)[^)]*\)/gi
          const savedParens = []
          const maskedSent = mode === 'safe'
            ? rec.text
            : rec.text.replace(statusParenRe, (m) => {
              const tok = 'WBSTATPAREN' + savedParens.length + 'END'
              savedParens.push(m)
              return tok
            })
          const rawTight = mode === 'safe'
            ? maskedSent
            : exciseInternalIES(maskedSent, rec.inv, Boolean(rec.locked), activeQ)
          const tightened = savedParens.length > 0
            ? rawTight.replace(/WBSTATPAREN(\d+)END/g, (_m, d) => savedParens.at(Number(d)) || '')
            : rawTight
          if (/^[\p{L}\p{N} _-]{2,30}:\s+\S/u.test(tightened) || tightened.startsWith('- ')) {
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

  function shieldUnfencedToonBlocks(text) {
    const LBRK = String.fromCharCode(91)
    const parts = text.split(FENCE_SPLIT_RE)
    let pIdx = 0
    while (pIdx < parts.length) {
      const chunk = parts.at(pIdx)
      if (!chunk.startsWith(FENCE)) {
        const lines = chunk.split('\n')
        const n = lines.length
        const out = new Array()
        let i = 0
        while (i < n) {
          const ti = lines.at(i).trim()
          const isExactStatsLn = (s) => s.startsWith(LBRK + 'Exact dataset stats') || s.startsWith(LBRK + 'Exact stats across all ')
          if (ti.startsWith(LBRK + 'Envelope meta:') || TOON_HDR_LINE_RE.test(ti)) {
            let j = i + 1
            let lastJ = i
            while (j < n) {
              const tj = lines.at(j).trim()
              if (!tj) {
                if (j + 1 < n && (isExactStatsLn(lines.at(j + 1).trim()) || TOON_HDR_LINE_RE.test(lines.at(j + 1).trim()))) {
                  j += 1
                  continue
                }
                break
              }
              if (isExactStatsLn(tj)) {
                lastJ = j
                j += 1
                if (j < n && TOON_HDR_LINE_RE.test(lines.at(j).trim())) continue
                break
              }
              if (TOON_HDR_LINE_RE.test(tj) || (!isQuestionMarkEnd(tj) && (tj.includes(',') || /^\S+$/.test(tj)))) {
                lastJ = j
                j += 1
              } else {
                break
              }
            }
            out.push(SHIELD_OPEN)
            let k = i
            while (k <= lastJ) {
              out.push(lines.at(k))
              k += 1
            }
            out.push(FENCE)
            i = lastJ + 1
            continue
          }
          out.push(lines.at(i))
          i += 1
        }
        parts.splice(pIdx, 1, out.join('\n'))
      }
      pIdx += 1
    }
    return parts.join('')
  }
  function countCsvCols(line) {
    if (!line || !line.includes(',') || line.includes('\t')) return 0
    const t = line.trim()
    if (!t || t.startsWith('|') || t.startsWith('[') || t.startsWith('{') || t.startsWith('//') || t.startsWith('#')) return 0
    if (isQuestionMarkEnd(t) || /[.!]$/.test(t)) return 0
    let cols = 1
    let inQ = false
    let i = 0
    while (i < t.length) {
      const ch = t.charAt(i)
      if (ch === '"') {
        inQ = !inQ
      } else if (ch === ',' && !inQ) {
        cols += 1
      }
      i += 1
    }
    return inQ ? 0 : cols
  }

  function shieldStructuredDataSpans(text) {
    const parts = text.split(FENCE_SPLIT_RE)
    let pIdx = 0
    while (pIdx < parts.length) {
      const chunk = parts.at(pIdx)
      if (chunk && !chunk.startsWith(FENCE)) {
        const lines = chunk.split('\n')
        const n = lines.length
        const out = new Array()
        let i = 0
        while (i < n) {
          const rawLn = lines.at(i)
          const ln = rawLn.trim()
          const cols = countCsvCols(ln)
          if (cols >= 3 && i + 2 < n) {
            let j = i + 1
            while (j < n) {
              if (countCsvCols(lines.at(j).trim()) !== cols) break
              j += 1
            }
            if (j - i >= 3) {
              out.push(SHIELD_OPEN)
              let k = i
              while (k < j) {
                out.push(lines.at(k))
                k += 1
              }
              out.push(FENCE)
              i = j
              continue
            }
          }
          if (ln.startsWith('{') && ln.endsWith('}') && ln.includes(':') && i + 2 < n) {
            let j = i + 1
            while (j < n) {
              const row = lines.at(j).trim()
              if (!row.startsWith('{') || !row.endsWith('}') || !row.includes(':')) break
              j += 1
            }
            if (j - i >= 3) {
              out.push(SHIELD_OPEN)
              let k = i
              while (k < j) {
                out.push(lines.at(k))
                k += 1
              }
              out.push(FENCE)
              i = j
              continue
            }
          }
          out.push(rawLn)
          i += 1
        }
        parts.splice(pIdx, 1, out.join('\n'))
      }
      pIdx += 1
    }
    return parts.join('')
  }
  function partitionAndShield(normText, includeStructured) {
    const router = root.Waterbrr && root.Waterbrr.router
    if (!router) return { text: normText, hasLogsBlock: false }
    if (normText.length > 32000 && !normText.includes(FENCE)) {
      return { text: normText, hasLogsBlock: false }
    }
    const baseText = includeStructured ? shieldStructuredDataSpans(shieldUnfencedToonBlocks(normText)) : normText
    const blocks = router.partitionPrompt(baseText)
    if (blocks.length === 0) return { text: baseText, hasLogsBlock: false }
    let hasLogsBlock = false
    const out = new Array()
    for (const b of blocks) {
      if (b.type === 'logs') hasLogsBlock = true
      const keepOpen = b.type === 'prose' || (!includeStructured && b.type === 'structured')
      if (keepOpen || b.text.startsWith(FENCE)) {
        out.push(b.text)
      } else {
        out.push(SHIELD_OPEN + '\n' + b.text + '\n' + FENCE)
      }
    }
    return { text: out.join('\n'), hasLogsBlock }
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
    if (normRaw.includes('routine log lines habituated') || normRaw.includes('"_habituated_routine_items"') || normRaw.includes(STACK_FOLD_MARKER)) {
      return { text: rawInput, savedTokens: 0 }
    }
    const stackFolded = foldStackAndRunnerFlood(normRaw)
    if (stackFolded !== normRaw) {
      const stSaved = Math.max(0, beforeTok - estimateTok(stackFolded))
      if (stSaved >= 5) return { text: stackFolded, savedTokens: stSaved }
    }

    if (hasTransformativeIntent(normRaw)) {
      const clean = normRaw.replace(/[\u200B-\u200F\uFEFF]/g, '').replace(/\n{3,}/g, '\n\n')
      const saved = Math.max(0, beforeTok - estimateTok(clean))
      return saved >= 8 ? { text: clean, savedTokens: saved } : { text: rawInput, savedTokens: 0 }
    }

    const alreadyHasToon = TOON_ANY_RE.test(normRaw)
    const wb = root.Waterbrr
    let working = normRaw
    let cmChanged = false
    if (wb && wb.chromamorph && typeof wb.chromamorph.transcodeInPrompt === 'function') {
      const cmRes = wb.chromamorph.transcodeInPrompt(working, { shieldTag: SHIELD_TAG })
      if (cmRes && cmRes.changed) {
        working = cmRes.text
        cmChanged = true
      }
    }
    const postRoute = partitionAndShield(working, true)
    working = postRoute.text
    const hasLogsBlock = postRoute.hasLogsBlock

    const trimmedRaw = normRaw.trim()
    const isWholeJson = !cmChanged && ((trimmedRaw.startsWith('[') && trimmedRaw.endsWith(']')) || (trimmedRaw.startsWith('{') && trimmedRaw.endsWith('}')))

    if ((hasLogsBlock || isWholeJson) && typeof legacyPruneFn === 'function') {
      const probe = legacyPruneFn(normRaw, extraOpts)
      const probeText = typeof probe === 'string' ? probe : (probe && (probe.text || probe.pruned || ''))
      if (probeText && (probeText.includes('_habituated_routine_items') || probeText.includes('routine log lines habituated'))) {
        const cleanHab = unwrapShields(probeText)
        const habSaved = Math.max(0, beforeTok - estimateTok(cleanHab))
        if (habSaved >= 5) return { text: cleanHab, savedTokens: habSaved }
      }
    }

    const router = wb && wb.router
    const hasSubstantialCjk = CJK_TEST_RE.test(normRaw) && (normRaw.match(CJK_COUNT_RE) || new Array()).length >= 240
    if (!cmChanged && !hasSubstantialCjk && router && router.shouldShortCircuitCap(normRaw)) {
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

    if (normRaw.length < 400 && typeof legacyPruneFn === 'function') {
      const fallback = legacyPruneFn(working, extraOpts)
      const fbText = typeof fallback === 'string' ? fallback : (fallback && fallback.text)
      if (fbText) {
        const cleanFb = unwrapShields(fbText)
        const fbSaved = beforeTok - estimateTok(cleanFb)
        if (fbSaved > 0) return { text: cleanFb, savedTokens: fbSaved }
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

void function attachHabitatBridgeV14(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.submodOperon || typeof wb.submodOperon.compressPrompt !== 'function' || wb.submodOperon.wbHabitatBridgeV14) {
    return
  }
  wb.submodOperon.wbHabitatBridgeV14 = true

  const HAB_STOP = new Set([
    'what','which','who','whom','whose','where','when','why','how','were','was','are','been','being',
    'have','has','had','does','did','the','and','for','with','from','that','this','these','those',
    'into','onto','upon','over','under','between','both','same','other','more','most','some','such',
    'than','also','only','question','answer','kind','type','name','named','called','known'
  ])
  const TITLE_BLOCK_RE = /^([A-Z0-9"'][^\n:]{1,80}):\s+([\s\S]+)$/
  const ANAPHORA_LEAD_RE = /^(?:He|She|It|They|His|Her|Its|Their|This|That|These|Those|The\s+(?:film|movie|book|novel|album|song|band|series|show|company|city|town|team|club|school|university|building|station|river|island|park|award|treaty|act|war|game))\b/

  const tokEst = (s) => (wb.tokenizer && typeof wb.tokenizer.estimateTokens === 'function'
    ? wb.tokenizer.estimateTokens(s)
    : Math.ceil(String(s || '').length / 4))

  function compressMultiDocHabitats(raw, opts) {
    const mode = opts && typeof opts.mode === 'string' ? opts.mode.toLowerCase() : 'balanced'
    if (mode === 'safe' || typeof raw !== 'string') return null
    const blocks = raw.trim().split(/\n{2,}/)
    if (blocks.length < 5) return null

    const lastBlock = blocks.at(-1).trim()
    if (!lastBlock.includes('?')) return null

    const habitats = []
    let bIdx = -1
    while ((bIdx += 1) < blocks.length - 1) {
      const blk = blocks.at(bIdx).trim()
      const m = blk.match(TITLE_BLOCK_RE)
      if (!m) continue
      const rawTitle = m.at(1).trim()
      const body = m.at(2).trim()
      const cleanTitle = rawTitle.replace(/\s*\([^)]*\)\s*/g, '').trim()
      const cleanLow = cleanTitle.toLowerCase()
      const titleWords = (cleanLow.match(/[a-z\d]{3,}/g) || []).filter((w) => !HAB_STOP.has(w))
      habitats.push({
        idx: bIdx,
        fullBlock: blk,
        rawTitle,
        cleanTitle,
        cleanLow,
        titleWords,
        body,
        bodyLow: body.toLowerCase(),
        hop1Score: 0,
        isHop1: false,
        isHop2: false
      })
    }

    if (habitats.length < 4 || habitats.length < blocks.length - 2) return null

    const META_LABEL_RE = /^(?:context|background|system|role|task|goal|objective|constraint|constraints|rule|rules|step|steps|requirement|requirements|instruction|instructions|note|notes|warning|input|output|format|example|examples|user|assistant|human|prompt|guideline|guidelines|policy|criteria)(?:\s*#?\d+)?$/i
    const IMPERATIVE_RE = /\b(?:you\s+must|you\s+should|do\s+not|don't|must\s+not|shall\s+not|never\s+use|always\s+use|ensure\s+that|make\s+sure)\b|```/i

    let metaTitleCnt = 0
    let totalBodyChars = 0
    for (const h of habitats) {
      if (META_LABEL_RE.test(h.cleanTitle)) metaTitleCnt += 1
      if (IMPERATIVE_RE.test(h.body)) h.isDirectiveLocked = true
      totalBodyChars += h.body.length
    }
    const meanBodyChars = totalBodyChars / habitats.length
    if (metaTitleCnt >= 2 || meanBodyChars < 130) return null

    const RE_META_CHARS = new RegExp('[.*+?^\\x24{}()|[\\]\\\\]', 'g')
    const escHabRe = (s) => String(s || '').replace(RE_META_CHARS, (m) => '\\' + m)
    const hasBoundPhrase = (hay, needle) => {
      if (!hay || !needle) return false
      return new RegExp('(?<![a-z\\d])' + escHabRe(needle) + '(?![a-z\\d])').test(hay)
    }
    const habStem = (w) => {
      if (wb && wb.pruner && typeof wb.pruner.porterStem === 'function') {
        return wb.pruner.porterStem(w)
      }
      if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3)
      if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y'
      if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2)
      if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
      return w
    }

    const qLow = lastBlock.toLowerCase()
    const qTerms = Array.from(new Set((qLow.match(/[a-z\d]{3,}/g) || []).filter((w) => !HAB_STOP.has(w))))
    if (qTerms.length === 0) return null
    const qStemMap = new Map()
    const qStemSet = new Set()
    const qPrefixReMap = new Map()
    for (const qt of qTerms) {
      const qs = habStem(qt)
      qStemMap.set(qt, qs)
      qStemSet.add(qs)
      if (qt.length >= 5) {
        qPrefixReMap.set(qt, new RegExp('(?<![a-z\\d])' + escHabRe(qt) + '[a-z]{1,4}(?![a-z\\d])'))
      }
    }

    for (const h of habitats) {
      const allWords = (h.cleanLow + ' ' + h.bodyLow).match(/[a-z\d]+/g) || []
      const bodyWords = h.bodyLow.match(/[a-z\d]+/g) || []
      h.allWordSet = new Set(allWords)
      h.allStemSet = new Set(allWords.map(habStem))
      h.bodyWordSet = new Set(bodyWords)
      h.bodyStemSet = new Set(bodyWords.map(habStem))
    }

    const matchesHabBody = (h, qt) => {
      const qs = qStemMap.get(qt)
      if (h.bodyWordSet.has(qt) || h.bodyStemSet.has(qs)) return true
      const pRe = qPrefixReMap.get(qt)
      return Boolean(pRe && pRe.test(h.bodyLow))
    }

    const matchesHabAny = (h, qt) => {
      const qs = qStemMap.get(qt)
      if (h.allWordSet.has(qt) || h.allStemSet.has(qs)) return true
      const pRe = qPrefixReMap.get(qt)
      return Boolean(pRe && (pRe.test(h.bodyLow) || pRe.test(h.cleanLow)))
    }

    const termDocFreq = new Map()
    for (const qt of qTerms) {
      let dfCnt = 0
      for (const h of habitats) {
        if (matchesHabAny(h, qt)) dfCnt += 1
      }
      termDocFreq.set(qt, Math.max(1, dfCnt))
    }

    for (const h of habitats) {
      let sc = 0
      if (h.cleanLow.length >= 3 && hasBoundPhrase(qLow, h.cleanLow)) {
        sc += 12
      } else if (h.titleWords.length > 0) {
        const hitTw = h.titleWords.filter((tw) => qTerms.includes(tw) || qStemSet.has(habStem(tw))).length
        if (hitTw > 0) sc += (hitTw / h.titleWords.length) * 6
      }
      for (const qt of qTerms) {
        if (matchesHabBody(h, qt)) {
          const idfW = 1 + Math.log((habitats.length + 1) / (termDocFreq.get(qt) || 1))
          sc += idfW
        }
      }
      h.hop1Score = sc
    }

    const sortedH1 = habitats.slice().sort((a, b) => b.hop1Score - a.hop1Score)
    const topScore = sortedH1.at(0).hop1Score
    if (topScore <= 0) return null

    let hop1Count = 0
    for (const cand of sortedH1) {
      if (cand.hop1Score >= 10 || (hop1Count < 2 && cand.hop1Score >= topScore * 0.58)) {
        cand.isHop1 = true
        hop1Count += 1
      }
      if (hop1Count >= 3) break
    }

    const hop1CorpusLow = habitats
      .filter((h) => h.isHop1)
      .map((h) => h.rawTitle.toLowerCase() + ' ' + h.bodyLow)
      .join(' ')
    const hop1Words = hop1CorpusLow.match(/[a-z\d]+/g) || []
    const hop1WordSet = new Set(hop1Words)
    const hop1StemSet = new Set(hop1Words.map(habStem))

    const bridgeCands = []
    for (const h of habitats) {
      if (h.isHop1) continue
      let bSc = 0
      if (h.cleanLow.length >= 4 && hasBoundPhrase(hop1CorpusLow, h.cleanLow)) {
        bSc += 10 + Math.min(6, h.cleanLow.length * 0.25)
      } else if (h.titleWords.length >= 2 && h.titleWords.every((tw) => hop1WordSet.has(tw) || hop1StemSet.has(habStem(tw)))) {
        bSc += 7
      }
      if (bSc > 0) {
        bSc += h.hop1Score * 0.5
        bridgeCands.push({ h, bSc })
      }
    }
    bridgeCands.sort((a, b) => b.bSc - a.bSc)
    const maxBridges = mode === 'max' ? 2 : 3
    let bAdded = 0
    for (const bc of bridgeCands) {
      if (bAdded >= maxBridges) break
      bc.h.isHop2 = true
      bAdded += 1
    }

    const activeTotal = habitats.filter((h) => h.isHop1 || h.isHop2).length
    if (activeTotal < 2) {
      for (const cand of sortedH1) {
        if (!cand.isHop1 && !cand.isHop2) {
          cand.isHop2 = true
          break
        }
      }
    }

    let runnerUp = null
    if (mode !== 'max') {
      for (const cand of sortedH1) {
        if (!cand.isHop1 && !cand.isHop2 && cand.hop1Score >= 2.2) {
          runnerUp = cand
          break
        }
      }
    }

    const outBlocks = []
    for (const h of habitats) {
      if (h.isDirectiveLocked) {
        outBlocks.push(h.fullBlock)
        continue
      }
      if (h.isHop1 || h.isHop2) {
        if (mode === 'max') {
          const sents = h.body.split(/(?<=[.!?])\s+/).filter(Boolean)
          if (sents.length > 3) {
            const keptS = []
            let sIdx = -1
            while ((sIdx += 1) < sents.length) {
              const st = sents.at(sIdx)
              const stWords = st.toLowerCase().match(/[a-z\d]+/g) || []
              const stStemSet = new Set(stWords.map(habStem))
              const hasQ = qTerms.some((qt) => stWords.includes(qt) || stStemSet.has(qStemMap.get(qt)))
              const hasFact = /\d/.test(st) || ANAPHORA_LEAD_RE.test(st) || /\b(?:is|was|were|born|known|directed|wrote|played|portrayed|located|founded|served|named|american|british)\b/i.test(st)
              if (sIdx === 0 || hasQ || hasFact) keptS.push(st)
            }
            outBlocks.push(h.rawTitle + ': ' + (keptS.length > 0 ? keptS.join(' ') : h.body))
          } else {
            outBlocks.push(h.fullBlock)
          }
        } else {
          outBlocks.push(h.fullBlock)
        }
      } else if (runnerUp && h.idx === runnerUp.idx) {
        const firstSent = (h.body.split(/(?<=[.!?])\s+/)[0] || h.body).trim()
        outBlocks.push(h.rawTitle + ': ' + firstSent)
      }
    }

    outBlocks.push(lastBlock)
    const rebuilt = outBlocks.join('\n\n')
    const saved = tokEst(raw) - tokEst(rebuilt)
    if (saved < 12) return null
    return { text: rebuilt, savedTokens: saved, kind: 'pruned' }
  }

  const origCompress = wb.submodOperon.compressPrompt.bind(wb.submodOperon)
  wb.submodOperon.compressPrompt = function habitatAwareCompressPrompt(rawInput, opts, legacyPruneFn) {
    const habOut = compressMultiDocHabitats(rawInput, opts)
    if (habOut) return habOut
    return origCompress(rawInput, opts, legacyPruneFn)
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

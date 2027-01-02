void function initWaterbrrXylem(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g
  const CITE_BRACKET_RE = /\[(?:\d{1,4}|[a-z]|citation\s+needed|needs\s+update|better\s+source\s+needed[^\]]*|edit)\]/gi
  const TRACKING_PARAM_RE = /(?:^|&)(?:utm_[a-z0-9_]+|fbclid|gclid|msclkid|yclid|mc_cid|mc_eid|igshid|_hsenc|_hsmi)=[^&#]*/gi
  const HIDDEN_STYLE_RE = /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?(?![0-9.])|font-size\s*:\s*0(?:\.\d+)?(?:px|pt|em|rem|%|\b)|color\s*:\s*(?:transparent|rgba\([^)]*,\s*0(?:\.0+)?\s*\))|clip-path\s*:\s*inset\(\s*(?:50|100)%|clip\s*:\s*rect\(\s*0|(?:left|top)\s*:\s*-\d{3,}px|(?:max-height|height|width)\s*:\s*0(?:px|\b)/i
  const TINY_CLIP_BOX_RE = /(?:width|height)\s*:\s*1px[\s\S]*overflow\s*:\s*hidden|overflow\s*:\s*hidden[\s\S]*(?:width|height)\s*:\s*1px/i
  const HIDDEN_CLASS_RE = /\b(?:sr-only|visually-hidden|screen-reader-only|a11y-hidden|offscreen|honeypot)\b/i
  const WEB_STRUCT_RE = /<(?:article|main|nav|aside|footer|header|section|table|form|fieldset|h[1-6])\b/i
  const FOOTER_HEADING_RE = /^(?:references|external\s+links|see\s+also|further\s+reading|notes|citations|bibliography|categories|navigation\s+menu|sister\s+projects|portals)$/i
  const NOISE_SELECTOR = 'script, style, noscript, svg, canvas, iframe, nav, aside, footer, header, button, input, select, textarea, [role="navigation"], [role="banner"], [role="contentinfo"], [role="search"], [aria-hidden="true"], .mw-editsection, .navbox, .vertical-navbox, .catlinks, .reflist, .reference, sup.reference, .mw-jump-link, .vector-header, .vector-column-start, .vector-page-toolbar, .sistersitebox, .portalbox, .printfooter, .noprint'

  const ENT_AMP = new RegExp('&amp\\x3b', 'gi')
  const ENT_NBSP = new RegExp('&(?:nbsp|#160)\\x3b', 'gi')
  const ENT_LT = new RegExp('&lt\\x3b', 'gi')
  const ENT_GT = new RegExp('&gt\\x3b', 'gi')
  const ENT_QUOT = new RegExp('&quot\\x3b', 'gi')
  const ENT_APOS = new RegExp('&#(?:39|x27)\\x3b', 'gi')

  function stripTrackingFromUrl(rawUrl) {
    if (!rawUrl || rawUrl.length > 4096) {
      return rawUrl
    }
    const qIdx = rawUrl.indexOf('?')
    if (qIdx === -1) {
      return rawUrl
    }
    const hashIdx = rawUrl.indexOf('#', qIdx)
    const base = rawUrl.slice(0, qIdx)
    const query = hashIdx === -1 ? rawUrl.slice(qIdx + 1) : rawUrl.slice(qIdx + 1, hashIdx)
    const hash = hashIdx === -1 ? '' : rawUrl.slice(hashIdx)
    const cleanedQuery = query.replace(TRACKING_PARAM_RE, '').replace(/^&+|&+$/g, '').replace(/&&+/g, '&')
    return cleanedQuery ? base + '?' + cleanedQuery + hash : base + hash
  }

  function cleanInlineText(str) {
    if (!str || typeof str !== 'string') {
      return ''
    }
    return str
      .replace(ZERO_WIDTH_RE, '')
      .replace(CITE_BRACKET_RE, '')
      .replace(/https?:\/\/[^\s)\]"<>]{1,2048}/g, stripTrackingFromUrl)
      .replace(/[ \t\u00A0]+/g, ' ')
      .trim()
  }

  function decodeBasicEntities(str) {
    return str
      .replace(ENT_NBSP, ' ')
      .replace(ENT_LT, '<')
      .replace(ENT_GT, '>')
      .replace(ENT_QUOT, '"')
      .replace(ENT_APOS, "'")
      .replace(ENT_AMP, '&')
  }

  function isWebDocumentHtml(html, plainText) {
    if (!html || typeof html !== 'string' || html.length < 600) {
      return false
    }
    if (!WEB_STRUCT_RE.test(html)) {
      return false
    }
    if (plainText && typeof root._wbAutoFenceCode === 'function' && plainText.length < 4000) {
      const maybeFenced = root._wbAutoFenceCode(plainText)
      if (maybeFenced !== plainText) {
        return false
      }
    }
    return true
  }

  function extractCellText(cell) {
    const lis = cell.querySelectorAll ? cell.querySelectorAll('li') : null
    if (lis && lis.length > 0) {
      const items = []
      let i = 0
      while (i < lis.length) {
        const t = cleanInlineText(lis[i].textContent || '')
        if (t) {
          items.push(t)
        }
        i += 1
      }
      if (items.length > 0) {
        return items.join(', ')
      }
    }
    return cleanInlineText(cell.textContent || '')
  }

  function serializeDomTable(tableEl) {
    const trs = tableEl.querySelectorAll('tr')
    if (!trs || trs.length === 0) {
      return ''
    }
    const matrix = []
    let maxCols = 0
    let rIdx = 0
    while (rIdx < trs.length) {
      const tr = trs[rIdx]
      if (tr.closest('table') === tableEl) {
        const rawCells = tr.children
        const row = []
        let cIdx = 0
        while (cIdx < rawCells.length) {
          const cell = rawCells[cIdx]
          if (cell.tagName === 'TH' || cell.tagName === 'TD') {
            row.push({ tag: cell.tagName, text: extractCellText(cell) })
          }
          cIdx += 1
        }
        if (row.some((c) => c.text.length > 0)) {
          if (row.length > maxCols) {
            maxCols = row.length
          }
          matrix.push(row)
        }
      }
      rIdx += 1
    }
    if (matrix.length === 0) {
      return ''
    }
    if (maxCols <= 2) {
      const kvLines = []
      let i = 0
      while (i < matrix.length) {
        const r = matrix[i]
        if (r.length === 2 && r.at(0).text && r.at(1).text) {
          kvLines.push(r.at(0).text.replace(/:\s*$/, '') + ': ' + r.at(1).text)
        } else if (r.length === 1 && r.at(0).text && r.at(0).text.toLowerCase() !== 'poster') {
          kvLines.push(r.at(0).text)
        }
        i += 1
      }
      return kvLines.join('\n')
    }
    const pipeLines = []
    let mIdx = 0
    while (mIdx < matrix.length) {
      const r = matrix[mIdx]
      const padded = []
      let c = 0
      while (c < maxCols) {
        const val = c < r.length ? r[c].text.replace(/\|/g, '/') : ''
        padded.push(val)
        c += 1
      }
      pipeLines.push('| ' + padded.join(' | ') + ' |')
      if (mIdx === 0) {
        const sep = []
        let s = 0
        while (s < maxCols) {
          sep.push('---')
          s += 1
        }
        pipeLines.push('| ' + sep.join(' | ') + ' |')
      }
      mIdx += 1
    }
    return pipeLines.join('\n')
  }

  function extractViaRegexFallback(html) {
    let work = html
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|noscript|svg|nav|aside|footer|header|button|select|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<([a-z0-9]+)\b[^>]*(?:aria-hidden\s*=\s*["']true["']|hidden\b)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<([a-z0-9]+)\b[^>]*style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![0-9.])|font-size\s*:\s*0)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<sup\b[^>]*class\s*=\s*["'][^"']*reference[^"']*["'][^>]*>[\s\S]*?<\/sup>/gi, '')

    work = work.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (full, inner) => {
      const rowMatches = inner.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) || []
      const parsedRows = []
      let maxC = 0
      for (const rm of rowMatches) {
        const cellMatches = rm.match(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi) || []
        const cells = []
        for (const cm of cellMatches) {
          const withBrSpace = cm.replace(/<br\s*\/?>/gi, ' ')
          const liMatches = withBrSpace.match(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)
          if (liMatches && liMatches.length > 0) {
            const liVals = liMatches.map((lm) => cleanInlineText(decodeBasicEntities(lm.replace(/<[^>]+>/g, ' ')))).filter(Boolean)
            cells.push(liVals.join(', '))
          } else {
            cells.push(cleanInlineText(decodeBasicEntities(withBrSpace.replace(/<[^>]+>/g, ' '))))
          }
        }
        if (cells.some(Boolean)) {
          if (cells.length > maxC) {
            maxC = cells.length
          }
          parsedRows.push(cells)
        }
      }
      if (parsedRows.length === 0) {
        return ''
      }
      if (maxC <= 2) {
        return '\n' + parsedRows.map((r) => (r.length === 2 && r.at(0) && r.at(1) ? r.at(0).replace(/:\s*$/, '') + ': ' + r.at(1) : r.at(0) || '')).filter(Boolean).join('\n') + '\n'
      }
      const outT = []
      let idx = 0
      while (idx < parsedRows.length) {
        const row = parsedRows[idx]
        while (row.length < maxC) {
          row.push('')
        }
        outT.push('| ' + row.map((x) => x.replace(/\|/g, '/')).join(' | ') + ' |')
        if (idx === 0) {
          outT.push('| ' + row.map(() => '---').join(' | ') + ' |')
        }
        idx += 1
      }
      return '\n' + outT.join('\n') + '\n'
    })

    work = work.replace(/<br\s*\/?>/gi, ' ')
    work = work.replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (full, lvl, inner) => {
      const hClean = cleanInlineText(decodeBasicEntities(inner.replace(/<[^>]+>/g, ' ')))
      return hClean ? '\n## ' + hClean + '\n' : '\n'
    })
    work = work.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (full, inner) => {
      const liClean = cleanInlineText(decodeBasicEntities(inner.replace(/<[^>]+>/g, ' ')))
      return liClean ? '\n- ' + liClean : ''
    })
    work = work.replace(/<\/(?:p|div|section|article|blockquote|tr|ul|ol)>/gi, '\n')
    work = decodeBasicEntities(work.replace(/<[^>]+>/g, ' '))

    const rawLines = work.split('\n')
    const finalLines = []
    for (const rl of rawLines) {
      const cl = cleanInlineText(rl)
      if (!cl || cl === '*' || cl === '-') {
        continue
      }
      if (cl.startsWith('## ')) {
        const title = cl.slice(3).trim()
        if (FOOTER_HEADING_RE.test(title)) {
          break
        }
      }
      finalLines.push(cl)
    }
    return finalLines.join('\n')
  }

  function extractSemanticText(html, plainFallback) {
    if (!html || typeof html !== 'string') {
      return cleanInlineText(plainFallback || '')
    }
    if (typeof DOMParser === 'undefined') {
      return extractViaRegexFallback(html)
    }
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    if (!doc || !doc.body) {
      return extractViaRegexFallback(html)
    }

    const noiseNodes = doc.querySelectorAll(NOISE_SELECTOR)
    let nIdx = 0
    while (nIdx < noiseNodes.length) {
      noiseNodes[nIdx].remove()
      nIdx += 1
    }

    const brNodes = doc.body.querySelectorAll('br')
    let brIdx = 0
    while (brIdx < brNodes.length) {
      brNodes[brIdx].replaceWith(doc.createTextNode(' '))
      brIdx += 1
    }

    const isZeroAreaElement = (el) => {
      if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return true
      const cls = el.getAttribute('class') || ''
      if (cls && HIDDEN_CLASS_RE.test(cls)) return true
      const st = el.getAttribute('style') || ''
      if (st && (HIDDEN_STYLE_RE.test(st) || TINY_CLIP_BOX_RE.test(st))) return true
      return false
    }

    const allEls = doc.body.querySelectorAll('*')
    let sIdx = 0
    while (sIdx < allEls.length) {
      const el = allEls[sIdx]
      if (isZeroAreaElement(el)) {
        el.remove()
      }
      sIdx += 1
    }

    const scope = doc.querySelector('article, main, [role="main"], #mw-content-text, .mw-parser-output') || doc.body
    const tables = scope.querySelectorAll('table')
    let tIdx = 0
    while (tIdx < tables.length) {
      const tbl = tables[tIdx]
      if (tbl.isConnected && !tbl.querySelector('table')) {
        const serialized = serializeDomTable(tbl)
        const pre = doc.createElement('pre')
        pre.setAttribute('data-wb-table', '1')
        pre.textContent = serialized
        tbl.replaceWith(pre)
      }
      tIdx += 1
    }

    const BLOCK_LEAF_ANCESTOR_SEL = 'p, blockquote, label, legend, dt, dd, [role="radio"], [role="checkbox"], [role="option"]'
    const blocks = scope.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote, pre, legend, label, dt, dd, [role="radio"], [role="checkbox"], [role="option"]')
    const outLines = []
    let bIdx = 0
    while (bIdx < blocks.length) {
      const blk = blocks[bIdx]
      const tag = blk.tagName
      if (tag === 'PRE' && blk.getAttribute('data-wb-table') === '1') {
        if (blk.textContent && blk.textContent.trim()) {
          outLines.push(blk.textContent.trim())
        }
        bIdx += 1
        continue
      }
      if (blk.closest('pre[data-wb-table="1"]')) {
        bIdx += 1
        continue
      }
      if (blk.parentElement && blk.parentElement.closest(BLOCK_LEAF_ANCESTOR_SEL)) {
        bIdx += 1
        continue
      }
      if (tag !== 'PRE' && !/^H[1-6]$/.test(tag) && blk.querySelector && blk.querySelector('h1, h2, h3, h4, h5, h6, pre, table, ul, ol')) {
        bIdx += 1
        continue
      }
      if (tag === 'LI' && blk.querySelector('ul, ol')) {
        bIdx += 1
        continue
      }
      if (tag === 'PRE') {
        const code = blk.textContent || ''
        if (code) outLines.push(code)
      } else if (/^H[1-6]$/.test(tag)) {
        const hText = cleanInlineText(blk.textContent || '')
        if (hText) {
          outLines.push('## ' + hText)
        }
      } else {
        const pText = cleanInlineText(blk.textContent || '')
        if (pText && pText.length > 1) {
          outLines.push(tag === 'LI' ? '- ' + pText : pText)
        }
      }
      bIdx += 1
    }

    if (outLines.length === 0) {
      return cleanInlineText(scope.textContent || plainFallback || '')
    }
    return outLines.join('\n')
  }

  function extractHiddenSpanTexts(html) {
    const out = []
    if (!html || typeof html !== 'string' || typeof DOMParser === 'undefined') return out
    const doc = new DOMParser().parseFromString(html, 'text/html')
    if (!doc || !doc.body) return out
    const hiddenSet = new Set()
    const visibleSet = new Set()
    const all = doc.body.querySelectorAll('*')
    let i = 0
    while (i < all.length) {
      const el = all[i]
      const st = el.getAttribute('style') || ''
      const cls = el.getAttribute('class') || ''
      const isHid = el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true' ||
        (cls && HIDDEN_CLASS_RE.test(cls)) || (st && (HIDDEN_STYLE_RE.test(st) || TINY_CLIP_BOX_RE.test(st)))
      if (isHid) {
        const t = cleanInlineText(el.textContent || '')
        if (t.length >= 6 && t.length <= 180) hiddenSet.add(t)
        el.remove()
      }
      i += 1
    }
    if (hiddenSet.size === 0) return out
    const remLines = (doc.body.textContent || '').split('\n')
    for (const rl of remLines) {
      const cl = cleanInlineText(rl)
      if (cl) visibleSet.add(cl)
    }
    for (const hTxt of hiddenSet) {
      if (!visibleSet.has(hTxt) && out.length < 32) {
        out.push(hTxt)
      }
    }
    return out
  }

  root.Waterbrr.xylem = {
    _v060: true,
    isWebDocumentHtml,
    cleanInlineText,
    stripTrackingFromUrl,
    extractSemanticText,
    extractHiddenSpanTexts
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

/* wb-zero-measure-html-sanitizer */
void function wbInstallZeroMeasureHtmlSanitizer() {
  const xy = globalThis.Waterbrr && globalThis.Waterbrr.xylem
  if (!xy || xy.__wbSanitizeHtmlReady) return
  const SEMI_CH = String.fromCharCode(59)
  const ZERO_STYLE_RE = new RegExp(
    '(?:^|[' + SEMI_CH + '\\s])(?:' +
    'display\\s*:\\s*none|' +
    'visibility\\s*:\\s*(?:hidden|collapse)|' +
    'opacity\\s*:\\s*0(?:\\.0+)?(?![0-9])|' +
    'font-size\\s*:\\s*0(?:px|em|rem|%|pt|vh|vw)?(?![0-9])|' +
    'transform\\s*:\\s*scale\\(\\s*0\\s*\\)|' +
    'max-height\\s*:\\s*0(?:px)?(?![0-9])' +
    ')(?=[' + SEMI_CH + '\\s"\']|$)',
    'i'
  )

  function stripZeroMeasureHtml(rawHtml) {
    if (typeof rawHtml !== 'string' || rawHtml.indexOf('<') === -1) return String(rawHtml || '')
    if (typeof DOMParser !== 'undefined') {
      try {
        const doc = new DOMParser().parseFromString(rawHtml, 'text/html')
        if (doc && doc.body) {
          const all = Array.from(doc.body.querySelectorAll('*'))
          let i = 0
          while (i < all.length) {
            const el = all[i]
            const tag = el.tagName ? el.tagName.toUpperCase() : ''
            const st = el.getAttribute('style') || ''
            const ariaHid = el.getAttribute('aria-hidden') === 'true'
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE' || el.hasAttribute('hidden') || ariaHid || (st && ZERO_STYLE_RE.test(st))) {
              el.remove()
            }
            i += 1
          }
          const codeNodes = Array.from(doc.body.querySelectorAll('code'))
          let c = 0
          while (c < codeNodes.length) {
            const cn = codeNodes[c]
            const txt = cn.textContent || ''
            if (txt && txt.indexOf('`') === -1) {
              cn.textContent = '`' + txt + '`'
            }
            c += 1
          }
          return (doc.body.textContent || '').replace(/[ \t]+/g, ' ').trim()
        }
      } catch (_e) {}
    }
    let cur = rawHtml.replace(/<(?:script|style|noscript|template)\b[^>]*>[\s\S]*?<\/(?:script|style|noscript|template)>/gi, '')
    const leafHiddenRe = /<([a-zA-Z0-9-]+)\b([^>]*)>([^<]*)<\/\1>/g
    let pass = 0
    while (pass < 24) {
      let changed = false
      cur = cur.replace(leafHiddenRe, (full, _tag, attrs) => {
        if (/\bhidden\b/i.test(attrs) || /\baria-hidden\s*=\s*["']true["']/i.test(attrs)) {
          changed = true
          return ''
        }
        const stM = attrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
        const stVal = stM ? (stM[1] || stM[2] || '') : ''
        if (stVal && ZERO_STYLE_RE.test(stVal)) {
          changed = true
          return ''
        }
        return full
      })
      if (!changed) break
      pass += 1
    }
    cur = cur.replace(/<code\b[^>]*>([^<]*)<\/code>/gi, (_m, codeTxt) => '`' + codeTxt + '`')
    return cur.replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').trim()
  }

  xy.sanitizeHtml = function wbSanitizeHtml(htmlStr) {
    return stripZeroMeasureHtml(htmlStr)
  }
  xy.__wbSanitizeHtmlReady = true
}()

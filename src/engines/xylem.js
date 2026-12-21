void function initWaterbrrXylem(root) {
  if (!root) {
    return
  }
  root.Waterbrr = root.Waterbrr || {}

  const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g
  const CITE_BRACKET_RE = /\[(?:\d{1,4}|[a-z]|citation\s+needed|needs\s+update|better\s+source\s+needed[^\]]*|edit)\]/gi
  const TRACKING_PARAM_RE = /(?:^|&)(?:utm_[a-z0-9_]+|fbclid|gclid|msclkid|yclid|mc_cid|mc_eid|igshid|_hsenc|_hsmi)=[^&#]*/gi
  const HIDDEN_STYLE_RE = /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![0-9.])|font-size\s*:\s*0(?:px|em|rem|%|\b)/i
  const WEB_STRUCT_RE = /<(?:article|main|nav|aside|footer|header|section|table|h[1-6])\b/i
  const FOOTER_HEADING_RE = /^(?:references|external\s+links|see\s+also|further\s+reading|notes|citations|bibliography|categories|navigation\s+menu|sister\s+projects|portals)$/i
  const NOISE_SELECTOR = 'script, style, noscript, svg, canvas, iframe, nav, aside, footer, header, form, button, input, select, [role="navigation"], [role="banner"], [role="contentinfo"], [role="search"], [aria-hidden="true"], .mw-editsection, .navbox, .vertical-navbox, .catlinks, .reflist, .reference, sup.reference, .mw-jump-link, .vector-header, .vector-column-start, .vector-page-toolbar, .sistersitebox, .portalbox, .printfooter, .noprint'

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
      .replace(/<(script|style|noscript|svg|nav|aside|footer|header|form|button)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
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

    const allEls = doc.body.querySelectorAll('*')
    let sIdx = 0
    while (sIdx < allEls.length) {
      const el = allEls[sIdx]
      if (el.hasAttribute('hidden')) {
        el.remove()
      } else {
        const st = el.getAttribute('style')
        if (st && HIDDEN_STYLE_RE.test(st)) {
          el.remove()
        }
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

    const blocks = scope.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, blockquote, pre')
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
      if (blk.parentElement && blk.parentElement.closest('p, blockquote')) {
        bIdx += 1
        continue
      }
      if (tag === 'LI' && blk.querySelector('ul, ol')) {
        bIdx += 1
        continue
      }
      if (/^H[1-6]$/.test(tag)) {
        const hText = cleanInlineText(blk.textContent || '')
        if (hText) {
          if (FOOTER_HEADING_RE.test(hText)) {
            break
          }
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

  if (typeof document !== 'undefined' && !root._wbXylemPasteBound) {
    root._wbXylemPasteBound = true
    document.addEventListener('paste', (e) => {
      if (root._wbContentOwnsPaste) return
      try {
        const wb = root.Waterbrr || {}
        const cd = e.clipboardData
        if (!cd) {
          return
        }
        if (cd.files && cd.files.length > 0) {
          return
        }
        if (cd.items) {
          let idx = 0
          while (idx < cd.items.length) {
            const it = cd.items[idx]
            if (it && typeof it.type === 'string' && it.type.startsWith('image/')) {
              return
            }
            idx += 1
          }
        }
        const target = e.target && e.target.closest ? e.target.closest('textarea, [contenteditable="true"]') : null
        if (!target) {
          return
        }
        const html = cd.getData('text/html')
        const plain = cd.getData('text/plain')
        if (!isWebDocumentHtml(html, plain)) {
          return
        }
        const cleaned = extractSemanticText(html, plain)
        if (!cleaned || cleaned.length < 40) {
          return
        }
        const tok = wb.tokenizer
        const beforeTok = tok && tok.estimateTokens ? tok.estimateTokens(plain || html) : Math.ceil((plain || html).length / 4)
        const afterTok = tok && tok.estimateTokens ? tok.estimateTokens(cleaned) : Math.ceil(cleaned.length / 4)
        if (beforeTok - afterTok < 10) {
          return
        }
        e.preventDefault()
        e.stopImmediatePropagation()
        let inserted = false
        try {
          inserted = document.execCommand('insertText', false, cleaned)
        } catch (err) {}
        if (!inserted) {
          if (target.tagName === 'TEXTAREA') {
            const start = target.selectionStart || 0
            const end = target.selectionEnd || 0
            const val = target.value || ''
            target.value = val.slice(0, start) + cleaned + val.slice(end)
            target.dispatchEvent(new Event('input', { bubbles: true }))
          } else {
            target.textContent = cleaned
            target.dispatchEvent(new InputEvent('input', { bubbles: true, data: cleaned, inputType: 'insertText' }))
          }
        }
      } catch (err) {}
    }, true)
  }

  root.Waterbrr.xylem = {
    _v060: true,
    isWebDocumentHtml,
    cleanInlineText,
    stripTrackingFromUrl,
    extractSemanticText
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

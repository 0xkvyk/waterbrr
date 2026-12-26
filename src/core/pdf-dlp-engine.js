void function initWaterbrrPdfEngine(root) {
  if (!root) return
  root.Waterbrr = root.Waterbrr || {}

  const MAX_PDF_INFLATED = 26214400
  const MAX_SINGLE_STREAM_INFLATED = 8388608
  const MAX_PDF_STREAMS = 2000
  const MAX_EMBEDDED_JPEGS = 16

  async function readCappedStreamBytes(readable, maxBytes) {
    const reader = readable.getReader()
    const chunks = []
    let total = 0
    try {
      while (true) {
        const step = await reader.read()
        if (step.done) break
        const val = step.value
        if (val && val.byteLength) {
          total += val.byteLength
          if (total > maxBytes) {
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

  async function inflatePdfStream(compBytes, maxBytes) {
    if (typeof DecompressionStream === 'undefined') return { bytes: null, overflow: false }
    const cap = maxBytes || MAX_SINGLE_STREAM_INFLATED
    const tryFmt = async (fmt) => {
      const ds = new DecompressionStream(fmt)
      const st = new Blob([compBytes]).stream().pipeThrough(ds)
      return readCappedStreamBytes(st, cap)
    }
    return tryFmt('deflate')
      .catch(() => tryFmt('deflate-raw'))
      .catch(() => ({ bytes: null, overflow: false }))
  }

  function decodePdfLiteral(lit) {
    let inner = lit.startsWith('(') && lit.endsWith(')') ? lit.slice(1, -1) : lit
    inner = inner
      .replace(/\\\r?\n/g, '')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
    if (inner.length >= 4 && inner.charCodeAt(0) === 0xfe && inner.charCodeAt(1) === 0xff) {
      let uOut = ''
      let k = 2
      while (k + 1 < inner.length) {
        uOut += String.fromCharCode((inner.charCodeAt(k) << 8) | inner.charCodeAt(k + 1))
        k += 2
      }
      return uOut
    }
    return inner
  }

  function hexToUtf16OrBytes(hexClean) {
    const up = hexClean.toUpperCase()
    if (up.startsWith('FEFF') && up.length >= 8) {
      let out = ''
      let i = 4
      while (i + 3 < up.length) {
        out += String.fromCharCode(parseInt(up.slice(i, i + 4), 16))
        i += 4
      }
      return out
    }
    if (up.length % 4 === 0 && /^(?:00[0-9A-F]{2})+$/.test(up)) {
      let out = ''
      let i = 0
      while (i + 3 < up.length) {
        out += String.fromCharCode(parseInt(up.slice(i, i + 4), 16))
        i += 4
      }
      return out
    }
    let out = ''
    let j = 0
    while (j + 1 < up.length) {
      const code = parseInt(up.slice(j, j + 2), 16)
      if (code >= 32 || code === 9 || code === 10) out += String.fromCharCode(code)
      j += 2
    }
    return out
  }

  function decodeUnicodeHexTarget(dstHex) {
    const clean = dstHex.replace(/\s+/g, '')
    if (clean.length % 4 === 0) {
      let s = ''
      let k = 0
      while (k + 3 < clean.length) {
        s += String.fromCharCode(parseInt(clean.slice(k, k + 4), 16))
        k += 4
      }
      return s
    }
    return String.fromCharCode(parseInt(clean, 16))
  }

  function parseToUnicodeCmap(streamStr, cmapState) {
    if (!streamStr.includes('beginbfchar') && !streamStr.includes('beginbfrange')) return
    const bfcharBlocks = streamStr.match(/beginbfchar[\s\S]*?endbfchar/g) || []
    const pairRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g
    for (const blk of bfcharBlocks) {
      pairRe.lastIndex = 0
      let m = null
      while ((m = pairRe.exec(blk)) !== null) {
        const srcH = m.at(1).toUpperCase()
        const dstS = decodeUnicodeHexTarget(m.at(2))
        if (srcH.length === 4) cmapState.has4 = true
        cmapState.map.set(srcH, dstS)
      }
    }

    const bfrangeBlocks = streamStr.match(/beginbfrange[\s\S]*?endbfrange/g) || []
    const rangeRe = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]+)\])/g
    for (const blk of bfrangeBlocks) {
      rangeRe.lastIndex = 0
      let rm = null
      while ((rm = rangeRe.exec(blk)) !== null) {
        const startH = rm.at(1).toUpperCase()
        const endH = rm.at(2).toUpperCase()
        const width = startH.length
        if (width === 4) cmapState.has4 = true
        const startCode = parseInt(startH, 16)
        const endCode = Math.min(parseInt(endH, 16), startCode + 512)

        if (rm.at(3)) {
          const baseTarget = parseInt(rm.at(3), 16)
          let c = startCode - 1
          while ((c += 1) <= endCode) {
            const key = c.toString(16).toUpperCase().padStart(width, '0')
            cmapState.map.set(key, String.fromCodePoint(baseTarget + (c - startCode)))
          }
        } else if (rm.at(4)) {
          const listHex = rm.at(4).match(/<([0-9A-Fa-f]+)>/g) || []
          let idx = -1
          while ((idx += 1) < listHex.length && startCode + idx <= endCode) {
            const key = (startCode + idx).toString(16).toUpperCase().padStart(width, '0')
            const rawTarget = listHex.at(idx).slice(1, -1)
            cmapState.map.set(key, decodeUnicodeHexTarget(rawTarget))
          }
        }
      }
    }
  }

  function decodeHexStringWithCmap(hexRaw, cmapState) {
    const clean = hexRaw.replace(/\s+/g, '').toUpperCase()
    if (!clean) return ''
    if (cmapState.map.size > 0) {
      const step = cmapState.has4 && clean.length % 4 === 0 ? 4 : 2
      let mapped = ''
      let hits = 0
      let k = 0
      while (k + step <= clean.length) {
        const sub = clean.slice(k, k + step)
        if (cmapState.map.has(sub)) {
          mapped += cmapState.map.get(sub)
          hits += 1
        } else {
          mapped += String.fromCharCode(parseInt(sub, 16))
        }
        k += step
      }
      if (hits > 0) return mapped
    }
    return hexToUtf16OrBytes(clean)
  }

  function extractBtEtContent(contentStr, cmapState) {
    const outLines = []
    const btRe = /BT([\s\S]{1,32000}?)ET/g
    const tokRe = /\[([\s\S]*?)\]\s*TJ|\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+T[dD]\b|\bT\*\b/g
    const itemRe = /\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g

    let bm = null
    while ((bm = btRe.exec(contentStr)) !== null) {
      const block = bm.at(1)
      let curLine = ''
      tokRe.lastIndex = 0
      let tm = null
      while ((tm = tokRe.exec(block)) !== null) {
        const fullTok = tm.at(0)
        if (typeof tm.at(1) === 'string') {
          const arrBody = tm.at(1)
          itemRe.lastIndex = 0
          let im = null
          while ((im = itemRe.exec(arrBody)) !== null) {
            const it = im.at(0)
            if (it.startsWith('(')) {
              curLine += decodePdfLiteral(it)
            } else if (typeof im.at(1) === 'string') {
              curLine += decodeHexStringWithCmap(im.at(1), cmapState)
            } else if (typeof im.at(2) === 'string') {
              const kern = Number(im.at(2))
              if (kern <= -160 && curLine && !curLine.endsWith(' ')) {
                curLine += ' '
              }
            }
          }
        } else if (fullTok.startsWith('(')) {
          const rp = fullTok.lastIndexOf(')')
          curLine += decodePdfLiteral(fullTok.slice(0, rp + 1))
          const tailOp = fullTok.slice(rp + 1).trim()
          if ((tailOp === "'" || tailOp === '"') && curLine.trim()) {
            outLines.push(curLine.trim())
            curLine = ''
          }
        } else if (typeof tm.at(2) === 'string') {
          curLine += decodeHexStringWithCmap(tm.at(2), cmapState)
        } else if (typeof tm.at(3) === 'string' && typeof tm.at(4) === 'string') {
          const tx = Number(tm.at(3))
          const ty = Number(tm.at(4))
          if (Math.abs(ty) > 1.5) {
            if (curLine.trim()) outLines.push(curLine.trim())
            curLine = ''
          } else if (tx > 8 && curLine && !curLine.endsWith(' ')) {
            curLine += ' '
          }
        } else if (fullTok === 'T*') {
          if (curLine.trim()) outLines.push(curLine.trim())
          curLine = ''
        }
      }
      if (curLine.trim()) outLines.push(curLine.trim())
    }
    return outLines.join('\n')
  }

  function findEmbeddedJpegBlobs(u8, latin) {
    const blobs = []
    const dctRe = /\/DCTDecode\b[\s\S]{0,240}?stream\r?\n/g
    let dm = null
    while ((dm = dctRe.exec(latin)) !== null && blobs.length < MAX_EMBEDDED_JPEGS) {
      const startIdx = dm.index + dm.at(0).length
      const endIdx = latin.indexOf('endstream', startIdx)
      if (endIdx > startIdx + 64) {
        let trimEnd = endIdx
        if (latin.charAt(trimEnd - 1) === '\n') trimEnd -= 1
        if (latin.charAt(trimEnd - 1) === '\r') trimEnd -= 1
        const slice = u8.subarray(startIdx, trimEnd)
        if (slice.at(0) === 0xff && slice.at(1) === 0xd8) {
          blobs.push(new Blob([slice], { type: 'image/jpeg' }))
        }
      }
    }
    return blobs
  }

  async function inspectPdfBuffer(arrayBuf) {
    const u8 = new Uint8Array(arrayBuf)
    const latin = new TextDecoder('latin1').decode(u8)
    if (!latin.slice(0, 1024).includes('%PDF-')) {
      return { encrypted: false, scannedUnverified: false, truncatedUnverified: true, imageCount: 0, text: '', scanBlobs: [] }
    }
    if (/\/Encrypt\b/.test(latin)) {
      return { encrypted: true, scannedUnverified: false, truncatedUnverified: false, imageCount: 0, text: '', scanBlobs: [] }
    }

    const imgHits = latin.match(/\/Subtype\s*\/Image\b/g)
    const imageCount = imgHits ? imgHits.length : 0
    const scanBlobs = findEmbeddedJpegBlobs(u8, latin)

    const cmapState = { map: new Map(), has4: false }
    parseToUnicodeCmap(latin, cmapState)

    const inflatedStrings = []
    const streamRe = /\bstream\r?\n/g
    let sm = null
    let streamCount = 0
    let totalBytes = 0
    let truncatedUnverified = false

    while ((sm = streamRe.exec(latin)) !== null) {
      const sStart = sm.index + sm.at(0).length
      const endPos = latin.indexOf('endstream', sStart)
      if (endPos === -1) break
      const dictWin = latin.slice(Math.max(0, sm.index - 320), sm.index)
      if (/\/(?:LZWDecode|ASCII85Decode|ASCIIHexDecode|RunLengthDecode|Crypt|JBIG2Decode|JPXDecode)\b/.test(dictWin) && !/\/Subtype\s*\/Image\b/.test(dictWin)) {
        truncatedUnverified = true
        break
      }
      if (/\/FlateDecode\b/.test(dictWin) && !/\/Subtype\s*\/Image\b|\/DCTDecode\b/.test(dictWin)) {
        if (streamCount >= MAX_PDF_STREAMS) {
          truncatedUnverified = true
          break
        }
        streamCount += 1
        let sEnd = endPos
        if (latin.charAt(sEnd - 1) === '\n') sEnd -= 1
        if (latin.charAt(sEnd - 1) === '\r') sEnd -= 1
        const compSlice = u8.subarray(sStart, sEnd)
        const remainingCap = Math.max(1024, MAX_PDF_INFLATED - totalBytes)
        const infRes = await inflatePdfStream(compSlice, Math.min(MAX_SINGLE_STREAM_INFLATED, remainingCap))
        if (infRes.overflow) {
          truncatedUnverified = true
          break
        }
        if (!infRes.bytes) {
          truncatedUnverified = true
          break
        }
        if (infRes.bytes) {
          totalBytes += infRes.bytes.byteLength
          if (totalBytes > MAX_PDF_INFLATED) {
            truncatedUnverified = true
            break
          }
          const infLatin = new TextDecoder('latin1').decode(infRes.bytes)
          parseToUnicodeCmap(infLatin, cmapState)
          inflatedStrings.push(infLatin)
        }
      }
    }

    const textParts = []
    const directTxt = extractBtEtContent(latin, cmapState)
    if (directTxt) textParts.push(directTxt)

    for (const infStr of inflatedStrings) {
      const btTxt = extractBtEtContent(infStr, cmapState)
      if (btTxt) textParts.push(btTxt)
    }

    const fullText = textParts.join('\n').replace(/[ \t]{2,}/g, ' ').trim()
    const alphaLen = fullText.replace(/[^A-Za-z0-9]/g, '').length
    const hasOpaquePdfStreams = /\/Type\s*\/ObjStm\b|\/Predictor\s+(?:1\d|2)\b/.test(latin)
    const scannedUnverified = alphaLen < 20 && (imageCount > 0 || u8.byteLength > 18000 || hasOpaquePdfStreams)

    return {
      encrypted: false,
      scannedUnverified,
      truncatedUnverified,
      imageCount,
      scanBlobs,
      text: fullText
    }
  }

  root.Waterbrr.pdfEngine = {
    inspectPdfBuffer,
    decodePdfLiteral,
    parseToUnicodeCmap,
    extractBtEtContent
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)

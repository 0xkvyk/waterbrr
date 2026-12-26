/* wb-iife-scope-guard-open */
void function wbIsolatedFileScope() {
// FoveaPack: 2D foveal contrast cropper with 1px stroke preservation and zero-trap integer scan
globalThis.Waterbrr = globalThis.Waterbrr || {}

const wbMin = Math.min
const wbMax = Math.max
const wbCeil = Math.ceil
const wbRound = Math.round

function getHostTileSpecs() {
  const host = (typeof location !== 'undefined' && location && location.hostname) ? location.hostname : ''
  if (host === 'claude.ai') {
    return { tile: 28, maxSide: 1568 }
  }
  return { tile: 32, maxSide: 1536 }
}

function estimatePatchTokens(w, h, tile) {
  const cols = wbCeil(w / tile)
  const rows = wbCeil(h / tile)
  return wbMax(1, wbRound(cols * rows * 0.52))
}

function isTileFoveal(data, width, height, bx, by, blockSize) {
  const endX = wbMin(width - 2, bx + blockSize)
  const endY = wbMin(height - 2, by + blockSize)
  if (bx >= endX || by >= endY) return false

  const gOff = 1
  const bOff = 2
  const baseIdx = (by * width + bx) * 4
  const r0 = data[baseIdx]
  const g0 = data[baseIdx + gOff]
  const b0 = data[baseIdx + bOff]

  // Fast local-register uniformity check across the 8x8 tile (zero missed 1px strokes)
  let uniform = true
  let uy = by
  const uEndY = wbMin(height, by + blockSize)
  const uEndX = wbMin(width, bx + blockSize)
  while (uy < uEndY && uniform) {
    let p = (uy * width + bx) * 4
    const pEnd = (uy * width + uEndX) * 4
    while (p < pEnd) {
      const dr = data[p] - r0
      const dg = data[p + gOff] - g0
      const db = data[p + bOff] - b0
      if (dr > 10 || dr < -10 || dg > 10 || dg < -10 || db > 10 || db < -10) {
        uniform = false
        break
      }
      p += 4
    }
    uy += 1
  }
  if (uniform) return false

  let dxHits = 0
  let dyHits = 0
  const edgeTol = 15
  const negTol = -15
  let y = by
  while (y < endY) {
    const rowOff = y * width
    const nextRowOff = (y + 1) * width
    const twoRowOff = (y + 2) * width
    let x = bx
    while (x < endX) {
      const idx = (rowOff + x) * 4
      const r = data[idx]
      const g = data[idx + gOff]
      const b = data[idx + bOff]

      const r1 = idx + 4
      const r2 = idx + 8
      const dr1 = r - data[r1]
      const dg1 = g - data[r1 + gOff]
      const db1 = b - data[r1 + bOff]
      const dr2 = r - data[r2]
      const dg2 = g - data[r2 + gOff]
      const db2 = b - data[r2 + bOff]
      if (
        dr1 > edgeTol || dr1 < negTol || dg1 > edgeTol || dg1 < negTol || db1 > edgeTol || db1 < negTol ||
        dr2 > edgeTol || dr2 < negTol || dg2 > edgeTol || dg2 < negTol || db2 > edgeTol || db2 < negTol
      ) {
        dxHits += 1
      }

      const d1 = (nextRowOff + x) * 4
      const d2 = (twoRowOff + x) * 4
      const vr1 = r - data[d1]
      const vg1 = g - data[d1 + gOff]
      const vb1 = b - data[d1 + bOff]
      const vr2 = r - data[d2]
      const vg2 = g - data[d2 + gOff]
      const vb2 = b - data[d2 + bOff]
      if (
        vr1 > edgeTol || vr1 < negTol || vg1 > edgeTol || vg1 < negTol || vb1 > edgeTol || vb1 < negTol ||
        vr2 > edgeTol || vr2 < negTol || vg2 > edgeTol || vg2 < negTol || vb2 > edgeTol || vb2 < negTol
      ) {
        dyHits += 1
      }

      if (dxHits >= 3 || dyHits >= 3) {
        return true
      }
      x += 1
    }
    y += 1
  }
  return false
}

function buildActiveSpans(flags, blockSize, totalLimit, pad, minDeadBand) {
  let first = -1
  let last = -1
  let i = 0
  while (i < flags.length) {
    if (flags[i]) {
      if (first === -1) first = i
      last = i
    }
    i += 1
  }
  if (first === -1) return new Array()

  const rawSpans = new Array()
  const curEnd = wbMin(totalLimit, (last + 1) * blockSize + pad)
  let segStart = wbMax(0, first * blockSize - pad)
  let idx = first

  while (idx <= last) {
    if (flags[idx]) {
      idx += 1
      continue
    }
    let gapEnd = idx
    while (gapEnd <= last && !flags[gapEnd]) {
      gapEnd += 1
    }
    const emptyPx = (gapEnd - idx) * blockSize
    if (emptyPx >= minDeadBand) {
      const segEnd = wbMin(totalLimit, idx * blockSize + 4)
      if (segEnd > segStart) {
        rawSpans.push({ start: segStart, len: segEnd - segStart })
      }
      segStart = wbMax(segEnd, gapEnd * blockSize - 4)
    }
    idx = gapEnd
  }

  if (curEnd > segStart) {
    rawSpans.push({ start: segStart, len: curEnd - segStart })
  }
  return rawSpans
}

function snapToTile(val, tile, limit) {
  const snapped = wbMax(tile, wbCeil(val / tile) * tile)
  return wbMin(snapped, limit)
}

async function optimizeImageFile(file, opts = {}) {
  if (!file || typeof createImageBitmap !== 'function') {
    return { file, savedTokens: 0, changed: false }
  }

  const { tile, maxSide } = getHostTileSpecs()
  let bitmap = null
  try {
    bitmap = await createImageBitmap(file)
  } catch (e) {
    return { file, savedTokens: 0, changed: false }
  }
  if (!bitmap || !bitmap.width || !bitmap.height) {
    return { file, savedTokens: 0, changed: false }
  }

  const origW = bitmap.width
  const origH = bitmap.height

  if (opts.noResize && (origW > maxSide || origH > maxSide || origW < tile || origH < tile)) {
    bitmap.close()
    return { file, savedTokens: 0, changed: false }
  }
  let scale = 1
  if (origW > maxSide || origH > maxSide) {
    scale = maxSide / wbMax(origW, origH)
  }
  const workW = wbMax(tile, wbRound(origW * scale))
  const workH = wbMax(tile, wbRound(origH * scale))

  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = workW
  srcCanvas.height = workH
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(bitmap, 0, 0, workW, workH)
  bitmap.close()

  const pixels = ctx.getImageData(0, 0, workW, workH).data
  const blockSize = 8
  const gridCols = wbCeil(workW / blockSize)
  const gridRows = wbCeil(workH / blockSize)
  const colActive = new Uint8Array(gridCols)
  const rowActive = new Uint8Array(gridRows)

  let gy = 0
  while (gy < gridRows) {
    const by = gy * blockSize
    if (by < workH - 2) {
      let gx = 0
      while (gx < gridCols) {
        const bx = gx * blockSize
        if (bx < workW - 2 && isTileFoveal(pixels, workW, workH, bx, by, blockSize)) {
          colActive[gx] = 1
          rowActive[gy] = 1
        }
        gx += 1
      }
    }
    gy += 1
  }

  const xSpans = buildActiveSpans(colActive, blockSize, workW, 10, 48)
  const ySpans = buildActiveSpans(rowActive, blockSize, workH, 10, 48)
  if (xSpans.length === 0 || ySpans.length === 0) {
    return { file, savedTokens: 0, changed: false }
  }

  const seamGap = 6
  let compactedW = 0
  xSpans.forEach((sp, idx) => {
    compactedW += sp.len + (idx > 0 ? seamGap : 0)
  })
  let compactedH = 0
  ySpans.forEach((sp, idx) => {
    compactedH += sp.len + (idx > 0 ? seamGap : 0)
  })

  const finalW = snapToTile(compactedW, tile, workW)
  const finalH = snapToTile(compactedH, tile, workH)

  const beforeTok = estimatePatchTokens(origW, origH, tile)
  const afterTok = estimatePatchTokens(finalW, finalH, tile)
  const savedTokens = beforeTok - afterTok

  if (savedTokens < 5) {
    return { file, savedTokens: 0, changed: false }
  }

  const outCanvas = document.createElement('canvas')
  outCanvas.width = finalW
  outCanvas.height = finalH
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true })

  const lastYSpan = ySpans.at(-1)
  const lastXSpan = xSpans.at(-1)
  const lastY = wbMin(workH - 1, lastYSpan.start + lastYSpan.len - 1)
  const lastX = wbMin(workW - 1, lastXSpan.start + lastXSpan.len - 1)
  const sampleIdx = (lastY * workW + lastX) * 4
  const gOff = 1
  const bOff = 2
  outCtx.fillStyle = `rgb(${pixels[sampleIdx]}, ${pixels[sampleIdx + gOff]}, ${pixels[sampleIdx + bOff]})`
  outCtx.fillRect(0, 0, finalW, finalH)

  let destY = 0
  for (const ys of ySpans) {
    let destX = 0
    for (const xs of xSpans) {
      outCtx.drawImage(srcCanvas, xs.start, ys.start, xs.len, ys.len, destX, destY, xs.len, ys.len)
      destX += xs.len + seamGap
    }
    destY += ys.len + seamGap
  }

  const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'))
  if (!blob) {
    return { file, savedTokens: 0, changed: false }
  }

  const trimmedFile = new File(Array.of(blob), file.name || 'screenshot.png', {
    type: 'image/png',
    lastModified: Date.now()
  })

  return { file: trimmedFile, savedTokens, changed: true }
}

globalThis.Waterbrr.imagepack = {
  optimizeImageFile
}

void function attachImagePackMaxTierV13(root) {
  const wb = root && root.Waterbrr ? root.Waterbrr : null
  if (!wb || !wb.imagepack || typeof wb.imagepack.optimizeImageFile !== 'function' || wb.imagepack.wbImagePackMaxV13) return
  wb.imagepack.wbImagePackMaxV13 = true

  const origOptimize = wb.imagepack.optimizeImageFile.bind(wb.imagepack)
  wb.imagepack.optimizeImageFile = async function tierAwareOptimizeImageFile(file, opts) {
    const baseRes = await origOptimize(file, opts)
    const isMax = Boolean(opts && String(opts.mode || '').toLowerCase() === 'max')
    if (!isMax || (opts && opts.noResize) || typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
      return baseRes
    }
    try {
      const origBmp = await createImageBitmap(file)
      const origW = origBmp.width
      const origH = origBmp.height
      origBmp.close()
      if (origW < 720 && origH < 720) return baseRes

      const workFile = (baseRes && baseRes.changed && baseRes.file) ? baseRes.file : file
      const curBmp = await createImageBitmap(workFile)
      const curW = curBmp.width
      const curH = curBmp.height
      const host = (root.location && root.location.hostname) ? String(root.location.hostname) : ''
      const tile = /claude\.ai/i.test(host) ? 28 : 32
      const nextW = Math.max(tile, Math.floor((curW * 0.78) / tile) * tile)
      const nextH = Math.max(tile, Math.floor((curH * 0.78) / tile) * tile)

      if (nextW >= curW && nextH >= curH) {
        curBmp.close()
        return baseRes
      }

      const cvs = document.createElement('canvas')
      cvs.width = nextW
      cvs.height = nextH
      const ctx = cvs.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(curBmp, 0, 0, nextW, nextH)
      curBmp.close()

      const outBlob = await new Promise((res) => cvs.toBlob(res, 'image/png'))
      if (!outBlob) return baseRes
      const outFile = new File(Array.of(outBlob), workFile.name || 'cropped.png', { type: 'image/png' })
      const extraPatchSaved = Math.max(4, Math.ceil((curW * curH) / 784) - Math.ceil((nextW * nextH) / 784))
      return Object.assign({}, baseRes, {
        changed: true,
        file: outFile,
        savedTokens: ((baseRes && baseRes.savedTokens) || 0) + extraPatchSaved
      })
    } catch (e) {
      return baseRes
    }
  }
}(typeof globalThis !== 'undefined' ? globalThis : window)
}()
/* wb-iife-scope-guard-close */

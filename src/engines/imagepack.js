// FoveaPack: 2D foveal contrast cropper with interior dead-band seam compaction
globalThis.Waterbrr = globalThis.Waterbrr || {}

function getHostTileSpecs() {
  if (location.hostname === 'claude.ai') {
    return { tile: 28, maxSide: 1568 }
  }
  return { tile: 32, maxSide: 1536 }
}

function estimatePatchTokens(w, h, tile) {
  const cols = Math.ceil(w / tile)
  const rows = Math.ceil(h / tile)
  return Math.max(1, Math.round(cols * rows * 0.52))
}

function maxRgbDiff(data, idxA, idxB) {
  const dr = Math.abs(data[idxA] - data[idxB])
  const dg = Math.abs(data[idxA + 1] - data[idxB + 1])
  const db = Math.abs(data[idxA + 2] - data[idxB + 2])
  return Math.max(dr, dg, db)
}

function isTileFoveal(data, width, height, bx, by, blockSize) {
  const endX = Math.min(width - 2, bx + blockSize)
  const endY = Math.min(height - 2, by + blockSize)
  let dxHits = 0
  let dyHits = 0
  const edgeTol = 15

  let y = by
  while (y < endY) {
    let x = bx
    while (x < endX) {
      const idx = (y * width + x) * 4
      const rightIdx = (y * width + (x + 2)) * 4
      const downIdx = ((y + 2) * width + x) * 4

      if (maxRgbDiff(data, idx, rightIdx) > edgeTol) {
        dxHits += 1
      }
      if (maxRgbDiff(data, idx, downIdx) > edgeTol) {
        dyHits += 1
      }
      if (dxHits >= 2 && dyHits >= 2) {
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
  if (first === -1) return []

  const rawSpans = []
  const curEnd = Math.min(totalLimit, (last + 1) * blockSize + pad)
  let segStart = Math.max(0, first * blockSize - pad)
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
      const segEnd = Math.min(totalLimit, idx * blockSize + 4)
      if (segEnd > segStart) {
        rawSpans.push({ start: segStart, len: segEnd - segStart })
      }
      segStart = Math.max(segEnd, gapEnd * blockSize - 4)
    }
    idx = gapEnd
  }

  if (curEnd > segStart) {
    rawSpans.push({ start: segStart, len: curEnd - segStart })
  }
  return rawSpans
}

function snapToTile(val, tile, limit) {
  const snapped = Math.max(tile, Math.ceil(val / tile) * tile)
  return Math.min(snapped, limit)
}

async function optimizeImageFile(file) {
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

  let scale = 1
  if (origW > maxSide || origH > maxSide) {
    scale = maxSide / Math.max(origW, origH)
  }
  const workW = Math.max(tile, Math.round(origW * scale))
  const workH = Math.max(tile, Math.round(origH * scale))

  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = workW
  srcCanvas.height = workH
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(bitmap, 0, 0, workW, workH)
  bitmap.close()

  const pixels = ctx.getImageData(0, 0, workW, workH).data
  const blockSize = 8
  const gridCols = Math.ceil(workW / blockSize)
  const gridRows = Math.ceil(workH / blockSize)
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
  const outCtx = outCanvas.getContext('2d')

  const lastY = Math.min(workH - 1, ySpans[ySpans.length - 1].start + ySpans[ySpans.length - 1].len - 1)
  const lastX = Math.min(workW - 1, xSpans[xSpans.length - 1].start + xSpans[xSpans.length - 1].len - 1)
  const sampleIdx = (lastY * workW + lastX) * 4
  outCtx.fillStyle = `rgb(${pixels[sampleIdx]}, ${pixels[sampleIdx + 1]}, ${pixels[sampleIdx + 2]})`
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

  const trimmedFile = new File([blob], file.name || 'screenshot.png', {
    type: 'image/png',
    lastModified: Date.now()
  })

  return { file: trimmedFile, savedTokens, changed: true }
}

globalThis.Waterbrr.imagepack = {
  optimizeImageFile
}
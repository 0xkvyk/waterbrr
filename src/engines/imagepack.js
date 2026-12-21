// FoveaPack: 2D foveal contrast cropper with fast uniform-block skip and interior dead-band compaction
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

function isTileFoveal(data, width, height, bx, by, blockSize) {
  const endX = Math.min(width - 2, bx + blockSize)
  const endY = Math.min(height - 2, by + blockSize)
  if (bx >= endX || by >= endY) return false

  // Fast uniform-background skip: check coarse 2px grid + 1 odd-parity pixel for checkerboards
  const baseIdx = (by * width + bx) * 4
  const r0 = data[baseIdx]
  const g0 = data[baseIdx + 1]
  const b0 = data[baseIdx + 2]
  const oddIdx = baseIdx + 4
  let uniform =
    Math.abs(data[oddIdx] - r0) <= 10 &&
    Math.abs(data[oddIdx + 1] - g0) <= 10 &&
    Math.abs(data[oddIdx + 2] - b0) <= 10

  if (uniform) {
    let sy = by
    while (sy < endY && uniform) {
      const rowBase = sy * width
      let sx = bx
      while (sx < endX) {
        const p = (rowBase + sx) * 4
        if (
          Math.abs(data[p] - r0) > 10 ||
          Math.abs(data[p + 1] - g0) > 10 ||
          Math.abs(data[p + 2] - b0) > 10
        ) {
          uniform = false
          break
        }
        sx += 2
      }
      sy += 2
    }
    if (uniform) return false
  }

  let dxHits = 0
  let dyHits = 0
  const edgeTol = 15
  let y = by
  while (y < endY) {
    const rowOff = y * width
    const nextRowOff = (y + 1) * width
    const twoRowOff = (y + 2) * width
    let x = bx
    while (x < endX) {
      const idx = (rowOff + x) * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]

      const rIdx1 = idx + 4
      const rIdx2 = idx + 8
      if (
        Math.abs(r - data[rIdx1]) > edgeTol ||
        Math.abs(g - data[rIdx1 + 1]) > edgeTol ||
        Math.abs(b - data[rIdx1 + 2]) > edgeTol ||
        Math.abs(r - data[rIdx2]) > edgeTol ||
        Math.abs(g - data[rIdx2 + 1]) > edgeTol ||
        Math.abs(b - data[rIdx2 + 2]) > edgeTol
      ) {
        dxHits += 1
      }

      const dIdx1 = (nextRowOff + x) * 4
      const dIdx2 = (twoRowOff + x) * 4
      if (
        Math.abs(r - data[dIdx1]) > edgeTol ||
        Math.abs(g - data[dIdx1 + 1]) > edgeTol ||
        Math.abs(b - data[dIdx1 + 2]) > edgeTol ||
        Math.abs(r - data[dIdx2]) > edgeTol ||
        Math.abs(g - data[dIdx2 + 1]) > edgeTol ||
        Math.abs(b - data[dIdx2 + 2]) > edgeTol
      ) {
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
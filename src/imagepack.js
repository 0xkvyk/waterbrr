// Detect 2D foveal contrast regions to crop multi-pane empty space and snap to VLM tiles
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

function snapToTile(val, tile, limit) {
  const snapped = Math.max(tile, Math.ceil(val / tile) * tile)
  return Math.min(snapped, limit)
}

async function optimizeImageFile(file) {
  const { tile, maxSide } = getHostTileSpecs()
  const bitmap = await createImageBitmap(file)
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
  let minX = workW
  let minY = workH
  let maxX = 0
  let maxY = 0

  let by = 0
  while (by < workH - 2) {
    let bx = 0
    while (bx < workW - 2) {
      if (isTileFoveal(pixels, workW, workH, bx, by, blockSize)) {
        if (bx < minX) minX = bx
        if (by < minY) minY = by
        const rx = Math.min(workW - 1, bx + blockSize)
        const ry = Math.min(workH - 1, by + blockSize)
        if (rx > maxX) maxX = rx
        if (ry > maxY) maxY = ry
      }
      bx += blockSize
    }
    by += blockSize
  }

  if (minX >= maxX || minY >= maxY) {
    return { file, savedTokens: 0, changed: false }
  }

  const pad = 12
  const left = Math.max(0, minX - pad)
  const top = Math.max(0, minY - pad)
  const right = Math.min(workW - 1, maxX + pad)
  const bottom = Math.min(workH - 1, maxY + pad)

  const rawCropW = right - left + 1
  const rawCropH = bottom - top + 1
  const finalW = snapToTile(rawCropW, tile, workW)
  const finalH = snapToTile(rawCropH, tile, workH)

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

  const sampleIdx = (bottom * workW + right) * 4
  outCtx.fillStyle = `rgb(${pixels[sampleIdx]}, ${pixels[sampleIdx + 1]}, ${pixels[sampleIdx + 2]})`
  outCtx.fillRect(0, 0, finalW, finalH)

  const copyW = Math.min(finalW, workW - left)
  const copyH = Math.min(finalH, workH - top)
  outCtx.drawImage(srcCanvas, left, top, copyW, copyH, 0, 0, copyW, copyH)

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
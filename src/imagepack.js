// Trim solid outer screenshot margins and align dimensions to VLM tile multiples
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

function isRowUniform(data, width, y, r0, g0, b0) {
  let x = 0
  const tol = 10
  while (x < width) {
    const idx = (y * width + x) * 4
    if (
      Math.abs(data[idx] - r0) > tol ||
      Math.abs(data[idx + 1] - g0) > tol ||
      Math.abs(data[idx + 2] - b0) > tol
    ) {
      return false
    }
    x += 2
  }
  return true
}

function isColUniform(data, width, x, top, bottom, r0, g0, b0) {
  let y = top
  const tol = 10
  while (y <= bottom) {
    const idx = (y * width + x) * 4
    if (
      Math.abs(data[idx] - r0) > tol ||
      Math.abs(data[idx + 1] - g0) > tol ||
      Math.abs(data[idx + 2] - b0) > tol
    ) {
      return false
    }
    y += 2
  }
  return true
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
  const r0 = pixels[0]
  const g0 = pixels[1]
  const b0 = pixels[2]

  let top = 0
  while (top < workH - tile && isRowUniform(pixels, workW, top, r0, g0, b0)) {
    top += 1
  }

  let bottom = workH - 1
  const brIdx = ((workH - 1) * workW + (workW - 1)) * 4
  const r1 = pixels[brIdx]
  const g1 = pixels[brIdx + 1]
  const b1 = pixels[brIdx + 2]
  while (bottom > top + tile && isRowUniform(pixels, workW, bottom, r1, g1, b1)) {
    bottom -= 1
  }

  let left = 0
  while (left < workW - tile && isColUniform(pixels, workW, left, top, bottom, r0, g0, b0)) {
    left += 1
  }

  let right = workW - 1
  while (right > left + tile && isColUniform(pixels, workW, right, top, bottom, r1, g1, b1)) {
    right -= 1
  }

  const pad = 8
  top = Math.max(0, top - pad)
  left = Math.max(0, left - pad)
  const rawCropW = Math.min(workW - left, right - left + 1 + pad * 2)
  const rawCropH = Math.min(workH - top, bottom - top + 1 + pad * 2)

  const finalW = snapToTile(rawCropW, tile, workW)
  const finalH = snapToTile(rawCropH, tile, workH)

  const beforeTok = estimatePatchTokens(origW, origH, tile)
  const afterTok = estimatePatchTokens(finalW, finalH, tile)
  const savedTokens = beforeTok - afterTok

  if (savedTokens < Math.max(15, Math.round(beforeTok * 0.1))) {
    return { file, savedTokens: 0, changed: false }
  }

  const outCanvas = document.createElement('canvas')
  outCanvas.width = finalW
  outCanvas.height = finalH
  const outCtx = outCanvas.getContext('2d')
  outCtx.fillStyle = `rgb(${r0}, ${g0}, ${b0})`
  outCtx.fillRect(0, 0, finalW, finalH)
  outCtx.drawImage(srcCanvas, left, top, rawCropW, rawCropH, 0, 0, rawCropW, rawCropH)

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
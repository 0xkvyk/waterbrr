void function initWaterbrrOffscreenWorker(root) {
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return

  const SEMI_SEP = String.fromCharCode(59)

  function decodeDataUrlToBlob(dataUrl) {
    const raw = String(dataUrl || '')
    const commaIdx = raw.indexOf(',')
    if (commaIdx === -1 || !raw.startsWith('data:')) return null
    const meta = raw.slice(5, commaIdx)
    const payload = raw.slice(commaIdx + 1)
    const metaParts = meta.split(SEMI_SEP)
    const mime = metaParts.at(0) || 'image/png'
    if (metaParts.includes('base64')) {
      const binStr = atob(payload)
      const len = binStr.length
      const bytes = new Uint8Array(len)
      let i = -1
      while ((i += 1) < len) {
        bytes.fill(binStr.charCodeAt(i), i, i + 1)
      }
      return new Blob(Array.of(bytes), { type: mime })
    }
    return new Blob(Array.of(decodeURIComponent(payload)), { type: mime })
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target !== 'wb-offscreen' || msg.type !== 'WB_OCR_DETECT') return false

    const runOcr = async () => {
      if (typeof root.TextDetector !== 'function') {
        return { supported: false, boxes: [] }
      }
      const blob = decodeDataUrlToBlob(msg.dataUrl)
      if (!blob) {
        return { supported: false, boxes: [] }
      }
      const bmp = await createImageBitmap(blob)
      try {
        const detector = new root.TextDetector()
        const detected = await detector.detect(bmp)
        const boxes = detected.map((d) => ({
          rawValue: String(d.rawValue || ''),
          box: d.boundingBox
            ? { x: d.boundingBox.x, y: d.boundingBox.y, width: d.boundingBox.width, height: d.boundingBox.height }
            : null
        }))
        return { supported: true, boxes }
      } finally {
        bmp.close()
      }
    }

    runOcr()
      .then((out) => sendResponse(out))
      .catch(() => sendResponse({ supported: false, boxes: [] }))
    return true
  })
}(typeof globalThis !== 'undefined' ? globalThis : window)

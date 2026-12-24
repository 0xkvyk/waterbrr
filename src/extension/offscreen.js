void function initWaterbrrOffscreenWorker(root) {
  if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.onMessage) return

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.target !== 'wb-offscreen' || msg.type !== 'WB_OCR_DETECT') return false

    const runOcr = async () => {
      if (typeof root.TextDetector !== 'function') {
        return { supported: false, boxes: [] }
      }
      const res = await fetch(msg.dataUrl)
      const blob = await res.blob()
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

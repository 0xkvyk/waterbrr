void function () {
  const get = (id) => document.getElementById(id)
  const engine = get('engine')
  const source = get('source')
  const extra = get('extra')
  const file = get('file')
  const confirm = get('confirm')
  const result = get('result')
  const status = get('status')
  const run = get('run')
  const api = globalThis.Waterbrr.workbench
  const hints = {
    chroma: 'Paste a JSON array with the same keys in each row. Output is a shared header and rows, not the original JSON schema.',
    pruner: 'Paste prose and optionally add a question. This is a lossy preview. Compare it with the original before use.',
    splice: 'Paste text here before putting it into an AI site. Credential detection can miss secrets. Review the output. Secret handles cannot be restored by this panel.',
    delta: 'Paste the exact earlier baseline and the new version. Only use the result in a chat that already has that baseline.',
    chrysalis: 'Paste a transcript with USER: and ASSISTANT: at the start of turns. A capsule can omit prose. Review it before reuse.',
    xylem: 'Paste HTML source. The extractor keeps selected content, not the full page. Review text and tables before use.',
    image: 'Choose a static PNG between 32 and 1536 pixels on each side, up to 12 MiB. Compare the crop before downloading, as it can remove visual detail.'
  }
  let urls = []
  let revision = 0
  function reset() {
    revision += 1
    api.clearAliases()
    for (const url of urls) URL.revokeObjectURL(url)
    urls = []
    for (const id of ['original', 'optimized']) get(id).removeAttribute('src')
    get('download').removeAttribute('href')
    result.value = ''
    get('result-wrap').hidden = true
    get('restore').hidden = true
    run.disabled = false
    status.textContent = 'Nothing has been sent.'
  }
  function layout() {
    const mode = engine.value
    get('hint').textContent = hints[mode]
    get('extra-wrap').hidden = !['delta', 'pruner'].includes(mode)
    get('extra-label').textContent = mode === 'delta' ? 'Exact earlier baseline' : 'Question (optional)'
    get('source-label').textContent = mode === 'delta' ? 'New version' : 'Input'
    get('source-wrap').hidden = mode === 'image'
    get('file-wrap').hidden = mode !== 'image'
    get('confirm-wrap').hidden = mode !== 'delta'
  }
  function clear() {
    source.value = ''
    extra.value = ''
    file.value = ''
    confirm.checked = false
    reset()
  }
  engine.addEventListener('change', () => {
    clear()
    layout()
  })
  for (const el of [source, extra, file, confirm]) {
    el.addEventListener('input', () => {
      if (el === extra || el === source) confirm.checked = false
      reset()
    })
  }
  get('clear').addEventListener('click', clear)
  run.addEventListener('click', async () => {
    reset()
    const seq = revision
    const mode = engine.value
    if (mode === 'delta' && !confirm.checked) {
      status.textContent = 'Confirm the destination has the exact baseline.'
      return
    }
    run.disabled = true
    try {
      if (mode === 'image') {
        const input = file.files.item(0)
        const output = await api.imagePlan(input)
        if (seq !== revision) return
        if (!output) {
          status.textContent = 'No eligible smaller crop. Original unchanged.'
          return
        }
        const origUrl = URL.createObjectURL(input)
        const optUrl = URL.createObjectURL(output)
        urls = [origUrl, optUrl]
        get('original').src = origUrl
        get('optimized').src = optUrl
        get('download').href = optUrl
        get('image-result').hidden = false
        get('text-result').hidden = true
        status.textContent = 'Compare both images before downloading. Nothing was attached.'
      } else {
        const plan = api.textPlan(mode, source.value, extra.value)
        if (!plan) {
          status.textContent = 'No eligible result for this input. Original unchanged.'
          return
        }
        result.value = plan.text
        get('image-result').hidden = true
        get('text-result').hidden = false
        get('restore').hidden = mode !== 'splice' || !plan.aliases
        status.textContent = `${plan.before} to ${plan.after} estimated tokens. Review before copying. Nothing was sent.`
      }
      get('result-wrap').hidden = false
    } catch {
      if (seq === revision) status.textContent = 'The engine could not process this input. Original unchanged.'
    } finally {
      if (seq === revision) run.disabled = false
    }
  })
  get('copy').addEventListener('click', async () => {
    if (!result.value || get('result-wrap').hidden) return
    const seq = revision
    try {
      await navigator.clipboard.writeText(result.value)
      if (seq === revision) status.textContent = 'Result copied. Nothing was sent.'
    } catch {
      if (seq === revision) {
        result.select()
        status.textContent = 'Clipboard unavailable. Copy the selected result manually.'
      }
    }
  })
  get('restore').addEventListener('click', () => {
    result.value = api.restore(result.value)
    get('restore').hidden = true
    status.textContent = 'Non-secret aliases restored. Review the result again before copying.'
  })
  addEventListener('pagehide', clear)
  layout()
}()

if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis
}
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis
}

export async function loadWaterbrrCore() {
  await import('../../src/core/tokenizer.js')
  await import('../../src/engines/splicer.js')
  await import('../../src/engines/xylem.js')
  await import('../../src/engines/chromamorph.js')
  await import('../../src/engines/pruner.js')
  await import('../../src/engines/differ.js')
  await import('../../src/engines/chrysalis.js')
  await import('../../src/extension/hud-actions.js')
  return globalThis.Waterbrr
}

if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis
}
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis
}

export async function loadWaterbrrCore() {
  await import('../../src/core/license-meter.js')
  await import('../../src/core/tokenizer.js')
  await import('../../src/core/router.js')
  await import('../../src/core/submod-operon.js')
  await import('../../src/engines/splicer.js')
  await import('../../src/engines/xylem.js')
  await import('../../src/engines/chromamorph.js')
  await import('../../src/engines/pruner.js')
  await import('../../src/engines/differ.js')
  await import('../../src/engines/chrysalis.js')
  return globalThis.Waterbrr
}

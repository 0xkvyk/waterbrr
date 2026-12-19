if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis
}
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis
}

export async function loadWaterbrrCore() {
  await import('../../src/tokenizer.js')
  await import('../../src/splicer.js')
  await import('../../src/xylem.js')
  await import('../../src/chromamorph.js')
  await import('../../src/pruner.js')
  await import('../../src/differ.js')
  return globalThis.Waterbrr
}

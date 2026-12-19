import './helpers/env.mjs'
import { runTriadV060Tests } from './unit/triad-v060.mjs'
import { runStressV060Suite } from './stress/stress-v060.mjs'

async function main() {
  await import('./unit/core-engines.mjs')
  await runTriadV060Tests()
  await runStressV060Suite()
  console.log('[ALL SUITES GREEN] waterbrr unit + triad + stress suites passed')
}

main().catch((err) => {
  console.error('[TEST FAILURE]', err)
  process.exit(1)
})

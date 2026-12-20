import './helpers/env.mjs'
import { runTriadV060Tests } from './unit/triad-v060.mjs'
import { runChrysalisV070UnitTests } from './unit/chrysalis-v070.mjs'
import { runStressV060Suite } from './stress/stress-v060.mjs'
import { runStressV070Suite } from './stress/stress-v070.mjs'

async function main() {
  await import('./unit/core-engines.mjs')
  await runTriadV060Tests()
  await runChrysalisV070UnitTests()
  await runStressV060Suite()
  await runStressV070Suite()
  console.log('[ALL SUITES GREEN] waterbrr v0.7.0 unit + triad + chrysalis + stress suites passed')
}

main().catch((err) => {
  console.error('[TEST FAILURE]', err)
  process.exit(1)
})

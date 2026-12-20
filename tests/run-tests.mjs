import './helpers/env.mjs'
import { runTriadV060Tests } from './unit/triad-v060.mjs'
import { runChrysalisV070UnitTests } from './unit/chrysalis-v070.mjs'
import { runStressV060Suite } from './stress/stress-v060.mjs'
import { runStressV070Suite } from './stress/stress-v070.mjs'
import { runFullPipelineE2E } from './e2e/full-pipeline-e2e.mjs'

async function main() {
  await import('./unit/core-engines.mjs')
  await runTriadV060Tests()
  await runChrysalisV070UnitTests()
  await runStressV060Suite()
  await runStressV070Suite()
  await runFullPipelineE2E()
  console.log('[ALL SUITES GREEN] waterbrr unit + triad + chrysalis + stress + full E2E suites passed')
}

main().catch((err) => {
  console.error('[TEST FAILURE]', err)
  process.exit(1)
})

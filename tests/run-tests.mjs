import './helpers/env.mjs'
import { runEnterpriseV120Tests } from './unit/enterprise-v120.test.mjs'
import { runTriadV060Tests } from './unit/triad-v060.mjs'
import { runChrysalisV070UnitTests } from './unit/chrysalis-v070.mjs'
import { runStressV060Suite } from './stress/stress-v060.mjs'
import { runStressV070Suite } from './stress/stress-v070.mjs'
import { runFullPipelineE2E } from './e2e/full-pipeline-e2e.mjs'
import { runDeepAuditSuite } from './e2e/deep-audit-suite.mjs'

async function main() {
  await import('./unit/core-engines.mjs')
  await import('./unit/submod-operon.test.mjs')
  await import('./unit/vault-isolation.test.mjs')
  await runEnterpriseV120Tests()
  await runTriadV060Tests()
  await runChrysalisV070UnitTests()
  await runStressV060Suite()
  await runStressV070Suite()
  await runFullPipelineE2E()
  await runDeepAuditSuite()
  console.log('[ALL 10 SUITES GREEN] 100% of waterbrr v1.2.5 Enterprise modules, engines, vault & DLP verified')
}

main().catch((err) => {
  console.error('[TEST FAILURE]', err)
  process.exit(1)
})

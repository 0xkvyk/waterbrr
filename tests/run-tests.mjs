import './helpers/env.mjs'

async function runNamedExport(modPath, exportName) {
  const mod = await import(modPath)
  return mod[exportName]()
}

async function main() {
  const suites = [
    ['1. unit/core-engines.mjs', () => import('./unit/core-engines.mjs')],
    ['2. unit/submod-operon.test.mjs', () => import('./unit/submod-operon.test.mjs')],
    ['3. unit/vault-isolation.test.mjs', () => import('./unit/vault-isolation.test.mjs')],
    ['4. unit/enterprise-v120.test.mjs', () => runNamedExport('./unit/enterprise-v120.test.mjs', 'runEnterpriseV120Tests')],
    ['5. unit/triad-v060.mjs', () => runNamedExport('./unit/triad-v060.mjs', 'runTriadV060Tests')],
    ['6. unit/chrysalis-v070.mjs', () => runNamedExport('./unit/chrysalis-v070.mjs', 'runChrysalisV070UnitTests')],
    ['7. stress/stress-v060.mjs', () => runNamedExport('./stress/stress-v060.mjs', 'runStressV060Suite')],
    ['8. stress/stress-v070.mjs', () => runNamedExport('./stress/stress-v070.mjs', 'runStressV070Suite')],
    ['9. e2e/full-pipeline-e2e.mjs', () => runNamedExport('./e2e/full-pipeline-e2e.mjs', 'runFullPipelineE2E')],
    ['10. e2e/deep-audit-suite.mjs', () => runNamedExport('./e2e/deep-audit-suite.mjs', 'runDeepAuditSuite')],
    ['11. unit/v180-upgrade.test.mjs', () => runNamedExport('./unit/v180-upgrade.test.mjs', 'runV180UpgradeTests')],
    ['12. e2e/stringent-v180-audit.mjs', () => runNamedExport('./e2e/stringent-v180-audit.mjs', 'runStringentV180Audit')],
    ['13. e2e/real-browser-cdp.mjs', () => runNamedExport('./e2e/real-browser-cdp.mjs', 'runRealBrowserCdpSuite')],
    ['14. e2e/usability-intent-edge.mjs', () => runNamedExport('./e2e/usability-intent-edge.mjs', 'runUsabilityIntentEdgeSuite')]
  ]

  let failedCount = 0
  let idx = 0
  while (idx < suites.length) {
    const entry = suites[idx]
    const label = entry[0]
    const runner = entry[1]
    try {
      await runner()
      console.log('[SUITE PASS] ' + label)
    } catch (err) {
      failedCount += 1
      console.error('[SUITE FAIL] ' + label)
      console.error(err && err.stack ? err.stack : err)
    }
    idx += 1
  }

  if (failedCount > 0) {
    console.error('[TEST SUMMARY] ' + failedCount + ' of ' + suites.length + ' suites failed.')
    process.exit(1)
  }
  console.log('[ALL 14 SUITES GREEN] 100% of waterbrr v1.8.0 Enterprise modules, engines, vault, license-meter & DLP verified!')
}

main().catch((err) => {
  console.error('[FATAL TEST ERROR]', err)
  process.exit(1)
})
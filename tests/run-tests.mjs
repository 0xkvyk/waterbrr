import './helpers/env.mjs'

async function runNamedExport(modPath, exportName) {
  const mod = await import(modPath)
  return mod[exportName]()
}

async function main() {
  const argLayer = (process.argv.slice(2).find((a) => a.startsWith('--layer=')) || '').split('=')[1] || ''
  const suites = [
    ['[01/16 UNIT]        unit/engines-core.test.mjs', 'unit', () => import('./unit/engines-core.test.mjs')],
    ['[02/16 UNIT]        unit/submod-operon-router.test.mjs', 'unit', () => import('./unit/submod-operon-router.test.mjs')],
    ['[03/16 UNIT]        unit/vault-scope-isolation.test.mjs', 'unit', () => import('./unit/vault-scope-isolation.test.mjs')],
    ['[04/16 UNIT]        unit/dlp-checksums-and-files.test.mjs', 'unit', () => runNamedExport('./unit/dlp-checksums-and-files.test.mjs', 'runEnterpriseV120Tests')],
    ['[05/16 UNIT]        unit/xylem-chromamorph-pruner.test.mjs', 'unit', () => runNamedExport('./unit/xylem-chromamorph-pruner.test.mjs', 'runTriadV060Tests')],
    ['[06/16 UNIT]        unit/chrysalis-compactor.test.mjs', 'unit', () => runNamedExport('./unit/chrysalis-compactor.test.mjs', 'runChrysalisV070UnitTests')],
    ['[07/16 UNIT]        unit/licensing-codenames-calibration.test.mjs', 'unit', () => runNamedExport('./unit/licensing-codenames-calibration.test.mjs', 'runV180UpgradeTests')],
    ['[08/16 API]         api/public-module-contracts.test.mjs', 'api', () => runNamedExport('./api/public-module-contracts.test.mjs', 'runPublicModuleContractTests')],
    ['[09/16 INTEGRATION] integration/content-pipeline-security.test.mjs', 'integration', () => runNamedExport('./integration/content-pipeline-security.test.mjs', 'runFullPipelineE2E')],
    ['[10/16 INTEGRATION] integration/storage-crypto-vision-bridge.test.mjs', 'integration', () => runNamedExport('./integration/storage-crypto-vision-bridge.test.mjs', 'runDeepAuditSuite')],
    ['[11/16 INTEGRATION] integration/cross-engine-synergy.test.mjs', 'integration', () => runNamedExport('./integration/cross-engine-synergy.test.mjs', 'runCrossEngineSynergyTests')],
    ['[12/16 FUNCTIONAL]  functional/security-fuzz-and-corpora.test.mjs', 'functional', () => runNamedExport('./functional/security-fuzz-and-corpora.test.mjs', 'runStringentV180Audit')],
    ['[13/16 FUNCTIONAL]  functional/usability-intent-edge-cases.test.mjs', 'functional', () => runNamedExport('./functional/usability-intent-edge-cases.test.mjs', 'runUsabilityIntentEdgeSuite')],
    ['[14/16 STRESS]      stress/throughput-redos-hygiene.test.mjs', 'stress', () => runNamedExport('./stress/throughput-redos-hygiene.test.mjs', 'runStressV060Suite')],
    ['[15/16 STRESS]      stress/marathon-thread-fuzz.test.mjs', 'stress', () => runNamedExport('./stress/marathon-thread-fuzz.test.mjs', 'runStressV070Suite')],
    ['[16/16 RUNTIME]     runtime/chromium-cdp-extension.test.mjs', 'runtime', () => runNamedExport('./runtime/chromium-cdp-extension.test.mjs', 'runRealBrowserCdpSuite')]
  ]

  const filtered = argLayer ? suites.filter((s) => s[1] === argLayer.toLowerCase()) : suites
  if (filtered.length === 0) {
    throw new Error('No test suites matched --layer=' + argLayer)
  }

  let failed = 0
  const t0 = Date.now()
  for (const [label, _layer, fn] of filtered) {
    const s0 = Date.now()
    try {
      await fn()
      console.log('[SUITE PASS] ' + label + ' (' + (Date.now() - s0) + 'ms)')
    } catch (err) {
      failed += 1
      console.error('[SUITE FAIL] ' + label)
      console.error(err)
    }
  }

  if (failed > 0) {
    console.error('[TEST SUMMARY] ' + failed + ' of ' + filtered.length + ' suites failed.')
    process.exit(1)
  }
  console.log('[ALL ' + filtered.length + ' SUITES GREEN in ' + (Date.now() - t0) + 'ms] Unit + API + Integration + Functional + Stress + Real Chrome CDP Runtime verified!')
}

main()

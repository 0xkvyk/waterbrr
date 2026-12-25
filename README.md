# waterbrr (v1.3.2)

Local-first Chrome extension (Manifest V3) for client-side Data Loss Prevention (DLP) and prompt token compression on ChatGPT, Claude, and Gemini.

Everything runs inside the browser tab and a local offscreen worker. There are no external servers, API calls, or telemetry endpoints (`connect-src 'none'`).

---

## What It Does

1. **Pre-send secret & PII vaulting:** Detects API keys, JWTs, PEM blocks, database URIs, and checksum-validated PII/PHI (Singapore NRIC/FIN mod-11, Luhn payment cards, ISO-13616 IBAN mod-97, US SSN, MyKad, emails, phone numbers, MRNs) before a prompt is sent. Sensitive strings are replaced with short local handles (`_k1`, `_t1`, `_e1`) stored in an `O(1)` conversation-scoped `IndexedDB` vault encrypted with a non-extractable WebCrypto `AES-256-GCM` key.
2. **Local DOM & clipboard restoration:** Non-secret handles (`_u1` URLs, `_p1` paths) expand automatically in streaming AI replies. Secret and PII handles stay masked on screen by default and restore onto your local clipboard when you press `Ctrl+C` or click **Copy code** on a `<pre><code>` block.
3. **Zero-cloud file & screenshot inspection:** Intercepts file uploads and drag-and-drop events (`.csv`, `.tsv`, `.json`, `.txt`, `.log`, `.env`, `.pem`, `.eml`, `.rtf`, `.docx`, `.xlsx`, `.pptx`, `.odt`, `.ods`, `.odp`, `.pdf`, and images). Strips metadata, decodes `/FlateDecode` + `/ToUnicode` CMap + `TJ` PDF text streams, provides an interactive blackout canvas for screenshots and scanned PDFs, and holds encrypted or opaque binary containers (`.zip`, `.7z`, `.doc`, `.xls`, `.sqlite`) fail-closed.
4. **Deterministic prompt compression:** Compresses JSON, Markdown pipe tables, Excel TSV pastes, repetitive server logs, HTML clipboard pastes, multi-turn chat history, code edits, and screenshots in sub-millisecond P50 latency.

---

## Compression Tiers

Switch tiers from the toolbar popup (`W` icon):

| Tier | Behavior | Measured Active Reduction (1,500-case V8 suite) |
| :--- | :--- | :--- |
| **Safe** | Vaults all secrets/PII and minifies whitespace in standalone JSON and explicit fenced `json` blocks. Does not alter prose, tables, logs, or images. | **7.4%** |
| **Balanced** (default) | Lossless `TOON` schema packing with constant-column `meta:` factoring and `CircumfixSchema` (`col(pfx*sfx)`) sub-cell delimiter factoring, template-frequency log folding, semantic HTML stripping, polite-filler pruning with 2-hop entity protection, 3-line unified code diffs, and `1.0x` border cropping on screenshots. | **70.5%** |
| **Max Cut** | Adds query-anchored column projection on wide tables, `[Nx ... ms=min..max]` range-carrier log folding, telegraphic prose compression, tighter multi-turn thread capsules, and `0.78x` tile-snapped HiDPI cropping on large screenshots (`>= 720px`). | **77.5%** |

---

## Engine Architecture

| Module | Role |
| :--- | :--- |
| `src/core/enterprise-dlp.js` `src/core/pdf-dlp-engine.js` | Checksummed PII/PHI scanner, streaming byte-capped ZIP/OOXML/ODF XML extractor (including footnotes and speaker notes), `2,000`-stream PDF CMap/TJ parser, multi-page scan stitcher, and fail-closed archive gate. |
| `src/core/vault.js` `src/engines/splicer.js` | `O(1)` `host::pathname`-scoped handle store backed by non-extractable `AES-256-GCM` in `IndexedDB` with URL AAD binding, streaming-safe DOM rehydration (`(?=\D)`), and local copy restoration. |
| `src/core/lossless-pack.js` `src/engines/chromamorph.js` | Bijective `TOON` table encoder (`rows[N]{cols}:`) with in-memory round-trip verification, `BigInt` exact decimal aggregates (`sum`, `avg`, `min`, `max`), constant-column `meta:` factoring, and `CircumfixSchema` (`col(pfx*sfx)`) for shared CIDR, pod, SHA, and path affixes. |
| `src/engines/pruner.js` `src/core/submod-operon.js` | BM25+ submodular prose pruner (`OccamSink`) with Porter stemming, normative/negation locks, blockquote authority demotion, 2-hop rare-entity bridge rescue (`ProofBridge`), shared-subject operon factoring, and `Max Cut` telegraphic compression. |
| `src/engines/xylem.js` | `XylemDOM` HTML clipboard cleaner. Strips `<nav>`, `<footer>`, ads, tracking query parameters, and hidden prompt-injection nodes (`display:none`, `opacity:0`, `font-size:0`, `aria-hidden`). |
| `src/engines/differ.js` | `DeltaSpike` cross-turn code/config diff emitter (`[SUPERSEDES #c1]`) so follow-up edits send only changed hunks. |
| `src/engines/chrysalis.js` | Multi-turn chat compactor that extracts constraints and latest `fn:`/`cls:`/`sql:` code blocks while dropping superseded iterations. |
| `src/engines/imagepack.js` | `FoveaPack` 2D contrast border cropper and dead-band compactor snapped to `28px` (Claude) and `32px` (ChatGPT/Gemini) vision patch grids. |

---

## Live Browser V8 Benchmark (v1.3.2)

Measured live in Chromium V8 (`src/extension/stress-suite.html`, Seed `3049406932`, `1,500` cases per tier / `4,500` total runs, zero fallbacks, `0.10 ms` P50 / `1.80 ms` P95):

| Suite | Cases | Input Tok | Safe Saved | Balanced Saved | Max Cut Saved |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1. JSON & Nested Envelopes (TOON + BigInt) | 150/150 | 167,558 | 18.7% | 78.4% | 78.4% |
| 2. Markdown Pipe & Wide TSV Tables | 120/120 | 34,173 | 0.0% | 61.6% | 61.6% |
| 3. SRE Heartbeat Logs & Stack Traces | 130/130 | 42,600 | 0.0% | 77.1% | 83.5% |
| 4. Prose + Negations + Multi-Part Recall | 130/130 | 11,700 | 0.0% | 60.0% | 60.0% |
| 5. SpliceBPE URLs, Paths & Cloud Keys | 100/100 | 10,900 | 16.5% | 54.1% | 54.1% |
| 6. DeltaSpike Cross-Turn Code Diffs | 100/100 | 32,366 | 0.0% | 78.7% | 78.7% |
| 7. Chrysalis Threads & XylemDOM HTML | 120/120 | 17,340 | 0.0% | 60.6% | 61.2% |
| 8. ImagePack / FoveaPack Vision PNGs | 50/50 | 41,382 | 0.0% | 39.2% | 42.3% |
| 9. Enterprise PII Checksums (NRIC, Luhn, IBAN) | 120/120 | 5,966 | 59.4% | 59.4% | 59.4% |
| 10. Binary PDF (Flate+TJ), XLSX & DOCX File DLP | 80/80 | 4,839 | 48.3% | 48.3% | 48.3% |
| 11. Adversarial Checksum & Hands-Off Guards | 100/100 | 1,295 | 0.0% | 0.0% | 0.0% |
| 12. Wide 10-Col JSON + Query Projection | 100/100 | 248,178 | 5.8% | 79.6% | 91.5% |
| 13. Wide 9-Col Pipe & TSV + Query Projection | 100/100 | 85,582 | 0.0% | 55.3% | 71.1% |
| 14. Multi-Paragraph Briefing + Telegraphic Max | 100/100 | 19,100 | 0.0% | 41.4% | 58.1% |
| **Total Active (1,400 active + 100 guards)** | **1500/1500** | **722,979** | **7.4%** | **70.5%** | **77.5%** |

---

## Project Layout

```text
waterbrr/
|-- manifest.json                       # Chrome MV3 manifest (v1.3.2, connect-src 'none')
|-- .github/workflows/ci.yml            # Node 22 syntax gate + 10-suite test runner
|-- src/
|   |-- core/                           # Tokenizer, PDF/Enterprise DLP, AES-GCM vault, router, lossless-pack
|   |-- engines/                        # XylemDOM, ChromaMorph, OccamSink, SpliceBPE, DeltaSpike, Chrysalis, FoveaPack
|   `-- extension/                      # Content HUD, MAIN-world firewall, popup, Live Split Workbench, Stress Suite
|-- tests/
|   |-- run-tests.mjs                   # Runs all 10 unit, stress, vault-isolation, and E2E suites
|   |-- unit/                           # Core engines, SubMod-Operon, Vault isolation, Enterprise DLP, Triad, Chrysalis
|   |-- stress/                         # 300-sentence & 200x12 latency/idempotency + 24-turn marathon tests
|   `-- e2e/                            # Full pipeline DOM HUD E2E + cryptographic/wire audit tests
`-- benchmarks/
    |-- run-bench.mjs                   # CLI token & latency benchmark
    `-- monte-carlo-stress.mjs          # Procedural fuzzing & invariant runner
```

---

## Local Setup

1. Open `chrome://extensions` in Chrome, Brave, or Edge.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose the `waterbrr` directory.
4. Pin **waterbrr** in the toolbar to switch tiers, inspect local compliance logs, open the **Live Split Workbench**, or run the **1,500-Test Live Stress Audit**.

---

## Enterprise Managed Policy (`chrome.storage.managed`)

Administrators can enforce settings via Group Policy / MDM (`src/extension/managed-schema.json`):

| Key | Type | Policy Effect |
| :--- | :--- | :--- |
| `enterpriseForceDlp` | `boolean` | Locks master protection, pre-send secret/PII interception, screenshot review, and file DLP on. |
| `disallowBypass` | `boolean` | Hides the **Allow Raw** button on held files and blocks `Undo` raw send overrides. |
| `forcedCompressionMode` | `string` | Locks the optimization tier across popup and tabs (`"safe"`, `"balanced"`, or `"max"`). |

---

## Running Tests

Requires Node.js 20+ (no npm install needed):

```bash
node tests/run-tests.mjs
node benchmarks/monte-carlo-stress.mjs
```

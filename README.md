# waterbrr (v1.2.5 Enterprise)

**Zero-Cloud Enterprise AI Data Loss Prevention (DLP) & Local Prompt Compression for ChatGPT, Claude, and Gemini.**

`waterbrr` is a local-first, zero-server Chrome Manifest V3 extension that protects sensitive enterprise data (PII/PHI, credentials, source secrets, CSVs, Office documents, PDFs, and screenshots) and compresses bloated prompts inside the browser before a single byte leaves the tab.

---

## Core Security & Privacy Guarantees

| Guarantee | Enforcement Mechanism |
| :--- | :--- |
| **Zero Cloud / Zero Telemetry** | Extension pages enforce `content_security_policy` with `connect-src 'none'` and `object-src 'none'`. Zero external APIs, analytics beacons, or remote workers exist anywhere in the codebase. |
| **Unified O(1) Non-Extractable Vault** | Vaulted secrets and PII (`_e1`, `_k1`, `_t1`, `_u1`, `_p1`, `_i1`, `_a1`, `_h1`) are isolated per `host::pathname` conversation scope and encrypted in `IndexedDB` using a **non-extractable WebCrypto `AES-256-GCM` `CryptoKey`** with URL Additional Authenticated Data (AAD) binding. Raw key bytes are never exported to `chrome.storage` or `localStorage`. |
| **Triple-Lock Outbound DLP Shield** | Combines Slot-0 `document_start` capture (`Enter`, `Ctrl/Cmd+Enter`, `submit`, `paste`, `drop`, `change`, send-button pointer events), synchronous `0 ms` paste arming, and a `MAIN`-world `fetch`/`XMLHttpRequest` wire firewall. |
| **Masked DOM + Working Local Copy** | Keep `_k1` / `_t1` / `_e1` handles masked inside the live chat DOM for screen-share safety while automatically restoring working values onto your local clipboard on `Ctrl+C` or `<pre><code>` **Copy code** clicks. |
| **Deterministic Zero-Semicolon JS** | Entire `src/`, `tests/`, and `benchmarks/` JavaScript tree is dependency-free vanilla JS verified under strict syntax and zero-exfiltration gates. |

---

## Optimization Tiers

Switch tiers anytime from the top-right **`W` Command Deck** popup:

| Tier | What Runs | Best Use Case |
| :--- | :--- | :--- |
| **Balanced (Default)** | Full Enterprise PII/Secret DLP + lossless schema-once TOON table packing (keeps all columns) + template-frequency log folding + semantic HTML cleanup + polite-fluff pruning + `FoveaPack` margin crop. | Daily engineering, clinical, and enterprise chat where follow-up questions may reference other columns. |
| **Max Cut** | Everything in Balanced **plus** query-anchored column/row projection on wide JSON/Pipe/TSV tables (`allowProjection: true`), tighter submodular prose budgets, and telegraphic prose compression. | One-shot high-token analytical queries over wide tables, telemetry dumps, and long incident briefings. |
| **Safe (Lossless + DLP)** | **100% of Enterprise PII/Secret & File DLP** + lexical JSON whitespace minification only. Zero lossy text, table, or image transformations. | Strict compliance, legal/contract review, and verbatim code editing. |

---

## Seven Local Compression Engines + Enterprise File DLP

| Layer | Module | Responsibility |
| :--- | :--- | :--- |
| **1. Enterprise DLP & Deep File Inspector** | `src/core/enterprise-dlp.js` `src/core/pdf-dlp-engine.js` | Checksum-verified PII/PHI & secret detection (SG NRIC/FIN mod-11, Luhn payment cards, ISO-13616 IBAN mod-97, SSN, MyKad, emails, phones, MRNs, PEM/API/DB keys). Inspects `.csv`/`.json`/`.txt`/`.env`/`.pem`/`.eml`/`.rtf`, streaming-capped `.docx`/`.xlsx`/`.pptx`/`.odt`/`.ods`/`.odp` XML archives (including footnotes & speaker notes), `2,000`-stream `/FlateDecode` + `/ToUnicode` CMap + `TJ`-kerned PDFs (including Hybrid text+image & multi-page JPEG scans), and places opaque `.zip`/`.7z`/`.doc`/`.xls`/`.sqlite` containers under a **Fail-Closed Zero-Trust Hold**. |
| **2. Interactive Canvas Redaction Studio** | `src/extension/content.js` `src/extension/offscreen.js` | Strips EXIF/GPS metadata, runs CSP-safe local OCR bounding-box detection when supported by the host OS/browser, and provides drag-to-blackout canvas redaction on screenshots and scanned PDF pages prior to upload. |
| **3. XylemDOM** | `src/engines/xylem.js` | Strips `<nav>`, `<footer>`, ads, tracking parameters (`utm_*`, `fbclid`), and hidden prompt-injection nodes (`display:none`, `opacity:0`, `font-size:0`, `aria-hidden`) from rich HTML pastes while linearizing tables and infoboxes. |
| **4. ChromaMorph & LosslessPack** | `src/engines/chromamorph.js` `src/core/lossless-pack.js` | Transcodes homogeneous JSON arrays, nested JSON envelopes, JSONL, Markdown pipe tables, and wide Excel TSV grids into compact `rows[N]{cols}:` TOON schemas with round-trip verification and exact `BigInt` decimal statistics (`sum`, `avg`, `min`, `max`). |
| **5. OccamSink & SubMod-Operon** | `src/engines/pruner.js` `src/core/submod-operon.js` | Dynamic noise-floor BM25+ prose pruner with Porter stemming, normative/negation/modal hard locks, redundant constraint clone deduplication, shared-subject operon factoring, and `Max Cut` telegraphic compression. |
| **6. SpliceBPE & Unified Vault** | `src/engines/splicer.js` `src/core/vault.js` | Replaces high-token URLs, file paths, UUIDs, ARNs, secrets, and PII with compact 2-token handles (`_u1`, `_k1`, `_t1`, `_e1`) backed by `O(1)` scoped RAM + encrypted `IndexedDB` persistence and streaming-safe DOM restoration. |
| **7. DeltaSpike, Chrysalis & FoveaPack** | `src/engines/differ.js` `src/engines/chrysalis.js` `src/engines/imagepack.js` | **DeltaSpike** emits minimal `[SUPERSEDES]` line diffs across turns. **Chrysalis** compacts multi-turn chat threads into a portable capsule while excising superseded `fn:`/`cls:`/`sql:` code revisions. **FoveaPack** crops uniform screenshot borders, collapses empty interior dead-bands, and snaps dimensions to `28px`/`32px` VLM patch grids. |

---

## Repository Layout

```text
waterbrr/
|-- manifest.json                       # Chrome MV3 manifest (v1.2.5, strict CSP, managed schema)
|-- .github/workflows/ci.yml            # Node 22 syntax gate + full 10-suite automated CI runner
|-- src/
|   |-- core/
|   |   |-- tokenizer.js                # Offline token estimator + structural/secret DLP patterns
|   |   |-- pdf-dlp-engine.js           # Streaming FlateDecode, ToUnicode CMap & TJ PDF inspector
|   |   |-- enterprise-dlp.js           # Checksummed PII/PHI, OOXML/ODF archive & Hybrid PDF DLP
|   |   |-- private-redact.js           # Stateless [REDACTED_*] scrubber for popup Private Paste
|   |   |-- vault.js                    # Unified O(1) scoped AES-256-GCM IndexedDB handle vault
|   |   |-- router.js                   # Prose / code / table / log block-type router
|   |   |-- submod-operon.js            # Submodular coverage selector + operon subject factoring
|   |   `-- lossless-pack.js            # Bijective TOON codec, O(N) TSV packer & safe log folder
|   |-- engines/
|   |   |-- xylem.js                    # XylemDOM semantic HTML cleaner & injection stripper
|   |   |-- chromamorph.js              # ChromaMorph JSON/Pipe/TSV transcoder & Max Cut projector
|   |   |-- pruner.js                   # OccamSink BM25+ pruner & Max Cut telegraphic compressor
|   |   |-- splicer.js                  # SpliceBPE handle splicer & streaming-safe DOM rehydrator
|   |   |-- differ.js                   # DeltaSpike cross-turn code/config diff engine
|   |   |-- chrysalis.js                # Chrysalis multi-turn thread capsule compactor
|   |   `-- imagepack.js                # FoveaPack 2D contrast cropper & VLM tile snapper
|   `-- extension/
|       |-- file-hook-main.js           # MAIN-world outbound fetch/XHR firewall & file-input bridge
|       |-- dlp-early-shield.js         # Isolated-world document_start Slot-0 event shield
|       |-- adapters.js                 # ProseMirror, Quill & textarea list-safe DOM adapters
|       |-- content.js                  # Single-instance Pill HUD, File Hold Modal & Canvas Studio
|       |-- background.js               # MV3 service worker, tab reload sync & Offscreen bridge
|       |-- offscreen.html / .js        # CSP-safe local Offscreen OCR worker
|       |-- private.html / .css / .js   # Toolbar Command Deck, Compliance Log & Private Paste
|       |-- workbench.html / .css / .js # Live Split Studio across all 7 engines & File DLP
|       |-- stress-suite.html / .js     # 1,500-case Live V8 Zero-Fallback & 3-Tier Delta Audit
|       |-- managed-schema.json         # Enterprise MDM policy schema (chrome.storage.managed)
|       `-- icons/                      # 16x16, 48x48, and 128x128 extension icons
|-- tests/
|   |-- run-tests.mjs                   # Unified runner for all 10 unit, stress, and E2E suites
|   |-- unit/                           # Core engines, SubMod-Operon, Vault isolation, Enterprise v1.2, Triad, Chrysalis
|   |-- stress/                         # 300-sentence & 200x12 latency/idempotency + 24-turn marathon suites
|   `-- e2e/                            # Full pipeline DOM HUD E2E + Deep cryptographic/wire audit suite
`-- benchmarks/
    |-- run-bench.mjs                   # Token reduction & latency benchmark runner
    `-- monte-carlo-stress.mjs          # Procedural Monte Carlo invariant & fuzzing harness
```

---

## Installation (Unpacked Chrome Extension)

1. Open `chrome://extensions` in Google Chrome, Brave, or Microsoft Edge.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select the `waterbrr` root directory.
4. Pin **waterbrr** (`W` gem icon) in the browser toolbar to access Optimization Tiers, Enterprise DLP controls, the **Live Split Workbench**, and the **1,500-Test Live Stress Audit**.

---

## Enterprise MDM Policy (`chrome.storage.managed`)

IT administrators can lock organization-wide enforcement via Group Policy / MDM using `src/extension/managed-schema.json`:

| Policy Key | Type | Effect When `true` |
| :--- | :--- | :--- |
| `enterpriseForceDlp` | `boolean` | Locks Master Protection, Pre-Send Secret/PII Interception, and File Upload DLP ON across all managed browsers. |
| `disallowRawBypass` | `boolean` | Removes the **Allow Raw** override button on held files and disables raw send bypasses for unscannable/sensitive items. |
| `forceReviewScreenshots` | `boolean` | Requires interactive Canvas Redaction Studio inspection on every pasted or dropped screenshot. |

---

## Verification & Testing

Run the complete 10-suite Node.js automated test harness (zero external npm packages required, Node 20/22+):

```bash
# Run all 10 unit, stress, vault-isolation, Enterprise v1.2 DLP, and E2E suites
node tests/run-tests.mjs

# Run procedural Monte Carlo benchmark harness
node benchmarks/monte-carlo-stress.mjs
```

To run the **4,500-run Live Browser V8 Differential Audit** (`Safe` vs. `Balanced` vs. `Max Cut` across 14 real engine, PDF/Office/ZIP, Canvas, and adversarial guard suites):
1. Click the **`W`** toolbar icon in Chrome.
2. Click **`Run 1,500-Test Live Stress Audit`**.
3. Click **`Compare All 3 Tiers Live (4,500 Runs)`** to compute the live side-by-side token delta matrix.

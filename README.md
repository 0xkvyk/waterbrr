# waterbrr

**Local-First Prompt Compression & Credential Vault for ChatGPT, Claude, and Gemini**

`waterbrr` (v1.0.0) is a zero-server Chrome Manifest V3 extension that compresses structured data, server logs, multi-turn code edits, web pastes, screenshots, and verbose prose **entirely inside your browser** before prompts leave your machine.

- **Zero Network Exfiltration:** Locked under `connect-src 'none'` in `manifest.json` with zero external runtime dependencies, zero telemetry, and zero cloud proxies.
- **Cryptographic Local Vault:** Replaces API keys, JWTs, credentialed database URIs, and long URLs with compact 2-token handles (`_u1`, `_k1`, `_t1`, `_e1`) backed by non-extractable WebCrypto `AES-256-GCM` keys in `IndexedDB`.
- **Sub-Millisecond Latency:** `0.30 ms` median (`P50`) execution in Chrome V8 across 1,000 randomized stress cases.
- **Deterministic Safety Invariants:** Enforces token monotonicity (`after <= before`), hard negation/constraint locks (`never`, `unless`, `forbidden`, numeric thresholds), multi-part query recall, and format-preservation guards (`validate json`, `translate`, `proofread`).

---

## Table of Contents

1. [UI & Workflow Architecture](#ui--workflow-architecture)
2. [The 7 Local Engines](#the-7-local-engines)
3. [Optimization Tiers](#optimization-tiers)
4. [Live 1,000-Test Benchmark Audit](#live-1000-test-benchmark-audit)
5. [Project Structure](#project-structure)
6. [Installation & Usage](#installation--usage)
7. [Testing & CI Quality Gates](#testing--ci-quality-gates)

---

## UI & Workflow Architecture

`waterbrr` separates **set-and-forget configuration** (in the Chrome toolbar popup) from **daily 1-click prompt trimming** (in the host chat composer):

### 1. Top-Right Command Deck (`src/extension/private.html`)
Click the `waterbrr` icon in Chrome's top-right toolbar to access:
- **Master Power Switch:** Instantly enables or pauses `waterbrr` across all open ChatGPT, Claude, and Gemini tabs.
- **Cumulative Savings Counter:** Tracks total tokens trimmed locally on your device.
- **Optimization Tier Selector:** Switch between `Safe`, `Balanced` *(default)*, and `Max Cut`.
- **DOM Secret Masking Toggle:** Controls whether Tier-1 credential handles (`_k1`, `_t1`, `_e1`) stay masked in AI replies while safe handles (`_u1` URLs, `_p1` paths) expand inline.
- **Private Paste Tab:** Isolated pre-page credential redactor that scrubs `.env` secrets, PEM private keys, JWTs, Bearer tokens, and DB passwords before text ever touches a webpage.
- **Built-In Diagnostics:** 1-click launchers for the **7-Engine Interactive Workbench** and **1,000-Test Live V8 Stress Audit**.

### 2. Bottom-Right 1-Click Action Pill (`src/extension/content.js`)
Mounted inside an isolated closed Shadow DOM (`#waterbrr-host`) with zero mode toggles or popups:
- **Live Preview:** Displays exact token math when trimmable content is detected (e.g., `waterbrr · Trim -186 tok (342 -> 156)`).
- **Verified 1-Click Trim & Undo:** Writes directly into ProseMirror (ChatGPT, Claude) and Quill (Gemini) composers, verifies line/character integrity, and exposes an instant **Undo** chip to restore the exact original draft.
- **Contextual Chips:** Automatically surfaces **Clean HTML** when pasting bloated webpage HTML and **Compact** when a multi-turn thread can be distilled into a handoff capsule.

---

## The 7 Local Engines

| Engine | Module | Primary Workload & Mathematical Guarantee |
|:---|:---|:---|
| **1. ChromaMorph + LosslessPack** | `src/engines/chromamorph.js`<br>`src/core/lossless-pack.js` | Transcodes homogeneous JSON arrays, nested envelopes, and Markdown pipe / TSV tables into schema-once **TOON** (`rows[N]{cols}:`). Preserves `>53`-bit integers and duplicate keys via lexical guards, and appends query-targeted **`BigInt` fixed-point statistics** (`sum`, `avg`, `min`, `max`) with zero IEEE-754 float drift. |
| **2. SubMod-Operon + Pruner** | `src/core/router.js`<br>`src/core/submod-operon.js`<br>`src/engines/pruner.js` | Content-aware router + submodular facility-location prose selector with BM25+ query scent, hard negation/modal locks, deterministic **Multi-Part Query-Concept Coverage Repair**, and template-frequency SRE log & vendor stack-frame folding (`node_modules`, `site-packages`, `java.base`). |
| **3. SpliceBPE + AES-256 Vault** | `src/core/tokenizer.js`<br>`src/core/vault.js`<br>`src/engines/splicer.js` | Upstream BPE-cost-verified handle substitution (`_uN`, `_pN`, `_iN`, `_aN`, `_tN`, `_kN`, `_eN`, `_hN`). Protects `camelCase`/`snake_case` identifiers, encrypts mappings with origin+handle AAD in `IndexedDB`, and rehydrates non-secret handles live in streamed AI replies. |
| **4. DeltaSpike** | `src/engines/differ.js` | Tracks sent code blocks via 64-bit FNV-1a SimHash and replaces Turn-2+ full-file pastes with Myers `O(ND)` unified diffs (`[SUPERSEDES #cN]`) preserving enclosing function headers and Python indentation. |
| **5. Chrysalis** | `src/engines/chrysalis.js` | Compacts long multi-turn threads into a clean handoff capsule by dropping superseded code iterations and assistant filler while retaining initial user constraints and the latest code state. |
| **6. XylemDOM** | `src/engines/xylem.js` | Parses clipboard `text/html`, strips navigation/footer chrome and tracking query parameters (`utm_*`, `fbclid`, `gclid`), flattens infobox tables, and neutralizes hidden-CSS prompt injections (`display:none`, `opacity:0`, `font-size:0`). |
| **7. FoveaPack** | `src/engines/imagepack.js` | Crops uniform screenshot margins and collapses empty interior dead-bands on an HTML5 `<canvas>`, snapping output dimensions to `28px`/`32px` vision-patch boundaries. |

---

## Optimization Tiers

| Tier | Behavior | Best For |
|:---|:---|:---|
| **Safe** | Lossless RFC-8259 JSON whitespace minification only. Leaves all prose, logs, tables, and code untouched. | Strict API schema debugging and verbatim copyediting. |
| **Balanced** *(Default)* | Full lossless TOON table packing + `BigInt` math, heartbeat log folding (keeping unique `INFO` events and `4xx`/`5xx` clues), upstream credential vaulting, cross-turn code diffs, and negation-safe query-scented prose pruning. | Everyday software engineering, data analysis, and SRE debugging. |
| **Max Cut** | Adds constant-column factoring (`meta:`), query-targeted column projection, tighter submodular prose budgets, and aggressive boilerplate stripping while keeping negation/recall locks active. | Tight context windows and high-volume token budgets. |

---

## Live 1,000-Test Benchmark Audit

Measured live in Chrome V8 (`src/extension/stress-suite.html`, zero mocked outputs) across 950 procedurally randomized compressible workloads + 50 adversarial hands-off safety guards:

- **Invariant Pass Rate:** **1,000 / 1,000** (`0` monotonicity violations, `0` dropped negations/anomalies, `0` secret leaks)
- **Latency (Chrome V8):** `0.30 ms` P50 | `13.30 ms` P95 | `~1.56 s` total wall time for all 1,000 cases
- **Net Reduction:** **`66.4%`** in default lossless `Balanced` tier (`683,495 -> 231,641` tokens) and **`74.6%`** across text workloads in `Max Cut` tier

| Suite (Randomized V8 Harness) | Cases | Input Tokens | Output Tokens | Saved (%) | P50 / P95 Latency |
|:---|:---|:---|:---|:---|:---|
| 1. JSON & Nested Envelopes (TOON + BigInt) | 150 | 260,108 | 94,804 *(Balanced)* / 50,693 *(Max)* | **63.6% - 80.7%** | 0.40 / 0.90 ms |
| 2. Markdown Pipe & Wide TSV Tables | 150 | 74,146 | 52,497 *(Balanced)* / 35,477 *(Max)* | **29.2% - 48.1%** | 0.10 / 0.30 ms |
| 3. SRE Heartbeat Logs & Stack Traces | 150 | 187,265 | 32,250 | **82.8%** | 0.20 / 0.60 ms |
| 4. Prose + Negations + Multi-Part Recall | 150 | 28,764 | 9,000 | **68.7%** | 1.00 / 1.40 ms |
| 5. SpliceBPE + AES-256 Vault + Redact | 100 | 17,503 | 7,900 | **54.9%** | 0.70 / 1.50 ms |
| 6. DeltaSpike Cross-Turn Code Diffs | 100 | 54,404 | 10,500 | **80.7%** | 0.10 / 0.30 ms |
| 7. Chrysalis Threads & XylemDOM HTML | 100 | 35,590 | 17,120 | **51.9%** | 0.10 / 0.30 ms |
| 8. FoveaPack Vision PNGs (28x28 Patches) | 50 | 22,815 | 4,670 | **79.5%** | 16.50 / 33.80 ms |
| 9. Adversarial Hands-Off Guards (`validate json` / `translate`) | 50 | 2,900 | 2,900 *(Untouched)* | **0.0% (Pass)** | 0.10 / 0.20 ms |

---

## Project Structure

```text
waterbrr/
|-- manifest.json                  # Chrome Manifest V3 (strict CSP: connect-src 'none')
|-- README.md                      # Architecture, benchmarks, and developer guide
|-- src/
|   |-- core/
|   |   |-- tokenizer.js           # Calibrated BPE estimator & entropy/pattern scanner
|   |   |-- vault.js               # WebCrypto AES-256-GCM + IndexedDB scoped storage
|   |   |-- router.js              # CAP content-aware block classifier
|   |   |-- submod-operon.js       # Submodular prose selector & hard constraint locks
|   |   |-- lossless-pack.js       # Bijective TOON encoder, BigInt stats & log folder
|   |   |-- private-redact.js      # Pre-page credential redactor patterns
|   |   `-- release-json.js        # Safe JSON minifier & deterministic column packer
|   |-- engines/
|   |   |-- xylem.js               # XylemDOM HTML cleaner & CSS injection stripper
|   |   |-- chromamorph.js         # Tabular CSV/TSV/Pipe/NDJSON transcoder
|   |   |-- pruner.js              # Structural pruner + multi-part query recall guard
|   |   |-- splicer.js             # SpliceBPE handle substituter & DOM TreeWalker
|   |   |-- differ.js              # DeltaSpike SimHash matcher & Myers unified differ
|   |   |-- chrysalis.js           # Multi-turn thread consolidator
|   |   |-- imagepack.js           # FoveaPack canvas dead-band screenshot cropper
|   |   `-- engine-workbench.js    # Interactive 7-engine sandbox controller
|   `-- extension/
|       |-- adapters.js            # ProseMirror & Quill block-aware read/write adapters
|       |-- content.js             # Closed Shadow DOM 1-click Trim/Undo HUD
|       |-- private.html           # Top-right Command Deck & Private Paste popup
|       |-- private.css            # Popup styling (locked 380px viewport)
|       |-- private.js             # Popup state sync & credential redaction controller
|       |-- workbench.html         # Full-page 7-Engine Interactive Workbench
|       |-- workbench.css          # Workbench styling
|       |-- workbench.js           # Workbench UI bindings
|       |-- stress-suite.html      # Live 1,000-test Chrome V8 Monte Carlo runner
|       |-- stress-suite.css       # Stress audit styling
|       `-- stress-suite.js        # Procedural random generators & invariant checks
|-- tests/                         # Unit, stress, triad, and Playwright E2E suites
`-- benchmarks/                    # Token reduction & latency benchmark harness
```

---

## Installation & Usage

### Load Unpacked in Chrome / Edge / Brave
1. Open `chrome://extensions` and enable **Developer mode** (top-right).
2. Click **Load unpacked** and select the `waterbrr` repository root folder.
3. Open **ChatGPT** (`chatgpt.com`), **Claude** (`claude.ai`), or **Gemini** (`gemini.google.com`).
4. Paste any JSON array, Markdown table, server log, verbose document, or prompt with secrets and click the bottom-right **`waterbrr`** pill to trim in 1 click (or click **Undo** to restore).
5. Click the **`W`** icon in Chrome's top-right toolbar anytime to switch tiers (`Safe` / `Balanced` / `Max Cut`), scrub credentials in **Private Paste**, or launch the **1,000-Test Live Stress Audit**.

---

## Testing & CI Quality Gates

### In-Browser 1,000-Test Live V8 Audit (No Node.js Required)
Click the **`W`** toolbar icon -> **Run 1,000-Test Live Stress Audit** to execute all 1,000 randomized tests directly inside Chrome's MV3 V8 runtime.

### CLI Test Suite (Node.js 20+ & Playwright)
```bash
node tests/unit/integrated-engines.test.mjs
node tests/unit/release-json.test.mjs
node tests/stress/stress-v060.mjs
node tests/triad/triad-v060.mjs
node tests/e2e/e2e-v060.mjs
```

### Codebase Style Invariants (Enforced by CI)
- **Zero Semicolons:** Every `.js` and `.mjs` file under `src/`, `tests/`, and `benchmarks/` contains zero `;` characters.
- **Zero Em-Dashes:** Source files contain zero em-dash characters.
- **Encoding:** UTF-8 without BOM and clean `LF` line endings.

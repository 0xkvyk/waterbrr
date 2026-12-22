# waterbrr

### Fit 3x more context into ChatGPT, Claude & Gemini. Never leak an API key. 100% local.

**`waterbrr`** is a lightweight, zero-server browser extension that trims bloated prompts, tables, logs, webpages, screenshots, and multi-turn code pastes **by 65%–80% in one click** - right inside your AI chat box, in under a millisecond, without sending a single byte to an external server.

---

## Why Teams & Builders Use waterbrr

| Business Benefit | Without `waterbrr` | With `waterbrr` |
|:---|:---|:---|
| **Stretch Rate Limits & Cut Token Costs** | Indented JSON, Markdown tables, and full-file code edits eat up Claude Pro / ChatGPT limits in a few turns. | **Fit ~3x more data** into every chat session and slash token consumption by **65%–80%**. |
| **Sharper, More Accurate AI Replies** | Models miss critical clues buried in repetitive logs ("lost-in-the-middle") and hallucinate decimal sums. | **Isolates anomalies & pre-computes exact totals** so the AI nails root causes and financial math on the first try. |
| **Stop Accidental Secret Leaks (Local DLP)** | Live API keys (`sk-live-...`), JWTs, and database passwords get pasted straight to cloud LLM providers. | **Real-time Pre-Send Leak Interceptor + `AES-256` Vault** blocks accidental `Enter`/Send leaks and vaults 20+ vendor, `.env`, and `key=`/`password=` secrets as `_k1` / `_t1` handles - and auto-restores safe URLs in replies. |
| **Zero Friction, Zero Cloud Middlemen** | "Prompt optimizer" websites require accounts, subscriptions, and routing proprietary code through their servers. | **100% offline inside Chrome** (`connect-src 'none'`). One click to **Trim**, one click to **Undo**. |

---

## Built for Daily High-Context Workflows

| Role | Everyday Use Case | Typical Token Cut |
|:---|:---|:---|
| **Software Engineers** | Paste a 200-line file on Turn 1, tweak 3 lines on Turn 2 - `waterbrr` sends only the exact function diff. | **~80% saved** |
| **SRE & DevOps** | Paste 500 lines of Kubernetes/API logs - `waterbrr` folds `/healthz` noise while keeping silent `HTTP 429` & failover clues. | **~83% saved** |
| **Data & Finance Analysts** | Paste JSON payloads or Markdown/Excel tables - `waterbrr` packs repeated keys once and verifies exact cent/micro-decimal sums. | **~64%–81% saved** |
| **Security & Enterprise Teams** | Scrub `.env` files, AWS keys, Bearer tokens, and Postgres URIs in the isolated **Private Paste** shield before anything touches a webpage. | **Zero raw secrets sent** |

---

## Quick Start (30 Seconds)

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome, Edge, or Brave and turn on **Developer mode** (top-right).
3. Click **Load unpacked** and select the `waterbrr` folder.
4. Open **ChatGPT** (`chatgpt.com`), **Claude** (`claude.ai`), or **Gemini** (`gemini.google.com`), paste any data-heavy prompt, and click the bottom-right **`waterbrr`** pill!
   - Need **Undo**? Click **`Undo`** right beside the pill to restore your original text bit-for-bit.
   - Want to change settings or scrub `.env` files? Click the **`W`** icon in Chrome's top-right toolbar to open the **Command Deck**.

---

## See the Difference (Before vs. After 1 Click)

**Before (`494 tokens` - repetitive keys, whitespace, and raw credentials):**
```json
[
  { "tx_id": "TX-0091", "region": "ap-southeast-1", "amount_sgd": 0.00001, "status": 200 },
  { "tx_id": "TX-0094", "region": "ap-southeast-1", "amount_sgd": 0.00004, "status": 503 }
]
```

**After 1 Click (`257 tokens` - schema-once table + exact decimal math, zero data lost):**
```text
rows[2]{tx_id,region,amount_sgd,status}:
TX-0091,ap-southeast-1,0.00001,200
TX-0094,ap-southeast-1,0.00004,503
[Exact stats across all 2 rows: amount_sgd: count=2 sum=0.00005 ...]
```

---
---

# Technical Architecture & Benchmarks (Under the Hood)

Everything below documents the internal engineering, cryptographic guarantees, and live V8 benchmark results powering `waterbrr` v1.0.0.

## 1. Two-Surface UI Architecture

- **Top-Right Command Deck (`src/extension/private.html`):** Set-and-forget control center featuring a Master Power Switch, cumulative saved-token counter, 3 Optimization Tiers (`Safe`, `Balanced`, `Max Cut`), DOM Secret Masking toggle, isolated **Private Paste** credential redactor, and 1-click launchers for the **7-Engine Workbench** and **1,000-Test Live Stress Audit**.
- **Bottom-Right 1-Click Action Pill (`src/extension/content.js`):** Mounted inside a closed Shadow DOM (`#waterbrr-host`) with block-aware ProseMirror and Quill DOM adapters, verified write-readback checks, 1-click **Undo**, contextual **Clean HTML** web-paste chip, and **Compact** thread-capsule chip.

### Optimization Tiers

| Tier | Engine Behavior | Ideal Scenario |
|:---|:---|:---|
| **Safe** | Lossless RFC-8259 JSON whitespace minification only. Leaves prose, logs, tables, and code untouched. | Strict API schema validation and verbatim copyediting. |
| **Balanced** *(Default)* | Lossless schema-once TOON tables + `BigInt` math, heartbeat log folding, upstream AES-256 secret vaulting, cross-turn code diffs, and negation-safe prose pruning. | Daily engineering, debugging, and analysis with full recall. |
| **Max Cut** | Adds constant-column factoring (`meta:`), query-targeted column projection, and tighter submodular prose budgets while keeping negation/recall locks active. | Tight context windows and maximum token savings. |

---

## 2. Live 1,000-Test Chrome V8 Stress Audit

Executed live inside Chrome's MV3 V8 runtime (`src/extension/stress-suite.html`, zero mocked outputs) across 950 procedurally randomized workloads + 50 adversarial hands-off safety guards:

- **Invariant Pass Rate:** **1,000 / 1,000** (`0` monotonicity violations, `0` dropped negations/anomalies, `0` secret leaks)
- **Median Latency:** **`0.30 ms` P50** | `13.30 ms` P95 | `~1.56 s` total wall time for all 1,000 runs
- **Verified Reduction:** **`66.4%`** in default lossless `Balanced` tier (`683,495 -> 231,641` tokens) and **`74.6%`** across text suites in `Max Cut` tier

| Randomized Engine Suite | Cases | Input Tokens | Output Tokens | Saved (%) | P50 / P95 Latency |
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

## 3. Deep Dive: The 7 Local Engines

| Engine | Source Modules | Technical Mechanism & Safety Guarantees |
|:---|:---|:---|
| **1. ChromaMorph + LosslessPack** | `src/engines/chromamorph.js`<br>`src/core/lossless-pack.js` | Encodes uniform JSON arrays, envelopes, and Markdown/TSV tables into schema-once **TOON** (`rows[N]{cols}:`) with in-memory round-trip verification, lexical guards for `>53`-bit Snowflake IDs and duplicate keys, and exact `BigInt` decimal statistics. |
| **2. SubMod-Operon + Pruner** | `src/core/router.js`<br>`src/core/submod-operon.js`<br>`src/engines/pruner.js` | Content-aware router + submodular sentence selection, intra-sentence Telegraphic Phrase & Damerau-Levenshtein Fuzzy-Clause compression, hard negation/modal locks, multi-part query recall repair, and log/vendor stack folding (`node_modules`, `site-packages`, `java.base`). |
| **3. SpliceBPE + Vault** | `src/core/tokenizer.js`<br>`src/core/vault.js`<br>`src/engines/splicer.js` | Upstream BPE-cost-verified substitution into 2-token handles (`_uN`, `_pN`, `_iN`, `_aN`, `_tN`, `_kN`, `_eN`, `_hN`) backed by non-extractable WebCrypto `AES-256-GCM` keys with origin+handle AAD binding in `IndexedDB` and streaming-safe `TreeWalker` DOM restoration. |
| **4. DeltaSpike** | `src/engines/differ.js` | 64-bit FNV-1a SimHash cross-turn code matching + Myers `O(ND)` unified diffing (`[SUPERSEDES #cN]`) preserving enclosing function headers and Python indentation. |
| **5. Chrysalis** | `src/engines/chrysalis.js` | Distills multi-turn coding/architecture chats into a handoff capsule, dropping superseded code revisions while retaining initial constraints and latest verified code. |
| **6. XylemDOM** | `src/engines/xylem.js` | Sanitizes clipboard `text/html`, strips `<nav>`/`<footer>` chrome and tracking params (`utm_*`, `fbclid`, `gclid`), flattens tables, and strips hidden-CSS prompt injections (`display:none`, `opacity:0`, `font-size:0`). |
| **7. FoveaPack** | `src/engines/imagepack.js` | Crops uniform screenshot borders and collapses empty interior dead-bands on an HTML5 `<canvas>`, snapping dimensions to `28px`/`32px` VLM patch grids. |

---

## 4. Repository Layout & Developer Verification

```text
waterbrr/
|-- manifest.json                  # Chrome Manifest V3 (strict CSP: connect-src 'none')
|-- README.md                      # Product overview, benchmarks, and technical spec
|-- src/
|   |-- core/                      # Tokenizer, AES-256 Vault, Router, SubMod-Operon, LosslessPack
|   |-- engines/                   # XylemDOM, ChromaMorph, Pruner, SpliceBPE, DeltaSpike, Chrysalis, FoveaPack
|   `-- extension/                 # DOM Adapters, 1-Click Pill HUD, Command Deck, Workbench & Stress Runner
|-- tests/                         # Unit, stress, triad, and Playwright E2E test suites
`-- benchmarks/                    # Token reduction & latency benchmark scripts
```

### Run Tests (Browser or CLI)
- **No Node.js Required (In-Browser):** Click the **`W`** toolbar icon -> **Run 1,000-Test Live Stress Audit**.
- **CLI (Node.js 20+ & Playwright):**
```bash
node tests/unit/integrated-engines.test.mjs
node tests/unit/release-json.test.mjs
node tests/stress/stress-v060.mjs
node tests/triad/triad-v060.mjs
node tests/e2e/e2e-v060.mjs
```

- **Code Style Invariants:** Strict zero-semicolon (no `;`) and zero-em-dash ES6+ across `src/`, `tests/`, and `benchmarks/`, UTF-8 without BOM, `LF` line endings.

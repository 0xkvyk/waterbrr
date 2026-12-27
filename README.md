# waterbrr (v1.7.0 Enterprise)

**Shrink long AI prompts and shield sensitive data locally in Chrome before a single byte leaves your browser.**

`waterbrr` is a local-first, zero-server Chrome Manifest V3 extension built for **ChatGPT**, **Claude**, and **Google Gemini**. It sits quietly inside your browser, compresses bulky tables, API payloads, server logs, code diffs, and multi-passage context in milliseconds, and intercepts credentials, regulated IDs, and sensitive file uploads before they hit cloud AI endpoints.

No cloud relay. No API keys. No telemetry. Everything runs 100% locally in Chrome V8 under a strict `connect-src 'none'` Content Security Policy.

---

## Why People and Teams Use waterbrr

| Problem in Daily AI Work | How waterbrr Solves It Locally |
|---|---|
| **Bloated prompts burn context limits and slow replies** | Packs repetitive JSON, CSV, TSV, Markdown tables, server logs, screenshots, and multi-doc passages into compact, LLM-readable representations in under 5 ms. |
| **Accidental copy-paste leaks of keys, PII, and internal files** | Scans prompts and file uploads (`PDF`, `DOCX`, `XLSX`, `CSV`, `JSON`, `TXT`, images) locally in your browser and swaps secrets/IDs with short reversible handles (`_k1`, `_e1`). |
| **Redacted replies become hard to read** | Automatically unmasks `_k1` and `_e1` handles back to their real values on your screen and when you click Copy, while cloud logs only ever see the placeholder token. |
| **Complex toolbars get in the way of writing** | Gives you a clean 1-click **Trim + Undo** pill right beside the chat box, while keeping power settings tucked inside the toolbar **Command Deck** and **Live Split Workbench**. |

---

## How It Works in Everyday Use

### 1. The On-Page 1-Click Pill (`Trim` + `Undo`)
- **Left-click the pill:** Compresses your current draft in ChatGPT, Claude, or Gemini and shows exact tokens saved.
- **Right-click the pill:** Cycles cleanly through the three optimization tiers (`Balanced` -> `Max Cut` -> `Safe`).
- **Click `Undo`:** Restores your original text character-for-character.
- **Click `Compact -XX%` (on long chats):** Compacts multi-turn history into a clean state capsule, bridges active `_k1`/`_e1` vault handles, opens a fresh chat, and pre-fills the composer in 1 click (`Shift+Click` copies only).

### 2. The Toolbar Command Deck (`W` Icon)
Click the `waterbrr` icon in Chrome's top-right toolbar to toggle the extension on or off, choose your default tier, control live AI-reply unmasking, or launch the **Workbench**, **Private Paste**, **Stress Suite**, or **Real-World Benchmark**.

### 3. Live Split Workbench & Redaction Studio
- **Workbench v2.0 (`src/extension/workbench.html`):** Side-by-side live editor (70 ms debounce) where you can test all 7 engines on your own data, inspect stage-by-stage token receipts, view the local RAM vault map, and preview AI reply restoration.
- **Interactive Redaction Studio:** When you paste or drag a screenshot or PDF containing sensitive text, `waterbrr` inspects it locally (including `/FlateDecode` + `/ToUnicode` PDF streams and offscreen OCR) and lets you paint solid blackout bars before upload.

---

## Choose Your Optimization Tier

| Tier | Best For | What Runs Under the Hood |
|---|---|---|
| **Safe** | Legal, financial, or exact-wording prompts | **100% Lossless:** Minifies bare/fenced JSON whitespace and runs full Enterprise DLP secret + PII vaulting. Zero prose edits. |
| **Balanced** *(Default)* | Everyday engineering, data analysis, RAG context, logs | **Lossless Tables + Smart Context:** Packs flat and nested JSON/CSV/TSV/pipe tables into `TOON` with constant `meta:` + `CircumfixSchema` factoring, folds repeated server logs (`Apache`, `OpenSSH`, `Linux`), and bridges multi-document passages. |
| **Max Cut** | Huge context dumps near token limits | **Maximum Savings:** Adds query-aware column projection on tables, zero-context anchored diffs (`DeltaSpike`), cross-turn boilerplate deduplication (`Chrysalis`), HiDPI screenshot margin trimming (`ImagePack`), and tighter multi-passage pruning. |

---

<!-- wb-v170-benchmark-start -->
## Live Industry Benchmark & Held-Out Competitor Audit (v1.7.0)

Every metric below executes locally in Chromium V8 (`0` bytes cloud egress, `connect-src 'none'`) against verbatim public corpora using OpenAI's official **`o200k_base.tiktoken`** vocabulary (`199,998` BPE ranks, SHA-256-16 `446A9538CB6C348E`). Hover any `?` icon inside `real-bench.html` to inspect live `Before -> After` token examples and safety guarantees for each score.

- **Held-Out Provenance (SHA-256-16):** `SWE-bench Verified` `3C65242BDACD5C7D` | `NVIDIA Nemotron-PII` `CD35D5E6168F1057` | `AI4Privacy` `B731952B4D6C9440`
- **Baseline Provenance (SHA-256-16):** `HotpotQA` `68F446F67109ABB5` | `Apache` `C7EFA3EB686E3A96` | `OpenSSH` `1E4912727FA88245` | `Linux` `B3E20BC1AFE732AB`

### Arena 1: Real-World Prompt Compression (`192,449` Official `o200k_base` Tokens)

| Real User Workflow & Public Corpus | Target Bar | Standard Minifier | Vanilla TOON v1.0 | Naive TF-IDF Pruner | waterbrr Balanced | waterbrr Max Cut |
|---|---|---|---|---|---|---|
| 1. Flat API Table Lookup (`9,250` tok) | `40%-75%` (`100%` ans) | `19.5%` | `34.8%` | `27.8%` (breaks JSON) | **`52.7%`** (`100%` ans) | **`76.5%`** (`100%` ans) |
| 2. Deep-Nested REST JSON (`32,820` tok) | `20%-35%` (`100%` lossless) | `13.2%` | `0.0%` | `31.9%` (invalid JSON) | **`29.0%`** (`100%` lossless) | **`29.0%`** (`100%` lossless) |
| 3. HotpotQA 10-Doc 2-Hop RAG (`40,751` tok) | `50%-65%` (`>=90%` facts) | `0.0%` | `0.0%` | `46.0%` (`55%` facts) | **`61.5%`** (`99%` facts) | **`66.2%`** (`99%` facts) |
| 4. LogHub Server Logs (`93,619` tok) | `50%-70%` (`100%` err classes) | `0.6%` | `0.0%` | `42.5%` (`76%` classes) | **`79.2%`** (`100%` classes) | **`83.5%`** (`100%` classes) |
| 5. SWE-bench Bug Reports (`16,009` tok) | `10%-25%` (`>=95%` syms) | `1.8%` | `0.0%` | `33.6%` (mangles code) | **`5.1%`** (`100%` syms, Code-Safe) | **`6.6%`** (`98%` syms, Code-Safe) |

*Note on Workflow 5 (`SWE-bench Verified`): ~60% of each 320-token Python issue is literal traceback/reproduction code. `waterbrr` intentionally preserves code blocks and patch symbols intact (`5.1%-6.6%` prose cut, `2.8x-3.7x` whitespace minification) rather than mangling code syntax.*

### Arena 2: Held-Out Client-Side Privacy & Secret DLP (`offset=1000`, Full-Span Boundary Verified)

| Held-Out Security / Privacy Benchmark | Target Bar | Secret-Only | Naive PII Regex | Checksum-Only | waterbrr 3-State T/L/R |
|---|---|---|---|---|---|
| 1. NVIDIA Nemotron-PII Held-Out (`146` spans) | `>=75%-95%` | `0.0%` | `83.6%` | `38.4%` | **`97.9%` (`143/146`)** |
| 2. AI4Privacy Held-Out International (`65` spans) | `>=75%-95%` | `0.0%` | `83.1%` | `38.5%` | **`92.3%` (`60/65`)** |
| **Pooled Held-Out Structured Recall (`211` spans)** | **`>=85%-92%`** | `0.0%` | `83.4%` | `38.4%` | **`96.2%` (`203/211`)** |
| 3. React Commits + SWE-bench Patches FPR (`80` items) | `<=1.5% FPR` | `0.0%` | `23.8%` (`19/80`) | `0.0%` | **`0.0%` (`0/80`)** |

### 3-Tier Differential V8 Stress Harness (`4,500` Zero-Fallback Runs)

- **Invariant Pass Rate:** `1,500 / 1,500` per tier (`4,500 / 4,500` total across Safe `7.3%`, Balanced `69.1%`, and Max Cut `77.4%`), including `100 / 100` adversarial checksum/hands-off guards and lossless Multiple-Choice Quiz (`QuizGuardLossless`) protection.
- **In-Tab V8 Latency:** `0.20 ms` P50 (`1.70 ms` P95) with `0 MB` neural weights.
- **Reproduce Live in Browser:** Run `powershell -ExecutionPolicy Bypass -File .\benchmarks\fetch-real-corpora.ps1`, load the unpacked extension in `chrome://extensions`, and open `src/extension/real-bench.html` and `src/extension/stress-suite.html`.
<!-- wb-v170-benchmark-end -->

## Core Engine & Security Stack

| Module | File | Role |
|---|---|---|
| **ChromaMorph & LosslessPack** | `src/engines/chromamorph.js`, `src/core/lossless-pack.js` | Bijective `TOON` schema-once table encoding, `BigInt` decimal stats, `CircumfixSchema` (`col(prefix*suffix)`), `NestedDecommute` depth-3 REST flattening, and `MultiRegimeLog` folding. |
| **OccamSink & SubMod-Operon** | `src/core/submod-operon.js`, `src/engines/pruner.js` | Dynamic noise-floor BM25+ with Porter stemming, submodular diversity, 2-hop `ProofBridge` + `HabitatBridge` passage grounding, and normative constraint locks. |
| **XylemDOM** | `src/engines/xylem.js` | Cleans pasted HTML clipboard trees (stripping nav/ads/scripts) and binds heading context cleanly. |
| **SpliceBPE, DeltaSpike & Chrysalis** | `src/engines/splicer.js`, `differ.js`, `chrysalis.js` | Local token handles (`_u1`, `_h1`, `_k1`), anchored unified code diffs, and cross-turn duplicate folding. |
| **ImagePack** | `src/engines/imagepack.js` | Client-side screenshot border trimming (`16px` HiDPI grid snap), safe downscaling, and WebP/JPEG re-encoding. |
| **Triple-Lock Enterprise DLP & Vault** | `src/core/enterprise-dlp.js`, `pdf-dlp-engine.js`, `vault.js`, `src/extension/dlp-early-shield.js`, `file-hook-main.js` | Slot-0 `document_start` event capture + `MAIN`-world `fetch`/`XHR`/file wire firewall + conversation-scoped `AES-256-GCM` non-extractable WebCrypto `IndexedDB` vault + magic-byte file spoofing inspection. |

---

## Quick Start (Install in 30 Seconds)

1. Clone or download this repository to your machine.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the root `waterbrr` folder (the folder containing `manifest.json`).
5. Open `chatgpt.com`, `claude.ai`, or `gemini.google.com` to use the bottom-right `waterbrr` pill, or click the **`W`** icon in Chrome's toolbar to open the Command Deck and Live Split Workbench.

---

## Running the Benchmarks & Verification Suites

| Suite | Command / Action | What It Verifies |
|---|---|---|
| **1. Download Official `o200k` + Public Corpora** | `powershell -ExecutionPolicy Bypass -File benchmarks/fetch-real-corpora.ps1` | Fetches OpenAI `o200k_base.tiktoken` + `HotpotQA`, `AI4Privacy`, `LogHub`, and live `GitHub`/`NPM` JSON into gitignored `.real-bench-cache/`. |
| **2. Run Real-World Benchmark in Chrome V8** | Click **`Open Real-World + Official o200k Bench`** inside `stress-suite.html` | Measures exact `o200k_base` BPE compression, recall, heuristic drift, and real DLP recall/FPR at USD 0 cost. |
| **3. Run 4,500-Check Invariant Stress Suite** | Open **Stress Suite** from the `W` toolbar popup and click **Compare All 3 Tiers Live** | Verifies monotonicity, `BigInt` exactness, NRIC/Luhn/IBAN negative guards, and PDF stream parsing across 1,500 procedural cases x 3 tiers. |
| **4. Run Node Unit & CI Suites** | `node tests/run-tests.mjs` | Executes all 10 unit, vault-isolation, triad, and enterprise security test suites. |

---

## License

MIT

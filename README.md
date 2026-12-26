# waterbrr (v1.5.0 Enterprise)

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

## Verified Real-World Benchmark (Official OpenAI `o200k_base.tiktoken`, USD 0 API Cost)

Unlike synthetic benchmarks that test an engine on self-generated templates, `waterbrr` includes an offline reproducible benchmark (`src/extension/real-bench.html`) that downloads **OpenAI's official 199,998-rank `o200k_base.tiktoken` vocabulary** (`SHA-256: 446A9538CB6C348E`) and **8 real public datasets** (`HotpotQA`, `AI4Privacy`, `LogHub`, and live `GitHub` / `NPM` REST APIs).

| Real Public Dataset | Cases | Raw `o200k` Tokens | `JSON.stringify` | Vanilla TOON | waterbrr Balanced | waterbrr Max Cut |
|---|---|---|---|---|---|---|
| **R1: Live GitHub & NPM API Tables** (`vscode`, `react`, `npm`) | 3 tables (75 rows) | 9,250 | 19.5% | 34.3% | **52.7%** (100% recall) | **76.5%** (100% recall) |
| **R2: Raw Deep-Nested API JSON** (Unflattened GitHub/NPM) | 3 payloads | 32,820 | 13.2% | N/A | **28.4%** (100% lossless) | **28.4%** (100% lossless) |
| **R3: Official HotpotQA** (Wikipedia 10-Doc 2-Hop Distractor) | 30 docs | 40,751 | 0.0% | N/A | **61.5%** (92% ans / 96% facts) | **66.2%** (92% ans / 96% facts) |
| **R4: Official LogHub** (`Apache`, `OpenSSH` & `Linux` Logs) | 30 windows (2,400 lines) | 94,027 | 0.0% | N/A | **58.8%** (100% crit lines) | **67.6%** (100% crit lines) |

### Real-World Client-Side DLP Evaluation (`AI4Privacy` + `facebook/react` Commits)
- **Structured High-Risk PII Recall (`AI4Privacy` Email, Phone, Card, SSN, IBAN, IP, DOB):** **`61.4%` (`43/70`)** using deterministic checksums, format parsers, and Allosteric R-state co-occurrence gating (`0 MB` model weights).
- **Real Developer Workflow False-Positive Rate (`facebook/react` Commits & 40-char SHAs):** **`0.0% FPR (0/30)`** with built-in SPDX license (`Apache-2.0`), package version (`13.0.3.1`), millisecond (`12 ms.`), and private CIDR (`10.x`, `192.168.x`) guards.

### Honest Architectural Boundaries
We believe in transparent engineering claims:
1. **Deterministic Checksum/Credential DLP vs. Neural NER:** `waterbrr` catches API keys, JWTs, PEM private keys, connection strings, Luhn payment cards, Singapore NRIC/FIN (mod-11), ISO-13616 IBANs (mod-97), US SSNs, MyKad, public IPv4/IPv6, MAC addresses, emails, and international phone numbers in `< 1 ms` with `0 MB` of neural weights. It does **not** run a 100 MB Named-Entity Recognition (NER) model, so uncontextualized bare first names (*"Sarah"*), job titles, or city names (`~23%` unfiltered all-label recall on `AI4Privacy`) are outside regex scope unless labeled (`Patient: ...`, `Mr./Dr. ...`).
2. **Lossless Tables vs. Heuristic Prose Pruning:** `Safe` mode and `Balanced` tabular/JSON packing (`verifyToonRoundTrip` + `BigInt` exact decimal summaries) are **100% lossless**. Multi-paragraph prose pruning (`OccamSink` / `HabitatBridge`) is **lexical**, retaining `92%-95%` of 2-hop Wikipedia facts at `61.5%` compression; keep **`Safe`** selected whenever every prose Nuance must stay verbatim.

---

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

# waterbrr (v1.7.0 Enterprise)

**Shrink long AI prompts and shield sensitive data locally in Chrome before a single byte leaves your browser.**

`waterbrr` is a local-first, zero-server Chrome Manifest V3 extension built for **ChatGPT** (`chatgpt.com`), **Claude** (`claude.ai`), and **Google Gemini** (`gemini.google.com`). Developed under **Contrapoise** (`contrapoise.com`), it runs 100% locally inside Chromium V8, compressing bulky tables, deep REST JSON payloads, server logs, code diffs, screenshots, and multi-passage RAG context in milliseconds while intercepting credentials, regulated IDs, and sensitive file uploads before they hit cloud AI endpoints.

No cloud relay. No API keys. No telemetry. Everything executes 100% locally in Chrome V8 under a strict `connect-src 'none'` Content Security Policy (`0 MB` neural weights, `0` bytes cloud egress, `USD 0` runtime cost).

> **Mandatory Onboarding Spec for AI Coding Agents:** This `README.md` serves as both the user guide (Sections 1-5) and the authoritative `58`-file architecture, invariant, and coding-law specification (Sections 6-10). **Any AI assistant inspecting, debugging, or modifying `waterbrr` must read Sections 6 through 10 in full before proposing any code or scripts.**

---

## 1. Why People and Teams Use waterbrr

| Problem in Daily AI Work | How waterbrr Solves It Locally |
|---|---|
| **Bloated prompts burn context limits and slow replies** | Packs repetitive JSON, CSV, TSV, Markdown tables, server logs, screenshots, and multi-doc passages into compact, LLM-readable representations in under 5 ms (`0.20 ms` P50, `1.70 ms` P95). |
| **Accidental copy-paste leaks of keys, PII, and internal files** | Scans typed/pasted prompts and file uploads (`PDF`, `DOCX`, `XLSX`, `CSV`, `JSON`, `TXT`, images) locally in your browser and swaps secrets/IDs with short reversible handles (`_k1`, `_e1`). |
| **Redacted replies become hard to read** | Automatically unmasks `_k1` and `_e1` handles back to their real values on your screen and when you click Copy, while cloud logs only ever see the placeholder token. |
| **Naive redactors break URLs and multiple-choice quizzes** | Keeps first-seen public URLs verbatim in-band (stripping ad-tracking params while preserving functional params like `timezone`) and locks Multiple-Choice Question cliques (`QuizGuardLossless`) so LLMs never lose browsing slugs or answer choices. |
| **Complex toolbars get in the way of writing** | Gives you a clean 1-click **Trim + Undo** pill right beside the chat box, while keeping power settings tucked inside the toolbar **Command Deck**, **Private Paste**, and **Live Split Workbench**. |

---

## 2. How It Works in Everyday Use

### 1. The On-Page 1-Click Pill (`Trim` + `Undo` + `Compact`)
- **Left-click `Trim`:** Compresses your current draft in ChatGPT, Claude, or Gemini and shows exact tokens saved.
- **Right-click the pill:** Cycles cleanly through the three optimization tiers (`Balanced` -> `Max Cut` -> `Safe`).
- **Click `Undo`:** Restores your original text character-for-character.
- **Click `Compact -XX%` (on long chats):** Compacts multi-turn history into a clean state capsule (`Chrysalis`), stages only referenced `_k1`/`_e1` vault handles into `pending::<host>`, triggers a fresh native chat, pre-fills the composer, and places the cursor at `"Follow-up question: "` (`Shift+Click` copies only).

### 2. The Toolbar Command Deck (`W` Icon -> `src/extension/private.html`)
Click the `waterbrr` (`W`) icon in Chrome's top-right toolbar to toggle the extension on or off, choose your default tier, control live AI-reply unmasking, or launch the **Workbench**, **Private Paste**, **Stress Suite**, or **Real-World Benchmark**.

### 3. Live Split Workbench & Interactive Redaction Studio
- **Workbench v2.0 (`src/extension/workbench.html`):** Side-by-side live editor (`70 ms` debounce) where you can test all 7 engines on your own data, inspect stage-by-stage token receipts, view the local vault handle map, and preview AI reply restoration.
- **Interactive Redaction Studio (`src/extension/private.js`, `src/core/private-redact.js`, `src/core/pdf-dlp-engine.js`, `src/extension/offscreen.js`):** When you paste or drag a screenshot or PDF containing sensitive text, `waterbrr` inspects it locally (including `/FlateDecode` + `/ToUnicode` PDF streams and offscreen OCR) and lets you paint solid irreversible blackout bars before upload.

---

## 3. Choose Your Optimization Tier

Routed deterministically by `src/core/router.js`:

| Tier | Best For | What Runs Under the Hood |
|---|---|---|
| **Safe** | Legal, financial, or exact-wording prompts | **100% Lossless:** Minifies bare/fenced JSON whitespace (`RFC-8259`), strips hidden zero-measure HTML paste injections, and runs full Triple-Lock 3-State `T/L/R` Enterprise DLP secret + PII vaulting. Zero prose edits. |
| **Balanced** *(Default)* | Everyday engineering, data analysis, RAG context, logs | **Lossless Tables + Smart Context:** Packs flat and depth-3 nested JSON/CSV/TSV/pipe tables into `TOON` with constant `meta:` + `CircumfixSchema` factoring, folds repeated server logs (`Apache`, `OpenSSH`, `Linux`), deduplicates repeated URLs/hashes in-band (`SpliceBPE`), and bridges multi-document passages (`OccamSink` + `SubMod-Operon` + `ProofBridge` + `HabitatBridge`) with code and `QuizGuardLossless` locks. |
| **Max Cut** | Huge context dumps near token limits | **Maximum Savings:** Adds query-aware column projection on tables, zero-context anchored diffs (`DeltaSpike`), cross-turn boilerplate deduplication (`Chrysalis`), `16px` HiDPI screenshot margin trimming (`ImagePack`), and tighter multi-passage pruning while preserving code symbols and MCQ cliques. |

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

---

## 4. Quick Start (Install in 30 Seconds)

1. Clone or download this repository to your machine.
2. Open Chrome (`v120+`) and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the root `waterbrr` folder (the folder containing `manifest.json`). Confirm **zero** errors appear on the card.
5. Open `chatgpt.com`, `claude.ai`, or `gemini.google.com` to use the bottom-right `waterbrr` pill, or click the **`W`** icon in Chrome's toolbar to open the Command Deck, Private Paste, and Live Split Workbench.

---

## 5. Running the Benchmarks & Verification Suites

| Suite | Command / Action | What It Verifies |
|---|---|---|
| **1. Download Official `o200k` + Public Corpora** | `powershell -ExecutionPolicy Bypass -File benchmarks/fetch-real-corpora.ps1` | Fetches OpenAI `o200k_base.tiktoken` + `SWE-bench Verified`, `NVIDIA Nemotron-PII`, `AI4Privacy`, `HotpotQA`, `LogHub` (`Apache`, `OpenSSH`, `Linux`), and live REST JSON into gitignored `bench-cache-local/` (non-dot folder safe for Chrome MV3 loading). |
| **2. Run Real-World Benchmark in Chrome V8** | Open `src/extension/real-bench.html` from the `W` popup or `stress-suite.html` | Measures exact `o200k_base` BPE compression (`192,449` tokens), recall, heuristic drift, 3 live V8 competitor columns, `13` `?` visual diff hover cards, and held-out DLP recall/FPR at USD 0 cost. |
| **3. Run 4,500-Check Invariant Stress Suite** | Open **Stress Suite** (`src/extension/stress-suite.html`) and click **Compare All 3 Tiers Live** | Verifies tier monotonicity, `BigInt` exactness, NRIC/Luhn/IBAN negative guards, `QuizGuardLossless`, PDF `/FlateDecode` stream parsing, and `pending::<host>` cross-chat vault handoff across `1,500` procedural cases x `3` tiers. |
| **4. Run Node Unit, Stress & E2E CI Suites** | `node tests/run-tests.mjs` | Executes all automated Node unit, vault-isolation, triad, stress, and E2E pipeline suites (`exit code 0` required). |
| **5. Run CLI Benchmark & Monte Carlo Fuzzing** | `node benchmarks/run-bench.mjs` and `node benchmarks/monte-carlo-stress.mjs` | Runs headless compression/DLP benchmarks and randomized Monte Carlo invariant fuzzing against `benchmarks/pricing-2026.json`. |

---

## 6. Mandatory AI-Agent Coding & Patching Contract

Every file and developer script in `waterbrr` enforces **8 strict rules**. Breaking any rule causes Chrome MV3 load failures, hot-reload `SyntaxError` crashes, encoding corruption, or CI failures:

1. **Zero Semicolons (`;`) in `.js` and `.mjs`:**
   - Never terminate statements with `;` in JavaScript or ES module files. Prefer index-driven `while` loops over `for (a; b; c)` headers so source files remain semicolon-free.
2. **Zero Em-Dashes (`U+2014`) Anywhere in the Repository:**
   - Never emit `U+2014` in code, comments, UI strings, HTML, CSS, commit messages, or Markdown. Use colons, commas, parentheses, or spaced ASCII hyphens (` - `).
3. **Mandatory File-Scope IIFE Isolation (`wbIsolatedFileScope`):**
   - Re-injecting or hot-reloading Chrome MV3 scripts shares isolated-world top-level lexical scope.
   - Wrap top-level `const`, `let`, and internal helpers inside `(function wbIsolatedFileScope() { ... })()` and attach public exports idempotently onto `globalThis`. Bare top-level `const`/`let` declarations throw `SyntaxError` on hot-reload.
4. **ASCII `\uXXXX` Escapes Only in JS:**
   - Never write raw non-ASCII punctuation (such as raw middle dots or smart quotes) inside `.js`/`.mjs` files. Always write explicit escapes like `\u00B7` to prevent GBK / Windows-1252 mojibake (`F-09`).
5. **Stack-Safe Iterative Loops Only:**
   - Inputs routinely exceed `50,000+` log lines. Never use recursion, `Function.prototype.apply` on unbounded arrays, or spread calls (`Math.max(...arr)` / `arr.push(...large)`) that risk `RangeError: Maximum call stack size exceeded` (`F-10`).
6. **Chrome MV3 Directory Hygiene (Zero `_` or `.` Cache Folders in Repo):**
   - Chrome's unpacked MV3 loader rejects extensions containing `_`-prefixed folders (reserved for `_locales` - never create `_wb_chat_parts/` in root) and mishandles dot-cache directories (`.real-bench-cache/` is deprecated).
   - Cached corpora belong strictly in `bench-cache-local/`. Write any temporary split, build, or backup artifacts outside the repo in OS temp (`[System.IO.Path]::GetTempPath()`).
7. **Windows PowerShell 5.1 Patching Discipline:**
   - Keep **at most ONE dollar-sign character per line** in PowerShell scripts so chat Markdown/LaTeX parsers never corrupt inline spans. Split multi-variable calls (`Join-Path`, `Combine`, `.Replace`) across separate lines.
   - Prefix PowerShell variables with `wb` (for example `wbRoot`, `wbPath`) so scripts never collide with read-only automatic variables (`PID`, `Host`, `Error`, `Matches`).
   - Always write files with `New-Object System.Text.UTF8Encoding($false)` (UTF-8 **without** BOM) and pass multi-word `git commit` messages via a temp file (`git commit -F`).
8. **First-Principles Core Fixes Only (Zero Domain Monkey-Patches):**
   - Never wrap `content.js` or `pruner.js` in brittle shims, and never hardcode domain names (`"coursera"`, `"github"`, `"jira"`) to pass a test. Fix the root mathematical or structural cause inside `src/core/` or `src/engines/`.

---

## 7. Complete `58`-File Repository Map

```text
waterbrr/
|-- .gitignore                            # Ignores dist/, bench-cache-local/, node_modules/
|-- LICENSE                               # MIT License
|-- manifest.json                         # MV3 manifest: strict CSP (connect-src 'none'), document_start + document_end + MAIN world hooks, offscreen
|-- README.md                             # Product guide + authoritative AI-agent architecture & invariant spec
|-- .github/workflows/ci.yml              # GitHub Actions CI workflow running Node unit/stress/E2E gates
|
|-- benchmarks/                           # CORPORA FETCHER, PRICING & CLI HARNESSES (4 files)
|   |-- fetch-real-corpora.ps1            # PowerShell downloader populating bench-cache-local/ with SHA-256-16 verified public datasets + o200k_base.tiktoken
|   |-- monte-carlo-stress.mjs            # Randomized Monte Carlo invariant & edge-case stress runner
|   |-- pricing-2026.json                 # LLM token pricing reference matrix for cost-savings telemetry
|   `-- run-bench.mjs                     # Headless Node CLI benchmark runner
|
|-- src/core/                             # CORE ROUTER, TOKENIZER, DLP, VAULT & BINARY PARSERS (8 files)
|   |-- router.js                         # Master deterministic pipeline router across Safe, Balanced, and Max Cut tiers
|   |-- tokenizer.js                      # Exact o200k_base BPE rank loader, calibrated estimator, BPE-fertility/class-flip & unquoted prose secret gates
|   |-- enterprise-dlp.js                 # 3-State (T / L / R) secret + PII classifier (intrinsic checksums, hotword windows, column-header inheritance)
|   |-- vault.js                          # Conversation-scoped AES-256-GCM non-extractable WebCrypto IndexedDB vault (2,000-record LRU + pending::<host>)
|   |-- lossless-pack.js                  # RFC-8259 JSON / RFC-4180 CSV minifier, sparse XLSX coordinate padder, RFC-6570 %7B/%7D TOON packer, MultiRegimeLog
|   |-- pdf-dlp-engine.js                 # Local binary PDF stream parser (/FlateDecode inflation + /ToUnicode CMap text decoding + magic-byte verification)
|   |-- private-redact.js                 # Redaction bounding-box geometry & irreversible canvas blackout compositor
|   `-- submod-operon.js                  # Dynamic noise-floor BM25+, Porter stemmer & submodular diversity passage selector
|
|-- src/engines/                          # COMPRESSION, DIFFING, CONTEXT & IMAGE ENGINES (7 files)
|   |-- chromamorph.js                    # Bijective TOON table encoder, BigInt exact decimal column stats, CircumfixSchema(prefix*suffix), NestedDecommute
|   |-- chrysalis.js                      # Cross-turn duplicate/assistant-echo folder & state-capsule builder for 1-click Move to New Chat
|   |-- differ.js                         # DeltaSpike zero-context anchored unified diff compressor
|   |-- imagepack.js                      # Client-side screenshot border trimmer (16px HiDPI grid snap), safe downscaler & WebP/JPEG re-encoder
|   |-- pruner.js                         # OccamSink prose pruner, pruneTextWithCodeGuard (IDENT_EXTRACT_RE), normative locks & QuizGuardLossless MCQ shield
|   |-- splicer.js                        # SpliceBPE subword/hash deduplicator (_h1) & In-Band Witness URL reference compressor ([Ref _u1: URL])
|   `-- xylem.js                          # XylemDOM HTML paste tree sanitizer + ProofBridge (sentence entityDf) + HabitatBridge (habituation fold)
|
|-- src/extension/                        # CHROME MV3 RUNTIME, FIREWALL, ADAPTERS & STUDIO UIs (21 files)
|   |-- adapters.js                       # Platform DOM, React & ProseMirror composer/turn adapters for ChatGPT, Claude, and Gemini
|   |-- background.js                     # MV3 service worker managing badge state, offscreen document lifecycle & managed enterprise policies
|   |-- content.js                        # Isolated-world orchestrator: __wbEarlyQueue drain, TCOC paste diff, Trim/Undo/Compact pill, O(1) turn memoization, reply unmasking
|   |-- dlp-early-shield.js               # Slot-0 document_start capture listener queuing paste/drop/submit/file events pre-hydration
|   |-- file-hook-main.js                 # MAIN-world fetch / XHR / FormData / File wire firewall & binary magic-byte spoof detector
|   |-- managed-schema.json               # Chrome Enterprise managed policy schema (GPO / MDM organization config)
|   |-- offscreen.html / offscreen.js     # MV3 offscreen canvas/worker runtime for ImagePack, PDF rasterization & local OCR
|   |-- private.html / .js / .css         # Toolbar Command Deck ('W' popup) + standalone Private Paste & Interactive Redaction Studio
|   |-- real-bench.html / .js             # Live o200k Benchmark Studio (192,449 tokens, 3 live V8 competitors, 13 '?' visual diff hover cards)
|   |-- stress-suite.html / .js           # In-browser 4,500-run (1,500 x 3 tiers) differential invariant verification studio
|   |-- workbench.html / .js / .css       # Live Split Workbench v2.0 (70 ms debounced 7-engine inspector, receipts & vault map)
|   `-- icons/icon-{16,48,128}.png        # Extension icons
|
`-- tests/                                # AUTOMATED NODE & BROWSER VERIFICATION SUITES (13 files)
    |-- run-tests.mjs                     # Master Node test runner
    |-- helpers/env.mjs                   # Browser DOM / WebCrypto / IndexedDB / Chrome API polyfill environment for Node V8
    |-- unit/core-engines.mjs             # Unit assertions for ChromaMorph, LosslessPack, SpliceBPE, DeltaSpike, Xylem, OccamSink
    |-- unit/enterprise-v120.test.mjs     # 3-State T/L/R DLP recall, checksums, Basic Auth/webhooks, PDF streams & wire firewall tests
    |-- unit/submod-operon.test.mjs       # BM25+, Porter stemming, ProofBridge entityDf & submodular selection tests
    |-- unit/triad-v060.mjs               # Safe / Balanced / Max Cut monotonicity & lossless round-trip invariant suite
    |-- unit/chrysalis-v070.mjs           # Cross-turn folding & Chrysalis state-capsule synthesis tests
    |-- unit/vault-isolation.test.mjs     # AES-256-GCM thread scoping, 2,000-LRU eviction & pending::<host> New-Chat staging tests
    |-- stress/stress-v060.mjs            # Procedural fuzzing across malformed JSON/CSV, sparse sheets & unicode edge cases
    |-- stress/stress-v070.mjs            # Multi-turn, large log-burst & developer-code false-positive stress suite
    |-- e2e/full-pipeline-e2e.mjs         # End-to-end router + vault + AI-reply unmasking pipeline test
    |-- e2e/deep-audit-suite.mjs          # Regression locks for audit findings F-01 through F-15, TCOC & v1.7.0
    `-- e2e/release-browser.py            # Automated Chromium unpacked-extension smoke & release zip validator
```

---

## 8. End-to-End Runtime Architecture & Critical Invariants

### A. Triple-Lock Zero-Bypass DLP Perimeter (`dlp-early-shield.js`, `file-hook-main.js`, `enterprise-dlp.js`, `vault.js`)
1. **Lock 1 - Slot-0 `document_start` Capture:** `dlp-early-shield.js` captures early `paste`, `drop`, `keydown` (`Enter`), and file inputs into `__wbEarlyQueue` before `content.js` mounts at `document_end` (`F-01`), closing any page-load DLP race window.
2. **Lock 2 - `MAIN`-World Wire & Magic-Byte Firewall:** `file-hook-main.js` hooks `fetch`, `XMLHttpRequest`, `FormData`, and `File` uploads in the page's `MAIN` world, inspecting binary magic bytes (`%PDF-`, `PK\x03\x04` for `.docx`/`.xlsx`, image headers) so renamed sensitive files cannot bypass structural parsing and DLP vaulting.
3. **Lock 3 - 3-State `T / L / R` Classifier (`96.2%` Pooled Held-Out Recall, `0.0%` Dev-Code FPR):**
   - **`T-State` (Token-Intrinsic):** Validates checksummed and high-entropy credentials/IDs (Luhn cards, IBAN mod-97, Singapore NRIC/FIN, AWS/GCP/OpenAI/GitHub/Stripe keys, JWTs, PEM keys, `Authorization: Basic <b64>`, Slack/Discord webhooks, international phones preserving `+CC` with `\b\(` boundaries, and dashed/spaced/dotted SSNs).
   - **`L-State` (`O(1)` Lexical Hotword Window):** Inspects bounded token windows around cues (`password`, `secret`, `token`, `ssn`, `dob`, `api_key`). Uses an **Unquoted Secret Prose Gate** (ignoring plain English words like `"generated"` after `"password is"`) plus a **BPE-Fertility & Character-Class Flip Gate** in `tokenizer.js` (preventing hyphenated English phrases like `Ingestion-Transformation-Delivery` from firing as secrets) to achieve `0 / 80` (`0.0%`) false alarms on React commits and `SWE-bench` patches.
   - **`R-State` (Relational Table Column Inheritance):** Propagates sensitive column headers (`SSN`, `Email`, `Phone`, `Secret`, `DOB`) down every row cell in CSV/TSV/Markdown/`.xlsx` tables.
4. **Conversation-Scoped WebCrypto Vault & Cross-Chat Bridge (`vault.js`):**
   - Stores secrets encrypted in `IndexedDB` via non-extractable `AES-256-GCM` WebCrypto keys isolated per conversation (`chat::<host>::<threadId>`) with a `2,000`-record LRU cap (`F-07`).
   - On **Chrysalis 1-Click Move to New Chat** (`F-15`), `vault.stageHandlesForNewChat` copies **only** handles referenced inside the compacted prompt into `pending::<host>`, which the fresh thread claims on boot without leaking unrelated thread secrets.

### B. TCOC (Tri-Channel Observability & Contrastive Closure)
1. **Zero-Measure Perceptual Paste Diff (`content.js` + `xylem.js`):** Contrasts `text/html` vs `text/plain` on paste and strips invisible anti-AI prompt-injection honeypots (`font-size: 0`, `opacity: 0`, `display: none`, foreground==background, `1px` clip boxes, offscreen offsets) while retaining 100% of visible text.
2. **In-Band Witness Conservation (`splicer.js`):**
   - **NEVER** move public `http://` or `https://` URLs into the out-of-band `vault.js` store.
   - Strip ad-tracking params (`utm_*`, `fbclid`, `gclid`, `mc_eid`) while preserving functional params (`timezone`, `id`, `page`, `q`, `lang`).
   - Keep the **first occurrence** of every URL 100% verbatim in-band so LLMs can read URL slugs or browse links; compress subsequent repeats in-band as `[Ref _u1: URL]`.
3. **Decision-Clique Shielding (`QuizGuardLossless` in `pruner.js`):** Detects single/multi-question MCQ blocks (`2 <= m <= 8` choices) and locks each question stem + 100% of its choices (including `"None of the above"`) into an indivisible lossless clique while stripping surrounding LMS page bloat.

### C. Bijective Packing, Log Folding & Grounded Pruning (`chromamorph.js`, `lossless-pack.js`, `pruner.js`, `xylem.js`)
- **`TOON` + `CircumfixSchema` + Sparse `.xlsx` Padding:** Packs structured tables using `BigInt` exact decimal math, pads sparse `.xlsx` cells by explicit `A..Z` column coordinates (`F-06`), and URL-encodes `{` / `}` inside shared URI-template affixes as `%7B` / `%7D` (`v1.7.0`) so `Deep-Nested REST JSON` round-trips `100%` losslessly.
- **`MultiRegimeLog` Iterative Folding:** Stack-safely folds repetitive `Apache`, `OpenSSH` (including `Failed password` bursts without over-broad `CRITICAL_LOG_RE` vetoes), and `Linux` logs (`79.2%` Balanced / `83.5%` Max Cut while retaining `100%` of error classes).
- **Grounded RAG & Code-Safe Pruning:** `ProofBridge` locks rare 2-hop entities via sentence-level `entityDf` (`F-04`); `HabitatBridge` uses lookaround-safe Porter-stemmed sets (`F-11`, `F-12`); `pruneTextWithCodeGuard` refines `IDENT_EXTRACT_RE` so sentence-initial capitalized prose words (`"Currently"`, `"However"`) are not locked as code identifiers and computes `savedTokens` in a single pass; `content.js` uses `O(1)` turn-fingerprint memoization for zero typing lag on `100+` turn threads.

---

## 9. Historical Regression Ledger (`F-01` through `v1.7.0`)

- **`F-01`:** Slot-0 `document_start` capture (`dlp-early-shield.js`) + `__wbEarlyQueue` drain in `content.js`.
- **`F-02`:** `Authorization: Basic` and Slack/Discord webhook secret vaulting (`enterprise-dlp.js`).
- **`F-03` & `F-04`:** Fixed query array-to-string coercion and added sentence-level `entityDf` in `ProofBridge` (`xylem.js`).
- **`F-05` & `F-06`:** RFC-safe `.json`/`.csv` upload minification and coordinate-aligned sparse `.xlsx` padding (`lossless-pack.js`).
- **`F-07`:** `2,000`-record LRU eviction cap on encrypted `IndexedDB` vault (`vault.js`).
- **`F-08` & `F-09`:** Non-Latin/CJK token calibration and `\u00B7` ASCII escapes (`tokenizer.js`).
- **`F-10`:** Stack-safe iterative log-folding loops (`lossless-pack.js`).
- **`F-11` & `F-12`:** Lookaround boundaries + Porter stemming in `HabitatBridge` (`xylem.js`).
- **`F-13` & `F-14`:** React/ProseMirror composer dispatch parity (`adapters.js`) + right-click tier cycling on HUD pill (`content.js`).
- **`F-15` (`v1.5.0`):** Chrysalis 1-click `"Move to New Chat"` + `pending::<host>` handle staging + `O(1)` turn memoization.
- **`v1.6.0` TCOC:** Zero-measure HTML paste diff, BPE-fertility gate, In-Band URL Witness `[Ref _u1: URL]`, `QuizGuardLossless`, `wbIsolatedFileScope` IIFEs.
- **`v1.7.0`:** `96.2%` pooled held-out PII recall (`97.9%` Nemotron-PII, `92.3%` AI4Privacy intl), `0.0% (0/80)` dev-code FPR, `%7B`/`%7D` RFC-6570 TOON fix, `79.2%-83.5%` `LogHub` folding, `IDENT_EXTRACT_RE` refinement, 13 `?` live diff hover cards.

---

## 10. Pre-Commit Verification Gate (Required Before Every Release)

1. **Hygiene Check:** Confirm `0` semicolons in `.js`/`.mjs`, `0` `U+2014` em-dashes repo-wide, `wbIsolatedFileScope` IIFEs on browser scripts, and `0` `_`-prefixed or `.`-prefixed cache dirs in root.
2. **Node Test Gate:** Run `node tests/run-tests.mjs` -> `100%` pass (`exit code 0`).
3. **V8 Stress Gate:** Reload unpacked extension in `chrome://extensions` (`0` errors) and run `src/extension/stress-suite.html` -> **`4,500 / 4,500` green**.
4. **Official `o200k` Benchmark Gate:** Run `src/extension/real-bench.html` (`192,449` tokens) -> verify zero drift on Arena 1 compression/recall and Arena 2 `0.0% (0/80)` FPR.
5. **Release Zip:** Bundle production assets (`manifest.json`, `LICENSE`, `src/**` excluding dev caches/temp files) cleanly into `dist\waterbrr-vX.Y.Z-enterprise.zip`.

---

## 11. License

MIT
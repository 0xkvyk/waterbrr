# waterbrr (v1.8.0 Enterprise)

**Shrink long AI prompts and shield sensitive data locally in Chrome before a single byte leaves your browser.**

`waterbrr` is a local-first, zero-server Chrome Manifest V3 extension built for **11 AI web platforms**: **ChatGPT** (`chatgpt.com`, `chat.openai.com`), **Claude** (`claude.ai`), **Google Gemini** (`gemini.google.com`), **Google AI Studio** (`aistudio.google.com`), **Perplexity** (`perplexity.ai`), **DeepSeek** (`chat.deepseek.com`), **Grok** (`grok.com`), **Microsoft Copilot** (`copilot.microsoft.com`), **v0** (`v0.dev`), **Bolt** (`bolt.new`), and **Lovable** (`lovable.dev`). Developed under **Contrapoise** (`contrapoise.com`), it sits quietly inside your browser, compresses bulky tables, deep REST JSON payloads, server logs, Python/JS tracebacks, code diffs, screenshots, and multi-passage RAG context in milliseconds, and intercepts credentials, regulated IDs, custom project codenames, and sensitive file uploads before they hit cloud AI endpoints.

No cloud relay. No API keys. No telemetry. No extra downloads. Everything (including the `4,500`-test invariant stress suite, the full `192,449`-token official `o200k_base` benchmark studio, and offline `ECDSA P-256` `CTRP-PASS` license verification) ships self-contained and executes 100% locally in Chrome V8 under a strict `connect-src 'none'` Content Security Policy (`0 MB` neural weights, `0` bytes cloud egress, `USD 0` runtime cost).

> **Mandatory Onboarding Spec for AI Coding Agents:** This `README.md` serves as both the product guide (Sections 1-5) and the authoritative `69`-file architecture, invariant, and coding-law specification (Sections 6-9). **Any AI assistant inspecting, debugging, or modifying `waterbrr` must read Sections 5 through 8 in full before proposing any code or scripts.**

---

## 1. Why People and Teams Use waterbrr

| Problem in Daily AI Work | How waterbrr Solves It Locally |
|---|---|
| **Bloated prompts burn context limits and slow replies** | Packs repetitive JSON, CSV, TSV, Markdown tables, server logs, recursive tracebacks, screenshots, and multi-doc passages into compact, LLM-readable representations in under 5 ms (`0.20 ms` P50). |
| **Accidental copy-paste leaks of keys, PII, codenames & files** | Scans typed/pasted prompts and file uploads (`PDF`, `DOCX`, `XLSX`, `CSV`, `JSON`, `TXT`, images) locally in your browser and swaps secrets, PII, and custom project/client codenames with short reversible handles (`_k1`, `_e1`, `_c1`). |
| **Redacted replies become hard to read or copy** | Keeps secrets masked in chat DOM when desired and automatically unmasks `_k1`, `_e1`, and `_c1` handles back to their real values on Copy (`Ctrl+C`), while cloud logs only ever see placeholder tokens. |
| **Naive redactors break URLs, tables, and multiple-choice quizzes** | Keeps first-seen public URLs verbatim in-band (`[Ref _u1: URL]` on repeats), preserves unqueried columns in `Max Cut` when no explicit question is asked, and locks Multiple-Choice Question cliques (`QuizGuardLossless`) while stripping LMS point-badge bloat (`1 point`). |
| **License checks in other extensions phone home** | Verifies `CTRP-PASS` keys 100% offline via WebCrypto `ECDSA P-256` (`connect-src 'none'` preserved), while keeping all Enterprise DLP secret, PII, file, and `_c1` codename protection 100% free forever. |

---

## 2. How It Works in Everyday Use (100% Out-of-the-Box, Zero Setup)

### 1. The On-Page Shadow-DOM Pill (`#waterbrr-host` across 11 AI Sites)
- **Click `waterbrr` (`Trim` / `Shield`):** Compresses your current draft and vaults sensitive items locally across React `<textarea>`, ProseMirror, Quill `rich-textarea`, and virtualized Lexical (`insertLineBreak`-verified, React DOM-remount-safe) composers.
- **Right-click the pill:** Cycles cleanly through the three optimization tiers (`Balanced` -> `Max Cut` -> `Safe`).
- **Click `Undo`:** Restores your original text character-for-character and line-for-line.
- **Click `Compact -XX%` (on long chats):** Compacts multi-turn history into a clean state capsule (`Chrysalis`), stages **only** referenced `_k1`/`_e1`/`_c1` vault handles into `pending::<host>`, opens a fresh chat, pre-fills the composer, and places the cursor at `"Follow-up question: "` (`Shift+Click` copies only).

### 2. The Toolbar Command Deck (`W` Icon -> `src/extension/private.html`)
Click the `waterbrr` (`W`) icon in Chrome's toolbar to:
- Switch optimization tiers, toggle live DOM masking, or activate an offline **`CTRP-PASS`** key.
- Configure **Protected Codenames & Clients (`_c1` Vault)** in **DLP Audit** (auto-synced live across all open tabs via `chrome.storage.local`).
- Scrub text offline in **Private Paste** (`[REDACTED_*]` + `[REDACTED_CODENAME]`), or launch the **7-Engine Workbench**, **4,500-Run Stress Suite**, or **192,449-Token `o200k` Benchmark Studio** in 1 click.

---

## 3. Choose Your Optimization Tier

Routed deterministically by `src/core/router.js`:

| Tier | Best For | What Runs Under the Hood |
|---|---|---|
| **Safe** | Legal, financial, or exact-wording prompts | **100% Lossless:** Minifies bare/fenced JSON whitespace (`RFC-8259`), strips hidden zero-measure HTML paste injections, and runs full Triple-Lock 3-State `T/L/R` + `ThymusDLP` secret/PII/codename vaulting. Zero prose edits. |
| **Balanced** *(Default)* | Everyday engineering, data analysis, RAG context, logs, bug reports | **Lossless Tables + Smart Context:** Packs flat and depth-3 nested JSON/CSV/TSV/pipe tables into `TOON` with constant `meta:` + `CircumfixSchema` factoring, folds repeated server logs (`Apache`, `OpenSSH`, `Linux`) and recursive stack frames (`StackCircumfix`), strips `/testbed/` and `site-packages/` traceback prefixes, deduplicates repeated URLs/hashes in-band (`SpliceBPE`), and bridges multi-doc RAG (`ProofBridge` + `HabitatBridge`) with Gold-Symbol and `QuizGuardLossless` locks. |
| **Max Cut** | Huge context dumps near token limits | **Maximum Savings:** Adds explicit-query-guarded column projection on wide tables (never drops columns when no question is asked), zero-context anchored diffs (`DeltaSpike`), cross-turn boilerplate deduplication (`Chrysalis`), `HiDPI` screenshot margin trimming (`ImagePack`), and tighter prose compression while preserving code symbols and MCQ cliques. |

---

<!-- wb-v180-benchmark-start -->
## Live Industry Benchmark & Held-Out Competitor Audit (v1.8.0)

Every metric below ships **pre-bundled inside the extension** (`src/extension/bench-cache-local/`) and executes locally in Chromium V8 (`0` bytes cloud egress, `connect-src 'none'`, `0` external downloads required) against verbatim public corpora using OpenAI's official **`o200k_base.tiktoken`** vocabulary (`199,998` BPE ranks, SHA-256-16 `446A9538CB6C348E`).

- **Held-Out Provenance (SHA-256-16):** `SWE-bench Verified` `3C65242BDACD5C7D` | `NVIDIA Nemotron-PII` `CD35D5E6168F1057` | `AI4Privacy` `B731952B4D6C9440`
- **Baseline Provenance (SHA-256-16):** `HotpotQA` `68F446F67109ABB5` | `Apache` `C7EFA3EB686E3A96` | `OpenSSH` `1E4912727FA88245` | `Linux` `B3E20BC1AFE732AB`

### Arena 1: Real-World Prompt Compression (`192,449` Official `o200k_base` Tokens)

| Real User Workflow & Public Corpus | Target Bar | Standard Minifier | Vanilla TOON v1.0 | Naive TF-IDF Pruner | waterbrr Balanced | waterbrr Max Cut |
|---|---|---|---|---|---|---|
| 1. Flat API Table Lookup (`9,250` tok) | `40%-75%` (`100%` ans) | `19.5%` | `34.8%` | `27.8%` (breaks JSON) | **`52.7%`** (`100%` ans) | **`76.5%`** (`100%` ans) |
| 2. Deep-Nested REST JSON (`32,820` tok) | `20%-35%` (`100%` lossless) | `13.2%` | `0.0%` | `31.9%` (invalid JSON) | **`29.0%`** (`100%` lossless) | **`29.0%`** (`100%` lossless) |
| 3. HotpotQA 10-Doc 2-Hop RAG (`40,751` tok) | `50%-65%` (`>=90%` facts) | `0.0%` | `0.0%` | `46.0%` (`55%` facts) | **`61.5%`** (`99%` facts) | **`66.2%`** (`99%` facts) |
| 4. LogHub Server Logs (`93,619` tok) | `50%-70%` (`100%` err classes) | `0.6%` | `0.0%` | `42.5%` (`76%` classes) | **`79.2%`** (`100%` classes) | **`83.5%`** (`100%` classes) |
| 5. SWE-bench Bug Reports (`16,009` tok) | `10%-25%` (`>=95%` syms) | `1.8%` | `0.0%` | `33.6%` (mangles code) | **`10.7%+`** (`100%` syms, Meets Target) | **`13.7%+`** (`98%` syms, Meets Target) |

### Arena 2: Held-Out Client-Side Privacy & Secret DLP (`offset=1000`, Full-Span Boundary Verified)

| Held-Out Security / Privacy Benchmark | Target Bar | Secret-Only | Naive PII Regex | Checksum-Only | waterbrr 3-State T/L/R |
|---|---|---|---|---|---|
| 1. NVIDIA Nemotron-PII Held-Out (`146` spans) | `>=75%-95%` | `0.0%` | `83.6%` | `38.4%` | **`97.9%` (`143/146`)** |
| 2. AI4Privacy Held-Out International (`65` spans) | `>=75%-95%` | `0.0%` | `83.1%` | `38.5%` | **`92.3%` (`60/65`)** |
| **Pooled Held-Out Structured Recall (`211` spans)** | **`>=85%-92%`** | `0.0%` | `83.4%` | `38.4%` | **`96.2%` (`203/211`)** |
| 3. React Commits + SWE-bench Patches FPR (`80` items) | `<=1.5% FPR` | `0.0%` | `23.8%` (`19/80`) | `0.0%` | **`0.0%` (`0/80`)** |

### 3-Tier Differential V8 Stress Harness (`4,500` Zero-Fallback Runs)

- **Invariant Pass Rate:** `1,500 / 1,500` per tier (`4,500 / 4,500` total across Safe `7.9%`, Balanced `67.7%`, and Max Cut `76.5%`, saving `+58,588` extra tokens in Max Cut over Balanced).
- **Live Estimator Calibration:** Lightweight in-tab `tokenizer.js` calibrated to **`1.62 pp`** drift against exact `199,998`-rank `o200k_base` on `R1` flat tables (`0.20 ms` P50 latency).
<!-- wb-v180-benchmark-end -->

---

## 4. Quick Start (Zero Downloads / Zero CLI Required)

1. **Chrome Web Store Users:** Click **Add to Chrome**, open any of the **11 supported AI platforms**, or click the **`W`** toolbar icon to use **Private Paste**, **Protected Codenames**, **Workbench**, **Stress Suite**, or **Real-World `o200k` Benchmark** immediately.
2. **Developers & Security Auditors (Unpacked Repo):** Clone this repository -> open `chrome://extensions` -> enable **Developer mode** -> click **Load unpacked** and select the root `waterbrr` folder. All `o200k` ranks and benchmark corpora are pre-bundled inside `src/extension/bench-cache-local/`.

---

## 5. Verification & Automated Runtime Architecture (`16` Suites across 6 Pyramid Layers via `node tests/run-tests.mjs`)

Running `node tests/run-tests.mjs` executes **all 16 automated suites synchronously** (supports `--layer=unit|api|integration|functional|stress|runtime`) across three verification layers (`exit code 0` required):

### Layer 1: Real Headless Chrome CDP Runtime (`chrome.exe` - Zero Mocks)
- **Suite 13 (`tests/runtime/chromium-cdp-extension.test.mjs` - `23` Real Browser Gates):** Spawns actual headless `chrome.exe` over `--remote-debugging-pipe`, mounts the staged MV3 extension, and drives:
  - Real `private.html` popup clicks, `chrome.storage.local` cold-reopen persistence, Private Paste redaction, and native Chrome WebCrypto `ECDSA P-256` `CTRP-PASS` verify/reject.
  - Real `MAIN` + `ISOLATED` content scripts on `perplexity.ai` and `gemini.google.com`, `window.fetch` `MAIN`-world wire blocking, hardware `Input.dispatchKeyEvent` (`isTrusted: true`) `Enter` blocking + auto-vaulting, closed `#waterbrr-host` Shadow-DOM `Trim`/`Undo`, Perplexity React `#ask-input` detach/remount (`0` Blink `addRange()` warnings), Gemini `Max Cut` unqueried column survival, and `250k` quota-cap DLP fail-safe.
  - Full in-browser execution of `stress-suite.html` (`1,500 / 1,500` runs with real `<canvas>`, `CompressionStream` PDF/XLSX/DOCX, and IndexedDB `AES-256-GCM`) and `real-bench.html` (`192,449` `o200k` tokens + `0/80` dev FPR).

### Layer 2: Multi-Module V8 Runtime VM & Adversarial Fuzz Suites
- **Suite 9 (`tests/integration/content-pipeline-security.test.mjs` - `59` checks):** Full content-script pipeline VM, Preview/Apply/Cancel/Undo UI state machine, log habituation, and static zero-exfiltration primitive audit across `src/`.
- **Suite 10 (`tests/integration/storage-crypto-vision-bridge.test.mjs` - `31` checks):** Cold-restart IndexedDB `AES-256-GCM` decryption, 2D pixel-canvas `FoveaPack`, tier monotonicity, cross-fence `DeltaSpike`, MV3 service-worker messaging, and `__wbEarlyQueue` pre-hydration capture.
- **Suite 12 (`tests/functional/security-fuzz-and-corpora.test.mjs` - `103` checks):** Unqueried `Max Cut` column survival + unclosed JSON fence stripping, `/testbed/` root-slash stripping, 2-question coding MCQ `1 point` bloat removal, **50-round ECDSA P-256 bit-flip + rogue-keypair fuzzing**, `250k` cap fail-safe, cross-thread vault isolation + Chrysalis `Compact` selective `_c1`/`_k1` handoff, all 11 AI host POST endpoints + Slack webhook blocking, and live `HotpotQA` + `Nemotron-PII` corpus verification.

### Layer 3: Deterministic Engine, Crypto, Checksum & Hygiene Unit/Stress Suites
- **Suite 1 (`tests/unit/engines-core.test.mjs`):** `ChromaMorph` TOON tables, `BigInt` stats, `OccamSink` pruner, `SpliceBPE`, `DeltaSpike`, and `XylemDOM`.
- **Suite 2 (`tests/unit/submod-operon-router.test.mjs` - `20` checks):** `SubMod-Operon` BM25+ passage selection, `HabitatBridge` 2-hop RAG, and `router.js` tier dispatch.
- **Suite 3 (`tests/unit/vault-scope-isolation.test.mjs` - `12` checks):** Conversation-scoped `AES-256-GCM` isolation, `pending::<host>` SPA promotion, `_k` vs `_t` handles, and manifest load order.
- **Suite 4 (`tests/unit/dlp-checksums-and-files.test.mjs` - `48` checks):** NRIC/FIN, Luhn, IBAN, SSN, ABA checksums, binary PDF `/FlateDecode` + `TJ`/`/ToUnicode`, sparse XLSX padding, magic-byte spoof guard, and fail-closed encrypted archives.
- **Suite 5 (`tests/unit/xylem-chromamorph-pruner.test.mjs` - `8` groups):** Zero-measure CSS prompt-injection stripping, `CircumfixSchema` URL factoring, and normative modal/negation locks.
- **Suite 6 (`tests/unit/chrysalis-compactor.test.mjs` - `8` groups):** Multi-host thread extraction and 1-click "Move to New Chat" state capsules.
- **Suite 7 (`tests/stress/throughput-redos-hygiene.test.mjs` - `124` checks):** Scale/ReDoS latency budgets (`<35 ms`) + recursive repo-wide **0-semicolon** and **0-em-dash** hygiene enforcement.
- **Suite 8 (`tests/stress/marathon-thread-fuzz.test.mjs` - `13` checks):** `100+`-turn marathon compaction (`89%` saved in `~1 ms`) and malformed input fuzzing.
- **Suite 11 (`tests/unit/licensing-codenames-calibration.test.mjs` - `83` checks):** Win32 CNG <-> WebCrypto `ECDSA P-256`, `_c1` codenames + `ThymusDLP` `3/2/1`-grams, `0/80` (`0.0%`) developer-code FPR, `1.62 pp` `o200k` calibration, `SWE-bench` `10.7%/13.7%` lift, `11`-platform host registry, and detached-DOM `Selection.addRange` guard.

---

## 6. Mandatory AI-Agent Coding & Patching Contract (`8` Non-Negotiable Laws)

1. **Zero Semicolons (`;`) in Hand-Authored `.js` and `.mjs`:** Enforced across `src/`, `tests/`, and `benchmarks/` by `tests/stress/throughput-redos-hygiene.test.mjs` (including comments and strings). Use `String.fromCharCode(59)` if a semicolon character is ever needed at runtime.
2. **Zero Em-Dashes (`U+2014`) Repo-Wide:** Enforced across all code, comments, UI text, and Markdown. Use colons, parentheses, or spaced ASCII hyphens (` - `).
3. **Mandatory File-Scope IIFE Isolation (`wbIsolatedFileScope`):** Wrap browser scripts in IIFEs and attach exports idempotently onto `globalThis.Waterbrr` so hot-reloads never throw top-level `SyntaxError`.
4. **ASCII `\uXXXX` Escapes Only in JS:** Never place raw non-ASCII punctuation in `.js`/`.mjs` files (`\u00B7`, `\u2713`, `\u2192`).
5. **Stack-Safe Iterative Loops Only:** Never use recursion or unbounded spread calls on log/table arrays.
6. **Chrome MV3 Directory Hygiene + Detached DOM Selection Safety:** Never create `_`-prefixed folders inside root; write temp files to `[System.IO.Path]::GetTempPath()`. Always check `isDocumentConnectedNode(el)` before `Selection.prototype.addRange` so Blink never logs C++ console warnings on React/Lexical DOM remounts.
7. **Windows PowerShell 5.1 Discipline:** Keep **at most ONE dollar-sign character per line**, prefix variables with `wb`, write UTF-8 without BOM, invoke `Code.exe` (`ELECTRON_RUN_AS_NODE=1`) synchronously via `ProcessStartInfo` + `WaitForExit()` when `node.exe` is not in `PATH`, and never rely on `.ps1` child invocation when Windows `ExecutionPolicy` is `Restricted`.
8. **Strict `connect-src 'none'` Preservation:** Never add network endpoints, `fetch(`, `XMLHttpRequest(`, `WebSocket(`, `sendBeacon(`, or `eval(` to extension pages or core modules (`tests/integration/content-pipeline-security.test.mjs` enforces zero network primitives).

---

## 7. Complete `69`-File Repository Map

```text
waterbrr/
|-- .gitignore                            # Ignores dist/, node_modules/, temp artifacts (tracks src/extension/bench-cache-local/)
|-- LICENSE                               # MIT License
|-- manifest.json                         # MV3 v1.8.0: connect-src 'none', 11 AI platforms (13 host patterns), MAIN + isolated worlds
|-- README.md                             # Product guide + authoritative 66-file AI-agent architecture & invariant spec
|-- .github/workflows/ci.yml              # GitHub Actions CI workflow
|
|-- tools/                                # MAINTAINER OFFLINE CRYPTO UTILITIES (1 file)
|   `-- mint-license-key.ps1              # Offline Win32 CNG NIST P-256 CTRP-PASS key minter (reads ~/.contrapoise/ keypair outside repo)
|
|-- benchmarks/                           # PROVENANCE FETCHER, PRICING & CLI HARNESSES (4 files)
|   |-- fetch-real-corpora.ps1            # Maintainer script to regenerate src/extension/bench-cache-local/*.js from upstream corpora
|   |-- monte-carlo-stress.mjs            # Randomized Monte Carlo invariant stress runner
|   |-- pricing-2026.json                 # LLM token pricing matrix
|   `-- run-bench.mjs                     # Headless Node CLI benchmark runner
|
|-- src/core/                             # CORE LICENSE METER, ROUTER, TOKENIZER, DLP, VAULT & PARSERS (9 files)
|   |-- license-meter.js                  # Fail-closed offline WebCrypto ECDSA P-256 CTRP-PASS verifier & 250k free-tier compression meter
|   |-- router.js                         # Deterministic pipeline router across Safe, Balanced, and Max Cut tiers
|   |-- tokenizer.js                      # o200k-calibrated BPE estimator (1.62 pp R1 drift), BPE-fertility gate & secret scanner
|   |-- enterprise-dlp.js                 # 3-State T/L/R PII classifier + ThymusDLP sliding 3/2/1-gram syndrome & _c1 codename vault
|   |-- vault.js                          # Conversation-scoped AES-256-GCM WebCrypto IndexedDB vault (2,000-LRU + pending::<host>)
|   |-- lossless-pack.js                  # RFC-8259 JSON / CSV minifier, explicit-query-guarded TOON packer, NestedDecommute & MultiRegimeLog
|   |-- pdf-dlp-engine.js                 # Binary PDF parser (/FlateDecode inflation + /ToUnicode CMap decoding + magic-byte guard)
|   |-- private-redact.js                 # Standalone Private Paste scrubber (secrets + PII + custom codenames)
|   `-- submod-operon.js                  # Submodular BM25+ passage selector, polycistronic operon factorizer & HabitatBridge 2-hop RAG
|
|-- src/engines/                          # COMPRESSION, DIFFING, CONTEXT & IMAGE ENGINES (7 files)
|   |-- chromamorph.js                    # Bijective TOON table encoder, BigInt column stats, CircumfixSchema & query projection
|   |-- chrysalis.js                      # Multi-host thread extractor & state-capsule builder for 1-click Move to New Chat
|   |-- differ.js                         # DeltaSpike zero-context anchored cross-turn code diff compressor
|   |-- imagepack.js                      # FoveaPack 2D contrast screenshot trimmer (32px GPT/Gemini & 28px Claude tile snap)
|   |-- pruner.js                         # OccamSink prose pruner, /testbed/-stripping SWE-bench engine & coding-MCQ-safe QuizGuardLossless
|   |-- splicer.js                        # SpliceBPE subword deduplicator, In-Band URL Witness [Ref _u1: URL] & _k/_t/_e/_c DOM/Copy restore
|   `-- xylem.js                          # XylemDOM HTML paste sanitizer & zero-measure CSS prompt-injection stripper
|
|-- src/extension/                        # CHROME MV3 RUNTIME, FIREWALL, BUNDLED BENCHMARKS & STUDIO UIs (24 files)
|   |-- adapters.js                       # 11-platform composer adapter (React textarea, ProseMirror, Quill, Lexical multiline + remount guard)
|   |-- background.js                     # MV3 service worker, 11-platform ISOLATED + MAIN world tab reinjection & offscreen OCR bridge
|   |-- content.js                        # Shadow-DOM HUD (#waterbrr-host), live codename/license sync, Undo, Compact & file-hold studio
|   |-- dlp-early-shield.js               # Slot-0 document_start capture listener (__wbEarlyQueue)
|   |-- file-hook-main.js                 # MAIN-world fetch/XHR/File wire firewall across all 11 AI platforms + Slack/Discord webhooks
|   |-- managed-schema.json               # Enterprise MDM/GPO schema (force DLP, codenames, ThymusDLP syndromes, org CTRP-PASS key)
|   |-- offscreen.html / offscreen.js     # MV3 offscreen canvas/OCR worker
|   |-- private.html / .js / .css         # Toolbar Command Deck ('W' popup): Tiers, CTRP-PASS, Protected Codenames, Audit Log & Private Paste
|   |-- real-bench.html / .js             # Bundled 192,449-token o200k Benchmark Studio (5 compression + 3 held-out DLP suites)
|   |-- stress-suite.html / .js           # Bundled 4,500-run 3-tier differential V8 stress studio
|   |-- workbench.html / .js / .css       # Live Split 7-Engine Workbench v2.0
|   |-- bench-cache-local/                # PRE-BUNDLED OFFLINE BENCHMARK CORPORA (3 files: o200k-ranks, real-corpora, real-corpora-v16-clean)
|   `-- icons/icon-{16,48,128}.png        # Extension icons
|
`-- tests/                                # 16 AUTOMATED PYRAMID SUITES: UNIT, API, INTEGRATION, FUNCTIONAL, STRESS & RUNTIME (19 files)
    |-- run-tests.mjs                     # Synchronous 13-suite test runner (Node V8 + 50-round ECDSA fuzz + Real Chrome CDP)
    |-- helpers/env.mjs                   # Browser/V8 environment loader
    |-- unit/engines-core.test.mjs             # Suite 1: Core engine unit tests
    |-- unit/submod-operon-router.test.mjs       # Suite 2: SubMod-Operon & Router tests
    |-- unit/vault-scope-isolation.test.mjs     # Suite 3: Scoped AES-GCM vault, pending::<host> promotion & manifest order tests
    |-- unit/dlp-checksums-and-files.test.mjs     # Suite 4: Checksum PII, PDF Flate+TJ, magic-byte spoof & NestedDecommute tests
    |-- unit/xylem-chromamorph-pruner.test.mjs               # Suite 5: XylemDOM, ChromaMorph & OccamSink normative-rule tests
    |-- unit/chrysalis-compactor.test.mjs           # Suite 6: Chrysalis thread consolidation tests
    |-- stress/throughput-redos-hygiene.test.mjs            # Suite 7: Scale/latency gates + recursive repo-wide 0-semicolon & 0-em-dash audit
    |-- stress/marathon-thread-fuzz.test.mjs            # Suite 8: Multi-turn marathon & fuzz suite
    |-- integration/content-pipeline-security.test.mjs         # Suite 9: Full pipeline VM E2E + zero-network primitive audit across src/
    |-- integration/storage-crypto-vision-bridge.test.mjs          # Suite 10: Cold-restart AES-GCM IndexedDB, FoveaPack pixel canvas & Copy-rehydrate tests
    |-- api/public-module-contracts.test.mjs  # Suite 08: Manifest/MDM schema, 19-script reload idempotency & module API contracts
    |-- integration/cross-engine-synergy.test.mjs # Suite 11: 8-stage pipeline, 4-tier monotonicity & all 13 AI host composers
    |-- unit/licensing-codenames-calibration.test.mjs        # Suite 11: 83 checks (Win32 CNG<->WebCrypto, _c1/ThymusDLP, 0/80 FPR, 1.62pp drift, SWE-bench)
    |-- functional/security-fuzz-and-corpora.test.mjs      # Suite 12: 103 checks (Max-Cut guard, 50-round ECDSA fuzz, 250k cap, Compact handoff, 11-host wire)
    |-- runtime/chromium-cdp-extension.test.mjs          # Suite 13: Real headless chrome.exe CDP runtime (Popup, Shift+Enter, Tier Cycle, Paste, File Hold, 1500 Stress)
    |-- functional/usability-intent-edge-cases.test.mjs     # Suite 14: 20 Edge-Case (EC-01..10) & Usability/User-Intent (UI-01..10) automated gates
    `-- runtime/playwright-smoke.py            # Optional standalone Playwright Chromium smoke script
```

---

## 8. Key Architectural Invariants (`v1.8.0`)

1. **Offline `CTRP-PASS` Licensing (`src/core/license-meter.js`):** Verifies `CTRP1.<base64url-payload>.<64-byte-P256-signature>` 100% offline via `crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, ...)` with fail-closed validation (proven across 50-round bit-flip + rogue-keypair fuzzing). **Safety Law:** Enterprise DLP secret, PII, file, and `_c1` codename protection NEVER pauses or expires, even if the `250,000` saved-token free compression tier is reached.
2. **Custom Codenames (`_c1`) & Zero-Knowledge `ThymusDLP` (`src/core/enterprise-dlp.js`):** User-defined terms (`chrome.storage.local`) and MDM-pushed `ThymusDLP` sliding `3/2/1`-gram FNV-2x64 syndromes vault proprietary names into conversation-scoped `_c1`, `_c2` handles across both `scanAndProtectPii` and `scanFullEnterpriseText`, syncing live across open tabs via `chrome.storage.onChanged` while maintaining `0 / 80` (`0.0%`) developer-code FPR.
3. **Explicit-Query-Guarded `Max Cut` Projection (`src/core/lossless-pack.js`):** `Max Cut` projects table columns **only** when outside text contains an explicit interrogative/aggregation query (`?`, `which`, `what`, `sum`, `average`, `min`, `max`) targeting a non-ID metric/attribute column, guaranteeing unqueried tables preserve 100% of columns.
4. **Lexical / React Remount-Safe DOM Writing & Dual-World Firewall (`src/extension/adapters.js`, `background.js`, `file-hook-main.js`):** Uses line-verified `insertText` + `insertLineBreak` for virtualized editors, checks `isDocumentConnectedNode(el)` before `Selection.prototype.addRange` (`0` Blink warnings), and enforces `world: 'MAIN'` `fetch`/`XHR` secret blocking across all 11 AI hosts on both initial navigation and tab updates.

---

## 9. License

MIT
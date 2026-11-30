# SAAKSHI: product and technical specification (v1.0, hackathon build)

Priority tags: [P0] must ship, [P1] ship if time, [P2] not now.

## 0. Purpose and non-goals
Purpose: let a person who cannot read give informed consent by voice, and produce tamper-evident proof that they understood what they agreed to.
Lead use case for the demo: a microfinance loan Key Facts Statement (KFS). Context: RBI has told lenders to explain KFS contents and obtain an acknowledgement of understanding, and has warned against "pseudo consent". SAAKSHI operationalises that acknowledgement.
Non-goals: real Aadhaar/UIDAI authentication, real biometrics, OCR of real documents, legal advice, a lending system, native apps, payments.
Honest positioning: the moat is not the code. It is (1) capture-time proof, (2) the comprehension check (teach-back), (3) an accountable human witness, (4) lawyer-reviewed explanation scripts and an expert network (future).

## 1. People and roles
- Operator: field agent / NGO / clinic staff. Runs the app. Types or dictates in Hindi/Hinglish. OS-level voice keyboards must work in every operator text field.
- Subject: the person consenting. Only listens and speaks. Never reads or types.
- Witness: a second, independent person (not the operator) who acknowledges failures and attests.
- Verifier: anyone with the capsule zip or link (court clerk, auditor, regulator, expert) using the static verify page.
- Expert (outside the app): signs Part B of the BSA certificate.

## 2. Seed case [P0]
Language: Hindi (hi-IN), Hinglish accepted in transcripts.
Seed KFS (illustrative, not a real lender). Facts in this order (rate first):
| id | fact | target | read-aloud (Hindi) | accepted forms (examples) |
|---|---|---|---|---|
| rate | interest rate | 24% per year | आपको हर साल सौ रुपये पर चौबीस रुपये ब्याज देना होगा। यानी ब्याज दर चौबीस प्रतिशत सालाना है। | 24, चौबीस, chaubees, 24 percent, 24%, "सौ पर चौबीस", "2 percent per month" (equivalent: UNCERTAIN unless unit "per month" is explicit, then PRESENT) |
| amount | loan amount | ₹50,000 | आपको पचास हज़ार रुपये का कर्ज़ मिल रहा है। | 50000, 50,000, पचास हज़ार, pachas hazaar, आधा लाख, aadha lakh |
| instalment | monthly instalment | ₹2,644 | आपको हर महीने दो हज़ार छह सौ चौवालीस रुपये की किस्त देनी होगी। | 2644, दो हज़ार छह सौ चौवालीस, छब्बीस सौ चौवालीस; within 5% -> UNCERTAIN ("ढाई हज़ार", "करीब 2600") |
| tenure | number of months | 24 months | यह किस्तें चौबीस महीने, यानी दो साल तक चलेंगी। | 24 mahine, चौबीस महीने, 2 saal, दो साल, 2 years |
| collateral | no collateral | none pledged | इस कर्ज़ के लिए आपकी कोई ज़मीन या गहना गिरवी नहीं रखा जाएगा। | "ज़मीन गिरवी नहीं", "kuch girvi nahi"; CONTRADICTED: "ज़मीन गिरवी रखनी है", "गहना रखा है" |
EMI must be computed in code (reducing balance, monthly) and unit-tested against TEST_VECTORS.md section 5. Never hardcode 2644 outside the seed expectation test.
Operator may edit facts and targets (plain inputs) for other demos. Keep the rubric data-driven.

## 3. Flow and state machine [P0]
States (in order). "->" means normal transition.
1. CASE_SETUP: operator enters subject name, village/place (free text), operator name, witness name + relation + ID type + last 4 digits (never a full ID number), document type = KFS loan, facts. MOCK Aadhaar OTP step: operator taps "Verify (MOCK)"; screen shows a red "MOCK - DEMO ONLY" badge; stored as identity_check {method:"MOCK_OTP", verified:true, demo:true}.
2. PRECONSENT_NOTICE: speak the recording notice (Hindi) covering audio, video, location, who will see it, that they may refuse, and (if cloud ASR is configured) that audio may be sent to a speech service. Subject answers yes/no by voice; operator taps a confirm button after hearing it. Record this exchange (audio+video) as an artifact.
   If subject refuses: stop, write nothing sealable, show "No recording made".
3. READ_ALOUD: for each fact in order: speak it; replay button; "next" button for operator. Log which facts were played and when.
4. ASSENT: prompt "क्या आप ये शर्तें समझकर राज़ी हैं? हाँ या ना बोलिए।" Record audio+video.
5. TEACHBACK_OPEN (attempt k=1): prompt "अब अपने शब्दों में बताइए, आपने क्या समझा?" Do NOT list the facts. Record audio+video, 30 s max (auto-stop at 28 s).
6. CHECKING: transcribe, run rubric (section 8). Show operator the per-fact table (PRESENT / MISSING / CONTRADICTED / UNCERTAIN with evidence).
7. DECISION:
   - all PRESENT -> VOLUNTARINESS.
   - otherwise -> WITNESS_GATE.
8. WITNESS_GATE: full-screen loud alert (visual + short beep via WebAudio). Blocks everything. Witness must choose one:
   a) RE-EXPLAIN: speak only the failed facts again (TTS), then TEACHBACK_PROMPTED (attempt k+1): ask one targeted question per failed fact ("हर महीने कितनी किस्त देनी है?"). Mark attempt prompted=true. Max 3 attempts in total.
   b) OVERRIDE: witness records a reason (text, dictation allowed, min 10 chars) and attests that the person understood despite the check. Outcome becomes CONFIRMED_WITH_WITNESS_OVERRIDE. Log witness name and timestamp.
   c) STOP: outcome NOT_CONFIRMED. Capsule can still be sealed as an audit record, but the certificate and dashboard show NOT_CONFIRMED prominently and the QR page shows a warning.
   After attempt 3 without all PRESENT, only (b) or (c) remain.
9. VOLUNTARINESS: speak "क्या किसी ने आप पर दबाव डाला? आप मना भी कर सकते हैं।" Record audio+video. Witness checkboxes: [ ] answered in own words, not repeating the operator's phrasing  [ ] no one prompted the answers  [ ] no sign of pressure. These are attestations stored in the capsule.
10. THUMB: capture a photo of the thumb impression (camera) or a drawn mark on a canvas. Label "placeholder, not biometric".
11. REVIEW: summary screen (facts, outcome, attempts, witness).
12. SEAL: build the capsule (section 10). Show root hash.
13. CERTIFICATE / EXPORT / VERIFY: section 11, 12.
Outcome enum: CONFIRMED_BY_TEACHBACK | CONFIRMED_WITH_WITNESS_OVERRIDE | NOT_CONFIRMED.
Rule: a case with any non-PRESENT fact can never be CONFIRMED_BY_TEACHBACK.

## 4. Data model (TypeScript) [P0]
```ts
type FactStatus = 'PRESENT'|'MISSING'|'CONTRADICTED'|'UNCERTAIN';
interface Fact { id:string; label_hi:string; read_aloud_hi:string; kind:'number'|'categorical'; target?:number; unit?:'percent'|'rupees'|'months'|'none';
  tolerance_pct?:number; keywords:string[]; negative_keywords?:string[]; accepted_phrases?:string[]; contradiction_phrases?:string[]; }
interface Attempt { k:number; prompted:boolean; audio_artifact:string; transcript:string; asr_source:'sarvam'|'browser'|'witness_checklist'; results:FactResult[]; started_at:string; }
interface FactResult { fact_id:string; status:FactStatus; evidence:string; reason:string; value_heard?:number; unit_heard?:string; }
interface Witness { name:string; relation:string; id_type:string; id_last4:string; }
interface CaseRecord { id:string; subject_name:string; place:string; operator_name:string; witness:Witness; facts:Fact[]; identity_check:{method:'MOCK_OTP';verified:boolean;demo:true};
  attempts:Attempt[]; outcome?:string; override?:{reason:string;by:string;at:string}; attestations?:{own_words:boolean;no_prompting:boolean;no_pressure:boolean};
  asr_mode:'sarvam'|'browser'|'witness_checklist'; device_id:string; created_at:string; }
interface ArtifactMeta { seq:number; id:string; kind:'text'|'json'|'audio'|'video'|'image'; mime:string; filename:string; size:number; sha256:string; chain:string; }
```

## 5. Capture pipeline [P0]
- Require a secure context for camera/mic: `window.isSecureContext`. http://localhost counts as secure. If not secure, show a clear Hindi+English error but still render the main screen.
- `getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}, video:{facingMode:'user',width:640,height:480}})`. Handle NotAllowedError, NotFoundError, NotReadableError with plain messages.
- MediaRecorder mime selection: try in order `video/webm;codecs=vp9,opus`, `video/webm;codecs=vp8,opus`, `video/webm`, `video/mp4`. Safari produces mp4/aac. Use `MediaRecorder.isTypeSupported`. Store the actual `recorder.mimeType` in metadata and use the matching file extension.
- Record chunks with `timeslice` 1000 ms; assemble one Blob at stop. Store the Blob bytes in IndexedDB exactly once and never re-encode. The sealed bytes are those bytes.
- For ASR only, also produce a 16 kHz mono PCM16 WAV derived copy (decode with AudioContext, resample, encode). The WAV is a processing copy, not an evidence artifact (the evidence is the original recording).
- Hard cap 30 s for teach-back; 15 s for assent/voluntariness. Show a visible countdown ring and speak nothing during recording.
- Release camera/mic tracks after each recording. Revoke object URLs.
- Preview/replay for the operator only.

## 6. Speech services [P0 with fallbacks]
Server routes (Express), keys from env only. All routes return JSON errors with a stable `error` code.
- `GET /healthz` -> `{ok:true,version,speech:{tts:boolean,asr:boolean}}` (booleans mean "key set"; never return the key).
- `POST /api/tts` body `{text:string(<=2500 chars), lang:'hi-IN'}` -> 200 `{audio_base64, mime, cached}` | 503 `{error:'key_not_set'}` | 502 `{error:'upstream', status, snippet}`.
  Upstream: `POST https://api.sarvam.ai/text-to-speech`, header `api-subscription-key`, JSON `{text, language_code:'hi-IN', model, speaker}`. If the upstream rejects `language_code`, retry once with `target_language_code`. Parse the response defensively: base64 audio may be in `audios[0]` or `audio`. Defaults from env: model `bulbul:v3`, speaker `shubh` (the speaker must belong to the model). Cache by sha256(text|model|speaker) in `DATA_DIR/tts-cache`.
- `POST /api/asr` multipart `file` (+ `lang`) -> 200 `{transcript, source:'sarvam', model}` | 503 key_not_set | 413 too long | 502 upstream.
  Upstream: `POST https://api.sarvam.ai/speech-to-text`, header `api-subscription-key`, multipart `file`, `model` (default `saaras:v4`), `language_code=hi-IN`. REST clips must be under 30 s. Do NOT send a `mode` field unless the docs you can read confirm it. Parse `transcript`.
- Env: SARVAM_API_KEY, SARVAM_TTS_MODEL, SARVAM_TTS_SPEAKER, SARVAM_ASR_MODEL, PORT, DATA_DIR, PUBLIC_BASE_URL. All optional.
Client fallback chain (TTS): server TTS (if key set) -> `speechSynthesis` with a hi-IN voice -> on-screen text with a notice "no Hindi voice on this device". Pre-fetch and cache audio for the seed case when online.
Client fallback chain (ASR): server ASR -> browser `SpeechRecognition`/`webkitSpeechRecognition` (lang hi-IN, Chrome, needs internet) -> WITNESS_CHECKLIST mode (witness marks each fact PRESENT/MISSING manually; the capsule records asr_mode=witness_checklist; the rubric never runs).
Show the active modes on the operator screen as chips: "Voice: Sarvam / Browser / Off", "Check: Auto / Witness".
Privacy: if ASR mode is sarvam, the PRECONSENT notice must disclose cloud processing.

## 7. Operator inputs and voice keyboards [P0]
Plain `<input>`/`<textarea>`, `lang="hi"` where Hindi, no custom keydown handlers, no debounce that eats text, `autocomplete="off"`, `inputmode` text. Test: OS-level dictation can fill every operator field. Keep the operator UI single-column, large targets (min 48 px).

## 8. Rubric engine [P0] (pure TypeScript library, no UI, no network)
Location: `src/lib/rubric/`. Deterministic, inspectable, unit-tested. No LLM decides understanding.

### 8.1 Normalisation
1. Unicode NFC. Lowercase Latin. Replace Devanagari digits ०-९ with 0-9. Strip commas inside numbers (50,000 -> 50000). Replace punctuation with spaces. Collapse whitespace.
2. Unit tokens: percent = {प्रतिशत, परसेंट, पर्सेंट, फीसदी, percent, per cent, pratishat, %}; rupees = {रुपये, रुपया, रुपए, rupaye, rupay, rs, ₹}; months = {महीने, महीना, mahine, mahina, months, month}; years = {साल, saal, years, year, वर्ष}; per-hundred = {सैकड़ा, सैंकड़ा, सैकडा, "सौ पर", "सौ रुपये पर", "100 par", "sau par"}.
3. Number words: use `data/hindi_numbers_0_100.json`. Handle: multipliers सौ/हज़ार/लाख/करोड़ (and Roman forms), fractions आधा (0.5), डेढ़ (1.5), ढाई (2.5), सवा (1.25), साढ़े X (X+0.5). Colloquial hundreds: "छब्बीस सौ" = 2600 when the multiplier is सौ and the preceding number is 11-99. Compound: "दो हज़ार छह सौ चौवालीस" = 2644. "आधा लाख" = 50000. Mixed digits and words ("50 हज़ार") must work.
4. Spelling tolerance: ASR output varies. Match number words by exact Devanagari, listed variants, then Levenshtein distance <= 1 on words of length >= 5. Never fuzzy-match words shorter than 5 characters.

### 8.2 Mentions
Extract `Mention {value:number, unit:'percent'|'rupees'|'months'|'years'|'per_hundred'|'none', span:[start,end], text}` by scanning for a number and looking at the nearest unit token within +-3 tokens. Years convert to months x12 for tenure comparison. "100 पर 24" (per_hundred) -> 24 percent per year. "2 percent per month" -> 24 percent per year only if the unit "month/महीना" is explicit.

### 8.3 Per-fact decision (numeric facts)
Context keywords decide relevance (rate: ब्याज, byaaj, interest, सैकड़ा, percent; amount: कर्ज़, loan, लोन, रुपये, लाख, हज़ार; instalment: किस्त, kist, EMI, हर महीने, monthly; tenure: महीने, साल, mahine, saal).
- PRESENT: a mention whose unit and value both match the target (after conversion) and whose context keyword or unit is consistent.
- CONTRADICTED: a mention in the right context (same unit family) with a different value, outside tolerance, and no matching mention.
- UNCERTAIN: value within tolerance_pct (instalment 5%) but not exact; or right value but unit missing/ambiguous; or two conflicting mentions (one right, one wrong).
- MISSING: no mention in context.
Rule: never mark PRESENT without unit/context agreement. "24" alone is UNCERTAIN (could be months or percent).
### 8.4 Categorical facts (collateral)
PRESENT if accepted phrases or (negation + girvi/गिरवी/ज़मीन/गहना) appear. CONTRADICTED if affirmative collateral phrases appear ("गिरवी रखनी है", "ज़मीन रखी है", "गहना रखा है"). Negations: नहीं, ना, न, nahi, nahin, koi nahi, कुछ नहीं. Handle negation scope within +-4 tokens.
### 8.5 Output
`FactResult {status, evidence (the exact transcript span), reason (one plain sentence), value_heard, unit_heard}`. The UI shows evidence highlighted. The same function runs offline and on the verify page for re-checks.
### 8.6 Required tests (>= 60 cases, all in `rubric.test.ts`)
Include at least: every integer 0-100 round trip; 2644 in 4 spoken forms; 50000 in 6 forms (incl. आधा लाख, "50 हज़ार", "pachas hazaar"); 24 as percent in 5 forms; 24 months as "2 saal"; wrong values (12%, 22%, 1 lakh, 12 months, 3 saal); missing; "24" alone -> UNCERTAIN; "ढाई हज़ार" for instalment -> UNCERTAIN; "2 percent per month" -> PRESENT; collateral positive and negative; mixed Hindi/English sentences; empty transcript; transcript of only filler; a very long transcript (performance < 50 ms).
Table of sample transcripts (expected result):
| transcript | expected |
|---|---|
| ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन, हर महीने छब्बीस सौ चौवालीस की किस्त, चौबीस महीने, ज़मीन गिरवी नहीं | all PRESENT |
| byaaj 12 percent hai, 50 hazaar ka loan | rate CONTRADICTED, amount PRESENT, others MISSING |
| mujhe pata nahi, bas paisa mila | all MISSING |
| लोन आधा लाख, दो साल, ब्याज सौ पर चौबीस | amount, tenure, rate PRESENT; instalment, collateral MISSING |
| किस्त ढाई हज़ार के करीब है | instalment UNCERTAIN |
| ज़मीन गिरवी रखनी है | collateral CONTRADICTED |

## 9. Attempts, outcomes, dashboard metrics [P0 logic, P1 UI]
- Attempt loop and outcomes as section 3. Persist every attempt (audio, transcript, results, prompted flag) as artifacts.
- Metrics (computed only from local capsules): sealed count; outcome distribution; first-attempt open-recall pass rate (attempt 1, prompted=false, all facts PRESENT); per-fact pass rate at attempt 1; mean attempts; median session seconds (case open to seal); witness override rate; verified count; unsynced count. CSV export excludes subject names by default.
- Never display a metric as an evaluation result in the UI; label it "pilot measure".

## 10. Capsule, hashing, signing [P0]
### 10.1 Artifacts and order
Chained artifacts in this order (seq starts at 1): notice_text.json, preconsent_av, readaloud.json, assent_av, then per attempt k: teachback_k_av, transcript_k.json, rubric_k.json (or checklist_k.json in witness mode), then voluntariness_av, witness.json (witness details, decision, override reason, attestations), thumb image, metadata.json (case summary without sensitive extras, device info, location, app version, outcome, times). The manifest is derived from these and is NOT chained.
Text/JSON artifacts are stored as UTF-8 bytes of the RFC 8785 canonical JSON. Media artifacts are the original recorded bytes.
### 10.2 Hashes
`sha256_i = SHA256(bytes_i)` (plain, so an expert can check with `sha256sum`). `chain_i = SHA256(bytes_i || chain_{i-1})` with chain_0 = 32 zero bytes and chain_{i-1} as raw bytes. `root_chain = chain_n`. Implementation: `@noble/hashes/sha256` (works on any origin; WebCrypto digest is optional). Reproduce TEST_VECTORS.md exactly.
### 10.3 Manifest
```json
{ "capsule_version":"1.0", "capsule_id":"<uuid v4>", "created_at_utc":"<ISO>", "created_at_ist":"DD/MM/YYYY HH:mm",
  "app":{"name":"SAAKSHI","version":"0.1.0"}, "outcome":"<enum>", "asr_mode":"<mode>",
  "hash_algorithm":"SHA-256", "chain_rule":"chain_i = SHA256(bytes_i || chain_{i-1}); chain_0 = 32 zero bytes",
  "artifacts":[{"seq":1,"id":"notice_text","filename":"001_notice_text.json","mime":"application/json","size":123,"sha256":"..","chain":".."}],
  "root_chain":"..", "public_key":"<base64url>", "key_id":"<first 16 hex of SHA256(public key)>", "signature_scheme":"Ed25519/RFC8032 over RFC8785 JCS(manifest without 'signature')" }
```
`signature` (base64url) is added after signing and is the only field excluded from the signed bytes.
### 10.4 Keys
Per-device keypair created on first run. Preferred: WebCrypto Ed25519 with a non-extractable private key stored in IndexedDB (Chrome/Edge 137+, Firefox 129+, Safari 17+; Samsung Internet is NOT supported). Fallback: tweetnacl keypair (extractable, stored in IndexedDB). Feature-detect, pick one, record `key_backend` in metadata. Show the key_id on screen. State plainly in the README that a web app cannot attest device integrity.
### 10.5 Zip layout (JSZip)
`manifest.json`, `artifacts/<seq3>_<id>.<ext>`, `certificate.html`, `hash_report.txt` (one line per artifact: seq, filename, size, sha256, chain), `README_VERIFY.txt` (how to verify with sha256sum and the verify page). Do not compress media specially; hashing is over the extracted bytes.
### 10.6 Verification algorithm (shared lib used by the app and the static page)
1. Parse manifest; check required fields; verify `signature` over JCS(manifest minus signature) with `public_key`.
2. For seq 1..n: file exists; size matches; sha256 matches; recompute chain from the previous chain; compare. Stop at the first failure and report seq, filename, expected, actual.
3. Check seq contiguity; flag EXTRA_FILE for artifacts not in the manifest; compare root_chain.
4. Result: VERIFIED or HASH MISMATCH (with reason code: BAD_SIGNATURE, MISSING_FILE, SIZE_MISMATCH, HASH_MISMATCH, CHAIN_MISMATCH, EXTRA_FILE, BAD_MANIFEST).
5. Tamper demo (verify page only): a button flips one bit in an in-memory copy of a chosen artifact and re-runs; a "restore" button undoes it. Never modify the user's file.

## 11. Certificate (BSA Schedule layout) [P0]
Generate `certificate.html` (print-friendly) mirroring the Schedule to Section 63(4)(c) of the Bharatiya Sakshya Adhiniyam, 2023.
Header line: "Aligned with the Schedule to Section 63(4)(c), Bharatiya Sakshya Adhiniyam, 2023. Not legal advice. Admissibility is for the court. Part B must be completed by an expert."
Part A (to be filled by the Party), reproduce this wording and fill the fields:
"I, ______ (Name), Son/daughter/spouse of ______ residing/employed at ______ do hereby solemnly affirm and sincerely state and submit as follows:- I have produced electronic record/output of the digital record taken from the following device/digital record source (tick mark):- Computer / Storage Media ☐ DVR ☐ Mobile ☐ Flash Drive ☐ CD/DVD ☐ Server ☐ Cloud ☐ Other ☐. If the computer/digital device at any point of time was not working properly or out of operation, then it has not affected the electronic/digital record or its accuracy. The digital device or the source of the digital record is:- Owned ☐ Maintained ☐ Managed ☐ Operated ☐ by me (select as applicable). I state that the HASH value/s of the electronic/digital record/s is ______, obtained through the following algorithm:- ☐ SHA1 ☐ SHA256 ☐ MD5 ☐ Other (Legally acceptable standard) (Hash report to be enclosed with the certificate). (Name and signature) Date (DD/MM/YYYY): __ Time (IST): __ hours (24-hour format) Place: __"
Fill from capsule data: operator or institution as the party (editable), device tick (Mobile/Computer from user agent, editable), SHA256 ticked, hash value = root_chain plus the table of sha256_i, date/time in IST from device clock, place from location text. Leave signature lines blank.
Part B (to be filled by the Expert): same device and hash fields pre-printed from the capsule for the expert to verify independently; Name, designation and signature blank.
Add a second page "Capsule summary": outcome (large), facts and per-attempt results, witness, attestations, key_id, app version, asr_mode, and the sentence "Time and place are as reported by the device and were not independently verified."
If outcome is NOT_CONFIRMED, print a red banner at the top of every page.

## 12. Verify page [P0]
Static files under `public/verify/` (plain HTML + JS, no framework, no CDN; vendor JSZip, noble-hashes, tweetnacl, canonicalize as local files so it works offline). Accepts: drag-and-drop zip, file picker, or `?capsule=<url>`. Shows: big VERIFIED (green) or HASH MISMATCH (red) with the reason code and artifact; outcome banner; key_id; artifact table with per-row status; the tamper-demo button. Must run from `file://` or any origin. Must show the main UI without network.
QR: encode `${origin}/verify/#root=<root_chain>` (and `?capsule=` once synced). Generate with `qrcode` and show on the success screen and in the certificate.

## 13. Offline, PWA, server storage [P1]
- Service worker precaches the app shell and the verify page; no external fonts (bundle Noto Sans Devanagari via @fontsource).
- IndexedDB (idb): stores `cases`, `blobs`, `capsules`, `queue`, `settings`. Cache Storage for TTS audio.
- Offline-capable steps: 1-12 using speechSynthesis or cached TTS and witness-checklist mode. State clearly on screen which mode is active.
- Sync: a "Sync now" button and an `online` event listener upload the zip to `POST /api/capsules` (limit 50 MB, uuid v4 id only, store in `DATA_DIR/capsules/<id>.zip`). `GET /api/capsules/:id` serves it. No auth in the demo; say so in the README.

## 14. Privacy, safety, ethics [P0]
- Spoken recording notice before any recording. Refusal stops the flow.
- Minimise data: no full ID numbers, no Aadhaar numbers, no biometrics. Subject name and place only.
- Third-party processing disclosed in the notice when cloud ASR is on. Offer witness-checklist mode as the no-cloud alternative.
- Retention: the app stores locally; a "Delete local data" button warns that sealed evidence is lost unless exported.
- Anti-washing: random wording of targeted questions is not required, but the open recall must come first and prompted answers are labelled. The certificate must never say "understood" for NOT_CONFIRMED.
- The app records a person's face and voice: treat the repo and demo data as sensitive. Use only teammates or consenting volunteers in the demo.

## 15. UX and accessibility [P0]
- Subject screen: one large icon (speaker or mic), a progress dot row, high contrast, no text needed. Operator screen: Hindi/English labels, one primary button per step.
- Language file `src/i18n/hi.json` + `en.json`; all user-facing strings come from it.
- Min touch target 48 px. `lang` attributes. Visible focus. Works at 360 px width. Does not rely on colour alone (icons + text for status).
- Sounds: one short beep for the witness alert only.

## 16. Error matrix [P0]
| situation | behaviour |
|---|---|
| no network, no key | main screen loads; chips show Voice: Browser/Off, Check: Witness |
| mic denied | step blocked with plain instructions; capsule not started |
| Sarvam 4xx/5xx | log status and snippet; fall back one level; tell operator |
| ASR returns empty | ask to re-record once, then witness-checklist |
| storage quota | stop recording, warn before data loss |
| plain HTTP (non-localhost) | banner "camera/mic need HTTPS"; main screen still renders |
| verify of a corrupted zip | BAD_MANIFEST with the parse error, never a blank page |

## 17. Docker and runtime [P0, gate]
- Single service. `Dockerfile` multi-stage on `node:22-alpine`: stage 1 `npm ci && npm run build` (Vite builds `dist/`), stage 2 production deps + `dist/` + `server/` + `public/verify/`. `EXPOSE 3000`. `CMD ["node","server/index.js"]`. Run as non-root. `.dockerignore` excludes node_modules, .git, data, .env.
- `docker-compose.yml`:
```yaml
services:
  app:
    build: .
    ports: ["3000:3000"]
    environment:
      PORT: "3000"
      DATA_DIR: /app/data
      SARVAM_API_KEY: ${SARVAM_API_KEY:-}
      SARVAM_TTS_MODEL: ${SARVAM_TTS_MODEL:-bulbul:v3}
      SARVAM_TTS_SPEAKER: ${SARVAM_TTS_SPEAKER:-shubh}
      SARVAM_ASR_MODEL: ${SARVAM_ASR_MODEL:-saaras:v4}
    volumes: ["saakshi-data:/app/data"]
    healthcheck: { test: ["CMD","wget","-qO-","http://localhost:3000/healthz"], interval: 10s, timeout: 3s, retries: 5 }
volumes: { saakshi-data: {} }
```
  Do NOT use `env_file: .env` (it breaks when the file is absent). The app must start with no `.env`.
- Express: serve `dist/` and `/verify/`; SPA fallback to index.html for non-API GETs; `/healthz`; security headers (CSP allowing self, blob:, data:, media; `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)`); body limits; no request logging of bodies; never log headers.
- `/` must return the real SAAKSHI main screen, not a default page. Include a `<noscript>` message.
- `.env.example` lists every variable with placeholder values.

## 18. Repository layout
```
.
├─ docker-compose.yml  Dockerfile  .dockerignore  .env.example  README.md  package.json  vite.config.ts  tsconfig.json
├─ server/ index.js  routes/{tts,asr,capsules,health}.js  lib/{sarvam,store}.js
├─ public/ verify/{index.html,verify.js,vendor/*}  icons/*  sw.js
├─ src/ main.tsx  App.tsx  state/machine.ts  screens/*  i18n/{hi,en}.json
│  lib/ capture/*  speech/*  rubric/*  crypto/{hash,chain,sign,canonical}.ts  capsule/{build,verify,zip}.ts  certificate/render.ts  db/idb.ts
│  data/hindi_numbers_0_100.json
├─ tests/ *.test.ts   (Vitest)
└─ scripts/ cold-start-test.sh  smoke.sh  check-loc.sh
```
Own-code requirement: the rules ask for 300+ lines you wrote. This layout comfortably exceeds it; do not pad.

## 19. Acceptance tests
AT-01 Cold start: `docker compose down -v && docker compose up --build` with no `.env`; http://localhost:3000 shows SAAKSHI; `/healthz` ok; `/verify/` loads. [gate]
AT-02 Crypto KATs from TEST_VECTORS.md pass (hash, chain, Ed25519, JCS, EMI).
AT-03 Rubric: all 60+ cases pass.
AT-04 Full flow in Chrome on localhost with no keys: browser TTS + browser ASR (or witness checklist) -> seal -> zip.
AT-05 Same with SARVAM_API_KEY set: TTS and ASR go through the server; keys never appear in the browser network panel or logs.
AT-06 Verify page opened independently (different browser) shows VERIFIED for the zip.
AT-07 Tamper: flip one byte in any artifact inside the zip -> HASH MISMATCH naming that artifact.
AT-08 Teach-back that omits a fact -> that fact MISSING -> witness alert blocks sealing until a decision is logged.
AT-09 Outcome enum is enforced: cannot reach CONFIRMED_BY_TEACHBACK with a non-PRESENT fact (unit test on the state machine).
AT-10 Certificate fields match the manifest (hash, time IST, outcome).
AT-11 Plain HTTP on a non-localhost origin still renders the main screen with the HTTPS banner.
AT-12 [P1] Airplane mode after first load: steps 1-12 work in witness-checklist mode; sync after reconnect.
AT-13 Lighthouse accessibility >= 90 on the operator screen; 360 px layout has no horizontal scroll.
AT-14 `scripts/check-loc.sh` reports >= 300 lines of own code in src/ and server/.

## 20. Known limitations (say them in the deck; judges respect honesty)
Device clock and GPS are self-reported. A web app cannot attest device integrity. The rubric covers seeded facts in Hindi/Hinglish only. ASR errors are possible, hence the witness. A coached person can parrot; the witness attestations and the video are the mitigation. Legal admissibility is untested, Part B needs an expert, and this is not legal advice. MOCK Aadhaar and placeholder thumbprint are demo-only. Stored audio/video is sensitive personal data.

## 21. Finale extensions [P2]
Hardware witness kiosk (mic, speaker, camera, fingerprint reader) around the same capsule format; RFC 3161 timestamp anchors added at sync; Tamil/Bengali; joint-liability group loans with multiple borrowers and guarantors; institution dashboard with roles; printed QR on the KFS; WhatsApp delivery of an audio summary to the borrower; optional LLM-assisted rubric that is advisory only and never decides alone.

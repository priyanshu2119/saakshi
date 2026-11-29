# Deck (text-only PDF), video script, submission checklist

Rules recap: only the text of the PDF is read (not images); at most 30 pages and 10 MB; cover (1) problem and solution, (2) who it is for and how many, (3) what it depends on and what happens if it gets costly or stops, (4) launch plan. Export a real-text PDF from Docs/Word/LaTeX. Do not paste screenshots of text.

## 1. Problem and solution
- Problem in one line: people sign loans, land and hospital papers they cannot read. A thumbprint proves a mark, not understanding.
- Regulatory pull (verify and link the primary RBI page if you can find it): RBI's Key Facts Statement circular requires lenders to explain the KFS and obtain an acknowledgement that the borrower understood. In Nov 2026 an RBI Deputy Governor warned lenders against "pseudo consent" (reported by secondary sources). SAAKSHI produces that acknowledgement as evidence.
- Evidence the gap is real (NCAER-MFIN 2026 study of 10,342 borrowers; industry-commissioned, so say so; Dvara Research has noted limits on survey timing and coverage): copy the exact percentages from the PDF page you cite. Your Round 1 figures (28.9% unable to read or write; about 47% knowing the interest rate; 1.5% knowing the all-inclusive rate) must be checked against that PDF before you reuse them.
- Literacy: PLFS 2025: 81.1% overall; rural female 70.3% (age 7+).
- Why teach-back: a 2020 systematic review (Talevski et al., PLOS ONE) found teach-back effective in 19 of 20 studies, mostly measuring immediate recall, with a gap on long-term retention. That is why SAAKSHI measures recall again after two weeks.
- Solution: read aloud in Hindi, spoken assent, open teach-back, deterministic fact check, human witness gate, sealed capsule (SHA-256 hash chain, Ed25519 signature), Section 63(4)-aligned certificate, independent verify page.
- What is novel (state plainly): proof of understanding captured at the moment of consent, an honest outcome label (confirmed / confirmed with witness override / not confirmed), and an accountable witness. Not novel: hashing and certificate generators (free tools exist). Say this; it earns trust.

## 2. Who it is for and how many
- Users: lenders and NGOs running field consent (operator), borrowers (subject), auditors and regulators (verifier).
- Size (cite sources): about 6.6 crore microfinance borrowers and Rs 2.69 lakh crore outstanding (industry reporting, mid-2026). Phone ownership among borrowers: about 61% smartphone, 26% feature phone, 12% none (NCAER-MFIN as reported), which is why the operator runs the app.
- Adjacent: clinical-trial consent (audio-video recording with an impartial witness is required for vulnerable participants in India), insurance and land transactions. List as expansion, do not claim traction.

## 3. What it depends on (table in text)
| Dependency | Role | Cost / availability risk | If it fails |
|---|---|---|---|
| Sarvam Bulbul TTS | natural Hindi read-aloud | list price Rs 30 per 10,000 characters; free credits are small (Rs 100 for new accounts) | cached prompts; then browser speechSynthesis; then text notice |
| Sarvam Saaras ASR | transcribe teach-back | list price Rs 30 per hour of audio; REST clips must be under 30 s | browser SpeechRecognition (Chrome), then witness-checklist mode |
| Browser APIs | MediaRecorder, Web Crypto, IndexedDB | Ed25519 in WebCrypto is not in Samsung Internet | tweetnacl fallback |
| Libraries | tweetnacl, noble-hashes, JSZip, canonicalize, qrcode | open source | vendored copies |
Per-consent speech cost (our calculation): about 900 characters of read-aloud (about Rs 2.70 uncached) plus up to 3 teach-back attempts and two short clips (about Rs 0.92) is roughly Rs 3.6 worst case; with cached prompts and one attempt about Rs 0.4. State that prices can change.
Privacy dependency: cloud ASR sends audio to a third party; disclosed in the spoken notice; witness-checklist mode avoids it.

## 4. Launch plan
- Beachhead: one NBFC-MFI branch or NGO field team. Ask for a 4-week pilot, 100 consents, measured outcomes (first-attempt recall, override rate, time per consent, recall after two weeks).
- Channels: lender associations and SROs, compliance teams (position as consent-compliance infrastructure), clinical-trial sites for the audio-video consent mandate.
- Pricing hypothesis (label as an assumption): per capsule, a few rupees above the speech cost; annual site licence for audit dashboards.
- Risks we manage: lenders using it as a rubber stamp (mitigated by honest outcomes and witness attestations), privacy (minimal data, disclosure), admissibility (aligned, expert Part B, no guarantees).
- Round 3 plan: hardware witness kiosk, timestamp anchors, Tamil/Bengali, group loans.

## Video: 3:00 maximum, YouTube public or unlisted (Vimeo and Drive are rejected)
Record in Chrome at 1080p, subtitles in English for Hindi speech. Use a consenting volunteer, not a real borrower.
- 0:00-0:15 Hook: "She presses her thumb on a loan form she cannot read. SAAKSHI replaces that moment with listening, speaking and proof." Show a 2-second cold start: terminal `docker compose up`, then the app on localhost:3000.
- 0:15-0:30 One sentence on the RBI "pseudo consent" warning and the KFS acknowledgement duty.
- 0:30-1:20 Live flow: Hindi read-aloud (rate first), spoken assent, teach-back where the volunteer forgets the instalment. Show MISSING, the loud witness alert, re-explain, success on attempt 2.
- 1:20-1:50 Seal: root hash, certificate page (Part A filled, Part B for the expert), QR.
- 1:50-2:25 Verify page in a second browser: VERIFIED. Click the tamper button: HASH MISMATCH naming the artifact.
- 2:25-2:45 Honest limits on screen: MOCK Aadhaar, placeholder thumbprint, aligned not court-ready, Part B needs an expert.
- 2:45-3:00 Dependencies, cost per consent, launch plan, ask: one pilot site.

## Submission checklist (do in this order)
1. Repo public. README, .env.example, docker-compose.yml at the root. No keys anywhere.
2. Friend test on a different machine: clone, `docker compose up --build`, open the port, see the main screen with no .env.
3. Own code >= 300 lines (scripts/check-loc.sh).
4. Video uploaded to YouTube, length <= 3:00, link opens in a private window.
5. Deck PDF with real text, <= 30 pages, <= 10 MB.
6. Optional live link on HTTPS (camera and mic need it); it must run the same prototype as the repo.
7. Submit. The links and deck are checked within about a minute; if something fails the submission returns to draft with an email so you can fix it before the deadline. Once verified it cannot be changed. Do not wait for the last hour.

## Claims to avoid unless you verify them yourself
The Deoghar and Meerut examples from Round 1 (not confirmed in research; the Meerut results found were different cases); "teach-back raises understanding from 33% to 90%" (not found); "230 million adults" (not sourced); "court-ready" or "legally valid"; Hello UPI language limits; any NCAER percentage not checked against the PDF.

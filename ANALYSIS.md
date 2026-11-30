# SAAKSHI: SWOT, NOISE, enhancements, software vs hardware

## Decision: build SOFTWARE now
Round 2 requires a repo that starts with `docker compose up` and is judged from code, a 3-minute video and a text deck. Hardware cannot be run by judges. Round 3 continues the same idea, so the hardware "witness kiosk" is the finale extension, built around the same capsule format.

## SWOT
Strengths
- Timely regulatory pull: RBI's KFS circular requires explaining the KFS and obtaining an acknowledgement of understanding; RBI warned about "pseudo consent" in Nov 2026 (secondary reports).
- Teach-back has evidence (effective in 19 of 20 studies in a 2020 systematic review) and no product I found bundles it with capture-time provenance.
- Legal structure fits: the BSA certificate requires hash disclosure (Part A) and an expert (Part B); the Supreme Court upheld it in 2026.
- Low crowd; matches investors' "compliance is a trust problem" framing.
- Works with no keys (fallback chain); speech cost about Rs 0.4 to 3.6 per consent.
Weaknesses
- The moat is not code: hashing and certificate generators are free; eSign vendors with thumb-scan already exist and could add voice.
- No pilot yet; all outcome numbers are targets.
- A web app cannot attest device integrity; time and GPS are self-reported.
- Deterministic rubric covers seeded facts in Hindi/Hinglish only; ASR errors in dialect and noise.
- Part B needs an expert; admissibility is untested.
- About 35 hours to build.
- Stored audio/video is sensitive personal data.
Opportunities
- RBI directions on marketing and sale of financial products from 1 Jan 2027 (reported); DPDP rules phasing in.
- Audio-video consent mandates in clinical trials; insurance mis-selling complaints.
- Nexus and Together Fund interest in compliance infrastructure and B2B SaaS.
- Round 3: hardware kiosk differentiation.
- Operator-side dictation supports Hindi and Hinglish input.
Threats
- Incumbents add audio consent.
- Lenders use it as a rubber stamp ("teach-back washing") causing backlash.
- RBI standardises its own format.
- Privacy exposure on face/voice data.
- Sarvam price or policy change; browser speech is Chrome-only; Samsung Internet lacks WebCrypto Ed25519.
- Judges may see "plumbing, not voice AI".

## NOISE (Needs, Opportunities, Improvements, Strengths, Exceptions)
Needs
- Borrower: understand the interest rate, the term that hurts most.
- Lender and NGO: a defensible record that the explanation happened and landed.
- Regulator, auditor, court: a record they can verify without trusting the lender.
- Field staff: under 10 minutes, no typing for the subject.
- Witness: one unmistakable stop signal.
Opportunities: as above, plus the 6.6 crore borrower base and the clinical-trial mandate.
Improvements made because of this analysis
1. Interest rate is the first fact read and the first checked.
2. Open recall first; prompted recall only after a miss, and it is labelled; maximum 3 attempts.
3. Honest outcome labels (confirmed / confirmed with witness override / not confirmed); a failure can never read as "understood".
4. Witness attestations (own words, no prompting, no pressure) and a spoken voluntariness question.
5. Deterministic, inspectable rubric (no LLM decides); handles Hinglish numerals and village phrasing such as "2 rupaye sainkda".
6. Plain SHA-256 per artifact (expert can check with sha256sum) plus a hash chain, RFC 8785 canonical JSON, Ed25519 signature, independent static verifier.
7. Certificate follows the BSA Schedule; Part B left for an expert; wording says "aligned".
8. Zero-key start, cached TTS, browser fallbacks, witness-checklist mode when ASR is unavailable.
9. Operator fields work with OS-level voice keyboards; subject needs no reading.
10. Recording notice in Hindi first; refusal stops the flow; cloud-ASR disclosure.
Strengths: as above.
Exceptions (edge cases) and handling
- Speech impairment or stammer: witness-checklist mode and override with reason.
- Strong dialect or noise: ASR errors; UNCERTAIN routes to the witness; never auto-PRESENT.
- Coached parroting: open recall first, own-words attestation, video record.
- Joint-liability groups, co-borrowers, guarantors: out of scope now; one capsule per person (Round 3).
- Illiterate witness: witness identity captured by name, relation, ID type and last 4 digits only; independent-of-operator rule.
- Minors or impaired capacity: operator must stop; documented in README as out of scope.
- Interpreter involved: operator note; third voice not detected (limitation).
- Subject refuses recording: flow stops; nothing sealable.
- No Hindi voice on device: cached Bulbul audio, else text notice.
- Offline: witness-checklist mode; sync later (P1).

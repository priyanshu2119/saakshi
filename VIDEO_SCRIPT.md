# SAAKSHI — 3 minute video

A shot list, not a script to read aloud. Everything shown is real; nothing is
mocked or re-enacted from a different run.

**Total: 180 seconds.** Record in one take if possible. Two takes are fine, but do
not edit across a state change — a stitched demo looks like a faked demo.

---

## 0:00 – 0:15 · The question

**On screen:** A KFS page, dense Hindi text, then the SAAKSHI home screen.

> "A borrower who cannot read agrees to a loan. The lender's file records a
> thumbprint. It does not record understanding. RBI now requires an
> acknowledgement that the terms were understood — so the question is: what
> evidence do you actually have?"

---

## 0:15 – 0:35 · Start the case

**On screen:** Click **Start new consent**. Fill the borrower, place, operator and
witness. Point at the red **MOCK** badge.

> "No Aadhaar number is collected. The identity step is a labelled mock."

Show the instalment field: type `50000`, `24`, `24` — **₹2,644** appears.

> "The instalment is computed, never typed. That number is checked against a known
> answer in the test suite."

---

## 0:35 – 1:00 · Read aloud

**On screen:** Read-aloud screen. Press **Play all**. Let one or two facts speak.

> "The terms are spoken in Hindi. The interest rate is read first, on purpose —
> it is the fact borrowers most often get wrong."

If no Hindi voice is available, say so out loud and read it yourself. **Do not
hide it.** Judges trust the person who names the fallback.

---

## 1:00 – 1:35 · Teach-back — the heart of it

**On screen:** Record button on the teach-back screen. Record a few seconds, stop.
Then type a **wrong** answer first:

```
byaaj 12 percent hai, 50 hazaar ka loan
```

Press **Check understanding**.

> "Watch what it does with a wrong rate."

Point at the result table, reading the statuses:

> "Rate: contradicted — it heard twelve where twenty-four was agreed, and it kept
> the exact span. Amount: present. Instalment, tenure, collateral: missing."

Press **Next** → it lands on the **witness gate**, not on a success screen.

> "A failed answer cannot pass. It goes to a human witness."

Fail it twice more. Point at the disabled re-explain button:

> "Three attempts maximum. Now only override or stop."

Press **Stop**. The outcome banner reads **NOT CONFIRMED**.

> "It seals as a failure. There is no path from here to 'understood'."

---

## 1:35 – 2:00 · The happy path, quickly

**On screen:** Start a fresh case. At teach-back, paste the full correct answer:

```
ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन, हर महीने छब्बीस सौ चौवालीस की किस्त, चौबीस महीने, ज़मीन गिरवी नहीं
```

> "Every fact present."

Tick the three witness attestations, then seal. Point at the chain root.

> "That root is the SHA-256 chain over the artifact bytes, signed with Ed25519."

---

## 2:00 – 2:35 · The proof — different browser

**On screen:** Switch to a **different browser** (this matters). Open `/verify/`.
Drop the zip in. **VERIFIED** appears.

> "No network, no key, no trusting the lender."

Press **Run tamper demo**. `HASH MISMATCH` appears, naming the file.

> "One bit flipped in memory. It names the file and both hashes. My real file was
> never touched."

**This is the moment to slow down.** It is the only part of the demo a judge cannot
get from a slide.

---

## 2:35 – 2:55 · Why it is defensible

**On screen:** The certificate. Scroll Part A, then Part B, then the red banner on
a NOT_CONFIRMED case.

> "Part A is filled from the capsule. Part B is blank, for an expert. The wording
> says 'aligned with' Section 63(4) — never court-ready. A web app cannot attest
> device integrity and the certificate says so on its face."

---

## 2:55 – 3:00 · Close

**On screen:** The test output — 132 passing.

> "Everything here is pinned to known-answer tests: the hash chain root, an RFC 8032
> signature vector, and 64 cases on the Hindi number parser. Consent capture that
> produces evidence a stranger can verify."

---

## Recording checklist

- [ ] Browser zoom at 100%, window 1280 wide, no bookmarks bar
- [ ] Hindi text legible at 1080p — check one frame before recording the lot
- [ ] Microphone muted on the machine so TTS is the only audio
- [ ] Run `npm test` on camera for the close, not a screenshot of an old run
- [ ] Say "MOCK" out loud when the Aadhaar step appears
- [ ] Do not cut between sealing and verifying — one continuous take proves the
      capsule came from that run

## Two things not to say

Do not say "court-ready" or "legally valid". Do not say the rubric "proves"
understanding — it proves the answer contained the facts. The deck says the same
thing; the video must not contradict it.
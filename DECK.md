# SAAKSHI — deck

Text deck for submission. Eleven slides. Every number here is from the built
product, not a target.

---

## 1. The problem

A borrower who cannot read signs a loan in a language they do not read, and the
lender's file records a thumbprint, not understanding.

RBI's Key Facts Statement circular (RBI/2024-25/18) already requires the KFS to be
explained in a language the borrower understands **and an acknowledgement obtained
that they understood it**. In November 2026 a Deputy Governor named the failure
mode directly: *pseudo consent* — people signing every document without knowing
what it contains.

There is no artefact today that answers the only question a regulator, auditor or
court actually asks: **did this person understand, and can you prove the record
has not been altered since?**

---

## 2. What SAAKSHI is

A voice-first consent recorder for low-literacy borrowers.

The person **hears** the terms in Hindi. They **say** they agree. Then they
**explain the terms back** in their own words. A deterministic rule set checks
what they said against the facts that matter. If any fact is missing or wrong, the
flow **stops at a human witness** — it cannot silently pass.

Everything is then sealed: audio, transcript, per-fact verdicts, the witness
record, and a certificate aligned with Section 63(4) of the Bharatiya Sakshya
Adhiniyam, 2023.

**One sentence:** consent capture that produces evidence a stranger can verify.

---

## 3. Why teach-back

Teach-back is not our invention and that is the point. A 2020 systematic review
(Talevski et al., *PLoS ONE* 15(4): e0231350) found it effective in **19 of 20
studies**, across knowledge recall, adherence, readmissions and quality of life. It
is recommended by the AAFP, AHRQ, NICE and the American Heart Association.

Lenders ask "did they sign". We ask "can they tell me what they signed". Those are
different questions, and only one of them is checkable.

---

## 4. The honest failure model

This is the slide that matters most.

A failure can **never** be presented as success. The outcome is one of exactly
three values:

- `CONFIRMED_BY_TEACHBACK` — every fact was present in an unprompted answer
- `CONFIRMED_WITH_WITNESS_OVERRIDE` — a witness attested understanding *and gave a
  reason*, which is logged and named on the certificate
- `NOT_CONFIRMED` — the answer did not demonstrate it

A `NOT_CONFIRMED` case still gets sealed, and the certificate carries a red banner
on **every page**. There is no code path from a failed check to "understood".

Attempts are capped at three. After the third failure only override or stop remain,
and the re-explain button is disabled.

---

## 5. The rubric is deterministic and inspectable

No language model decides whether a person understood. That would be
unaccountable, unreproducible, and impossible to defend.

Instead: a rule set that parses Hindi number words compositionally.

```
दो हज़ार छह सौ चौवालीस        ->  2644
छब्बीस सौ चौवालीस            ->  2644   (colloquial hundreds)
आधा लाख                      ->  50000  (fraction + multiplier)
ढाई हज़ार                     ->  2500   (hedged, therefore UNCERTAIN)
सौ पर चौबीस                   ->  24 %   (per-hundred idiom)
2 percent per month           ->  24 %   (only when the unit is explicit)
दो साल                        ->  24 months
```

Each fact resolves to PRESENT, MISSING, CONTRADICTED or UNCERTAIN, with the exact
transcript span kept as evidence and a plain-language reason.

**64 tests**, including every integer 0–100 and all six sample transcripts from the
spec. It runs identically offline.

Two things we learned the hard way, both silent failures:

- Devanagari vowel signs are Unicode *combining marks*, not letters. Dropping
  `\p{M}` shattered `प्रतिशत` into `प रत शत` and broke 42 tests at once.
- Deleting the speaker's comma made `आधा लाख, दो साल` parse as **50002**. The
  clause boundary is now load-bearing.

---

## 6. The evidence chain

Every artifact is hashed, then chained, then the manifest is signed.

```
sha256_i = SHA256(bytes_i)
chain_i  = SHA256(bytes_i ‖ chain_{i-1}),   chain_0 = 32 zero bytes
signature = Ed25519 over RFC 8785 canonical JSON of the manifest
```

The chain is over the **artifact bytes**, not over their hashes. Chaining hashes
also produces a self-consistent chain — it just does not match the published
vectors. Only known-answer tests catch that, which is why we pin them:

- `SHA256("abc") = ba7816bf…`
- root of the three-vector chain `= 4899a517…`
- RFC 8032 Ed25519 TEST 1 reproduced byte for byte

The sealed bytes are the bytes the browser recorded. Nothing is re-encoded between
recording and hashing.

---

## 7. Anyone can check it without trusting us

A static page at `/verify/`: no network, no key, no CDN, works from `file://`.

Drop the capsule in and it:

1. re-hashes every artifact
2. rebuilds the chain and compares the root
3. verifies the Ed25519 signature against the public key inside the manifest

Then press **tamper**. It flips one bit in memory and the page reports
`HASH MISMATCH`, naming the file and both hashes. The user's file is never touched.

The verifier shipped on that page is a **bundle of the same module** the app uses,
not a second implementation. Builder and verifier cannot drift apart.

---

## 8. Regulatory fit

| Requirement | Where it lands |
|---|---|
| KFS explained in a language the borrower understands | Hindi read-aloud, first fact is the interest rate |
| Acknowledgement that they understood | Teach-back with per-fact verdicts |
| Electronic evidence certificate | Part A filled from the capsule, Part B left for an expert |
| Hash disclosure + expert | SHA-256 root printed, Part B pre-prefilled for independent check |

The certificate says **"aligned with"** Section 63(4). It never says court-ready.
Admissibility is for the court, and Part B needs a human expert. Pretending
otherwise is the one claim a defence lawyer could dismantle.

---

## 9. What it costs and what runs with nothing

- Speech: about **₹0.4–3.6** per consent at Sarvam list prices.
- **No key at all** still works: browser speech synthesis, then a witness
  checklist, then typed or dictated input.
- `docker compose up --build` with no `.env` shows the main screen. That is a test,
  not a claim.

---

## 10. What we did not build, and why

- **Device attestation.** A web app cannot prove the device was not rooted or the
  clock not moved. We say so on the certificate.
- **Group loans.** Joint liability and guarantors need one capsule per person and a
  linking model.
- **A dashboard.** P1. The sealed capsules are the asset; the dashboard is
  reporting on top of them.
- **Hardware.** The witness kiosk is the Round 3 shape, not this round.

**The moat is not the code.** Hashing is free and certificate generators exist. The
moat is capture-time proof, a comprehension check that is defensible in a hearing,
an accountable human in the loop, and lawyer-reviewed explanation scripts.

---

## 11. Why a web app now, and a native app next

The obvious objection: *wouldn't an app be better?* For the long run, yes, and it is
worth being precise about where and why.

**What a native client unlocks that the browser cannot:**

| Capability | Web today | Native |
|---|---|---|
| Prove the device is genuine and unmodified | Not possible | Android key attestation, Play Integrity `MEETS_STRONG_INTEGRITY` |
| Prove the signing key lives in secure hardware | Key sits in IndexedDB | Keystore bound to TEE / StrongBox; key material never leaves it |
| Survive the screen locking mid-recording | Fragile — backgrounded tabs get throttled or killed | Foreground service |
| Keep evidence after storage pressure | IndexedDB is **best-effort and evictable** | App-private storage, not evicted |

That last row is not theoretical. IndexedDB, the Cache API and browser storage in
general are evictable when the device is short of space, and the mitigation is to
opt in with `navigator.storage.persist()`. We now request it and show the result as
a **Storage: Persistent / Best-effort** chip, because a consent record that quietly
disappears is worse than one that was never captured.

The attestation gap is the substantive one. Today the certificate says the time and
place are device-reported and unverified, because a web app genuinely cannot do
better. A native client with hardware key attestation and a server-issued nonce can
sign the manifest with a key the hardware vouches for — which is exactly what
Section 63(4) Part A is reaching for when it asks for device particulars.

**Why we still shipped the web version this round:**

1. The brief is `docker compose up` and a judge running it. An APK cannot be judged.
2. Field staff get a link, not a Play Store install, on phones with little free space.
3. There is no store review cycle between finding a rubric bug and fixing it.

**Why this is a client change, not a rewrite:** the capsule format is
platform-agnostic. The chain, the manifest and the signature do not care whether
the bytes came from `MediaRecorder` or `AVAudioRecorder`. Swapping the capture
client leaves every previously sealed capsule verifiable — which is the property
that makes the format worth having.

**The pragmatic Round 3 path** is a Capacitor wrap of the existing React app: keep
the screens and the rubric, swap the capture and key layers for native ones, and add
attestation to the manifest. The verify page stays web forever, because verification
must need zero trust and zero install.
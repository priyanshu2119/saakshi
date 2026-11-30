# SAAKSHI — 3 minute video runbook

Two people on camera. One laptop. One take if you can manage it.

**Cast**

| Role | Who | Job |
|---|---|---|
| **A — Operator** | Field agent / NGO worker | Drives the app, does the English narration, types where a field agent would type |
| **B — Borrower** | The person consenting | Speaks Hindi: agrees, gets it wrong once, then gets it right |

**Use both people.** Not because it looks better — because the product's core claim
is that *the witness is someone other than the operator*. A solo demo cannot show
that separation, and a judge will spot it.

You do **not** need a third person. The witness gate is shown as a screen firing,
and A says one honest line: *"In deployment the witness is a third person standing
here; our camera operator holds that role in this recording."* Do not fake a
witness signature.

---

## Before you press record (15 minutes)

- [ ] `docker compose up -d` then confirm `curl localhost:3000/healthz` says
      `tts:true asr:true`. **If it says false, stop** — the container has died
      before and it cost a whole debugging session.
- [ ] Open `http://localhost:3000` in **Chrome**, zoom 100%, window 1280 wide,
      bookmarks bar hidden.
- [ ] Click **Start new consent** once and **grant microphone AND camera** when
      Chrome asks. Do this *before* filming so the permission dialog does not
      appear mid-take. Then go back home.
- [ ] Quiet room. The speech-to-text needs clean audio; a fan or a noisy laptop
      will wreck B's transcript.
- [ ] Machine volume **on** for the Hindi playback, but mute notifications
      (do not disturb). One message ping ruins a take.
- [ ] Have `npm test` ready in a terminal — you run it on camera at the end.
- [ ] B learns the five facts. **No script on camera.**

### What B must know by heart (coach for 5 minutes, no paper)

| Fact | B says, in their own Hindi |
|---|---|
| rate | ब्याज चौबीस प्रतिशत है |
| amount | पचास हज़ार रुपये का लोन |
| instalment | हर महीने दो हज़ार छह सौ चौवालीस रुपये की किस्त |
| tenure | चौबीस महीने |
| collateral | ज़मीन गिरवी नहीं है |

Reading these off a page would visibly contradict the product — the whole point is
*own words*. A borrower who genuinely understood **would** recall these five
things. That is not acting, that is the premise.

---

## Time blocks

### 0:00 – 0:12 — The problem
*(A, voice only. Screen: a dense Hindi KFS page, or any loan form.)*

> "A borrower who cannot read agrees to a loan. The file records a thumbprint. It
> records a signature. It does not record that anyone understood the interest
> rate. RBI now requires an acknowledgement that the terms were understood — so
> what evidence do you actually have?"

---

### 0:12 – 0:32 — What SAAKSHI is
*(Screen: landing page. Scroll slowly through the hero, then the process section —
sticky heading with four stage cards.)*

Let the pendulum settle for a second; it is interactive and judges notice.

> "SAAKSHI is a consent recorder. The borrower hears the terms in Hindi, says yes,
> then explains them back. A fixed rule set checks what they said. If anything is
> missing or wrong, it stops at a human witness. Then the whole thing is sealed
> and signed."

---

### 0:32 – 0:50 — Setting up a case
*(A types, B sits beside. Camera on screen.)*

Fill name, village, operator name, witness name. Toggle the red **MOCK** badge.

> "Identity here is a labelled mock — no Aadhaar number is ever collected."

Change the instalment: type `50000`, `24`, `24`, point at **₹2,644**.

> "The instalment is computed, not typed. That number is checked against a known
> answer in the test suite, so it cannot drift."

---

### 0:50 – 1:05 — Read aloud in Hindi
*(A presses **Play all**.)*

Let the voice finish the rate sentence before talking over it.

> "Terms are spoken in Hindi. The interest rate is read first, on purpose — it is
> the fact borrowers most often get wrong."

---

### 1:05 – 1:45 — The failure path. **The most important 40 seconds.**

*(B speaks. A records. Camera stays on the screen, not on faces.)*

A clicks **Record**, lets B speak, then **Stop and keep**. The transcript fills
itself in.

> "The recording is transcribed automatically. Nothing is typed by hand."

**B says the wrong thing on purpose:**

> "ब्याज बारह प्रतिशत है, पचास हज़ार का लोन।"

A clicks **Check understanding** and points at each row.

> "Rate: contradicted — it heard twelve where twenty-four was agreed, and it kept
> the exact words as evidence. Amount: present. The instalment, the tenure and the
> collateral are missing."

- **Next.**
- Land on **witness gate**. Let it sit for a full two seconds.
  > "A failed answer cannot pass. It goes to a human witness, and the witness
  > cannot be the operator — in deployment that is a third person; here it is our
  > camera operator."
- Click **Re-explain** twice, failing each time. Point at the now-disabled button.
  > "Three attempts maximum. After that, only override or stop."
- Click **Stop.** Let the **NOT CONFIRMED** banner land.

> "It seals as a failure. There is no path from here to 'understood'."

---

### 1:45 – 2:12 — The happy path
*(B speaks again. New case, same setup, faster.)*

At teach-back, B recalls the five facts **in their own words**.

> "Every fact present."

Tick the three witness attestations, then **Seal**. Point at the chain root.

> "That root is a SHA-256 hash chain over the exact recorded bytes, signed with
> this device's Ed25519 key."

---

### 2:12 – 2:40 — Proof, in a different browser
*(Switch windows to a second browser. Say so out loud — it matters.)*

Open `/verify/`, drag the zip in.

> "No network, no key, and no trusting the lender who produced it."

**VERIFIED** appears. Then press **Run tamper demo**.

> "One bit flipped, in memory. It names the file and both hashes. My actual file
> was never touched."

Slow down here. This is the only part a judge cannot get from a slide.

---

### 2:40 – 2:55 — The certificate
*(Screen: certificate.html, scrolled slowly.)*

> "Part A is filled from the capsule. Part B is blank, for an expert. The wording
> says *aligned with* Section 63(4) — never court-ready. A web app cannot attest
> device integrity, and the certificate says so on its face."

If you have a NOT_CONFIRMED certificate, show its red banner here instead.

---

### 2:55 – 3:00 — Close
*(Screen: `npm test` running, 147 passing.)*

> "Everything is pinned to known answers — the hash chain root, an RFC 8032
> signature vector, and sixty-four cases on the Hindi number parser. Consent
> capture that produces evidence a stranger can verify."

---

## Shot discipline

- **Never cut between sealing and verifying.** A stitched demo looks like a fake
  demo. If a take breaks, restart from the top.
- Camera on the **screen**, B's voice off-frame for the Hindi parts. One quick shot
  of B's face around 0:40 is enough warmth for the whole video.
- After B speaks there is a **2–4 second wait** while transcription runs. Narrate
  over "Transcribing…" so it does not look stuck.

## Two phrases that must not appear

Not in the voiceover, not on a slide, not in a caption:

- **"court-ready"**
- **"legally valid"**

Also do not say the rubric "proves" understanding. It proves the answer contained
the facts. The certificate says exactly this, and the video must not contradict it.

## If something breaks mid-take

| Symptom | Cause | Fix |
|---|---|---|
| Transcript box stays empty | mic blocked, or container down | re-grant permission, `docker compose up -d`, check `/healthz` |
| "Could not transcribe (…) " | key missing or speech service refused | check `.env`, rebuild |
| Nothing on :3000 | container exited | `docker compose up -d` |
| Hindi shows as empty boxes | fonts missing from build | `npm run build` — fonts are self-hosted |
| Verify says HASH MISMATCH on an untouched file | wrong zip dropped | use the file just downloaded |
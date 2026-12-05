# SAAKSHI — Voice-First Consent Capsule

**साक्षी** — आवाज़ से सहमति, समझ की पुष्टि

Voice-first consent capture for low-literacy borrowers. A person hears loan terms in Hindi, speaks assent, then explains them back (teach-back). Speech is checked against critical facts. Failures alert a human witness. Everything is sealed into a tamper-evident capsule with a Section 63(4)-aligned certificate.

## Quick Start

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/saakshi.git
cd saakshi

# Start with Docker (no API keys required)
docker compose up --build

# Open http://localhost:3000
```

The app starts and shows the main screen with **no `.env` file and no API keys**. Browser speech fallbacks are active.

## What It Does

1. **Operator** enters subject details and loan facts (Key Facts Statement)
2. **Subject** hears terms in Hindi via text-to-speech
3. **Subject** speaks assent and explains back what they understood (teach-back)
4. **Rubric engine** checks transcript against seeded facts (deterministic, no LLM)
5. **Witness gate** alerts if any fact is missing or contradicted
6. **Capsule** seals audio, video, transcript, hashes, and certificate into a verifiable zip
7. **Verify page** independently checks hash chain and Ed25519 signature

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | Server port |
| `DATA_DIR` | No | `/app/data` | Runtime data storage |
| `SARVAM_API_KEY` | No | _(empty)_ | Sarvam AI API key for Hindi TTS/ASR |
| `SARVAM_TTS_MODEL` | No | `bulbul:v3` | TTS model |
| `SARVAM_TTS_SPEAKER` | No | `shubh` | TTS speaker voice |
| `SARVAM_ASR_MODEL` | No | `saaras:v4` | ASR model |
| `PUBLIC_BASE_URL` | No | _(empty)_ | Public URL for QR codes |

**Without `SARVAM_API_KEY`**, the app uses:
- Browser `speechSynthesis` for TTS (if Hindi voice available)
- Browser `SpeechRecognition` for ASR (Chrome only)
- Witness-checklist mode (manual fact checking, no cloud)

## Works Without Keys

SAAKSHI is designed to run in offline or low-connectivity field conditions:
- **Zero-key start**: `docker compose up --build` shows the main screen immediately
- **Browser fallbacks**: TTS and ASR work in Chrome without any API
- **Witness mode**: When ASR is unavailable, a witness manually checks each fact
- **Offline-capable**: Service worker precaches the app shell (P1 feature)

## What is actually implemented

| Area | State |
|---|---|
| Consent flow, 15-state machine | Done. Illegal transitions return the existing state rather than throwing |
| Hindi number parsing + rubric | Done. 64 tests, including every integer 0–100 and all six spec transcripts |
| Hash chain, Ed25519, RFC 8785 | Done. Reproduces the published vectors, including root `4899a517…` |
| Capsule zip | Done. Contains the certificate, a hash report and a verify README |
| BSA s.63(4) certificate | Done. Part A filled, Part B left blank for an expert |
| Static verify page | Done. Offline, drag-and-drop, with an in-memory tamper demo |
| Audio/video capture | Done. WebM/Opus or MP4 per browser support, 15 s / 30 s caps |
| Sarvam TTS/ASR | Done. Server routes with live Sarvam speech; raw-PCM tap feeds ASR, browser fallbacks when no key |
| Quality gates | ESLint (react-hooks + typescript-eslint), strict TypeScript, 180 tests — all enforced in CI |
| Operator dashboard | Not built (P1) |
| Offline service worker | Not built (P1) |

## How verification works

1. Every artifact is hashed with SHA-256, and the plain hash is written into
   `hash_report.txt` so anyone can check it with `sha256sum`.
2. The artifacts are chained: `chain_i = SHA256(bytes_i ‖ chain_{i-1})`, with
   `chain_0` being 32 zero bytes. Chaining the **bytes**, not the hashes, is what
   makes the published test vectors reproduce.
3. The manifest is canonicalised with RFC 8785 and signed with Ed25519. The
   signature is the only field excluded from the signed bytes.
4. The verify page recomputes all three from the zip alone. It needs no network,
   no key, and no trust in the party that produced the capsule.

Try it: seal a case, then open `/verify/` in a *different* browser and drop the
zip in. Then press the tamper button — it flips one bit in memory and the page
reports `HASH MISMATCH` naming the file and both hashes. Your file is untouched.

## Limitations

These are stated plainly because a compliance product that oversells itself is
worse than useless.

- **A web app cannot attest device integrity.** Time and place are whatever the
  browser reports. The certificate says so on its face.
- **A failed check is not proof of no understanding.** It means the answer did
  not contain the expected facts. The witness and the recording are the
  mitigation, not a guarantee.
- **A coached person can parrot the numbers.** Open recall is attempted first and
  prompted answers are labelled, but a determined bad actor with a rehearsed
  borrower is out of scope.
- **The rubric covers the seeded facts in Hindi/Hinglish only.** Other loan
  products need their own fact definitions and keywords.
- **ASR errors will happen** in noise or strong dialect. That is why the witness
  gate exists and why a failure never renders as success.
- **Legal admissibility is untested.** Part B of the certificate must be completed
  by an expert. Nothing here has been tested in a court.
- **MOCK Aadhaar and the placeholder thumbprint are demo-only** and are labelled as
  such on screen.
- **Stored audio is sensitive personal data.** Use consenting volunteers only.

**This is not legal advice.** The certificate is *aligned with* Section 63(4), never
"court-ready".

## Built With Voice

This project was built using **Wispr Flow** for voice-to-code dictation. Operator text fields support voice keyboards for fast Hindi/Hinglish input.

## Tech Stack

- **Frontend**: Vite + React + TypeScript
- **Backend**: Node 22 + Express
- **Crypto**: tweetnacl (Ed25519), @noble/hashes (SHA-256), canonicalize (RFC 8785 JCS)
- **Storage**: IndexedDB (idb), JSZip (capsule export)
- **Speech**: Sarvam AI (Bulbul v3 TTS, Saaras v4 ASR) with browser fallbacks
- **Testing**: Vitest
- **Container**: Docker multi-stage on node:22-alpine

## Development

```bash
npm ci                 # install
npm run dev            # Vite on :5173, proxies /api and /healthz to :3000
npm test               # 132 tests
npm run build          # type-check, bundle the verifier, build the app
npm start              # Express serving dist/ and /verify/
npm run cold-start     # builds and runs the real image, checks AT-01, tears down
```

`npm run cold-start` is the honest gate: it builds the image from scratch, waits
for `/healthz`, greps the main screen, loads `/verify/`, prints the image size and
then removes everything it created.

If docker is not reachable as your user it says so and tells you the three ways to
fix that, rather than failing later with a socket error.

### One generated file in the repo

`public/verify/verify-lib.js` is a build artifact: a bundled copy of the verifier
plus JSZip, so the verify page works from `file://` with no network. It is
committed so the page works the moment you clone, and it is regenerated by
`npm run build:verify` on every `dev`, `build` and image build, so it cannot drift
from `src/lib/capsule/verify.ts`. Do not edit it by hand.

## License

MIT

## Acknowledgments

- RBI Circular RBI/2024-25/18 (Key Facts Statement requirements)
- Bharatiya Sakshya Adhiniyam 2023, Section 63(4) (electronic evidence certificate)
- Teach-back method: Talevski et al. 2020, PLoS ONE (effective in 19 of 20 studies)

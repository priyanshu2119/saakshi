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

## Limitations

- Device clock and GPS are self-reported (a web app cannot attest device integrity)
- The rubric covers seeded facts in Hindi/Hinglish only
- ASR errors are possible, hence the witness attestations
- Legal admissibility is untested; Part B of the certificate must be completed by an expert
- MOCK Aadhaar and placeholder thumbprint are demo-only
- Stored audio/video is sensitive personal data

**This is not legal advice.** The certificate is "aligned with Section 63(4)", not "court-ready".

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
# Install dependencies
npm ci

# Run dev server (Vite on :5173, proxies API to :3000)
npm run dev

# Run Express server
npm start

# Run tests
npm test

# Build for production
npm run build
```

## License

MIT

## Acknowledgments

- RBI Circular RBI/2024-25/18 (Key Facts Statement requirements)
- Bharatiya Sakshya Adhiniyam 2023, Section 63(4) (electronic evidence certificate)
- Teach-back method: Talevski et al. 2020, PLoS ONE (effective in 19 of 20 studies)

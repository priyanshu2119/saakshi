/**
 * End-to-end sealing tests: the extracted sealCase module must produce a
 * capsule that the independent verifier accepts, and a certificate that
 * tells the truth about the outcome.
 */

import { describe, it, expect } from 'vitest';
import { sealCase, type SealCaseInput } from '../src/lib/capsule/seal-case';
import { verifyCapsule } from '../src/lib/capsule/verify';
import { seedFacts } from '../src/data/seed';
import type { CaseInfo } from '../src/state/case';
import type { Recording } from '../src/lib/capture/recorder';

const info: CaseInfo = {
  subject_name: 'परीक्षण व्यक्ति',
  place: 'परीक्षण गाँव',
  operator_name: 'परीक्षण संचालक',
  witness: { name: 'परीक्षण गवाह', relation: 'पड़ोसी', id_type: 'वोटर ID', id_last4: '1234' },
  identity_check: { method: 'MOCK_OTP', verified: true, demo: true },
  facts: seedFacts,
};

const clip: Recording = {
  blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' }),
  mimeType: 'audio/webm',
  durationMs: 1200,
};

function makeInput(overrides: Partial<SealCaseInput> = {}): SealCaseInput {
  return {
    info,
    clips: { assent_av: clip },
    transcript: 'ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन',
    results: [],
    attempt: 1,
    outcome: 'CONFIRMED_BY_TEACHBACK',
    witnessOverride: false,
    factsPresent: true,
    asrSource: null,
    capsuleId: 'test-capsule-0001',
    deviceLabel: 'Desktop',
    sealedAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
  };
}

describe('sealCase', () => {
  it('produces a capsule the independent verifier accepts', async () => {
    const sealed = await sealCase(makeInput());
    const result = await verifyCapsule(sealed.zip);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.details.chainRoot).toBe(sealed.root);
  });

  it('names the file from the capsule id', async () => {
    const sealed = await sealCase(makeInput());
    expect(sealed.filename).toBe('saakshi-test-cap.zip');
  });

  it('renders the subject and chain root into the certificate', async () => {
    const sealed = await sealCase(makeInput());
    expect(sealed.certificateHtml).toContain(info.subject_name);
    expect(sealed.certificateHtml).toContain(sealed.root);
  });

  it('keeps a NOT_CONFIRMED outcome visible on the certificate', async () => {
    const sealed = await sealCase(
      makeInput({ outcome: 'NOT_CONFIRMED', factsPresent: false })
    );
    expect(sealed.certificateHtml).toContain('NOT CONFIRMED');
    const result = await verifyCapsule(sealed.zip);
    expect(result.valid).toBe(true);
  });

  it('falls back to NOT_CONFIRMED when no outcome was recorded and facts failed', async () => {
    const sealed = await sealCase(makeInput({ outcome: null, factsPresent: false }));
    expect(sealed.certificateHtml).toContain('NOT CONFIRMED');
  });

  it('seals with no clips at all (typed-only flow)', async () => {
    const sealed = await sealCase(makeInput({ clips: {} }));
    const result = await verifyCapsule(sealed.zip);
    expect(result.valid).toBe(true);
  });
});

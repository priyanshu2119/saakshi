import { describe, it, expect } from 'vitest';
import { formatIST } from '../src/lib/certificate/time';
import { renderCertificate, type CertificateInput } from '../src/lib/certificate/render';
import { seedFacts } from '../src/data/seed';

const ROOT = '4899a517f1a29dcc73c8324fa014366017161639178b787e555593a2e152f4c5';

function baseInput(overrides: Partial<CertificateInput> = {}): CertificateInput {
  return {
    subjectName: 'सुनीता देवी',
    place: 'बाराबंकी',
    operatorName: 'Ravi Kumar',
    witness: { name: 'Mohan Lal', relation: 'पड़ोसी', idType: 'आधार', idLast4: '4321' },
    facts: seedFacts,
    results: [
      { fact_id: 'interest_rate', status: 'PRESENT', evidence: 'चौबीस प्रतिशत', reason: 'Heard 24, matching.' },
      { fact_id: 'loan_amount', status: 'PRESENT', evidence: 'पचास हज़ार', reason: 'Heard 50000, matching.' },
      { fact_id: 'monthly_instalment', status: 'PRESENT', evidence: 'छब्बीस सौ चौवालीस', reason: 'Heard 2644, matching.' },
      { fact_id: 'tenure', status: 'PRESENT', evidence: 'चौबीस महीने', reason: 'Heard 24, matching.' },
      { fact_id: 'collateral', status: 'PRESENT', evidence: 'गिरवी नहीं', reason: 'Negated pledging.' },
    ],
    attempts: 1,
    outcome: 'CONFIRMED_BY_TEACHBACK',
    rootChain: ROOT,
    artifacts: [
      { seq: 1, filename: '001_case_facts.json', sha256: 'a'.repeat(64) },
      { seq: 2, filename: '002_teachback_transcript.json', sha256: 'b'.repeat(64) },
    ],
    keyId: '0123456789abcdef',
    publicKey: 'pk-test-value',
    createdAt: '2026-11-29T09:05:00Z',
    asrMode: 'browser',
    appVersion: '0.1.0',
    deviceLabel: 'Mobile · Chrome',
    ...overrides,
  };
}

describe('IST formatting (TEST_VECTORS.md section 6)', () => {
  it('converts 2026-11-29T09:05:00Z to 29/11/2026 14:35', () => {
    expect(formatIST('2026-11-29T09:05:00Z')).toEqual({ date: '29/11/2026', time: '14:35' });
  });

  it('rolls the date forward across the IST boundary', () => {
    // 20:00 UTC is 01:30 the next day in IST.
    expect(formatIST('2026-11-29T20:00:00Z')).toEqual({ date: '30/11/2026', time: '01:30' });
  });

  it('pads single digit days, months, hours and minutes', () => {
    expect(formatIST('2026-01-02T00:05:00Z')).toEqual({ date: '02/01/2026', time: '05:35' });
  });

  it('survives an unparseable timestamp without throwing', () => {
    expect(formatIST('not-a-date')).toEqual({ date: '—', time: '—' });
  });
});

describe('certificate content', () => {
  it('states it is aligned with Section 63(4)(c)', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('Aligned with the Schedule to Section 63(4)(c)');
    expect(html).toContain('Bharatiya Sakshya Adhiniyam, 2023');
  });

  it('never overclaims legal effect', () => {
    const html = renderCertificate(baseInput()).toLowerCase();
    expect(html).not.toContain('court-ready');
    expect(html).not.toContain('legally valid');
    expect(html).not.toContain('guaranteed');
    expect(html).toContain('not legal advice');
  });

  it('leaves Part B for the expert to sign', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('PART B');
    expect(html).toContain('intentionally left unsigned');
  });

  it('prints the chain root and every artifact hash', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain(ROOT);
    expect(html).toContain('a'.repeat(64));
    expect(html).toContain('b'.repeat(64));
  });

  it('prints the IST date and time from the seal timestamp', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('29/11/2026');
    expect(html).toContain('14:35');
  });

  it('shows the outcome prominently', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('CONFIRMED BY TEACH-BACK');
  });

  it('carries the device-reporting caveat', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('not independently verified');
  });

  it('renders each fact with its result status', () => {
    const html = renderCertificate(baseInput());
    expect(html).toContain('Present');
    expect(html).toContain('ब्याज दर');
    expect(html).toContain('गिरवी');
  });
});

describe('certificate safety', () => {
  it('escapes HTML in user supplied fields', () => {
    const html = renderCertificate(
      baseInput({ subjectName: '<script>alert(1)</script>', place: 'A & B' })
    );
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B');
  });

  it('banners a NOT_CONFIRMED case on both pages', () => {
    const html = renderCertificate(
      baseInput({
        outcome: 'NOT_CONFIRMED',
        results: [
          { fact_id: 'interest_rate', status: 'CONTRADICTED', evidence: '12', reason: 'Heard 12 where 24 was agreed.' },
        ],
      })
    );
    expect(html).toContain('NOT CONFIRMED');
    const banners = html.match(/this record does not show that the person understood/g) ?? [];
    expect(banners).toHaveLength(2);
  });

  it('does not banner a confirmed case', () => {
    const html = renderCertificate(baseInput());
    expect(html).not.toContain('does not show that the person understood');
  });
});
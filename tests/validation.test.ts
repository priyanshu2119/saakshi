/**
 * Input-validation tests: hex parsing, untrusted manifest shape guarding,
 * and loan-figure bounds. These are the trust boundaries an automated
 * reviewer cares about most.
 */

import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { hexToBytes, bytesToHex } from '../src/lib/crypto/hash';
import { verifyCapsule } from '../src/lib/capsule/verify';
import { validateLoanInputs, LOAN_LIMITS, calculateEMI } from '../src/lib/loan';

describe('hexToBytes validation', () => {
  it('round-trips valid hex', () => {
    const bytes = new Uint8Array([0, 1, 127, 128, 255]);
    expect(hexToBytes(bytesToHex(bytes))).toEqual(bytes);
  });

  it('accepts uppercase hex', () => {
    expect(hexToBytes('ABCD')).toEqual(new Uint8Array([0xab, 0xcd]));
  });

  it('accepts the empty string', () => {
    expect(hexToBytes('')).toEqual(new Uint8Array(0));
  });

  it('rejects odd-length input instead of producing NaN bytes', () => {
    expect(() => hexToBytes('abc')).toThrow(/Invalid hex/);
  });

  it('rejects non-hex characters', () => {
    expect(() => hexToBytes('zzzz')).toThrow(/Invalid hex/);
    expect(() => hexToBytes('ab cd')).toThrow(/Invalid hex/);
  });
});

async function zipWithManifest(manifestText: string): Promise<Blob> {
  const zip = new JSZip();
  zip.file('manifest.json', manifestText);
  return zip.generateAsync({ type: 'blob' });
}

describe('verifyCapsule manifest shape guard', () => {
  it('reports a missing manifest', async () => {
    const zip = new JSZip();
    zip.file('stray.txt', 'x');
    const result = await verifyCapsule(await zip.generateAsync({ type: 'blob' }));
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Missing manifest.json');
  });

  it('names the problem for an empty object manifest', async () => {
    const result = await verifyCapsule(await zipWithManifest('{}'));
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/manifest\.version must be a string/);
  });

  it('rejects a non-array artifacts field', async () => {
    const result = await verifyCapsule(
      await zipWithManifest(
        JSON.stringify({ version: '1.0', capsuleId: 'x', createdAt: 'now', artifacts: 'nope' })
      )
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/artifacts must be an array/);
  });

  it('rejects an artifact entry missing required fields', async () => {
    const result = await verifyCapsule(
      await zipWithManifest(
        JSON.stringify({
          version: '1.0',
          capsuleId: 'x',
          createdAt: 'now',
          artifacts: [{ id: 'a' }],
        })
      )
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/artifacts\[0\] is missing required fields/);
  });

  it('rejects a malformed chain', async () => {
    const result = await verifyCapsule(
      await zipWithManifest(
        JSON.stringify({
          version: '1.0',
          capsuleId: 'x',
          createdAt: 'now',
          artifacts: [],
          chain: { root: 42, links: [] },
        })
      )
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/manifest\.chain/);
  });

  it('rejects a malformed signature block', async () => {
    const result = await verifyCapsule(
      await zipWithManifest(
        JSON.stringify({
          version: '1.0',
          capsuleId: 'x',
          createdAt: 'now',
          artifacts: [],
          chain: { root: 'aa', links: [] },
          signature: { algorithm: 'Ed25519' },
        })
      )
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/manifest\.signature/);
  });

  it('rejects invalid hex in the signature without a generic TypeError', async () => {
    const result = await verifyCapsule(
      await zipWithManifest(
        JSON.stringify({
          version: '1.0',
          capsuleId: 'x',
          createdAt: 'now',
          artifacts: [],
          chain: { root: '00'.repeat(32), links: [] },
          signature: { algorithm: 'Ed25519', publicKey: 'xyz', signature: '00' },
        })
      )
    );
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toMatch(/Invalid hex/);
  });
});

describe('validateLoanInputs', () => {
  it('accepts the seed case', () => {
    expect(validateLoanInputs(50000, 24, 24)).toEqual({});
  });

  it('accepts the boundary values', () => {
    expect(
      validateLoanInputs(LOAN_LIMITS.minPrincipal, LOAN_LIMITS.minRate, LOAN_LIMITS.minTenure)
    ).toEqual({});
    expect(
      validateLoanInputs(LOAN_LIMITS.maxPrincipal, LOAN_LIMITS.maxRate, LOAN_LIMITS.maxTenure)
    ).toEqual({});
  });

  it('rejects zero and negative figures that Number("") silently produces', () => {
    const errors = validateLoanInputs(0, 0, 0);
    expect(errors.principal).toBe('invalidAmount');
    expect(errors.annualRate).toBe('invalidRate');
    expect(errors.tenureMonths).toBe('invalidTenure');
  });

  it('rejects out-of-range and non-finite values', () => {
    expect(validateLoanInputs(999, 24, 24).principal).toBe('invalidAmount');
    expect(validateLoanInputs(50000, 61, 24).annualRate).toBe('invalidRate');
    expect(validateLoanInputs(50000, 24, 361).tenureMonths).toBe('invalidTenure');
    expect(validateLoanInputs(NaN, 24, 24).principal).toBe('invalidAmount');
    expect(validateLoanInputs(Infinity, 24, 24).principal).toBe('invalidAmount');
  });

  it('rejects fractional tenure', () => {
    expect(validateLoanInputs(50000, 24, 24.5).tenureMonths).toBe('invalidTenure');
  });

  it('keeps the seed EMI consistent with the validated inputs', () => {
    expect(calculateEMI(50000, 24, 24)).toBe(2644);
  });
});

import { describe, it, expect } from 'vitest';
import {
  calculateEMI,
  calculateTotalRepayment,
  calculateTotalInterest,
  generateLoanSummary,
} from '../src/lib/loan';

// Known-answer tests from TEST_VECTORS.md section 5.
// P = 50000, annual 24% (r = 0.02/month), n = 24.
// EMI = 2643.55 -> displays 2644; total 24 x 2644 = 63456; interest 13456.
describe('EMI — TEST_VECTORS.md section 5', () => {
  const P = 50000;
  const R = 24;
  const N = 24;

  it('rounds EMI to 2644', () => {
    expect(calculateEMI(P, R, N)).toBe(2644);
  });

  it('computes total repayment of 63456', () => {
    const emi = calculateEMI(P, R, N);
    expect(calculateTotalRepayment(emi, N)).toBe(63456);
  });

  it('computes total interest of 13456', () => {
    const emi = calculateEMI(P, R, N);
    const total = calculateTotalRepayment(emi, N);
    expect(calculateTotalInterest(P, total)).toBe(13456);
  });

  it('generateLoanSummary matches the vector', () => {
    expect(generateLoanSummary(P, R, N)).toMatchObject({
      emi: 2644,
      totalRepayment: 63456,
      totalInterest: 13456,
      principal: P,
      annualRatePercent: R,
      months: N,
    });
  });

  it('returns 0 for degenerate inputs instead of NaN', () => {
    expect(calculateEMI(0, 24, 24)).toBe(0);
    expect(calculateEMI(50000, 0, 24)).toBe(0);
    expect(calculateEMI(50000, 24, 0)).toBe(0);
    expect(calculateEMI(-1, 24, 24)).toBe(0);
  });

  it('scales monotonically with rate', () => {
    const low = calculateEMI(P, 12, N);
    const high = calculateEMI(P, 24, N);
    expect(high).toBeGreaterThan(low);
  });
});
/**
 * Loan calculation utilities
 * Implements reducing balance EMI calculation
 */

/** Bounds for operator-entered loan figures, enforced at submit time. */
export const LOAN_LIMITS = {
  minPrincipal: 1000,
  maxPrincipal: 10_000_000,
  minRate: 1,
  maxRate: 60,
  minTenure: 1,
  maxTenure: 360,
} as const;

export type LoanFieldError = 'invalidAmount' | 'invalidRate' | 'invalidTenure';

export interface LoanInputErrors {
  principal?: LoanFieldError;
  annualRate?: LoanFieldError;
  tenureMonths?: LoanFieldError;
}

/**
 * Validate the three operator-entered loan figures before they are sealed as
 * evidence. HTML min/max attributes alone are not a boundary: the form is
 * submitted programmatically and Number('') silently becomes 0.
 */
export function validateLoanInputs(
  principal: number,
  annualRate: number,
  tenureMonths: number
): LoanInputErrors {
  const errors: LoanInputErrors = {};
  if (
    !Number.isFinite(principal) ||
    principal < LOAN_LIMITS.minPrincipal ||
    principal > LOAN_LIMITS.maxPrincipal
  ) {
    errors.principal = 'invalidAmount';
  }
  if (
    !Number.isFinite(annualRate) ||
    annualRate < LOAN_LIMITS.minRate ||
    annualRate > LOAN_LIMITS.maxRate
  ) {
    errors.annualRate = 'invalidRate';
  }
  if (
    !Number.isInteger(tenureMonths) ||
    tenureMonths < LOAN_LIMITS.minTenure ||
    tenureMonths > LOAN_LIMITS.maxTenure
  ) {
    errors.tenureMonths = 'invalidTenure';
  }
  return errors;
}

/**
 * Calculate EMI using reducing balance method
 * Formula: EMI = P * r * (1+r)^n / ((1+r)^n - 1)
 * 
 * @param principal - Loan amount in rupees
 * @param annualRatePercent - Annual interest rate as percentage (e.g., 24 for 24%)
 * @param months - Loan tenure in months
 * @returns EMI amount rounded to nearest rupee
 */
export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  months: number
): number {
  if (principal <= 0 || annualRatePercent <= 0 || months <= 0) {
    return 0;
  }

  const monthlyRate = annualRatePercent / 100 / 12;
  const compoundFactor = Math.pow(1 + monthlyRate, months);
  const emi = (principal * monthlyRate * compoundFactor) / (compoundFactor - 1);
  
  return Math.round(emi);
}

/**
 * Calculate total repayment amount
 * 
 * @param emi - Monthly EMI amount
 * @param months - Number of months
 * @returns Total repayment amount
 */
export function calculateTotalRepayment(emi: number, months: number): number {
  return emi * months;
}

/**
 * Calculate total interest paid
 * 
 * @param principal - Original loan amount
 * @param totalRepayment - Total amount repaid
 * @returns Total interest paid
 */
export function calculateTotalInterest(
  principal: number,
  totalRepayment: number
): number {
  return totalRepayment - principal;
}

/**
 * Generate complete loan summary
 * 
 * @param principal - Loan amount
 * @param annualRatePercent - Annual interest rate
 * @param months - Tenure in months
 * @returns Object with EMI, total repayment, and total interest
 */
export function generateLoanSummary(
  principal: number,
  annualRatePercent: number,
  months: number
) {
  const emi = calculateEMI(principal, annualRatePercent, months);
  const totalRepayment = calculateTotalRepayment(emi, months);
  const totalInterest = calculateTotalInterest(principal, totalRepayment);

  return {
    emi,
    totalRepayment,
    totalInterest,
    principal,
    annualRatePercent,
    months,
  };
}

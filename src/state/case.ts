import type { Fact } from '../data/seed';

export interface Witness {
  name: string;
  relation: string;
  id_type: string;
  id_last4: string;
}

export interface IdentityCheck {
  method: 'MOCK_OTP';
  verified: boolean;
  demo: true;
}

/**
 * Everything the operator gathers before the consent flow starts.
 * Shape mirrors CaseRecord in SPEC.md section 4 so M5+ can store it as-is.
 */
export interface CaseInfo {
  subject_name: string;
  place: string;
  operator_name: string;
  witness: Witness;
  identity_check: IdentityCheck;
  facts: Fact[];
}
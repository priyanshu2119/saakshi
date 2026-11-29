export type FactStatus = 'PRESENT' | 'MISSING' | 'CONTRADICTED' | 'UNCERTAIN';

export type UnitKind = 'percent' | 'rupees' | 'months' | 'years' | 'none';

export interface Mention {
  value: number;
  unit: UnitKind;
  /** Token indices, [start, end) into the tokenised transcript. */
  span: [number, number];
  text: string;
}

export interface FactResult {
  fact_id: string;
  status: FactStatus;
  /** The exact transcript span the decision was based on. */
  evidence: string;
  /** One plain sentence explaining the decision. */
  reason: string;
  value_heard?: number;
  unit_heard?: string;
}

/** The subset of a Fact the rubric needs. Kept data-driven and inspectable. */
export interface RubricFact {
  id: string;
  kind: 'number' | 'categorical';
  target?: number;
  unit?: UnitKind;
  tolerance_pct?: number;
  keywords?: string[];
  accepted_phrases?: string[];
  contradiction_phrases?: string[];
}
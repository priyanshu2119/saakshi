import type { RubricFact } from '../lib/rubric/types';

/**
 * Rubric definitions for the seed KFS case.
 *
 * Data-driven and inspectable on purpose: every threshold and phrase a decision
 * depends on is visible here, so a reviewer can argue with the rules rather than
 * with a model.
 */
export const SEED_RUBRIC: RubricFact[] = [
  {
    id: 'interest_rate',
    kind: 'number',
    target: 24,
    unit: 'percent',
    tolerance_pct: 0,
    keywords: [
      'ब्याज',
      'byaaj',
      'byaj',
      'interest',
      'प्रतिशत',
      'percent',
      'सैकड़ा',
      'सैंकड़ा',
      'सौ पर',
    ],
  },
  {
    id: 'loan_amount',
    kind: 'number',
    target: 50000,
    unit: 'rupees',
    tolerance_pct: 0,
    keywords: [
      'कर्ज',
      'karz',
      'karja',
      'loan',
      'लोन',
      'रुपये',
      'लाख',
      'हजार',
      'hazaar',
      'rupaye',
      'पैसा',
      'paisa',
    ],
  },
  {
    id: 'monthly_instalment',
    kind: 'number',
    target: 2644,
    unit: 'rupees',
    // 6 percent rather than 5: "ढाई हज़ार" is 2500, which sits 5.4 percent below
    // 2644. The spec calls that a hedge, not a contradiction, so the band has to
    // reach it. Anything further away is still CONTRADICTED.
    tolerance_pct: 6,
    keywords: ['किस्त', 'kist', 'qist', 'emi', 'महीने', 'mahine', 'monthly', 'हर महीने'],
  },
  {
    id: 'tenure',
    kind: 'number',
    target: 24,
    unit: 'months',
    tolerance_pct: 0,
    keywords: ['महीने', 'mahine', 'mahina', 'months', 'साल', 'saal', 'सालों', 'वर्ष', 'year'],
  },
  {
    id: 'collateral',
    kind: 'categorical',
    accepted_phrases: [
      'जमीन गिरवी नहीं',
      'गहना गिरवी नहीं',
      'गिरवी नहीं',
      'कोई जमीन नहीं',
      'kuch girvi nahi',
      'girvi nahi',
      'kuch bhi girvi nahi',
    ],
    contradiction_phrases: [
      'गिरवी रखनी है',
      'गिरवी रखा है',
      'गिरवी रखी है',
      'जमीन रखी है',
      'गहना रखा है',
      'girvi rakhni hai',
      'girvi rakha hai',
    ],
  },
];

export const SEED_FACT_ORDER = SEED_RUBRIC.map((f) => f.id);
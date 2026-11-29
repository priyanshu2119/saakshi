import { describe, it, expect } from 'vitest';
import { evaluate, evaluateFact, allFactsPresent } from '../src/lib/rubric';
import { parseTranscript } from '../src/lib/rubric/numbers';
import { normalizeText, tokenize } from '../src/lib/rubric/normalize';
import { SEED_RUBRIC } from '../src/data/rubricConfig';
import numberData from '../data/hindi_numbers_0_100.json';
import type { FactStatus } from '../src/lib/rubric/types';

const canonical = numberData.canonical as Record<string, string>;

function statusOf(transcript: string, factId: string): FactStatus {
  const fact = SEED_RUBRIC.find((f) => f.id === factId);
  if (!fact) throw new Error(`unknown fact ${factId}`);
  return evaluateFact(transcript, fact).status;
}

describe('normalisation', () => {
  it('converts Devanagari digits to ASCII', () => {
    expect(normalizeText('२४')).toBe('24');
  });

  it('strips thousands separators inside numbers', () => {
    expect(normalizeText('50,000')).toBe('50000');
    expect(normalizeText('1,00,000')).toBe('100000');
  });

  it('folds nukta letters so ज़मीन and जमीन match', () => {
    expect(normalizeText('ज़मीन')).toBe(normalizeText('जमीन'));
  });

  it('turns % and ₹ into words so units are never missed', () => {
    expect(normalizeText('24%')).toBe('24 प्रतिशत');
    expect(normalizeText('₹500')).toBe('रुपये 500');
  });

  it('drops punctuation but keeps the speaker\'s clause boundary', () => {
    // The comma becomes an explicit boundary token so two separate figures in
    // "आधा लाख, दो साल" are never parsed as one number.
    expect(tokenize('हाँ, ठीक   है।')).toEqual(['हाँ', '|', 'ठीक', 'है']);
  });

  it('is empty-safe', () => {
    expect(tokenize('')).toEqual([]);
    expect(tokenize('   ')).toEqual([]);
  });
});

describe('number parsing', () => {
  it('round-trips every integer 0 to 100 from the data file', () => {
    const failures: Array<{ n: number; word: string; got: number | undefined }> = [];
    for (let n = 0; n <= 100; n += 1) {
      const word = canonical[String(n)];
      if (!word) continue;
      const got = parseTranscript(word).mentions[0]?.value;
      if (got !== n) failures.push({ n, word, got });
    }
    expect(failures).toEqual([]);
  });

  it('parses 2644 in every spoken form used in the seed', () => {
    const forms = ['दो हज़ार छह सौ चौवालीस', 'दो हजार छह सौ चौवालीस', 'छब्बीस सौ चौवालीस', '2644'];
    for (const form of forms) {
      expect(parseTranscript(form).mentions[0]?.value, form).toBe(2644);
    }
  });

  it('parses 50000 in every spoken form used in the seed', () => {
    const forms = ['पचास हज़ार', 'पचास हजार', 'आधा लाख', '50 हज़ार', '50000', '50,000'];
    for (const form of forms) {
      expect(parseTranscript(form).mentions[0]?.value, form).toBe(50000);
    }
  });

  it('parses the fraction words आधा, डेढ़, ढाई and the prefixes साढ़े and सवा', () => {
    expect(parseTranscript('आधा लाख').mentions[0]?.value).toBe(50000);
    expect(parseTranscript('ढाई हज़ार').mentions[0]?.value).toBe(2500);
    expect(parseTranscript('साढ़े तीन हज़ार').mentions[0]?.value).toBe(3500);
    expect(parseTranscript('सवा दो सौ').mentions[0]?.value).toBe(225);
  });

  it('reads "सौ पर चौबीस" as 24 percent, not as 100', () => {
    const [mention] = parseTranscript('ब्याज सौ पर चौबीस है').mentions;
    expect(mention?.value).toBe(24);
    expect(mention?.unit).toBe('percent');
  });

  it('reads "2 percent per month" as 24 percent a year', () => {
    const mention = parseTranscript('ब्याज 2 percent per month है').mentions[0];
    expect(mention?.value).toBe(24);
    expect(mention?.unit).toBe('percent');
  });

  it('leaves "2 percent" alone when no monthly unit is stated', () => {
    expect(parseTranscript('ब्याज 2 percent है').mentions[0]?.value).toBe(2);
  });
});

describe('rate fact', () => {
  const cases: Array<[string, string, FactStatus]> = [
    ['Devanagari percent', 'ब्याज चौबीस प्रतिशत है', 'PRESENT'],
    ['Roman percent', 'byaaj 24 percent hai', 'PRESENT'],
    ['percent symbol', 'ब्याज 24% है', 'PRESENT'],
    ['per-hundred idiom', 'ब्याज सौ पर चौबीस है', 'PRESENT'],
    ['percent per month', 'ब्याज 2 percent per month है', 'PRESENT'],
    ['digits with context', 'ब्याज 24 है', 'PRESENT'],
    ['wrong rate 12', 'ब्याज 12 प्रतिशत है', 'CONTRADICTED'],
    ['wrong rate 22', 'ब्याज 22 प्रतिशत है', 'CONTRADICTED'],
    ['bare 24 is ambiguous', '24', 'UNCERTAIN'],
    ['nothing said', 'मुझे कुछ नहीं पता', 'MISSING'],
    ['empty transcript', '', 'MISSING'],
  ];
  for (const [name, transcript, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(statusOf(transcript, 'interest_rate')).toBe(expected);
    });
  }
});

describe('loan amount fact', () => {
  const cases: Array<[string, string, FactStatus]> = [
    ['Devanagari with context', 'पचास हज़ार का लोन', 'PRESENT'],
    ['digits with context', '50000 रुपये का कर्ज़', 'PRESENT'],
    ['half a lakh', 'आधा लाख का लोन', 'PRESENT'],
    ['Hinglish', '50 hazaar ka loan', 'PRESENT'],
    ['comma separated', '50,000 का लोन', 'PRESENT'],
    ['one lakh is wrong', 'एक लाख का लोन', 'CONTRADICTED'],
    ['twenty thousand is wrong', 'बीस हज़ार का लोन', 'CONTRADICTED'],
    ['absent', 'ब्याज चौबीस प्रतिशत है', 'MISSING'],
  ];
  for (const [name, transcript, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(statusOf(transcript, 'loan_amount')).toBe(expected);
    });
  }
});

describe('instalment fact', () => {
  const cases: Array<[string, string, FactStatus]> = [
    ['full compound form', 'हर महीने दो हज़ार छह सौ चौवालीस रुपये की किस्त', 'PRESENT'],
    ['colloquial hundreds', 'छब्बीस सौ चौवालीस की किस्त', 'PRESENT'],
    ['digits', '2644 रुपये की किस्त', 'PRESENT'],
    ['two and a half thousand is a hedge', 'ढाई हज़ार की किस्त', 'UNCERTAIN'],
    ['explicit hedging', 'किस्त ढाई हज़ार के करीब है', 'UNCERTAIN'],
    ['three thousand is wrong', 'तीन हज़ार की किस्त', 'CONTRADICTED'],
    ['absent', 'ब्याज चौबीस प्रतिशत है', 'MISSING'],
  ];
  for (const [name, transcript, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(statusOf(transcript, 'monthly_instalment')).toBe(expected);
    });
  }
});

describe('tenure fact', () => {
  const cases: Array<[string, string, FactStatus]> = [
    ['Devanagari months', 'चौबीस महीने', 'PRESENT'],
    ['digits months', '24 महीने', 'PRESENT'],
    ['years converted', 'दो साल', 'PRESENT'],
    ['Hinglish years', '2 saal', 'PRESENT'],
    ['twelve months is wrong', '12 महीने', 'CONTRADICTED'],
    ['three years is wrong', 'तीन साल', 'CONTRADICTED'],
    ['absent', 'ब्याज चौबीस प्रतिशत है', 'MISSING'],
  ];
  for (const [name, transcript, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(statusOf(transcript, 'tenure')).toBe(expected);
    });
  }
});

describe('collateral fact', () => {
  const cases: Array<[string, string, FactStatus]> = [
    ['clear negation', 'जमीन गिरवी नहीं', 'PRESENT'],
    ['negation via कोई', 'कोई गहना गिरवी नहीं रखा जाएगा', 'PRESENT'],
    ['Hinglish negation', 'kuch girvi nahi', 'PRESENT'],
    ['nukta variant', 'ज़मीन गिरवी नहीं है', 'PRESENT'],
    ['affirmative pledge', 'ज़मीन गिरवी रखनी है', 'CONTRADICTED'],
    ['jewellery pledged', 'गहना रखा है', 'CONTRADICTED'],
    ['never mentioned', 'मुझे कुछ नहीं पता', 'MISSING'],
  ];
  for (const [name, transcript, expected] of cases) {
    it(`${name} -> ${expected}`, () => {
      expect(statusOf(transcript, 'collateral')).toBe(expected);
    });
  }
});

describe('SPEC 8.6 sample transcripts', () => {
  it('scores the complete answer all PRESENT', () => {
    const transcript =
      'ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन, हर महीने छब्बीस सौ चौवालीस की किस्त, चौबीस महीने, ज़मीन गिरवी नहीं';
    const results = evaluate(transcript, SEED_RUBRIC);
    expect(results.map((r) => [r.fact_id, r.status])).toEqual([
      ['interest_rate', 'PRESENT'],
      ['loan_amount', 'PRESENT'],
      ['monthly_instalment', 'PRESENT'],
      ['tenure', 'PRESENT'],
      ['collateral', 'PRESENT'],
    ]);
    expect(allFactsPresent(results)).toBe(true);
  });

  it('catches a wrong rate while still crediting the right amount', () => {
    const results = evaluate('byaaj 12 percent hai, 50 hazaar ka loan', SEED_RUBRIC);
    const byId = Object.fromEntries(results.map((r) => [r.fact_id, r.status]));
    expect(byId.interest_rate).toBe('CONTRADICTED');
    expect(byId.loan_amount).toBe('PRESENT');
    expect(byId.monthly_instalment).toBe('MISSING');
    expect(byId.tenure).toBe('MISSING');
    expect(allFactsPresent(results)).toBe(false);
  });

  it('scores a shrug as all MISSING', () => {
    const results = evaluate('mujhe pata nahi, bas paisa mila', SEED_RUBRIC);
    expect(results.every((r) => r.status === 'MISSING')).toBe(true);
  });

  it('accepts a partial but correct answer', () => {
    const results = evaluate('लोन आधा लाख, दो साल, ब्याज सौ पर चौबीस', SEED_RUBRIC);
    const byId = Object.fromEntries(results.map((r) => [r.fact_id, r.status]));
    expect(byId.loan_amount).toBe('PRESENT');
    expect(byId.tenure).toBe('PRESENT');
    expect(byId.interest_rate).toBe('PRESENT');
    expect(byId.monthly_instalment).toBe('MISSING');
    expect(byId.collateral).toBe('MISSING');
  });

  it('hedges the instalment rather than contradicting it', () => {
    expect(statusOf('किस्त ढाई हज़ार के करीब है', 'monthly_instalment')).toBe('UNCERTAIN');
  });

  it('contradicts a claim that land is pledged', () => {
    expect(statusOf('ज़मीन गिरवी रखनी है', 'collateral')).toBe('CONTRADICTED');
  });
});

describe('rubric behaviour guarantees', () => {
  it('never marks a fact PRESENT without unit or context agreement', () => {
    // 24 exists in the transcript, but with no percent unit and no rate context.
    const result = evaluateFact('चौबीस महीने', {
      id: 'interest_rate',
      kind: 'number',
      target: 24,
      unit: 'percent',
      keywords: ['ब्याज'],
    });
    expect(result.status).not.toBe('PRESENT');
  });

  it('always returns the exact transcript span as evidence', () => {
    const result = evaluateFact('ब्याज चौबीस प्रतिशत है', SEED_RUBRIC[0] as never);
    expect(result.evidence).toContain('चौबीस');
    expect(result.reason.length).toBeGreaterThan(0);
  });

  it('handles a very long transcript quickly', () => {
    const filler = 'ठीक है बहुत अच्छा '.repeat(120);
    const transcript = `${filler} ब्याज चौबीस प्रतिशत है ${filler}`;
    const started = performance.now();
    const results = evaluate(transcript, SEED_RUBRIC);
    const elapsed = performance.now() - started;
    expect(results).toHaveLength(SEED_RUBRIC.length);
    expect(elapsed).toBeLessThan(50);
  });

  it('returns one result per fact, in the configured order', () => {
    const results = evaluate('कुछ नहीं', SEED_RUBRIC);
    expect(results.map((r) => r.fact_id)).toEqual(SEED_RUBRIC.map((f) => f.id));
  });

  it('treats a facts list with nothing PRESENT as not understood', () => {
    expect(allFactsPresent([])).toBe(false);
    expect(allFactsPresent(evaluate('मुझे नहीं पता', SEED_RUBRIC))).toBe(false);
  });
});
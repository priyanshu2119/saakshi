import { describe, it, expect } from 'vitest';
import { evaluate, allFactsPresent } from '../src/lib/rubric';
import { SEED_RUBRIC } from '../src/data/rubricConfig';

/**
 * Transcripts captured from live Sarvam `saaras:v4` ASR.
 *
 * These are not hand-written. Real ASR rewrites Hindi numbers into digits and
 * symbols — "सौ रुपये पर चौबीस रुपये" came back as "₹100 पर ₹24", and
 * "पचास हज़ार" as "50,000". Hand-written tests in Devanagari words would never
 * have caught that, and the whole comprehension check depends on parsing what
 * the machine actually returns.
 *
 * Re-captured on 2026-11-30 by synthesising with bulbul:v3 and transcribing the
 * result. If a future model changes its formatting, this file is the alarm.
 */

const FULL_ANSWER =
  'ब्याज 24% है। 50,000 का लोन, हर महीने 2644 की किस्त, 24 महीने। ज़मीन गिरवी नहीं है।';

const RATE_SENTENCE = 'आपको हर साल ₹100 पर ₹24 ब्याज देना होगा।';

function statuses(transcript: string) {
  return Object.fromEntries(
    evaluate(transcript, SEED_RUBRIC).map((r) => [r.fact_id, r.status])
  );
}

describe('rubric against real Sarvam ASR output', () => {
  it('scores a correct spoken answer all PRESENT after ASR rewrites it in digits', () => {
    const results = evaluate(FULL_ANSWER, SEED_RUBRIC);
    expect(statuses(FULL_ANSWER)).toEqual({
      interest_rate: 'PRESENT',
      loan_amount: 'PRESENT',
      monthly_instalment: 'PRESENT',
      tenure: 'PRESENT',
      collateral: 'PRESENT',
    });
    expect(allFactsPresent(results)).toBe(true);
  });

  it('handles the ₹100 पर ₹24 form that ASR produces for the per-hundred idiom', () => {
    // The spoken input was "सौ रुपये पर चौबीस रुपये". Sarvam returned rupee
    // symbols and digits. The rate must still be read as 24 percent, not as
    // twenty-four rupees.
    expect(statuses(RATE_SENTENCE).interest_rate).toBe('PRESENT');
  });

  it('reads a digit percentage written with the percent sign', () => {
    expect(statuses('ब्याज 24% है').interest_rate).toBe('PRESENT');
  });

  it('reads a thousands-separated amount', () => {
    expect(statuses('50,000 का लोन').loan_amount).toBe('PRESENT');
  });

  it('reads a bare digit instalment with context', () => {
    expect(statuses('हर महीने 2644 की किस्त').monthly_instalment).toBe('PRESENT');
  });

  it('still catches a wrong rate when ASR hands back digits', () => {
    expect(statuses('ब्याज 12% है').interest_rate).toBe('CONTRADICTED');
  });

  it('still treats a hedged digit amount as uncertain', () => {
    expect(statuses('किस्त 2500 के करीब है').monthly_instalment).toBe('UNCERTAIN');
  });

  it('keeps the Devanagari-word path working, because the browser fallback has no ASR', () => {
    const spokenWords =
      'ब्याज चौबीस प्रतिशत है, पचास हज़ार का लोन, हर महीने छब्बीस सौ चौवालीस की किस्त, चौबीस महीने, ज़मीन गिरवी नहीं';
    expect(allFactsPresent(evaluate(spokenWords, SEED_RUBRIC))).toBe(true);
  });
});
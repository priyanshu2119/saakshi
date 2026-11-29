/**
 * The rubric. Deterministic, inspectable, no network, no model.
 *
 * Ordering matters and is deliberate: an exact unit-or-context match is checked
 * before conflict, so a transcript containing both "चौबीस प्रतिशत" and
 * "चौबीस महीने" scores the rate fact PRESENT rather than UNCERTAIN.
 */

import { normalizeText } from './normalize';
import { hasProximityMarker, MONTHS_PER_YEAR, parseTranscript } from './numbers';
import type { FactResult, Mention, RubricFact, UnitKind } from './types';

const CONTEXT_RADIUS = 3;

function contextHit(fact: RubricFact, tokens: string[], mention: Mention): boolean {
  const keywords = fact.keywords ?? [];
  if (keywords.length === 0) return false;

  // Synthetic mentions (per-hundred and percent-per-month idioms) carry no real
  // token span. Their unit is already authoritative, so context is not needed —
  // and must not be faked from the whole transcript or it would leak into other facts.
  if (mention.span[0] === 0 && mention.span[1] === 0) return false;

  const from = Math.max(0, mention.span[0] - CONTEXT_RADIUS);
  const to = Math.min(tokens.length, mention.span[1] + CONTEXT_RADIUS);
  const window = tokens.slice(from, to).join(' ');
  return keywords.some((keyword) => window.includes(keyword));
}

function unitMatches(mention: Mention, unit: UnitKind): boolean {
  if (mention.unit === unit) return true;
  // "2 saal" is a valid way to say the 24-month tenure.
  if (unit === 'months' && mention.unit === 'years') return true;
  return false;
}

function toTargetUnit(mention: Mention, unit: UnitKind): number {
  if (unit === 'months' && mention.unit === 'years') return mention.value * MONTHS_PER_YEAR;
  return mention.value;
}

function withinTolerance(value: number, target: number, tolerancePct: number): boolean {
  if (target === 0) return value === 0;
  const allowed = (Math.abs(target) * tolerancePct) / 100;
  return Math.abs(value - target) <= allowed + 1e-9;
}

function evaluateNumber(fact: RubricFact, tokens: string[], mentions: Mention[]): FactResult {
  const target = fact.target ?? 0;
  const unit: UnitKind = fact.unit ?? 'none';
  const tolerancePct = fact.tolerance_pct ?? 0;

  const relevant = mentions.filter((m) => unitMatches(m, unit) || contextHit(fact, tokens, m));

  // 1. Exact hit with unit or context agreement -> PRESENT.
  for (const mention of relevant) {
    const value = toTargetUnit(mention, unit);
    if (hasProximityMarker(tokens, mention.span)) continue;
    if (value === target) {
      return {
        fact_id: fact.id,
        status: 'PRESENT',
        evidence: mention.text,
        reason: `Heard ${value}, which matches the agreed figure of ${target}.`,
        value_heard: value,
        unit_heard: mention.unit,
      };
    }
  }

  // 2. Close but not exact -> UNCERTAIN. An approximate marker forces this.
  for (const mention of relevant) {
    const value = toTargetUnit(mention, unit);
    if (withinTolerance(value, target, tolerancePct)) {
      const approximate = hasProximityMarker(tokens, mention.span);
      return {
        fact_id: fact.id,
        status: 'UNCERTAIN',
        evidence: mention.text,
        reason: approximate
          ? `Heard roughly ${value}; the person hedged, so this is not counted as exact.`
          : `Heard ${value}, close to ${target} but not the agreed figure.`,
        value_heard: value,
        unit_heard: mention.unit,
      };
    }
  }

  // 3. A different figure in the right context -> CONTRADICTED.
  for (const mention of mentions) {
    if (!contextHit(fact, tokens, mention)) continue;
    const value = toTargetUnit(mention, unit);
    if (!withinTolerance(value, target, tolerancePct)) {
      return {
        fact_id: fact.id,
        status: 'CONTRADICTED',
        evidence: mention.text,
        reason: `Heard ${value} where ${target} was agreed.`,
        value_heard: value,
        unit_heard: mention.unit,
      };
    }
  }

  // 4. Right number, but no unit and no context: cannot be claimed as understood.
  for (const mention of mentions) {
    if (mention.unit !== 'none') continue;
    if (toTargetUnit(mention, unit) !== target) continue;
    return {
      fact_id: fact.id,
      status: 'UNCERTAIN',
      evidence: mention.text,
      reason: `Heard ${target} but no unit or context, so it could belong to another fact.`,
      value_heard: target,
      unit_heard: mention.unit,
    };
  }

  return {
    fact_id: fact.id,
    status: 'MISSING',
    evidence: '',
    reason: 'Nothing in the answer referred to this fact.',
  };
}

const COLLATERAL_NOUNS = ['गिरवी', 'जमीन', 'गहना', 'गहने', 'girvi', 'zameen', 'jameen'];
const NEGATIONS = new Set(['नहीं', 'ना', 'न', 'nahi', 'nahin', 'no', 'not', 'koi', 'kuch']);

function evaluateCategorical(fact: RubricFact, tokens: string[], normalized: string): FactResult {
  const contradictions = fact.contradiction_phrases ?? [];
  const accepted = fact.accepted_phrases ?? [];

  // Affirmative pledging wins over everything: it is the dangerous reading.
  for (const phrase of contradictions) {
    if (normalized.includes(phrase)) {
      return {
        fact_id: fact.id,
        status: 'CONTRADICTED',
        evidence: phrase,
        reason: 'The answer said something is pledged as security, which contradicts the agreement.',
      };
    }
  }

  for (const phrase of accepted) {
    if (normalized.includes(phrase)) {
      return {
        fact_id: fact.id,
        status: 'PRESENT',
        evidence: phrase,
        reason: 'The answer said nothing is pledged, matching the agreement.',
      };
    }
  }

  // Negation within 4 tokens of a collateral noun counts as understanding.
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || !COLLATERAL_NOUNS.includes(token)) continue;

    const from = Math.max(0, i - 4);
    const to = Math.min(tokens.length, i + 5);
    for (let j = from; j < to; j += 1) {
      const neighbour = tokens[j];
      if (neighbour && NEGATIONS.has(neighbour)) {
        return {
          fact_id: fact.id,
          status: 'PRESENT',
          evidence: tokens.slice(from, to).join(' '),
          reason: 'The answer negated pledging, matching the agreement.',
        };
      }
    }
  }

  for (const noun of COLLATERAL_NOUNS) {
    if (normalized.includes(noun)) {
      return {
        fact_id: fact.id,
        status: 'CONTRADICTED',
        evidence: noun,
        reason: 'Collateral was mentioned without saying it is not pledged.',
      };
    }
  }

  return {
    fact_id: fact.id,
    status: 'MISSING',
    evidence: '',
    reason: 'Collateral was never mentioned.',
  };
}

export function evaluateFact(transcript: string, fact: RubricFact): FactResult {
  return evaluate(transcript, [fact])[0] as FactResult;
}

export function evaluate(transcript: string, facts: RubricFact[]): FactResult[] {
  const { tokens, mentions } = parseTranscript(transcript);
  const normalized = normalizeText(transcript);

  return facts.map((fact) =>
    fact.kind === 'categorical'
      ? evaluateCategorical(fact, tokens, normalized)
      : evaluateNumber(fact, tokens, mentions)
  );
}

/** Every fact must be PRESENT before an outcome can claim understanding. */
export function allFactsPresent(results: FactResult[]): boolean {
  return results.length > 0 && results.every((r) => r.status === 'PRESENT');
}
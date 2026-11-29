/**
 * Hindi/Hinglish number parsing and mention extraction.
 *
 * The seed facts contain numbers that people say in many ways:
 *   2644  -> "दो हज़ार छह सौ चौवालीस", "छब्बीस सौ चौवालीस", "2644"
 *   50000 -> "पचास हज़ार", "आधा लाख", "50 हज़ार", "50000"
 *   24    -> "चौबीस", "24", "सौ पर चौबीस", "2 percent per month"
 *
 * Numbers are never inferred from context alone: every mention is anchored to a
 * literal token span so the UI can highlight exactly what was heard.
 */

import numberData from '../../../data/hindi_numbers_0_100.json';
import { tokenize, normalizeText } from './normalize';
import type { Mention, UnitKind } from './types';

const canonical = numberData.canonical as Record<string, string>;
const variants = numberData.variants as Record<string, string[]>;

/**
 * Devanagari / roman word -> numeric value, built once from the data file.
 *
 * Words are normalised as they are inserted. Normalisation folds the nukta dot,
 * so "सड़सठ" becomes "सडसठ"; the transcript goes through the same folding, and
 * both sides therefore agree.
 */
const WORD_TO_VALUE = new Map<string, number>();
for (const [key, word] of Object.entries(canonical)) {
  WORD_TO_VALUE.set(normalizeText(word), Number(key));
}
for (const [key, list] of Object.entries(variants)) {
  const value = Number(key);
  for (const word of list) {
    const normalized = normalizeText(word);
    if (!WORD_TO_VALUE.has(normalized)) WORD_TO_VALUE.set(normalized, value);
  }
}

/** Only words of 5+ characters are fuzzy-matched, per SPEC 8.1 rule 4. */
const FUZZY_CANDIDATES = [...WORD_TO_VALUE.entries()].filter(([word]) => word.length >= 5);

/**
 * Hinglish spellings that ASR actually emits for the seed numbers. The data file
 * only ships Roman aliases for a handful of values, so these are listed
 * explicitly rather than guessed. Kept small and deliberate.
 */
const ROMAN_EXTRA: Record<string, number> = {
  pachas: 50,
  pachaas: 50,
  chaubis: 24,
  chobis: 24,
  barah: 12,
  bais: 22,
  baees: 22,
  chhabbis: 26,
  chabbis: 26,
  do: 2,
  teen: 3,
  paanch: 5,
  das: 10,
  bees: 20,
  tees: 30,
};
for (const [word, value] of Object.entries(ROMAN_EXTRA)) {
  if (!WORD_TO_VALUE.has(word)) WORD_TO_VALUE.set(word, value);
}

const MULTIPLIERS = new Map<string, number>([
  ['सौ', 100],
  ['सैकड़ा', 100],
  ['सैकडा', 100],
  ['sau', 100],
  ['हज़ार', 1000],
  ['हजार', 1000],
  ['हज़ारों', 1000],
  ['hazaar', 1000],
  ['hazar', 1000],
  ['hajar', 1000],
  ['हज़ार', 1000],
  ['लाख', 100000],
  ['lakh', 100000],
  ['lac', 100000],
  ['करोड़', 10000000],
  ['karod', 10000000],
  ['crore', 10000000],
]);

const FRACTIONS = new Map<string, number>([
  ['आधा', 0.5],
  ['आधी', 0.5],
  ['आधे', 0.5],
  ['adha', 0.5],
  ['aadha', 0.5],
  ['डेढ़', 1.5],
  ['डेढ', 1.5],
  ['dedh', 1.5],
  ['ढाई', 2.5],
  ['ढाई', 2.5],
  ['dhai', 2.5],
  ['ढाई', 2.5],
]);

const HALF_PREFIX = new Set(['साढ़े', 'साढे', 'sadhe', 'sadhey']);
const QUARTER_PREFIX = new Set(['सवा', 'sawa', 'sava']);

const UNIT_PERCENT = new Set([
  'प्रतिशत',
  'परसेंट',
  'पर्सेंट',
  'फीसदी',
  'percent',
  'pratishat',
  'pratisat',
]);
const UNIT_RUPEES = new Set([
  'रुपये',
  'रुपया',
  'रुपए',
  'रुपयों',
  'rupaye',
  'rupay',
  'rupees',
  'rupee',
  'rs',
  'रु',
]);
const UNIT_MONTHS = new Set(['महीने', 'महीना', 'महीनों', 'mahine', 'mahina', 'month', 'months']);
const UNIT_YEARS = new Set(['साल', 'सालों', 'saal', 'sal', 'year', 'years', 'वर्ष', 'baras', 'bars']);

const PROXIMITY = new Set(['करीब', 'लगभग', 'kareeb', 'lagbhag', 'about', 'around', 'approx', 'approximately']);

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      const del = (prev[j] ?? 0) + 1;
      const ins = (curr[j - 1] ?? 0) + 1;
      const sub = (prev[j - 1] ?? 0) + cost;
      curr[j] = Math.min(del, ins, sub);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j] ?? 0;
  }
  return prev[b.length] ?? 2;
}

/** Numeric value of a single token, or null if it is not a number word. */
function tokenValue(token: string): number | null {
  if (!token) return null;
  if (/^\d+(?:\.\d+)?$/.test(token)) return Number(token);

  const direct = WORD_TO_VALUE.get(token);
  if (direct !== undefined) return direct;

  const fraction = FRACTIONS.get(token);
  if (fraction !== undefined) return fraction;

  if (token.length >= 5) {
    for (const [word, value] of FUZZY_CANDIDATES) {
      if (levenshtein(token, word) <= 1) return value;
    }
  }
  return null;
}

interface ParsedNumber {
  value: number;
  /** Exclusive end index in the token array. */
  end: number;
}

/**
 * Parse a composed number starting at `start`.
 *
 * Accumulates additively within a hundred and flushes at each Indian multiplier,
 * which is what makes "दो हज़ार छह सौ चौवालीस" come out as 2644 rather than 2+1000+6+100+44.
 */
function parseNumberAt(tokens: string[], start: number): ParsedNumber | null {
  let i = start;
  let total = 0;
  let current = 0;
  let sawAny = false;

  while (i < tokens.length) {
    const token = tokens[i] ?? '';

    if (HALF_PREFIX.has(token)) {
      const next = tokenValue(tokens[i + 1] ?? '');
      if (next !== null) {
        current += next + 0.5;
        i += 2;
        sawAny = true;
        continue;
      }
    }

    if (QUARTER_PREFIX.has(token)) {
      const next = tokenValue(tokens[i + 1] ?? '');
      if (next !== null) {
        current += next + 0.25;
        i += 2;
        sawAny = true;
        continue;
      }
    }

    const multiplier = MULTIPLIERS.get(token);
    if (multiplier !== undefined) {
      if (current === 0) current = 1;
      current *= multiplier;
      total += current;
      current = 0;
      i += 1;
      sawAny = true;
      continue;
    }

    const value = tokenValue(token);
    if (value !== null) {
      current += value;
      i += 1;
      sawAny = true;
      continue;
    }

    break;
  }

  if (!sawAny) return null;
  return { value: total + current, end: i };
}

/** Nearest unit token looking right first, then left, within 3 tokens. */
function nearestUnit(tokens: string[], span: [number, number]): UnitKind {
  const [start, end] = span;

  for (let offset = 0; offset <= 3; offset += 1) {
    const after = tokens[end + offset];
    if (after && UNIT_PERCENT.has(after)) return 'percent';
    if (after && UNIT_RUPEES.has(after)) return 'rupees';
    if (after && UNIT_MONTHS.has(after)) return 'months';
    if (after && UNIT_YEARS.has(after)) return 'years';

    const before = tokens[start - 1 - offset];
    if (before && UNIT_PERCENT.has(before)) return 'percent';
    if (before && UNIT_RUPEES.has(before)) return 'rupees';
    if (before && UNIT_MONTHS.has(before)) return 'months';
    if (before && UNIT_YEARS.has(before)) return 'years';
  }

  return 'none';
}

/**
 * "सौ पर चौबीस" / "100 पर 24" means 24 rupees of interest per 100 per year,
 * i.e. 24 percent. Caught before generic parsing, which would otherwise read it
 * as the number 100. Written against tokens so Devanagari number words work too.
 */
const PER_HUNDRED_LEAD = new Set(['सौ', '100', 'sau']);
const PER_HUNDRED_LINK = new Set(['पर', 'par']);

/** Join tokens for display, dropping the internal clause-boundary marker. */
function phrase(tokens: string[], from: number, to: number): string {
  return tokens
    .slice(from, to)
    .filter((token) => token !== '|')
    .join(' ')
    .trim();
}

export function hasProximityMarker(tokens: string[], span: [number, number]): boolean {
  for (let i = Math.max(0, span[0] - 3); i < Math.min(tokens.length, span[1] + 3); i += 1) {
    const token = tokens[i];
    if (token && PROXIMITY.has(token)) return true;
  }
  return false;
}

export interface ParsedTranscript {
  tokens: string[];
  mentions: Mention[];
}

export function parseTranscript(transcript: string): ParsedTranscript {
  const tokens = tokenize(transcript);
  const mentions: Mention[] = [];

  let i = 0;
  while (i < tokens.length) {
    const token = tokens[i] ?? '';

    // "सौ पर चौबीस" -> 24 percent. Consume the whole idiom so the leading 100
    // never becomes a stray mention.
    if (PER_HUNDRED_LEAD.has(token) && PER_HUNDRED_LINK.has(tokens[i + 1] ?? '')) {
      const parsed = parseNumberAt(tokens, i + 2);
      if (parsed) {
        mentions.push({
          value: parsed.value,
          unit: 'percent',
          span: [i, parsed.end],
          text: phrase(tokens, i, parsed.end),
        });
        i = parsed.end;
        continue;
      }
    }

    const parsed = parseNumberAt(tokens, i);
    if (!parsed) {
      i += 1;
      continue;
    }

    const span: [number, number] = [i, parsed.end];
    let unit = nearestUnit(tokens, span);
    let value = parsed.value;

    // "2 percent per month" is 24 percent a year, but only when the monthly unit
    // is stated. The unit token sits just after the number, so look for it there
    // rather than assuming a fixed offset.
    if (unit === 'percent') {
      let unitIndex = -1;
      for (let k = parsed.end; k <= parsed.end + 3 && k < tokens.length; k += 1) {
        if (UNIT_PERCENT.has(tokens[k] ?? '')) {
          unitIndex = k;
          break;
        }
      }

      if (unitIndex !== -1) {
        const link = tokens[unitIndex + 1];
        const monthWord = tokens[unitIndex + 2];
        if (
          (link === 'per' || link === 'प्रति' || link === 'हर') &&
          monthWord !== undefined &&
          UNIT_MONTHS.has(monthWord)
        ) {
          value = value * 12;
        }
      }
    }

    mentions.push({
      value,
      unit,
      span,
      text: phrase(tokens, span[0], span[1]),
    });
    i = parsed.end;
  }

  return { tokens, mentions };
}

export const MONTHS_PER_YEAR = 12;

export { tokenValue };
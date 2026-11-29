/**
 * Text normalisation for the rubric.
 *
 * ASR output varies a lot: nukta letters appear and disappear, digits arrive in
 * Devanagari or ASCII, numbers arrive with or without thousands separators, and
 * punctuation is invented freely. Everything downstream keys off tokens, so
 * normalisation has to be aggressive but must never change a spoken number.
 */

const NUKTA = '\u093C';

/**
 * Letters that differ only by the nukta dot get folded to the bare letter.
 * "ज़मीन" and "जमीन" are the same word to a listener, so they must be the same
 * word to the rubric. This deliberately trades a little precision for a lot of
 * ASR tolerance inside this narrow domain.
 */
const FOLD_NUKTA: Record<string, string> = {
  'ज़': 'ज',
  'फ़': 'फ',
  'क़': 'क',
  'ख़': 'ख',
  'ग़': 'ग',
  'ड़': 'ड',
  'ढ़': 'ढ',
  'य़': 'य',
};

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

export function normalizeText(input: string): string {
  if (!input) return '';

  let s = input.normalize('NFC');

  for (const [from, to] of Object.entries(FOLD_NUKTA)) {
    s = s.split(from).join(to);
  }
  s = s.split(NUKTA).join('');

  for (let i = 0; i < 10; i += 1) {
    s = s.split(DEVANAGARI_DIGITS.charAt(i)).join(String(i));
  }

  s = s.toLowerCase();

  // Symbols become words so unit detection never has to special-case them.
  s = s.split('%').join(' प्रतिशत ');
  s = s.split('₹').join(' रुपये ');

  // 50,000 -> 50000. Run twice for 1,00,000 style grouping.
  s = s.replace(/(\d),(\d)/g, '$1$2');
  s = s.replace(/(\d),(\d)/g, '$1$2');

  // Any comma left over is a clause boundary, not a number separator. It becomes
  // an explicit token so the number parser cannot run two separate figures
  // together: "आधा लाख, दो साल" must not parse as 50002.
  s = s.replace(/[,;।|]/g, ' | ');

  // Everything that is not a letter, a combining mark, a digit, a space or the
  // boundary marker separates tokens.
  //
  // \p{M} is essential: Devanagari vowel signs and the virama are combining
  // marks, not letters, so without it "प्रतिशत" would shatter into "प रत शत".
  s = s.replace(/[^\p{L}\p{M}\p{N}\s|]/gu, ' ');

  // Collapse whitespace, then tidy the boundary markers: no leading, trailing or
  // doubled separators, so a transcript starting or ending with punctuation
  // produces clean tokens.
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/(?:\|\s*)+/g, '| ');
  s = s.replace(/^(?:\|\s*)+/, '');
  s = s.replace(/(?:\s*\|)+\s*$/, '');

  return s.replace(/\s+/g, ' ').trim();
}

export function tokenize(text: string): string[] {
  const normalized = normalizeText(text);
  return normalized ? normalized.split(' ') : [];
}
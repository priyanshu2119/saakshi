/**
 * IST formatting for the certificate.
 *
 * India has no daylight saving, so IST is a fixed UTC+5:30 offset. Doing the
 * arithmetic explicitly keeps the output identical on every machine, including
 * ones with no tz database, which is what a certificate needs.
 */

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export interface ISTStamp {
  /** DD/MM/YYYY */
  date: string;
  /** HH:mm, 24-hour */
  time: string;
}

export function formatIST(iso: string): ISTStamp {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '—', time: '—' };
  }

  const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
  const shifted = new Date(parsed.getTime() + IST_OFFSET_MS);

  return {
    date: `${pad(shifted.getUTCDate())}/${pad(shifted.getUTCMonth() + 1)}/${shifted.getUTCFullYear()}`,
    time: `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`,
  };
}
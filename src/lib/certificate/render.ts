/**
 * Certificate generator, aligned with the Schedule to Section 63(4)(c) of the
 * Bharatiya Sakshya Adhiniyam, 2023.
 *
 * Deliberate wording constraints:
 *   - it says "aligned with", never "court-ready" or "legally valid"
 *   - Part B is left blank for an expert to complete and sign
 *   - a NOT_CONFIRMED case carries a red banner on every page, so a failure can
 *     never be mistaken for an acknowledgement of understanding
 */

import type { Fact } from '../../data/seed';
import type { FactResult } from '../rubric/types';
import { formatIST } from './time';

export interface CertificateArtifact {
  seq: number;
  filename: string;
  sha256: string;
}

export interface CertificateInput {
  subjectName: string;
  place: string;
  operatorName: string;
  witness: {
    name: string;
    relation: string;
    idType: string;
    idLast4: string;
  };
  facts: Fact[];
  results: FactResult[];
  attempts: number;
  outcome: string;
  rootChain: string;
  artifacts: CertificateArtifact[];
  keyId?: string;
  publicKey: string;
  createdAt: string;
  asrMode: string;
  appVersion: string;
  deviceLabel: string;
}

const OUTCOME_LABEL: Record<string, string> = {
  CONFIRMED_BY_TEACHBACK: 'CONFIRMED BY TEACH-BACK',
  CONFIRMED_WITH_WITNESS_OVERRIDE: 'CONFIRMED WITH WITNESS OVERRIDE',
  NOT_CONFIRMED: 'NOT CONFIRMED',
};

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dash(value: string | undefined): string {
  return value && value.trim().length > 0 ? esc(value) : '—';
}

function statusWord(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export function renderCertificate(input: CertificateInput): string {
  const stamp = formatIST(input.createdAt);
  const outcome = OUTCOME_LABEL[input.outcome] ?? input.outcome;
  const notConfirmed = input.outcome === 'NOT_CONFIRMED';

  const banner = notConfirmed
    ? `<div class="banner">NOT CONFIRMED — this record does not show that the person understood the terms.</div>`
    : '';

  const hashRows = input.artifacts
    .map(
      (a) => `<tr>
        <td class="num">${a.seq}</td>
        <td class="mono">${esc(a.filename)}</td>
        <td class="mono hash">${esc(a.sha256)}</td>
      </tr>`
    )
    .join('\n');

  const factRows = input.facts
    .map((fact) => {
      const result = input.results.find((r) => r.fact_id === fact.id);
      const display =
        typeof fact.value === 'number'
          ? `${fact.value.toLocaleString('en-IN')}${fact.unit === '%' ? '%' : fact.unit === '₹' ? ' rupees' : fact.unit === 'months' ? ' months' : ''}`
          : 'none';
      return `<tr>
        <td>${esc(fact.label_hi)}</td>
        <td class="num">${display}</td>
        <td class="status status-${(result?.status ?? 'MISSING').toLowerCase()}">${statusWord(result?.status ?? 'MISSING')}</td>
        <td class="reason">${dash(result?.reason)}</td>
      </tr>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>SAAKSHI certificate — ${esc(input.subjectName)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Times New Roman", Georgia, serif;
    font-size: 10.5pt;
    line-height: 1.5;
    color: #111;
    margin: 0;
    padding: 0 24px;
    max-width: 820px;
    margin: 0 auto;
  }
  h1 { font-size: 14pt; margin: 0 0 4px; text-align: center; }
  h2 { font-size: 11.5pt; margin: 22px 0 6px; border-bottom: 1px solid #333; padding-bottom: 3px; }
  .sub { text-align: center; font-size: 9pt; margin: 0 0 14px; }
  .caution {
    border: 1px solid #333;
    padding: 8px 10px;
    font-size: 9pt;
    margin-bottom: 16px;
    background: #f6f6f6;
  }
  .banner {
    border: 2px solid #b00020;
    color: #b00020;
    font-weight: bold;
    text-align: center;
    padding: 8px;
    margin-bottom: 14px;
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .field { margin: 4px 0; }
  .blank { display: inline-block; min-width: 220px; border-bottom: 1px solid #333; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 8.6pt; }
  th, td { border: 1px solid #666; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background: #eee; font-weight: bold; }
  .mono { font-family: ui-monospace, "Courier New", monospace; font-size: 7.6pt; word-break: break-all; }
  .hash { font-size: 7.2pt; }
  .num { text-align: right; width: 1%; white-space: nowrap; }
  .reason { font-size: 8pt; color: #333; }
  .status { font-weight: bold; white-space: nowrap; }
  .status-present { color: #1b5e20; }
  .status-missing { color: #8d6e00; }
  .status-uncertain { color: #0d47a1; }
  .status-contradicted { color: #b00020; }
  .outcome { font-size: 15pt; font-weight: bold; text-align: center; padding: 10px; border: 2px solid #333; margin: 10px 0 16px; }
  .outcome-bad { border-color: #b00020; color: #b00020; }
  .note { font-size: 8.6pt; color: #444; font-style: italic; }
  .sign { margin-top: 26px; display: flex; gap: 40px; }
  .sign div { flex: 1; border-top: 1px solid #333; padding-top: 4px; font-size: 9pt; }
  .page-break { page-break-before: always; }
  footer { margin-top: 22px; font-size: 7.8pt; color: #555; border-top: 1px solid #999; padding-top: 6px; }
  .kv { display: flex; gap: 8px; font-size: 9pt; margin: 2px 0; }
  .kv .k { min-width: 150px; color: #444; }
  .kv .v { font-family: ui-monospace, "Courier New", monospace; font-size: 8pt; word-break: break-all; }
</style>
</head>
<body>

${banner}

<h1>Certificate under Section 63(4)(c), Bharatiya Sakshya Adhiniyam, 2023</h1>
<p class="sub">Certificate accompanying an electronic record · SAAKSHI v${esc(input.appVersion)}</p>

<div class="caution">
  <strong>Aligned with the Schedule to Section 63(4)(c), Bharatiya Sakshya Adhiniyam, 2023.</strong>
  Not legal advice. Admissibility is for the court. Part B must be completed by an expert.
  This certificate hashes and signs a record of a consent conversation. It does not, by itself,
  prove that the person understood the terms — the outcome below reports what the check found.
</div>

<h2>PART A — To be filled by the Party</h2>

<p class="field">
  I, <span class="blank">${dash(input.operatorName)}</span> (Name),
  residing / employed at <span class="blank">${dash(input.place)}</span>
  do hereby solemnly affirm and sincerely state and submit as follows:—
</p>

<p class="field">
  I have produced the electronic record / output of the digital record taken from the following
  device / digital record source (tick as applicable):
  &nbsp; Computer ☐ &nbsp; Storage Media ☐ &nbsp; DVR ☐ &nbsp; Mobile ☒ &nbsp;
  Flash Drive ☐ &nbsp; CD/DVD ☐ &nbsp; Server ☐ &nbsp; Cloud ☐ &nbsp; Other ☐
</p>

<p class="field">
  Device as reported by the browser: <strong>${dash(input.deviceLabel)}</strong>.
  If the computer / digital device at any point of time was not working properly or out of
  operation, then it has not affected the electronic / digital record or its accuracy.
</p>

<p class="field">
  The digital device or the source of the digital record is:-
  &nbsp; Owned ☒ &nbsp; Maintained ☐ &nbsp; Managed ☐ &nbsp; Operated ☐ &nbsp; by me (select as applicable).
</p>

<p class="field">
  I state that the HASH value/s of the electronic / digital record/s is
  <span class="mono hash">${esc(input.rootChain)}</span>,
  obtained through the following algorithm:- &nbsp; SHA1 ☐ &nbsp; <strong>SHA256 ☒</strong> &nbsp;
  MD5 ☐ &nbsp; Other ☐ (legally acceptable standard). Hash report is enclosed with this certificate.
</p>

<table>
  <thead>
    <tr><th class="num">#</th><th>Artifact file</th><th>SHA-256</th></tr>
  </thead>
  <tbody>
${hashRows}
  </tbody>
</table>

<p class="field">
  Name and signature: <span class="blank">&nbsp;</span>
</p>
<p class="field">
  Date (DD/MM/YYYY): <strong>${stamp.date}</strong> &nbsp;&nbsp;
  Time (IST): <strong>${stamp.time}</strong> hours (24-hour format) &nbsp;&nbsp;
  Place: <strong>${dash(input.place)}</strong>
</p>

<h2>PART B — To be filled by the Expert</h2>

<p class="note">
  The fields below are pre-printed from the capsule so the expert can verify them independently.
  This part is intentionally left unsigned.
</p>

<div class="kv"><span class="k">Device (as reported)</span><span class="v">${dash(input.deviceLabel)}</span></div>
<div class="kv"><span class="k">Hash algorithm</span><span class="v">SHA-256</span></div>
<div class="kv"><span class="k">Hash value (chain root)</span><span class="v">${esc(input.rootChain)}</span></div>
<div class="kv"><span class="k">Signing key id</span><span class="v">${esc(input.keyId ?? 'not recorded')}</span></div>
<div class="kv"><span class="k">Public key</span><span class="v">${esc(input.publicKey)}</span></div>

<p class="field" style="margin-top:14px;">
  Name: <span class="blank">&nbsp;</span>
  &nbsp; Designation: <span class="blank">&nbsp;</span>
</p>
<p class="field">
  Signature: <span class="blank">&nbsp;</span>
  &nbsp; Date: <span class="blank" style="min-width:110px;">&nbsp;</span>
  &nbsp; Place: <span class="blank" style="min-width:110px;">&nbsp;</span>
</p>

<div class="page-break"></div>

${banner}

<h1>Capsule summary</h1>
<p class="sub">Companion page to the Section 63(4) certificate</p>

<div class="outcome ${notConfirmed ? 'outcome-bad' : ''}">${esc(outcome)}</div>

<div class="kv"><span class="k">Person</span><span class="v">${dash(input.subjectName)}</span></div>
<div class="kv"><span class="k">Place</span><span class="v">${dash(input.place)}</span></div>
<div class="kv"><span class="k">Operator</span><span class="v">${dash(input.operatorName)}</span></div>
<div class="kv"><span class="k">Witness</span><span class="v">${dash(input.witness.name)} (${dash(input.witness.relation)})</span></div>
<div class="kv"><span class="k">Witness ID</span><span class="v">${dash(input.witness.idType)} ····${dash(input.witness.idLast4)}</span></div>
<div class="kv"><span class="k">Teach-back attempts</span><span class="v">${input.attempts} of 3</span></div>
<div class="kv"><span class="k">Speech mode</span><span class="v">${esc(input.asrMode)}</span></div>
<div class="kv"><span class="k">Sealed at (IST)</span><span class="v">${stamp.date} ${stamp.time}</span></div>
<div class="kv"><span class="k">Chain root</span><span class="v">${esc(input.rootChain)}</span></div>

<h2>What the check found, fact by fact</h2>
<table>
  <thead>
    <tr><th>Fact</th><th class="num">Agreed</th><th>Result</th><th>Why</th></tr>
  </thead>
  <tbody>
${factRows}
  </tbody>
</table>

<p class="note">
  Time and place are as reported by the device and were not independently verified.
  A web application cannot attest device integrity. Result statuses come from a deterministic,
  inspectable rule set; no language model decides whether a person understood.
</p>

<footer>
  Generated by SAAKSHI v${esc(input.appVersion)}. This document is aligned with the Schedule to
  Section 63(4)(c) of the Bharatiya Sakshya Adhiniyam, 2023. It is not legal advice and is not a
  substitute for an expert completing Part B. Verify the accompanying capsule independently at the
  SAAKSHI verify page, which works offline and requires no trust in the party that produced it.
</footer>

</body>
</html>`;
}
/**
 * Case sealing, extracted from the screen so it is testable on its own.
 *
 * Each artifact is serialised once and that exact byte string is what gets
 * hashed, so nothing is re-encoded between sealing and verification. The
 * certificate is derived from the finished manifest and therefore lives beside
 * the hash chain, not inside it.
 */

import JSZip from 'jszip';
import { buildCapsule } from './build';
import { renderCertificate } from '../certificate/render';
import { blobToBytes, extensionFor, type Recording } from '../capture/recorder';
import { APP_VERSION, ASR_MODEL_LABEL } from '../version';
import type { CaseInfo } from '../../state/case';
import type { ConsentOutcome } from '../../state/machine';
import type { FactResult } from '../rubric/types';

export interface SealCaseInput {
  info: CaseInfo;
  clips: Record<string, Recording>;
  transcript: string;
  results: FactResult[] | null;
  attempt: number;
  outcome: ConsentOutcome | null;
  witnessOverride: boolean;
  factsPresent: boolean;
  asrSource: 'sarvam' | 'sarvam-edited' | null;
  capsuleId: string;
  deviceLabel: string;
  sealedAt: string;
}

export interface SealedCase {
  root: string;
  filename: string;
  certificateHtml: string;
  zip: Blob;
}

export async function sealCase(input: SealCaseInput): Promise<SealedCase> {
  const { info, clips, transcript, results } = input;
  const enc = new TextEncoder();
  const json = (value: unknown) => enc.encode(JSON.stringify(value, null, 2));

  // Audio sits alongside the JSON, in recording order. Numbering is applied
  // after the list is built so a missing recording never leaves a gap.
  const parts: Array<{ id: string; base: string; ext: string; mime: string; data: Uint8Array }> = [
    { id: 'case_facts', base: 'case_facts', ext: 'json', mime: 'application/json', data: json(info.facts) },
  ];

  for (const [key, clip] of Object.entries(clips)) {
    parts.push({
      id: key,
      base: key,
      ext: extensionFor(clip.mimeType),
      mime: clip.mimeType,
      data: await blobToBytes(clip.blob),
    });
  }

  parts.push(
    {
      id: 'teachback_transcript',
      base: 'teachback_transcript',
      ext: 'json',
      mime: 'application/json',
      data: json({ attempt: input.attempt, prompted: input.attempt > 1, transcript }),
    },
    { id: 'rubric_results', base: 'rubric_results', ext: 'json', mime: 'application/json', data: json(results ?? []) },
    {
      id: 'witness',
      base: 'witness',
      ext: 'json',
      mime: 'application/json',
      data: json({ witness: info.witness, override: input.witnessOverride, outcome: input.outcome }),
    },
    {
      id: 'metadata',
      base: 'metadata',
      ext: 'json',
      mime: 'application/json',
      data: json({
        app: 'SAAKSHI',
        version: APP_VERSION,
        subject_name: info.subject_name,
        place: info.place,
        operator_name: info.operator_name,
        identity_check: info.identity_check,
        attempts: input.attempt,
        outcome: input.outcome,
        recorded_clips: Object.keys(clips),
        sealed_at: input.sealedAt,
        note: 'Times and place are as reported by the device and were not independently verified.',
      }),
    }
  );

  const artifacts = parts.map((part, index) => ({
    id: part.id,
    filename: `${String(index + 1).padStart(3, '0')}_${part.base}.${part.ext}`,
    mimeType: part.mime,
    data: part.data,
  }));

  const built = await buildCapsule(input.capsuleId, artifacts);

  const certificateHtml = renderCertificate({
    subjectName: info.subject_name,
    place: info.place,
    operatorName: info.operator_name,
    witness: {
      name: info.witness.name,
      relation: info.witness.relation,
      idType: info.witness.id_type,
      idLast4: info.witness.id_last4,
    },
    facts: info.facts,
    results: results ?? [],
    attempts: input.attempt,
    outcome:
      input.outcome ?? (input.factsPresent ? 'CONFIRMED_BY_TEACHBACK' : 'NOT_CONFIRMED'),
    rootChain: built.manifest.chain.root,
    artifacts: built.manifest.artifacts.map((a, index) => ({
      seq: index + 1,
      filename: a.filename,
      sha256: a.sha256,
    })),
    keyId: built.manifest.signature.keyId,
    publicKey: built.manifest.signature.publicKey,
    createdAt: built.manifest.createdAt,
    asrMode:
      input.asrSource === 'sarvam'
        ? `${ASR_MODEL_LABEL} (automatic)`
        : input.asrSource === 'sarvam-edited'
          ? `${ASR_MODEL_LABEL}, operator-corrected`
          : transcript.trim()
            ? 'typed or dictated (no cloud speech)'
            : 'none',
    appVersion: APP_VERSION,
    deviceLabel: input.deviceLabel,
  });

  // Add the certificate into the same zip so one file carries both.
  const zipWithCert = await JSZip.loadAsync(built.zip);
  zipWithCert.file('certificate.html', certificateHtml);
  const zip = await zipWithCert.generateAsync({ type: 'blob' });

  return {
    root: built.manifest.chain.root,
    filename: `saakshi-${built.manifest.capsuleId.slice(0, 8)}.zip`,
    certificateHtml,
    zip,
  };
}

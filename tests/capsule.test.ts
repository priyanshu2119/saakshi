import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { buildCapsule } from '../src/lib/capsule/build';
import { verifyCapsule } from '../src/lib/capsule/verify';

const enc = (s: string) => new TextEncoder().encode(s);
const CAPSULE_ID = '11111111-1111-4111-8111-111111111111';

const artifacts = [
  {
    id: 'notice_text',
    filename: '001_notice_text.json',
    data: enc('{"notice":"recording starts now"}'),
    mimeType: 'application/json',
  },
  {
    id: 'assent_av',
    filename: '002_assent_av.webm',
    data: enc('ASSENT-BYTES'),
    mimeType: 'video/webm',
  },
  {
    id: 'teachback_1_av',
    filename: '003_teachback_1_av.webm',
    data: enc('TEACHBACK-BYTES'),
    mimeType: 'video/webm',
  },
];

describe('capsule build and verify', () => {
  it('round-trips: a capsule its own verifier accepts', async () => {
    const built = await buildCapsule(CAPSULE_ID, artifacts);
    const result = await verifyCapsule(built.zip);

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
    expect(result.details.artifactCount).toBe(3);
    expect(result.details.chainRoot).toBe(built.manifest.chain.root);
  });

  it('records one hash and one chain link per artifact', async () => {
    const built = await buildCapsule(CAPSULE_ID, artifacts);
    expect(built.manifest.artifacts).toHaveLength(3);
    expect(built.manifest.chain.links).toHaveLength(3);
    expect(built.manifest.signature.algorithm).toBe('Ed25519');
    expect(built.manifest.signature.signature.length).toBeGreaterThan(0);
  });

  it('rejects a capsule whose artifact bytes were changed', async () => {
    const built = await buildCapsule(CAPSULE_ID, artifacts);

    const zip = await JSZip.loadAsync(built.zip);
    zip.file('artifacts/002_assent_av.webm', enc('ASSENT-BYTEs'));
    const tampered = await zip.generateAsync({ type: 'blob' });

    const result = await verifyCapsule(tampered);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toContain('002_assent_av.webm');
  });

  it('rejects a capsule whose manifest hash was rewritten to match tampering', async () => {
    // Attacker changes the bytes AND the recorded sha256, then recomputes the
    // chain. Only the signature over the manifest can catch this.
    const built = await buildCapsule(CAPSULE_ID, artifacts);

    const zip = await JSZip.loadAsync(built.zip);
    zip.file('artifacts/002_assent_av.webm', enc('ASSENT-BYTEs'));

    const manifestFile = zip.file('manifest.json');
    expect(manifestFile).not.toBeNull();
    const manifest = JSON.parse(await manifestFile!.async('text'));

    manifest.artifacts[1].sha256 =
      '0000000000000000000000000000000000000000000000000000000000000000';
    zip.file('manifest.json', JSON.stringify(manifest));

    const tampered = await zip.generateAsync({ type: 'blob' });
    const result = await verifyCapsule(tampered);
    expect(result.valid).toBe(false);
  });

  it('treats an empty capsule as having the all-zero root', async () => {
    const built = await buildCapsule(CAPSULE_ID, []);
    expect(built.manifest.chain.root).toBe(
      '0000000000000000000000000000000000000000000000000000000000000000'
    );
  });
});
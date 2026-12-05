/**
 * Capsule building module
 * 
 * Assembles artifacts into a tamper-evident capsule with:
 * - SHA-256 hashes of each artifact
 * - Hash chain linking artifacts together
 * - Ed25519 signature over the manifest
 * - ZIP archive containing all artifacts and metadata
 */

import JSZip from 'jszip';
import { bytesToHex } from '../crypto/hash';
import { canonicalJSON } from '../crypto/canonical';
import { chainArtifacts } from '../crypto/chain';
import { createSigner } from '../crypto/sign';
import type { CapsuleManifest } from './types';

export type { CapsuleManifest } from './types';

export interface Artifact {
  id: string;
  filename: string;
  data: Uint8Array;
  mimeType: string;
}

export interface BuiltCapsule {
  manifest: CapsuleManifest;
  zip: Blob;
}

/**
 * Build a capsule from a set of artifacts
 */
export async function buildCapsule(
  capsuleId: string,
  artifacts: Artifact[]
): Promise<BuiltCapsule> {
  // Step 1 and 2: hash and chain in a single call.
  //
  // The chaining rule lives in crypto/chain.ts, which is pinned to
  // TEST_VECTORS.md section 2. Re-implementing it here previously chained the
  // artifact's hash instead of its bytes, producing a capsule whose chain did
  // not match the published vectors. One implementation, one source of truth.
  const chained = chainArtifacts(artifacts.map((a) => ({ id: a.id, data: a.data })));

  const artifactHashes = artifacts.map((artifact, index) => ({
    id: artifact.id,
    filename: artifact.filename,
    sha256: chained.sha256[index] ?? '',
    size: artifact.data.length,
    mimeType: artifact.mimeType,
  }));

  const chainLinks = chained.chain;
  const chainRoot = chained.root;

  // Step 3: Create manifest (without signature yet)
  const manifest: Omit<CapsuleManifest, 'signature'> = {
    version: '1.0',
    capsuleId,
    createdAt: new Date().toISOString(),
    artifacts: artifactHashes,
    chain: {
      root: chainRoot,
      links: chainLinks,
    },
  };

  // Step 4: Sign the manifest
  const signer = await createSigner();
  const manifestBytes = new TextEncoder().encode(canonicalJSON(manifest));
  const signature = await signer.sign(manifestBytes);

  const fullManifest: CapsuleManifest = {
    ...manifest,
    signature: {
      algorithm: 'Ed25519',
      publicKey: bytesToHex(signer.publicKey),
      keyId: signer.keyId,
      signature: bytesToHex(signature),
    },
  };

  // Step 5: Build ZIP archive
  const zip = new JSZip();
  
  // Add manifest
  zip.file('manifest.json', canonicalJSON(fullManifest));
  
  // Add artifacts
  for (const artifact of artifacts) {
    zip.file(`artifacts/${artifact.filename}`, artifact.data);
  }

  // Add hash report
  const hashReport = artifactHashes
    .map((a) => `${a.sha256}  ${a.filename}`)
    .join('\n');
  zip.file('hash_report.txt', hashReport);

  // Add README
  const readme = `# SAAKSHI Capsule

This capsule contains tamper-evident consent artifacts.

## Verification

To verify this capsule:
1. Extract all files
2. Check each artifact's SHA-256 hash against manifest.json
3. Verify the hash chain links
4. Verify the Ed25519 signature over the manifest

## Contents

- manifest.json: Metadata and cryptographic proofs
- artifacts/: Original consent artifacts (audio, video, transcripts)
- hash_report.txt: SHA-256 hashes for manual verification

## Chain Root

${chainRoot}

## Generated

${fullManifest.createdAt}
`;
  zip.file('README.md', readme);

  // Generate ZIP blob
  const zipBlob = await zip.generateAsync({ type: 'blob' });

  return {
    manifest: fullManifest,
    zip: zipBlob,
  };
}

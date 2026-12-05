/**
 * Capsule verification module
 * 
 * Verifies the integrity and authenticity of a capsule by:
 * 1. Checking all artifact hashes match the manifest
 * 2. Verifying the hash chain is intact
 * 3. Verifying the Ed25519 signature over the manifest
 * 
 * This module is designed to work in both browser and Node.js environments,
 * and can be bundled as a standalone IIFE for the static verify page.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '../crypto/hash';
import { canonicalJSON } from '../crypto/canonical';
import { chainArtifacts } from '../crypto/chain';
import { createVerifier } from '../crypto/sign';
import type { CapsuleManifest } from './types';

export type { CapsuleManifest } from './types';

export interface VerificationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  details: {
    capsuleId?: string;
    createdAt?: string;
    artifactCount?: number;
    chainRoot?: string;
    signatureBackend?: string;
  };
}

/**
 * Runtime shape guard for an untrusted manifest.
 *
 * A capsule zip can come from anywhere, so JSON.parse alone is not enough:
 * every field the verifier touches is checked here first, and a malformed
 * manifest produces a named error instead of a generic TypeError.
 *
 * @throws Error naming the first invalid field
 */
function parseManifest(text: string): CapsuleManifest {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('manifest.json is not a JSON object');
  }
  const m = raw as Record<string, unknown>;
  for (const field of ['version', 'capsuleId', 'createdAt'] as const) {
    if (typeof m[field] !== 'string') {
      throw new Error(`manifest.${field} must be a string`);
    }
  }
  if (!Array.isArray(m.artifacts)) {
    throw new Error('manifest.artifacts must be an array');
  }
  for (const [i, entry] of (m.artifacts as unknown[]).entries()) {
    const a = entry as Record<string, unknown> | null;
    if (
      typeof a?.id !== 'string' ||
      typeof a.filename !== 'string' ||
      typeof a.sha256 !== 'string' ||
      typeof a.mimeType !== 'string' ||
      typeof a.size !== 'number'
    ) {
      throw new Error(`manifest.artifacts[${i}] is missing required fields`);
    }
  }
  const chain = m.chain as Record<string, unknown> | null | undefined;
  if (
    typeof chain?.root !== 'string' ||
    !Array.isArray(chain.links) ||
    !chain.links.every((link) => typeof link === 'string')
  ) {
    throw new Error('manifest.chain must have a root string and a links array of strings');
  }
  const sig = m.signature as Record<string, unknown> | null | undefined;
  if (
    typeof sig?.algorithm !== 'string' ||
    typeof sig.publicKey !== 'string' ||
    typeof sig.signature !== 'string'
  ) {
    throw new Error('manifest.signature must have algorithm, publicKey and signature strings');
  }
  return raw as CapsuleManifest;
}

/**
 * Verify a capsule from a ZIP file
 */
export async function verifyCapsule(zipBlob: Blob): Promise<VerificationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const details: VerificationResult['details'] = {};

  try {
    // Import JSZip dynamically to avoid bundling issues
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(zipBlob);

    // Extract and parse manifest
    const manifestFile = zip.file('manifest.json');
    if (!manifestFile) {
      errors.push('Missing manifest.json');
      return { valid: false, errors, warnings, details };
    }

    const manifestText = await manifestFile.async('text');
    const manifest = parseManifest(manifestText);

    details.capsuleId = manifest.capsuleId;
    details.createdAt = manifest.createdAt;
    details.artifactCount = manifest.artifacts.length;
    details.chainRoot = manifest.chain.root;

    // Read each artifact's bytes exactly once; the same bytes feed both the
    // hash check here and the chain check below.
    const artifactBytes: Uint8Array[] = [];
    for (const artifact of manifest.artifacts) {
      const file = zip.file(`artifacts/${artifact.filename}`);
      if (!file) {
        errors.push(`Missing artifact: ${artifact.filename}`);
        artifactBytes.push(new Uint8Array(0));
        continue;
      }

      const fileData = await file.async('uint8array');
      artifactBytes.push(fileData);

      if (fileData.length !== artifact.size) {
        errors.push(
          `Size mismatch for ${artifact.filename}: expected ${artifact.size}, got ${fileData.length}`
        );
        continue;
      }

      const hashHex = bytesToHex(sha256(fileData));
      if (hashHex !== artifact.sha256) {
        errors.push(
          `Hash mismatch for ${artifact.filename}: expected ${artifact.sha256}, got ${hashHex}`
        );
      }
    }

    // Verify the chain with the SAME implementation the builder uses
    // (crypto/chain.ts, pinned to TEST_VECTORS.md section 2). One source of
    // truth means a correctly built capsule can never be rejected by its own
    // verifier, and the bytes are not read a second time.
    if (errors.length === 0) {
      const chained = chainArtifacts(
        manifest.artifacts.map((a, i) => ({ id: a.id, data: artifactBytes[i]! }))
      );

      for (let i = 0; i < manifest.artifacts.length; i++) {
        if (chained.chain[i] !== manifest.chain.links[i]) {
          errors.push(
            `Chain link ${i} mismatch: expected ${manifest.chain.links[i]}, got ${chained.chain[i]}`
          );
          break;
        }
      }

      if (chained.root !== manifest.chain.root) {
        errors.push(
          `Chain root mismatch: expected ${manifest.chain.root}, got ${chained.root}`
        );
      }
    }

    // Verify signature
    if (errors.length === 0 && manifest.signature.algorithm === 'Ed25519') {
      try {
        const publicKey = hexToBytes(manifest.signature.publicKey);
        const signature = hexToBytes(manifest.signature.signature);

        // Create manifest without signature for verification
        const manifestForSigning: Omit<CapsuleManifest, 'signature'> = {
          version: manifest.version,
          capsuleId: manifest.capsuleId,
          createdAt: manifest.createdAt,
          artifacts: manifest.artifacts,
          chain: manifest.chain,
        };

        const manifestBytes = new TextEncoder().encode(canonicalJSON(manifestForSigning));
        const verifier = await createVerifier(publicKey);
        const signatureValid = await verifier.verify(manifestBytes, signature);

        if (!signatureValid) {
          errors.push('Invalid signature');
        } else {
          details.signatureBackend = 'verified';
        }
      } catch (error) {
        errors.push(`Signature verification failed: ${error}`);
      }
    }

    // Check for extra files
    const expectedFiles = new Set([
      'manifest.json',
      'hash_report.txt',
      'README.md',
      // Derived after sealing: rendered from the finished manifest and therefore
      // not part of the hash chain. One certificate, plus the summary page.
      'certificate.html',
      ...manifest.artifacts.map((a) => `artifacts/${a.filename}`),
    ]);

    zip.forEach((relativePath, entry) => {
      // Directory entries are bookkeeping, not content. Reporting them as
      // unexpected files would put a warning on every correctly built capsule.
      if (entry.dir) return;
      if (!expectedFiles.has(relativePath)) {
        warnings.push(`Unexpected file in capsule: ${relativePath}`);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details,
    };
  } catch (error) {
    errors.push(`Verification failed: ${error}`);
    return { valid: false, errors, warnings, details };
  }
}
